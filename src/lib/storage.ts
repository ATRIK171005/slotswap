import type { Course, CourseSection, ExtensionSeatUpdate } from '../types';
import { COLOR_CYCLE } from './colors';

export const STORAGE_KEYS = {
  courses: 'slotswap:courses:v1',
  constraints: 'slotswap:constraints:v1',
  watchlist: 'slotswap:watchlist:v1',
  savedTimetables: 'slotswap:saved:v1',
  alerts: 'slotswap:alerts:v1',
  campusProfileId: 'slotswap:campus-id:v1',
  customSlotMap: 'slotswap:custom-slots:v1',
  extensionBridge: 'slotswap:ext-bridge:v1',
  liveFeedKey: 'slotswap:live-updates',
};

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Parse JSON or CSV pasted course sections into normalized CourseSection objects.
 */
export function parseCoursesInput(raw: string): { sections: CourseSection[]; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { sections: [], error: 'Paste JSON or CSV course data first.' };

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const sections: CourseSection[] = arr.map((row: Record<string, unknown>, idx: number) => {
        const courseCode = String(row.courseCode ?? row.code ?? '').trim().toUpperCase();
        const theorySlot = String(row.theorySlot ?? row.slot ?? '').trim().toUpperCase();
        const labSlot = String(row.labSlot ?? '').trim().toUpperCase();
        if (!courseCode || (!theorySlot && !labSlot)) {
          throw new Error(`Row ${idx + 1} needs courseCode and theorySlot/labSlot.`);
        }
        const seatsTotal = Math.max(1, Number(row.seatsTotal ?? row.total ?? 60));
        const seatsOpen = Math.max(0, Math.min(seatsTotal, Number(row.seatsOpen ?? row.open ?? 0)));
        return {
          id: String(row.id ?? `${courseCode}-${theorySlot || labSlot}-${idx + 1}`),
          courseCode,
          courseTitle: String(row.courseTitle ?? row.title ?? courseCode).trim(),
          credits: Math.max(1, Number(row.credits ?? 3)),
          theorySlot,
          labSlot,
          professor: String(row.professor ?? row.faculty ?? 'TBA').trim(),
          venue: String(row.venue ?? 'TBA').trim(),
          labVenue: row.labVenue ? String(row.labVenue).trim() : undefined,
          seatsOpen,
          seatsTotal,
        };
      });
      return { sections };
    } catch (err) {
      return { sections: [], error: err instanceof Error ? err.message : 'Invalid JSON format.' };
    }
  }

  // CSV format: courseCode,courseTitle,credits,theorySlot,labSlot,professor,venue,seatsOpen,seatsTotal
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { sections: [], error: 'No CSV lines found.' };

  const startIdx = lines[0].toLowerCase().includes('coursecode') ? 1 : 0;
  const sections: CourseSection[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 4) {
      return {
        sections: [],
        error: `CSV line ${i + 1} has too few columns. Expected: courseCode,title,credits,theorySlot,labSlot,professor,venue,seatsOpen,seatsTotal`,
      };
    }
    const [courseCodeRaw, title, creditsRaw, theorySlotRaw, labSlotRaw = '', professor = 'TBA', venue = 'TBA', openRaw = '0', totalRaw = '60'] = cols;
    const courseCode = courseCodeRaw.toUpperCase();
    const theorySlot = theorySlotRaw.toUpperCase();
    const labSlot = labSlotRaw.toUpperCase();
    if (!courseCode || (!theorySlot && !labSlot)) {
      return { sections: [], error: `CSV line ${i + 1} missing courseCode or slot.` };
    }
    const seatsTotal = Math.max(1, Number(totalRaw) || 60);
    const seatsOpen = Math.max(0, Math.min(seatsTotal, Number(openRaw) || 0));
    sections.push({
      id: `${courseCode}-${theorySlot || labSlot}-${Date.now()}-${i}`,
      courseCode,
      courseTitle: title || courseCode,
      credits: Math.max(1, Number(creditsRaw) || 3),
      theorySlot,
      labSlot,
      professor: professor || 'TBA',
      venue: venue || 'TBA',
      seatsOpen,
      seatsTotal,
    });
  }
  return { sections };
}

export function mergeSectionsIntoCourses(existing: Course[], incoming: CourseSection[]): Course[] {
  const next = existing.map((c) => ({ ...c, sections: c.sections.slice() }));
  for (const sec of incoming) {
    const course = next.find((c) => c.code === sec.courseCode);
    if (course) {
      const idx = course.sections.findIndex((s) => s.id === sec.id);
      if (idx >= 0) course.sections[idx] = sec;
      else course.sections.push(sec);
      course.selected = true;
    } else {
      next.push({
        code: sec.courseCode,
        title: sec.courseTitle,
        credits: sec.credits,
        color: COLOR_CYCLE[next.length % COLOR_CYCLE.length],
        selected: true,
        sections: [sec],
      });
    }
  }
  return next;
}

/**
 * Parse JSON or CSV seat snapshot updates (from extension bridge, bookmarklet, or manual paste).
 */
export function parseSeatSnapshot(raw: string): { updates: ExtensionSeatUpdate[]; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { updates: [], error: 'Paste a seat snapshot JSON or CSV payload.' };

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as { updates?: unknown[] }).updates)
          ? (parsed as { updates: unknown[] }).updates
          : [parsed];
      const updates: ExtensionSeatUpdate[] = list.map((item, idx) => {
        const row = item as Record<string, unknown>;
        const courseCode = String(row.courseCode ?? row.code ?? '').trim().toUpperCase();
        if (!courseCode) throw new Error(`Entry ${idx + 1} is missing courseCode.`);
        const seatsTotal = Math.max(1, Number(row.seatsTotal ?? row.total ?? 60));
        const seatsOpen = Math.max(0, Number(row.seatsOpen ?? row.open ?? 0));
        return {
          courseCode,
          sectionId: row.sectionId ? String(row.sectionId).trim() : undefined,
          theorySlot: row.theorySlot ? String(row.theorySlot).trim().toUpperCase() : undefined,
          labSlot: row.labSlot ? String(row.labSlot).trim().toUpperCase() : undefined,
          professor: row.professor ? String(row.professor).trim() : undefined,
          venue: row.venue ? String(row.venue).trim() : undefined,
          seatsOpen,
          seatsTotal,
          observedAt: row.observedAt ? String(row.observedAt) : new Date().toISOString(),
        };
      });
      return { updates };
    } catch (err) {
      return { updates: [], error: err instanceof Error ? err.message : 'Invalid JSON payload.' };
    }
  }

  // CSV: courseCode,sectionId,theorySlot,labSlot,professor,seatsOpen,seatsTotal
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const startIdx = lines[0]?.toLowerCase().includes('coursecode') ? 1 : 0;
  const updates: ExtensionSeatUpdate[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 3) {
      return {
        updates: [],
        error: `Line ${i + 1}: expected courseCode,sectionId,theorySlot,labSlot,professor,seatsOpen,seatsTotal`,
      };
    }
    const [courseCode, sectionId, theorySlot, labSlot, professor, openRaw, totalRaw] = cols;
    const seatsOpen = Number(openRaw ?? cols[cols.length - 2] ?? 0);
    const seatsTotal = Math.max(1, Number(totalRaw ?? cols[cols.length - 1] ?? 60));
    updates.push({
      courseCode: courseCode.toUpperCase(),
      sectionId: sectionId || undefined,
      theorySlot: theorySlot ? theorySlot.toUpperCase() : undefined,
      labSlot: labSlot ? labSlot.toUpperCase() : undefined,
      professor: professor || undefined,
      seatsOpen: Math.max(0, Number.isFinite(seatsOpen) ? seatsOpen : 0),
      seatsTotal,
      observedAt: new Date().toISOString(),
    });
  }
  return { updates };
}
