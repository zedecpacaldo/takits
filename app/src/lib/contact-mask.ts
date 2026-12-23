/**
 * Mirrors functions/src/contact-mask.ts. Used to show a guest the details they
 * just saved in the same masked form the server returns on later visits.
 */

const MASK = "\u2022";

export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "";
  const local = email.slice(0, at);
  return local[0] + MASK.repeat(Math.min(Math.max(local.length - 1, 3), 8)) + email.slice(at);
}

/** Expects an international number such as "+639171234567". */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return "";
  return "+" + digits.slice(0, 3) + MASK.repeat(digits.length - 6) + digits.slice(-3);
}
