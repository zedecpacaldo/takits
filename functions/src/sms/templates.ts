import type { EmailContext } from "../email/types";

// Plain-text versions of the confirmation and reminder emails. Keep them short
// and ASCII-only: one SMS part is 160 characters, and any character outside the
// GSM alphabet (em dash, curly quotes, emoji) cuts that to 70.

const EVENT_TIME_ZONE = "Asia/Manila";

function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: EVENT_TIME_ZONE,
  });
}

function formatTime(date: Date): string {
  return date
    .toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: EVENT_TIME_ZONE,
    })
    .replace(/ /g, " ");
}

function siteLink(siteUrl: string): string {
  return siteUrl.replace(/\/+$/, "");
}

function seats(ctx: EmailContext): string {
  const count = 1 + ctx.party.additionalGuests.length;
  return `${count} ${count === 1 ? "seat" : "seats"}`;
}

export function renderConfirmationSms(ctx: EmailContext, kind: "new" | "updated"): string {
  const { wedding, party, siteUrl } = ctx;
  const couple = wedding.coupleNames;
  const hi = `Hi ${party.inviteName},`;

  if (!party.attending) {
    return kind === "updated"
      ? `${hi} your RSVP for ${couple}'s wedding is updated: not attending. Thank you for telling us.`
      : `${hi} thank you for letting ${couple} know you can't make it. You'll be in our hearts on our wedding day.`;
  }

  const when = wedding.date ? ` on ${formatShortDate(wedding.date)}` : "";
  const lead =
    kind === "updated"
      ? `${hi} your RSVP for ${couple}'s wedding${when} is updated: ${seats(ctx)}.`
      : `${hi} you're confirmed for ${couple}'s wedding${when}! ${seats(ctx)}.`;
  return `${lead} Details: ${siteLink(siteUrl)}`;
}

export function renderReminderSms(ctx: EmailContext): string {
  const { wedding, party, siteUrl } = ctx;
  const venue = wedding.ceremonyVenue || wedding.venue;
  const when = wedding.date
    ? ` on ${formatShortDate(wedding.date)}, ${formatTime(wedding.date)}`
    : "";
  const where = venue ? ` at ${venue}` : "";
  return `Hi ${party.inviteName}! One week to go until ${wedding.coupleNames}'s wedding${when}${where}. See you there! Details: ${siteLink(siteUrl)}`;
}
