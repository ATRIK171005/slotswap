/**
 * SlotSwap Companion Content Script (Passive, User-Initiated Reads Only)
 *
 * - Never performs background auto-refresh loops or bypasses auth/CAPTCHA gates.
 * - Strict domain allowlist stored in chrome.storage.local (disabled by default until user confirms origin).
 * - Only emits deltas when seatsOpen changes compared to the previous snapshot.
 */

export interface SeatObservation {
  courseCode: string;
  sectionId: string;
  theorySlot: string;
  labSlot: string;
  professor: string;
  seatsOpen: number;
  seatsTotal: number;
  observedAt: string;
}

export interface SelectorConfig {
  /** CSS selector matching each registration row or card */
  rowSelector: string;
  /** Column index or CSS selector for course code */
  courseCode: string;
  /** Column index or CSS selector for slot string (e.g. "A1+TA1" or "A1+TA1+L31+L32") */
  slot: string;
  /** Column index or CSS selector for professor / faculty */
  professor: string;
  /** Column index or CSS selector for seat availability text (e.g. "3/60" or "FULL" or "3") */
  seats: string;
  /** Optional default capacity if only open count is shown */
  defaultSeatsTotal: number;
}

export const DEFAULT_SELECTOR_CONFIG: SelectorConfig = {
  rowSelector: 'table tr',
  courseCode: 'td:nth-child(1)',
  slot: 'td:nth-child(3)',
  professor: 'td:nth-child(4)',
  seats: 'td:nth-child(5)',
  defaultSeatsTotal: 60,
};

const STORAGE_KEYS = {
  allowedOrigins: 'slotswap_allowed_origins',
  selectorConfig: 'slotswap_selector_config',
  previousMap: 'slotswap_last_seat_map',
  pollIntervalSec: 'slotswap_poll_interval_sec',
  pollingEnabled: 'slotswap_polling_enabled',
};

let pollTimerId: number | null = null;

function splitSlots(rawSlot: string): { theorySlot: string; labSlot: string } {
  const tokens = rawSlot
    .toUpperCase()
    .split(/[\s+,/]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const theory: string[] = [];
  const lab: string[] = [];
  for (const tok of tokens) {
    if (/^L\d{1,2}$/.test(tok)) lab.push(tok);
    else theory.push(tok);
  }
  return {
    theorySlot: theory.join('+'),
    labSlot: lab.join('+'),
  };
}

function parseSeatCount(text: string, fallbackTotal: number): { seatsOpen: number; seatsTotal: number } | null {
  const clean = text.trim().toUpperCase();
  if (!clean) return null;
  if (clean === 'FULL' || clean === '0') {
    return { seatsOpen: 0, seatsTotal: fallbackTotal };
  }
  const frac = /(\d+)\s*\/\s*(\d+)/.exec(clean);
  if (frac) {
    const open = Number(frac[1]);
    const total = Math.max(1, Number(frac[2]));
    return { seatsOpen: Math.max(0, Math.min(total, open)), seatsTotal: total };
  }
  const single = /\b(\d+)\b/.exec(clean);
  if (single) {
    const open = Number(single[1]);
    return { seatsOpen: Math.max(0, open), seatsTotal: Math.max(fallbackTotal, open) };
  }
  return null;
}

function readText(row: Element, selector: string): string {
  const trimmed = selector.trim();
  if (/^\d+$/.test(trimmed)) {
    const cells = row.querySelectorAll('td, th');
    return cells[Number(trimmed)]?.textContent?.trim() ?? '';
  }
  return row.querySelector(trimmed)?.textContent?.trim() ?? '';
}

function extractVisibleRows(config: SelectorConfig): SeatObservation[] {
  const rows = Array.from(document.querySelectorAll(config.rowSelector));
  const now = new Date().toISOString();
  const results: SeatObservation[] = [];

  for (const row of rows) {
    // Skip hidden rows or header rows
    if ((row as HTMLElement).offsetParent === null) continue;
    const rawCode = readText(row, config.courseCode).toUpperCase();
    const courseMatch = /[A-Z]{3,5}\d{3,4}[A-Z]?/.exec(rawCode);
    if (!courseMatch) continue;
    const courseCode = courseMatch[0];

    const rawSlot = readText(row, config.slot);
    if (!rawSlot) continue;
    const { theorySlot, labSlot } = splitSlots(rawSlot);
    if (!theorySlot && !labSlot) continue;

    const professor = readText(row, config.professor) || 'TBA';
    const rawSeats = readText(row, config.seats);
    const parsedSeats = parseSeatCount(rawSeats, config.defaultSeatsTotal);
    if (!parsedSeats) continue;

    const sectionId = `${courseCode}-${theorySlot || labSlot}`;
    results.push({
      courseCode,
      sectionId,
      theorySlot,
      labSlot,
      professor,
      seatsOpen: parsedSeats.seatsOpen,
      seatsTotal: parsedSeats.seatsTotal,
      observedAt: now,
    });
  }
  return results;
}

async function isOriginAllowed(): Promise<boolean> {
  const data = await chrome.storage.local.get(STORAGE_KEYS.allowedOrigins);
  const allowed: string[] = Array.isArray(data[STORAGE_KEYS.allowedOrigins])
    ? data[STORAGE_KEYS.allowedOrigins]
    : [];
  return allowed.includes(window.location.origin);
}

async function runPassiveScan(forceFull = false): Promise<{
  emitted: number;
  scanned: number;
  deltas: SeatObservation[];
  reason?: string;
}> {
  if (!(await isOriginAllowed())) {
    return {
      emitted: 0,
      scanned: 0,
      deltas: [],
      reason: `Origin ${window.location.origin} is not on the user allowlist.`,
    };
  }

  const stored = await chrome.storage.local.get([
    STORAGE_KEYS.selectorConfig,
    STORAGE_KEYS.previousMap,
  ]);
  const config: SelectorConfig = {
    ...DEFAULT_SELECTOR_CONFIG,
    ...(stored[STORAGE_KEYS.selectorConfig] ?? {}),
  };
  const prevMap: Record<string, number> = stored[STORAGE_KEYS.previousMap] ?? {};

  const observations = extractVisibleRows(config);
  const deltas: SeatObservation[] = [];

  for (const obs of observations) {
    const prev = prevMap[obs.sectionId];
    if (forceFull || prev === undefined || prev !== obs.seatsOpen) {
      deltas.push(obs);
    }
  }

  if (deltas.length > 0) {
    await chrome.runtime.sendMessage({
      type: 'SLOTSWAP_OBSERVATIONS',
      origin: window.location.origin,
      observations,
      deltas,
    });
  }

  return { emitted: deltas.length, scanned: observations.length, deltas };
}

function scheduleNextPoll(baseIntervalSec: number) {
  if (pollTimerId !== null) {
    window.clearTimeout(pollTimerId);
    pollTimerId = null;
  }
  // Enforce minimum 15s passive read interval + random jitter (0–35%)
  const clamped = Math.max(15, Math.min(60, baseIntervalSec));
  const jitterMs = Math.round(Math.random() * clamped * 0.35 * 1000);
  const delayMs = clamped * 1000 + jitterMs;

  pollTimerId = window.setTimeout(async () => {
    const data = await chrome.storage.local.get([
      STORAGE_KEYS.pollingEnabled,
      STORAGE_KEYS.pollIntervalSec,
    ]);
    if (!data[STORAGE_KEYS.pollingEnabled]) return;
    if (document.visibilityState === 'visible') {
      await runPassiveScan(false);
    }
    scheduleNextPoll(Number(data[STORAGE_KEYS.pollIntervalSec] ?? 20));
  }, delayMs);
}

// Listen to manual "Sync Now" & polling control messages from popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'SLOTSWAP_SYNC_NOW') {
    void runPassiveScan(Boolean(message.forceFull)).then(sendResponse);
    return true;
  }
  if (message?.type === 'SLOTSWAP_SET_POLLING') {
    if (message.enabled) {
      scheduleNextPoll(Number(message.intervalSec ?? 20));
    } else if (pollTimerId !== null) {
      window.clearTimeout(pollTimerId);
      pollTimerId = null;
    }
    sendResponse({ ok: true });
    return false;
  }
  return false;
});
