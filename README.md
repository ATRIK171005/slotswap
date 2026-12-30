# SlotSwap

A fast, dark-mode **VIT FFCS timetable constraint solver** and **live seat-drop watcher** built with React, TypeScript, Vite, and Tailwind CSS.

## Features

- **Conflict-Free FFCS Solver (`src/lib/solver.ts`)**
  - Explicit slot-to-time mapping (`src/data/ffcsSlots.json`) covering **101 slots**: `A1–G1`, `A2–G2`, `TA1–TG1`, `TAA1`, `TCC1`, `TA2–TG2`, `TAA2`, `TBB2`, `TCC2`, `TDD2`, `V1–V7`, `L1–L30`, and `L31–L60` (`08:00`–`19:50`).
  - `expandSlotExpr()` parses compound slot expressions (e.g., `A1+TA1`, `L23+L24`) and keeps paired lab sessions atomic during MRV backtracking.
  - True interval overlap detection with lunch-break-aware (13:00–14:00) gap calculation and configurable theory-to-lab buffer penalty.
  - Campus profile presets (**Vellore**, **Chennai**, **VIT-AP**, **Bhopal**) plus custom JSON override/upload.
  - Ranks the top 20 conflict-free timetables out of 100, and diagnoses 0-match constraints with one-click relaxation suggestions.

- **Hard & Soft Filters**
  - Hard: No 8:00 AM classes, No evening labs (`L31–L60`), Open seats only, Latest end time, Daily hours limit, Free afternoons, Full day off, Exclude buildings/blocks, Exclude professors.
  - Soft: Morning/Evening batch preference, Minimize gaps, Cluster on fewer days, Prefer earlier finish, Theory→Lab buffer, Preferred professors & campus blocks.
  - **Lock / Pin** already-registered sections so the solver arranges everything else around them.

- **Interactive Workspace**
  - Clean Mon–Fri weekly grid with hover metadata inspector and color-coded Theory vs. Lab blocks.
  - Inline click-to-swap alternate picker in the course summary table.
  - Side-by-side **Compare** view highlighting exact slot swaps and score delta.
  - Collapsible **Insights** strip (credit load vs. 27-credit cap, daily load bars, morning/evening split, daily window).
  - **Command Palette** (`⌘K` / `Ctrl+K`) and keyboard stepping (`←` / `→`).
  - Built-in **Guide** page explaining workflow, legend, simulation modes, shortcuts, and FAQ.

- **Export & Share**
  - Download crisp 2× dark-mode **PNG**, export weekly recurring **`.ics` calendar**, copy shareable text summary, or share/import friend plan JSON.

- **Live Seat-Drop Watcher & Simulations**
  - 5 built-in simulation modes: **Normal**, **Rush**, **Wave**, **Snatch**, and **Calm**, plus instant **Drop 1 seat** and **Reset seats** triggers.
  - Toast notifications, subtle Web Audio chime, native `Notification` API opt-in, Alert Activity timeline, and **One-Click Swap Preview**.
  - **Manual Seat Snapshot Paste** (JSON/CSV) modal as a zero-extension fallback.

- **Passive Companion Extension (`/extension`)**
  - Manifest V3 Chrome/Edge extension (`content.ts`, `background.ts`, `popup.tsx`, `bridge-relay.js`) plus single-file `bookmarklet.js` fallback.
  - Strict origin allowlist, passive user-initiated reads, 15–30s jittered polling, delta-only updates. See [`extension/README.md`](./extension/README.md).

## Getting Started

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## License

MIT
