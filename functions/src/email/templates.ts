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

// ---- Brand ----------------------------------------------------------------
// Mirrors the site palette (olive #656B2F, sage #8FA58A, gold #F0B440, cream).
const OLIVE = "#656B2F";
const INK = "#3A3D26";
const MUTED = "#6B6E58";
const CREAM = "#FBF7EE";
const PANEL = "#F7F4E9";
const SAGE_PANEL = "#EEF1E6";
const GOLD = "#D9A441";
const BORDER = "#E6E0CC";
const FONT = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const BODY_SIZE = "17px";

/** Assumed length of the event for the calendar entry. */
const EVENT_DURATION_MS = 6 * 60 * 60 * 1000;

function baseUrl(siteUrl: string): string {
  return siteUrl.replace(/\/+$/, "");
}

function button(label: string, href: string, variant: "solid" | "outline" = "solid"): string {
  const solid = variant === "solid";
  const background = solid ? OLIVE : "#FFFFFF";
  const color = solid ? "#FFFFFF" : OLIVE;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin: 14px auto 0;"><tr><td style="border-radius: 999px; background: ${background}; border: 1px solid ${OLIVE};"><a href="${escapeHtml(
    href
  )}" style="display: inline-block; padding: 11px 26px; font-family: ${FONT}; font-size: 16px; font-weight: bold; letter-spacing: 0.3px; color: ${color}; text-decoration: none;">${escapeHtml(label)}</a></td></tr></table>`;
}

interface LayoutOptions {
  heading: string;
  preheader: string;
  body: string;
  /** When set, shows the monogram header. */
  siteUrl?: string;
  couple?: string;
  /** "With love" sign-off from the couple. */
  signoff?: boolean;
}

function layout(options: LayoutOptions): string {
  const { heading, preheader, body, siteUrl, couple, signoff } = options;
  const logo = siteUrl
    ? `<img src="${escapeHtml(baseUrl(siteUrl))}/images/brand/monogram-email.png" width="110" height="103" alt="${escapeHtml(
        couple ?? ""
      )}" style="display: block; margin: 0 auto 12px; border: 0;">`
    : "";
  const closing =
    signoff && couple
      ? `<p style="margin: 28px 0 0; text-align: center; font-size: 18px; color: ${INK};">With love,<br><em style="color: ${OLIVE};">${escapeHtml(
          couple
        )}</em></p>`
      : "";
  return `
    <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; color: transparent; font-size: 1px;">${escapeHtml(
      preheader
    )}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: ${CREAM};"><tr><td align="center" style="padding: 24px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width: 100%; max-width: 600px; background: #FFFFFF; border: 1px solid ${BORDER}; border-radius: 14px;"><tr><td style="padding: 32px 28px; font-family: ${FONT}; font-size: ${BODY_SIZE}; line-height: 1.5; color: ${INK};">
        ${logo}
        <h1 style="margin: 0; text-align: center; font-family: ${FONT}; font-size: 34px; line-height: 1.2; font-weight: bold; color: ${OLIVE};">${escapeHtml(
          heading
        )}</h1>
        <div style="width: 56px; height: 2px; background: ${GOLD}; margin: 14px auto 24px;"></div>
        ${body}
        ${closing}
      </td></tr></table>
    </td></tr></table>
  `;
}

function panel(title: string | null, inner: string, background = PANEL): string {
  return `
    <div style="background: ${background}; padding: 20px; border-radius: 10px; margin: 18px 0;">
      ${
        title
          ? `<h3 style="margin: 0 0 10px; font-family: ${FONT}; font-size: 22px; color: ${OLIVE};">${escapeHtml(title)}</h3>`
          : ""
      }
      ${inner}
    </div>
  `;
}

function roleBadge(role: InviteRole): string {
  const label = role === "sponsor" ? "Sponsor" : "Guest";
  return `<p style="margin: 0 0 12px;"><span style="display: inline-block; padding: 3px 14px; border-radius: 999px; background: ${OLIVE}; color: #FFFFFF; font-size: 13px; font-weight: bold; letter-spacing: 1px; text-transform: uppercase;">${label}</span></p>`;
}

function partySection(party: EmailParty): string {
  const names = [
    party.inviteName,
    ...party.additionalGuests.map((name) => name.trim() || "Guest (name not provided)"),
  ];
  const seats = party.reservedSeats === 1 ? "seat" : "seats";
  return panel(
    "Your Party",
    `${roleBadge(party.role)}<ul style="margin: 0 0 8px; padding-left: 20px;">${names
      .map((name) => `<li>${escapeHtml(name)}</li>`)
      .join("")}</ul>
     <p style="margin: 0; color: ${MUTED}; font-size: 15px;">${names.length} of ${party.reservedSeats} ${seats} reserved</p>`
  );
}

function mapButton(name: string, address?: string): string {
  const query = [name, address].filter(Boolean).join(", ");
  const href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  return `<a href="${escapeHtml(
    href
  )}" style="display: inline-block; margin-top: 6px; padding: 5px 14px; border: 1px solid ${OLIVE}; border-radius: 999px; font-size: 14px; font-weight: bold; color: ${OLIVE}; text-decoration: none;">View on map</a>`;
}

function placeBlock(label: string, name: string, address?: string): string {
  if (!name && !address) return "";
  return `<p style="margin: 14px 0 0;"><strong>${label}:</strong> ${escapeHtml(name)}${
    address ? `<br>${escapeHtml(address)}` : ""
  }<br>${mapButton(name, address)}</p>`;
}

/** Google Calendar "add event" link; null when the wedding has no date. */
function calendarHref(wedding: EmailWedding, siteUrl: string): string | null {
  if (!wedding.date) return null;
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const end = new Date(wedding.date.getTime() + EVENT_DURATION_MS);
  const venue = wedding.ceremonyVenue || wedding.venue;
  const address = wedding.ceremonyVenue ? wedding.ceremonyAddress : wedding.venueAddress;
  const location = [venue, address].filter(Boolean).join(", ");
  return (
    "https://calendar.google.com/calendar/render?action=TEMPLATE" +
    `&text=${encodeURIComponent(`${wedding.coupleNames}'s Wedding`)}` +
    `&dates=${stamp(wedding.date)}/${stamp(end)}` +
    `&location=${encodeURIComponent(location)}` +
    `&details=${encodeURIComponent(baseUrl(siteUrl))}`
  );
}

function whenAndWhereSection(wedding: EmailWedding, siteUrl: string): string {
  const time = formatTime(wedding.date);
  const places = wedding.ceremonyVenue
    ? [
        placeBlock("Ceremony", wedding.ceremonyVenue, wedding.ceremonyAddress),
        placeBlock("Reception", wedding.venue, wedding.venueAddress),
      ]
    : [placeBlock("Venue", wedding.venue, wedding.venueAddress)];
  const calendar = calendarHref(wedding, siteUrl);
  return panel(
    "When & Where",
    `<p style="margin: 0;"><strong>${escapeHtml(formatDate(wedding.date))}</strong>${
      time ? ` at ${escapeHtml(time)}` : ""
    }</p>${places.join("")}${calendar ? button("Add to calendar", calendar, "outline") : ""}`,
    SAGE_PANEL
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
        `<td style="text-align: center; padding: 0 8px;"><div style="width: 32px; height: 32px; border-radius: 16px; background: ${color.hex}; border: 1px solid #ddd; margin: 0 auto;"></div><div style="font-size: 12px; color: ${MUTED};">${escapeHtml(color.name)}</div></td>`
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
  const link = `${baseUrl(siteUrl)}/?page=rsvp`;
  const lead = deadline
    ? `If your plans change, please update your RSVP by ${escapeHtml(deadline)}.`
    : "If your plans change, you can update your RSVP any time.";
  return `<div style="margin-top: 24px; text-align: center;"><p style="margin: 0; color: ${MUTED}; font-size: 15px;">${lead}</p>${button(
    "Change my RSVP",
    link
  )}<p style="margin: 10px 0 0; color: ${MUTED}; font-size: 14px;">Just search for your name again.</p></div>`;
}

export function renderConfirmationEmail(ctx: EmailContext, kind: "new" | "updated"): RenderedEmail {
  const { wedding, party, siteUrl } = ctx;
  const couple = wedding.coupleNames;
  const greeting = `<p style="margin: 0 0 12px;">Dear ${escapeHtml(party.inviteName)},</p>`;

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
        ? `Your RSVP has been updated: you will not be attending. Thank you for telling us. You'll be in our hearts on our wedding day.`
        : `We're so sorry you can't join us on our wedding day, but we truly appreciate you telling us. You'll be in our hearts that day, and we're grateful for your love and support.`;
    return {
      subject,
      html: layout({
        heading,
        preheader: "Thank you for letting us know.",
        body: `${greeting}<p style="margin: 0;">${intro}</p>${changeRsvpFooter(wedding, siteUrl)}`,
        siteUrl,
        couple,
        signoff: true,
      }),
    };
  }

  const heading = kind === "updated" ? "RSVP updated" : "You're confirmed!";
  const intro =
    kind === "updated"
      ? `Your RSVP for our wedding day has been updated. Here are your latest details.`
      : `We can't wait to celebrate with you on our wedding day. Here is your RSVP and everything you need to know.`;
  const when = wedding.date ? formatDate(wedding.date) : "the big day";

  return {
    subject,
    html: layout({
      heading,
      preheader: `${couple} — ${when}. Your details are inside.`,
      body: [
        greeting,
        `<p style="margin: 0;">${intro}</p>`,
        partySection(party),
        whenAndWhereSection(wedding, siteUrl),
        arrivalSection(),
        dressCodeSection(party.role),
        unpluggedSection(),
        changeRsvpFooter(wedding, siteUrl),
      ].join(""),
      siteUrl,
      couple,
      signoff: true,
    }),
  };
}

export function renderReminderEmail(ctx: EmailContext): RenderedEmail {
  const { wedding, party, siteUrl } = ctx;
  const couple = wedding.coupleNames;
  const footer = `<p style="margin: 24px 0 0; text-align: center; color: ${MUTED}; font-size: 15px;">If your plans have changed, please reply to this email to let us know.</p>`;

  return {
    subject: `One week to go — ${couple}'s Wedding`,
    html: layout({
      heading: "One week to go!",
      preheader: `${couple}'s wedding is almost here. A few reminders.`,
      body: [
        `<p style="margin: 0 0 12px;">Dear ${escapeHtml(party.inviteName)},</p>`,
        `<p style="margin: 0;">Our wedding day is almost here, and we can't wait to celebrate with you. A few reminders before the big day.</p>`,
        partySection(party),
        whenAndWhereSection(wedding, siteUrl),
        arrivalSection(),
        dressCodeSection(party.role),
        unpluggedSection(),
        footer,
      ].join(""),
      siteUrl,
      couple,
      signoff: true,
    }),
  };
}

export interface CoupleNotice {
  inviteName: string;
  attending: boolean;
  /** Invite type; shown as a badge when set. */
  role?: InviteRole;
  /** Attending additional guests, excluding the invitee. */
  additionalAttending: number;
  /** Names of the attending additional guests; an empty string is an unnamed guest. */
  additionalNames?: string[];
  email?: string;
  phone?: string;
  isUpdate: boolean;
  /** When set, adds the logo and an "Open admin dashboard" button. */
  siteUrl?: string;
  couple?: string;
}

export function renderCoupleNotificationEmail(notice: CoupleNotice): RenderedEmail {
  const extra = notice.additionalAttending;
  const status = notice.attending
    ? `will be attending${
        extra > 0 ? ` with ${extra} additional ${extra === 1 ? "guest" : "guests"}` : ""
      }`
    : "will not be able to attend";

  const names = (notice.additionalNames ?? []).map((n) => n.trim() || "Guest (name not provided)");
  const lines = [
    notice.role ? roleBadge(notice.role) : "",
    `<p style="margin: 0 0 8px;"><strong>${escapeHtml(notice.inviteName)}</strong> ${status}.</p>`,
    notice.attending
      ? `<p style="margin: 0 0 8px;"><strong>Total attending:</strong> ${1 + extra}</p>`
      : "",
    notice.attending && names.length > 0
      ? `<p style="margin: 0 0 8px;"><strong>Party:</strong> ${[notice.inviteName, ...names]
          .map((n) => escapeHtml(n))
          .join(", ")}</p>`
      : "",
    notice.email ? `<p style="margin: 0 0 8px;"><strong>Email:</strong> ${escapeHtml(notice.email)}</p>` : "",
    notice.phone ? `<p style="margin: 0;"><strong>Phone:</strong> ${escapeHtml(notice.phone)}</p>` : "",
  ].join("");

  const admin = notice.siteUrl ? button("Open admin dashboard", `${baseUrl(notice.siteUrl)}/admin`) : "";

  return {
    subject: `${notice.isUpdate ? "Updated RSVP" : "New RSVP"}: ${notice.inviteName}`,
    html: layout({
      heading: notice.isUpdate ? "RSVP Updated" : "New RSVP Received!",
      preheader: `${notice.inviteName} ${status}.`,
      body: `${panel(null, lines)}${admin}<p style="margin: 16px 0 0; text-align: center; color: ${MUTED}; font-size: 14px;">${
        notice.siteUrl ? "" : "Log in to your admin dashboard to view all RSVPs."
      }</p>`,
      siteUrl: notice.siteUrl,
      couple: notice.couple,
    }),
  };
}
