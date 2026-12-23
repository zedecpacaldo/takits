# RSVP Emails — Confirmation, Update, and Wedding Reminder

**Date:** 2026-10-21
**Status:** Approved design
**Repo:** `zedecpacaldo/event-rsvp-platform`

## Problem

`submitInviteRsvp` (`functions/src/index.ts`) already sends a plain confirmation email through Resend when a guest enters an email. It has these gaps:

- Sent from `noreply@resend.dev`. Without a verified domain, Resend only delivers to the account owner's address, so guest emails fail. The site is served from `your-firebase-project-id.web.app`, which cannot be verified, and no custom domain is owned. This design therefore replaces Resend with Gmail SMTP.
- `RESEND_API_KEY` is a `defineString` param that defaults to empty. Emails are silently skipped when it is unset, and the key lives in plain env files.
- The content is generic: no ceremony/reception details, arrival time, dress code, or edit link, all of which the on-site confirmation page already shows.
- Guest-supplied names and emails are interpolated into HTML without escaping.
- Editing an RSVP sends the same "thank you" email as the first submission.
- The legacy `onRsvpCreated` trigger fires on every new document in `weddings/{id}/rsvps`, including invite-style RSVPs. Guests who leave an email receive a second email beginning "Dear undefined", and the couple receives a duplicate notification.
- There is no reminder before the wedding.

## Scope

In scope:

1. Rebuild confirmation emails (attending / not attending).
2. "RSVP updated" email when an existing RSVP is edited.
3. Reminder email 7 days before the wedding, to confirmed attendees with an email.
4. Send through Gmail SMTP (no domain needed), with reply-to and a secret-based app password.
5. Fix the duplicate-email bug from `onRsvpCreated`.

Out of scope: SMS to phone numbers, emails to guests who have not RSVP'd, thank-you email after the wedding, couple-facing digest, admin "send now" button, images in emails.

## Architecture

New module `functions/src/email/`, imported by `functions/src/index.ts`:

| File | Responsibility | Depends on |
|------|----------------|------------|
| `escape.ts` | `escapeHtml(text)` | nothing |
| `templates.ts` | Pure functions returning `{ subject, html }` for each email | `escape.ts`, plain data types |
| `reminders.ts` | Pure `selectReminderRecipients(...)` and `isReminderDue(...)` | plain data types |
| `send.ts` | `buildMailOptions(...)` (pure) and `sendEmail({ to, subject, html, replyTo, fromName })` over Gmail SMTP | `nodemailer`, config params |

Dependencies: add `nodemailer` and `@types/nodemailer`; remove `resend`.

`index.ts` keeps the Firestore access and the Cloud Function entry points. Templates and selection logic take plain data in and return plain data out, so they are testable without Firebase.

### Configuration

- `GMAIL_USER`: `defineString`, default empty. The Gmail address that sends the emails. Empty means email is disabled (logged and skipped), which keeps sending off until it is set, matching the "emails disabled" note in `functions/.env`.
- `GMAIL_APP_PASSWORD`: `defineSecret`. A Google app password (requires 2-step verification on the account). Set once with `firebase functions:secrets:set GMAIL_APP_PASSWORD`. Every function that sends email declares the secret.
- `SITE_URL`: `defineString`, default `https://your-firebase-project-id.web.app`. Used for the edit link in emails.
- Transport: `nodemailer` over `smtp.gmail.com`, port 465, TLS.
- From: `"{coupleNames}" <GMAIL_USER>`. Gmail rewrites any other From address to the account address, so the display name is the only customizable part.
- `Reply-To`: the wedding's `ownerEmails`, so guest replies reach the couple rather than the sending account.
- Missing `GMAIL_USER` or password: log and skip (existing "not configured" behavior). An SMTP error is logged with the recipient and reason and never fails the RSVP.

Gmail limits a personal account to roughly 500 recipients per day. A wedding's volume (confirmations, edits, one reminder per attendee) is well below that. Reminders are sent one at a time, not in a burst.

## Emails

All templates share one layout (Georgia serif, same palette as today's emails) and escape every interpolated value.

### Confirmation, attending

Subject: `You're confirmed — {coupleNames}'s Wedding`

Sections:
- Greeting with the invite name.
- Your party: invite name plus attending additional guests (unnamed guests shown as "Guest N"), "N of M seats reserved".
- When & Where: date, time, ceremony and reception (ceremony only if `ceremonyVenue` is set; otherwise a single venue), each with a Google Maps link.
- Arrival: ceremony begins at 3:00 pm; please arrive by 2:00 pm.
- Dress code: sponsor or guest version, chosen by the invite's role (`resolveInviteRole`). Color names and hex swatches as text/colored cells; no images.
- Unplugged ceremony note.
- RSVP deadline (if set) and a "Change your RSVP" link to `SITE_URL/?page=rsvp`.

Dress-code and arrival copy duplicates the frontend (`DressCode.tsx`, `WeddingRsvp.tsx`). A comment in `templates.ts` names the source files so they are updated together.

### Confirmation, not attending

Subject: `Thank you for letting us know — {coupleNames}`

Short "we'll miss you" message with the change-RSVP link. No venue, dress code, or arrival details.

### RSVP updated

Same body as the matching confirmation (attending or not attending), with subject `Your RSVP has been updated — {coupleNames}` and an opening line saying the RSVP was changed.

### Reminder

Subject: `One week to go — {coupleNames}'s Wedding`

For attending guests only. Date and time, ceremony and reception with map links, arrival note, dress code, unplugged note, party list. The footer says "reply to this email" to make changes, instead of a change-RSVP link, because the RSVP deadline will usually have passed by then.

### Couple notification

Kept. Subject becomes `New RSVP: {name}` or `Updated RSVP: {name}`. Values are escaped. Reply-To is not set.

## When emails are sent

### On submit (`submitInviteRsvp`)

- Determine `isUpdate` from whether an RSVP for the `inviteId` already existed.
- A guest email is sent only to the address supplied in that submission, preserving the existing contract: the "skip" button and a blank email field both mean no email.
- Template: attending or not attending crossed with `isUpdate` (confirmation vs updated).
- Couple notification is sent on every submission, labeled new or updated.
- Send failures do not affect the RSVP result.

### Abuse protection

- The guest email must be a single plain address (no lists, display names or angle brackets, at most 254 characters); otherwise the RSVP is rejected. A blank email still means no email. Reminders re-check stored addresses with the same rule.
- Additional-guest names are capped at 100 characters.
- At most one guest email is sent per invite every 10 minutes. The time of the last delivered guest email is stored as `lastGuestEmailAt` on the RSVP; a throttled submission still saves the RSVP and notifies the couple, it only skips the guest email.
- The legacy open-form `submitRsvp` callable and `onRsvpCreated` trigger were removed: they allowed unauthenticated sends to arbitrary addresses.
- An existing RSVP cannot be changed again within 10 minutes of its last change (`updatedAt`); the callable rejects the submission with a `resource-exhausted` error that tells the guest how many minutes to wait. This keeps edits consistent with the guest email limit. Legacy RSVPs with no `updatedAt` are not locked.
- Known limitations (accepted for now): the throttle reads `lastGuestEmailAt` before sending and stamps it after, so a scripted burst of simultaneous submissions for one invite can each send one guest email; couple notifications are not throttled; and `submitInviteRsvp` remains an unauthenticated callable, so a determined attacker with many invite IDs can still make the site send some mail. The proper hardening is Firebase App Check on the callables, plus a transaction to claim the throttle slot; both are follow-ups.

### Reminder (`sendWeddingReminders`)

- `onSchedule`, daily at 09:00, timezone `Asia/Manila`, declaring the `GMAIL_APP_PASSWORD` secret.
- Loads weddings with a `date` in the future and processes those where the Manila calendar day of `now` is at least 7 days before the Manila calendar day of the wedding (the window opens at 00:00 Manila, seven calendar days before the wedding day) and `now` is before the wedding starts.
- For each, loads RSVPs and selects those where all hold:
  - `primaryAttending === true`
  - `email` is one valid address (same rule as at submit time)
  - `reminderSentAt` is absent
  - `max(createdAt, updatedAt)` is more than 48 hours before now (avoids a reminder right after confirming)
- Sends the reminder and sets `reminderSentAt` on the RSVP document after a successful send. A failed send leaves it unset, so the next daily run retries.
- A missed run catches up the next day. Nobody receives the reminder twice.
- Weddings already past are skipped. The schedule needs the Blaze plan (the project already uses Functions v2).
- The reminder uses the stored `email` and the invite role (looked up from `invites/{inviteId}`) for the dress code.

For a wedding on 16 Oct 2027, the window opens at 00:00 Manila on 9 Oct 2027, so the first run is at 09:00 on 9 Oct. The wedding date and RSVP deadline come from the wedding document, nothing is hardcoded. The seed script (`scripts/seed-pilot.ts`) currently has `2027-11-02` and deadline `2027-10-18`; the live Firestore document should be checked and the seed aligned.

## Data model changes

`weddings/{id}/rsvps/{rsvpId}` gains two optional fields:

| Field | Type | Description |
|-------|------|-------------|
| `reminderSentAt` | timestamp | Set when the wedding reminder was sent |
| `lastGuestEmailAt` | timestamp | Set when a guest email was last delivered for this RSVP; used for the 10-minute throttle |

Never cleared, including when a guest edits their RSVP later, so a guest receives at most one reminder. No Firestore rules change: the field is written only by the function. No new index: the reminder job reads each qualifying wedding's RSVPs and filters in code.

## Error handling

- Missing Gmail configuration, SMTP authentication failures, and send errors are logged and non-fatal.
- Wedding with no `date`: no reminder.
- Invite missing when resolving role for a reminder: default to guest dress code.
- Reminder job processes weddings and RSVPs independently; one failure does not stop the rest.

## Testing

- No test framework dependency. Tests use Node's built-in test runner against compiled output (`npm --prefix functions run build && node --test functions/lib/`), added as a `test` script.
- `send`: `buildMailOptions` produces the expected From (`"{coupleNames}" <GMAIL_USER>`), Reply-To list, subject and html; the SMTP call itself is not unit tested.
- `escape`: special characters and injected markup.
- `templates`: each email contains the expected sections and omits others (ceremony absent, deadline absent, not-attending has no venue); sponsor vs guest dress code; unnamed guest numbering; guest names with HTML are escaped.
- `reminders`: selection by attending, email, `reminderSentAt`, 48-hour cooldown; due-window boundaries at 00:00 Manila seven calendar days before, past weddings, and null dates.
- Entry points are verified manually in the emulator: submit a new RSVP, edit it, and confirm exactly one guest email and one couple email each time with no "Dear undefined" email; run the reminder function against a seeded wedding inside the window.

## Success criteria

- A guest who RSVPs with an email gets exactly one confirmation email with full event details; the couple gets one notification.
- Editing an RSVP sends the "updated" version, only if an email is entered.
- Legacy duplicate "Dear undefined" emails no longer occur.
- Attending guests with an email get one reminder 7 days before the wedding and never a second.
- Guest-supplied text cannot inject HTML.
- With `GMAIL_USER` and `GMAIL_APP_PASSWORD` configured, emails reach any guest address with no domain.
- `npm --prefix functions run build` and the new tests pass; `cd app && npm run build` still passes.

## Risks

| Risk | Mitigation |
|------|------------|
| Gmail-sent mail lands in spam or is throttled | Reply-To set to the couple, plain transactional content, one-at-a-time sends; the couple should send themselves a test and ask a few guests to check spam. A domain with a transactional provider remains a later swap confined to `send.ts` |
| Google blocks sign-in from the function | Requires 2-step verification and an app password (not the account password); README documents setup; failures are logged |
| Frontend and email copy drift (dress code, arrival time) | Comment in `templates.ts` pointing at the source files |
| Moving to a secret breaks deploys until it is set | README documents the one-time `secrets:set` step |
| Reminder sent to someone who changed to not attending | Selection reads current `primaryAttending` at send time |
