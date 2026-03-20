# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start dev server with HMR
npm run build     # Production build
npm run preview   # Preview production build
npm run lint      # Run ESLint
```

No test suite is configured.

## Architecture

This is a single-page React app (Vite + React 19) with no routing, no backend, and no state management library. All state lives in a single `App` component in `src/App.jsx`.

**Data model** (persisted to `localStorage` under key `cost-value-matrix-v1`):
```
{ projects: Project[], activeProjectId: string | null }

Project = { id: string, name: string, items: Item[] }
Item    = { id: string, name: string, color: string, x: number | null, y: number | null }
```

`x` and `y` are percentage coordinates (0–100) on the matrix canvas. `null` means the item hasn't been placed yet.

**Key interactions:**
- Items are created in the sidebar and dragged onto the 2D matrix (Cost vs Value axes).
- Drag is implemented with raw `mousemove`/`mouseup` listeners on `window`, coordinated via a `dragging` state (item id) and a `matrixRef` for hit-testing.
- A ghost circle follows the cursor during drag; on `mouseup` inside the matrix bounds the item's `x`/`y` are updated.
- Colors cycle through a fixed 12-color `COLORS` array by `items.length % COLORS.length`.
- The matrix has four labeled quadrants: Quick Wins (high value, low cost), Big Bets (high value, high cost), Fill-ins (low value, low cost), Time Wasters (low value, high cost).
