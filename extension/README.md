# SlotSwap Companion Extension (Manifest V3) & Bookmarklet

A **passive, user-initiated** Chrome/Edge Manifest V3 companion bridge that reads visible course registration tables on an origin you explicitly allowlist, detects `0 → 1+` seat-count drops, fires native browser notifications, and forwards delta updates to your open **SlotSwap** tab.

> **Safety & Policy Guarantees**
> - **No** tight auto-refresh loops (minimum 15s polling interval with 0–35% random jitter; off by default).
> - **No** authentication, cookie, token, or CAPTCHA bypassing.
> - **No** broad `<all_urls>` host permissions — `optional_host_permissions` requires explicit per-origin user confirmation stored in `chrome.storage.local`.
> - Emits **deltas only** when a seat count actually changes.

## Files
- `manifest.json` — Manifest V3 definition (storage, notifications, activeTab, scripting, tabs).
- `content.ts` — Passive DOM parser with configurable CSS selector mapping and allowlist enforcement.
- `background.ts` — Service worker that diffs snapshots in `chrome.storage.local`, triggers `chrome.notifications` on `0 → 1+` openings, and forwards updates to SlotSwap via `BroadcastChannel`, `window.postMessage`, and `localStorage`.
- `popup.html` / `popup.tsx` — Minimal popup showing origin allowlist status, jittered interval slider (15–30s), manual **Sync Now** button, last sync timestamp, and last seat-drop JSON preview.
- `bookmarklet.js` — Single-file zero-install fallback that extracts visible rows and copies a JSON snapshot to your clipboard (paste into SlotSwap's **Snapshot** modal).

## Installing Unpacked in Chrome / Edge
1. Compile TypeScript files (`content.ts`, `background.ts`, `popup.tsx`) into `content.js`, `background.js`, and `popup.js` (e.g., via `esbuild` or Vite library mode):
   ```bash
   npx esbuild extension/background.ts --bundle --format=esm --outfile=extension/background.js
   npx esbuild extension/content.ts --bundle --format=iife --outfile=extension/content.js
   npx esbuild extension/popup.tsx --bundle --format=esm --outfile=extension/popup.js --jsx=automatic
   ```
2. Open `chrome://extensions` (or `edge://extensions`).
3. Toggle **Developer mode** ON (top right).
4. Click **Load unpacked** and select the `slotswap/extension` folder.
5. Open your registration portal tab, click the **SlotSwap Bridge** icon, confirm **Allow Passive Read on This Origin**, then click **Sync Now** (or enable jittered polling at 15–30s).

## Selector Calibration
Portals vary across campuses (Vellore, Chennai, AP, Bhopal). Edit `DEFAULT_SELECTOR_CONFIG` in `content.ts` (or write `slotswap_selector_config` in `chrome.storage.local`) to match your visible table or card layout:

```json
{
  "rowSelector": "table.registration-grid tbody tr",
  "courseCode": "td:nth-child(1)",
  "slot": "td:nth-child(3)",
  "professor": "td:nth-child(4)",
  "seats": "td:nth-child(5)",
  "defaultSeatsTotal": 60
}
```

Numeric strings like `"0"`, `"2"`, `"4"` are also accepted for zero-indexed column lookups.

## Permissions Rationale
| Permission | Why it's used |
|---|---|
| `storage` | Store allowed origins, selector config, polling interval, and last seat snapshot locally. |
| `notifications` | Alert you when a watched slot transitions `0 → 1+` seats. |
| `activeTab` / `scripting` | Inject the passive reader only after you click **Allow** or **Sync Now** on that tab. |
| `tabs` | Locate an open SlotSwap tab (`localhost` / `127.0.0.1`) to relay live seat deltas. |

## Zero-Extension Fallback
If you prefer not to load an extension, copy the single-line `javascript:(...)` URL from `extension/bookmarklet.js` into a bookmark. Clicking it once extracts visible rows, broadcasts to any open SlotSwap tab, and copies the JSON snapshot to your clipboard for SlotSwap's **Snapshot** paste modal.
