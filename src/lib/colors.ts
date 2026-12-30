import type { CourseColorKey } from '../types';

export const COURSE_COLOR_STYLES: Record<
  CourseColorKey,
  {
    bg: string;
    bgLab: string;
    border: string;
    accent: string;
    text: string;
    dot: string;
    badge: string;
  }
> = {
  violet: {
    bg: 'bg-violet-500/[0.12] hover:bg-violet-500/[0.18]',
    bgLab: 'bg-violet-500/[0.08] hover:bg-violet-500/[0.14]',
    border: 'border-violet-400/[0.22]',
    accent: 'bg-violet-400',
    text: 'text-violet-100',
    dot: 'bg-violet-400',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/25',
  },
  sky: {
    bg: 'bg-sky-500/[0.12] hover:bg-sky-500/[0.18]',
    bgLab: 'bg-sky-500/[0.08] hover:bg-sky-500/[0.14]',
    border: 'border-sky-400/[0.22]',
    accent: 'bg-sky-400',
    text: 'text-sky-100',
    dot: 'bg-sky-400',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/25',
  },
  emerald: {
    bg: 'bg-emerald-500/[0.12] hover:bg-emerald-500/[0.18]',
    bgLab: 'bg-emerald-500/[0.08] hover:bg-emerald-500/[0.14]',
    border: 'border-emerald-400/[0.22]',
    accent: 'bg-emerald-400',
    text: 'text-emerald-100',
    dot: 'bg-emerald-400',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
  },
  amber: {
    bg: 'bg-amber-500/[0.12] hover:bg-amber-500/[0.18]',
    bgLab: 'bg-amber-500/[0.08] hover:bg-amber-500/[0.14]',
    border: 'border-amber-400/[0.22]',
    accent: 'bg-amber-400',
    text: 'text-amber-100',
    dot: 'bg-amber-400',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
  },
  rose: {
    bg: 'bg-rose-500/[0.12] hover:bg-rose-500/[0.18]',
    bgLab: 'bg-rose-500/[0.08] hover:bg-rose-500/[0.14]',
    border: 'border-rose-400/[0.22]',
    accent: 'bg-rose-400',
    text: 'text-rose-100',
    dot: 'bg-rose-400',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
  },
  cyan: {
    bg: 'bg-cyan-500/[0.12] hover:bg-cyan-500/[0.18]',
    bgLab: 'bg-cyan-500/[0.08] hover:bg-cyan-500/[0.14]',
    border: 'border-cyan-400/[0.22]',
    accent: 'bg-cyan-400',
    text: 'text-cyan-100',
    dot: 'bg-cyan-400',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
  },
  fuchsia: {
    bg: 'bg-fuchsia-500/[0.12] hover:bg-fuchsia-500/[0.18]',
    bgLab: 'bg-fuchsia-500/[0.08] hover:bg-fuchsia-500/[0.14]',
    border: 'border-fuchsia-400/[0.22]',
    accent: 'bg-fuchsia-400',
    text: 'text-fuchsia-100',
    dot: 'bg-fuchsia-400',
    badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/25',
  },
  orange: {
    bg: 'bg-orange-500/[0.12] hover:bg-orange-500/[0.18]',
    bgLab: 'bg-orange-500/[0.08] hover:bg-orange-500/[0.14]',
    border: 'border-orange-400/[0.22]',
    accent: 'bg-orange-400',
    text: 'text-orange-100',
    dot: 'bg-orange-400',
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/25',
  },
};

export const COLOR_CYCLE: CourseColorKey[] = [
  'violet',
  'sky',
  'emerald',
  'amber',
  'rose',
  'cyan',
  'fuchsia',
  'orange',
];
