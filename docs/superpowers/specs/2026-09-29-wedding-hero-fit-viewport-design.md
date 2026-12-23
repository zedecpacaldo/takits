# Wedding Hero Viewport Fit + Story Removal

**Date**: 2026-09-29  
**Status**: Approved (Approach A)

## Problem

The current wedding home hero has:
- Excessive top whitespace from leftover `pt-20` padding (old top nav padding)
- Slight page scroll on desktop/mobile due to `min-h-screen` not accounting for dynamic viewport height
- Title text does not scale gracefully across phone and desktop viewports
- "Our Story" block displayed in the hero clutters the home view

## Solution: Approach A

### Home Hero (`WeddingHero.tsx`)

| Change | Before | After |
|--------|--------|-------|
| Container height | `min-h-screen` | `h-dvh` (dynamic viewport height) |
| Top padding | `pt-20` | Removed |
| Bottom padding | `pb-12` | `pb-24` (clear bottom nav) |
| Vertical distribution | `justify-center` | `justify-evenly` |
| Title font size | Fixed breakpoint classes | `clamp(2.25rem, 8vh, 5rem)` |
| Bounce scroll-chevron | Present | Removed |
| Our Story block | Rendered in hero | Removed entirely |

### Story Field Removal

The `story` field is removed from the frontend data layer. Existing Firestore documents may retain `story` fields, but they will no longer be read or written by the app.

**Frontend changes:**
- `types.ts`: Remove `story` from `Wedding` and `WeddingCreateData` interfaces
- `wedding-service.ts`: Stop mapping/writing `story` in `getWeddingBySlug` and `updateWeddingDetails`
- `auth.ts`: Stop mapping/sending `story` in `getWeddingsForUser`, `getAllWeddings`, `createWedding`
- `admin/page.tsx`: Remove story fields from WeddingCreator and WeddingEditor forms
- `WeddingDetails.tsx`: Remove Our Story section display
- `WeddingHero.tsx`: Remove Our Story block

**Cloud Functions:**
- No changes required. Functions will continue to accept `story` in requests (extra fields are ignored by Firestore) and existing `story` in documents remains untouched. This is a client-side removal only.

**No Firestore migration** is needed. Old documents keep their `story` fields unread.

## Out of Scope

- Dress code changes
- Navigation behavior changes
- Firebase Hosting deployment (handled post-merge by coordinator)

## Acceptance Criteria

- `cd app && npm run build` passes
- Home hero fills exactly one viewport height with no scroll
- Title is responsive to viewport height
- No bounce chevron at bottom
- Story field removed from all frontend types and forms
- PR opened with this spec included
