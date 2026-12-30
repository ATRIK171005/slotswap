import { formatDuration, formatMinutes } from '../lib/time';
import { DAYS, type TimetableSolution } from '../types';

interface InsightsBarProps {
  solution: TimetableSolution;
}

export function InsightsBar({ solution }: InsightsBarProps) {
  const totalCredits = solution.sections.reduce((acc, s) => acc + s.credits, 0);
  const creditPct = Math.min(100, Math.round((totalCredits / 27) * 100));
  const overLimit = totalCredits > 27;
  const underLimit = totalCredits < 16;

  const dailyMinutes = DAYS.map((day) => {
    const mins = solution.blocks
      .filter((b) => b.day === day)
      .reduce((acc, b) => acc + (b.end - b.start), 0);
    return { day, mins };
  });
  const maxDayMin = Math.max(60, ...dailyMinutes.map((d) => d.mins));

  const totalBlocks = solution.metrics.morningBlocks + solution.metrics.eveningBlocks;
  const morningPct =
    totalBlocks > 0 ? Math.round((solution.metrics.morningBlocks / totalBlocks) * 100) : 0;

  const earliest = Math.min(...solution.blocks.map((b) => b.start));
  const latest = Math.max(...solution.blocks.map((b) => b.end));

  return (
    <div className="grid gap-4 rounded-2xl border border-white/[0.06] bg-[#0c0c0f] p-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Credits vs VIT 27-credit cap */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-medium text-zinc-500">Credit load</span>
          <span
            className={`font-mono text-xs font-semibold ${
              overLimit ? 'text-rose-400' : underLimit ? 'text-amber-400' : 'text-zinc-100'
            }`}
          >
            {totalCredits}
            <span className="text-zinc-600"> / 27</span>
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div
            style={{ width: `${creditPct}%` }}
            className={`h-full rounded-full transition-all ${
              overLimit ? 'bg-rose-400' : underLimit ? 'bg-amber-400' : 'bg-violet-400'
            }`}
          />
        </div>
        <div className="text-[10.5px] text-zinc-500">
          {overLimit
            ? 'Above 27-credit cap'
            : underLimit
              ? 'Below typical 16-credit min'
              : `${27 - totalCredits} credits remaining`}
        </div>
      </div>

      {/* Daily hours sparkbars */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-medium text-zinc-500">Daily load</span>
          <span className="font-mono text-[10.5px] text-zinc-400">
            {formatDuration(dailyMinutes.reduce((a, b) => a + b.mins, 0))}/wk
          </span>
        </div>
        <div className="grid grid-cols-5 items-end gap-1.5 h-8">
          {dailyMinutes.map(({ day, mins }) => {
            const hPct = mins === 0 ? 6 : Math.max(18, Math.round((mins / maxDayMin) * 100));
            return (
              <div key={day} className="flex h-full flex-col items-center justify-end gap-0.5" title={`${day}: ${formatDuration(mins)}`}>
                <div
                  style={{ height: `${hPct}%` }}
                  className={`w-full rounded-sm transition-all ${
                    mins === 0 ? 'bg-white/[0.06]' : mins >= 300 ? 'bg-amber-400/75' : 'bg-sky-400/70'
                  }`}
                />
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-5 text-center font-mono text-[9px] text-zinc-600">
          {DAYS.map((d) => (
            <span key={d}>{d.slice(0, 2)}</span>
          ))}
        </div>
      </div>

      {/* Morning vs Evening split */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-medium text-zinc-500">Batch split</span>
          <span className="font-mono text-[10.5px] text-zinc-300">
            {morningPct}% AM · {100 - morningPct}% PM
          </span>
        </div>
        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div style={{ width: `${morningPct}%` }} className="h-full bg-violet-400 transition-all" />
          <div style={{ width: `${100 - morningPct}%` }} className="h-full bg-sky-400/70 transition-all" />
        </div>
        <div className="text-[10.5px] text-zinc-500">
          {solution.metrics.morningBlocks} morning · {solution.metrics.eveningBlocks} evening blocks
        </div>
      </div>

      {/* Time span + Score breakdown summary */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-medium text-zinc-500">Daily window</span>
          <span className="font-mono text-[10.5px] text-zinc-300">
            {Number.isFinite(earliest) ? formatMinutes(earliest) : '—'} –{' '}
            {Number.isFinite(latest) ? formatMinutes(latest) : '—'}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {solution.breakdown.slice(0, 3).map((item, i) => (
            <span
              key={i}
              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                item.kind === 'positive'
                  ? 'bg-emerald-500/12 text-emerald-300'
                  : item.kind === 'negative'
                    ? 'bg-rose-500/12 text-rose-300'
                    : 'bg-white/[0.05] text-zinc-400'
              }`}
            >
              {item.delta > 0 ? `+${item.delta}` : item.delta} {item.label.split(' (')[0]}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
