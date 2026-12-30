import {
  Calendar,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileJson,
  Image as ImageIcon,
  UserPlus,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface ExportMenuProps {
  onExportPNG: () => void;
  onExportICS: () => void;
  onCopyText: () => void;
  onCopyPlanJson: () => void;
  onImportFriendPlan: () => void;
}

export function ExportMenu({
  onExportPNG,
  onExportICS,
  onCopyText,
  onCopyPlanJson,
  onImportFriendPlan,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'text' | 'json' | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [open]);

  const handleCopy = (kind: 'text' | 'json', fn: () => void) => {
    fn();
    setCopiedKey(kind);
    window.setTimeout(() => {
      setCopiedKey(null);
      setOpen(false);
    }, 900);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/[0.04] px-2.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.09] hover:text-zinc-100"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Export</span>
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-40 w-56 overflow-hidden rounded-xl border border-white/[0.09] bg-[#111115] p-1 shadow-2xl shadow-black/60 backdrop-blur-xl">
          <button
            type="button"
            onClick={() => {
              onExportPNG();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.06]"
          >
            <ImageIcon className="h-3.5 w-3.5 text-violet-400" />
            <div>
              <div className="font-medium">Download PNG</div>
              <div className="text-[10px] text-zinc-500">Crisp 2× dark-mode image</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onExportICS();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.06]"
          >
            <Calendar className="h-3.5 w-3.5 text-sky-400" />
            <div>
              <div className="font-medium">Export Calendar (.ics)</div>
              <div className="text-[10px] text-zinc-500">Google / Apple Calendar</div>
            </div>
          </button>

          <div className="my-1 h-px bg-white/[0.06]" />

          <button
            type="button"
            onClick={() => handleCopy('text', onCopyText)}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.06]"
          >
            <span className="flex items-center gap-2.5">
              <Copy className="h-3.5 w-3.5 text-zinc-400" />
              Copy slot summary
            </span>
            {copiedKey === 'text' && <Check className="h-3.5 w-3.5 text-emerald-400" />}
          </button>

          <button
            type="button"
            onClick={() => handleCopy('json', onCopyPlanJson)}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.06]"
          >
            <span className="flex items-center gap-2.5">
              <FileJson className="h-3.5 w-3.5 text-zinc-400" />
              Copy plan JSON
            </span>
            {copiedKey === 'json' && <Check className="h-3.5 w-3.5 text-emerald-400" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onImportFriendPlan();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-emerald-300 transition hover:bg-emerald-500/10"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Import friend plan
          </button>
        </div>
      )}
    </div>
  );
}
