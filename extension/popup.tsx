import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

interface DropPreview {
  courseCode: string;
  sectionId: string;
  theorySlot: string;
  labSlot: string;
  professor: string;
  seatsOpen: number;
  seatsTotal: number;
  observedAt: string;
}

const KEYS = {
  allowedOrigins: 'slotswap_allowed_origins',
  pollIntervalSec: 'slotswap_poll_interval_sec',
  pollingEnabled: 'slotswap_polling_enabled',
  lastSyncAt: 'slotswap_last_sync_at',
  lastDropPreview: 'slotswap_last_drop_preview',
};

function Popup() {
  const [activeOrigin, setActiveOrigin] = useState<string>('');
  const [activeTabId, setActiveTabId] = useState<number | null>(null);
  const [allowedOrigins, setAllowedOrigins] = useState<string[]>([]);
  const [intervalSec, setIntervalSec] = useState<number>(20);
  const [pollingEnabled, setPollingEnabled] = useState<boolean>(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [lastDropPreview, setLastDropPreview] = useState<DropPreview[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>('Idle — awaiting user sync');
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    void (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.url) {
        try {
          setActiveOrigin(new URL(tab.url).origin);
          setActiveTabId(tab.id ?? null);
        } catch {
          setActiveOrigin('');
        }
      }
      const data = await chrome.storage.local.get(Object.values(KEYS));
      setAllowedOrigins(Array.isArray(data[KEYS.allowedOrigins]) ? data[KEYS.allowedOrigins] : []);
      setIntervalSec(Number(data[KEYS.pollIntervalSec] ?? 20));
      setPollingEnabled(Boolean(data[KEYS.pollingEnabled]));
      setLastSyncAt((data[KEYS.lastSyncAt] as string) ?? null);
      setLastDropPreview(Array.isArray(data[KEYS.lastDropPreview]) ? data[KEYS.lastDropPreview] : []);
    })();
  }, []);

  const isAllowed = Boolean(activeOrigin) && allowedOrigins.includes(activeOrigin);

  const toggleOriginAllowlist = async () => {
    if (!activeOrigin) return;
    if (!isAllowed) {
      const granted = await chrome.permissions.request({ origins: [`${activeOrigin}/*`] });
      if (!granted) {
        setStatusMsg('Permission denied by user.');
        return;
      }
    }
    const next = isAllowed
      ? allowedOrigins.filter((o) => o !== activeOrigin)
      : [...allowedOrigins, activeOrigin];
    setAllowedOrigins(next);
    await chrome.storage.local.set({ [KEYS.allowedOrigins]: next });
    setStatusMsg(isAllowed ? 'Origin removed from allowlist.' : 'Origin enabled (passive reads only).');
  };

  const handleIntervalChange = async (next: number) => {
    setIntervalSec(next);
    await chrome.storage.local.set({ [KEYS.pollIntervalSec]: next });
    if (activeTabId && pollingEnabled) {
      await chrome.tabs.sendMessage(activeTabId, {
        type: 'SLOTSWAP_SET_POLLING',
        enabled: true,
        intervalSec: next,
      });
    }
  };

  const handleTogglePolling = async () => {
    if (!activeTabId || !isAllowed) return;
    const next = !pollingEnabled;
    setPollingEnabled(next);
    await chrome.storage.local.set({ [KEYS.pollingEnabled]: next });
    await chrome.scripting.executeScript({ target: { tabId: activeTabId }, files: ['content.js'] }).catch(() => {});
    await chrome.tabs.sendMessage(activeTabId, {
      type: 'SLOTSWAP_SET_POLLING',
      enabled: next,
      intervalSec,
    });
    setStatusMsg(next ? `Polling every ${intervalSec}s (+jitter)` : 'Passive polling paused.');
  };

  const handleSyncNow = async () => {
    if (!activeTabId || !isAllowed) {
      setStatusMsg('Confirm this tab origin first.');
      return;
    }
    setSyncing(true);
    try {
      await chrome.scripting.executeScript({ target: { tabId: activeTabId }, files: ['content.js'] }).catch(() => {});
      const resp = (await chrome.tabs.sendMessage(activeTabId, {
        type: 'SLOTSWAP_SYNC_NOW',
        forceFull: true,
      })) as { scanned?: number; emitted?: number; reason?: string };

      if (resp?.reason) {
        setStatusMsg(resp.reason);
      } else {
        setStatusMsg(`Scanned ${resp?.scanned ?? 0} rows · sent ${resp?.emitted ?? 0} updates.`);
        const refreshed = await chrome.storage.local.get([KEYS.lastSyncAt, KEYS.lastDropPreview]);
        setLastSyncAt((refreshed[KEYS.lastSyncAt] as string) ?? new Date().toISOString());
        setLastDropPreview(
          Array.isArray(refreshed[KEYS.lastDropPreview]) ? refreshed[KEYS.lastDropPreview] : [],
        );
      }
    } catch {
      setStatusMsg('Unable to read tab. Reload the registration tab and retry.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>
          Slot<span style={{ color: '#a78bfa' }}>Swap</span>{' '}
          <span style={{ fontSize: 10, color: '#71717a', fontFamily: 'monospace' }}>BRIDGE</span>
        </div>
        <span
          style={{
            padding: '2px 8px',
            borderRadius: 999,
            fontSize: 10,
            fontWeight: 600,
            border: `1px solid ${isAllowed ? '#10b98166' : '#3f3f46'}`,
            background: isAllowed ? '#10b9811a' : '#18181b',
            color: isAllowed ? '#6ee7b7' : '#a1a1aa',
          }}
        >
          {isAllowed ? 'Origin Allowed' : 'Disabled'}
        </span>
      </div>

      {/* Origin allowlist control */}
      <div
        style={{
          padding: 10,
          borderRadius: 8,
          border: '1px solid #27272a',
          background: '#111115',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div style={{ fontSize: 10, color: '#71717a', textTransform: 'uppercase', letterSpacing: 0.6 }}>
          Active Tab Origin
        </div>
        <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#e4e4e7', wordBreak: 'break-all' }}>
          {activeOrigin || 'No HTTP/HTTPS tab selected'}
        </div>
        <button
          onClick={toggleOriginAllowlist}
          disabled={!activeOrigin}
          style={{
            marginTop: 2,
            padding: '6px 10px',
            borderRadius: 6,
            border: '1px solid #3f3f46',
            background: isAllowed ? '#27272a' : '#6d28d9',
            color: '#fff',
            fontWeight: 600,
            fontSize: 11,
            cursor: activeOrigin ? 'pointer' : 'not-allowed',
          }}
        >
          {isAllowed ? 'Revoke Origin Access' : 'Allow Passive Read on This Origin'}
        </button>
      </div>

      {/* Jittered interval slider */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
          <span style={{ color: '#a1a1aa' }}>Poll interval (+0–35% jitter)</span>
          <span style={{ fontFamily: 'monospace', color: '#f4f4f5' }}>{intervalSec}s</span>
        </div>
        <input
          type="range"
          min={15}
          max={30}
          step={1}
          value={intervalSec}
          onChange={(e) => void handleIntervalChange(Number(e.target.value))}
          style={{ accentColor: '#8b5cf6' }}
        />
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={() => void handleSyncNow()}
            disabled={!isAllowed || syncing}
            style={{
              flex: 1,
              padding: '7px 10px',
              borderRadius: 6,
              border: 'none',
              background: isAllowed ? '#059669' : '#27272a',
              color: '#fff',
              fontWeight: 600,
              fontSize: 11,
              cursor: isAllowed ? 'pointer' : 'not-allowed',
            }}
          >
            {syncing ? 'Scanning...' : 'Sync Now'}
          </button>
          <button
            onClick={() => void handleTogglePolling()}
            disabled={!isAllowed}
            style={{
              flex: 1,
              padding: '7px 10px',
              borderRadius: 6,
              border: `1px solid ${pollingEnabled ? '#10b98166' : '#3f3f46'}`,
              background: pollingEnabled ? '#10b9811a' : '#18181b',
              color: pollingEnabled ? '#6ee7b7' : '#d4d4d8',
              fontWeight: 600,
              fontSize: 11,
              cursor: isAllowed ? 'pointer' : 'not-allowed',
            }}
          >
            {pollingEnabled ? 'Pause Poll' : 'Start Poll'}
          </button>
        </div>
      </div>

      {/* Status + Timestamp */}
      <div style={{ fontSize: 10.5, color: '#a1a1aa' }}>
        <div>{statusMsg}</div>
        <div style={{ marginTop: 2, fontFamily: 'monospace', color: '#71717a' }}>
          Last sync: {lastSyncAt ? new Date(lastSyncAt).toLocaleTimeString() : 'never'}
        </div>
      </div>

      {/* Last seat-drop JSON preview */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontSize: 10, color: '#71717a', textTransform: 'uppercase', letterSpacing: 0.6 }}>
          Last Seat-Drop JSON Preview
        </div>
        <pre
          style={{
            margin: 0,
            maxHeight: 130,
            overflow: 'auto',
            padding: 8,
            borderRadius: 6,
            border: '1px solid #27272a',
            background: '#111115',
            fontFamily: 'monospace',
            fontSize: 9.5,
            color: '#d4d4d8',
          }}
        >
          {lastDropPreview.length > 0
            ? JSON.stringify(lastDropPreview, null, 2)
            : '// No seat deltas captured yet.'}
        </pre>
      </div>
    </div>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<Popup />);
}
