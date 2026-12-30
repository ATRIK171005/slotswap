import {
  ArrowRightLeft,
  CheckCheck,
  Play,
  RotateCcw,
  Square,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { SIMULATION_MODES } from '../lib/simulations';
import { combinedSlotLabel, formatRelativeTime, seatStatus } from '../lib/time';
import type { Course, SimulationMode, WatchAlert } from '../types';

interface WatchlistPanelProps {
  courses: Course[];
  watchlistIds: string[];
  alerts: WatchAlert[];
  simulating: boolean;
  simMode: SimulationMode;
  simStats: { ticks: number; drops: number };
  onChangeSimMode: (mode: SimulationMode) => void;
  onToggleSim: () => void;
  onTriggerInstantDrop: () => void;
  onResetSeats: () => void;
  onToggleWatch: (sectionId: string) => void;
  onPreviewSwap: (sectionId: string) => void;
  onMarkAlertsRead: () => void;
  onClearAlerts: () => void;
}

export function WatchlistPanel({
  courses,
  watchlistIds,
  alerts,
  simulating,
  simMode,
  simStats,
  onChangeSimMode,
  onToggleSim,
  onTriggerInstantDrop,
  onResetSeats,
  onToggleWatch,
  onPreviewSwap,
  onMarkAlertsRead,
  onClearAlerts,
}: WatchlistPanelProps) {
  const allSections = courses.flatMap((c) => c.sections);
  const sectionMap = new Map(allSections.map((s) => [s.id, s]));
  const watchedSections = watchlistIds
    .map((id) => sectionMap.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const unreadCount = alerts.filter((a) => !a.read).length;
  const activeModeCfg =
    SIMULATION_MODES.find((m) => m.id === simMode) ?? SIMULATION_MODES[0];

  return (
    <div className="flex h-full flex-col">
      {/* Header & Simulation Controls */}
      <div className="space-y-2.5 px-4 pb-3 pt-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Watchlist
          </h2>
          <span className="font-mono text-[10.5px] text-zinc-500">
            {watchedSections.length} tracked
          </span>
        </div>

        {/* Simulation Mode Pills */}
        <div className="grid grid-cols-5 gap-0.5 rounded-lg bg-white/[0.04] p-0.5">
          {SIMULATION_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeSimMode(m.id)}
              title={m.description}
              className={`rounded-md py-1 text-[9.5px] font-medium transition ${
                simMode === m.id
                  ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {m.shortLabel}
            </button>
          ))}
        </div>

        <p className="text-[10.5px] text-zinc-500 leading-snug">
          {activeModeCfg.description}
        </p>

        {/* Start / Stop simulation */}
        <button
          type="button"
          onClick={onToggleSim}
          className={`flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium transition ${
            simulating
              ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30 hover:bg-emerald-500/20'
              : 'bg-white/[0.07] text-zinc-200 hover:bg-white/[0.12]'
          }`}
        >
          {simulating ? (
            <>
              <Square className="h-3 w-3 fill-current" />
              Stop {activeModeCfg.shortLabel} sim
            </>
          ) : (
            <>
              <Play className="h-3 w-3 fill-current" />
              Start {activeModeCfg.shortLabel} sim
            </>
          )}
        </button>

        {/* Instant triggers */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onTriggerInstantDrop}
            className="inline-flex items-center justify-center gap-1 rounded-md bg-white/[0.04] py-1.5 text-[10.5px] font-medium text-emerald-300 transition hover:bg-emerald-500/12"
            title="Immediately simulate a watched slot opening (0 → 1+ seats)"
          >
            <Zap className="h-3 w-3" />
            Drop 1 seat
          </button>
          <button
            type="button"
            onClick={onResetSeats}
            className="inline-flex items-center justify-center gap-1 rounded-md bg-white/[0.04] py-1.5 text-[10.5px] font-medium text-zinc-400 transition hover:bg-white/[0.08] hover:text-zinc-200"
            title="Restore initial seat counts"
          >
            <RotateCcw className="h-3 w-3" />
            Reset seats
          </button>
        </div>

        {(simulating || simStats.ticks > 0) && (
          <div className="flex items-center justify-between pt-0.5 font-mono text-[9.5px] text-zinc-600">
            <span className="inline-flex items-center gap-1.5">
              {simulating && (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-subtle" />
              )}
              {simStats.ticks} ticks
            </span>
            <span>{simStats.drops} drops</span>
          </div>
        )}
      </div>

      <div className="h-px bg-white/[0.06]" />

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-2 py-2">
          {watchedSections.length === 0 ? (
            <div className="px-3 py-8 text-center text-[11.5px] text-zinc-600">
              No slots watched yet. Click the eye icon on any full slot to monitor it.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {watchedSections.map((sec) => {
                const status = seatStatus(sec.seatsOpen);
                const opened = status !== 'full';
                return (
                  <div
                    key={sec.id}
                    className={`group rounded-lg px-2.5 py-2.5 transition hover:bg-white/[0.03] ${
                      opened ? 'bg-emerald-500/[0.05]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              opened ? 'bg-emerald-400' : 'bg-red-400'
                            }`}
                          />
                          <span className="font-mono text-[11.5px] font-medium text-zinc-100">
                            {sec.courseCode}
                          </span>
                          <span
                            className={`font-mono text-[10px] ${
                              opened ? 'text-emerald-300' : 'text-zinc-500'
                            }`}
                          >
                            {sec.seatsOpen}/{sec.seatsTotal}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate pl-3.5 font-mono text-[10px] text-zinc-500">
                          {combinedSlotLabel(sec.theorySlot, sec.labSlot)}
                        </p>
                      </div>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onPreviewSwap(sec.id)}
                          className={`rounded p-1 transition ${
                            opened
                              ? 'text-emerald-300 hover:bg-emerald-500/15'
                              : 'text-zinc-500 opacity-0 hover:bg-white/[0.06] hover:text-zinc-200 group-hover:opacity-100'
                          }`}
                          title="One-Click Swap Preview"
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleWatch(sec.id)}
                          className="rounded p-1 text-zinc-600 opacity-0 transition hover:bg-white/[0.06] hover:text-zinc-300 group-hover:opacity-100"
                          title="Remove from watchlist"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="h-px bg-white/[0.06]" />

        {/* Activity Timeline */}
        <div className="px-4 py-3.5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Activity
              </span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-emerald-500/20 px-1.5 py-px font-mono text-[9.5px] font-semibold text-emerald-300">
                  {unreadCount}
                </span>
              )}
            </div>
            {alerts.length > 0 && (
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAlertsRead}
                    className="rounded p-1 text-zinc-600 transition hover:text-zinc-200"
                    title="Mark all read"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClearAlerts}
                  className="rounded p-1 text-zinc-600 transition hover:text-red-400"
                  title="Clear activity"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          {alerts.length === 0 ? (
            <p className="py-4 text-center text-[11px] text-zinc-600">
              Seat openings will appear here.
            </p>
          ) : (
            <div className="space-y-3 border-l border-white/[0.07] pl-3.5">
              {alerts.map((alert) => (
                <div key={alert.id} className="relative">
                  <span
                    className={`absolute -left-[17.5px] top-1.5 h-2 w-2 rounded-full ring-2 ring-[#0b0b0e] ${
                      alert.read ? 'bg-zinc-600' : 'bg-emerald-400'
                    }`}
                  />
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium text-zinc-100">
                      {alert.courseCode}
                      <span className="ml-1.5 text-emerald-400">
                        {alert.previousSeats}→{alert.newSeats}
                      </span>
                    </span>
                    <span className="font-mono text-[9.5px] text-zinc-600">
                      {formatRelativeTime(alert.timestamp)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[10px] text-zinc-500">
                      {alert.slotLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPreviewSwap(alert.sectionId)}
                      className="shrink-0 text-[10px] font-medium text-emerald-400/90 hover:text-emerald-300"
                    >
                      Swap
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
