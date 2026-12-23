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
