import { ArrowRightLeft, BellRing, X } from 'lucide-react';
import type { WatchAlert } from '../types';

interface ToastContainerProps {
  toasts: WatchAlert[];
  onDismiss: (id: string) => void;
  onPreviewSwap: (sectionId: string) => void;
}

export function ToastContainer({ toasts, onDismiss, onPreviewSwap }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="animate-slide-in pointer-events-auto rounded-lg border border-emerald-500/40 bg-zinc-950/95 p-3 shadow-2xl shadow-black/60 backdrop-blur-md"
        >
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400">
              <BellRing className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-emerald-300">
                  Seat Opened! {toast.courseCode}
                </p>
                <button
                  onClick={() => onDismiss(toast.id)}
                  className="text-zinc-500 hover:text-zinc-300"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-0.5 truncate text-xs text-zinc-200">
                <span className="font-mono text-zinc-300">{toast.slotLabel}</span> · {toast.professor}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                  {toast.previousSeats} → {toast.newSeats}/{toast.seatsTotal} OPEN
                </span>
                <button
                  onClick={() => {
                    onPreviewSwap(toast.sectionId);
                    onDismiss(toast.id);
                  }}
                  className="inline-flex items-center gap-1 rounded bg-emerald-500 px-2 py-1 text-[11px] font-semibold text-zinc-950 transition hover:bg-emerald-400"
                >
                  <ArrowRightLeft className="h-3 w-3" />
                  Swap Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
