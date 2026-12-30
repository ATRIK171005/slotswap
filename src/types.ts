export type DayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI';

export const DAYS: DayOfWeek[] = ['MON', 'TUE', 'WED', 'THU', 'FRI'];

export const DAY_LABELS: Record<DayOfWeek, string> = {
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
};

export type SlotCategory = 'theory' | 'tutorial' | 'special' | 'lab';

export interface SlotInterval {
  day: DayOfWeek;
  /** Minutes from midnight, e.g. 480 = 08:00 */
  start: number;
  /** Minutes from midnight, e.g. 530 = 08:50 */
  end: number;
  category: SlotCategory;
  batch: 'morning' | 'evening';
}

export type SlotMap = Record<string, SlotInterval[]>;

export interface CampusProfile {
  id: string;
  name: string;
  shortName: string;
  description: string;
  isCustom?: boolean;
  slots: SlotMap;
}

export interface CourseSection {
  id: string;
  courseCode: string;
  courseTitle: string;
  credits: number;
  /** Compound theory/tutorial/special slot expression e.g. "A1+TA1" */
  theorySlot: string;
  /** Compound lab slot expression e.g. "L23+L24" or "" if theory-only */
  labSlot: string;
  professor: string;
  venue: string;
  seatsOpen: number;
  seatsTotal: number;
  /** Optional lab venue */
  labVenue?: string;
}

export interface Course {
  code: string;
  title: string;
  credits: number;
  /** Hex or tailwind color key */
  color: CourseColorKey;
  /** Whether user is currently trying to register/swap this course */
  selected: boolean;
  sections: CourseSection[];
}

export type CourseColorKey =
  | 'violet'
  | 'sky'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'cyan'
  | 'fuchsia'
  | 'orange';

export type BatchPreference = 'any' | 'morning' | 'evening';

export interface HardConstraints {
  noEarlyMorning: boolean;
  noEveningLabs: boolean;
  freeAfternoons: DayOfWeek[];
  freeFullDays: DayOfWeek[];
  /** Latest allowed class end time in minutes from midnight (0 = no limit) */
  latestEndMinutes: number;
  /** Max allowed scheduled hours per day (0 = no limit) */
  maxDailyHours: number;
  excludedProfessors: string[];
  excludedVenues: string[];
  openSeatsOnly: boolean;
}

export interface SoftPreferences {
  preferredProfessors: string[];
  preferredVenues: string[];
  preferredBatch: BatchPreference;
  minimizeGaps: boolean;
  compactDays: boolean;
  preferEarlyFinish: boolean;
  /** Optional buffer in minutes between consecutive classes (penalizes tight theory-to-lab transitions) */
  bufferMinutes: number;
}

export interface ConstraintsState {
  hard: HardConstraints;
  soft: SoftPreferences;
  /** Map of courseCode -> locked sectionId that must be used by the solver */
  pinnedSections?: Record<string, string>;
}

export interface TimetableBlock {
  section: CourseSection;
  courseColor: CourseColorKey;
  slotCode: string;
  day: DayOfWeek;
  start: number;
  end: number;
  category: SlotCategory;
  batch: 'morning' | 'evening';
  /** Marks paired lab session group e.g. "L23+L24" */
  atomicGroup?: string;
}

export interface ScoreBreakdownItem {
  label: string;
  delta: number;
  kind: 'positive' | 'negative' | 'neutral';
}

export interface TimetableSolution {
  id: string;
  rank: number;
  sections: CourseSection[];
  blocks: TimetableBlock[];
  score: number;
  tags: string[];
  breakdown: ScoreBreakdownItem[];
  metrics: {
    totalGapMinutes: number;
    activeDays: number;
    morningBlocks: number;
    eveningBlocks: number;
    hasEarlyMorning: boolean;
    tightTransitions: number;
    preferredProfHits: number;
    fullSections: number;
  };
}

export interface RelaxSuggestion {
  constraintKey: string;
  label: string;
  reason: string;
  resultingCount: number;
  actionType:
    | 'disable_no_early'
    | 'disable_no_evening_labs'
    | 'clear_free_afternoon'
    | 'clear_free_full_day'
    | 'clear_latest_end'
    | 'clear_max_daily'
    | 'disable_open_only'
    | 'remove_excluded_prof'
    | 'remove_excluded_venue';
  actionValue?: string;
}

export type SimulationMode =
  | 'normal'
  | 'rush'
  | 'wave'
  | 'snatch'
  | 'calm';

export interface SolverResult {
  solutions: TimetableSolution[];
  totalValidCount: number;
  evaluatedCombinations: number;
  elapsedMs: number;
  diagnostics: string[];
  suggestions: RelaxSuggestion[];
}

export interface SavedTimetable {
  id: string;
  name: string;
  savedAt: string;
  score: number;
  sections: CourseSection[];
}

export interface WatchAlert {
  id: string;
  sectionId: string;
  courseCode: string;
  courseTitle: string;
  slotLabel: string;
  professor: string;
  previousSeats: number;
  newSeats: number;
  seatsTotal: number;
  timestamp: string;
  source: 'simulator' | 'extension' | 'manual';
  read: boolean;
}

export interface ExtensionSeatUpdate {
  courseCode: string;
  sectionId?: string;
  theorySlot?: string;
  labSlot?: string;
  professor?: string;
  seatsOpen: number;
  seatsTotal: number;
  venue?: string;
  observedAt: string;
}

export interface ExtensionBridgeState {
  connected: boolean;
  origin: string | null;
  lastSyncAt: string | null;
  lastDeltaCount: number;
  source: 'none' | 'extension' | 'bookmarklet' | 'manual';
}

export type SwapPreviewResult = {
  targetSection: CourseSection;
  replacedSection: CourseSection | null;
  conflicts: Array<{
    existing: CourseSection;
    slotA: string;
    slotB: string;
    day: DayOfWeek;
    start: number;
    end: number;
  }>;
  canDirectSwap: boolean;
  scoreBefore: number;
  scoreAfter: number | null;
};
