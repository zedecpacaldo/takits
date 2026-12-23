# RSVP Emails Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Send a full-detail confirmation (and "updated") email when a guest RSVPs with an email, and a one-time reminder email to confirmed attendees 7 days before the wedding, delivered through Gmail SMTP.

**Architecture:** A new `functions/src/email/` module holds pure, unit-tested pieces (HTML escaping, templates, reminder selection, mail-option building) plus a thin Gmail/nodemailer sender. `functions/src/index.ts` wires the templates into `submitInviteRsvp`, guards the legacy `onRsvpCreated` trigger against invite RSVPs, and exports a daily scheduled function whose logic lives in `functions/src/reminder-job.ts`.

**Tech Stack:** Firebase Cloud Functions v2 (`firebase-functions` 5.1), `firebase-admin` 12, TypeScript 5.3 (strict), `nodemailer` (SMTP), Node built-in test runner (`node:test`).

**Spec:** `docs/superpowers/specs/2026-10-21-rsvp-emails-design.md`

## Global Constraints

- Gmail SMTP only: host `smtp.gmail.com`, port `465`, `secure: true`. Remove the `resend` dependency.
- Config params: `GMAIL_USER` (`defineString`, default `""`, empty disables sending), `GMAIL_APP_PASSWORD` (`defineSecret`), `SITE_URL` (`defineString`, default `https://your-firebase-project-id.web.app`).
- From is `{ name: coupleNames, address: GMAIL_USER }`. Guest emails set Reply-To to the wedding's `ownerEmails`. Couple notifications set no Reply-To.
- Missing config, SMTP failures and send errors are logged and never fail an RSVP or the reminder job.
- A guest email is sent only to the address supplied in that submission. Skip or blank means no email.
- Every guest-supplied value interpolated into HTML goes through `escapeHtml`. Subjects are plain text.
- Subjects, verbatim: `You're confirmed — {coupleNames}'s Wedding`, `Thank you for letting us know — {coupleNames}`, `Your RSVP has been updated — {coupleNames}`, `One week to go — {coupleNames}'s Wedding`, couple: `New RSVP: {name}` / `Updated RSVP: {name}`. (The dash is an em dash `—`.)
- Arrival copy: ceremony begins at 3:00 pm, arrive by 2:00 pm. Dates and times format in `Asia/Manila`.
- Reminder: 7 days before `wedding.date`; attending RSVPs with an email and no `reminderSentAt`; skip RSVPs whose last activity (`updatedAt`, else `createdAt`) is 48 hours or less before now; send one at a time; `reminderSentAt` is set only after a successful send and never cleared.
- Schedule: `0 9 * * *`, timezone `Asia/Manila`.
- `onRsvpCreated` returns early when the RSVP has an `inviteId`.
- Commands run from the repo root `<repo-root>`. Commit only the files a task lists.
- `functions/src/index.ts` and `README.md` already contain uncommitted changes from earlier work. Their commits in Tasks 6–8 will include those changes; that is expected.

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `functions/package.json` | Modify | Add `nodemailer`, `@types/nodemailer`; remove `resend`; add `test` script |
| `functions/src/email/escape.ts` | Create | `escapeHtml` |
| `functions/src/email/types.ts` | Create | Plain data types shared by templates, reminders, mappers |
| `functions/src/email/templates.ts` | Create | HTML/subject rendering for all emails |
| `functions/src/email/reminders.ts` | Create | `isReminderDue`, `selectReminderRecipients` |
| `functions/src/email/mappers.ts` | Create | `toEmailWedding`, `resolveInviteRole` |
| `functions/src/email/config.ts` | Create | `gmailUser`, `gmailAppPassword`, `siteUrl` params |
| `functions/src/email/send.ts` | Create | `buildMailOptions`, `sendEmail` |
| `functions/src/reminder-job.ts` | Create | `runReminders` (Firestore scan + send + stamp) |
| `functions/src/index.ts` | Modify | Wire emails into `submitInviteRsvp`, guard `onRsvpCreated`, export `sendWeddingReminders` |
| `functions/src/email/*.test.ts` | Create | Unit tests |
| `README.md` | Modify | Replace Resend docs with Gmail setup, document new functions |

---

### Task 1: Dependencies, test script, `escapeHtml`, shared types

**Files:**
- Modify: `functions/package.json`
- Create: `functions/src/email/escape.ts`, `functions/src/email/types.ts`
- Test: `functions/src/email/escape.test.ts`

**Interfaces:**
- Produces: `escapeHtml(value: string): string`; types `InviteRole`, `EmailWedding`, `EmailParty`, `EmailContext`, `RenderedEmail` (exact shapes below).

- [ ] **Step 1: Swap dependencies**

```bash
npm --prefix functions install nodemailer
npm --prefix functions install --save-dev @types/nodemailer
npm --prefix functions uninstall resend
```

Expected: each command ends with `added`/`removed` and no `ERR!`. `functions/package.json` now lists `nodemailer` under `dependencies`, `@types/nodemailer` under `devDependencies`, and no `resend`.

- [ ] **Step 2: Add the test script**

In `functions/package.json`, add to `"scripts"` (after `"build:watch"`):

```json
    "test": "npm run build && node --test lib/email/escape.test.js lib/email/templates.test.js lib/email/reminders.test.js lib/email/mappers.test.js lib/email/send.test.js",
```

(Test files are listed explicitly because `node --test <directory>` behaves differently across Node 20 and 22. `index.ts` is not importable in tests; it initialises Firebase.)

- [ ] **Step 3: Write the failing test**

Create `functions/src/email/escape.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeHtml } from "./escape";

test("escapes the five HTML-significant characters", () => {
  assert.equal(
    escapeHtml(`<a href="x">Tom & 'Jerry'</a>`),
    "&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;"
  );
});

test("leaves plain text untouched", () => {
  assert.equal(escapeHtml("Ana Cruz"), "Ana Cruz");
});

test("escapes ampersands first so entities are not double-escaped twice", () => {
  assert.equal(escapeHtml("&lt;"), "&amp;lt;");
});
```

- [ ] **Step 4: Run it to verify it fails**

Run: `npm --prefix functions run build`
Expected: FAIL with `Cannot find module './escape'` (TypeScript error in `escape.test.ts`).

- [ ] **Step 5: Implement `escape.ts` and `types.ts`**

Create `functions/src/email/escape.ts`:

```ts
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
```

Create `functions/src/email/types.ts`:

```ts
export type InviteRole = "guest" | "sponsor";

export interface EmailWedding {
  coupleNames: string;
  /** Wedding start; null when no date is set. */
  date: Date | null;
  /** Reception venue (the only venue when no ceremony venue is set). */
  venue: string;
  venueAddress: string;
  ceremonyVenue?: string;
  ceremonyAddress?: string;
  /** "YYYY-MM-DD", or an empty string when no deadline is set. */
  rsvpDeadline: string;
}

export interface EmailParty {
  inviteName: string;
  role: InviteRole;
  reservedSeats: number;
  attending: boolean;
  /** Names of attending additional guests; an empty string is an unnamed guest. */
  additionalGuests: string[];
}

export interface EmailContext {
  wedding: EmailWedding;
  party: EmailParty;
  /** Site base URL, with or without a trailing slash. */
  siteUrl: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
}
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `npm --prefix functions run build && node --test functions/lib/email/escape.test.js`
Expected: `# pass 3`, `# fail 0`. (`npm test` is not usable yet, it lists test files that don't exist.)

- [ ] **Step 7: Commit**

```bash
git add functions/package.json functions/package-lock.json functions/src/email/escape.ts functions/src/email/escape.test.ts functions/src/email/types.ts
git commit -m "feat(functions): email escape helper, shared types, nodemailer dependency"
```

---

### Task 2: Shared template pieces and confirmation emails

**Files:**
- Create: `functions/src/email/templates.ts`
- Test: `functions/src/email/templates.test.ts`

**Interfaces:**
- Consumes: `escapeHtml`, `EmailContext`, `EmailWedding`, `EmailParty`, `InviteRole`, `RenderedEmail` (Task 1).
- Produces: `renderConfirmationEmail(ctx: EmailContext, kind: "new" | "updated"): RenderedEmail`. Internal (non-exported) helpers `layout`, `panel`, `partySection`, `whenAndWhereSection`, `arrivalSection`, `dressCodeSection`, `unpluggedSection`, `formatDate`, `formatDeadline` are reused by Task 3 in the same file.

- [ ] **Step 1: Write the failing tests**

Create `functions/src/email/templates.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderConfirmationEmail } from "./templates";
import type { EmailContext, EmailParty, EmailWedding } from "./types";

const wedding: EmailWedding = {
  coupleNames: "Alex & Jamie",
  date: new Date("2027-10-16T15:00:00+08:00"),
  venue: "The Peninsula Manila",
  venueAddress: "Makati City",
  ceremonyVenue: "St. Peter Church",
  ceremonyAddress: "Quezon City",
  rsvpDeadline: "2026-12-20",
};

const attendingParty: EmailParty = {
  inviteName: "Ana Cruz",
  role: "guest",
  reservedSeats: 3,
  attending: true,
  additionalGuests: ["Ben Cruz", ""],
};

interface Overrides {
  siteUrl?: string;
  party?: Partial<EmailParty>;
  wedding?: Partial<EmailWedding>;
}

function ctx(overrides: Overrides = {}): EmailContext {
  return {
    wedding: { ...wedding, ...overrides.wedding },
    party: { ...attendingParty, ...overrides.party },
    siteUrl: overrides.siteUrl ?? "https://example.com/",
  };
}

test("attending confirmation: subject and party list", () => {
  const { subject, html } = renderConfirmationEmail(ctx(), "new");
  assert.equal(subject, "You're confirmed — Alex & Jamie's Wedding");
  assert.ok(html.includes("Ana Cruz"));
  assert.ok(html.includes("Ben Cruz"));
  assert.ok(html.includes("Guest 3"), "unnamed second additional guest is numbered");
  assert.ok(html.includes("3 of 3 seats reserved"));
});

test("attending confirmation: date, time, venues, arrival, links", () => {
  const { html } = renderConfirmationEmail(ctx(), "new");
  assert.ok(html.includes("Saturday, October 16, 2027"));
  assert.ok(html.includes("3:00 PM"));
  assert.ok(html.includes("<strong>Ceremony:</strong>"));
  assert.ok(html.includes("<strong>Reception:</strong>"));
  assert.ok(html.includes("St. Peter Church"));
  assert.ok(html.includes("The Peninsula Manila"));
  assert.ok(html.includes("https://www.google.com/maps/search/?api=1&amp;query="));
  assert.ok(html.includes("2:00 pm"));
  assert.ok(html.includes("Unplugged Ceremony"));
  assert.ok(html.includes("December 20, 2026"));
  assert.ok(html.includes('href="https://example.com/?page=rsvp"'));
});

test("single venue when no ceremony venue is set", () => {
  const { html } = renderConfirmationEmail(
    ctx({ wedding: { ceremonyVenue: undefined, ceremonyAddress: undefined } }),
    "new"
  );
  assert.ok(html.includes("<strong>Venue:</strong>"));
  assert.ok(!html.includes("<strong>Ceremony:</strong>"));
  assert.ok(!html.includes("<strong>Reception:</strong>"));
});

test("dress code follows the invite role", () => {
  const guest = renderConfirmationEmail(ctx(), "new").html;
  assert.ok(guest.includes("semi-formal"));
  assert.ok(!guest.includes("Barong Tagalog"));

  const sponsor = renderConfirmationEmail(ctx({ party: { role: "sponsor" } }), "new").html;
  assert.ok(sponsor.includes("Barong Tagalog"));
  assert.ok(!sponsor.includes("semi-formal"));
});

test("no deadline: footer invites updates any time", () => {
  const { html } = renderConfirmationEmail(ctx({ wedding: { rsvpDeadline: "" } }), "new");
  assert.ok(html.includes("you can update your RSVP any time"));
});

test("not attending confirmation is short and has no event details", () => {
  const { subject, html } = renderConfirmationEmail(
    ctx({ party: { attending: false, additionalGuests: [] } }),
    "new"
  );
  assert.equal(subject, "Thank you for letting us know — Alex & Jamie");
  assert.ok(html.includes("Ana Cruz"));
  assert.ok(!html.includes("Peninsula"));
  assert.ok(!html.includes("Dress Code"));
  assert.ok(html.includes("?page=rsvp"));
});

test("updated RSVP subject, both attending and not attending", () => {
  const attending = renderConfirmationEmail(ctx(), "updated");
  assert.equal(attending.subject, "Your RSVP has been updated — Alex & Jamie");
  assert.ok(attending.html.includes("Peninsula"));

  const declined = renderConfirmationEmail(
    ctx({ party: { attending: false, additionalGuests: [] } }),
    "updated"
  );
  assert.equal(declined.subject, "Your RSVP has been updated — Alex & Jamie");
  assert.ok(!declined.html.includes("Peninsula"));
});

test("guest-supplied text is escaped", () => {
  const { html } = renderConfirmationEmail(
    ctx({ party: { inviteName: "<script>alert(1)</script>", additionalGuests: ["<img src=x>"] } }),
    "new"
  );
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<img src=x>"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm --prefix functions run build`
Expected: FAIL with `Cannot find module './templates'`.

- [ ] **Step 3: Implement `templates.ts`**

Create `functions/src/email/templates.ts`:

```ts
import { escapeHtml } from "./escape";
import type { EmailContext, EmailParty, EmailWedding, InviteRole, RenderedEmail } from "./types";

// Event copy in this file mirrors the website. Keep it in sync with:
//   app/src/components/wedding/DressCode.tsx   (dress code, colour swatches)
//   app/src/components/wedding/GoodToKnow.tsx  (unplugged ceremony)
//   app/src/components/wedding/WeddingRsvp.tsx (arrival times)

const EVENT_TIME_ZONE = "Asia/Manila";

interface Swatch {
  hex: string;
  name: string;
}

const SPONSOR_COLORS: Swatch[] = [
  { hex: "#F7E7CE", name: "Champagne" },
  { hex: "#FDFBD4", name: "Cream" },
  { hex: "#E1CFA9", name: "Sand" },
  { hex: "#CEB4A1", name: "Taupe" },
];

const GUEST_COLORS: Swatch[] = [
  { hex: "#898989", name: "Gray" },
  { hex: "#CF7958", name: "Terracotta" },
  { hex: "#61243E", name: "Burgundy" },
  { hex: "#9DBE90", name: "Sage green" },
  { hex: "#E9DAC3", name: "Sand" },
];

function formatDate(date: Date | null): string {
  if (!date) return "To be announced";
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: EVENT_TIME_ZONE,
  });
}

function formatTime(date: Date | null): string | null {
  if (!date) return null;
  // Some ICU versions put a narrow no-break space before AM/PM; use a plain space.
  return date
    .toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: EVENT_TIME_ZONE,
    })
    .replace(/\u202f/g, " ");
}

/** Deadline is stored as "YYYY-MM-DD"; format in UTC so the day never shifts. */
function formatDeadline(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return new Date(Date.UTC(+match[1], +match[2] - 1, +match[3])).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function layout(heading: string, body: string): string {
  return `
    <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
      <h1 style="color: #8B4513; text-align: center;">${escapeHtml(heading)}</h1>
      ${body}
    </div>
  `;
}

function panel(title: string | null, inner: string, background = "#FDF5E6"): string {
  return `
    <div style="background: ${background}; padding: 20px; border-radius: 8px; margin: 20px 0;">
      ${title ? `<h3 style="color: #8B4513; margin-top: 0;">${escapeHtml(title)}</h3>` : ""}
      ${inner}
    </div>
  `;
}

function partySection(party: EmailParty): string {
  const names = [
    party.inviteName,
    ...party.additionalGuests.map((name, i) => name.trim() || `Guest ${i + 2}`),
  ];
  const seats = party.reservedSeats === 1 ? "seat" : "seats";
  return panel(
    "Your Party",
    `<ul style="margin: 0 0 8px; padding-left: 20px;">${names
      .map((name) => `<li>${escapeHtml(name)}</li>`)
      .join("")}</ul>
     <p style="margin: 0; color: #666;">${names.length} of ${party.reservedSeats} ${seats} reserved</p>`
  );
}

function mapLink(name: string, address?: string): string {
  const query = [name, address].filter(Boolean).join(", ");
  const href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  return `<a href="${escapeHtml(href)}" style="color: #8B4513;">View on map</a>`;
}

function placeBlock(label: string, name: string, address?: string): string {
  if (!name && !address) return "";
  return `<p style="margin: 12px 0 0;"><strong>${label}:</strong> ${escapeHtml(name)}${
    address ? `<br>${escapeHtml(address)}` : ""
  }<br>${mapLink(name, address)}</p>`;
}

function whenAndWhereSection(wedding: EmailWedding): string {
  const time = formatTime(wedding.date);
  const places = wedding.ceremonyVenue
    ? [
        placeBlock("Ceremony", wedding.ceremonyVenue, wedding.ceremonyAddress),
        placeBlock("Reception", wedding.venue, wedding.venueAddress),
      ]
    : [placeBlock("Venue", wedding.venue, wedding.venueAddress)];
  return panel(
    "When & Where",
    `<p style="margin: 0;"><strong>${escapeHtml(formatDate(wedding.date))}</strong>${
      time ? ` at ${escapeHtml(time)}` : ""
    }</p>${places.join("")}`,
    "#F5F5DC"
  );
}

function arrivalSection(): string {
  return panel(
    "Arrival",
    `<p style="margin: 0;">The ceremony begins promptly at <strong>3:00 pm</strong>. Please arrive by <strong>2:00 pm</strong> so you have time to settle in.</p>`
  );
}

function swatchRow(colors: Swatch[]): string {
  return `<table role="presentation" style="margin: 12px 0;"><tr>${colors
    .map(
      (color) =>
        `<td style="text-align: center; padding: 0 8px;"><div style="width: 32px; height: 32px; border-radius: 16px; background: ${color.hex}; border: 1px solid #ddd; margin: 0 auto;"></div><div style="font-size: 12px; color: #666;">${escapeHtml(color.name)}</div></td>`
    )
    .join("")}</tr></table>`;
}

function dressCodeSection(role: InviteRole): string {
  if (role === "sponsor") {
    return panel(
      "Dress Code",
      `<p style="margin: 0 0 8px;"><em>Gentlemen:</em> Barong Tagalog with Black Trousers</p>
       <p style="margin: 0;"><em>Ladies:</em> Long Gown in any of the following solid colours</p>
       ${swatchRow(SPONSOR_COLORS)}`
    );
  }
  return panel(
    "Dress Code",
    `<p style="margin: 0;">We kindly encourage our guests to wear <strong>semi-formal</strong> attire in the following colour palette.</p>
     ${swatchRow(GUEST_COLORS)}
     <p style="margin: 0; font-style: italic;">To maintain the elegance of our celebration, we kindly request that guests refrain from wearing casual wear. Strictly no shorts, denim/jeans, tshirts, sneakers or slippers.</p>`
  );
}

function unpluggedSection(): string {
  return panel(
    "Unplugged Ceremony",
    `<p style="margin: 0;">We have invited a team to help us capture this day so please be present with us and keep your phones/cameras away just until we say ‘I do’.</p>`
  );
}

function changeRsvpFooter(wedding: EmailWedding, siteUrl: string): string {
  const deadline = formatDeadline(wedding.rsvpDeadline);
  const link = `${siteUrl.replace(/\/+$/, "")}/?page=rsvp`;
  const lead = deadline
    ? `If your plans change, please update your RSVP by ${escapeHtml(deadline)}.`
    : "If your plans change, you can update your RSVP any time.";
  return `<p style="color: #666; font-size: 14px; margin-top: 20px;">${lead} <a href="${escapeHtml(
    link
  )}" style="color: #8B4513;">Change your RSVP</a> by searching for your name again.</p>`;
}

export function renderConfirmationEmail(ctx: EmailContext, kind: "new" | "updated"): RenderedEmail {
  const { wedding, party, siteUrl } = ctx;
  const couple = wedding.coupleNames;
  const greeting = `<p>Dear ${escapeHtml(party.inviteName)},</p>`;

  const subject =
    kind === "updated"
      ? `Your RSVP has been updated — ${couple}`
      : party.attending
        ? `You're confirmed — ${couple}'s Wedding`
        : `Thank you for letting us know — ${couple}`;

  if (!party.attending) {
    const heading = kind === "updated" ? "RSVP updated" : "Thank you for letting us know";
    const intro =
      kind === "updated"
        ? `Your RSVP for ${escapeHtml(couple)}'s wedding has been updated: you will not be attending.`
        : `We're sorry you can't make it to ${escapeHtml(couple)}'s wedding, but we appreciate you telling us. You'll be in our hearts that day.`;
    return {
      subject,
      html: layout(heading, `${greeting}<p>${intro}</p>${changeRsvpFooter(wedding, siteUrl)}`),
    };
  }

  const heading = kind === "updated" ? "RSVP updated" : "You're confirmed!";
  const intro =
    kind === "updated"
      ? `Your RSVP for ${escapeHtml(couple)}'s wedding has been updated. Here are your latest details.`
      : `We can't wait to celebrate with you at ${escapeHtml(couple)}'s wedding. Here is your RSVP and everything you need to know.`;

  return {
    subject,
    html: layout(
      heading,
      [
        greeting,
        `<p>${intro}</p>`,
        partySection(party),
        whenAndWhereSection(wedding),
        arrivalSection(),
        dressCodeSection(party.role),
        unpluggedSection(),
        changeRsvpFooter(wedding, siteUrl),
      ].join("")
    ),
  };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm --prefix functions run build && node --test functions/lib/email/templates.test.js`
Expected: `# pass 8`, `# fail 0`.

- [ ] **Step 5: Commit**

```bash
git add functions/src/email/templates.ts functions/src/email/templates.test.ts
git commit -m "feat(functions): confirmation and updated-RSVP email templates"
```

---

### Task 3: Reminder and couple-notification templates

**Files:**
- Modify: `functions/src/email/templates.ts` (append exports; reuses Task 2 helpers)
- Modify: `functions/src/email/templates.test.ts` (append tests; update the import line)

**Interfaces:**
- Consumes: Task 2 helpers in the same file, `EmailContext`, `RenderedEmail`.
- Produces: `renderReminderEmail(ctx: EmailContext): RenderedEmail`; `interface CoupleNotice { inviteName: string; attending: boolean; additionalAttending: number; email?: string; phone?: string; isUpdate: boolean }`; `renderCoupleNotificationEmail(notice: CoupleNotice): RenderedEmail`.

- [ ] **Step 1: Write the failing tests**

In `functions/src/email/templates.test.ts`, change the import line to:

```ts
import { renderConfirmationEmail, renderCoupleNotificationEmail, renderReminderEmail } from "./templates";
```

Append:

```ts
test("reminder: subject, party, event details, reply footer", () => {
  const { subject, html } = renderReminderEmail(ctx());
  assert.equal(subject, "One week to go — Alex & Jamie's Wedding");
  assert.ok(html.includes("Ana Cruz"));
  assert.ok(html.includes("Saturday, October 16, 2027"));
  assert.ok(html.includes("<strong>Ceremony:</strong>"));
  assert.ok(html.includes("2:00 pm"));
  assert.ok(html.includes("semi-formal"));
  assert.ok(html.includes("reply to this email"));
});

test("reminder: sponsors get the sponsor dress code", () => {
  const { html } = renderReminderEmail(ctx({ party: { role: "sponsor" } }));
  assert.ok(html.includes("Barong Tagalog"));
  assert.ok(!html.includes("semi-formal"));
});

test("reminder: guest text is escaped", () => {
  const { html } = renderReminderEmail(ctx({ party: { inviteName: "<b>Ana</b>" } }));
  assert.ok(!html.includes("<b>Ana</b>"));
  assert.ok(html.includes("&lt;b&gt;Ana&lt;/b&gt;"));
});

test("couple notification: new attending RSVP", () => {
  const { subject, html } = renderCoupleNotificationEmail({
    inviteName: "Ana Cruz",
    attending: true,
    additionalAttending: 2,
    email: "ana@example.com",
    phone: "+639171234567",
    isUpdate: false,
  });
  assert.equal(subject, "New RSVP: Ana Cruz");
  assert.ok(html.includes("will be attending with 2 additional guest(s)"));
  assert.ok(html.includes("ana@example.com"));
  assert.ok(html.includes("+639171234567"));
});

test("couple notification: updated, not attending, no contact details", () => {
  const { subject, html } = renderCoupleNotificationEmail({
    inviteName: "Ana Cruz",
    attending: false,
    additionalAttending: 0,
    isUpdate: true,
  });
  assert.equal(subject, "Updated RSVP: Ana Cruz");
  assert.ok(html.includes("will not be able to attend"));
  assert.ok(!html.includes("Email:"));
  assert.ok(!html.includes("Phone:"));
});

test("couple notification: contact details are escaped", () => {
  const { html } = renderCoupleNotificationEmail({
    inviteName: "A<b>",
    attending: true,
    additionalAttending: 0,
    email: "a<i>@x.com",
    isUpdate: false,
  });
  assert.ok(!html.includes("<i>"));
  assert.ok(html.includes("a&lt;i&gt;@x.com"));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm --prefix functions run build`
Expected: FAIL with `Module './templates' has no exported member 'renderReminderEmail'` (and `renderCoupleNotificationEmail`).

- [ ] **Step 3: Append the implementation to `templates.ts`**

```ts
export function renderReminderEmail(ctx: EmailContext): RenderedEmail {
  const { wedding, party } = ctx;
  const couple = wedding.coupleNames;
  const footer = `<p style="color: #666; font-size: 14px; margin-top: 20px;">If your plans have changed, please reply to this email to let us know.</p>`;

  return {
    subject: `One week to go — ${couple}'s Wedding`,
    html: layout(
      "One week to go!",
      [
        `<p>Dear ${escapeHtml(party.inviteName)},</p>`,
        `<p>${escapeHtml(couple)}'s wedding is almost here, and we can't wait to celebrate with you. A few reminders before the big day.</p>`,
        partySection(party),
        whenAndWhereSection(wedding),
        arrivalSection(),
        dressCodeSection(party.role),
        unpluggedSection(),
        footer,
      ].join("")
    ),
  };
}

export interface CoupleNotice {
  inviteName: string;
  attending: boolean;
  /** Attending additional guests, excluding the invitee. */
  additionalAttending: number;
  email?: string;
  phone?: string;
  isUpdate: boolean;
}

export function renderCoupleNotificationEmail(notice: CoupleNotice): RenderedEmail {
  const status = notice.attending
    ? `will be attending${
        notice.additionalAttending > 0
          ? ` with ${notice.additionalAttending} additional guest(s)`
          : ""
      }`
    : "will not be able to attend";

  const details = [
    `<p style="margin: 0 0 8px;"><strong>${escapeHtml(notice.inviteName)}</strong> ${status}.</p>`,
    notice.email ? `<p style="margin: 0 0 8px;"><strong>Email:</strong> ${escapeHtml(notice.email)}</p>` : "",
    notice.phone ? `<p style="margin: 0;"><strong>Phone:</strong> ${escapeHtml(notice.phone)}</p>` : "",
  ].join("");

  return {
    subject: `${notice.isUpdate ? "Updated RSVP" : "New RSVP"}: ${notice.inviteName}`,
    html: layout(
      notice.isUpdate ? "RSVP Updated" : "New RSVP Received!",
      `${panel(null, details)}<p style="color: #666; font-size: 14px;">Log in to your admin dashboard to view all RSVPs.</p>`
    ),
  };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm --prefix functions run build && node --test functions/lib/email/templates.test.js`
Expected: `# pass 14`, `# fail 0`.

- [ ] **Step 5: Commit**

```bash
git add functions/src/email/templates.ts functions/src/email/templates.test.ts
git commit -m "feat(functions): reminder and couple-notification email templates"
```

---

### Task 4: Reminder selection logic

**Files:**
- Create: `functions/src/email/reminders.ts`
- Test: `functions/src/email/reminders.test.ts`

**Interfaces:**
- Produces: `REMINDER_LEAD_MS`, `REMINDER_COOLDOWN_MS`; `isReminderDue(weddingDate: Date | null, now: Date): boolean`; `interface ReminderCandidate { id: string; primaryAttending: boolean; email?: string; reminderSentAt: Date | null; lastActivityAt: Date }`; `selectReminderRecipients<T extends ReminderCandidate>(candidates: T[], now: Date): T[]`.

- [ ] **Step 1: Write the failing tests**

Create `functions/src/email/reminders.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { isReminderDue, selectReminderRecipients, type ReminderCandidate } from "./reminders";

const HOUR = 60 * 60 * 1000;
const weddingDate = new Date("2027-10-16T07:00:00Z"); // 3:00 pm Manila
const windowStart = new Date("2027-10-09T07:00:00Z"); // exactly 7 days before

test("isReminderDue: window boundaries", () => {
  assert.equal(isReminderDue(weddingDate, new Date(windowStart.getTime() - 1)), false);
  assert.equal(isReminderDue(weddingDate, windowStart), true);
  assert.equal(isReminderDue(weddingDate, new Date("2027-10-13T00:00:00Z")), true);
  assert.equal(isReminderDue(weddingDate, new Date(weddingDate.getTime() - 1)), true);
  assert.equal(isReminderDue(weddingDate, weddingDate), false);
  assert.equal(isReminderDue(weddingDate, new Date("2027-10-17T00:00:00Z")), false);
});

test("isReminderDue: no date means no reminder", () => {
  assert.equal(isReminderDue(null, new Date("2027-10-13T00:00:00Z")), false);
});

const now = new Date("2027-10-10T00:00:00Z");

function candidate(overrides: Partial<ReminderCandidate> = {}): ReminderCandidate {
  return {
    id: "r1",
    primaryAttending: true,
    email: "ana@example.com",
    reminderSentAt: null,
    lastActivityAt: new Date(now.getTime() - 72 * HOUR),
    ...overrides,
  };
}

test("selects an attending RSVP with an email and old activity", () => {
  assert.deepEqual(selectReminderRecipients([candidate()], now).map((c) => c.id), ["r1"]);
});

test("excludes not attending, missing email, empty email, and already reminded", () => {
  const list = [
    candidate({ id: "declined", primaryAttending: false }),
    candidate({ id: "noemail", email: undefined }),
    candidate({ id: "empty", email: "" }),
    candidate({ id: "sent", reminderSentAt: new Date("2027-10-09T09:00:00Z") }),
    candidate({ id: "ok" }),
  ];
  assert.deepEqual(selectReminderRecipients(list, now).map((c) => c.id), ["ok"]);
});

test("48-hour cooldown after the last activity is strict", () => {
  const list = [
    candidate({ id: "recent", lastActivityAt: new Date(now.getTime() - 47 * HOUR) }),
    candidate({ id: "exactly48", lastActivityAt: new Date(now.getTime() - 48 * HOUR) }),
    candidate({ id: "just-over", lastActivityAt: new Date(now.getTime() - 48 * HOUR - 1) }),
  ];
  assert.deepEqual(selectReminderRecipients(list, now).map((c) => c.id), ["just-over"]);
});

test("preserves extra fields on the candidates it returns", () => {
  const [picked] = selectReminderRecipients([{ ...candidate(), extra: 42 }], now);
  assert.equal(picked.extra, 42);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm --prefix functions run build`
Expected: FAIL with `Cannot find module './reminders'`.

- [ ] **Step 3: Implement `reminders.ts`**

Create `functions/src/email/reminders.ts`:

```ts
export const REMINDER_LEAD_MS = 7 * 24 * 60 * 60 * 1000;
export const REMINDER_COOLDOWN_MS = 48 * 60 * 60 * 1000;

/** True from 7 days before the wedding until the wedding starts. */
export function isReminderDue(weddingDate: Date | null, now: Date): boolean {
  if (!weddingDate) return false;
  const start = weddingDate.getTime();
  const current = now.getTime();
  return current < start && current >= start - REMINDER_LEAD_MS;
}

export interface ReminderCandidate {
  id: string;
  primaryAttending: boolean;
  email?: string;
  reminderSentAt: Date | null;
  /** Latest of the RSVP's updatedAt / createdAt. */
  lastActivityAt: Date;
}

/**
 * RSVPs that should get the reminder: attending, with an email, not yet
 * reminded, and not confirmed or edited within the last 48 hours.
 */
export function selectReminderRecipients<T extends ReminderCandidate>(
  candidates: T[],
  now: Date
): T[] {
  return candidates.filter(
    (c) =>
      c.primaryAttending &&
      Boolean(c.email) &&
      c.reminderSentAt === null &&
      now.getTime() - c.lastActivityAt.getTime() > REMINDER_COOLDOWN_MS
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm --prefix functions run build && node --test functions/lib/email/reminders.test.js`
Expected: `# pass 5`, `# fail 0`.

- [ ] **Step 5: Commit**

```bash
git add functions/src/email/reminders.ts functions/src/email/reminders.test.ts
git commit -m "feat(functions): wedding reminder selection logic"
```

---

### Task 5: Mappers, config params, Gmail sender

**Files:**
- Create: `functions/src/email/mappers.ts`, `functions/src/email/config.ts`, `functions/src/email/send.ts`
- Test: `functions/src/email/mappers.test.ts`, `functions/src/email/send.test.ts`

**Interfaces:**
- Consumes: `EmailWedding`, `InviteRole` (Task 1).
- Produces:
  - `interface WeddingLike { coupleNames: string; date?: { toDate(): Date } | null; venue?: string; venueAddress?: string; ceremonyVenue?: string; ceremonyAddress?: string; rsvpDeadline?: string }`
  - `toEmailWedding(w: WeddingLike): EmailWedding`; `resolveInviteRole(role: unknown): InviteRole`
  - `gmailUser`, `gmailAppPassword`, `siteUrl` (from `config.ts`)
  - `interface OutgoingEmail { to: string; subject: string; html: string; fromName: string; replyTo?: string[] }`
  - `buildMailOptions(msg: OutgoingEmail, fromAddress: string): Mail.Options`
  - `sendEmail(msg: OutgoingEmail): Promise<boolean>` (true only when SMTP accepted the message)

- [ ] **Step 1: Write the failing tests**

Create `functions/src/email/mappers.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveInviteRole, toEmailWedding } from "./mappers";

test("toEmailWedding converts the Timestamp-like date and fills defaults", () => {
  const when = new Date("2027-10-16T07:00:00Z");
  const result = toEmailWedding({
    coupleNames: "Alex & Jamie",
    date: { toDate: () => when },
    venue: "The Peninsula Manila",
    rsvpDeadline: "2026-12-20",
  });
  assert.deepEqual(result, {
    coupleNames: "Alex & Jamie",
    date: when,
    venue: "The Peninsula Manila",
    venueAddress: "",
    ceremonyVenue: undefined,
    ceremonyAddress: undefined,
    rsvpDeadline: "2026-12-20",
  });
});

test("toEmailWedding handles a missing date and deadline", () => {
  const result = toEmailWedding({ coupleNames: "A & B", date: null });
  assert.equal(result.date, null);
  assert.equal(result.rsvpDeadline, "");
  assert.equal(result.venue, "");
});

test("resolveInviteRole defaults to guest", () => {
  assert.equal(resolveInviteRole("sponsor"), "sponsor");
  assert.equal(resolveInviteRole("guest"), "guest");
  assert.equal(resolveInviteRole(undefined), "guest");
  assert.equal(resolveInviteRole("anything"), "guest");
});
```

Create `functions/src/email/send.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMailOptions } from "./send";

test("buildMailOptions sets From name/address and Reply-To", () => {
  const options = buildMailOptions(
    {
      to: "ana@example.com",
      subject: "Hi",
      html: "<p>Hi</p>",
      fromName: "Alex & Jamie",
      replyTo: ["a@x.com", "b@x.com"],
    },
    "sender@gmail.com"
  );
  assert.deepEqual(options, {
    from: { name: "Alex & Jamie", address: "sender@gmail.com" },
    to: "ana@example.com",
    subject: "Hi",
    html: "<p>Hi</p>",
    replyTo: ["a@x.com", "b@x.com"],
  });
});

test("buildMailOptions omits Reply-To when none is given", () => {
  const base = { to: "t@x.com", subject: "S", html: "H", fromName: "N" };
  assert.ok(!("replyTo" in buildMailOptions(base, "sender@gmail.com")));
  assert.ok(!("replyTo" in buildMailOptions({ ...base, replyTo: [] }, "sender@gmail.com")));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm --prefix functions run build`
Expected: FAIL with `Cannot find module './mappers'` and `Cannot find module './send'`.

- [ ] **Step 3: Implement `mappers.ts`**

Create `functions/src/email/mappers.ts`:

```ts
import type { EmailWedding, InviteRole } from "./types";

/** Structural shape of the wedding document; avoids a firebase-admin dependency. */
export interface WeddingLike {
  coupleNames: string;
  date?: { toDate(): Date } | null;
  venue?: string;
  venueAddress?: string;
  ceremonyVenue?: string;
  ceremonyAddress?: string;
  rsvpDeadline?: string;
}

export function toEmailWedding(wedding: WeddingLike): EmailWedding {
  return {
    coupleNames: wedding.coupleNames,
    date: wedding.date ? wedding.date.toDate() : null,
    venue: wedding.venue || "",
    venueAddress: wedding.venueAddress || "",
    ceremonyVenue: wedding.ceremonyVenue || undefined,
    ceremonyAddress: wedding.ceremonyAddress || undefined,
    rsvpDeadline: wedding.rsvpDeadline || "",
  };
}

/** Invites created before roles existed have no `role`; they are guests. */
export function resolveInviteRole(role: unknown): InviteRole {
  return role === "sponsor" ? "sponsor" : "guest";
}
```

- [ ] **Step 4: Implement `config.ts` and `send.ts`**

Create `functions/src/email/config.ts`:

```ts
import { defineSecret, defineString } from "firebase-functions/params";

/** Gmail address that sends the emails. Empty disables email sending. */
export const gmailUser = defineString("GMAIL_USER", { default: "" });

/** Google app password for `gmailUser` (requires 2-step verification). */
export const gmailAppPassword = defineSecret("GMAIL_APP_PASSWORD");

/** Public site address, used for the "Change your RSVP" link. */
export const siteUrl = defineString("SITE_URL", {
  default: "https://your-firebase-project-id.web.app",
});
```

Create `functions/src/email/send.ts`:

```ts
import nodemailer from "nodemailer";
import type Mail from "nodemailer/lib/mailer";
import { gmailAppPassword, gmailUser } from "./config";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  /** Display name shown in the From header (the couple's names). */
  fromName: string;
  replyTo?: string[];
}

export function buildMailOptions(msg: OutgoingEmail, fromAddress: string): Mail.Options {
  return {
    from: { name: msg.fromName, address: fromAddress },
    to: msg.to,
    subject: msg.subject,
    html: msg.html,
    ...(msg.replyTo && msg.replyTo.length > 0 ? { replyTo: msg.replyTo } : {}),
  };
}

/** Returns true only when Gmail accepted the message. Never throws. */
export async function sendEmail(msg: OutgoingEmail): Promise<boolean> {
  const user = gmailUser.value();
  const pass = gmailAppPassword.value();
  if (!user || !pass) {
    console.log("Gmail not configured, skipping email:", { to: msg.to, subject: msg.subject });
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
    });
    await transporter.sendMail(buildMailOptions(msg, user));
    console.log("Email sent successfully to:", msg.to);
    return true;
  } catch (error) {
    console.error("Failed to send email:", { to: msg.to, subject: msg.subject, error });
    return false;
  }
}
```

- [ ] **Step 5: Run the full suite**

Run: `npm --prefix functions test`
Expected: build succeeds; `# pass 27` (3 escape + 14 templates + 5 reminders + 3 mappers + 2 send), `# fail 0`.

- [ ] **Step 6: Commit**

```bash
git add functions/src/email/mappers.ts functions/src/email/mappers.test.ts functions/src/email/config.ts functions/src/email/send.ts functions/src/email/send.test.ts
git commit -m "feat(functions): gmail sender, config params, wedding mappers"
```

---

### Task 6: Wire emails into `submitInviteRsvp`; fix the duplicate legacy trigger

**Files:**
- Modify: `functions/src/index.ts`

**Interfaces:**
- Consumes: `renderConfirmationEmail`, `renderCoupleNotificationEmail` (Tasks 2–3), `toEmailWedding`, `resolveInviteRole` (Task 5), `sendEmail`, `gmailAppPassword`, `siteUrl` (Task 5).
- Produces: nothing new for later tasks except that `index.ts` no longer defines `sendEmail`, `resendApiKey`, `resolveInviteRole` or `InviteRole`.

This task has no new unit test (it is Firebase wiring). Verification is the TypeScript build plus the existing suite; behavior is verified manually in Task 8.

- [ ] **Step 1: Replace the imports and the old sender**

At the top of `functions/src/index.ts`, replace:

```ts
import { defineString } from "firebase-functions/params";
import { Resend } from "resend";
```

with:

```ts
import { renderConfirmationEmail, renderCoupleNotificationEmail } from "./email/templates";
import { toEmailWedding, resolveInviteRole } from "./email/mappers";
import { sendEmail } from "./email/send";
import { gmailAppPassword, siteUrl } from "./email/config";
import type { InviteRole } from "./email/types";
```

Delete the line `const resendApiKey = defineString("RESEND_API_KEY", { default: "" });`.

Delete the whole local `async function sendEmail(to: string, subject: string, html: string): Promise<boolean> { ... }` (the block that reads `resendApiKey.value()` and calls `new Resend(apiKey)`).

Delete these now-duplicated lines near the invite section:

```ts
type InviteRole = "guest" | "sponsor";

/** Invites created before roles existed have no `role`; they are guests. */
function resolveInviteRole(role: unknown): InviteRole {
  return role === "sponsor" ? "sponsor" : "guest";
}
```

Keep `parseInviteRole` (it still uses `InviteRole`).

- [ ] **Step 2: Update the legacy `onRsvpCreated` trigger**

Change the trigger declaration from:

```ts
export const onRsvpCreated = onDocumentCreated(
  "weddings/{weddingId}/rsvps/{rsvpId}",
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;

    const rsvp = snapshot.data() as RsvpData;
```

to:

```ts
export const onRsvpCreated = onDocumentCreated(
  { document: "weddings/{weddingId}/rsvps/{rsvpId}", secrets: [gmailAppPassword] },
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;

    // Invite-style RSVPs send their own emails from submitInviteRsvp.
    if ((snapshot.data() as { inviteId?: string }).inviteId) return;

    const rsvp = snapshot.data() as RsvpData;
```

In the same function, replace the two legacy sends:

```ts
    await sendEmail(
      rsvp.email,
      `RSVP Confirmation - ${wedding.coupleNames}'s Wedding`,
      guestConfirmHtml
    );
```

with:

```ts
    await sendEmail({
      to: rsvp.email,
      subject: `RSVP Confirmation - ${wedding.coupleNames}'s Wedding`,
      html: guestConfirmHtml,
      fromName: wedding.coupleNames,
      replyTo: wedding.ownerEmails || [],
    });
```

and

```ts
    for (const ownerEmail of wedding.ownerEmails || []) {
      await sendEmail(ownerEmail, `New RSVP: ${rsvp.name}`, coupleNotifyHtml);
    }
```

with:

```ts
    for (const ownerEmail of wedding.ownerEmails || []) {
      await sendEmail({
        to: ownerEmail,
        subject: `New RSVP: ${rsvp.name}`,
        html: coupleNotifyHtml,
        fromName: wedding.coupleNames,
      });
    }
```

- [ ] **Step 3: Update `submitInviteRsvp`**

Change the declaration from `export const submitInviteRsvp = onCall<SubmitInviteRsvpRequest>(async (request) => {` to:

```ts
export const submitInviteRsvp = onCall<SubmitInviteRsvpRequest>(
  { secrets: [gmailAppPassword] },
  async (request) => {
```

and close it by changing the function's final `});` (the one after `return { success: true, rsvpId };`) to `}\n);`. Re-indentation is not required.

Immediately after the `existingRsvpSnapshot` query (the `.where("inviteId", "==", inviteId).limit(1).get();` statement), add:

```ts
  const isUpdate = !existingRsvpSnapshot.empty;
```

Delete everything from the line `  if (email) {` (the block beginning `const attendingCount = primaryAttending`) down to and including the owner-notification loop:

```ts
  for (const ownerEmail of wedding.ownerEmails || []) {
    await sendEmail(ownerEmail, `New RSVP: ${invite.name}`, coupleNotifyHtml);
  }
```

(this removes the old `guestConfirmHtml`, `attendingText`, `coupleNotifyHtml` and both send loops), and put this in its place, directly before `return { success: true, rsvpId };`:

```ts
  const attendingGuests = primaryAttending ? validGuests.filter((g) => g.attending) : [];

  if (email) {
    const rendered = renderConfirmationEmail(
      {
        wedding: toEmailWedding(wedding),
        party: {
          inviteName: invite.name,
          role: resolveInviteRole(invite.role),
          reservedSeats: invite.reservedSeats,
          attending: primaryAttending,
          additionalGuests: attendingGuests.map((g) => g.name.trim()),
        },
        siteUrl: siteUrl.value(),
      },
      isUpdate ? "updated" : "new"
    );
    await sendEmail({
      to: email,
      ...rendered,
      fromName: wedding.coupleNames,
      replyTo: wedding.ownerEmails || [],
    });
  }

  const coupleNotice = renderCoupleNotificationEmail({
    inviteName: invite.name,
    attending: primaryAttending,
    additionalAttending: attendingGuests.length,
    email,
    phone,
    isUpdate,
  });
  for (const ownerEmail of wedding.ownerEmails || []) {
    await sendEmail({
      to: ownerEmail,
      ...coupleNotice,
      fromName: wedding.coupleNames,
    });
  }
```

- [ ] **Step 4: Build and run the suite**

Run: `npm --prefix functions test`
Expected: TypeScript build succeeds with no errors (no `noUnusedLocals` complaints), `# pass 27`, `# fail 0`.

If the build reports `'formatDate' is declared but its value is never read`, `formatDate` is no longer used: it still is by `onRsvpCreated` (`formatDate(wedding.date)`); if that error appears, you deleted too much, restore that legacy HTML.

- [ ] **Step 5: Confirm no Resend references remain in source**

Run: `rg -n "resend|Resend" functions/src`
Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add functions/src/index.ts
git commit -m "feat(functions): send rich RSVP emails via Gmail; stop duplicate legacy emails"
```

---

### Task 7: Scheduled wedding reminder job

**Files:**
- Create: `functions/src/reminder-job.ts`
- Modify: `functions/src/index.ts`

**Interfaces:**
- Consumes: `isReminderDue`, `selectReminderRecipients`, `ReminderCandidate` (Task 4), `renderReminderEmail` (Task 3), `toEmailWedding`, `resolveInviteRole`, `WeddingLike` (Task 5), `sendEmail` (Task 5), `InviteRole` (Task 1).
- Produces: `runReminders(db: admin.firestore.Firestore, now: Date, siteUrl: string): Promise<number>` (count of reminders sent); exported Cloud Function `sendWeddingReminders`.

Firestore-bound code is verified by build here and manually in Task 8; the selection rules it relies on are unit tested in Task 4.

- [ ] **Step 1: Create `reminder-job.ts`**

Create `functions/src/reminder-job.ts`:

```ts
import * as admin from "firebase-admin";
import { renderReminderEmail } from "./email/templates";
import { isReminderDue, selectReminderRecipients } from "./email/reminders";
import type { ReminderCandidate } from "./email/reminders";
import { resolveInviteRole, toEmailWedding } from "./email/mappers";
import type { WeddingLike } from "./email/mappers";
import { sendEmail } from "./email/send";
import type { InviteRole } from "./email/types";

interface RsvpCandidate extends ReminderCandidate {
  ref: admin.firestore.DocumentReference;
  inviteId: string | undefined;
  inviteName: string;
  additionalGuests: string[];
}

function toDate(value: unknown): Date | null {
  return value instanceof admin.firestore.Timestamp ? value.toDate() : null;
}

async function remindWedding(
  db: admin.firestore.Firestore,
  weddingDoc: admin.firestore.QueryDocumentSnapshot,
  now: Date,
  siteUrl: string
): Promise<number> {
  const data = weddingDoc.data();
  const wedding = toEmailWedding(data as WeddingLike);
  if (!isReminderDue(wedding.date, now)) return 0;

  const [rsvpsSnapshot, invitesSnapshot] = await Promise.all([
    db.collection(`weddings/${weddingDoc.id}/rsvps`).get(),
    db.collection(`weddings/${weddingDoc.id}/invites`).get(),
  ]);

  const inviteById = new Map<string, { role: InviteRole; reservedSeats: number }>();
  invitesSnapshot.forEach((doc) => {
    const invite = doc.data();
    inviteById.set(doc.id, {
      role: resolveInviteRole(invite.role),
      reservedSeats: invite.reservedSeats,
    });
  });

  const candidates: RsvpCandidate[] = rsvpsSnapshot.docs.map((doc) => {
    const rsvp = doc.data();
    const guests: Array<{ name?: string; attending?: boolean }> = rsvp.additionalGuests || [];
    return {
      id: doc.id,
      ref: doc.ref,
      primaryAttending: rsvp.primaryAttending === true,
      email: typeof rsvp.email === "string" ? rsvp.email : undefined,
      reminderSentAt: toDate(rsvp.reminderSentAt),
      lastActivityAt: toDate(rsvp.updatedAt) ?? toDate(rsvp.createdAt) ?? new Date(0),
      inviteId: typeof rsvp.inviteId === "string" ? rsvp.inviteId : undefined,
      inviteName: rsvp.primaryName || "Guest",
      additionalGuests: guests.filter((g) => g.attending).map((g) => g.name ?? ""),
    };
  });

  const replyTo: string[] = data.ownerEmails || [];
  let sent = 0;

  for (const candidate of selectReminderRecipients(candidates, now)) {
    if (!candidate.email) continue;
    try {
      const invite = candidate.inviteId ? inviteById.get(candidate.inviteId) : undefined;
      const rendered = renderReminderEmail({
        wedding,
        party: {
          inviteName: candidate.inviteName,
          role: invite?.role ?? "guest",
          reservedSeats: invite?.reservedSeats ?? 1 + candidate.additionalGuests.length,
          attending: true,
          additionalGuests: candidate.additionalGuests,
        },
        siteUrl,
      });
      const delivered = await sendEmail({
        to: candidate.email,
        ...rendered,
        fromName: wedding.coupleNames,
        replyTo,
      });
      if (delivered) {
        await candidate.ref.update({ reminderSentAt: admin.firestore.Timestamp.now() });
        sent += 1;
      }
    } catch (error) {
      console.error("Reminder failed for RSVP:", { weddingId: weddingDoc.id, rsvpId: candidate.id, error });
    }
  }

  return sent;
}

/** Sends the 7-day reminder for every upcoming wedding that is inside its window. */
export async function runReminders(
  db: admin.firestore.Firestore,
  now: Date,
  siteUrl: string
): Promise<number> {
  const weddingsSnapshot = await db
    .collection("weddings")
    .where("date", ">", admin.firestore.Timestamp.fromDate(now))
    .get();

  let total = 0;
  for (const weddingDoc of weddingsSnapshot.docs) {
    try {
      total += await remindWedding(db, weddingDoc, now, siteUrl);
    } catch (error) {
      console.error("Reminder run failed for wedding:", weddingDoc.id, error);
    }
  }

  console.log(`Wedding reminders sent: ${total}`);
  return total;
}
```

- [ ] **Step 2: Export the scheduled function from `index.ts`**

In `functions/src/index.ts`, add to the imports at the top:

```ts
import { onSchedule } from "firebase-functions/v2/scheduler";
import { runReminders } from "./reminder-job";
```

Append at the end of the file:

```ts
export const sendWeddingReminders = onSchedule(
  { schedule: "0 9 * * *", timeZone: "Asia/Manila", secrets: [gmailAppPassword] },
  async () => {
    await runReminders(db, new Date(), siteUrl.value());
  }
);
```

- [ ] **Step 3: Build and run the suite**

Run: `npm --prefix functions test`
Expected: build succeeds with no errors; `# pass 27`, `# fail 0`.

- [ ] **Step 4: Commit**

```bash
git add functions/src/reminder-job.ts functions/src/index.ts
git commit -m "feat(functions): daily wedding reminder job"
```

---

### Task 8: README, deploy configuration, and manual verification

**Files:**
- Modify: `README.md`
- Modify (not committed, gitignored): `functions/.env.your-firebase-project-id`

- [ ] **Step 1: Update the README function list**

In `README.md`, under `### Cloud Functions` (near line 26), replace:

```
- `submitRsvp` - Validates and creates RSVP with guest cap enforcement
- `onRsvpCreated` - Sends confirmation email to guest and notification to couple
- `getWeddingBySlug` - Public wedding data retrieval
```

with:

```
- `submitRsvp` - Validates and creates RSVP with guest cap enforcement (legacy open-form RSVPs)
- `onRsvpCreated` - Emails the guest and couple for legacy open-form RSVPs (ignores invite RSVPs)
- `submitInviteRsvp` - Saves an invite RSVP and emails the guest (confirmation or "updated") and the couple
- `sendWeddingReminders` - Runs daily at 09:00 Asia/Manila; emails a one-time reminder to attending guests 7 days before the wedding
- `getWeddingBySlug` - Public wedding data retrieval
```

- [ ] **Step 2: Replace the Resend setup sections**

Replace the block under `#### Cloud Functions Secrets` (the bash snippet that sets `RESEND_API_KEY`) with:

````
#### Cloud Functions Secrets
```bash
# Gmail app password used to send emails (see "Email Configuration")
firebase functions:secrets:set GMAIL_APP_PASSWORD
```
````

Replace the entire `## Email Configuration` section (from its heading through the line `If \`RESEND_API_KEY\` is not set, email sending is skipped (logged to console).`) with:

````
## Email Configuration

Emails are sent through Gmail SMTP, so no domain is required.

1. Pick the Gmail account that will send the emails and turn on 2-Step Verification.
2. Create an app password at <https://myaccount.google.com/apppasswords> (name it "Wedding RSVP").
3. Store it as a secret:
   ```bash
   firebase functions:secrets:set GMAIL_APP_PASSWORD
   ```
4. Set the sender address in `functions/.env.your-firebase-project-id` (gitignored):
   ```
   GMAIL_USER=your.sender@gmail.com
   ```
5. Optional: set `SITE_URL=...` in the same file if the site moves off `https://your-firebase-project-id.web.app`.
6. Deploy: `firebase deploy --only functions`

What gets sent:
- **Confirmation / updated RSVP** to the address a guest enters when they RSVP (skipping the email step sends nothing).
- **Notification** to each address in the wedding's `ownerEmails`.
- **Reminder** 7 days before the wedding to attending guests with an email, once per guest (`reminderSentAt` on the RSVP). RSVPs created or edited in the last 48 hours are skipped.

Replies to guest emails go to the wedding's `ownerEmails`. If `GMAIL_USER` is empty or the secret is missing, sending is skipped and logged. Gmail allows roughly 500 recipients a day for a personal account. Ask a few guests to check their spam folder after the first send.
````

Also, in the `### Cloud Functions` list nothing else changes. Remove `resend` mentions if any remain: run `rg -n "Resend|RESEND" README.md` and expect no output.

- [ ] **Step 3: Verify the README has no Resend references**

Run: `rg -n "Resend|RESEND" README.md`
Expected: no output.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: document Gmail email setup and reminder function"
```

- [ ] **Step 5: Configure and deploy (manual, needs the user)**

The user needs a Gmail address with 2-Step Verification and an app password (README steps 1–2). Then:

```bash
echo "GMAIL_USER=their.sender@gmail.com" >> functions/.env.your-firebase-project-id
firebase functions:secrets:set GMAIL_APP_PASSWORD
firebase deploy --only functions
```

Expected: deploy finishes with `Deploy complete!` and lists `sendWeddingReminders(us-central1)` plus updated `submitInviteRsvp` and `onRsvpCreated`. The scheduled function needs the Blaze plan; if Firebase reports it is required, upgrade the project.

- [ ] **Step 6: Manual verification: confirmation, edit, and duplicate fix**

On the live site, search an invite name, RSVP "attending", enter the user's own email, and confirm. Expected in the inbox: exactly **one** email, "You're confirmed — {coupleNames}'s Wedding", with party, venues, arrival note, dress code and the change link. No email titled "RSVP Confirmation" and nothing saying "Dear undefined". The couple's `ownerEmails` receive exactly one "New RSVP: …".

Then edit the RSVP (Edit my RSVP), enter the email again, confirm. Expected: "Your RSVP has been updated — …" and the couple gets "Updated RSVP: …". Repeat with "Skip": expected no guest email.

Check logs: `firebase functions:log --only submitInviteRsvp`. Expected: `Email sent successfully to:` lines, no `Failed to send email`.

- [ ] **Step 7: Manual verification: reminder**

In `/admin`, edit a test wedding (or the pilot, restoring it afterwards) so its date is 5 days ahead, with at least one attending RSVP that has an email and was last edited more than 48 hours ago (edit the RSVP's `updatedAt` in the Firestore console if needed). In Google Cloud Console → Cloud Scheduler, open `firebase-schedule-sendWeddingReminders-us-central1` and choose **Force run**.

Expected: the guest receives "One week to go — …"; the RSVP document gains `reminderSentAt`; the log shows `Wedding reminders sent: 1`. Force run again: expected `Wedding reminders sent: 0` (no second reminder). Restore the original wedding date.

- [ ] **Step 8: Final check**

Run: `npm --prefix functions test && (cd app && npm run build)`
Expected: functions tests pass (`# pass 27`), the app build still succeeds.

---

## Self-Review

**Spec coverage**
- Gmail SMTP, config params, From/Reply-To, non-fatal failures, secret: Tasks 5, 6, 8.
- Confirmation attending / not attending: Task 2. Updated RSVP: Tasks 2, 6 (`isUpdate`). Reminder email: Task 3. Couple notification new/updated + escaping: Task 3, wired in Task 6.
- Email only to the address supplied in that submission: Task 6 (`if (email)`, unchanged skip semantics).
- `onRsvpCreated` duplicate fix: Task 6.
- Scheduled reminder (window, selection, 48 h cooldown, `reminderSentAt` set after success and never cleared, per-wedding/per-RSVP isolation, role lookup, past/no-date skip): Tasks 4 and 7.
- Escaping: Tasks 1–3 (tests for guest names, emails).
- Data model (`reminderSentAt`): Task 7 writes it; no rules/index change needed.
- Testing section: node:test suite across Tasks 1–5; emulator/manual steps replaced by live verification in Task 8.
- README: Task 8. Dependencies swap: Task 1.
- Seed script date mismatch is intentionally not changed (the live document must be checked by the user).

**Placeholder scan:** none; every code step has full code and every command has expected output.

**Type consistency:** `EmailContext`/`EmailParty.additionalGuests: string[]` is used identically in templates, `index.ts` (`attendingGuests.map((g) => g.name.trim())`) and `reminder-job.ts`. `OutgoingEmail` (`to, subject, html, fromName, replyTo?`) matches all `sendEmail` call sites; `...rendered` spreads `{ subject, html }`. `resolveInviteRole`/`InviteRole` are now defined in `email/mappers.ts` / `email/types.ts` and imported by `index.ts` and `reminder-job.ts`. `ReminderCandidate.reminderSentAt` is `Date | null` and `toDate` returns `Date | null`. `runReminders(db, now, siteUrl)` matches its call in `sendWeddingReminders`.
