/**
 * SlotSwap Companion Background Service Worker (Manifest V3)
 *
 * - Compares seat snapshots stored in chrome.storage.local.
 * - Detects 0 -> 1+ seat openings and fires chrome.notifications.
 * - Forwards delta updates to any open SlotSwap web app tab via chrome.tabs / BroadcastChannel / localStorage bridge.
 */

interface SeatObservation {
  courseCode: string;
  sectionId: string;
  theorySlot: string;
  labSlot: string;
  professor: string;
  seatsOpen: number;
  seatsTotal: number;
  observedAt: string;
}

const KEYS = {
  lastSeatMap: 'slotswap_last_seat_map',
  lastDropPreview: 'slotswap_last_drop_preview',
  lastSyncAt: 'slotswap_last_sync_at',
  lastOrigin: 'slotswap_last_origin',
};

const SLOTSWAP_URL_PATTERNS = [
  'http://localhost/*',
  'http://127.0.0.1/*',
  'https://slotswap.local/*',
];

async function forwardToSlotSwapTabs(updates: SeatObservation[], origin: string): Promise<number> {
  const tabs = await chrome.tabs.query({ url: SLOTSWAP_URL_PATTERNS });
  let delivered = 0;

  for (const tab of tabs) {
    if (!tab.id) continue;
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (payload: { updates: SeatObservation[]; origin: string }) => {
          const message = {
            type: 'SLOTSWAP_SEAT_UPDATES',
            origin: payload.origin,
            updates: payload.updates,
          };
          // 1. BroadcastChannel bridge
          try {
            const ch = new BroadcastChannel('slotswap-live-updates');
            ch.postMessage(message);
            ch.close();
          } catch {
            // fallback below
          }
          // 2. window.postMessage bridge
          window.postMessage(message, '*');
          // 3. localStorage event bridge
          try {
            localStorage.setItem(
              'slotswap:live-updates',
              JSON.stringify({ origin: payload.origin, updates: payload.updates, ts: Date.now() }),
            );
          } catch {
            // ignore storage errors
          }
        },
        args: [{ updates, origin }],
      });
      delivered++;
    } catch {
      // Tab may be discarded or restricted
    }
  }
  return delivered;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'SLOTSWAP_OBSERVATIONS') return false;

  void (async () => {
    const observations: SeatObservation[] = Array.isArray(message.observations)
      ? message.observations
      : [];
    const deltas: SeatObservation[] = Array.isArray(message.deltas) ? message.deltas : [];
    const origin = String(message.origin ?? 'unknown');

    const stored = await chrome.storage.local.get(KEYS.lastSeatMap);
    const prevMap: Record<string, number> = stored[KEYS.lastSeatMap] ?? {};
    const nextMap: Record<string, number> = { ...prevMap };

    const openedDrops: SeatObservation[] = [];

    for (const obs of observations) {
      const prev = prevMap[obs.sectionId];
      if (prev === 0 && obs.seatsOpen > 0) {
        openedDrops.push(obs);
      }
      nextMap[obs.sectionId] = obs.seatsOpen;
    }

    const syncedAt = new Date().toISOString();
    const savePayload: Record<string, unknown> = {
      [KEYS.lastSeatMap]: nextMap,
      [KEYS.lastSyncAt]: syncedAt,
      [KEYS.lastOrigin]: origin,
    };

    if (deltas.length > 0) {
      savePayload[KEYS.lastDropPreview] = deltas.slice(0, 10);
    }

    await chrome.storage.local.set(savePayload);

    // Fire native Chrome notification for any 0 -> 1+ seat opening
    for (const drop of openedDrops.slice(0, 3)) {
      const slotLabel = [drop.theorySlot, drop.labSlot].filter(Boolean).join(' + ');
      chrome.notifications.create(`slotswap-${drop.sectionId}-${Date.now()}`, {
        type: 'basic',
        iconUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        title: `SlotSwap: ${drop.courseCode} Opened (${drop.seatsOpen}/${drop.seatsTotal})`,
        message: `${slotLabel} · ${drop.professor}`,
        priority: 2,
      });
    }

    const deliveredTabs =
      deltas.length > 0 ? await forwardToSlotSwapTabs(deltas, origin) : 0;

    sendResponse({
      ok: true,
      syncedAt,
      deltaCount: deltas.length,
      openedCount: openedDrops.length,
      deliveredTabs,
    });
  })();

  return true;
});
