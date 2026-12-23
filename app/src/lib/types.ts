export interface Wedding {
  id: string;
  slug: string;
  coupleNames: string;
  date: number | null;
  /** Reception venue (kept as `venue` for backwards compatibility). */
  venue: string;
  venueAddress: string;
  ceremonyVenue?: string;
  ceremonyAddress?: string;
  rsvpDeadline: string;
  ownerUids?: string[];
  ownerEmails?: string[];
  createdAt?: number | null;
  updatedAt?: number | null;
}

export interface SuperAdmin {
  uid: string;
  email: string;
  createdAt: number;
}

/** Drives which dress code an invited guest sees. */
export type InviteRole = "guest" | "sponsor";

export interface Invite {
  id: string;
  name: string;
  reservedSeats: number;
  role: InviteRole;
  /** People expected with the invitee, pre-filled as their additional guests. */
  guestNames?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface AdditionalGuest {
  name: string;
  attending: boolean;
}

/** An invite as returned by guest search; `rsvp` is set only if attendance is already confirmed. */
export interface InviteSearchResult {
  id: string;
  name: string;
  reservedSeats: number;
  role: InviteRole;
  guestNames?: string[];
  rsvp?: {
    primaryAttending: true;
    additionalGuests: AdditionalGuest[];
    /** Saved contact details, masked by the server (e.g. "j•••@gmail.com"). */
    emailMasked?: string;
    phoneMasked?: string;
  };
}

export interface InviteRsvp {
  id: string;
  inviteId: string;
  primaryName: string;
  primaryAttending: boolean;
  additionalGuests: AdditionalGuest[];
  email?: string;
  phone?: string;
  createdAt: number;
  updatedAt: number;
}
