import { RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { DAYS, type BatchPreference, type ConstraintsState, type DayOfWeek } from '../types';

interface ConstraintPanelProps {
  constraints: ConstraintsState;
  allProfessors: string[];
  allVenues: string[];
  onChange: (next: ConstraintsState) => void;
  onResetFilters: () => void;
}

function ToggleSwitch({
  checked,
  onChange,
  accent = 'violet',
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  accent?: 'violet' | 'emerald';
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[18px] w-8 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked
          ? accent === 'emerald'
            ? 'bg-emerald-500'
            : 'bg-violet-500'
          : 'bg-zinc-700/80'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[15px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  );
}

const LATEST_END_OPTIONS = [
  { label: 'No limit', value: 0 },
  { label: '12:50 PM (morning only)', value: 770 },
  { label: '03:50 PM', value: 950 },
  { label: '05:50 PM', value: 1070 },
  { label: '06:50 PM', value: 1130 },
  { label: '07:20 PM', value: 1160 },
];

const MAX_DAILY_OPTIONS = [
  { label: 'No limit', value: 0 },
  { label: 'Max 4h / day', value: 4 },
  { label: 'Max 5h / day', value: 5 },
  { label: 'Max 6h / day', value: 6 },
  { label: 'Max 7h / day', value: 7 },
];

export function ConstraintPanel({
  constraints,
  allProfessors,
  allVenues,
  onChange,
  onResetFilters,
}: ConstraintPanelProps) {
  const [excludeInput, setExcludeInput] = useState('');
  const [preferInput, setPreferInput] = useState('');
  const [excludeVenueInput, setExcludeVenueInput] = useState('');
  const [preferVenueInput, setPreferVenueInput] = useState('');

  const { hard, soft } = constraints;

  const updateHard = (patch: Partial<ConstraintsState['hard']>) =>
    onChange({ ...constraints, hard: { ...hard, ...patch } });

  const updateSoft = (patch: Partial<ConstraintsState['soft']>) =>
    onChange({ ...constraints, soft: { ...soft, ...patch } });

  const toggleDayIn = (list: DayOfWeek[], day: DayOfWeek) =>
    list.includes(day) ? list.filter((d) => d !== day) : [...list, day];

  const addUnique = (list: string[], raw: string, setter: (list: string[]) => void, clear: () => void) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (list.some((x) => x.toLowerCase() === trimmed.toLowerCase())) return;
    setter([...list, trimmed]);
    clear();
  };

  return (
    <div className="space-y-6 px-4 py-4">
      {/* HARD CONSTRAINTS */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Hard Constraints
          </h3>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 text-[10.5px] text-zinc-500 transition hover:text-zinc-200"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            Reset
          </button>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] text-zinc-200">No 8:00 AM classes</span>
            <ToggleSwitch
              checked={hard.noEarlyMorning}
              onChange={(v) => updateHard({ noEarlyMorning: v })}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] text-zinc-200">No evening labs (L31–L60)</span>
            <ToggleSwitch
              checked={hard.noEveningLabs ?? false}
              onChange={(v) => updateHard({ noEveningLabs: v })}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[12.5px] text-zinc-200">Open seats only</div>
              <div className="text-[10.5px] text-zinc-500">Off previews full slots</div>
            </div>
            <ToggleSwitch
              checked={hard.openSeatsOnly}
              onChange={(v) => updateHard({ openSeatsOnly: v })}
            />
          </div>
        </div>

        {/* Latest end & Max daily hours */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <label className="space-y-1">
            <span className="text-[10.5px] font-medium text-zinc-400">Latest end</span>
            <select
              value={hard.latestEndMinutes ?? 0}
              onChange={(e) => updateHard({ latestEndMinutes: Number(e.target.value) })}
              className="h-8 w-full rounded-lg bg-white/[0.04] px-2 text-[11px] text-zinc-200 focus:outline-none focus:ring-1 focus:ring-violet-500/50"
            >
              {LATEST_END_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-zinc-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[10.5px] font-medium text-zinc-400">Daily limit</span>
            <select
              value={hard.maxDailyHours ?? 0}
              onChange={(e) => updateHard({ maxDailyHours: Number(e.target.value) })}
              className="h-8 w-full rounded-lg bg-white/[0.04] px-2 text-[11px] text-zinc-200 focus:outline-none focus:ring-1 focus:ring-violet-500/50"
            >
              {MAX_DAILY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-zinc-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Free Afternoons */}
        <div className="space-y-2 pt-1">
          <span className="text-[11px] font-medium text-zinc-400">Free afternoons (14:00+)</span>
          <div className="grid grid-cols-5 gap-1.5">
            {DAYS.map((day) => {
              const active = hard.freeAfternoons.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() =>
                    updateHard({ freeAfternoons: toggleDayIn(hard.freeAfternoons, day) })
                  }
                  className={`rounded-md py-1.5 font-mono text-[10px] font-medium transition ${
                    active
                      ? 'bg-violet-500/20 text-violet-200 ring-1 ring-inset ring-violet-400/40'
                      : 'bg-white/[0.04] text-zinc-500 hover:bg-white/[0.07] hover:text-zinc-300'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        {/* Full Day Off */}
        <div className="space-y-2">
          <span className="text-[11px] font-medium text-zinc-400">Full day off</span>
          <div className="grid grid-cols-5 gap-1.5">
            {DAYS.map((day) => {
              const active = (hard.freeFullDays ?? []).includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() =>
                    updateHard({ freeFullDays: toggleDayIn(hard.freeFullDays ?? [], day) })
                  }
                  className={`rounded-md py-1.5 font-mono text-[10px] font-medium transition ${
                    active
                      ? 'bg-rose-500/20 text-rose-200 ring-1 ring-inset ring-rose-400/40'
                      : 'bg-white/[0.04] text-zinc-500 hover:bg-white/[0.07] hover:text-zinc-300'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        {/* Exclude Venues / Campus Blocks */}
        <div className="space-y-2 pt-1">
          <span className="text-[11px] font-medium text-zinc-400">Exclude building / block</span>
          <div className="flex gap-1.5">
            <input
              list="all-venues-exclude"
              value={excludeVenueInput}
              onChange={(e) => setExcludeVenueInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addUnique(
                    hard.excludedVenues ?? [],
                    excludeVenueInput.toUpperCase(),
                    (next) => updateHard({ excludedVenues: next }),
                    () => setExcludeVenueInput(''),
                  );
                }
              }}
              placeholder="e.g. MB, TT, SJT..."
              className="h-8 flex-1 rounded-lg bg-white/[0.04] px-2.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:bg-white/[0.06] focus:outline-none focus:ring-1 focus:ring-rose-500/50"
            />
            <datalist id="all-venues-exclude">
              {allVenues.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
            <button
              type="button"
              onClick={() =>
                addUnique(
                  hard.excludedVenues ?? [],
                  excludeVenueInput.toUpperCase(),
                  (next) => updateHard({ excludedVenues: next }),
                  () => setExcludeVenueInput(''),
                )
              }
              className="rounded-lg bg-white/[0.06] px-2.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.1] hover:text-white"
            >
              Add
            </button>
          </div>
          {(hard.excludedVenues ?? []).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(hard.excludedVenues ?? []).map((v) => (
                <span
                  key={v}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2 py-0.5 font-mono text-[10px] text-rose-300"
                >
                  {v}
                  <button
                    type="button"
                    onClick={() =>
                      updateHard({
                        excludedVenues: (hard.excludedVenues ?? []).filter((x) => x !== v),
                      })
                    }
                    className="opacity-70 hover:opacity-100"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Excluded Professors */}
        <div className="space-y-2">
          <span className="text-[11px] font-medium text-zinc-400">Exclude professors</span>
          <div className="flex gap-1.5">
            <input
              list="all-profs-exclude"
              value={excludeInput}
              onChange={(e) => setExcludeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addUnique(
                    hard.excludedProfessors,
                    excludeInput,
                    (next) => updateHard({ excludedProfessors: next }),
                    () => setExcludeInput(''),
                  );
                }
              }}
              placeholder="Add to blacklist..."
              className="h-8 flex-1 rounded-lg bg-white/[0.04] px-2.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:bg-white/[0.06] focus:outline-none focus:ring-1 focus:ring-rose-500/50"
            />
            <datalist id="all-profs-exclude">
              {allProfessors.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <button
              type="button"
              onClick={() =>
                addUnique(
                  hard.excludedProfessors,
                  excludeInput,
                  (next) => updateHard({ excludedProfessors: next }),
                  () => setExcludeInput(''),
                )
              }
              className="rounded-lg bg-white/[0.06] px-2.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.1] hover:text-white"
            >
              Add
            </button>
          </div>
          {hard.excludedProfessors.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {hard.excludedProfessors.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2 py-0.5 text-[10.5px] text-rose-300"
                >
                  {p}
                  <button
                    type="button"
                    onClick={() =>
                      updateHard({
                        excludedProfessors: hard.excludedProfessors.filter((x) => x !== p),
                      })
                    }
                    className="opacity-70 hover:opacity-100"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="h-px bg-white/[0.06]" />

      {/* SOFT PREFERENCES */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Ranking Preferences
          </h3>
          <span className="text-[10px] text-zinc-600">Score /100</span>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-zinc-400">Preferred batch</span>
          <div className="grid grid-cols-3 gap-0.5 rounded-lg bg-white/[0.04] p-0.5">
            {(['any', 'morning', 'evening'] as BatchPreference[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => updateSoft({ preferredBatch: b })}
                className={`rounded-md py-1.5 text-[11px] font-medium capitalize transition ${
                  soft.preferredBatch === b
                    ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 pt-0.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] text-zinc-200">Minimize idle gaps</span>
            <ToggleSwitch
              checked={soft.minimizeGaps}
              onChange={(v) => updateSoft({ minimizeGaps: v })}
              accent="emerald"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] text-zinc-200">Cluster on fewer days</span>
            <ToggleSwitch
              checked={soft.compactDays}
              onChange={(v) => updateSoft({ compactDays: v })}
              accent="emerald"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] text-zinc-200">Prefer earlier finish</span>
            <ToggleSwitch
              checked={soft.preferEarlyFinish ?? false}
              onChange={(v) => updateSoft({ preferEarlyFinish: v })}
              accent="emerald"
            />
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-zinc-400">Theory → Lab buffer</span>
            <span className="font-mono text-zinc-200">{soft.bufferMinutes}m</span>
          </div>
          <input
            type="range"
            min={0}
            max={30}
            step={5}
            value={soft.bufferMinutes}
            onChange={(e) => updateSoft({ bufferMinutes: Number(e.target.value) })}
            className="h-1 w-full cursor-pointer appearance-none rounded-lg bg-white/[0.1] accent-emerald-500"
          />
        </div>

        {/* Preferred building / block */}
        <div className="space-y-2 pt-1">
          <span className="text-[11px] font-medium text-zinc-400">Prefer building / block</span>
          <div className="flex gap-1.5">
            <input
              list="all-venues-prefer"
              value={preferVenueInput}
              onChange={(e) => setPreferVenueInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addUnique(
                    soft.preferredVenues ?? [],
                    preferVenueInput.toUpperCase(),
                    (next) => updateSoft({ preferredVenues: next }),
                    () => setPreferVenueInput(''),
                  );
                }
              }}
              placeholder="e.g. PRP, SJT..."
              className="h-8 flex-1 rounded-lg bg-white/[0.04] px-2.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:bg-white/[0.06] focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
            />
            <datalist id="all-venues-prefer">
              {allVenues.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
            <button
              type="button"
              onClick={() =>
                addUnique(
                  soft.preferredVenues ?? [],
                  preferVenueInput.toUpperCase(),
                  (next) => updateSoft({ preferredVenues: next }),
                  () => setPreferVenueInput(''),
                )
              }
              className="rounded-lg bg-white/[0.06] px-2.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.1] hover:text-white"
            >
              Add
            </button>
          </div>
          {(soft.preferredVenues ?? []).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(soft.preferredVenues ?? []).map((v) => (
                <span
                  key={v}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] text-emerald-300"
                >
                  {v}
                  <button
                    type="button"
                    onClick={() =>
                      updateSoft({
                        preferredVenues: (soft.preferredVenues ?? []).filter((x) => x !== v),
                      })
                    }
                    className="opacity-70 hover:opacity-100"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Preferred Professors */}
        <div className="space-y-2">
          <span className="text-[11px] font-medium text-zinc-400">Preferred professors</span>
          <div className="flex gap-1.5">
            <input
              list="all-profs-prefer"
              value={preferInput}
              onChange={(e) => setPreferInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addUnique(
                    soft.preferredProfessors,
                    preferInput,
                    (next) => updateSoft({ preferredProfessors: next }),
                    () => setPreferInput(''),
                  );
                }
              }}
              placeholder="Add bonus prof..."
              className="h-8 flex-1 rounded-lg bg-white/[0.04] px-2.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:bg-white/[0.06] focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
            />
            <datalist id="all-profs-prefer">
              {allProfessors.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <button
              type="button"
              onClick={() =>
                addUnique(
                  soft.preferredProfessors,
                  preferInput,
                  (next) => updateSoft({ preferredProfessors: next }),
                  () => setPreferInput(''),
                )
              }
              className="rounded-lg bg-white/[0.06] px-2.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.1] hover:text-white"
            >
              Add
            </button>
          </div>
          {soft.preferredProfessors.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {soft.preferredProfessors.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10.5px] text-emerald-300"
                >
                  {p}
                  <button
                    type="button"
                    onClick={() =>
                      updateSoft({
                        preferredProfessors: soft.preferredProfessors.filter((x) => x !== p),
                      })
                    }
                    className="opacity-70 hover:opacity-100"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
