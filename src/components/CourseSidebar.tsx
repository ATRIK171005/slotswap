import {
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { COURSE_COLOR_STYLES } from '../lib/colors';
import { combinedSlotLabel, seatStatus } from '../lib/time';
import type { Course } from '../types';

interface CourseSidebarProps {
  courses: Course[];
  watchlistIds: string[];
  pinnedSections: Record<string, string>;
  onToggleCourse: (code: string) => void;
  onDeleteCourse: (code: string) => void;
  onDeleteSection: (courseCode: string, sectionId: string) => void;
  onToggleWatch: (sectionId: string) => void;
  onTogglePin: (courseCode: string, sectionId: string) => void;
  onOpenAddModal: () => void;
}

export function CourseSidebar({
  courses,
  watchlistIds,
  pinnedSections,
  onToggleCourse,
  onDeleteCourse,
  onDeleteSection,
  onToggleWatch,
  onTogglePin,
  onOpenAddModal,
}: CourseSidebarProps) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const watchSet = useMemo(() => new Set(watchlistIds), [watchlistIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.sections.some(
          (s) =>
            s.professor.toLowerCase().includes(q) ||
            s.theorySlot.toLowerCase().includes(q) ||
            s.labSlot.toLowerCase().includes(q),
        ),
    );
  }, [courses, query]);

  const selectedCount = courses.filter((c) => c.selected).length;
  const totalCredits = courses
    .filter((c) => c.selected)
    .reduce((acc, c) => acc + c.credits, 0);

  const toggleExpand = (code: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  return (
    <div className="flex h-full flex-col">
      {/* Meta + Add button */}
      <div className="flex items-center justify-between px-4 pb-2.5 pt-3">
        <span className="text-[11px] font-medium text-zinc-500">
          {selectedCount} selected · {totalCredits} credits
        </span>
        <button
          onClick={onOpenAddModal}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-violet-300 transition hover:bg-violet-500/12 hover:text-violet-200"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {/* Clean Search */}
      <div className="px-3.5 pb-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses or slots..."
            className="h-8 w-full rounded-lg bg-white/[0.04] pl-8 pr-2.5 text-xs text-zinc-200 placeholder:text-zinc-600 transition focus:bg-white/[0.06] focus:outline-none focus:ring-1 focus:ring-violet-500/50"
          />
        </div>
      </div>

      {/* Clean hairline list */}
      <div className="flex-1 divide-y divide-white/[0.05] overflow-y-auto px-2 pb-4">
        {filtered.map((course) => {
          const style = COURSE_COLOR_STYLES[course.color];
          const isOpen = expanded.has(course.code);
          const openSections = course.sections.filter((s) => s.seatsOpen > 0).length;

          return (
            <div key={course.code} className="py-1">
              <div
                className={`group flex items-start gap-2.5 rounded-lg px-2 py-2 transition hover:bg-white/[0.03] ${
                  course.selected ? 'opacity-100' : 'opacity-55 hover:opacity-85'
                }`}
              >
                {/* Custom crisp checkbox */}
                <button
                  type="button"
                  onClick={() => onToggleCourse(course.code)}
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded transition ${
                    course.selected
                      ? 'bg-violet-500 text-white'
                      : 'border border-zinc-700 bg-transparent hover:border-zinc-500'
                  }`}
                  aria-label={`Toggle ${course.code}`}
                >
                  {course.selected && <Check className="h-3 w-3" strokeWidth={3} />}
                </button>

                <button
                  type="button"
                  onClick={() => toggleExpand(course.code)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
                    <span className="font-mono text-[12px] font-medium text-zinc-100">
                      {course.code}
                    </span>
                    <span className="ml-auto font-mono text-[10px] text-zinc-500">
                      {openSections}/{course.sections.length}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate pl-3.5 text-[11px] text-zinc-500">
                    {course.title}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => toggleExpand(course.code)}
                  className="mt-0.5 rounded p-0.5 text-zinc-600 transition hover:text-zinc-300"
                  aria-label={isOpen ? 'Collapse sections' : 'Expand sections'}
                >
                  {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {/* Expanded Sections */}
              {isOpen && (
                <div className="mb-1.5 ml-6 mr-1.5 mt-0.5 space-y-1">
                  {course.sections.map((sec) => {
                    const status = seatStatus(sec.seatsOpen);
                    const isWatched = watchSet.has(sec.id);
                    const isPinned = pinnedSections[course.code] === sec.id;
                    return (
                      <div
                        key={sec.id}
                        className="group/sec rounded-lg bg-white/[0.03] px-2.5 py-2 transition hover:bg-white/[0.05]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-medium text-zinc-200">
                            {combinedSlotLabel(sec.theorySlot, sec.labSlot)}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10px]">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                status === 'full'
                                  ? 'bg-red-400'
                                  : status === 'low'
                                    ? 'bg-amber-400'
                                    : 'bg-emerald-400'
                              }`}
                            />
                            <span
                              className={
                                status === 'full'
                                  ? 'text-red-300/90'
                                  : status === 'low'
                                    ? 'text-amber-300/90'
                                    : 'text-emerald-300/90'
                              }
                            >
                              {sec.seatsOpen}/{sec.seatsTotal}
                            </span>
                          </span>
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-zinc-500">
                          <span className="truncate">{sec.professor}</span>
                          <span className="shrink-0 font-mono text-[10px]">{sec.venue}</span>
                        </div>

                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onTogglePin(course.code, sec.id)}
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                                isPinned
                                  ? 'bg-amber-500/20 text-amber-200'
                                  : 'text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200'
                              }`}
                              title={isPinned ? 'Unlock this section' : 'Lock this section for solver'}
                            >
                              <Lock className="h-2.5 w-2.5" />
                              {isPinned ? 'Locked' : 'Lock'}
                            </button>

                            {(status === 'full' || isWatched) && (
                              <button
                                type="button"
                                onClick={() => onToggleWatch(sec.id)}
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                                  isWatched
                                    ? 'bg-violet-500/20 text-violet-200'
                                    : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                                }`}
                              >
                                {isWatched ? (
                                  <>
                                    <EyeOff className="h-2.5 w-2.5" />
                                    Watching
                                  </>
                                ) : (
                                  <>
                                    <Eye className="h-2.5 w-2.5" />
                                    Watch
                                  </>
                                )}
                              </button>
                            )}
                          </div>

                          {course.sections.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteSection(course.code, sec.id)}
                              className="rounded p-0.5 text-zinc-600 opacity-0 transition hover:text-red-400 group-hover/sec:opacity-100"
                              title="Remove section"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => onDeleteCourse(course.code)}
                    className="flex w-full items-center justify-center gap-1 rounded-md py-1 text-[10px] text-zinc-600 transition hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                    Remove course
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="py-10 text-center text-xs text-zinc-600">
            No courses match &ldquo;{query}&rdquo;
          </div>
        )}
      </div>
    </div>
  );
}
