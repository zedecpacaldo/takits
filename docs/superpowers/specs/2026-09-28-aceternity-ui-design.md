# Aceternity UI adoption — wedding RSVP site

**Date:** 2026-09-28  
**Status:** Draft for user review  
**Repo:** `zedecpacaldo/event-rsvp-platform`  
**Live:** https://your-firebase-project-id.web.app  

## Goal

Adopt [Aceternity UI](https://ui.aceternity.com/) free components across the whole product so guest wedding pages feel showcase-level soft-romantic, while admin stays modern clean and easy to operate. Keep Firebase Hosting static export, Firestore, Auth, and existing RSVP/admin logic intact.

## Decisions (approved)

| Topic | Choice |
|--------|--------|
| Scope | Whole product (guest + marketing home + admin) |
| Guest vibe | Soft romantic (cream/blush, serif accents, gentle-to-flashy motion) |
| Admin vibe | Modern clean (light neutrals, minimal motion) |
| Motion level (guest) | Showcase-level |
| Approach | Themed shells + curated **free** Aceternity components |
| Paid All-Access blocks/templates | Out of scope for this pass |

## Current constraints

- Next.js 14 app under `app/` with **plain CSS** (`globals.css`); no Tailwind, no Framer Motion yet.
- Static export for Firebase Hosting.
- Photos remain **static assets** in v1 (no Firebase Storage gallery redesign).
- Pilot wedding: Alex & Jamie (`slug=alexandjamie`).

## Architecture

### Dependencies

Add to `app/`:

- `tailwindcss`, `postcss`, `autoprefixer`
- `framer-motion` (Motion)
- `clsx` / `tailwind-merge` (typical Aceternity helpers)
- `class-variance-authority` only if a copied component needs it

Copy free Aceternity components into `app/src/components/ui/` (one file per component). Do not depend on paid CLI blocks.

### Theme shells

- `GuestShell` — romantic tokens (cream background, blush accents, serif for couple names), hosts background effects.
- `AdminShell` — clean light tokens, compact spacing, no romantic backgrounds or sparkles.
- Shared: Tailwind theme extension for colors/fonts; remove conflicting legacy CSS as pages migrate.

### Backend / product logic

No changes to Firestore schema, Cloud Functions, Auth, or RSVP validation. UI wrap and restyle only.

## Guest surface map

### Marketing home (`/`)

- Background: Aurora Background or Wavy Background.
- Headline: Text Generate Effect or Typewriter Effect.
- Primary actions: Moving Border and/or Magnetic Button.

### Wedding home (`/wedding?slug=…`)

- Hero: Spotlight + Hero Highlight; Sparkles or Shooting Stars behind couple names.
- Countdown: Glare Card or Wobble Card per unit (days / hours / minutes / seconds).
- Story teaser: Text Reveal Card or Sticky Scroll Reveal (short excerpt).
- Primary CTA: Hover Border Gradient "RSVP Now".
- Nav: Floating Navbar or Resizable Navbar (Home / Details / RSVP).

### Details

- Ceremony → reception → notes: Tracing Beam or Timeline.
- Venue block: Glowing Effect and/or 3D Card Effect.

### RSVP + success

- Form: readable layout first (no animation that fights typing).
- Submit: Stateful Button.
- Success: soft Background Beams + Text Generate confirmation copy.

## Admin surface map

- Login: light gradient-style card; Stateful Button.
- Wedding list (super admin): Focus Cards or Hover Effect cards.
- Create / edit: clean Tailwind forms.
- Delete: Animated Modal confirmation.
- Motion: loaders/buttons only — no beams, sparkles, or parallax.

## Rollout plan

1. Add Tailwind + Motion; migrate design tokens from `globals.css`.
2. Add shells + curated `components/ui/*`.
3. Restyle in order: marketing home → wedding home → details → RSVP → admin.
4. Verify `next build` static export and deploy to Firebase Hosting.
5. Validate on Alex & Jamie; mobile check that effects do not block RSVP controls.

## Out of scope

- Paid Aceternity blocks / full landing templates.
- Per-couple live theme editor.
- Photo Storage / dynamic gallery.
- SMS, payments, or Resend wiring (unchanged from prior plan).

## Success criteria

- Guest pages look distinctly premium/romantic with noticeable Aceternity motion.
- Admin remains fast and readable for list / create / edit / delete.
- Static export + Hosting deploy succeeds; RSVP and super-admin flows still work end-to-end.
- Bundle stays free-component-only (no All-Access dependency).

## Risks

- Showcase motion can hurt low-end mobile performance → prefer `use client` islands; reduce particle density on small screens if needed.
- Static export + client-only motion libraries are fine; avoid SSR-only APIs.
- Copy-paste components may need small path/`cn` utility wiring — keep helpers in `lib/utils.ts`.
