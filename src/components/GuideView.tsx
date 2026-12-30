import {
  ArrowRightLeft,
  BookOpen,
  Calendar,
  Command,
  Eye,
  Filter,
  Keyboard,
  Lock,
  Radio,
  Sparkles,
  Zap,
} from 'lucide-react';
import { SIMULATION_MODES } from '../lib/simulations';

interface GuideViewProps {
  onStartUsing: () => void;
  onTriggerDemoDrop: () => void;
}

const STEPS = [
  {
    step: '01',
    title: 'Select your courses',
    body: 'Open the Courses tab on the left to toggle which subjects you want to register or swap. Click Add to enter custom slots or paste bulk CSV/JSON.',
    icon: <BookOpen className="h-4 w-4 text-violet-300" />,
  },
  {
    step: '02',
    title: 'Set filters & lock favorites',
    body: 'Use the Filters tab to block 8:00 AMs, evening labs, campus blocks, or blacklisted professors. Click the Lock icon on any section you already registered to build around it.',
    icon: <Filter className="h-4 w-4 text-sky-300" />,
  },
  {
    step: '03',
    title: 'Step & swap inline',
    body: 'Use ← / → keys to step through ranked timetables. Click any course row below the grid to preview compatible alternate sections with live clash and score deltas.',
    icon: <ArrowRightLeft className="h-4 w-4 text-emerald-300" />,
  },
  {
    step: '04',
    title: 'Watch full slots & export',
    body: 'Click the eye icon on any 0-seat slot to add it to your Watchlist. Export your final plan as a 2× PNG, Google/Apple Calendar (.ics), text summary, or friend-share JSON.',
    icon: <Calendar className="h-4 w-4 text-amber-300" />,
  },
];

const SHORTCUTS = [
  { keys: ['←', '→'], action: 'Step through ranked conflict-free timetables' },
  { keys: ['⌘K', 'Ctrl+K'], action: 'Open the Command Palette for quick actions' },
  { keys: ['Esc'], action: 'Close Command Palette or active modal' },
];

const FAQS = [
  {
    q: 'Why does it say "No matching timetables"?',
    a: 'Your hard constraints (e.g., No 8 AM + Free Friday + Open seats only) leave zero conflict-free combos. SlotSwap automatically tests single-constraint relaxations and gives you one-click buttons showing how many valid schedules unlock.',
  },
  {
    q: 'How are paired lab slots (L1+L2, L31+L32) handled?',
    a: 'Consecutive odd/even lab pairs are grouped atomically inside the solver so a two-period lab session is never split across different times or slots. Clashes use true minute-interval overlap (a.start < b.end && b.start < a.end).',
  },
  {
    q: 'How does the Extension Bridge / Bookmarklet work?',
    a: 'It is strictly passive and user-initiated — no auto-refresh spam or auth/CAPTCHA bypassing. Load /extension unpacked in chrome://extensions, allowlist your registration tab origin, and click Sync Now. Or paste the zero-install bookmarklet output into Snapshot.',
  },
  {
    q: 'How do I compare timetables with a friend?',
    a: 'Your friend clicks Export → Copy plan JSON. You click Export → Import friend plan, paste it, and SlotSwap opens Compare view showing the exact slot differences side-by-side.',
  },
];

export function GuideView({ onStartUsing, onTriggerDemoDrop }: GuideViewProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      {/* Hero intro */}
      <div className="rounded-2xl border border-white/[0.07] bg-[#0c0c0f] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-violet-500/12 px-2.5 py-1 text-[11px] font-medium text-violet-300">
              <Zap className="h-3 w-3" />
              How to use SlotSwap
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-100 sm:text-2xl">
              Build a clash-free FFCS timetable and catch seat drops fast.
            </h1>
            <p className="max-w-2xl text-sm text-zinc-400">
              Everything runs locally in your browser with instant backtracking and localStorage
              persistence — no account or backend required.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTriggerDemoDrop}
              className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-300 ring-1 ring-inset ring-emerald-500/25 transition hover:bg-emerald-500/25"
            >
              Test seat-drop alert
            </button>
            <button
              type="button"
              onClick={onStartUsing}
              className="rounded-lg bg-violet-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-400"
            >
              Open Timetable
            </button>
          </div>
        </div>
      </div>

      {/* 4-Step Quick Start */}
      <section className="space-y-3">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Quick Start
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {STEPS.map((s) => (
            <div
              key={s.step}
              className="rounded-2xl border border-white/[0.06] bg-[#0c0c0f] p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.04]">
                  {s.icon}
                </div>
                <span className="font-mono text-[11px] text-zinc-600">{s.step}</span>
              </div>
              <h3 className="text-sm font-semibold text-zinc-100">{s.title}</h3>
              <p className="text-xs leading-relaxed text-zinc-400">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Legend + Simulations */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Visual Legend */}
        <section className="rounded-2xl border border-white/[0.06] bg-[#0c0c0f] p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Symbols &amp; Status Legend
            </h2>
          </div>
          <div className="divide-y divide-white/[0.05] text-xs">
            <div className="flex items-center justify-between py-2">
              <span className="inline-flex items-center gap-2 text-zinc-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Open seat
              </span>
              <span className="text-zinc-500">&gt; 5 seats available</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="inline-flex items-center gap-2 text-zinc-300">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Almost full
              </span>
              <span className="text-zinc-500">1–5 seats remaining</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="inline-flex items-center gap-2 text-zinc-300">
                <span className="h-2 w-2 rounded-full bg-red-400" />
                Full slot
              </span>
              <span className="text-zinc-500">0 seats — add to Watchlist</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="inline-flex items-center gap-2 text-zinc-300">
                <Lock className="h-3.5 w-3.5 text-amber-400" />
                Locked section
              </span>
              <span className="text-zinc-500">Solver builds around it</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="inline-flex items-center gap-2 text-zinc-300">
                <Eye className="h-3.5 w-3.5 text-violet-400" />
                Watched slot
              </span>
              <span className="text-zinc-500">Alerts on 0 → 1+ opening</span>
            </div>
          </div>
        </section>

        {/* Simulation Modes */}
        <section className="rounded-2xl border border-white/[0.06] bg-[#0c0c0f] p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-emerald-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Live Simulation Modes
            </h2>
          </div>
          <div className="divide-y divide-white/[0.05] text-xs">
            {SIMULATION_MODES.map((m) => (
              <div key={m.id} className="flex items-start justify-between gap-3 py-2">
                <span className="font-medium text-zinc-200">{m.label}</span>
                <span className="text-right text-[11px] text-zinc-500">{m.description}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Shortcuts */}
      <section className="rounded-2xl border border-white/[0.06] bg-[#0c0c0f] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Keyboard className="h-4 w-4 text-sky-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Keyboard Shortcuts
          </h2>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {SHORTCUTS.map((sc) => (
            <div
              key={sc.action}
              className="flex flex-col gap-1.5 rounded-xl bg-white/[0.03] p-3"
            >
              <div className="flex items-center gap-1.5">
                {sc.keys.map((k) => (
                  <kbd
                    key={k}
                    className="rounded-md bg-white/[0.07] px-2 py-0.5 font-mono text-[10.5px] text-zinc-200"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
              <span className="text-[11px] text-zinc-400">{sc.action}</span>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 px-1">
          <Command className="h-3.5 w-3.5 text-zinc-500" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            FAQ &amp; Tips
          </h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {FAQS.map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-white/[0.06] bg-[#0c0c0f] p-4 space-y-1.5"
            >
              <h3 className="text-xs font-semibold text-zinc-100">{item.q}</h3>
              <p className="text-[11.5px] leading-relaxed text-zinc-400">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
