import {
  Bell,
  BellOff,
  ClipboardPaste,
  Eye,
  Menu,
  Radio,
  Search,
  Settings2,
  Zap,
} from 'lucide-react';
import type { CampusProfile, ExtensionBridgeState } from '../types';

interface HeaderProps {
  campus: CampusProfile;
  bridge: ExtensionBridgeState;
  notifPermission: NotificationPermission | 'unsupported';
  unreadAlerts: number;
  watchlistCount: number;
  simulating: boolean;
  viewMode: 'grid' | 'compare' | 'guide';
  onToggleViewMode: (mode: 'grid' | 'compare' | 'guide') => void;
  onRequestNotif: () => void;
  onOpenSnapshot: () => void;
  onOpenSettings: () => void;
  onOpenCommand: () => void;
  onToggleLeftDrawer: () => void;
  onToggleRightDrawer: () => void;
  onToggleSim: () => void;
}

export function Header({
  campus,
  bridge,
  notifPermission,
  unreadAlerts,
  watchlistCount,
  simulating,
  viewMode,
  onToggleViewMode,
  onRequestNotif,
  onOpenSnapshot,
  onOpenSettings,
  onOpenCommand,
  onToggleLeftDrawer,
  onToggleRightDrawer,
  onToggleSim,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-13 shrink-0 border-b border-white/[0.06] bg-[#09090b]/95 backdrop-blur-xl">
      <div className="flex h-full items-center justify-between gap-3 px-4 lg:px-5">
        {/* Left: Brand + quiet campus selector */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={onToggleLeftDrawer}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100 lg:hidden"
            aria-label="Toggle courses sidebar"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-500 text-white shadow-sm shadow-violet-500/30">
              <Zap className="h-3.5 w-3.5" strokeWidth={2.5} />
            </div>
            <span className="text-[14px] font-semibold tracking-tight text-zinc-100">
              SlotSwap
            </span>
          </div>

          <span className="hidden h-3.5 w-px bg-white/[0.1] md:block" />

          <button
            onClick={onOpenSettings}
            className="hidden items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.05] hover:text-zinc-200 md:inline-flex"
            title="Switch campus profile or upload custom FFCS slot JSON"
          >
            {campus.shortName}
            {campus.isCustom && (
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
            )}
          </button>
        </div>

        {/* Center: Clean segmented switcher */}
        <div className="hidden items-center rounded-lg bg-white/[0.04] p-0.5 sm:flex">
          <button
            onClick={() => onToggleViewMode('grid')}
            className={`rounded-md px-3.5 py-1 text-xs font-medium transition ${
              viewMode === 'grid'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Timetable
          </button>
          <button
            onClick={() => onToggleViewMode('compare')}
            className={`rounded-md px-3.5 py-1 text-xs font-medium transition ${
              viewMode === 'compare'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Compare
          </button>
          <button
            onClick={() => onToggleViewMode('guide')}
            className={`rounded-md px-3.5 py-1 text-xs font-medium transition ${
              viewMode === 'guide'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Guide
          </button>
        </div>

        {/* Right: Calm action bar */}
        <div className="flex items-center gap-1.5">
          {bridge.connected && (
            <button
              onClick={onOpenSnapshot}
              className="hidden items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 ring-1 ring-inset ring-emerald-500/25 transition hover:bg-emerald-500/15 xl:inline-flex"
              title="Live Extension Bridge connected — click to inspect or paste snapshot"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-subtle" />
              Bridge Live
            </button>
          )}

          <button
            onClick={onOpenCommand}
            className="hidden h-8 items-center gap-2 rounded-lg bg-white/[0.04] px-2.5 text-xs text-zinc-400 transition hover:bg-white/[0.08] hover:text-zinc-200 md:inline-flex"
            title="Open Command Palette (Ctrl+K)"
          >
            <Search className="h-3.5 w-3.5" />
            <kbd className="font-mono text-[10px] text-zinc-500">⌘K</kbd>
          </button>

          <button
            onClick={onToggleSim}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition ${
              simulating
                ? 'bg-emerald-500/12 text-emerald-300 ring-1 ring-inset ring-emerald-500/30'
                : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
            }`}
            title="Toggle simulated live add-drop seat feed"
          >
            <Radio className={`h-3.5 w-3.5 ${simulating ? 'animate-pulse-subtle' : ''}`} />
            <span className="hidden md:inline">{simulating ? 'Sim Live' : 'Simulate'}</span>
          </button>

          <button
            onClick={onOpenSnapshot}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            title="Paste seat snapshot JSON/CSV (zero-extension fallback)"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Snapshot</span>
          </button>

          <span className="mx-0.5 hidden h-4 w-px bg-white/[0.08] sm:block" />

          <button
            onClick={onRequestNotif}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${
              notifPermission === 'granted'
                ? 'text-violet-300 hover:bg-violet-500/10'
                : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
            }`}
            title={
              notifPermission === 'granted'
                ? 'Browser notifications enabled'
                : notifPermission === 'unsupported'
                  ? 'Notifications unsupported'
                  : 'Enable browser notifications for seat drops'
            }
          >
            {notifPermission === 'granted' ? (
              <Bell className="h-4 w-4" />
            ) : (
              <BellOff className="h-4 w-4" />
            )}
          </button>

          <button
            onClick={onOpenSettings}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            title="Campus profile & custom FFCS slot JSON"
            aria-label="Settings"
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <button
            onClick={onToggleRightDrawer}
            className="relative inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.06] xl:hidden"
            aria-label="Toggle watchlist panel"
          >
            <Eye className="h-4 w-4" />
            <span className="font-mono text-[11px]">{watchlistCount}</span>
            {unreadAlerts > 0 && (
              <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
