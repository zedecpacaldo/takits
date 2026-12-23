# Named Guest RSVP — Invite-List Flow

**Date:** 2026-10-05  
**Status:** Approved design  
**Repo:** `zedecpacaldo/event-rsvp-platform`

## Problem

The current RSVP flow is an open form (`WeddingRsvp.tsx`):

- Anyone can submit with any name and email
- Free headcount (1–20) with no tie to an actual invitation
- No way for couples to control who RSVPs or how many seats are reserved
- Couples cannot track responses against a pre-planned guest list

This creates friction for couples who want to manage a curated invite list and enforce seat limits.

## Solution

Replace the open form with a closed invite-list flow:

1. Guests search their name to find their invitation
2. Select their invitation row (handles duplicates)
3. Indicate attendance (Attending / Not Attending)
4. If attending with reserved seats > 1, name each additional guest and mark their attendance
5. Optionally provide email for confirmation
6. Done

No Maybe option. No notes field. No free headcount entry.

## Guest Flow

### Step 1: Search (01-search)

- Landing shows "Search your name to RSVP"
- Text input with search action
- Returns matching invites only (never the full list)
- Empty results: "We couldn't find your name. Please check your invitation or contact the couple."

### Step 2: Select Invitation (02-found)

- Modal: "We found you!"
- List of matching invites, each showing:
  - Primary invitee name
  - Reserved seat count (e.g., "2 seats")
- Guest selects the row matching their invitation
- Handles name duplicates gracefully

### Step 3: Attendance Decision (03-attending)

- Modal: "See you on [DATE]?"
- Shows selected invitee name
- Two options:
  - **Attending** — "See you there!"
  - **Not Attending** — "I'll be there in spirit"
- Selection proceeds to next step

### Step 4: Additional Guests (04-seats) — Conditional

**Only shown if:**
- Reserved seats > 1 AND
- Primary invitee selected "Attending"

**UI:**
- "Let's get the seats sorted!"
- "We've reserved [N] seats for you. Kindly confirm the attendance of your additional guest(s)."
- For each additional seat (1 through N−1):
  - Name input: "Full name of guest [N]"
  - Attendance toggle: ATTENDING / NOT ATTENDING
- "Confirm RSVP" button

**Not shown if:**
- Reserved seats = 1, OR
- Primary invitee selected "Not Attending" (skip to email step)

### Step 5: Email (05-email) — Optional

- "One last thing"
- "Leave your email and we'll send you a confirmation of your RSVP."
- Shows primary invitee name
- Email input (optional)
- "Confirm RSVP" button
- Explicit skip: "Skip — I don't want a confirmation email"
- Skip must work without entering an email

### Step 6: Confirmation (06-done)

- Success checkmark icon
- **If attending:** "See you there! Thank you, [Name]! Your attendance has been confirmed. We cannot wait to celebrate with you."
- **If not attending:** "Thank you, [Name]! We'll miss you, but we appreciate you letting us know."
- "Done" button returns to wedding home

## Data Model

### Invite Document

Collection: `weddings/{weddingId}/invites`

```ts
interface Invite {
  id: string;                          // Firestore document ID
  name: string;                        // Primary invitee name (searchable)
  reservedSeats: number;               // Total seats for this invite (≥1)
  createdAt: number;                   // Timestamp
  updatedAt: number;                   // Timestamp
}
```

### RSVP Document (New Shape)

Collection: `weddings/{weddingId}/rsvps`

```ts
interface InviteRsvp {
  id: string;                          // Firestore document ID
  inviteId: string;                    // Reference to the invite
  primaryName: string;                 // Primary invitee name (denormalized)
  primaryAttending: boolean;           // true = attending, false = not attending
  additionalGuests: AdditionalGuest[]; // Empty if reservedSeats = 1 or not attending
  email?: string;                      // Optional confirmation email
  createdAt: number;                   // Timestamp
  updatedAt: number;                   // Timestamp
}

interface AdditionalGuest {
  name: string;                        // Full name of additional guest
  attending: boolean;                  // true = attending, false = not attending
}
```

**Constraints:**

- `additionalGuests.length` ≤ `invite.reservedSeats - 1`
- One RSVP per invite (upsert on re-submission)

### Legacy RSVP Documents

Existing `Rsvp` documents (open-form submissions) remain in the collection as historical records. They lack `inviteId` and use the old shape (`attendance`, `headcount`, `notes`). Admin displays them read-only. No migration needed.

### Wedding Document Changes

No schema changes. `guestCap` already exists as an optional field.

## Search Behavior and Privacy

- Search queries the `invites` subcollection by `name` field
- Case-insensitive prefix or contains match (implementation detail)
- Returns only invites where the name matches the query
- Never returns the full invite list
- No authentication required for search (link is the access token)
- Rate limiting recommended to prevent enumeration

## Admin: Invite Management

### Couple Admin + Super Admin

Both roles can manage invites for their wedding(s).

**Invite List View:**

- Table: Name | Reserved Seats | RSVP Status | Actions
- RSVP Status: Pending | Attending (X/Y) | Not Attending
- Actions: Edit, Delete
- Summary row: Total invites, Total reserved seats, Seats used / cap

**Add Invite:**

- Name input (required)
- Reserved seats input (1–20, default 1)
- Validate: adding would not exceed `guestCap`
- Error: "Cannot add invite. Adding [N] seats would exceed your guest cap of [cap]. Current total: [sum]."

**Edit Invite:**

- Same fields as add
- Validate seat change against cap
- If invite has RSVP response, show warning before save

**Delete Invite:**

- Confirmation dialog
- If invite has RSVP response, cascade-delete the RSVP document
- Recalculates seat sum

### Guest Cap Enforcement

- `guestCap` applies to the **sum of reserved seats** across all invites
- Does NOT count confirmed attendees (those are a subset of reserved seats)
- Block add/edit that would push sum over cap
- Free tier default: 50 reserved seats

**Enforcement hook (new weddings):**

- New weddings default `guestCap` to 50
- Couples see: "You've reached your guest cap of 50 reserved seats. To invite more guests, upgrade your plan."
- Payment flow is out of scope; the cap and messaging are in scope

**Existing weddings (`guestCap: null`):**

- Uncapped until a cap is explicitly set
- Do NOT auto-set existing weddings (including Alex & Jamie pilot) to 50
- Admin can optionally set a cap later

## What Happens When Not Attending

1. Guest selects "Not Attending" in step 3
2. Skip step 4 (additional guests) entirely
3. Proceed directly to step 5 (optional email)
4. Step 6 shows "we'll miss you" confirmation
5. RSVP saved with `primaryAttending: false`, empty `additionalGuests`

## Out of Scope

| Item | Rationale |
|------|-----------|
| Billing / Stripe / checkout | Separate paid-unlock spec |
| Visual clone of reference screenshots | Different wedding's theme |
| Maybe attendance option | Product decision: binary response only |
| Notes field | Simplify flow; can revisit later |
| Open self-serve headcount | Replaced by reserved seats model |
| Email sending implementation | Depends on existing email infra |
| Migration of existing RSVPs | Legacy docs stay as-is |

## Success Criteria

- Couples can add/edit/delete invites with name + reserved seats
- Invite seat sum respects `guestCap`; blocked when exceeding
- New weddings default to `guestCap: 50`
- Existing weddings with `guestCap: null` remain uncapped
- Guests search by name and see only matching invites
- Guests complete RSVP flow: attendance → additional guests (if applicable) → optional email → confirmation
- RSVP ties to invite ID, not free-form input
- Not-attending skips additional-guest step
- Email step skippable without entering email
- Legacy open-form RSVPs remain visible read-only in admin
- No Maybe, no notes, no free headcount
- `cd app && npm run build` passes after implementation

## Risks

| Risk | Mitigation |
|------|------------|
| Guest can't find their name | Clear error messaging with contact instructions |
| Name duplicates confuse guests | Show seat count per row to differentiate |
| Couple enters wrong seat count | Edit capability; warning before deleting RSVP'd invite |
| Enumeration via search | Rate limiting; results never expose full list |
| Cap confusion (seats vs attendees) | Clear admin copy: "reserved seats" not "confirmed guests" |
