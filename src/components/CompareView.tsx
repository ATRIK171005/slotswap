import { ArrowRight, ArrowRightLeft, Columns2, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildSectionBlocks } from '../lib/solver';
import { combinedSlotLabel } from '../lib/time';
import type { Course, CourseColorKey, SavedTimetable, SlotMap } from '../types';
import { TimetableGrid } from './TimetableGrid';

interface CompareViewProps {
  savedTimetables: SavedTimetable[];
  courses: Course[];
  slotMap: SlotMap;
  watchlistIds: string[];
  onToggleWatch: (sectionId: string) => void;
  onDeleteSaved: (id: string) => void;
  onLoadSavedAsActive: (saved: SavedTimetable) => void;
}

export function CompareView({
  savedTimetables,
  courses,
  slotMap,
  watchlistIds,
  onToggleWatch,
  onDeleteSaved,
  onLoadSavedAsActive,
}: CompareViewProps) {
  const [leftId, setLeftId] = useState<string>(savedTimetables[0]?.id ?? '');
  const [rightId, setRightId] = useState<string>(savedTimetables[1]?.id ?? '');

  const colorMap = useMemo(() => {
    const m = new Map<string, CourseColorKey>();
    courses.forEach((c) => m.set(c.code, c.color));
    return m;
  }, [courses]);

  const left = savedTimetables.find((s) => s.id === leftId) ?? savedTimetables[0];
  const right = savedTimetables.find((s) => s.id === rightId) ?? savedTimetables[1];

  const diff = useMemo(() => {
    if (!left || !right) {
      return { swaps: [], changedLeft: new Set<string>(), changedRight: new Set<string>() };
    }
    const lMap = new Map(left.sections.map((s) => [s.courseCode, s]));
    const rMap = new Map(right.sections.map((s) => [s.courseCode, s]));
    const allCodes = Array.from(new Set([...lMap.keys(), ...rMap.keys()])).sort();

    const swaps: Array<{
      courseCode: string;
      from: SavedTimetable['sections'][number] | undefined;
      to: SavedTimetable['sections'][number] | undefined;
    }> = [];
    const changedLeft = new Set<string>();
    const changedRight = new Set<string>();

    for (const code of allCodes) {
      const a = lMap.get(code);
      const b = rMap.get(code);
      if (a?.id !== b?.id) {
        swaps.push({ courseCode: code, from: a, to: b });
        if (a) changedLeft.add(a.id);
        if (b) changedRight.add(b.id);
      }
    }
    return { swaps, changedLeft, changedRight };
  }, [left, right]);

  if (savedTimetables.length < 2) {
    return (
      <div className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-[#0c0c0f] px-8 py-16 text-center">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.05] text-zinc-400">
          <Columns2 className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-semibold text-zinc-200">
          Save two plans to compare
        </h3>
        <p className="mt-1.5 text-xs text-zinc-500">
          Use <span className="font-medium text-zinc-300">Save plan</span> on any ranked timetable
          to compare side-by-side and inspect exact slot swaps.
        </p>
      </div>
    );
  }

  const leftBlocks = left
    ? left.sections.flatMap((s) => buildSectionBlocks(s, colorMap.get(s.courseCode) ?? 'violet', slotMap))
    : [];
  const rightBlocks = right
    ? right.sections.flatMap((s) => buildSectionBlocks(s, colorMap.get(s.courseCode) ?? 'sky', slotMap))
    : [];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/[0.07] bg-[#0c0c0f] p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/[0.07] font-mono text-[10px] font-semibold text-zinc-300">
              A
            </span>
            <select
              value={left?.id ?? ''}
              onChange={(e) => setLeftId(e.target.value)}
              className="h-8 flex-1 rounded-lg bg-white/[0.04] px-2.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-violet-500/50"
            >
              {savedTimetables.map((s) => (
                <option key={s.id} value={s.id} className="bg-zinc-900">
                  {s.name} ({s.score}/100)
                </option>
              ))}
            </select>
            {left && (
              <button
                onClick={() => onDeleteSaved(left.id)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 transition hover:bg-red-500/10 hover:text-red-400"
                title="Delete plan A"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-500/15 font-mono text-[10px] font-semibold text-amber-300">
              B
            </span>
            <select
              value={right?.id ?? ''}
              onChange={(e) => setRightId(e.target.value)}
              className="h-8 flex-1 rounded-lg bg-white/[0.04] px-2.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-amber-500/50"
            >
              {savedTimetables.map((s) => (
                <option key={s.id} value={s.id} className="bg-zinc-900">
                  {s.name} ({s.score}/100)
                </option>
              ))}
            </select>
            {right && (
              <button
                onClick={() => onDeleteSaved(right.id)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 transition hover:bg-red-500/10 hover:text-red-400"
                title="Delete plan B"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Clean swap diff summary */}
        <div className="mt-3.5 border-t border-white/[0.06] pt-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 text-zinc-300">
              <ArrowRightLeft className="h-3.5 w-3.5 text-amber-400" />
              {diff.swaps.length === 0
                ? 'Identical plans — no swaps needed'
                : `${diff.swaps.length} slot swap${diff.swaps.length === 1 ? '' : 's'} required`}
            </span>
            {left && right && (
              <span className="font-mono text-[11px] text-zinc-500">
                Score{' '}
                <span
                  className={
                    right.score - left.score > 0
                      ? 'text-emerald-400'
                      : right.score - left.score < 0
                        ? 'text-rose-400'
                        : 'text-zinc-300'
                  }
                >
                  {right.score - left.score > 0 ? '+' : ''}
                  {right.score - left.score}
                </span>
              </span>
            )}
          </div>

          {diff.swaps.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {diff.swaps.map((sw) => (
                <div
                  key={sw.courseCode}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500/[0.08] px-2.5 py-1.5 text-[11px]"
                >
                  <span className="font-mono font-semibold text-amber-300">{sw.courseCode}</span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {sw.from ? combinedSlotLabel(sw.from.theorySlot, sw.from.labSlot) : '—'}
                  </span>
                  <ArrowRight className="h-3 w-3 text-amber-400/80" />
                  <span className="font-mono text-[10px] font-medium text-zinc-100">
                    {sw.to ? combinedSlotLabel(sw.to.theorySlot, sw.to.labSlot) : 'Drop'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Grids */}
      <div className="grid gap-4 xl:grid-cols-2">
        {left && (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-medium text-zinc-200">{left.name}</span>
                <span className="font-mono text-[11px] text-violet-300">{left.score}/100</span>
              </div>
              <button
                onClick={() => onLoadSavedAsActive(left)}
                className="text-[11px] text-zinc-500 transition hover:text-zinc-200"
              >
                Open in grid
              </button>
            </div>
            <TimetableGrid
              blocks={leftBlocks}
              watchlistIds={watchlistIds}
              onToggleWatch={onToggleWatch}
              compact
              highlightSectionIds={diff.changedLeft}
            />
          </div>
        )}

        {right && (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-medium text-zinc-200">{right.name}</span>
                <span className="font-mono text-[11px] text-violet-300">{right.score}/100</span>
              </div>
              <button
                onClick={() => onLoadSavedAsActive(right)}
                className="text-[11px] text-zinc-500 transition hover:text-zinc-200"
              >
                Open in grid
              </button>
            </div>
            <TimetableGrid
              blocks={rightBlocks}
              watchlistIds={watchlistIds}
              onToggleWatch={onToggleWatch}
              compact
              highlightSectionIds={diff.changedRight}
            />
          </div>
        )}
      </div>
    </div>
  );
}
