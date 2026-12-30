import { Clock, Eye, EyeOff, FlaskConical, Lock, MapPin, User } from 'lucide-react';
import { useMemo, useState } from 'react';
import { COURSE_COLOR_STYLES } from '../lib/colors';
import { formatMinutes, seatStatus } from '../lib/time';
import { DAYS, type DayOfWeek, type TimetableBlock } from '../types';

interface TimetableGridProps {
  blocks: TimetableBlock[];
  watchlistIds: string[];
  pinnedSections?: Record<string, string>;
  onToggleWatch: (sectionId: string) => void;
  onTogglePin?: (courseCode: string, sectionId: string) => void;
  freeAfternoons?: DayOfWeek[];
  noEarlyMorning?: boolean;
  compact?: boolean;
  highlightSectionIds?: Set<string>;
}

const DAY_START = 480; // 08:00
const DAY_END = 1200; // 20:00
const TOTAL_SPAN = DAY_END - DAY_START; // 720 minutes

const HOURS = Array.from({ length: 13 }, (_, i) => 480 + i * 60);

export function TimetableGrid({
  blocks,
  watchlistIds,
  pinnedSections = {},
  onToggleWatch,
  onTogglePin,
  freeAfternoons = [],
  noEarlyMorning = false,
  compact = false,
  highlightSectionIds,
}: TimetableGridProps) {
  const [hoveredBlock, setHoveredBlock] = useState<TimetableBlock | null>(null);
  const watchSet = useMemo(() => new Set(watchlistIds), [watchlistIds]);

  const blocksByDay = useMemo(() => {
    const map: Record<DayOfWeek, TimetableBlock[]> = {
      MON: [],
      TUE: [],
      WED: [],
      THU: [],
      FRI: [],
    };
    for (const b of blocks) map[b.day].push(b);
    for (const day of DAYS) map[day].sort((a, b) => a.start - b.start);
    return map;
  }, [blocks]);

  const pxHeight = compact ? 520 : 660;

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0c0c0f]">
      <div className="overflow-x-auto">
        <div className={compact ? 'min-w-[600px]' : 'min-w-[740px]'}>
          {/* Day Headers */}
          <div className="grid grid-cols-[54px_repeat(5,1fr)] border-b border-white/[0.06] bg-[#0c0c0f]">
            <div />
            {DAYS.map((day) => {
              const isPmFree = freeAfternoons.includes(day);
              return (
                <div
                  key={day}
                  className="flex items-center justify-center gap-1.5 border-l border-white/[0.04] py-2.5"
                >
                  <span className="text-[11px] font-semibold tracking-wider text-zinc-300">
                    {day}
                  </span>
                  {isPmFree && (
                    <span className="h-1.5 w-1.5 rounded-full bg-violet-400/80" title="Afternoon kept free" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Grid Body */}
          <div className="relative grid grid-cols-[54px_repeat(5,1fr)]" style={{ height: pxHeight }}>
            {/* Time axis */}
            <div className="relative select-none">
              {HOURS.map((min) => {
                if (min === DAY_END) return null;
                const topPct = ((min - DAY_START) / TOTAL_SPAN) * 100;
                return (
                  <div
                    key={min}
                    style={{ top: `${topPct}%` }}
                    className="absolute left-0 right-2 -translate-y-1/2 text-right font-mono text-[10px] text-zinc-600"
                  >
                    {formatMinutes(min)}
                  </div>
                );
              })}
            </div>

            {/* Day columns */}
            {DAYS.map((day) => {
              const dayBlocks = blocksByDay[day];
              const isPmFree = freeAfternoons.includes(day);
              return (
                <div
                  key={day}
                  className="relative border-l border-white/[0.04]"
                >
                  {/* Hour guide lines */}
                  {HOURS.map((min) => {
                    const topPct = ((min - DAY_START) / TOTAL_SPAN) * 100;
                    return (
                      <div
                        key={min}
                        style={{ top: `${topPct}%` }}
                        className="pointer-events-none absolute left-0 right-0 border-t border-white/[0.04]"
                      />
                    );
                  })}

                  {/* Lunch band 13:00–14:00 */}
                  <div
                    style={{
                      top: `${((780 - DAY_START) / TOTAL_SPAN) * 100}%`,
                      height: `${(60 / TOTAL_SPAN) * 100}%`,
                    }}
                    className="pointer-events-none absolute left-0 right-0 flex items-center justify-center bg-white/[0.018]"
                  >
                    {day === 'WED' && (
                      <span className="text-[10px] font-medium tracking-widest text-zinc-700 uppercase">
                        Lunch
                      </span>
                    )}
                  </div>

                  {/* Subtle constraint wash */}
                  {noEarlyMorning && (
                    <div
                      style={{ top: '0%', height: `${(60 / TOTAL_SPAN) * 100}%` }}
                      className="pointer-events-none absolute left-0 right-0 bg-rose-500/[0.03]"
                    />
                  )}
                  {isPmFree && (
                    <div
                      style={{
                        top: `${((840 - DAY_START) / TOTAL_SPAN) * 100}%`,
                        height: `${((DAY_END - 840) / TOTAL_SPAN) * 100}%`,
                      }}
                      className="pointer-events-none absolute left-0 right-0 bg-violet-500/[0.03]"
                    />
                  )}

                  {/* Scheduled blocks — Cron / Notion Calendar inspired */}
                  {dayBlocks.map((block, idx) => {
                    const topPct = ((block.start - DAY_START) / TOTAL_SPAN) * 100;
                    const heightPct = ((block.end - block.start) / TOTAL_SPAN) * 100;
                    const style = COURSE_COLOR_STYLES[block.courseColor];
                    const isLab = block.category === 'lab';
                    const status = seatStatus(block.section.seatsOpen);
                    const isWatched = watchSet.has(block.section.id);
                    const isPinned = pinnedSections[block.section.courseCode] === block.section.id;
                    const isHighlighted = highlightSectionIds?.has(block.section.id);

                    return (
                      <div
                        key={`${block.section.id}-${block.slotCode}-${idx}`}
                        style={{
                          top: `calc(${topPct}% + 2px)`,
                          height: `calc(${heightPct}% - 4px)`,
                        }}
                        onMouseEnter={() => setHoveredBlock(block)}
                        onMouseLeave={() => setHoveredBlock(null)}
                        className={`group absolute left-1.5 right-1.5 flex flex-col justify-between overflow-hidden rounded-lg border pl-2.5 pr-1.5 py-1 transition-all ${
                          isLab ? style.bgLab : style.bg
                        } ${style.border} ${
                          isHighlighted
                            ? 'ring-2 ring-amber-400/75 ring-offset-1 ring-offset-[#0c0c0f]'
                            : ''
                        }`}
                      >
                        {/* Crisp left accent bar */}
                        <span
                          className={`absolute bottom-1 left-0 top-1 w-[3px] rounded-r-full ${style.accent} ${
                            isLab ? 'opacity-65' : 'opacity-90'
                          }`}
                        />

                        {/* Row 1: course code + slot */}
                        <div className="flex items-center justify-between gap-1 leading-none">
                          <div className="flex min-w-0 items-center gap-1">
                            {isLab && (
                              <FlaskConical className="h-2.5 w-2.5 shrink-0 opacity-70" />
                            )}
                            <span
                              className={`truncate font-mono text-[10.5px] font-semibold ${style.text}`}
                            >
                              {block.section.courseCode}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-[9.5px] text-zinc-300/70">
                            {block.slotCode}
                          </span>
                        </div>

                        {/* Row 2: venue + seat dot */}
                        <div className="flex items-center justify-between gap-1 leading-none">
                          {!compact ? (
                            <span className="truncate text-[10px] text-zinc-400">
                              {isLab && block.section.labVenue
                                ? block.section.labVenue
                                : block.section.venue}
                            </span>
                          ) : (
                            <span />
                          )}

                          <div className="flex items-center gap-1">
                            {onTogglePin && (isPinned || !compact) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onTogglePin(block.section.courseCode, block.section.id);
                                }}
                                className={`rounded p-0.5 transition ${
                                  isPinned
                                    ? 'bg-amber-500/25 text-amber-200'
                                    : 'text-zinc-400 opacity-0 hover:bg-white/10 hover:text-white group-hover:opacity-100'
                                }`}
                                title={isPinned ? 'Unlock section' : 'Lock this section'}
                              >
                                <Lock className="h-2.5 w-2.5" />
                              </button>
                            )}
                            {(status === 'full' || isWatched) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleWatch(block.section.id);
                                }}
                                className={`rounded p-0.5 transition ${
                                  isWatched
                                    ? 'bg-violet-500/25 text-violet-200'
                                    : 'text-zinc-400 opacity-0 hover:bg-white/10 hover:text-white group-hover:opacity-100'
                                }`}
                                title={isWatched ? 'Unwatch slot' : 'Watch full slot'}
                              >
                                {isWatched ? (
                                  <EyeOff className="h-2.5 w-2.5" />
                                ) : (
                                  <Eye className="h-2.5 w-2.5" />
                                )}
                              </button>
                            )}
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                status === 'full'
                                  ? 'bg-red-400'
                                  : status === 'low'
                                    ? 'bg-amber-400'
                                    : 'bg-emerald-400'
                              }`}
                              title={`${block.section.seatsOpen}/${block.section.seatsTotal} seats`}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Minimal hover inspector footer */}
      <div className="flex min-h-[38px] flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] bg-white/[0.015] px-4 py-1.5 text-[11px]">
        {hoveredBlock ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-mono font-semibold text-zinc-100">
              {hoveredBlock.section.courseCode}
              <span className="ml-1.5 font-sans font-normal text-zinc-400">
                {hoveredBlock.section.courseTitle}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-zinc-300">
              <Clock className="h-3 w-3 text-zinc-500" />
              {hoveredBlock.day} {formatMinutes(hoveredBlock.start)}–{formatMinutes(hoveredBlock.end)}
              <span className="text-zinc-500">
                ({hoveredBlock.slotCode}
                {hoveredBlock.atomicGroup ? ` · ${hoveredBlock.atomicGroup}` : ''})
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-zinc-300">
              <User className="h-3 w-3 text-zinc-500" />
              {hoveredBlock.section.professor}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-zinc-300">
              <MapPin className="h-3 w-3 text-zinc-500" />
              {hoveredBlock.category === 'lab' && hoveredBlock.section.labVenue
                ? hoveredBlock.section.labVenue
                : hoveredBlock.section.venue}
            </span>
            <span
              className={`font-mono font-medium ${
                hoveredBlock.section.seatsOpen === 0
                  ? 'text-red-400'
                  : hoveredBlock.section.seatsOpen <= 5
                    ? 'text-amber-400'
                    : 'text-emerald-400'
              }`}
            >
              {hoveredBlock.section.seatsOpen}/{hoveredBlock.section.seatsTotal}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              ≤5 left
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
              Full
            </span>
            <span className="hidden text-zinc-600 sm:inline">Hover any slot for details</span>
          </div>
        )}
      </div>
    </div>
  );
}
