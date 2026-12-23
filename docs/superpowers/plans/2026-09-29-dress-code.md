# Dress Code Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add dress-code information (label, notes, caption, color swatches) to the wedding guest Details page and couple admin forms.

**Architecture:** Extend the Wedding type with an optional nested `dressCode` object, update wedding-service to read/write the field, add a guest-facing DressCode block to WeddingDetails (hidden when empty), and add admin form controls for label/notes/caption/colors.

**Tech Stack:** Next.js 14 (static export), React 18, Tailwind CSS, Framer Motion (soft-romantic guest styling), Firebase Firestore (client SDK), TypeScript.

## Global Constraints

- Static export: `output: 'export'` in `app/next.config.js` — no server actions or API routes.
- No Firebase Storage / reference images — v1 is text + color swatches only.
- No Auth/RSVP/Functions email changes — dress code is view-layer + document field only.
- Free-tier fields only — no paid gating or tier checks in code.
- Existing weddings without `dressCode` keep working unchanged — hide block when missing/empty.
- Max ~6 colors allowed per wedding.
- Preset labels: `Formal`, `Semi-formal`, `Cocktail`, `Casual`, `Beach`, `Cultural`.
- Spec: `docs/superpowers/specs/2026-09-29-dress-code-design.md`.

---

## File Map

| Path | Responsibility |
|------|----------------|
| `app/src/lib/types.ts` | `DressCode` interface, updated `Wedding` + `WeddingCreateData` |
| `app/src/lib/dress-code.ts` | Constants (labels, preset swatches), helper functions (`isDressCodeEmpty`) |
| `app/src/lib/wedding-service.ts` | Map `dressCode` from Firestore, include in updates |
| `app/src/lib/auth.ts` | Map `dressCode` in `getWeddingsForUser`, `getAllWeddings` |
| `app/src/components/wedding/DressCode.tsx` | Guest-facing dress code block |
| `app/src/components/wedding/WeddingDetails.tsx` | Conditionally render `DressCode` |
| `app/src/components/admin/DressCodeForm.tsx` | Admin form section for dress code |
| `app/src/app/admin/page.tsx` | Wire `DressCodeForm` into `WeddingEditor` + `WeddingCreator` |
| `scripts/seed-pilot.ts` | Optional: add sample `dressCode` to Alex & Jamie |

---

### Task 1: Types and Constants

**Files:**
- Modify: `app/src/lib/types.ts`
- Create: `app/src/lib/dress-code.ts`

**Interfaces:**
- Produces: `DressCode` interface
- Produces: Updated `Wedding` with optional `dressCode?: DressCode`
- Produces: Updated `WeddingCreateData` with optional `dressCode?: DressCode`
- Produces: `DRESS_CODE_LABELS` constant array
- Produces: `PRESET_SWATCHES` constant array with hex + name
- Produces: `isDressCodeEmpty(dressCode?: DressCode): boolean` helper

- [ ] **Step 1: Define DressCode interface in types.ts**

Add after the existing `Wedding` interface imports section:

```ts
export interface DressCode {
  label: string;
  notes: string;
  caption: string;
  colors: string[];
}
```

- [ ] **Step 2: Update Wedding interface**

Add optional `dressCode` field to the `Wedding` interface:

```ts
export interface Wedding {
  id: string;
  slug: string;
  coupleNames: string;
  partnerOneName: string;
  partnerTwoName: string;
  date: number | null;
  venue: string;
  venueAddress: string;
  details: string;
  story: string;
  ownerUids?: string[];
  ownerEmails?: string[];
  guestCap?: number | null;
  createdAt?: number | null;
  updatedAt?: number | null;
  dressCode?: DressCode;
}
```

- [ ] **Step 3: Update WeddingCreateData interface**

Add optional `dressCode` field:

```ts
export interface WeddingCreateData {
  slug: string;
  coupleNames: string;
  partnerOneName: string;
  partnerTwoName: string;
  date: Date | null;
  venue: string;
  venueAddress: string;
  details: string;
  story: string;
  ownerUids: string[];
  ownerEmails: string[];
  guestCap: number | null;
  dressCode?: DressCode;
}
```

- [ ] **Step 4: Create dress-code.ts with constants and helpers**

Create `app/src/lib/dress-code.ts`:

```ts
import type { DressCode } from "./types";

export const DRESS_CODE_LABELS = [
  "Formal",
  "Semi-formal",
  "Cocktail",
  "Casual",
  "Beach",
  "Cultural",
] as const;

export type DressCodeLabel = (typeof DRESS_CODE_LABELS)[number];

export const PRESET_SWATCHES = [
  { hex: "#F5F5DC", name: "Ivory" },
  { hex: "#FAF0E6", name: "Linen" },
  { hex: "#C4A484", name: "Champagne" },
  { hex: "#E8C4C4", name: "Blush" },
  { hex: "#D4A5A5", name: "Dusty Rose" },
  { hex: "#B76E79", name: "Rose Gold" },
  { hex: "#722F37", name: "Burgundy" },
  { hex: "#800020", name: "Wine" },
  { hex: "#000080", name: "Navy" },
  { hex: "#1E3A5F", name: "Midnight Blue" },
  { hex: "#87CEEB", name: "Sky Blue" },
  { hex: "#9DC183", name: "Sage" },
  { hex: "#228B22", name: "Forest Green" },
  { hex: "#808000", name: "Olive" },
  { hex: "#C4A574", name: "Gold" },
  { hex: "#D4AF37", name: "Metallic Gold" },
  { hex: "#C0C0C0", name: "Silver" },
  { hex: "#000000", name: "Black" },
  { hex: "#FFFFFF", name: "White" },
  { hex: "#808080", name: "Gray" },
] as const;

export const MAX_COLORS = 6;

export function isDressCodeEmpty(dressCode?: DressCode): boolean {
  if (!dressCode) return true;
  return (
    !dressCode.label &&
    !dressCode.notes &&
    !dressCode.caption &&
    dressCode.colors.length === 0
  );
}
```

- [ ] **Step 5: Verify typecheck passes**

```bash
cd app && npm run build
```

Expected: Build succeeds with no type errors.

- [ ] **Step 6: Commit**

```bash
git add app/src/lib/types.ts app/src/lib/dress-code.ts
git commit -m "feat(types): add DressCode interface and constants"
```

---

### Task 2: Wedding Service — Read and Write dressCode

**Files:**
- Modify: `app/src/lib/wedding-service.ts`
- Modify: `app/src/lib/auth.ts`

**Interfaces:**
- Consumes: `DressCode` from `@/lib/types`
- Produces: `getWeddingBySlug` returns `Wedding` with `dressCode` populated when present
- Produces: `updateWeddingDetails` accepts optional `dressCode` in updates
- Produces: `getWeddingsForUser` and `getAllWeddings` map `dressCode` field

- [ ] **Step 1: Update getWeddingBySlug to map dressCode**

In `app/src/lib/wedding-service.ts`, update the return object in `getWeddingBySlug`:

```ts
export async function getWeddingBySlug(slug: string): Promise<Wedding | null> {
  const { db } = getFirebaseServices();
  const normalizedSlug = slug.toLowerCase().replace(/[^a-z0-9]/g, "");

  const weddingsRef = collection(db, "weddings");
  const q = query(weddingsRef, where("slug", "==", normalizedSlug), limit(1));
  const snapshot = await getDocs(q);

  if (snapshot.empty) {
    return null;
  }

  const weddingDoc = snapshot.docs[0];
  const data = weddingDoc.data();

  return {
    id: weddingDoc.id,
    slug: data.slug,
    coupleNames: data.coupleNames,
    partnerOneName: data.partnerOneName,
    partnerTwoName: data.partnerTwoName,
    date: data.date?.toMillis() || null,
    venue: data.venue,
    venueAddress: data.venueAddress,
    details: data.details,
    story: data.story,
    dressCode: data.dressCode ?? undefined,
  };
}
```

- [ ] **Step 2: Update updateWeddingDetails to accept dressCode**

Update the function signature and body in `app/src/lib/wedding-service.ts`:

```ts
import type { Wedding, Rsvp, RsvpFormData, DressCode } from "./types";

export async function updateWeddingDetails(
  weddingId: string,
  updates: Partial<{
    coupleNames: string;
    partnerOneName: string;
    partnerTwoName: string;
    date: Date | null;
    venue: string;
    venueAddress: string;
    details: string;
    story: string;
    dressCode: DressCode | null;
  }>
): Promise<void> {
  const { db } = getFirebaseServices();
  const weddingRef = doc(db, "weddings", weddingId);

  const updateData: Record<string, unknown> = {
    updatedAt: Timestamp.now(),
  };

  if (updates.coupleNames !== undefined)
    updateData.coupleNames = updates.coupleNames;
  if (updates.partnerOneName !== undefined)
    updateData.partnerOneName = updates.partnerOneName;
  if (updates.partnerTwoName !== undefined)
    updateData.partnerTwoName = updates.partnerTwoName;
  if (updates.date !== undefined)
    updateData.date = updates.date ? Timestamp.fromDate(updates.date) : null;
  if (updates.venue !== undefined) updateData.venue = updates.venue;
  if (updates.venueAddress !== undefined)
    updateData.venueAddress = updates.venueAddress;
  if (updates.details !== undefined) updateData.details = updates.details;
  if (updates.story !== undefined) updateData.story = updates.story;
  if (updates.dressCode !== undefined)
    updateData.dressCode = updates.dressCode;

  await updateDoc(weddingRef, updateData);
}
```

- [ ] **Step 3: Update getWeddingsForUser in auth.ts**

In `app/src/lib/auth.ts`, add `dressCode` to the mapping:

```ts
export async function getWeddingsForUser(userId: string): Promise<Wedding[]> {
  const { db } = getFirebaseServices();
  const weddingsRef = collection(db, "weddings");
  const q = query(weddingsRef, where("ownerUids", "array-contains", userId));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      slug: data.slug,
      coupleNames: data.coupleNames,
      partnerOneName: data.partnerOneName,
      partnerTwoName: data.partnerTwoName,
      date: data.date?.toMillis() || null,
      venue: data.venue,
      venueAddress: data.venueAddress,
      details: data.details,
      story: data.story,
      ownerUids: data.ownerUids || [],
      ownerEmails: data.ownerEmails || [],
      guestCap: data.guestCap,
      createdAt: data.createdAt?.toMillis() || null,
      updatedAt: data.updatedAt?.toMillis() || null,
      dressCode: data.dressCode ?? undefined,
    };
  });
}
```

- [ ] **Step 4: Update getAllWeddings callable type**

The `getAllWeddings` function uses a Cloud Function, so the response type should include `dressCode`. Since we're not changing the Functions code (out of scope), we just need to update the type annotation to include the optional field. The existing Cloud Function will return it if present in Firestore:

```ts
export async function getAllWeddings(): Promise<Wedding[]> {
  const { functions } = getFirebaseServices();
  
  try {
    const getAllWeddingsFn = httpsCallable<
      Record<string, never>,
      Array<{
        id: string;
        slug: string;
        coupleNames: string;
        partnerOneName: string;
        partnerTwoName: string;
        date: number | null;
        venue: string;
        venueAddress: string;
        details: string;
        story: string;
        ownerUids: string[];
        ownerEmails: string[];
        guestCap: number | null;
        createdAt: number | null;
        updatedAt: number | null;
        dressCode?: {
          label: string;
          notes: string;
          caption: string;
          colors: string[];
        };
      }>
    >(functions, "getAllWeddings");

    const result = await getAllWeddingsFn({});
    return result.data;
  } catch (error) {
    console.error("Error fetching all weddings:", error);
    throw error;
  }
}
```

- [ ] **Step 5: Verify typecheck passes**

```bash
cd app && npm run build
```

Expected: Build succeeds.

- [ ] **Step 6: Commit**

```bash
git add app/src/lib/wedding-service.ts app/src/lib/auth.ts
git commit -m "feat(service): read and write dressCode field"
```

---

### Task 3: Guest Details — DressCode Block Component

**Files:**
- Create: `app/src/components/wedding/DressCode.tsx`
- Modify: `app/src/components/wedding/WeddingDetails.tsx`

**Interfaces:**
- Consumes: `DressCode` from `@/lib/types`, `isDressCodeEmpty` from `@/lib/dress-code`
- Produces: `DressCode` component with props `{ dressCode: DressCode }`

- [ ] **Step 1: Create DressCode component**

Create `app/src/components/wedding/DressCode.tsx`:

```tsx
"use client";

import { motion } from "framer-motion";
import type { DressCode as DressCodeType } from "@/lib/types";

interface DressCodeProps {
  dressCode: DressCodeType;
}

function ColorChip({ hex }: { hex: string }) {
  const isLight = isLightColor(hex);
  return (
    <div
      className={`w-8 h-8 rounded-full border-2 ${isLight ? "border-romantic-ink/20" : "border-transparent"}`}
      style={{ backgroundColor: hex }}
      title={hex}
    />
  );
}

function isLightColor(hex: string): boolean {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.7;
}

export function DressCode({ dressCode }: DressCodeProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-12"
    >
      <div className="relative pl-8 pb-8 border-l-2 border-romantic-blush/40">
        <div className="absolute left-0 top-0 w-4 h-4 -translate-x-[9px] rounded-full bg-romantic-gold border-2 border-romantic-cream" />
        <h2 className="font-display text-2xl text-romantic-ink mb-4">
          Dress Code
        </h2>
        <div className="bg-white/60 rounded-xl p-6 border border-romantic-blush/20 shadow-sm">
          {dressCode.label && (
            <p className="text-lg font-medium text-romantic-ink mb-2">
              {dressCode.label}
            </p>
          )}
          {dressCode.notes && (
            <p className="text-romantic-ink/70 leading-relaxed whitespace-pre-wrap mb-4">
              {dressCode.notes}
            </p>
          )}
          {dressCode.colors.length > 0 && (
            <div className="mt-4">
              <div className="flex flex-wrap gap-2">
                {dressCode.colors.map((color, index) => (
                  <ColorChip key={`${color}-${index}`} hex={color} />
                ))}
              </div>
              {dressCode.caption && (
                <p className="text-sm text-romantic-ink/50 mt-2">
                  {dressCode.caption}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
```

- [ ] **Step 2: Wire DressCode into WeddingDetails**

In `app/src/components/wedding/WeddingDetails.tsx`, add the import and conditionally render the component after the Venue section:

Add import at top:

```tsx
import { DressCode } from "@/components/wedding/DressCode";
import { isDressCodeEmpty } from "@/lib/dress-code";
```

Add the conditional render after the Venue `CardContainer` block (around line 88) and before the `wedding.details` block:

```tsx
          {wedding.dressCode && !isDressCodeEmpty(wedding.dressCode) && (
            <DressCode dressCode={wedding.dressCode} />
          )}
```

- [ ] **Step 3: Verify typecheck and build**

```bash
cd app && npm run build
```

Expected: Build succeeds.

- [ ] **Step 4: Manual smoke test (local dev)**

```bash
cd app && npm run dev
```

Open `http://localhost:3000/wedding?slug=alexandjamie` (or a known slug). The Details view should render normally. Dress Code block won't appear unless the Firestore document has `dressCode` set.

- [ ] **Step 5: Commit**

```bash
git add app/src/components/wedding/DressCode.tsx app/src/components/wedding/WeddingDetails.tsx
git commit -m "feat(guest): add DressCode block to WeddingDetails"
```

---

### Task 4: Admin — DressCodeForm Component

**Files:**
- Create: `app/src/components/admin/DressCodeForm.tsx`

**Interfaces:**
- Consumes: `DressCode` from `@/lib/types`, `DRESS_CODE_LABELS`, `PRESET_SWATCHES`, `MAX_COLORS` from `@/lib/dress-code`
- Produces: `DressCodeForm` component with props:
  ```tsx
  {
    value: DressCode;
    onChange: (dressCode: DressCode) => void;
    disabled?: boolean;
  }
  ```

- [ ] **Step 1: Create DressCodeForm component**

Create `app/src/components/admin/DressCodeForm.tsx`:

```tsx
"use client";

import { useState } from "react";
import type { DressCode } from "@/lib/types";
import {
  DRESS_CODE_LABELS,
  PRESET_SWATCHES,
  MAX_COLORS,
} from "@/lib/dress-code";
import { cn } from "@/lib/utils";

interface DressCodeFormProps {
  value: DressCode;
  onChange: (dressCode: DressCode) => void;
  disabled?: boolean;
}

function isLightColor(hex: string): boolean {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.7;
}

function isValidHex(hex: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(hex);
}

export function DressCodeForm({ value, onChange, disabled }: DressCodeFormProps) {
  const [customHex, setCustomHex] = useState("");
  const [customHexError, setCustomHexError] = useState<string | null>(null);

  const toggleColor = (hex: string) => {
    if (disabled) return;
    const colors = value.colors.includes(hex)
      ? value.colors.filter((c) => c !== hex)
      : value.colors.length < MAX_COLORS
        ? [...value.colors, hex]
        : value.colors;
    onChange({ ...value, colors });
  };

  const removeColor = (hex: string) => {
    if (disabled) return;
    onChange({ ...value, colors: value.colors.filter((c) => c !== hex) });
  };

  const addCustomColor = () => {
    if (disabled) return;
    const hex = customHex.startsWith("#") ? customHex : `#${customHex}`;
    if (!isValidHex(hex)) {
      setCustomHexError("Enter a valid hex color (e.g., #C4A484)");
      return;
    }
    if (value.colors.includes(hex.toUpperCase())) {
      setCustomHexError("Color already added");
      return;
    }
    if (value.colors.length >= MAX_COLORS) {
      setCustomHexError(`Maximum ${MAX_COLORS} colors allowed`);
      return;
    }
    onChange({ ...value, colors: [...value.colors, hex.toUpperCase()] });
    setCustomHex("");
    setCustomHexError(null);
  };

  return (
    <div className="space-y-4 p-4 bg-gray-50 rounded-lg border border-admin-border">
      <h4 className="font-medium text-admin-fg">Dress Code (Optional)</h4>

      <div>
        <label className="block text-sm font-medium text-admin-fg mb-1.5">
          Label
        </label>
        <select
          className="w-full px-4 py-2.5 rounded-lg border border-admin-border bg-white text-admin-fg focus:outline-none focus:ring-2 focus:ring-admin-accent focus:border-transparent transition-all disabled:bg-gray-100 disabled:cursor-not-allowed"
          value={value.label}
          onChange={(e) => onChange({ ...value, label: e.target.value })}
          disabled={disabled}
        >
          <option value="">Select dress code...</option>
          {DRESS_CODE_LABELS.map((label) => (
            <option key={label} value={label}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-admin-fg mb-1.5">
          Notes
        </label>
        <textarea
          className="w-full px-4 py-2.5 rounded-lg border border-admin-border bg-white text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent focus:border-transparent transition-all disabled:bg-gray-100 disabled:cursor-not-allowed min-h-[80px] resize-y"
          value={value.notes}
          onChange={(e) => onChange({ ...value, notes: e.target.value })}
          disabled={disabled}
          placeholder="E.g., Please avoid white or ivory as these are reserved for the bride."
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-admin-fg mb-1.5">
          Color Palette (max {MAX_COLORS})
        </label>

        <div className="mb-3">
          <p className="text-xs text-admin-muted mb-2">Selected colors:</p>
          {value.colors.length === 0 ? (
            <p className="text-sm text-admin-muted italic">No colors selected</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {value.colors.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => removeColor(hex)}
                  disabled={disabled}
                  className={cn(
                    "w-8 h-8 rounded-full border-2 relative group",
                    isLightColor(hex) ? "border-gray-300" : "border-transparent",
                    disabled ? "cursor-not-allowed" : "cursor-pointer"
                  )}
                  style={{ backgroundColor: hex }}
                  title={`${hex} (click to remove)`}
                >
                  <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/40 rounded-full">
                    <span className="text-white text-xs">×</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <p className="text-xs text-admin-muted mb-2">Preset swatches:</p>
        <div className="flex flex-wrap gap-2 mb-3">
          {PRESET_SWATCHES.map(({ hex, name }) => {
            const isSelected = value.colors.includes(hex);
            return (
              <button
                key={hex}
                type="button"
                onClick={() => toggleColor(hex)}
                disabled={disabled || (!isSelected && value.colors.length >= MAX_COLORS)}
                className={cn(
                  "w-7 h-7 rounded-full border-2 transition-all",
                  isLightColor(hex) ? "border-gray-300" : "border-transparent",
                  isSelected && "ring-2 ring-admin-accent ring-offset-1",
                  disabled || (!isSelected && value.colors.length >= MAX_COLORS)
                    ? "cursor-not-allowed opacity-50"
                    : "cursor-pointer hover:scale-110"
                )}
                style={{ backgroundColor: hex }}
                title={name}
              />
            );
          })}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            className="flex-1 px-3 py-2 rounded-lg border border-admin-border bg-white text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent focus:border-transparent transition-all disabled:bg-gray-100 disabled:cursor-not-allowed text-sm"
            placeholder="#C4A484"
            value={customHex}
            onChange={(e) => {
              setCustomHex(e.target.value);
              setCustomHexError(null);
            }}
            disabled={disabled || value.colors.length >= MAX_COLORS}
          />
          <button
            type="button"
            onClick={addCustomColor}
            disabled={disabled || value.colors.length >= MAX_COLORS || !customHex}
            className="px-3 py-2 rounded-lg bg-admin-accent text-white font-medium text-sm hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            Add
          </button>
        </div>
        {customHexError && (
          <p className="text-red-600 text-xs mt-1">{customHexError}</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-admin-fg mb-1.5">
          Caption (under swatches)
        </label>
        <input
          type="text"
          className="w-full px-4 py-2.5 rounded-lg border border-admin-border bg-white text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent focus:border-transparent transition-all disabled:bg-gray-100 disabled:cursor-not-allowed"
          value={value.caption}
          onChange={(e) => onChange({ ...value, caption: e.target.value })}
          disabled={disabled}
          placeholder="E.g., Suggested colors for attire"
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify typecheck**

```bash
cd app && npm run build
```

Expected: Build succeeds.

- [ ] **Step 3: Commit**

```bash
git add app/src/components/admin/DressCodeForm.tsx
git commit -m "feat(admin): add DressCodeForm component"
```

---

### Task 5: Admin — Wire DressCodeForm into Editor and Creator

**Files:**
- Modify: `app/src/app/admin/page.tsx`

**Interfaces:**
- Consumes: `DressCodeForm` from `@/components/admin/DressCodeForm`
- Consumes: `DressCode` from `@/lib/types`
- Consumes: `isDressCodeEmpty` from `@/lib/dress-code`

- [ ] **Step 1: Add imports**

At the top of `app/src/app/admin/page.tsx`, add:

```tsx
import { DressCodeForm } from "@/components/admin/DressCodeForm";
import type { DressCode } from "@/lib/types";
import { isDressCodeEmpty } from "@/lib/dress-code";
```

- [ ] **Step 2: Update WeddingEditor form state**

In the `WeddingEditor` component, update the initial `formData` state to include `dressCode`:

```tsx
function WeddingEditor({
  wedding,
  onSave,
  isSuperAdmin,
}: {
  wedding: Wedding;
  onSave: () => void;
  isSuperAdmin: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    coupleNames: wedding.coupleNames,
    venue: wedding.venue,
    venueAddress: wedding.venueAddress,
    details: wedding.details,
    story: wedding.story,
    dressCode: wedding.dressCode ?? { label: "", notes: "", caption: "", colors: [] },
  });
  // ... rest of component
```

- [ ] **Step 3: Update handleSave to include dressCode**

In `WeddingEditor`, update the `handleSave` function:

```tsx
  const handleSave = async () => {
    setSaving(true);
    setError(null);

    try {
      const dressCodeToSave = isDressCodeEmpty(formData.dressCode)
        ? null
        : formData.dressCode;
      await updateWeddingDetails(wedding.id, {
        ...formData,
        dressCode: dressCodeToSave,
      });
      setEditing(false);
      onSave();
    } catch (err) {
      console.error("Save error:", err);
      setError("Failed to save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };
```

- [ ] **Step 4: Add DressCodeForm to WeddingEditor edit form**

In the `WeddingEditor` editing view (the `return` block when `editing` is true), add the `DressCodeForm` after the Story textarea:

```tsx
        <AdminTextarea
          label="Your Story"
          value={formData.story}
          onChange={(e) => setFormData({ ...formData, story: e.target.value })}
          disabled={saving}
          style={{ minHeight: "150px" }}
        />

        <DressCodeForm
          value={formData.dressCode}
          onChange={(dressCode) => setFormData({ ...formData, dressCode })}
          disabled={saving}
        />

        {error && (
```

- [ ] **Step 5: Add DressCode display to non-editing view**

In `WeddingEditor`, update the non-editing view to display dress code info. After the Story `<dd>` block:

```tsx
          <div>
            <dt className="text-sm font-medium text-admin-muted">Story</dt>
            <dd className="text-admin-fg">{wedding.story ? `${wedding.story.substring(0, 100)}...` : "Not set"}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-admin-muted">Dress Code</dt>
            <dd className="text-admin-fg">
              {wedding.dressCode && !isDressCodeEmpty(wedding.dressCode)
                ? `${wedding.dressCode.label || "Custom"}${wedding.dressCode.colors.length > 0 ? ` (${wedding.dressCode.colors.length} colors)` : ""}`
                : "Not set"}
            </dd>
          </div>
```

- [ ] **Step 6: Update WeddingCreator form state**

In `WeddingCreator`, update the initial `formData` state:

```tsx
  const [formData, setFormData] = useState<WeddingCreateData>({
    slug: "",
    coupleNames: "",
    partnerOneName: "",
    partnerTwoName: "",
    date: null,
    venue: "",
    venueAddress: "",
    details: "",
    story: "",
    ownerUids: [],
    ownerEmails: [],
    guestCap: null,
    dressCode: { label: "", notes: "", caption: "", colors: [] },
  });
```

- [ ] **Step 7: Add DressCodeForm to WeddingCreator**

In `WeddingCreator`, add the form after the Story textarea:

```tsx
        <AdminTextarea
          label="Couple's Story"
          value={formData.story}
          onChange={(e) => setFormData({ ...formData, story: e.target.value })}
          placeholder="How you met, proposal story, etc."
          disabled={creating}
          style={{ minHeight: "120px" }}
        />

        <DressCodeForm
          value={formData.dressCode ?? { label: "", notes: "", caption: "", colors: [] }}
          onChange={(dressCode) => setFormData({ ...formData, dressCode })}
          disabled={creating}
        />

        {error && (
```

- [ ] **Step 8: Update handleCreate to handle dressCode**

In `WeddingCreator`, update the `handleCreate` function to pass dressCode (excluding if empty):

```tsx
  const handleCreate = async () => {
    setCreating(true);
    setError(null);

    const ownerEmails = ownerEmailsText
      .split(",")
      .map((e) => e.trim())
      .filter((e) => e.length > 0);
    const ownerUids = ownerUidsText
      .split(",")
      .map((u) => u.trim())
      .filter((u) => u.length > 0);

    try {
      const dressCodeToSave = formData.dressCode && !isDressCodeEmpty(formData.dressCode)
        ? formData.dressCode
        : undefined;
      const result = await createWedding({
        ...formData,
        ownerEmails,
        ownerUids,
        dressCode: dressCodeToSave,
      });

      if (result.success) {
        onCreated();
      } else {
        setError(result.error || "Failed to create wedding");
      }
    } catch (err) {
      console.error("Create error:", err);
      setError("Failed to create wedding. Please try again.");
    } finally {
      setCreating(false);
    }
  };
```

- [ ] **Step 9: Verify typecheck and build**

```bash
cd app && npm run build
```

Expected: Build succeeds.

- [ ] **Step 10: Commit**

```bash
git add app/src/app/admin/page.tsx
git commit -m "feat(admin): wire DressCodeForm into editor and creator"
```

---

### Task 6: Deploy Hosting and Smoke Test

**Files:**
- None required

**Interfaces:**
- Consumes: Successful `app` static build output

- [ ] **Step 1: Build the app**

```bash
cd app && npm run build
```

Expected: Build succeeds, `out/` directory generated.

- [ ] **Step 2: Deploy to Firebase Hosting**

```bash
cd <repo-root> && firebase deploy --only hosting --project your-firebase-project-id
```

Expected: Deploy completes, Hosting URL https://your-firebase-project-id.web.app

- [ ] **Step 3: Smoke checklist**

Open deployed site and verify:

1. `/` — Marketing home loads without errors
2. `/wedding?slug=alexandjamie` — Details page renders; no Dress Code block visible (unless seeded)
3. `/admin` — Login works; Edit Details shows Dress Code form section
4. Add a dress code via admin → Save → Verify guest Details page shows the block
5. Clear dress code → Save → Verify guest Details hides the block

- [ ] **Step 4: Commit any deploy-only fixes**

If smoke testing reveals issues:

```bash
git add .
git commit -m "fix: post-deploy dress code polish"
```

---

## Spec Coverage Self-Review

| Spec Item | Task |
|-----------|------|
| `DressCode` type + optional on Wedding | Task 1 |
| Preset labels (Formal, Semi-formal, etc.) | Task 1 |
| Curated preset swatches + custom hex | Task 1, Task 4 |
| Max ~6 colors | Task 1, Task 4 |
| Read/write `dressCode` in wedding-service | Task 2 |
| Guest UI: Dress Code block after Venue | Task 3 |
| Guest UI: Hide when empty/missing | Task 3 |
| Admin: Label select dropdown | Task 4 |
| Admin: Notes textarea | Task 4 |
| Admin: Caption input | Task 4 |
| Admin: Swatch picker + custom hex | Task 4 |
| Admin: Save updates wedding document | Task 5 |
| Admin: Modern-clean styling | Task 4, Task 5 |
| Existing weddings without dressCode work | Task 2, Task 3 (conditional render) |
| No Storage/reference images | Not scheduled (out of scope) |
| No RSVP/Auth/Functions changes | Not scheduled (out of scope) |
| No paid-tier gating | Not scheduled (out of scope) |
| Static export maintained | Verified in Task 6 build |
| Deploy Hosting + smoke | Task 6 |

## Placeholder Scan

Verified: No TBD, TODO, or vague "add validation" steps. All code is explicit with exact file paths, imports, and implementations.
