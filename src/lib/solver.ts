import type {
  ConstraintsState,
  Course,
  CourseColorKey,
  CourseSection,
  DayOfWeek,
  RelaxSuggestion,
  ScoreBreakdownItem,
  SlotInterval,
  SlotMap,
  SolverResult,
  SwapPreviewResult,
  TimetableBlock,
  TimetableSolution,
} from '../types';

export interface ExpandedSlot {
  code: string;
  interval: SlotInterval;
  atomicGroup?: string;
}

export interface ExpandResult {
  codes: string[];
  expanded: ExpandedSlot[];
  unknownCodes: string[];
  atomicGroups: string[];
}

const LAB_CODE_RE = /^L(\d{1,2})$/;

/**
 * Parses compound FFCS slot expressions like "A1+TA1", "L23+L24", or "A1+TA1+L31+L32".
 * Automatically detects paired lab sessions (e.g. L1+L2, L23+L24) and marks them as atomic groups.
 */
export function expandSlotExpr(expr: string, slotMap: SlotMap): ExpandResult {
  const cleaned = expr.trim().toUpperCase();
  if (!cleaned) {
    return { codes: [], expanded: [], unknownCodes: [], atomicGroups: [] };
  }

  const rawTokens = cleaned
    .split(/[\s+,/]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  // Deduplicate while preserving order
  const codes = Array.from(new Set(rawTokens));
  const unknownCodes: string[] = [];
  const expanded: ExpandedSlot[] = [];
  const atomicGroupByCode = new Map<string, string>();
  const atomicGroupsSet = new Set<string>();

  // Detect atomic lab pairs (L(odd)+L(odd+1)) so a lab block is never split
  const codeSet = new Set(codes);
  for (const code of codes) {
    const match = LAB_CODE_RE.exec(code);
    if (!match) continue;
    const num = Number(match[1]);
    if (num >= 1 && num <= 60 && num % 2 === 1) {
      const partner = `L${num + 1}`;
      if (codeSet.has(partner)) {
        const groupLabel = `${code}+${partner}`;
        atomicGroupByCode.set(code, groupLabel);
        atomicGroupByCode.set(partner, groupLabel);
        atomicGroupsSet.add(groupLabel);
      }
    }
  }

  for (const code of codes) {
    const intervals = slotMap[code];
    if (!intervals || intervals.length === 0) {
      unknownCodes.push(code);
      continue;
    }
    const atomicGroup = atomicGroupByCode.get(code);
    for (const interval of intervals) {
      expanded.push({ code, interval, atomicGroup });
    }
  }

  return {
    codes,
    expanded,
    unknownCodes,
    atomicGroups: Array.from(atomicGroupsSet),
  };
}

/** True interval overlap check on the same day. Back-to-back intervals (a.end === b.start) do NOT overlap. */
export function intervalsOverlap(a: SlotInterval, b: SlotInterval): boolean {
  return a.day === b.day && a.start < b.end && b.start < a.end;
}

export function buildSectionBlocks(
  section: CourseSection,
  courseColor: CourseColorKey,
  slotMap: SlotMap,
): TimetableBlock[] {
  const combinedExpr = [section.theorySlot, section.labSlot].filter(Boolean).join('+');
  const { expanded } = expandSlotExpr(combinedExpr, slotMap);
  return expanded.map((item) => ({
    section,
    courseColor,
    slotCode: item.code,
    day: item.interval.day,
    start: item.interval.start,
    end: item.interval.end,
    category: item.interval.category,
    batch: item.interval.batch,
    atomicGroup: item.atomicGroup,
  }));
}

interface CompiledSection {
  section: CourseSection;
  courseColor: CourseColorKey;
  blocks: TimetableBlock[];
  blocksByDay: Record<DayOfWeek, TimetableBlock[]>;
  hasEarlyMorning: boolean;
  hasEveningLab: boolean;
  maxEnd: number;
  hasAfternoonOn: Record<DayOfWeek, boolean>;
  hasAnyOn: Record<DayOfWeek, boolean>;
}

const EMPTY_DAYS = (): Record<DayOfWeek, TimetableBlock[]> => ({
  MON: [],
  TUE: [],
  WED: [],
  THU: [],
  FRI: [],
});

function compileSection(
  section: CourseSection,
  courseColor: CourseColorKey,
  slotMap: SlotMap,
): CompiledSection {
  const blocks = buildSectionBlocks(section, courseColor, slotMap);
  const blocksByDay = EMPTY_DAYS();
  let hasEarlyMorning = false;
  let hasEveningLab = false;
  let maxEnd = 0;
  const hasAfternoonOn: Record<DayOfWeek, boolean> = {
    MON: false,
    TUE: false,
    WED: false,
    THU: false,
    FRI: false,
  };
  const hasAnyOn: Record<DayOfWeek, boolean> = {
    MON: false,
    TUE: false,
    WED: false,
    THU: false,
    FRI: false,
  };

  for (const b of blocks) {
    blocksByDay[b.day].push(b);
    hasAnyOn[b.day] = true;
    if (b.start < 540) hasEarlyMorning = true; // 08:00–08:59 start
    if (b.category === 'lab' && b.batch === 'evening') hasEveningLab = true;
    if (b.end > maxEnd) maxEnd = b.end;
    if (b.end > 840) hasAfternoonOn[b.day] = true; // Runs into 14:00+ afternoon
  }

  return { section, courseColor, blocks, blocksByDay, hasEarlyMorning, hasEveningLab, maxEnd, hasAfternoonOn, hasAnyOn };
}

function sectionPassesHard(cs: CompiledSection, hard: ConstraintsState['hard']): string | null {
  if (hard.openSeatsOnly && cs.section.seatsOpen <= 0) {
    return 'No open seats';
  }
  if (hard.noEarlyMorning && cs.hasEarlyMorning) {
    return '8:00 AM class/lab';
  }
  if (hard.noEveningLabs && cs.hasEveningLab) {
    return 'Evening lab (L31–L60)';
  }
  if (hard.latestEndMinutes > 0 && cs.maxEnd > hard.latestEndMinutes) {
    return `Ends past ${Math.floor(hard.latestEndMinutes / 60)}:${String(hard.latestEndMinutes % 60).padStart(2, '0')}`;
  }
  for (const day of hard.freeFullDays ?? []) {
    if (cs.hasAnyOn[day]) {
      return `${day} occupied`;
    }
  }
  for (const day of hard.freeAfternoons) {
    if (cs.hasAfternoonOn[day]) {
      return `${day} afternoon occupied`;
    }
  }
  const profLower = cs.section.professor.toLowerCase();
  for (const banned of hard.excludedProfessors) {
    if (banned.trim() && profLower.includes(banned.trim().toLowerCase())) {
      return `Excluded prof (${banned})`;
    }
  }
  const venueLower = `${cs.section.venue} ${cs.section.labVenue ?? ''}`.toLowerCase();
  for (const bannedVenue of hard.excludedVenues ?? []) {
    if (bannedVenue.trim() && venueLower.includes(bannedVenue.trim().toLowerCase())) {
      return `Excluded venue (${bannedVenue})`;
    }
  }
  return null;
}

function conflictsWithChosen(candidate: CompiledSection, chosen: CompiledSection[]): boolean {
  for (const existing of chosen) {
    for (const day of ['MON', 'TUE', 'WED', 'THU', 'FRI'] as DayOfWeek[]) {
      const aList = candidate.blocksByDay[day];
      if (aList.length === 0) continue;
      const bList = existing.blocksByDay[day];
      if (bList.length === 0) continue;
      for (const a of aList) {
        for (const b of bList) {
          if (a.start < b.end && b.start < a.end) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

export function scoreTimetable(
  blocks: TimetableBlock[],
  sections: CourseSection[],
  constraints: ConstraintsState,
): {
  score: number;
  tags: string[];
  breakdown: ScoreBreakdownItem[];
  metrics: TimetableSolution['metrics'];
} {
  const { soft, hard } = constraints;
  const byDay: Record<DayOfWeek, TimetableBlock[]> = EMPTY_DAYS();
  let morningBlocks = 0;
  let eveningBlocks = 0;
  let hasEarlyMorning = false;

  for (const b of blocks) {
    byDay[b.day].push(b);
    if (b.batch === 'morning') morningBlocks++;
    else eveningBlocks++;
    if (b.start < 540) hasEarlyMorning = true;
  }

  let totalGapMinutes = 0;
  let activeDays = 0;
  let tightTransitions = 0;

  for (const day of ['MON', 'TUE', 'WED', 'THU', 'FRI'] as DayOfWeek[]) {
    const dayBlocks = byDay[day].slice().sort((a, b) => a.start - b.start);
    if (dayBlocks.length === 0) continue;
    activeDays++;

    // Only count gaps > 10 min (10 min between regular FFCS periods is normal break)
    // and check tight transitions against bufferMinutes (especially theory <-> lab)
    for (let i = 1; i < dayBlocks.length; i++) {
      const prev = dayBlocks[i - 1];
      const curr = dayBlocks[i];
      const gap = curr.start - prev.end;
      // Ignore continuous back-to-back paired labs (gap === 0, both lab)
      // and exclude the official 13:00-14:00 (780-840) lunch break from idle gap totals.
      if (gap > 10) {
        const lunchOverlap = Math.max(0, Math.min(curr.start, 840) - Math.max(prev.end, 780));
        const netGap = Math.max(0, gap - lunchOverlap);
        if (netGap > 10) {
          totalGapMinutes += netGap;
        }
      }
      if (soft.bufferMinutes > 0 && gap >= 0 && gap < soft.bufferMinutes) {
        const sameAtomicPair =
          prev.atomicGroup &&
          curr.atomicGroup &&
          prev.atomicGroup === curr.atomicGroup &&
          prev.section.id === curr.section.id;
        if (!sameAtomicPair) {
          tightTransitions++;
        }
      }
    }
  }

  const prefProfsLower = soft.preferredProfessors
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  const prefVenuesLower = (soft.preferredVenues ?? [])
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  let preferredProfHits = 0;
  let preferredVenueHits = 0;
  let fullSections = 0;
  let latestEndAll = 0;
  for (const b of blocks) {
    if (b.end > latestEndAll) latestEndAll = b.end;
  }
  for (const sec of sections) {
    if (sec.seatsOpen <= 0) fullSections++;
    const pLower = sec.professor.toLowerCase();
    if (prefProfsLower.some((pref) => pLower.includes(pref))) {
      preferredProfHits++;
    }
    const vLower = `${sec.venue} ${sec.labVenue ?? ''}`.toLowerCase();
    if (prefVenuesLower.some((pref) => vLower.includes(pref))) {
      preferredVenueHits++;
    }
  }

  let score = 70;
  const breakdown: ScoreBreakdownItem[] = [];
  const tags: string[] = [];

  // Early morning check
  if (!hasEarlyMorning) {
    score += 6;
    breakdown.push({ label: 'No 8:00 AM classes', delta: 6, kind: 'positive' });
    tags.push('No 8 AMs');
  } else {
    score -= 6;
    breakdown.push({ label: 'Has 8:00 AM class/lab', delta: -6, kind: 'negative' });
  }

  // Preferred professors
  if (preferredProfHits > 0) {
    const delta = Math.min(18, preferredProfHits * 6);
    score += delta;
    breakdown.push({
      label: `Preferred professor (${preferredProfHits}x)`,
      delta,
      kind: 'positive',
    });
    tags.push(preferredProfHits === 1 ? 'Preferred Prof' : `${preferredProfHits} Preferred Profs`);
  }

  // Preferred venues / campus blocks
  if (preferredVenueHits > 0) {
    const delta = Math.min(10, preferredVenueHits * 3);
    score += delta;
    breakdown.push({
      label: `Preferred block (${preferredVenueHits}x)`,
      delta,
      kind: 'positive',
    });
    tags.push('Preferred Block');
  }

  // Prefer earlier finish
  if (soft.preferEarlyFinish && latestEndAll > 0) {
    const delta = latestEndAll <= 800 ? 6 : latestEndAll <= 1010 ? 3 : latestEndAll <= 1130 ? -2 : -5;
    score += delta;
    breakdown.push({
      label: `Latest finish (${Math.floor(latestEndAll / 60)}:${String(latestEndAll % 60).padStart(2, '0')})`,
      delta,
      kind: delta > 0 ? 'positive' : delta < 0 ? 'negative' : 'neutral',
    });
    if (latestEndAll <= 960) tags.push('Early Finish');
  }

  // Batch preference
  const totalBlocks = morningBlocks + eveningBlocks;
  if (soft.preferredBatch !== 'any' && totalBlocks > 0) {
    const ratio =
      soft.preferredBatch === 'morning'
        ? morningBlocks / totalBlocks
        : eveningBlocks / totalBlocks;
    const delta = Math.round((ratio - 0.5) * 20); // -10..+10
    score += delta;
    breakdown.push({
      label: `${soft.preferredBatch === 'morning' ? 'Morning' : 'Evening'} batch alignment (${Math.round(ratio * 100)}%)`,
      delta,
      kind: delta > 0 ? 'positive' : delta < 0 ? 'negative' : 'neutral',
    });
    if (ratio >= 0.7) {
      tags.push(soft.preferredBatch === 'morning' ? 'Morning Batch' : 'Evening Batch');
    }
  }

  // Gap minimization
  if (soft.minimizeGaps) {
    let gapDelta = 0;
    if (totalGapMinutes === 0) gapDelta = 10;
    else if (totalGapMinutes <= 60) gapDelta = 6;
    else if (totalGapMinutes <= 120) gapDelta = 2;
    else if (totalGapMinutes <= 240) gapDelta = -4;
    else gapDelta = -10;
    score += gapDelta;
    breakdown.push({
      label: `Idle gaps (${totalGapMinutes} min/wk)`,
      delta: gapDelta,
      kind: gapDelta > 0 ? 'positive' : gapDelta < 0 ? 'negative' : 'neutral',
    });
    if (totalGapMinutes === 0) tags.push('0 gaps');
    else if (totalGapMinutes <= 60) tags.push('Low gaps');
  } else if (totalGapMinutes === 0) {
    tags.push('0 gaps');
  }

  // Compact days
  if (soft.compactDays && activeDays > 0) {
    const dayDelta = activeDays <= 3 ? 8 : activeDays === 4 ? 4 : -2;
    score += dayDelta;
    breakdown.push({
      label: `Schedule spread (${activeDays} days)`,
      delta: dayDelta,
      kind: dayDelta > 0 ? 'positive' : 'negative',
    });
    if (activeDays <= 4) tags.push(`${activeDays} Days`);
  }

  // Buffer minutes / tight transitions
  if (soft.bufferMinutes > 0) {
    if (tightTransitions === 0) {
      score += 4;
      breakdown.push({
        label: `Clean ${soft.bufferMinutes}m transition buffer`,
        delta: 4,
        kind: 'positive',
      });
    } else {
      const delta = -Math.min(15, tightTransitions * 3);
      score += delta;
      breakdown.push({
        label: `${tightTransitions} tight transition${tightTransitions === 1 ? '' : 's'} (<${soft.bufferMinutes}m)`,
        delta,
        kind: 'negative',
      });
    }
  }

  // Open seat bonus
  if (fullSections === 0) {
    score += 4;
    breakdown.push({ label: 'All selected slots open', delta: 4, kind: 'positive' });
    tags.push('All Open');
  } else {
    score -= Math.min(8, fullSections * 2);
    breakdown.push({
      label: `${fullSections} full slot${fullSections === 1 ? '' : 's'} (watch required)`,
      delta: -Math.min(8, fullSections * 2),
      kind: 'negative',
    });
    tags.push(`${fullSections} Full`);
  }

  // Free afternoon badge tags
  for (const day of hard.freeAfternoons) {
    tags.push(`${day[0]}${day.slice(1).toLowerCase()} PM Free`);
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  return {
    score: finalScore,
    tags: tags.slice(0, 5),
    breakdown,
    metrics: {
      totalGapMinutes,
      activeDays,
      morningBlocks,
      eveningBlocks,
      hasEarlyMorning,
      tightTransitions,
      preferredProfHits,
      fullSections,
    },
  };
}

function runBacktracking(
  courses: Course[],
  constraints: ConstraintsState,
  slotMap: SlotMap,
  maxCollect = 500,
): {
  combos: CompiledSection[][];
  evaluatedCombinations: number;
  emptyCourses: Array<{ code: string; reasons: string[] }>;
} {
  const activeCourses = courses.filter((c) => c.selected && c.sections.length > 0);
  if (activeCourses.length === 0) {
    return { combos: [], evaluatedCombinations: 0, emptyCourses: [] };
  }

  const emptyCourses: Array<{ code: string; reasons: string[] }> = [];
  const filteredGroups: CompiledSection[][] = [];
  const pinnedMap = constraints.pinnedSections ?? {};

  for (const course of activeCourses) {
    const pinnedId = pinnedMap[course.code];
    const reasons = new Set<string>();
    const valid: CompiledSection[] = [];
    for (const sec of course.sections) {
      if (pinnedId && sec.id !== pinnedId) {
        reasons.add('Locked to another section');
        continue;
      }
      const compiled = compileSection(sec, course.color, slotMap);
      // When user explicitly locks a section, honor it even if a soft/hard filter would drop it (except conflicts)
      const reject = pinnedId ? null : sectionPassesHard(compiled, constraints.hard);
      if (reject) {
        reasons.add(reject);
      } else {
        valid.push(compiled);
      }
    }
    if (valid.length === 0) {
      emptyCourses.push({ code: course.code, reasons: Array.from(reasons) });
    }
    filteredGroups.push(valid);
  }

  if (emptyCourses.length > 0) {
    return { combos: [], evaluatedCombinations: 0, emptyCourses };
  }

  // MRV ordering: search courses with fewest options first for fast pruning
  filteredGroups.sort((a, b) => a.length - b.length);

  const combos: CompiledSection[][] = [];
  const chosen: CompiledSection[] = [];
  let evaluatedCombinations = 0;

  function exceedsMaxDaily(chosenList: CompiledSection[]): boolean {
    const limitMin = (constraints.hard.maxDailyHours ?? 0) * 60;
    if (limitMin <= 0) return false;
    for (const day of ['MON', 'TUE', 'WED', 'THU', 'FRI'] as DayOfWeek[]) {
      let mins = 0;
      for (const cs of chosenList) {
        for (const b of cs.blocksByDay[day]) mins += b.end - b.start;
      }
      if (mins > limitMin) return true;
    }
    return false;
  }

  function dfs(depth: number) {
    if (combos.length >= maxCollect) return;
    if (depth === filteredGroups.length) {
      if (!exceedsMaxDaily(chosen)) {
        combos.push(chosen.slice());
      }
      return;
    }
    const candidates = filteredGroups[depth];
    for (let i = 0; i < candidates.length; i++) {
      evaluatedCombinations++;
      const cand = candidates[i];
      if (conflictsWithChosen(cand, chosen)) continue;
      chosen.push(cand);
      if (!exceedsMaxDaily(chosen)) {
        dfs(depth + 1);
      }
      chosen.pop();
      if (combos.length >= maxCollect) return;
    }
  }

  dfs(0);
  return { combos, evaluatedCombinations, emptyCourses: [] };
}

export function solveTimetables(
  courses: Course[],
  constraints: ConstraintsState,
  slotMap: SlotMap,
  topN = 20,
): SolverResult {
  const t0 = performance.now();
  const activeCourses = courses.filter((c) => c.selected);

  if (activeCourses.length === 0) {
    return {
      solutions: [],
      totalValidCount: 0,
      evaluatedCombinations: 0,
      elapsedMs: Number((performance.now() - t0).toFixed(2)),
      diagnostics: ['Select at least one course from the left sidebar to generate timetables.'],
      suggestions: [],
    };
  }

  const { combos, evaluatedCombinations, emptyCourses } = runBacktracking(
    activeCourses,
    constraints,
    slotMap,
    400,
  );

  if (combos.length > 0) {
    const scored: TimetableSolution[] = combos.map((combo) => {
      const blocks = combo.flatMap((c) => c.blocks);
      const sections = combo.map((c) => c.section);
      const { score, tags, breakdown, metrics } = scoreTimetable(blocks, sections, constraints);
      const id = sections
        .map((s) => s.id)
        .sort()
        .join('|');
      return {
        id,
        rank: 0,
        sections,
        blocks,
        score,
        tags,
        breakdown,
        metrics,
      };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.metrics.totalGapMinutes !== b.metrics.totalGapMinutes) {
        return a.metrics.totalGapMinutes - b.metrics.totalGapMinutes;
      }
      return a.metrics.fullSections - b.metrics.fullSections;
    });

    const top = scored.slice(0, topN).map((sol, idx) => ({ ...sol, rank: idx + 1 }));
    return {
      solutions: top,
      totalValidCount: combos.length,
      evaluatedCombinations,
      elapsedMs: Number((performance.now() - t0).toFixed(2)),
      diagnostics: [],
      suggestions: [],
    };
  }

  // Zero solutions — diagnose and test single-constraint relaxations
  const diagnostics: string[] = [];
  if (emptyCourses.length > 0) {
    for (const ec of emptyCourses) {
      diagnostics.push(
        `${ec.code} has 0 eligible sections (${ec.reasons.join(', ') || 'no sections added'}).`,
      );
    }
  } else {
    diagnostics.push(
      'Every individual course has valid sections, but all combinations have a slot/time overlap.',
    );
  }

  const suggestions: RelaxSuggestion[] = [];

  if (constraints.hard.openSeatsOnly) {
    const relaxed: ConstraintsState = {
      ...constraints,
      hard: { ...constraints.hard, openSeatsOnly: false },
    };
    const r = runBacktracking(activeCourses, relaxed, slotMap, 100);
    if (r.combos.length > 0) {
      suggestions.push({
        constraintKey: 'openSeatsOnly',
        label: 'Allow Full Slots (Preview & Watch)',
        reason: 'Showing full slots reveals dream timetables you can add to your Watchlist.',
        resultingCount: r.combos.length,
        actionType: 'disable_open_only',
      });
    }
  }

  if (constraints.hard.noEarlyMorning) {
    const relaxed: ConstraintsState = {
      ...constraints,
      hard: { ...constraints.hard, noEarlyMorning: false },
    };
    const r = runBacktracking(activeCourses, relaxed, slotMap, 100);
    if (r.combos.length > 0) {
      suggestions.push({
        constraintKey: 'noEarlyMorning',
        label: 'Allow 8:00 AM classes / labs',
        reason: 'Early morning slots (A1–E1, L1–L2, L7–L8, etc.) unlock conflict-free options.',
        resultingCount: r.combos.length,
        actionType: 'disable_no_early',
      });
    }
  }

  for (const day of constraints.hard.freeAfternoons) {
    const relaxed: ConstraintsState = {
      ...constraints,
      hard: {
        ...constraints.hard,
        freeAfternoons: constraints.hard.freeAfternoons.filter((d) => d !== day),
      },
    };
    const r = runBacktracking(activeCourses, relaxed, slotMap, 100);
    if (r.combos.length > 0) {
      suggestions.push({
        constraintKey: `freeAfternoon:${day}`,
        label: `Drop "Free ${day[0]}${day.slice(1).toLowerCase()} Afternoon"`,
        reason: `Unlocks afternoon theory/lab blocks on ${day}.`,
        resultingCount: r.combos.length,
        actionType: 'clear_free_afternoon',
        actionValue: day,
      });
    }
  }

  for (const prof of constraints.hard.excludedProfessors) {
    const relaxed: ConstraintsState = {
      ...constraints,
      hard: {
        ...constraints.hard,
        excludedProfessors: constraints.hard.excludedProfessors.filter((p) => p !== prof),
      },
    };
    const r = runBacktracking(activeCourses, relaxed, slotMap, 100);
    if (r.combos.length > 0) {
      suggestions.push({
        constraintKey: `prof:${prof}`,
        label: `Remove blacklist for "${prof}"`,
        reason: `Restores sections taught by ${prof}.`,
        resultingCount: r.combos.length,
        actionType: 'remove_excluded_prof',
        actionValue: prof,
      });
    }
  }

  if (constraints.hard.noEveningLabs) {
    const relaxed: ConstraintsState = {
      ...constraints,
      hard: { ...constraints.hard, noEveningLabs: false },
    };
    const r = runBacktracking(activeCourses, relaxed, slotMap, 100);
    if (r.combos.length > 0) {
      suggestions.push({
        constraintKey: 'noEveningLabs',
        label: 'Allow evening labs (L31–L60)',
        reason: 'Re-enables afternoon/evening lab sessions.',
        resultingCount: r.combos.length,
        actionType: 'disable_no_evening_labs',
      });
    }
  }

  if (constraints.hard.latestEndMinutes > 0) {
    const relaxed: ConstraintsState = {
      ...constraints,
      hard: { ...constraints.hard, latestEndMinutes: 0 },
    };
    const r = runBacktracking(activeCourses, relaxed, slotMap, 100);
    if (r.combos.length > 0) {
      suggestions.push({
        constraintKey: 'latestEndMinutes',
        label: 'Remove latest end-time cap',
        reason: 'Allows later evening theory and lab slots.',
        resultingCount: r.combos.length,
        actionType: 'clear_latest_end',
      });
    }
  }

  if (constraints.hard.maxDailyHours > 0) {
    const relaxed: ConstraintsState = {
      ...constraints,
      hard: { ...constraints.hard, maxDailyHours: 0 },
    };
    const r = runBacktracking(activeCourses, relaxed, slotMap, 100);
    if (r.combos.length > 0) {
      suggestions.push({
        constraintKey: 'maxDailyHours',
        label: 'Remove max daily hours cap',
        reason: 'Allows days with heavier class clustering.',
        resultingCount: r.combos.length,
        actionType: 'clear_max_daily',
      });
    }
  }

  for (const day of constraints.hard.freeFullDays ?? []) {
    const relaxed: ConstraintsState = {
      ...constraints,
      hard: {
        ...constraints.hard,
        freeFullDays: (constraints.hard.freeFullDays ?? []).filter((d) => d !== day),
      },
    };
    const r = runBacktracking(activeCourses, relaxed, slotMap, 100);
    if (r.combos.length > 0) {
      suggestions.push({
        constraintKey: `freeFullDay:${day}`,
        label: `Drop "Full ${day[0]}${day.slice(1).toLowerCase()} Off"`,
        reason: `Allows scheduling classes on ${day}.`,
        resultingCount: r.combos.length,
        actionType: 'clear_free_full_day',
        actionValue: day,
      });
    }
  }

  for (const venue of constraints.hard.excludedVenues ?? []) {
    const relaxed: ConstraintsState = {
      ...constraints,
      hard: {
        ...constraints.hard,
        excludedVenues: (constraints.hard.excludedVenues ?? []).filter((v) => v !== venue),
      },
    };
    const r = runBacktracking(activeCourses, relaxed, slotMap, 100);
    if (r.combos.length > 0) {
      suggestions.push({
        constraintKey: `venue:${venue}`,
        label: `Allow "${venue}" block again`,
        reason: `Restores sections held in ${venue}.`,
        resultingCount: r.combos.length,
        actionType: 'remove_excluded_venue',
        actionValue: venue,
      });
    }
  }

  suggestions.sort((a, b) => b.resultingCount - a.resultingCount);

  return {
    solutions: [],
    totalValidCount: 0,
    evaluatedCombinations,
    elapsedMs: Number((performance.now() - t0).toFixed(2)),
    diagnostics,
    suggestions,
  };
}

export function previewSectionSwap(
  currentSections: CourseSection[],
  targetSection: CourseSection,
  courses: Course[],
  constraints: ConstraintsState,
  slotMap: SlotMap,
): SwapPreviewResult {
  const colorByCode = new Map<string, CourseColorKey>();
  for (const c of courses) colorByCode.set(c.code, c.color);

  const replacedSection =
    currentSections.find((s) => s.courseCode === targetSection.courseCode) ?? null;

  const remaining = currentSections.filter((s) => s.courseCode !== targetSection.courseCode);
  const targetBlocks = buildSectionBlocks(
    targetSection,
    colorByCode.get(targetSection.courseCode) ?? 'violet',
    slotMap,
  );

  const conflicts: SwapPreviewResult['conflicts'] = [];
  for (const existing of remaining) {
    const existingBlocks = buildSectionBlocks(
      existing,
      colorByCode.get(existing.courseCode) ?? 'sky',
      slotMap,
    );
    for (const tb of targetBlocks) {
      for (const eb of existingBlocks) {
        if (tb.day === eb.day && tb.start < eb.end && eb.start < tb.end) {
          conflicts.push({
            existing,
            slotA: tb.slotCode,
            slotB: eb.slotCode,
            day: tb.day,
            start: Math.max(tb.start, eb.start),
            end: Math.min(tb.end, eb.end),
          });
        }
      }
    }
  }

  const currentBlocks = currentSections.flatMap((s) =>
    buildSectionBlocks(s, colorByCode.get(s.courseCode) ?? 'violet', slotMap),
  );
  const scoreBefore = scoreTimetable(currentBlocks, currentSections, constraints).score;

  const canDirectSwap = conflicts.length === 0;
  let scoreAfter: number | null = null;
  if (canDirectSwap) {
    const nextSections = [...remaining, targetSection];
    const nextBlocks = nextSections.flatMap((s) =>
      buildSectionBlocks(s, colorByCode.get(s.courseCode) ?? 'violet', slotMap),
    );
    scoreAfter = scoreTimetable(nextBlocks, nextSections, constraints).score;
  }

  return {
    targetSection,
    replacedSection,
    conflicts,
    canDirectSwap,
    scoreBefore,
    scoreAfter,
  };
}

/**
 * Returns every section of `courseCode` annotated with whether it fits cleanly
 * into `currentSections` without overlapping any other course.
 */
export function findCompatibleAlternatives(
  courseCode: string,
  currentSections: CourseSection[],
  courses: Course[],
  constraints: ConstraintsState,
  slotMap: SlotMap,
): Array<{ section: CourseSection; isCurrent: boolean; canSwap: boolean; conflictCount: number; scoreDelta: number | null }> {
  const course = courses.find((c) => c.code === courseCode);
  if (!course) return [];
  const current = currentSections.find((s) => s.courseCode === courseCode);

  return course.sections.map((section) => {
    const isCurrent = current?.id === section.id;
    if (isCurrent) {
      return { section, isCurrent: true, canSwap: true, conflictCount: 0, scoreDelta: 0 };
    }
    const preview = previewSectionSwap(currentSections, section, courses, constraints, slotMap);
    return {
      section,
      isCurrent: false,
      canSwap: preview.canDirectSwap,
      conflictCount: preview.conflicts.length,
      scoreDelta:
        preview.scoreAfter !== null ? preview.scoreAfter - preview.scoreBefore : null,
    };
  });
}
