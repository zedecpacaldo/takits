# Dress Code feature — wedding RSVP site

**Date:** 2026-09-29  
**Status:** Approved design (v1 scope)  
**Repo:** `zedecpacaldo/event-rsvp-platform`  

## Goal

Add dress-code information to wedding guest Details and couple admin for the wedding RSVP multi-tenant Firebase site.

## Scope — v1

- Text + color swatches only
- NO reference image upload / Firebase Storage (deferred to paid follow-up)
- NO tier-gating logic in code for these fields (they are free-tier; paid images later)

## Decisions (approved)

| Topic | Choice |
|-------|--------|
| Approach | Nested optional `dressCode` object on the wedding Firestore document (Approach A) |
| Preset labels | Formal, Semi-formal, Cocktail, Casual, Beach, Cultural |
| Swatch strategy | Curated preset palette + optional custom hex |
| Max colors | ~6 |
| Guest visibility | Missing or empty `dressCode` → hide the guest section entirely |

## Data model

Optional field on Wedding document:

```ts
dressCode?: {
  label: string;      // one of: Formal | Semi-formal | Cocktail | Casual | Beach | Cultural
  notes: string;      // free-text guidance
  caption: string;    // short caption under the color swatches
  colors: string[];   // hex strings, e.g. "#C4A484"
}
```

- Preset swatches (curated list) + optional custom hex
- Max ~6 colors
- Missing or empty `dressCode` → hide the guest section entirely

## Guest UI

### Dress Code block on Details page

- Location: after Venue, before Additional Information on `WeddingDetails`
- Display: label as heading, notes as body, color chips, caption under chips
- Styling: soft-romantic consistent with existing Aceternity guest pages

### Visibility logic

- `dressCode` field present with non-empty content → render the block
- `dressCode` missing or empty → hide the block entirely (no placeholder)

## Admin UI

### Couple admin (and super admin wedding edit)

Dress Code section with controls:

- **Label select** — dropdown with preset options (Formal, Semi-formal, Cocktail, Casual, Beach, Cultural)
- **Notes textarea** — free-text guidance for guests
- **Caption input** — short caption displayed under color swatches
- **Swatch multi-select** — preset palette picker + "add custom hex" option
- **Save** — updates wedding document along with other wedding fields

### Styling

Modern-clean admin styling, consistent with existing admin forms.

## Out of scope (explicit)

| Item | Rationale |
|------|-----------|
| Reference images / Firebase Storage | Deferred to paid follow-up |
| RSVP / Auth / Functions email changes | Unrelated to dress code |
| Marketing home page | Guest/admin feature only |
| Paid-tier enforcement for `dressCode` fields | v1 is free-tier |

## Future hook (document only, do not implement)

Paid follow-up may add `referenceImages[]` (URLs or Storage paths) without reshaping the v1 fields:

```ts
dressCode?: {
  label: string;
  notes: string;
  caption: string;
  colors: string[];
  referenceImages?: string[];  // future paid feature
}
```

## Implementation notes

### Guest surface

- Add `DressCode` component to `WeddingDetails` page
- Conditionally render based on presence of `dressCode` field
- Color chips: small circles with hex background, border for light colors
- Typography: heading for label, paragraph for notes, muted caption below swatches

### Admin surface

- Add Dress Code section to wedding create/edit forms
- Curated preset swatch palette (e.g., champagne, blush, navy, sage, burgundy, ivory, gold, etc.)
- Custom hex input with color preview
- Form validation: label required if any dress code fields set, max 6 colors

### Backend

- No schema migration needed (optional field addition)
- Firestore security rules: same as existing wedding document fields
- No Cloud Functions changes

## Success criteria

- Couples can set label/notes/caption/colors in admin
- Guests see Dress Code on Details when set; nothing when unset
- Existing weddings without `dressCode` keep working unchanged
- No regressions to RSVP, Auth, or existing admin flows

## Risks

| Risk | Mitigation |
|------|------------|
| Color contrast issues with light hex swatches | Add subtle border to all chips |
| Form complexity for couples | Sensible defaults, clear labels, optional fields |
| Future image addition breaking schema | Documented extension path preserves v1 fields |
