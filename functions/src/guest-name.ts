/**
 * One person per name field. Keep in sync with app/src/lib/guest-name.ts,
 * which shows the same rule in the RSVP form.
 */
export const GUEST_NAME_MESSAGE =
  "Please enter one person per field. Use “Bring a guest” to add each additional person.";

// A trailing generational suffix ("Santos, Jr.") is part of one name.
const SUFFIX = /,\s*(jr|sr|ii|iii|iv)\.?\s*$/i;

/** Returns a message when the name looks like more than one person, else null. */
export function guestNameProblem(name: string): string | null {
  const value = name.trim().replace(SUFFIX, "");
  if (!value) return null;
  if (/[&+/;|,\n]/.test(value) || /\band\b/i.test(value)) return GUEST_NAME_MESSAGE;
  return null;
}

/**
 * Validates the guests named on an invite: a list of single names that fits
 * in the invite's extra seats. Blank entries are dropped.
 */
export function parseInviteGuestNames(
  value: unknown,
  reservedSeats: number
): { names: string[] } | { error: string } {
  if (!Array.isArray(value) || value.some((n) => typeof n !== "string")) {
    return { error: "Named guests must be a list of names" };
  }
  const names = (value as string[]).map((n) => n.trim().replace(/\s+/g, " ")).filter(Boolean);
  if (names.some((n) => n.length > 100)) return { error: "Each named guest must be under 100 characters" };
  if (names.some((n) => guestNameProblem(n))) return { error: "Name one person per named guest" };
  const extraSeats = Math.max(reservedSeats - 1, 0);
  if (names.length > extraSeats) {
    return { error: `Only ${extraSeats} named ${extraSeats === 1 ? "guest fits" : "guests fit"} in ${reservedSeats} reserved seats` };
  }
  return { names };
}
