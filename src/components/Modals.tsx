import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  ClipboardPaste,
  Upload,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { CAMPUS_PROFILES, validateSlotMapJson } from '../data/campusProfiles';
import { parseCoursesInput, parseSeatSnapshot } from '../lib/storage';
import { combinedSlotLabel, formatMinutes } from '../lib/time';
import type {
  CampusProfile,
  CourseSection,
  ExtensionSeatUpdate,
  SavedTimetable,
  SlotMap,
  SwapPreviewResult,
} from '../types';

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-zinc-800 bg-[#0d0d10] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800/80 px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-zinc-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[78vh] overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

/* 1. Add / Import Course Modal */
export function AddCourseModal({
  onClose,
  onImportSections,
}: {
  onClose: () => void;
  onImportSections: (sections: CourseSection[]) => void;
}) {
  const [tab, setTab] = useState<'form' | 'paste'>('form');
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [credits, setCredits] = useState(4);
  const [theorySlot, setTheorySlot] = useState('A1+TA1');
  const [labSlot, setLabSlot] = useState('L31+L32');
  const [professor, setProfessor] = useState('');
  const [venue, setVenue] = useState('');
  const [seatsOpen, setSeatsOpen] = useState(5);
  const [seatsTotal, setSeatsTotal] = useState(60);
  const [pasteText, setPasteText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = courseCode.trim().toUpperCase();
    if (!code || (!theorySlot.trim() && !labSlot.trim())) {
      setError('Course code and at least one theory or lab slot are required.');
      return;
    }
    const sec: CourseSection = {
      id: `${code}-${theorySlot.trim().toUpperCase() || labSlot.trim().toUpperCase()}-${Date.now()}`,
      courseCode: code,
      courseTitle: courseTitle.trim() || code,
      credits: Math.max(1, Number(credits) || 3),
      theorySlot: theorySlot.trim().toUpperCase(),
      labSlot: labSlot.trim().toUpperCase(),
      professor: professor.trim() || 'TBA',
      venue: venue.trim() || 'TBA',
      seatsOpen: Math.max(0, Math.min(seatsTotal, seatsOpen)),
      seatsTotal: Math.max(1, seatsTotal),
    };
    onImportSections([sec]);
    onClose();
  };

  const handlePasteSubmit = () => {
    const res = parseCoursesInput(pasteText);
    if (res.error) {
      setError(res.error);
      return;
    }
    onImportSections(res.sections);
    onClose();
  };

  return (
    <ModalShell
      title="Add or Import Course Section"
      subtitle="Add a single slot section or bulk paste JSON/CSV."
      onClose={onClose}
    >
      <div className="mb-3 flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
        <button
          type="button"
          onClick={() => {
            setTab('form');
            setError(null);
          }}
          className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
            tab === 'form' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Quick Form
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('paste');
            setError(null);
          }}
          className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
            tab === 'paste' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          JSON / CSV Paste
        </button>
      </div>

      {error && (
        <div className="mb-3 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {tab === 'form' ? (
        <form onSubmit={handleFormSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-2.5">
            <label className="col-span-1 space-y-1">
              <span className="text-zinc-400">Course Code</span>
              <input
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                placeholder="BCSE309L"
                className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 font-mono text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
            <label className="col-span-2 space-y-1">
              <span className="text-zinc-400">Course Title</span>
              <input
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="Cryptography & Network Security"
                className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-zinc-400">Theory Slot</span>
              <input
                value={theorySlot}
                onChange={(e) => setTheorySlot(e.target.value)}
                placeholder="A1+TA1"
                className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 font-mono text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Lab Slot (optional)</span>
              <input
                value={labSlot}
                onChange={(e) => setLabSlot(e.target.value)}
                placeholder="L31+L32"
                className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 font-mono text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Credits</span>
              <input
                type="number"
                min={1}
                max={6}
                value={credits}
                onChange={(e) => setCredits(Number(e.target.value))}
                className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 font-mono text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-zinc-400">Professor</span>
              <input
                value={professor}
                onChange={(e) => setProfessor(e.target.value)}
                placeholder="Dr. Rajesh K"
                className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Venue</span>
              <input
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="SJT-404"
                className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 font-mono text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-zinc-400">Seats Open</span>
              <input
                type="number"
                min={0}
                value={seatsOpen}
                onChange={(e) => setSeatsOpen(Number(e.target.value))}
                className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 font-mono text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Total Seats</span>
              <input
                type="number"
                min={1}
                value={seatsTotal}
                onChange={(e) => setSeatsTotal(Number(e.target.value))}
                className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 font-mono text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
            >
              Add Section
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3 text-xs">
          <p className="text-[11px] text-zinc-400">
            CSV format:{' '}
            <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-[10px] text-zinc-300">
              courseCode,title,credits,theorySlot,labSlot,professor,venue,seatsOpen,seatsTotal
            </code>
          </p>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={7}
            placeholder={`BCSE309L,Cryptography,3,B2+TB2,L11+L12,Dr. Rajesh K,SJT-312,2,60\nBHUM105L,Economics,3,D1+TD1,,Dr. Priya S,TT-201,0,60`}
            className="w-full rounded-md border border-zinc-800 bg-zinc-950 p-2.5 font-mono text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handlePasteSubmit}
              className="rounded-md bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
            >
              Import Courses
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

/* 2. Manual Seat Snapshot Paste Modal */
export function SnapshotPasteModal({
  onClose,
  onApplyUpdates,
}: {
  onClose: () => void;
  onApplyUpdates: (updates: ExtensionSeatUpdate[]) => void;
}) {
  const [text, setText] = useState(() =>
    JSON.stringify(
      [
        {
          courseCode: 'BCSE204L',
          sectionId: 'BCSE204L-A1',
          theorySlot: 'A1+TA1',
          labSlot: 'L31+L32',
          professor: 'Dr. Ramesh Babu K',
          seatsOpen: 2,
          seatsTotal: 60,
          observedAt: new Date().toISOString(),
        },
      ],
      null,
      2,
    ),
  );
  const [error, setError] = useState<string | null>(null);

  const handleApply = () => {
    const res = parseSeatSnapshot(text);
    if (res.error) {
      setError(res.error);
      return;
    }
    onApplyUpdates(res.updates);
    onClose();
  };

  return (
    <ModalShell
      title="Manual Seat Snapshot Paste (JSON / CSV)"
      subtitle="Zero-extension fallback — paste output from the companion extension popup or bookmarklet."
      onClose={onClose}
    >
      <div className="space-y-3 text-xs">
        <div className="rounded-md border border-zinc-800 bg-zinc-950/70 p-2.5 text-[11px] text-zinc-400">
          <div className="flex items-center gap-1.5 font-medium text-zinc-200">
            <ClipboardPaste className="h-3.5 w-3.5 text-violet-400" />
            Supported payloads
          </div>
          <p className="mt-1">
            JSON array of{' '}
            <code className="font-mono text-[10px] text-zinc-300">
              {'{ courseCode, sectionId, theorySlot, labSlot, professor, seatsOpen, seatsTotal }'}
            </code>{' '}
            or CSV lines. Any <span className="font-mono text-emerald-300">0 → 1+</span> seat jump
            on a watched slot triggers live alerts.
          </p>
        </div>

        {error && (
          <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          rows={9}
          className="w-full rounded-md border border-zinc-800 bg-zinc-950 p-2.5 font-mono text-[11px] text-zinc-200 focus:border-violet-500 focus:outline-none"
        />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Apply Seat Snapshot
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* 3. Campus Profile & JSON Override Modal */
export function CampusSettingsModal({
  activeProfile,
  onSelectProfile,
  onUploadCustomSlotMap,
  onClearCustomSlotMap,
  onClose,
}: {
  activeProfile: CampusProfile;
  onSelectProfile: (profileId: string) => void;
  onUploadCustomSlotMap: (slots: SlotMap, label: string) => void;
  onClearCustomSlotMap: () => void;
  onClose: () => void;
}) {
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonSuccess, setJsonSuccess] = useState<string | null>(null);
  const [rawJson, setRawJson] = useState('');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = validateSlotMapJson(parsed);
        if (!res.ok) {
          setJsonError(res.error);
          setJsonSuccess(null);
          return;
        }
        onUploadCustomSlotMap(res.data, file.name.replace(/\.json$/i, ''));
        setJsonError(null);
        setJsonSuccess(`Loaded ${res.count} slot definitions from ${file.name}.`);
      } catch {
        setJsonError('Could not parse JSON file.');
        setJsonSuccess(null);
      }
    };
    reader.readAsText(file);
  };

  const handleApplyPastedJson = () => {
    try {
      const parsed = JSON.parse(rawJson);
      const res = validateSlotMapJson(parsed);
      if (!res.ok) {
        setJsonError(res.error);
        setJsonSuccess(null);
        return;
      }
      onUploadCustomSlotMap(res.data, 'Custom JSON');
      setJsonError(null);
      setJsonSuccess(`Applied custom slot map (${res.count} slots).`);
    } catch {
      setJsonError('Invalid JSON syntax.');
      setJsonSuccess(null);
    }
  };

  return (
    <ModalShell
      title="Campus Profile & FFCS Slot Mapping"
      subtitle="Switch campus presets or override the slot-to-time map with custom JSON."
      onClose={onClose}
    >
      <div className="space-y-4 text-xs">
        <div className="grid gap-2 sm:grid-cols-2">
          {CAMPUS_PROFILES.map((profile) => {
            const active = !activeProfile.isCustom && activeProfile.id === profile.id;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => onSelectProfile(profile.id)}
                className={`rounded-lg border p-2.5 text-left transition ${
                  active
                    ? 'border-violet-500/60 bg-violet-500/10'
                    : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-100">{profile.shortName}</span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {Object.keys(profile.slots).length} slots
                  </span>
                </div>
                <p className="mt-1 text-[10.5px] leading-snug text-zinc-400">
                  {profile.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="border-t border-zinc-800/80 pt-3">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-zinc-200">Custom Campus JSON Override</h4>
            {activeProfile.isCustom && (
              <button
                type="button"
                onClick={onClearCustomSlotMap}
                className="text-[11px] text-rose-400 hover:text-rose-300"
              >
                Reset to preset
              </button>
            )}
          </div>
          <p className="mt-1 text-[11px] text-zinc-500">
            Expected format:{' '}
            <code className="font-mono text-[10px] text-zinc-400">
              {'{ "A1": [{ "day": "MON", "start": 480, "end": 530, "category": "theory", "batch": "morning" }] }'}
            </code>
          </p>

          <label className="mt-2.5 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-950/60 py-3 text-zinc-300 transition hover:border-violet-500/50 hover:text-white">
            <Upload className="h-4 w-4 text-violet-400" />
            <span>Upload campus ffcsSlots.json file</span>
            <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="hidden" />
          </label>

          <textarea
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            rows={4}
            placeholder="...or paste custom slot map JSON here"
            className="mt-2 w-full rounded-md border border-zinc-800 bg-zinc-950 p-2 font-mono text-[10.5px] text-zinc-200 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
          />

          {jsonError && (
            <p className="mt-1.5 text-[11px] text-red-400">{jsonError}</p>
          )}
          {jsonSuccess && (
            <p className="mt-1.5 text-[11px] text-emerald-400">{jsonSuccess}</p>
          )}

          <div className="mt-2.5 flex justify-end gap-2">
            {rawJson.trim() && (
              <button
                type="button"
                onClick={handleApplyPastedJson}
                className="rounded-md border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/25"
              >
                Apply JSON
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

/* 4. One-Click Swap Preview Modal */
export function SwapPreviewModal({
  preview,
  onClose,
  onApplySwap,
}: {
  preview: SwapPreviewResult;
  onClose: () => void;
  onApplySwap: (preview: SwapPreviewResult) => void;
}) {
  const { targetSection, replacedSection, conflicts, canDirectSwap, scoreBefore, scoreAfter } =
    preview;
  const delta = scoreAfter !== null ? scoreAfter - scoreBefore : null;

  return (
    <ModalShell
      title="One-Click Swap Preview"
      subtitle={`Checking how ${targetSection.courseCode} fits into your active timetable.`}
      onClose={onClose}
    >
      <div className="space-y-3 text-xs">
        <div
          className={`flex items-start gap-2.5 rounded-lg border p-3 ${
            canDirectSwap
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
          }`}
        >
          {canDirectSwap ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          )}
          <div>
            <p className="font-semibold">
              {canDirectSwap
                ? 'Clean Direct Swap Available!'
                : `${conflicts.length} time clash${conflicts.length === 1 ? '' : 'es'} detected`}
            </p>
            <p className="mt-0.5 text-[11px] opacity-85">
              {canDirectSwap
                ? 'Zero overlaps with your other scheduled courses.'
                : 'Swapping straight in would overlap existing classes. Resolve conflicts below or save as a backup.'}
            </p>
          </div>
        </div>

        <div className="grid gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <div>
            <span className="font-mono text-[9.5px] uppercase text-zinc-500">Current</span>
            <p className="font-mono text-xs font-semibold text-zinc-300">
              {replacedSection
                ? combinedSlotLabel(replacedSection.theorySlot, replacedSection.labSlot)
                : 'Not in timetable'}
            </p>
            {replacedSection && (
              <p className="truncate text-[10.5px] text-zinc-500">{replacedSection.professor}</p>
            )}
          </div>
          <ArrowRight className="mx-auto h-4 w-4 text-zinc-500" />
          <div>
            <span className="font-mono text-[9.5px] uppercase text-emerald-400">New Slot</span>
            <p className="font-mono text-xs font-semibold text-zinc-100">
              {combinedSlotLabel(targetSection.theorySlot, targetSection.labSlot)}
            </p>
            <p className="truncate text-[10.5px] text-zinc-400">
              {targetSection.professor} ·{' '}
              <span
                className={
                  targetSection.seatsOpen > 0 ? 'text-emerald-400' : 'text-red-400'
                }
              >
                {targetSection.seatsOpen}/{targetSection.seatsTotal}
              </span>
            </p>
          </div>
        </div>

        {delta !== null && (
          <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-900/50 px-3 py-2 font-mono text-[11px]">
            <span className="text-zinc-400">Match Score impact</span>
            <span>
              {scoreBefore} →{' '}
              <span className={delta >= 0 ? 'font-semibold text-emerald-300' : 'font-semibold text-amber-300'}>
                {scoreAfter}/100 ({delta >= 0 ? `+${delta}` : delta})
              </span>
            </span>
          </div>
        )}

        {conflicts.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-400">
              Overlapping Slots
            </span>
            {conflicts.map((c, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-md border border-red-500/25 bg-red-500/5 px-2.5 py-1.5 font-mono text-[10.5px] text-red-200"
              >
                <span>
                  {c.slotA} clashes with {c.existing.courseCode} ({c.slotB})
                </span>
                <span className="text-zinc-400">
                  {c.day} {formatMinutes(c.start)}–{formatMinutes(c.end)}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900"
          >
            Close
          </button>
          <button
            type="button"
            disabled={!canDirectSwap}
            onClick={() => {
              onApplySwap(preview);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            Apply Swap &amp; Save
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* 5. Import Friend Plan Modal */
export function ImportFriendPlanModal({
  onClose,
  onImport,
}: {
  onClose: () => void;
  onImport: (plan: SavedTimetable) => void;
}) {
  const [name, setName] = useState('Friend Plan');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleImport = () => {
    try {
      const parsed = JSON.parse(text.trim()) as Partial<SavedTimetable>;
      if (!parsed || !Array.isArray(parsed.sections) || parsed.sections.length === 0) {
        setError('Expected a SlotSwap plan JSON with a non-empty sections array.');
        return;
      }
      onImport({
        id: `friend-${Date.now()}`,
        name: name.trim() || parsed.name || 'Friend Plan',
        savedAt: new Date().toISOString(),
        score: typeof parsed.score === 'number' ? parsed.score : 0,
        sections: parsed.sections,
      });
      onClose();
    } catch {
      setError('Invalid JSON. Use Export → Copy plan JSON from another SlotSwap tab.');
    }
  };

  return (
    <ModalShell
      title="Import Friend Plan JSON"
      subtitle="Paste a shared SlotSwap plan to compare slots side-by-side."
      onClose={onClose}
    >
      <div className="space-y-3 text-xs">
        <label className="block space-y-1">
          <span className="text-zinc-400">Label</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rohan's Plan"
            className="h-8 w-full rounded-lg bg-white/[0.04] px-2.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-violet-500/50"
          />
        </label>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-red-300">
            {error}
          </div>
        )}

        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          rows={7}
          placeholder='{"name": "Ideal Target", "score": 82, "sections": [...]}'
          className="w-full rounded-lg bg-white/[0.03] p-2.5 font-mono text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-violet-500/50"
        />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
          >
            Import &amp; Compare
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
