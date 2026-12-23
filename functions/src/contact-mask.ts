/**
 * Guest search is public, so saved contact details are only ever sent back in
 * masked form: enough for a guest to recognise what they gave us, not enough
 * to read it off.
 */

const MASK = "\u2022";

/** "jane.doe@gmail.com" -> "j\u2022\u2022\u2022\u2022\u2022\u2022\u2022@gmail.com" */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "";
  const local = email.slice(0, at);
  const domain = email.slice(at);
  return local[0] + MASK.repeat(Math.min(Math.max(local.length - 1, 3), 8)) + domain;
}

/**
 * "+639171234567" -> "+639\u2022\u2022\u2022\u2022\u2022\u2022567": the first three digits (enough for
 * the client to work out the country) and the last three are kept.
 */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return "";
  const hidden = digits.length - 6;
  return "+" + digits.slice(0, 3) + MASK.repeat(hidden) + digits.slice(-3);
}
