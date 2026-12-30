import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  Radio,
  RotateCcw,
  Settings2,
  Sparkles,
  Sun,
  Wand2,
  X,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CommandPalette, type CommandItem } from './components/CommandPalette';
import { CompareView } from './components/CompareView';
import { ConstraintPanel } from './components/ConstraintPanel';
import { CourseSidebar } from './components/CourseSidebar';
import { ExportMenu } from './components/ExportMenu';
import { GuideView } from './components/GuideView';
import { Header } from './components/Header';
import { InsightsBar } from './components/InsightsBar';
import {
  AddCourseModal,
  CampusSettingsModal,
  ImportFriendPlanModal,
  SnapshotPasteModal,
  SwapPreviewModal,
} from './components/Modals';
import { TimetableGrid } from './components/TimetableGrid';
import { ToastContainer } from './components/ToastContainer';
import { WatchlistPanel } from './components/WatchlistPanel';
import { CAMPUS_PROFILES } from './data/campusProfiles';
import { INITIAL_WATCHLIST_IDS, SAMPLE_COURSES } from './data/sampleCourses';
import {
  fireBrowserNotification,
  playSeatDropChime,
  requestNotificationPermission,
} from './lib/alerts';
import { COURSE_COLOR_STYLES } from './lib/colors';
import {
  buildPlanJson,
  exportTimetableToICS,
  exportTimetableToPNG,
  formatTimetableText,
} from './lib/export';
import { generateSimUpdates, SIMULATION_MODES } from './lib/simulations';
import {
  findCompatibleAlternatives,
  previewSectionSwap,
  solveTimetables,
} from './lib/solver';
import {
  STORAGE_KEYS,
  loadJson,
  mergeSectionsIntoCourses,
  saveJson,
} from './lib/storage';
import { combinedSlotLabel, formatDuration, seatStatus } from './lib/time';
import type {
  CampusProfile,
  ConstraintsState,
  Course,
  CourseColorKey,
  CourseSection,
  ExtensionBridgeState,
  ExtensionSeatUpdate,
  RelaxSuggestion,
  SavedTimetable,
  SimulationMode,
  SlotMap,
  SwapPreviewResult,
  WatchAlert,
} from './types';

const DEFAULT_CONSTRAINTS: ConstraintsState = {
  hard: {
    noEarlyMorning: false,
    noEveningLabs: false,
    freeAfternoons: ['FRI'],
    freeFullDays: [],
    latestEndMinutes: 0,
    maxDailyHours: 0,
    excludedProfessors: [],
    excludedVenues: [],
    openSeatsOnly: false,
  },
  soft: {
    preferredProfessors: ['Dr. Ramesh Babu K', 'Dr. Sneha Kulkarni'],
    preferredVenues: [],
    preferredBatch: 'morning',
    minimizeGaps: true,
    compactDays: true,
    preferEarlyFinish: false,
    bufferMinutes: 10,
  },
};

function buildInitialSaved(courses: Course[], slotMap: SlotMap): SavedTimetable[] {
  const res = solveTimetables(
    courses,
    {
      ...DEFAULT_CONSTRAINTS,
      hard: { ...DEFAULT_CONSTRAINTS.hard, openSeatsOnly: false },
    },
    slotMap,
    4,
  );
  const picks: SavedTimetable[] = [];
  if (res.solutions[0]) {
    picks.push({
      id: 'saved-best',
      name: 'Ideal Target (#1)',
      savedAt: new Date().toISOString(),
      score: res.solutions[0].score,
      sections: res.solutions[0].sections,
    });
  }
  const alt = res.solutions.find(
    (s, i) =>
      i > 0 &&
      s.sections.some(
        (sec) => res.solutions[0].sections.find((x) => x.courseCode === sec.courseCode)?.id !== sec.id,
      ),
  );
  if (alt) {
    picks.push({
      id: 'saved-backup',
      name: 'Backup Plan',
      savedAt: new Date().toISOString(),
      score: alt.score,
      sections: alt.sections,
    });
  }
  return picks;
}

export function App() {
  const [courses, setCourses] = useState<Course[]>(() =>
    loadJson(STORAGE_KEYS.courses, SAMPLE_COURSES),
  );
  const [constraints, setConstraints] = useState<ConstraintsState>(() => {
    const stored = loadJson<Partial<ConstraintsState> | null>(STORAGE_KEYS.constraints, null);
    return {
      hard: { ...DEFAULT_CONSTRAINTS.hard, ...(stored?.hard ?? {}) },
      soft: { ...DEFAULT_CONSTRAINTS.soft, ...(stored?.soft ?? {}) },
    };
  });
  const [watchlistIds, setWatchlistIds] = useState<string[]>(() =>
    loadJson(STORAGE_KEYS.watchlist, INITIAL_WATCHLIST_IDS),
  );
  const [alerts, setAlerts] = useState<WatchAlert[]>(() =>
    loadJson(STORAGE_KEYS.alerts, []),
  );
  const [campusProfileId, setCampusProfileId] = useState<string>(() =>
    loadJson(STORAGE_KEYS.campusProfileId, 'vellore'),
  );
  const [customSlotMeta, setCustomSlotMeta] = useState<{
    label: string;
    slots: SlotMap;
  } | null>(() => loadJson(STORAGE_KEYS.customSlotMap, null));

  const activeCampus: CampusProfile = useMemo(() => {
    if (customSlotMeta) {
      return {
        id: 'custom',
        name: customSlotMeta.label,
        shortName: customSlotMeta.label.slice(0, 12),
        description: 'User-uploaded custom FFCS slot mapping.',
        isCustom: true,
        slots: customSlotMeta.slots,
      };
    }
    return CAMPUS_PROFILES.find((p) => p.id === campusProfileId) ?? CAMPUS_PROFILES[0];
  }, [campusProfileId, customSlotMeta]);

  const [savedTimetables, setSavedTimetables] = useState<SavedTimetable[]>(() => {
    const stored = loadJson<SavedTimetable[] | null>(STORAGE_KEYS.savedTimetables, null);
    if (stored) return stored;
    return buildInitialSaved(SAMPLE_COURSES, CAMPUS_PROFILES[0].slots);
  });

  const [bridge, setBridge] = useState<ExtensionBridgeState>(() =>
    loadJson(STORAGE_KEYS.extensionBridge, {
      connected: false,
      origin: null,
      lastSyncAt: null,
      lastDeltaCount: 0,
      source: 'none',
    }),
  );

  const [leftTab, setLeftTab] = useState<'courses' | 'filters'>('courses');
  const [toasts, setToasts] = useState<WatchAlert[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'grid' | 'compare' | 'guide'>('grid');
  const [simulating, setSimulating] = useState(false);
  const [simMode, setSimMode] = useState<SimulationMode>('normal');
  const [simStats, setSimStats] = useState({ ticks: 0, drops: 0 });
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [snapshotModalOpen, setSnapshotModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [friendModalOpen, setFriendModalOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [swapPreview, setSwapPreview] = useState<SwapPreviewResult | null>(null);
  const [showInsights, setShowInsights] = useState(false);
  const [expandedSwapCourse, setExpandedSwapCourse] = useState<string | null>(null);
  const [pinnedSections, setPinnedSections] = useState<Record<string, string>>(() =>
    loadJson('slotswap:pinned:v1', {}),
  );
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
      return Notification.permission;
    },
  );

  // Persist to localStorage
  useEffect(() => saveJson(STORAGE_KEYS.courses, courses), [courses]);
  useEffect(() => saveJson(STORAGE_KEYS.constraints, constraints), [constraints]);
  useEffect(() => saveJson(STORAGE_KEYS.watchlist, watchlistIds), [watchlistIds]);
  useEffect(() => saveJson(STORAGE_KEYS.alerts, alerts.slice(0, 50)), [alerts]);
  useEffect(() => saveJson(STORAGE_KEYS.savedTimetables, savedTimetables), [savedTimetables]);
  useEffect(() => saveJson(STORAGE_KEYS.campusProfileId, campusProfileId), [campusProfileId]);
  useEffect(() => saveJson(STORAGE_KEYS.customSlotMap, customSlotMeta), [customSlotMeta]);
  useEffect(() => saveJson(STORAGE_KEYS.extensionBridge, bridge), [bridge]);
  useEffect(() => saveJson('slotswap:pinned:v1', pinnedSections), [pinnedSections]);

  const colorByCode = useMemo(() => {
    const m = new Map<string, CourseColorKey>();
    courses.forEach((c) => m.set(c.code, c.color));
    return m;
  }, [courses]);

  const allProfessors = useMemo(
    () =>
      Array.from(
        new Set(courses.flatMap((c) => c.sections.map((s) => s.professor))),
      ).sort(),
    [courses],
  );

  const allVenues = useMemo(() => {
    const blocks = new Set<string>();
    for (const c of courses) {
      for (const s of c.sections) {
        const prefix = s.venue.split('-')[0]?.trim().toUpperCase();
        if (prefix) blocks.add(prefix);
        if (s.labVenue) {
          const lp = s.labVenue.split('-')[0]?.trim().toUpperCase();
          if (lp) blocks.add(lp);
        }
      }
    }
    return Array.from(blocks).sort();
  }, [courses]);

  const pinnedCount = Object.keys(pinnedSections).length;
  const activeHardCount =
    (constraints.hard.noEarlyMorning ? 1 : 0) +
    (constraints.hard.noEveningLabs ? 1 : 0) +
    (constraints.hard.openSeatsOnly ? 1 : 0) +
    (constraints.hard.latestEndMinutes > 0 ? 1 : 0) +
    (constraints.hard.maxDailyHours > 0 ? 1 : 0) +
    constraints.hard.freeAfternoons.length +
    (constraints.hard.freeFullDays ?? []).length +
    constraints.hard.excludedProfessors.length +
    (constraints.hard.excludedVenues ?? []).length +
    pinnedCount;

  // Run solver instantaneously whenever state changes (honoring locked sections)
  const effectiveConstraints = useMemo<ConstraintsState>(
    () => ({ ...constraints, pinnedSections }),
    [constraints, pinnedSections],
  );
  const solverResult = useMemo(
    () => solveTimetables(courses, effectiveConstraints, activeCampus.slots, 20),
    [courses, effectiveConstraints, activeCampus.slots],
  );

  const safeIndex =
    solverResult.solutions.length === 0
      ? 0
      : Math.min(activeIndex, solverResult.solutions.length - 1);
  const activeSolution = solverResult.solutions[safeIndex] ?? null;

  // Keyboard arrow navigation & Cmd/Ctrl+K Command Palette
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
        return;
      }
      if (commandOpen) return;
      if (viewMode !== 'grid' || solverResult.solutions.length <= 1) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % solverResult.solutions.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveIndex(
          (prev) => (prev - 1 + solverResult.solutions.length) % solverResult.solutions.length,
        );
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [commandOpen, viewMode, solverResult.solutions.length]);

  const coursesRef = useRef(courses);
  const watchlistRef = useRef(watchlistIds);
  useEffect(() => {
    coursesRef.current = courses;
    watchlistRef.current = watchlistIds;
  }, [courses, watchlistIds]);

  const pushAlert = useCallback((alert: WatchAlert) => {
    setAlerts((prev) => [alert, ...prev].slice(0, 50));
    setToasts((prev) => [alert, ...prev].slice(0, 4));
    playSeatDropChime();
    fireBrowserNotification(
      `SlotSwap: ${alert.courseCode} Seat Opened!`,
      `${alert.slotLabel} · ${alert.previousSeats} → ${alert.newSeats}/${alert.seatsTotal} open (${alert.professor})`,
    );
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== alert.id));
    }, 9000);
  }, []);

  const applySeatUpdates = useCallback(
    (
      updates: ExtensionSeatUpdate[],
      source: 'simulator' | 'extension' | 'manual',
      origin?: string | null,
    ) => {
      if (!updates.length) return;
      const watchSet = new Set(watchlistRef.current);
      const triggered: WatchAlert[] = [];
      let changedCount = 0;

      const updatedCourses = coursesRef.current.map((course) => {
        const relevant = updates.filter((u) => u.courseCode === course.code);
        if (relevant.length === 0) return course;

        const nextSections = course.sections.map((sec) => {
          const match = relevant.find((u) => {
            if (u.sectionId && u.sectionId === sec.id) return true;
            if (
              u.theorySlot &&
              u.theorySlot.toUpperCase() === sec.theorySlot.toUpperCase() &&
              (!u.labSlot || u.labSlot.toUpperCase() === sec.labSlot.toUpperCase())
            ) {
              return true;
            }
            return false;
          });
          if (!match) return sec;
          const prevSeats = sec.seatsOpen;
          const nextSeats = Math.max(0, Math.min(match.seatsTotal || sec.seatsTotal, match.seatsOpen));
          if (nextSeats !== prevSeats) {
            changedCount++;
            if (prevSeats === 0 && nextSeats > 0 && watchSet.has(sec.id)) {
              triggered.push({
                id: `${sec.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                sectionId: sec.id,
                courseCode: sec.courseCode,
                courseTitle: sec.courseTitle,
                slotLabel: combinedSlotLabel(sec.theorySlot, sec.labSlot),
                professor: sec.professor,
                previousSeats: prevSeats,
                newSeats: nextSeats,
                seatsTotal: match.seatsTotal || sec.seatsTotal,
                timestamp: match.observedAt || new Date().toISOString(),
                source,
                read: false,
              });
            }
          }
          return {
            ...sec,
            seatsOpen: nextSeats,
            seatsTotal: match.seatsTotal || sec.seatsTotal,
          };
        });

        return { ...course, sections: nextSections };
      });

      setCourses(updatedCourses);
      triggered.forEach(pushAlert);

      if (source === 'simulator') {
        setSimStats((prev) => ({
          ticks: prev.ticks + 1,
          drops: prev.drops + triggered.length,
        }));
      }

      if (source !== 'simulator') {
        setBridge({
          connected: true,
          origin: origin ?? (source === 'manual' ? 'Manual Snapshot' : 'Extension'),
          lastSyncAt: new Date().toISOString(),
          lastDeltaCount: changedCount,
          source: source === 'extension' ? 'extension' : 'manual',
        });
      }
    },
    [pushAlert],
  );

  // Listen to Companion Extension / Bookmarklet bridge channels
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('slotswap-live-updates');
      channel.onmessage = (event) => {
        const data = event.data as {
          type?: string;
          updates?: ExtensionSeatUpdate[];
          origin?: string;
        };
        if (data?.type === 'SLOTSWAP_SEAT_UPDATES' && Array.isArray(data.updates)) {
          applySeatUpdates(data.updates, 'extension', data.origin ?? 'BroadcastChannel');
        }
      };
    } catch {
      // BroadcastChannel unavailable
    }

    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        updates?: ExtensionSeatUpdate[];
        origin?: string;
      };
      if (data?.type === 'SLOTSWAP_SEAT_UPDATES' && Array.isArray(data.updates)) {
        applySeatUpdates(data.updates, 'extension', data.origin ?? event.origin ?? 'Bridge');
      }
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEYS.liveFeedKey || !event.newValue) return;
      try {
        const payload = JSON.parse(event.newValue) as {
          updates?: ExtensionSeatUpdate[];
          origin?: string;
        };
        if (Array.isArray(payload.updates)) {
          applySeatUpdates(payload.updates, 'extension', payload.origin ?? 'localStorage Bridge');
        }
      } catch {
        // ignore malformed external writes
      }
    };

    window.addEventListener('message', onMessage);
    window.addEventListener('storage', onStorage);
    return () => {
      channel?.close();
      window.removeEventListener('message', onMessage);
      window.removeEventListener('storage', onStorage);
    };
  }, [applySeatUpdates]);

  // Multi-mode Simulated Live Add-Drop Feed engine
  useEffect(() => {
    if (!simulating) return;
    const modeCfg = SIMULATION_MODES.find((m) => m.id === simMode) ?? SIMULATION_MODES[0];
    const id = window.setInterval(() => {
      const allSecs = coursesRef.current.flatMap((c) => c.sections);
      const updates = generateSimUpdates(simMode, allSecs, watchlistRef.current);
      if (updates.length > 0) {
        applySeatUpdates(updates, 'simulator');
      }
    }, modeCfg.intervalMs);

    return () => window.clearInterval(id);
  }, [simulating, simMode, applySeatUpdates]);

  const handleTriggerInstantDrop = () => {
    const allSecs = coursesRef.current.flatMap((c) => c.sections);
    const watchSet = new Set(watchlistRef.current);
    const target =
      allSecs.find((s) => watchSet.has(s.id) && s.seatsOpen === 0) ??
      allSecs.find((s) => s.seatsOpen === 0) ??
      allSecs[0];
    if (!target) return;
    // Ensure it's watched so user immediately sees the toast + chime + alert log
    if (!watchSet.has(target.id)) {
      setWatchlistIds((prev) => [target.id, ...prev]);
      watchlistRef.current = [target.id, ...watchlistRef.current];
    }
    if (target.seatsOpen > 0) {
      // Drop to 0 first in state then fire 0 -> 2 opening alert directly
      setCourses((prev) =>
        prev.map((c) =>
          c.code === target.courseCode
            ? {
                ...c,
                sections: c.sections.map((s) =>
                  s.id === target.id ? { ...s, seatsOpen: 2 } : s,
                ),
              }
            : c,
        ),
      );
      pushAlert({
        id: `${target.id}-${Date.now()}`,
        sectionId: target.id,
        courseCode: target.courseCode,
        courseTitle: target.courseTitle,
        slotLabel: combinedSlotLabel(target.theorySlot, target.labSlot),
        professor: target.professor,
        previousSeats: 0,
        newSeats: 2,
        seatsTotal: target.seatsTotal,
        timestamp: new Date().toISOString(),
        source: 'simulator',
        read: false,
      });
      setSimStats((prev) => ({ ticks: prev.ticks + 1, drops: prev.drops + 1 }));
      return;
    }
    applySeatUpdates(
      [
        {
          courseCode: target.courseCode,
          sectionId: target.id,
          theorySlot: target.theorySlot,
          labSlot: target.labSlot,
          professor: target.professor,
          seatsOpen: 1 + Math.floor(Math.random() * 3),
          seatsTotal: target.seatsTotal,
          observedAt: new Date().toISOString(),
        },
      ],
      'simulator',
    );
  };

  const handleResetSeats = () => {
    const sampleSeatMap = new Map(
      SAMPLE_COURSES.flatMap((c) => c.sections.map((s) => [s.id, s.seatsOpen])),
    );
    setCourses((prev) =>
      prev.map((c) => ({
        ...c,
        sections: c.sections.map((s) => ({
          ...s,
          seatsOpen: sampleSeatMap.has(s.id) ? sampleSeatMap.get(s.id)! : s.seatsOpen,
        })),
      })),
    );
    setSimStats({ ticks: 0, drops: 0 });
  };

  // Handlers
  const toggleCourse = (code: string) => {
    setCourses((prev) =>
      prev.map((c) => (c.code === code ? { ...c, selected: !c.selected } : c)),
    );
    setActiveIndex(0);
  };

  const deleteCourse = (code: string) => {
    setCourses((prev) => prev.filter((c) => c.code !== code));
  };

  const deleteSection = (courseCode: string, sectionId: string) => {
    setCourses((prev) =>
      prev.map((c) =>
        c.code === courseCode
          ? { ...c, sections: c.sections.filter((s) => s.id !== sectionId) }
          : c,
      ),
    );
    setWatchlistIds((prev) => prev.filter((id) => id !== sectionId));
  };

  const toggleWatch = (sectionId: string) => {
    setWatchlistIds((prev) =>
      prev.includes(sectionId) ? prev.filter((id) => id !== sectionId) : [...prev, sectionId],
    );
  };

  const togglePin = (courseCode: string, sectionId: string) => {
    setPinnedSections((prev) => {
      const next = { ...prev };
      if (next[courseCode] === sectionId) {
        delete next[courseCode];
      } else {
        next[courseCode] = sectionId;
      }
      return next;
    });
    setActiveIndex(0);
  };

  const handleResetDemo = () => {
    setCourses(SAMPLE_COURSES);
    setConstraints(DEFAULT_CONSTRAINTS);
    setWatchlistIds(INITIAL_WATCHLIST_IDS);
    setPinnedSections({});
    setAlerts([]);
    setCustomSlotMeta(null);
    setCampusProfileId('vellore');
    setActiveIndex(0);
    setSavedTimetables(buildInitialSaved(SAMPLE_COURSES, CAMPUS_PROFILES[0].slots));
  };

  const handleImportSections = (incoming: CourseSection[]) => {
    setCourses((prev) => mergeSectionsIntoCourses(prev, incoming));
    setActiveIndex(0);
  };

  const handleSaveCurrent = () => {
    if (!activeSolution) return;
    const item: SavedTimetable = {
      id: `saved-${Date.now()}`,
      name: `Plan #${savedTimetables.length + 1} (${activeSolution.score} pts)`,
      savedAt: new Date().toISOString(),
      score: activeSolution.score,
      sections: activeSolution.sections,
    };
    setSavedTimetables((prev) => [item, ...prev]);
  };

  const handleApplySuggestion = (sug: RelaxSuggestion) => {
    setConstraints((prev) => {
      if (sug.actionType === 'disable_no_early') {
        return { ...prev, hard: { ...prev.hard, noEarlyMorning: false } };
      }
      if (sug.actionType === 'disable_no_evening_labs') {
        return { ...prev, hard: { ...prev.hard, noEveningLabs: false } };
      }
      if (sug.actionType === 'disable_open_only') {
        return { ...prev, hard: { ...prev.hard, openSeatsOnly: false } };
      }
      if (sug.actionType === 'clear_latest_end') {
        return { ...prev, hard: { ...prev.hard, latestEndMinutes: 0 } };
      }
      if (sug.actionType === 'clear_max_daily') {
        return { ...prev, hard: { ...prev.hard, maxDailyHours: 0 } };
      }
      if (sug.actionType === 'clear_free_afternoon' && sug.actionValue) {
        return {
          ...prev,
          hard: {
            ...prev.hard,
            freeAfternoons: prev.hard.freeAfternoons.filter((d) => d !== sug.actionValue),
          },
        };
      }
      if (sug.actionType === 'clear_free_full_day' && sug.actionValue) {
        return {
          ...prev,
          hard: {
            ...prev.hard,
            freeFullDays: (prev.hard.freeFullDays ?? []).filter((d) => d !== sug.actionValue),
          },
        };
      }
      if (sug.actionType === 'remove_excluded_prof' && sug.actionValue) {
        return {
          ...prev,
          hard: {
            ...prev.hard,
            excludedProfessors: prev.hard.excludedProfessors.filter(
              (p) => p !== sug.actionValue,
            ),
          },
        };
      }
      if (sug.actionType === 'remove_excluded_venue' && sug.actionValue) {
        return {
          ...prev,
          hard: {
            ...prev.hard,
            excludedVenues: (prev.hard.excludedVenues ?? []).filter(
              (v) => v !== sug.actionValue,
            ),
          },
        };
      }
      return prev;
    });
  };

  const handlePreviewSwap = (sectionId: string) => {
    const targetSection = courses.flatMap((c) => c.sections).find((s) => s.id === sectionId);
    if (!targetSection) return;
    const baseSections = activeSolution?.sections ?? savedTimetables[0]?.sections ?? [];
    setSwapPreview(
      previewSectionSwap(baseSections, targetSection, courses, constraints, activeCampus.slots),
    );
  };

  const handleApplySwap = (preview: SwapPreviewResult) => {
    const baseSections = activeSolution?.sections ?? savedTimetables[0]?.sections ?? [];
    const nextSections = [
      ...baseSections.filter((s) => s.courseCode !== preview.targetSection.courseCode),
      preview.targetSection,
    ];
    const saved: SavedTimetable = {
      id: `swap-${Date.now()}`,
      name: `Swapped ${preview.targetSection.courseCode} (${preview.targetSection.theorySlot})`,
      savedAt: new Date().toISOString(),
      score: preview.scoreAfter ?? preview.scoreBefore,
      sections: nextSections,
    };
    setSavedTimetables((prev) => [saved, ...prev]);
    setViewMode('compare');
  };

  const handleRequestNotif = async () => {
    setNotifPermission(await requestNotificationPermission());
  };

  const unreadAlerts = alerts.filter((a) => !a.read).length;

  const commandItems: CommandItem[] = [
    {
      id: 'view-grid',
      label: 'Switch to Timetable Grid',
      group: 'View',
      icon: <Sparkles className="h-4 w-4" />,
      run: () => setViewMode('grid'),
    },
    {
      id: 'view-compare',
      label: 'Compare Saved Plans',
      hint: `${savedTimetables.length} saved`,
      group: 'View',
      icon: <Columns2 className="h-4 w-4" />,
      run: () => setViewMode('compare'),
    },
    {
      id: 'view-guide',
      label: 'Open How-to Guide & FAQ',
      group: 'Help',
      icon: <BookOpen className="h-4 w-4" />,
      run: () => setViewMode('guide'),
    },
    {
      id: 'instant-drop',
      label: 'Trigger Instant Test Seat Drop',
      group: 'Watcher',
      icon: <Radio className="h-4 w-4" />,
      run: handleTriggerInstantDrop,
    },
    {
      id: 'toggle-insights',
      label: showInsights ? 'Hide Schedule Insights' : 'Show Schedule Insights',
      group: 'View',
      icon: <Sparkles className="h-4 w-4" />,
      run: () => setShowInsights((v) => !v),
    },
    {
      id: 'toggle-sim',
      label: simulating ? 'Stop Live Seat Simulation' : 'Start Live Seat Simulation',
      group: 'Watcher',
      icon: <Radio className="h-4 w-4" />,
      run: () => setSimulating((v) => !v),
    },
    {
      id: 'toggle-no8',
      label: constraints.hard.noEarlyMorning
        ? 'Allow 8:00 AM Classes'
        : 'Exclude 8:00 AM Classes',
      group: 'Filter',
      icon: <Sun className="h-4 w-4" />,
      run: () =>
        setConstraints((prev) => ({
          ...prev,
          hard: { ...prev.hard, noEarlyMorning: !prev.hard.noEarlyMorning },
        })),
    },
    ...(pinnedCount > 0
      ? [
          {
            id: 'clear-pins',
            label: `Unlock All Pinned Slots (${pinnedCount})`,
            group: 'Solver',
            icon: <Lock className="h-4 w-4" />,
            run: () => setPinnedSections({}),
          },
        ]
      : []),
    ...(activeSolution
      ? [
          {
            id: 'export-png',
            label: 'Download Timetable as PNG',
            group: 'Export',
            icon: <ImageIcon className="h-4 w-4" />,
            run: () =>
              exportTimetableToPNG(
                activeSolution.blocks,
                activeCampus.shortName,
                activeSolution.score,
                activeSolution.sections.reduce((s, x) => s + x.credits, 0),
              ),
          },
          {
            id: 'export-ics',
            label: 'Export Calendar (.ics)',
            group: 'Export',
            icon: <Calendar className="h-4 w-4" />,
            run: () =>
              exportTimetableToICS(activeSolution.blocks, `SlotSwap ${activeCampus.shortName}`),
          },
          {
            id: 'copy-text',
            label: 'Copy Slot Summary to Clipboard',
            group: 'Export',
            icon: <Copy className="h-4 w-4" />,
            run: () =>
              void navigator.clipboard?.writeText(
                formatTimetableText(
                  activeSolution.sections,
                  activeSolution.score,
                  activeCampus.shortName,
                ),
              ),
          },
        ]
      : []),
    {
      id: 'campus-settings',
      label: 'Switch Campus / Upload Slot JSON',
      group: 'Settings',
      icon: <Settings2 className="h-4 w-4" />,
      run: () => setSettingsModalOpen(true),
    },
    {
      id: 'reset-demo',
      label: 'Reset to Default Sample Dataset',
      group: 'Settings',
      icon: <RotateCcw className="h-4 w-4" />,
      run: handleResetDemo,
    },
  ];

  const renderLeftSidebarBody = (closeOnAdd = false) => (
    <div className="flex h-full flex-col">
      {/* Segmented tabs: Courses | Filters */}
      <div className="border-b border-white/[0.06] px-3 py-2.5">
        <div className="grid grid-cols-2 gap-0.5 rounded-lg bg-white/[0.04] p-0.5">
          <button
            type="button"
            onClick={() => setLeftTab('courses')}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              leftTab === 'courses'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Courses
          </button>
          <button
            type="button"
            onClick={() => setLeftTab('filters')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition ${
              leftTab === 'filters'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Filters
            {activeHardCount > 0 && (
              <span className="rounded-full bg-violet-500/25 px-1.5 py-px font-mono text-[9.5px] font-semibold text-violet-200">
                {activeHardCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {leftTab === 'courses' ? (
          <CourseSidebar
            courses={courses}
            watchlistIds={watchlistIds}
            pinnedSections={pinnedSections}
            onToggleCourse={toggleCourse}
            onDeleteCourse={deleteCourse}
            onDeleteSection={deleteSection}
            onToggleWatch={toggleWatch}
            onTogglePin={togglePin}
            onOpenAddModal={() => {
              if (closeOnAdd) setLeftDrawerOpen(false);
              setAddModalOpen(true);
            }}
          />
        ) : (
          <ConstraintPanel
            constraints={constraints}
            allProfessors={allProfessors}
            allVenues={allVenues}
            onChange={setConstraints}
            onResetFilters={() => setConstraints(DEFAULT_CONSTRAINTS)}
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#09090b] text-zinc-100">
      <Header
        campus={activeCampus}
        bridge={bridge}
        notifPermission={notifPermission}
        unreadAlerts={unreadAlerts}
        watchlistCount={watchlistIds.length}
        simulating={simulating}
        viewMode={viewMode}
        onToggleViewMode={setViewMode}
        onRequestNotif={handleRequestNotif}
        onOpenSnapshot={() => setSnapshotModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onOpenCommand={() => setCommandOpen(true)}
        onToggleLeftDrawer={() => setLeftDrawerOpen((v) => !v)}
        onToggleRightDrawer={() => setRightDrawerOpen((v) => !v)}
        onToggleSim={() => setSimulating((v) => !v)}
      />

      <div className="relative flex min-h-0 flex-1">
        {/* Desktop Left Sidebar */}
        <aside className="hidden w-[280px] shrink-0 flex-col border-r border-white/[0.06] bg-[#0b0b0e] lg:flex">
          {renderLeftSidebarBody(false)}
        </aside>

        {/* Mobile Left Drawer */}
        {leftDrawerOpen && (
          <div
            className="fixed inset-0 z-40 flex bg-black/70 backdrop-blur-xs lg:hidden"
            onClick={() => setLeftDrawerOpen(false)}
          >
            <aside
              className="flex h-full w-[290px] max-w-[88vw] flex-col border-r border-white/[0.08] bg-[#0b0b0e]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
                <span className="text-xs font-semibold text-zinc-200">Menu</span>
                <button
                  onClick={() => setLeftDrawerOpen(false)}
                  className="rounded p-1 text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1">{renderLeftSidebarBody(true)}</div>
            </aside>
          </div>
        )}

        {/* Main Center Canvas */}
        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-4 lg:px-6 lg:py-5">
          <div className="mx-auto max-w-[1160px] space-y-4">
            {/* Mobile View Switcher */}
            <div className="grid grid-cols-3 gap-0.5 rounded-lg bg-white/[0.04] p-0.5 sm:hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={`rounded-md py-1.5 text-xs font-medium ${
                  viewMode === 'grid' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                }`}
              >
                Timetable
              </button>
              <button
                onClick={() => setViewMode('compare')}
                className={`rounded-md py-1.5 text-xs font-medium ${
                  viewMode === 'compare' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                }`}
              >
                Compare
              </button>
              <button
                onClick={() => setViewMode('guide')}
                className={`rounded-md py-1.5 text-xs font-medium ${
                  viewMode === 'guide' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                }`}
              >
                Guide
              </button>
            </div>

            {viewMode === 'guide' ? (
              <GuideView
                onStartUsing={() => setViewMode('grid')}
                onTriggerDemoDrop={handleTriggerInstantDrop}
              />
            ) : viewMode === 'compare' ? (
              <CompareView
                savedTimetables={savedTimetables}
                courses={courses}
                slotMap={activeCampus.slots}
                watchlistIds={watchlistIds}
                onToggleWatch={toggleWatch}
                onDeleteSaved={(id) =>
                  setSavedTimetables((prev) => prev.filter((s) => s.id !== id))
                }
                onLoadSavedAsActive={(saved) => {
                  const idx = solverResult.solutions.findIndex(
                    (sol) =>
                      sol.sections
                        .map((s) => s.id)
                        .sort()
                        .join('|') ===
                      saved.sections
                        .map((s) => s.id)
                        .sort()
                        .join('|'),
                  );
                  if (idx >= 0) setActiveIndex(idx);
                  setViewMode('grid');
                }}
              />
            ) : solverResult.solutions.length === 0 ? (
              /* Clean zero-solution state */
              <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-white/[0.08] bg-[#0c0c0f] p-7">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-400">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-zinc-100">
                      No matching timetables
                    </h2>
                    <div className="mt-1.5 space-y-1 text-xs text-zinc-400">
                      {solverResult.diagnostics.map((d, i) => (
                        <p key={i}>{d}</p>
                      ))}
                    </div>

                    {solverResult.suggestions.length > 0 && (
                      <div className="mt-5 space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                          <Wand2 className="h-3.5 w-3.5 text-violet-400" />
                          Relax one constraint to unlock schedules:
                        </div>
                        <div className="space-y-2">
                          {solverResult.suggestions.map((sug) => (
                            <button
                              key={sug.constraintKey}
                              type="button"
                              onClick={() => handleApplySuggestion(sug)}
                              className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-left transition hover:bg-violet-500/12"
                            >
                              <div>
                                <div className="text-xs font-medium text-zinc-100">
                                  {sug.label}
                                </div>
                                <div className="mt-0.5 text-[11px] text-zinc-500">
                                  {sug.reason}
                                </div>
                              </div>
                              <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-300">
                                +{sug.resultingCount}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Clean Timetable Workspace */
              <div className="space-y-4">
                {/* Serene single-line toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    {/* Rank stepper */}
                    <div className="flex items-center rounded-lg bg-white/[0.04] p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveIndex(
                            (prev) =>
                              (prev - 1 + solverResult.solutions.length) %
                              solverResult.solutions.length,
                          )
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition hover:bg-white/[0.08] hover:text-zinc-100"
                        title="Previous (←)"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="min-w-[54px] text-center font-mono text-xs font-medium text-zinc-200">
                        {activeSolution!.rank}
                        <span className="text-zinc-600"> / {solverResult.solutions.length}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveIndex((prev) => (prev + 1) % solverResult.solutions.length)
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition hover:bg-white/[0.08] hover:text-zinc-100"
                        title="Next (→)"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Score / Insights toggle pill */}
                    <button
                      type="button"
                      onClick={() => setShowInsights((v) => !v)}
                      className={`inline-flex h-8 items-center gap-2 rounded-lg px-3 text-xs transition ${
                        showInsights
                          ? 'bg-violet-500/20 text-violet-100 ring-1 ring-inset ring-violet-400/35'
                          : 'bg-violet-500/12 hover:bg-violet-500/18'
                      }`}
                      title="Toggle credit load, daily hours & score breakdown"
                    >
                      <span className="font-medium text-violet-300">Match</span>
                      <span className="font-mono font-semibold text-zinc-100">
                        {activeSolution!.score}
                        <span className="text-zinc-500">/100</span>
                      </span>
                    </button>

                    {pinnedCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setPinnedSections({})}
                        className="inline-flex h-7 items-center gap-1 rounded-full bg-amber-500/12 px-2.5 text-[11px] font-medium text-amber-300 transition hover:bg-amber-500/20"
                        title="Click to unlock all pinned sections"
                      >
                        <Lock className="h-3 w-3" />
                        {pinnedCount} locked
                      </button>
                    )}

                    {/* Quiet summary meta */}
                    <div className="hidden items-center gap-2.5 text-xs text-zinc-500 md:flex">
                      <span>{formatDuration(activeSolution!.metrics.totalGapMinutes)} gap</span>
                      <span className="h-1 w-1 rounded-full bg-zinc-700" />
                      <span>{activeSolution!.metrics.activeDays} days</span>
                      <span className="h-1 w-1 rounded-full bg-zinc-700" />
                      <span className="font-mono text-[11px]">{solverResult.elapsedMs}ms</span>
                    </div>
                  </div>

                  {/* Export + Save actions */}
                  <div className="flex items-center gap-1.5">
                    <ExportMenu
                      onExportPNG={() =>
                        exportTimetableToPNG(
                          activeSolution!.blocks,
                          activeCampus.shortName,
                          activeSolution!.score,
                          activeSolution!.sections.reduce((s, x) => s + x.credits, 0),
                        )
                      }
                      onExportICS={() =>
                        exportTimetableToICS(
                          activeSolution!.blocks,
                          `SlotSwap ${activeCampus.shortName}`,
                        )
                      }
                      onCopyText={() =>
                        void navigator.clipboard?.writeText(
                          formatTimetableText(
                            activeSolution!.sections,
                            activeSolution!.score,
                            activeCampus.shortName,
                          ),
                        )
                      }
                      onCopyPlanJson={() =>
                        void navigator.clipboard?.writeText(
                          buildPlanJson(
                            `Shared Plan (${activeSolution!.score} pts)`,
                            activeSolution!.sections,
                            activeSolution!.score,
                          ),
                        )
                      }
                      onImportFriendPlan={() => setFriendModalOpen(true)}
                    />
                    <button
                      type="button"
                      onClick={handleSaveCurrent}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/[0.07] px-3 text-xs font-medium text-zinc-100 transition hover:bg-white/[0.12]"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      Save
                    </button>
                  </div>
                </div>

                {/* Collapsible Insights Analytics Strip */}
                {showInsights && <InsightsBar solution={activeSolution!} />}

                {/* Main Weekly Timetable Grid */}
                <TimetableGrid
                  blocks={activeSolution!.blocks}
                  watchlistIds={watchlistIds}
                  pinnedSections={pinnedSections}
                  onToggleWatch={toggleWatch}
                  onTogglePin={togglePin}
                  freeAfternoons={constraints.hard.freeAfternoons}
                  noEarlyMorning={constraints.hard.noEarlyMorning}
                />

                {/* Ultra-clean hairline course summary table with click-to-swap alternatives */}
                <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0c0c0f]">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[580px] text-left text-xs">
                      <thead className="border-b border-white/[0.06] text-[10.5px] font-medium uppercase tracking-wider text-zinc-500">
                        <tr>
                          <th className="px-4 py-2.5">Course</th>
                          <th className="px-3 py-2.5">Slots</th>
                          <th className="px-3 py-2.5">Faculty</th>
                          <th className="px-3 py-2.5">Venue</th>
                          <th className="px-4 py-2.5 text-right">Seats</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.04]">
                        {activeSolution!.sections.map((sec) => {
                          const color = colorByCode.get(sec.courseCode) ?? 'violet';
                          const status = seatStatus(sec.seatsOpen);
                          const watched = watchlistIds.includes(sec.id);
                          const isPinned = pinnedSections[sec.courseCode] === sec.id;
                          const isExpanded = expandedSwapCourse === sec.courseCode;
                          const alts = isExpanded
                            ? findCompatibleAlternatives(
                                sec.courseCode,
                                activeSolution!.sections,
                                courses,
                                effectiveConstraints,
                                activeCampus.slots,
                              )
                            : [];
                          return (
                            <Fragment key={sec.id}>
                              <tr
                                onClick={() =>
                                  setExpandedSwapCourse(isExpanded ? null : sec.courseCode)
                                }
                                className={`cursor-pointer transition hover:bg-white/[0.025] ${
                                  isExpanded ? 'bg-white/[0.025]' : ''
                                }`}
                                title="Click to see compatible alternate sections"
                              >
                                <td className="px-4 py-2.5">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`h-2 w-2 shrink-0 rounded-full ${COURSE_COLOR_STYLES[color].dot}`}
                                    />
                                    <span className="font-mono font-medium text-zinc-100">
                                      {sec.courseCode}
                                    </span>
                                    {isPinned && (
                                      <Lock className="h-3 w-3 text-amber-400" />
                                    )}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 font-mono text-[11px] text-zinc-300">
                                  {combinedSlotLabel(sec.theorySlot, sec.labSlot)}
                                </td>
                                <td className="px-3 py-2.5 text-zinc-400">{sec.professor}</td>
                                <td className="px-3 py-2.5 font-mono text-[11px] text-zinc-500">
                                  {sec.venue}
                                </td>
                                <td className="px-4 py-2.5 text-right">
                                  <div
                                    className="inline-flex items-center gap-2"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => togglePin(sec.courseCode, sec.id)}
                                      className={`rounded-md p-1 transition ${
                                        isPinned
                                          ? 'bg-amber-500/20 text-amber-300'
                                          : 'text-zinc-600 hover:bg-white/[0.06] hover:text-zinc-200'
                                      }`}
                                      title={isPinned ? 'Unlock section' : 'Lock this section'}
                                    >
                                      <Lock className="h-3 w-3" />
                                    </button>
                                    {(status === 'full' || watched) && (
                                      <button
                                        type="button"
                                        onClick={() => toggleWatch(sec.id)}
                                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium transition ${
                                          watched
                                            ? 'bg-violet-500/20 text-violet-200'
                                            : 'text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200'
                                        }`}
                                      >
                                        {watched ? (
                                          <EyeOff className="h-3 w-3" />
                                        ) : (
                                          <Eye className="h-3 w-3" />
                                        )}
                                      </button>
                                    )}
                                    <span
                                      className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${
                                        status === 'full'
                                          ? 'text-red-400'
                                          : status === 'low'
                                            ? 'text-amber-400'
                                            : 'text-emerald-400'
                                      }`}
                                    >
                                      <span
                                        className={`h-1.5 w-1.5 rounded-full ${
                                          status === 'full'
                                            ? 'bg-red-400'
                                            : status === 'low'
                                              ? 'bg-amber-400'
                                              : 'bg-emerald-400'
                                        }`}
                                      />
                                      {sec.seatsOpen}/{sec.seatsTotal}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr>
                                  <td colSpan={5} className="bg-black/25 px-4 py-2.5">
                                    <div className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                                      Swap {sec.courseCode} to another section
                                    </div>
                                    <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                                      {alts.map(({ section: alt, isCurrent, canSwap, conflictCount, scoreDelta }) => (
                                        <button
                                          key={alt.id}
                                          type="button"
                                          disabled={isCurrent || !canSwap}
                                          onClick={() => {
                                            setPinnedSections((prev) => ({
                                              ...prev,
                                              [alt.courseCode]: alt.id,
                                            }));
                                            setActiveIndex(0);
                                            setExpandedSwapCourse(null);
                                          }}
                                          className={`flex flex-col items-start gap-1 rounded-lg px-2.5 py-2 text-left text-[11px] transition ${
                                            isCurrent
                                              ? 'bg-violet-500/12 text-violet-200 ring-1 ring-inset ring-violet-400/25'
                                              : canSwap
                                                ? 'bg-white/[0.04] text-zinc-200 hover:bg-emerald-500/12'
                                                : 'cursor-not-allowed bg-white/[0.02] text-zinc-600'
                                          }`}
                                        >
                                          <div className="flex w-full items-center justify-between gap-2">
                                            <span className="font-mono font-medium">
                                              {combinedSlotLabel(alt.theorySlot, alt.labSlot)}
                                            </span>
                                            <span
                                              className={`font-mono text-[9.5px] ${
                                                isCurrent
                                                  ? 'text-violet-300'
                                                  : canSwap
                                                    ? scoreDelta !== null && scoreDelta >= 0
                                                      ? 'text-emerald-400'
                                                      : 'text-amber-400'
                                                    : 'text-rose-400/70'
                                              }`}
                                            >
                                              {isCurrent
                                                ? 'Active'
                                                : canSwap
                                                  ? scoreDelta !== null
                                                    ? `${scoreDelta >= 0 ? '+' : ''}${scoreDelta} pts`
                                                    : 'Fits'
                                                  : `${conflictCount} clash`}
                                            </span>
                                          </div>
                                          <div className="flex w-full items-center justify-between gap-2 text-[10px] opacity-75">
                                            <span className="truncate">{alt.professor}</span>
                                            <span className="shrink-0 font-mono">
                                              {alt.seatsOpen}/{alt.seatsTotal}
                                            </span>
                                          </div>
                                        </button>
                                      ))}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Desktop Right Panel */}
        <aside className="hidden w-[264px] shrink-0 flex-col border-l border-white/[0.06] bg-[#0b0b0e] xl:flex">
          <WatchlistPanel
            courses={courses}
            watchlistIds={watchlistIds}
            alerts={alerts}
            simulating={simulating}
            simMode={simMode}
            simStats={simStats}
            onChangeSimMode={setSimMode}
            onToggleSim={() => setSimulating((v) => !v)}
            onTriggerInstantDrop={handleTriggerInstantDrop}
            onResetSeats={handleResetSeats}
            onToggleWatch={toggleWatch}
            onPreviewSwap={handlePreviewSwap}
            onMarkAlertsRead={() =>
              setAlerts((prev) => prev.map((a) => ({ ...a, read: true })))
            }
            onClearAlerts={() => setAlerts([])}
          />
        </aside>

        {/* Mobile Right Drawer */}
        {rightDrawerOpen && (
          <div
            className="fixed inset-0 z-40 flex justify-end bg-black/70 backdrop-blur-xs xl:hidden"
            onClick={() => setRightDrawerOpen(false)}
          >
            <aside
              className="flex h-full w-[280px] max-w-[88vw] flex-col border-l border-white/[0.08] bg-[#0b0b0e]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
                <span className="text-xs font-semibold text-zinc-200">Watchlist</span>
                <button
                  onClick={() => setRightDrawerOpen(false)}
                  className="rounded p-1 text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <WatchlistPanel
                  courses={courses}
                  watchlistIds={watchlistIds}
                  alerts={alerts}
                  simulating={simulating}
                  simMode={simMode}
                  simStats={simStats}
                  onChangeSimMode={setSimMode}
                  onToggleSim={() => setSimulating((v) => !v)}
                  onTriggerInstantDrop={handleTriggerInstantDrop}
                  onResetSeats={handleResetSeats}
                  onToggleWatch={toggleWatch}
                  onPreviewSwap={(id) => {
                    setRightDrawerOpen(false);
                    handlePreviewSwap(id);
                  }}
                  onMarkAlertsRead={() =>
                    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })))
                  }
                  onClearAlerts={() => setAlerts([])}
                />
              </div>
            </aside>
          </div>
        )}
      </div>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        onPreviewSwap={handlePreviewSwap}
      />

      {addModalOpen && (
        <AddCourseModal
          onClose={() => setAddModalOpen(false)}
          onImportSections={handleImportSections}
        />
      )}

      {snapshotModalOpen && (
        <SnapshotPasteModal
          onClose={() => setSnapshotModalOpen(false)}
          onApplyUpdates={(updates) => applySeatUpdates(updates, 'manual', 'Manual Snapshot')}
        />
      )}

      {settingsModalOpen && (
        <CampusSettingsModal
          activeProfile={activeCampus}
          onSelectProfile={(id) => {
            setCampusProfileId(id);
            setCustomSlotMeta(null);
          }}
          onUploadCustomSlotMap={(slots, label) => setCustomSlotMeta({ slots, label })}
          onClearCustomSlotMap={() => setCustomSlotMeta(null)}
          onClose={() => setSettingsModalOpen(false)}
        />
      )}

      {swapPreview && (
        <SwapPreviewModal
          preview={swapPreview}
          onClose={() => setSwapPreview(null)}
          onApplySwap={handleApplySwap}
        />
      )}

      {friendModalOpen && (
        <ImportFriendPlanModal
          onClose={() => setFriendModalOpen(false)}
          onImport={(plan) => {
            setSavedTimetables((prev) => [plan, ...prev]);
            setViewMode('compare');
          }}
        />
      )}

      {commandOpen && (
        <CommandPalette items={commandItems} onClose={() => setCommandOpen(false)} />
      )}
    </div>
  );
}

export default App;
