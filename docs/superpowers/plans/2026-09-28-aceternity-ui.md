# Aceternity UI Adoption Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the wedding RSVP Next.js app with curated free Aceternity UI components so guest pages are soft-romantic and showcase-level, while admin stays modern clean — without changing Firebase backends or paid Aceternity blocks.

**Architecture:** Add Tailwind CSS + Framer Motion; copy free Aceternity components into `app/src/components/ui/`; wrap routes in `GuestShell` / `AdminShell` themed layouts; keep existing Firestore/Auth/RSVP logic and static `output: 'export'`.

**Tech Stack:** Next.js 14 (static export), React 18, Tailwind CSS 3, Framer Motion, Firebase client SDK, free Aceternity UI copy-paste components, Firebase Hosting project `your-firebase-project-id`.

## Global Constraints

- Free Aceternity components only (no All-Access paid blocks/templates).
- Keep `output: 'export'` and `images.unoptimized: true` in `app/next.config.js`.
- Do not change Firestore schema, Cloud Functions, Auth rules, or RSVP validation behavior.
- Photos remain static assets (no Firebase Storage).
- Guest vibe: soft romantic (cream/blush, serif for couple names, showcase motion).
- Admin vibe: modern clean (light neutrals, minimal motion).
- Prefer client islands (`"use client"`) for animated components; do not break RSVP tap targets on mobile.
- Spec: `docs/superpowers/specs/2026-09-28-aceternity-ui-design.md`.

---

## File map

| Path | Responsibility |
|------|----------------|
| `app/tailwind.config.ts` | Theme tokens (romantic + admin colors, fonts) |
| `app/postcss.config.js` | PostCSS + Tailwind |
| `app/src/app/globals.css` | Tailwind directives + residual base styles |
| `app/src/lib/utils.ts` | `cn()` helper (`clsx` + `tailwind-merge`) |
| `app/src/components/ui/*` | Copied free Aceternity components |
| `app/src/components/shells/GuestShell.tsx` | Romantic layout wrapper |
| `app/src/components/shells/AdminShell.tsx` | Clean admin layout wrapper |
| `app/src/app/layout.tsx` | Root fonts / providers |
| `app/src/app/page.tsx` | Marketing home restyle |
| `app/src/app/wedding/page.tsx` | Guest wedding pages restyle |
| `app/src/app/admin/layout.tsx` | AdminShell |
| `app/src/app/admin/page.tsx` | Admin UI restyle |
| `app/package.json` | New deps |

---

### Task 1: Tailwind + Motion foundation

**Files:**
- Create: `app/tailwind.config.ts`
- Create: `app/postcss.config.js`
- Create: `app/src/lib/utils.ts`
- Modify: `app/package.json`
- Modify: `app/src/app/globals.css`
- Modify: `app/src/app/layout.tsx`

**Interfaces:**
- Produces: `cn(...inputs: ClassValue[]): string` from `app/src/lib/utils.ts`
- Produces: Tailwind tokens `romantic.cream`, `romantic.blush`, `romantic.ink`, `admin.bg`, `admin.fg`, `admin.border`; font families `font-display` (serif) and `font-sans`

- [ ] **Step 1: Install dependencies in `app/`**

```bash
cd app
npm install framer-motion clsx tailwind-merge
npm install -D tailwindcss postcss autoprefixer @types/node
npx tailwindcss init -p
```

Expected: `framer-motion`, `clsx`, `tailwind-merge` in `dependencies`; `tailwindcss`, `postcss`, `autoprefixer` in `devDependencies`; `tailwind.config.js` and `postcss.config.js` created (rename config to `.ts` in next step if preferred).

- [ ] **Step 2: Replace Tailwind config with themed tokens**

Write `app/tailwind.config.ts` (delete `tailwind.config.js` if created):

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        romantic: {
          cream: "#FBF7F2",
          blush: "#E8C4C4",
          ink: "#3D2C2E",
          gold: "#C4A574",
        },
        admin: {
          bg: "#F8FAFC",
          fg: "#0F172A",
          muted: "#64748B",
          border: "#E2E8F0",
          accent: "#0F766E",
        },
      },
      fontFamily: {
        display: ['"Playfair Display"', "Georgia", "serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"],
      },
      animation: {
        aurora: "aurora 60s linear infinite",
      },
      keyframes: {
        aurora: {
          from: { backgroundPosition: "50% 50%, 50% 50%" },
          to: { backgroundPosition: "350% 50%, 350% 50%" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
```

Ensure `app/postcss.config.js` is:

```js
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

- [ ] **Step 3: Add `cn` helper**

Create `app/src/lib/utils.ts`:

```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

- [ ] **Step 4: Switch globals to Tailwind + keep minimal base**

Replace `app/src/app/globals.css` with:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  html {
    scroll-behavior: smooth;
  }
  body {
    @apply bg-romantic-cream text-romantic-ink font-sans antialiased;
  }
}
```

(Legacy `.card` / `.btn` classes will be removed as pages migrate in later tasks; temporary dual-class usage is OK during Task 1 only if build fails — prefer migrating shells first in Task 3.)

- [ ] **Step 5: Load fonts in root layout**

Update `app/src/app/layout.tsx` to import Google fonts via `next/font/google` for Inter + Playfair Display, apply `font-sans` on `body`, keep `AuthProvider` if present:

```tsx
import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "Wedding RSVP",
  description: "Celebrate love with us",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body className="font-sans">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
```

Wire CSS variables into Tailwind if needed by setting `fontFamily.sans` / `display` to `var(--font-sans)` / `var(--font-display)` — adjust config to match whatever `next/font` exposes.

- [ ] **Step 6: Verify static build**

```bash
cd app && npm run build
```

Expected: Build succeeds; `out/` generated. Fix content paths or TS config if Tailwind/`@/` imports fail.

- [ ] **Step 7: Commit**

```bash
git add app/package.json app/package-lock.json app/tailwind.config.ts app/postcss.config.js app/src/lib/utils.ts app/src/app/globals.css app/src/app/layout.tsx
git commit -m "chore: add Tailwind, Motion deps, and theme tokens"
```

---

### Task 2: Curate free Aceternity UI primitives

**Files:**
- Create: `app/src/components/ui/spotlight.tsx`
- Create: `app/src/components/ui/sparkles.tsx`
- Create: `app/src/components/ui/text-generate-effect.tsx`
- Create: `app/src/components/ui/wobble-card.tsx`
- Create: `app/src/components/ui/glare-card.tsx`
- Create: `app/src/components/ui/background-beams.tsx`
- Create: `app/src/components/ui/moving-border.tsx`
- Create: `app/src/components/ui/hover-border-gradient.tsx`
- Create: `app/src/components/ui/floating-navbar.tsx`
- Create: `app/src/components/ui/tracing-beam.tsx`
- Create: `app/src/components/ui/timeline.tsx` (or skip if Tracing Beam alone covers details)
- Create: `app/src/components/ui/3d-card.tsx`
- Create: `app/src/components/ui/stateful-button.tsx`
- Create: `app/src/components/ui/animated-modal.tsx`
- Create: `app/src/components/ui/focus-cards.tsx`
- Create: `app/src/components/ui/aurora-background.tsx`
- Create: `app/src/components/ui/hero-highlight.tsx`

**Interfaces:**
- Consumes: `cn` from `@/lib/utils`
- Produces: named exports matching Aceternity docs for each file (e.g. `Spotlight`, `SparklesCore`, `TextGenerateEffect`, `WobbleCard`, `GlareCard`, `BackgroundBeams`, `Button` from moving-border, `HoverBorderGradient`, `FloatingNav`, `TracingBeam`, `CardContainer`/`CardBody`/`CardItem`, `StatefulButton`, modal primitives, `FocusCards`, `AuroraBackground`, `HeroHighlight`/`Highlight`)
- Each file starts with `"use client"` when it uses Motion or browser APIs

- [ ] **Step 1: Copy components from https://ui.aceternity.com/components**

For each component above, open the free component page, copy the React/TSX source, adapt imports to `@/lib/utils` and local paths, and install any extra deps the component README lists (e.g. `@tsparticles/react` / `@tsparticles/engine` / `@tsparticles/slim` for Sparkles — only if that component is used). Prefer components that do not require paid blocks.

If a listed effect is no longer free or requires unavailable deps, substitute another free component from the approved map (Spotlight, Beams, Text Generate, Wobble/Glare, Moving Border, Hover Border Gradient, Floating Navbar, Tracing Beam, 3D Card, Stateful Button, Animated Modal, Focus Cards, Aurora, Hero Highlight) and note the substitution in the PR description.

- [ ] **Step 2: Build check**

```bash
cd app && npm run build
```

Expected: PASS. Fix type errors in copied components (common: `any` props, missing `"use client"`, wrong `motion` import from `framer-motion`).

- [ ] **Step 3: Commit**

```bash
git add app/src/components/ui app/package.json app/package-lock.json
git commit -m "feat: add curated free Aceternity UI components"
```

---

### Task 3: GuestShell and AdminShell

**Files:**
- Create: `app/src/components/shells/GuestShell.tsx`
- Create: `app/src/components/shells/AdminShell.tsx`
- Modify: `app/src/app/admin/layout.tsx`
- Modify: `app/src/app/wedding/page.tsx` (wrap main content — or wrap from a small client parent)
- Modify: `app/src/app/page.tsx` (wrap with GuestShell)

**Interfaces:**
- Produces:

```tsx
export function GuestShell({ children }: { children: React.ReactNode }): JSX.Element
export function AdminShell({ children }: { children: React.ReactNode }): JSX.Element
```

- GuestShell: `min-h-screen bg-romantic-cream text-romantic-ink` + optional subtle background slot
- AdminShell: `min-h-screen bg-admin-bg text-admin-fg`

- [ ] **Step 1: Implement shells**

`GuestShell.tsx`:

```tsx
"use client";

export function GuestShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-romantic-cream text-romantic-ink">
      <div className="relative z-10">{children}</div>
    </div>
  );
}
```

`AdminShell.tsx`:

```tsx
"use client";

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-admin-bg text-admin-fg font-sans">
      <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>
    </div>
  );
}
```

- [ ] **Step 2: Wire admin layout**

In `app/src/app/admin/layout.tsx`, wrap `{children}` with `<AdminShell>`.

- [ ] **Step 3: Wire guest pages**

In `app/src/app/page.tsx` and the outermost return of `app/src/app/wedding/page.tsx`, wrap with `<GuestShell>`.

- [ ] **Step 4: Build + commit**

```bash
cd app && npm run build
git add app/src/components/shells app/src/app/admin/layout.tsx app/src/app/page.tsx app/src/app/wedding/page.tsx
git commit -m "feat: add GuestShell and AdminShell layouts"
```

---

### Task 4: Marketing home (`/`) showcase restyle

**Files:**
- Modify: `app/src/app/page.tsx`

**Interfaces:**
- Consumes: `GuestShell`, `AuroraBackground`, `TextGenerateEffect`, moving-border `Button` or `HoverBorderGradient`
- Keep existing slug lookup navigation behavior (form submit → `/wedding?slug=...`)

- [ ] **Step 1: Restyle home**

Replace card/CSS classes with Tailwind + Aceternity:

- Wrap page content in `AuroraBackground` (or place Aurora behind the form card).
- Title via `TextGenerateEffect` with words like `Wedding RSVP`.
- Slug input: accessible label, `rounded-xl border` styles matching romantic palette.
- Submit + admin link CTAs use `HoverBorderGradient` or Moving Border button.
- Preserve `useRouter` / form handler logic exactly.

- [ ] **Step 2: Build + manual check**

```bash
cd app && npm run build
```

Manually (or browser): `/` shows animated background; submitting a known slug still routes to wedding page.

- [ ] **Step 3: Commit**

```bash
git add app/src/app/page.tsx
git commit -m "feat: restyle marketing home with Aceternity"
```

---

### Task 5: Wedding guest pages (home / details / RSVP)

**Files:**
- Modify: `app/src/app/wedding/page.tsx`
- Optionally create: `app/src/components/wedding/CountdownCards.tsx`, `WeddingNav.tsx`, `StoryTeaser.tsx` if splitting the 500+ line page

**Interfaces:**
- Consumes: Spotlight, HeroHighlight, Sparkles, GlareCard/WobbleCard, FloatingNav, TracingBeam or Timeline, 3D Card, HoverBorderGradient, StatefulButton, BackgroundBeams, TextGenerateEffect
- Preserve: Firestore fetch by slug, countdown math, RSVP `submitRsvp` call, view state (`home` | `details` | `rsvp` | success)

- [ ] **Step 1: Add FloatingNav for Home / Details / RSVP**

Use `FloatingNav` with items that call existing `onNavigate` / setView handlers. Ensure z-index above backgrounds.

- [ ] **Step 2: Restyle wedding home hero + countdown**

- Hero: `Spotlight` + `HeroHighlight` + `font-display` couple names + Sparkles behind (reduce particle density on `max-sm` if FPS suffers).
- Countdown: four `GlareCard` or `WobbleCard` cells.
- Story teaser + `HoverBorderGradient` RSVP CTA.

- [ ] **Step 3: Restyle details**

Wrap chronology in `TracingBeam` (or Timeline). Venue in `CardContainer` 3D card.

- [ ] **Step 4: Restyle RSVP + success**

Keep form fields readable (no vanish-input gimmicks). Submit = `StatefulButton` wired to existing submit handler (loading → success states). Success view: `BackgroundBeams` + `TextGenerateEffect` confirmation.

- [ ] **Step 5: Build + verify RSVP path still works**

```bash
cd app && npm run build
```

Expected: PASS. Smoke-test locally or on preview deploy: open `/wedding?slug=alexandjamie`, navigate sections, submit test RSVP if Functions allow.

- [ ] **Step 6: Commit**

```bash
git add app/src/app/wedding/page.tsx app/src/components/wedding
git commit -m "feat: showcase Aceternity restyle for guest wedding pages"
```

---

### Task 6: Admin modern-clean restyle

**Files:**
- Modify: `app/src/app/admin/page.tsx`

**Interfaces:**
- Consumes: AdminShell (via layout), StatefulButton, Animated Modal, FocusCards (or simple Tailwind cards if FocusCards unfit for dynamic wedding list)
- Preserve: email/password login, `checkSuperAdmin`, `getAllWeddings`, `createWedding`, `deleteWedding`, owner wedding views

- [ ] **Step 1: Restyle login**

Light card (`bg-white border border-admin-border shadow-sm rounded-2xl`). StatefulButton for sign-in. No Aurora/Sparkles.

- [ ] **Step 2: Restyle wedding list + forms**

Map weddings to `FocusCards`-style cards or Tailwind grid cards with hover. Create/edit forms use admin tokens. Delete uses Animated Modal confirm calling existing delete callable.

- [ ] **Step 3: Build + commit**

```bash
cd app && npm run build
git add app/src/app/admin/page.tsx
git commit -m "feat: restyle admin with modern clean Aceternity accents"
```

---

### Task 7: Deploy Hosting and verify pilot

**Files:**
- None required unless `firebase.json` public dir needs confirmation (`app/out`)

**Interfaces:**
- Consumes: successful `app` static build output

- [ ] **Step 1: Build and deploy hosting**

```bash
cd app && npm run build
cd .. && firebase deploy --only hosting --project your-firebase-project-id
```

Expected: Deploy complete; Hosting URL https://your-firebase-project-id.web.app

- [ ] **Step 2: Smoke checklist**

- `/` animated home works
- `/wedding?slug=alexandjamie` hero/countdown/nav/details/RSVP
- `/admin` login + super-admin list (admin@example.com)
- Mobile width: RSVP inputs and buttons remain tappable

- [ ] **Step 3: Commit any deploy-only fixes; open/merge PR**

```bash
git status
# commit remaining fixes if any
git commit -m "fix: post-deploy Aceternity polish"
```

---

## Spec coverage self-review

| Spec item | Task |
|-----------|------|
| Tailwind + Motion | Task 1 |
| Free UI under `components/ui` | Task 2 |
| GuestShell / AdminShell | Task 3 |
| Marketing home map | Task 4 |
| Wedding home / details / RSVP map | Task 5 |
| Admin map | Task 6 |
| Static export + Hosting + Alex & Jamie verify | Task 7 |
| Out of scope (paid blocks, Storage, Resend) | Not scheduled |

## Placeholder scan

No TBD/TODO steps; verification commands use `npm run build` / `firebase deploy` (no Jest suite in repo — build + smoke tests are the gate).
