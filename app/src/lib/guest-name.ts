/**
 * One person per name field. Keep in sync with functions/src/guest-name.ts,
 * which enforces the same rule on the server.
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
