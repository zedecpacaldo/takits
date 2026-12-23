const SINGLE_EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

/** True only for one plain address; rejects lists ("a@x.com, b@y.com"), display names and angle brackets. */
export function isValidEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && SINGLE_EMAIL.test(value);
}
