# Takits

**Takits** is an invite-only event RSVP platform built with Next.js and Firebase (configured with a wedding theme). Guests open the invitation, browse the details, and RSVP against a pre-planned invite list. Organizers manage invites, RSVPs, and admins from a dashboard. Guests receive branded confirmation emails, and confirmed guests get a scheduled reminder a week before the event.

> **Used by a real couple for their wedding (demo data here).** Originally built and shipped as a real product for a couple's wedding; this public version replaces all personal details (using the fictional couple "Alex & Jamie"), dates, story details, entourage and sponsor lists, photos, illustrations, and payment details with placeholders.

## Screenshots

All screenshots below show the fictional **Alex & Jamie** demo data in this public repo.

| Guest home | Event details |
|---|---|
| ![Home page](docs/screenshots/home.png) | ![Event details page](docs/screenshots/details.png) |

| Invite-only RSVP lookup | Gift guide |
|---|---|
| ![RSVP lookup page](docs/screenshots/rsvp.png) | ![Gift page with placeholder QR cards](docs/screenshots/gift.png) |

| Admin dashboard — RSVPs | Admin dashboard — Invites |
|---|---|
| ![Admin RSVPs dashboard](docs/screenshots/admin-rsvps.png) | ![Admin invites management](docs/screenshots/admin-invites.png) |

## Features

**Guest site**
- Invitation cover with an animated splash, a photo-gallery screen, and background music support (add an audio file to enable)
- Home page with couple names, countdown cards, and an RSVP call to action
- Details page: when and where, entourage, dress code with color swatches, and "good to know" notes
- Our Story timeline and a gift page with placeholder payment QR codes
- Invite-only RSVP: guests search their name in the invite list, pick their invitation, and confirm attendance for their reserved seats. Names are validated on the client and server, and an RSVP can't be changed again within 10 minutes.
- Mobile-first layout with a bottom-docked navigation bar

**Admin dashboard (`/admin`)**
- Firebase Authentication login for the couple (owners) and super admins
- RSVP list with attendance statistics
- Invite management: names, reserved seats, pre-named guests, guest/sponsor role, and per-invite RSVP QR codes
- Wedding details editor, admin registration, and password change
- Super admins can manage multiple weddings

**Cloud Functions**
- `submitInviteRsvp`: saves an invite RSVP and emails the guest (confirmation or "updated") and the couple
- `sendWeddingReminders`: daily scheduled job that emails a one-time reminder to attending guests 7 days before the wedding (Asia/Manila)
- `searchInvites`, `addInvite`, `updateInvite`, `deleteInvite`, `getInvites`, `getInviteRsvpStatus`: invite lookup and management
- `registerAdmin`, `checkSuperAdmin`, and wedding management functions for super admins
- Optional SMS via Semaphore (Philippine numbers) or Twilio, switched off by default
- Contact masking so guest contact details aren't exposed in search results

## Architecture

```
Browser (Next.js static export on Firebase Hosting)
  ├── Guest pages  ── callable Functions ──> Cloud Functions v2 ──> Firestore
  └── Admin (/admin) ── Firebase Auth ─────> Firestore (security rules) + Functions
                                              └── Gmail SMTP (nodemailer) for emails
```

- The frontend is a Next.js 14 static export hosted on Firebase Hosting.
- Firestore holds weddings, invites, RSVPs, and admin records. Security rules restrict reads and writes by owner and super-admin status.
- Multi-step or privileged actions go through callable Cloud Functions, which validate input and enforce roles.
- Emails are rendered from unit-tested templates and sent through Gmail SMTP. Secrets are stored with Firebase `defineSecret`.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router, static export), React 18, TypeScript, Tailwind CSS, Framer Motion, Aceternity UI components |
| Backend | Firebase Cloud Functions v2 (Node.js 22), TypeScript |
| Data & auth | Cloud Firestore, Firebase Authentication |
| Email / SMS | nodemailer over Gmail SMTP; Semaphore / Twilio (optional) |
| Hosting | Firebase Hosting |
| Tests | Node.js built-in test runner (`node:test`) |

## How it was built (Agentic Workflow)

This project was built with an agentic development workflow: design decisions were written down and approved before code was generated, and an AI coding agent implemented them task by task while I reviewed, tested, and iterated.

1. **Spec first.** For each feature I wrote a design doc in [`docs/superpowers/specs/`](docs/superpowers/specs/) covering the problem, goals, scope, decisions, data model, and edge cases. Each spec records its review status (for example "Approved design").
2. **Plan.** Each approved spec was turned into a step-by-step implementation plan in [`docs/superpowers/plans/`](docs/superpowers/plans/), with tasks, file lists, code sketches, and verification steps. The plans are written for agentic execution, task by task.
3. **Agent implementation.** An AI coding agent (Cursor Agent / Claude) implemented the plan. Many commits in the original project carry agent co-author trailers.
4. **Review and test.** I reviewed the generated code, ran the tests, checked the UI on mobile and desktop, and iterated with follow-up specs for fixes (for example hero viewport fit and RSVP padding cleanup).

The design specs and implementation plans are included here as part of that workflow:

| Spec | Plan |
|---|---|
| [Aceternity UI adoption](docs/superpowers/specs/2026-09-28-aceternity-ui-design.md) | [Plan](docs/superpowers/plans/2026-09-28-aceternity-ui.md) |
| [Dress code](docs/superpowers/specs/2026-09-29-dress-code-design.md) | [Plan](docs/superpowers/plans/2026-09-29-dress-code.md) |
| [Named guest RSVP (invite list)](docs/superpowers/specs/2026-10-05-named-guest-rsvp-design.md) | — |
| [RSVP emails and reminders](docs/superpowers/specs/2026-10-21-rsvp-emails-design.md) | [Plan](docs/superpowers/plans/2026-10-21-rsvp-emails.md) |
| [Hero viewport fit](docs/superpowers/specs/2026-09-29-wedding-hero-fit-viewport-design.md), [RSVP padding cleanup](docs/superpowers/specs/2026-09-30-rsvp-padding-cleanup-design.md) | — |

## Project structure

```
app/          Next.js frontend (guest pages, admin dashboard, components)
functions/    Cloud Functions: RSVP, invites, emails, reminders, SMS, admin
scripts/      Admin scripts (owners, super admins, invite roles)
docs/         Design specs, implementation plans, and demo screenshots
firestore.rules
firebase.json
```

## Local setup

### Prerequisites
- Node.js 20+ (Functions target Node.js 22)
- Firebase CLI (`npm install -g firebase-tools`)
- A Firebase project with Firestore, Authentication, and Functions enabled (Functions need the Blaze plan)

### 1. Install
```bash
cd app && npm install
cd ../functions && npm install
cd ../scripts && npm install
```

### 2. Firebase project
```bash
firebase login
firebase use your-firebase-project-id   # or edit .firebaserc
```

### 3. Environment
Copy the example files and fill in your own values:
```bash
cp app/.env.example app/.env.local
```
See [`app/.env.example`](app/.env.example) and [`functions/.env.example`](functions/.env.example). Never commit real `.env` files or service-account keys.

### 4. Run locally
```bash
cd app && npm run dev
# optional, in another terminal:
firebase emulators:start
```

### 5. Test and build
```bash
cd functions && npm test
cd ../app && npm run build     # static export in app/out
```

### 6. Deploy
```bash
firebase deploy --only firestore:rules
firebase deploy --only functions
firebase deploy --only hosting
```

## Sample assets

- Gallery photos, story illustrations, dress-code illustrations, the floral accent, and payment QR codes are lightweight SVG placeholders.
- The monogram is a generic "A & J" mark.
- Couple names use Alex Brush, an open-source Google Font (SIL Open Font License).

## Author

Built by Zedec Pacaldo.

## License

Licensed under the [MIT License](./LICENSE).
