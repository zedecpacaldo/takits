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
