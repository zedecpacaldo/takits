# RSVP Padding Cleanup Design

**Date**: 2026-09-30  
**Status**: Approved (Approach A — padding + clearance only)

## Problem

The RSVP page (`WeddingRsvp.tsx`) scrolls on tall viewports even when the form would fit comfortably. Root cause:

- **Leftover `pt-24`** from when the floating wedding nav was top-docked. This creates excessive empty space above the RSVP title.
- **Insufficient `pb-16`** that does not fully clear the now bottom-docked nav (`bottom-4`). The submit button area is crowded by the floating nav.

Visual symptoms:
- Phantom scrollbar on viewports tall enough to display the entire form
- Empty whitespace above the "RSVP" title
- Bottom nav slightly overlaps/crowds the submit button

## Solution: Approach A

Adjust top and bottom padding on the outer wrapper only. No viewport lock, no field compaction, no structural changes.

### Layout Changes

| Property | Before | After |
|----------|--------|-------|
| Top padding | `pt-24` | `pt-8` or `pt-10` (light inset so title is not flush with top edge) |
| Bottom padding | `pb-16` | `pb-24` (clear bottom nav, matching Home/WeddingHero clearance pattern) |

### Unchanged

- `min-h-screen` / natural document flow retained
- No `h-dvh`, no `overflow-hidden`, no forced one-screen lock
- Title font size (`text-4xl sm:text-5xl`)
- Header `mb-12`
- Form `space-y-6`
- Notes textarea `min-h-[120px]`

## Out of Scope

- Hard viewport lock (like Home's `h-dvh`) — not needed for RSVP
- Compacting form fields or shortening the notes textarea
- `WeddingDetails.tsx` padding (still has `pt-24 pb-16` — leave it)
- Thank You page padding
- Admin pages
- Functions / Firestore / types

## Acceptance Criteria

1. **Tall viewports** (e.g., desktop, tall phones): no phantom scrollbar; form fully visible above the floating nav
2. **Short phones / on-screen keyboard**: page may still scroll when content truly overflows — this is expected and correct
3. `cd app && npm run build` passes
4. No visual regression on other wedding pages

## Implementation Note

This is a tiny className change on the outer `<div>` in `WeddingRsvp.tsx`:

```tsx
// Before
<div className="min-h-screen pt-24 pb-16 px-4">

// After
<div className="min-h-screen pt-8 pb-24 px-4">
```
