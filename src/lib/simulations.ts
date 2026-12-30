import type { CourseSection, ExtensionSeatUpdate, SimulationMode } from '../types';

export interface SimModeConfig {
  id: SimulationMode;
  label: string;
  shortLabel: string;
  description: string;
  intervalMs: number;
}

export const SIMULATION_MODES: SimModeConfig[] = [
  {
    id: 'normal',
    label: 'Normal Add-Drop',
    shortLabel: 'Normal',
    description: 'Steady seat openings and drops every ~3.5s.',
    intervalMs: 3500,
  },
  {
    id: 'rush',
    label: 'Rush Hour Surge',
    shortLabel: 'Rush',
    description: 'Frantic ~1.2s registration-minute churn.',
    intervalMs: 1200,
  },
  {
    id: 'wave',
    label: 'Mass Drop Wave',
    shortLabel: 'Wave',
    description: 'Burst waves opening 2–3 full slots together.',
    intervalMs: 4200,
  },
  {
    id: 'snatch',
    label: 'Seat Snatch Stress',
    shortLabel: 'Snatch',
    description: 'Seats fill rapidly — brief 1-seat windows.',
    intervalMs: 1800,
  },
  {
    id: 'calm',
    label: 'Night Calm',
    shortLabel: 'Calm',
    description: 'Slow, quiet late-night seat drops (~7s).',
    intervalMs: 7000,
  },
];

export function generateSimUpdates(
  mode: SimulationMode,
  allSections: CourseSection[],
  watchedIds: string[],
): ExtensionSeatUpdate[] {
  if (allSections.length === 0) return [];
  const watchedSet = new Set(watchedIds);
  const watchedFull = allSections.filter((s) => watchedSet.has(s.id) && s.seatsOpen === 0);
  const now = new Date().toISOString();

  const toUpdate = (sec: CourseSection, nextOpen: number): ExtensionSeatUpdate => ({
    courseCode: sec.courseCode,
    sectionId: sec.id,
    theorySlot: sec.theorySlot,
    labSlot: sec.labSlot,
    professor: sec.professor,
    seatsOpen: Math.max(0, Math.min(sec.seatsTotal, nextOpen)),
    seatsTotal: sec.seatsTotal,
    observedAt: now,
  });

  if (mode === 'wave') {
    // Open 2–3 full slots in one burst (prioritizing watched)
    const pool = watchedFull.length > 0 ? watchedFull : allSections.filter((s) => s.seatsOpen === 0);
    const source = pool.length > 0 ? pool : allSections;
    const shuffled = [...source].sort(() => Math.random() - 0.5);
    const count = Math.min(shuffled.length, 2 + Math.floor(Math.random() * 2));
    return shuffled.slice(0, count).map((s) => toUpdate(s, 2 + Math.floor(Math.random() * 4)));
  }

  if (mode === 'snatch') {
    // Seats fill quickly; rare 1-seat opening on watched full slots
    const openOnes = allSections.filter((s) => s.seatsOpen > 0);
    if (watchedFull.length > 0 && Math.random() < 0.22) {
      const target = watchedFull[Math.floor(Math.random() * watchedFull.length)];
      return [toUpdate(target, 1)];
    }
    if (openOnes.length > 0) {
      const target = openOnes[Math.floor(Math.random() * openOnes.length)];
      const drop = Math.min(target.seatsOpen, 1 + Math.floor(Math.random() * 3));
      return [toUpdate(target, target.seatsOpen - drop)];
    }
    const target = allSections[Math.floor(Math.random() * allSections.length)];
    return [toUpdate(target, 1)];
  }

  if (mode === 'rush') {
    // Rapid 2-section churn
    const updates: ExtensionSeatUpdate[] = [];
    const picks = new Set<string>();
    for (let i = 0; i < 2; i++) {
      let target: CourseSection;
      if (i === 0 && watchedFull.length > 0 && Math.random() < 0.6) {
        target = watchedFull[Math.floor(Math.random() * watchedFull.length)];
      } else {
        target = allSections[Math.floor(Math.random() * allSections.length)];
      }
      if (picks.has(target.id)) continue;
      picks.add(target.id);
      const nextOpen =
        target.seatsOpen === 0
          ? 1 + Math.floor(Math.random() * 2)
          : Math.max(0, target.seatsOpen + (Math.random() < 0.65 ? -1 : 1));
      updates.push(toUpdate(target, nextOpen));
    }
    return updates;
  }

  // 'normal' and 'calm'
  const bias = mode === 'calm' ? 0.7 : 0.55;
  if (watchedFull.length > 0 && Math.random() < bias) {
    const target = watchedFull[Math.floor(Math.random() * watchedFull.length)];
    return [toUpdate(target, 1 + Math.floor(Math.random() * 3))];
  }
  const target = allSections[Math.floor(Math.random() * allSections.length)];
  const nextOpen =
    target.seatsOpen === 0
      ? 1 + Math.floor(Math.random() * 3)
      : target.seatsOpen + (Math.random() < 0.55 ? -1 : 1);
  return [toUpdate(target, nextOpen)];
}
