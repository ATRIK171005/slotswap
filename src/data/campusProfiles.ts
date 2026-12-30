import defaultSlotsJson from './ffcsSlots.json';
import type { CampusProfile, SlotInterval, SlotMap } from '../types';

const DEFAULT_SLOTS = defaultSlotsJson as unknown as SlotMap;

function shiftSlots(slots: SlotMap, morningShiftMin: number, eveningShiftMin: number): SlotMap {
  const out: SlotMap = {};
  for (const [code, intervals] of Object.entries(slots)) {
    out[code] = intervals.map((iv) => {
      const delta = iv.batch === 'morning' ? morningShiftMin : eveningShiftMin;
      return {
        ...iv,
        start: Math.max(420, iv.start + delta),
        end: Math.min(1260, iv.end + delta),
      };
    });
  }
  return out;
}

export const CAMPUS_PROFILES: CampusProfile[] = [
  {
    id: 'vellore',
    name: 'VIT Vellore (Standard FFCS)',
    shortName: 'Vellore',
    description: '08:00–12:50 morning theory, 14:00–19:50 evening theory, L1–L60 lab pairs.',
    slots: DEFAULT_SLOTS,
  },
  {
    id: 'chennai',
    name: 'VIT Chennai',
    shortName: 'Chennai',
    description: '08:00 morning start with standard A1–G2, TA1–TDD2, V1–V7, and L1–L60 blocks.',
    slots: DEFAULT_SLOTS,
  },
  {
    id: 'ap',
    name: 'VIT-AP (Amaravati)',
    shortName: 'VIT-AP',
    description: 'Shifted +30m morning / 0m evening template (override with official campus JSON anytime).',
    slots: shiftSlots(DEFAULT_SLOTS, 30, 0),
  },
  {
    id: 'bhopal',
    name: 'VIT Bhopal',
    shortName: 'Bhopal',
    description: 'Shifted +30m morning / -15m evening template (override with official campus JSON anytime).',
    slots: shiftSlots(DEFAULT_SLOTS, 30, -15),
  },
];

const VALID_DAYS = new Set(['MON', 'TUE', 'WED', 'THU', 'FRI']);
const VALID_CATS = new Set(['theory', 'tutorial', 'special', 'lab']);
const VALID_BATCH = new Set(['morning', 'evening']);

export function validateSlotMapJson(raw: unknown): { ok: true; data: SlotMap; count: number } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Root JSON must be an object mapping slot codes to interval arrays.' };
  }
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length === 0) {
    return { ok: false, error: 'Slot map JSON cannot be empty.' };
  }
  const parsed: SlotMap = {};
  for (const [key, val] of entries) {
    const code = key.trim().toUpperCase();
    if (!code) continue;
    if (!Array.isArray(val) || val.length === 0) {
      return { ok: false, error: `Slot "${code}" must map to a non-empty array of intervals.` };
    }
    const intervals: SlotInterval[] = [];
    for (const item of val) {
      if (!item || typeof item !== 'object') {
        return { ok: false, error: `Invalid interval object inside slot "${code}".` };
      }
      const iv = item as Record<string, unknown>;
      const day = String(iv.day ?? '').toUpperCase();
      const start = Number(iv.start);
      const end = Number(iv.end);
      const category = String(iv.category ?? (code.startsWith('L') ? 'lab' : code.startsWith('V') ? 'special' : code.startsWith('T') ? 'tutorial' : 'theory'));
      const batch = String(iv.batch ?? (start < 800 ? 'morning' : 'evening'));

      if (!VALID_DAYS.has(day)) {
        return { ok: false, error: `Slot "${code}" has invalid day "${String(iv.day)}". Use MON–FRI.` };
      }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > 1440 || start >= end) {
        return { ok: false, error: `Slot "${code}" has invalid time range (${start}–${end}).` };
      }
      if (!VALID_CATS.has(category)) {
        return { ok: false, error: `Slot "${code}" has invalid category "${category}".` };
      }
      if (!VALID_BATCH.has(batch)) {
        return { ok: false, error: `Slot "${code}" has invalid batch "${batch}".` };
      }
      intervals.push({
        day: day as SlotInterval['day'],
        start,
        end,
        category: category as SlotInterval['category'],
        batch: batch as SlotInterval['batch'],
      });
    }
    parsed[code] = intervals;
  }
  return { ok: true, data: parsed, count: Object.keys(parsed).length };
}
