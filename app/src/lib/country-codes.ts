export interface CountryDialCode {
  code: string;
  name: string;
  dial: string;
}

export const DEFAULT_COUNTRY_CODE = "PH";

export const COUNTRY_DIAL_CODES: CountryDialCode[] = [
  { code: "PH", name: "Philippines", dial: "63" },
  { code: "US", name: "United States", dial: "1" },
  { code: "CA", name: "Canada", dial: "1" },
  { code: "GB", name: "United Kingdom", dial: "44" },
  { code: "AU", name: "Australia", dial: "61" },
  { code: "NZ", name: "New Zealand", dial: "64" },
  { code: "SG", name: "Singapore", dial: "65" },
  { code: "HK", name: "Hong Kong", dial: "852" },
  { code: "JP", name: "Japan", dial: "81" },
  { code: "KR", name: "South Korea", dial: "82" },
  { code: "CN", name: "China", dial: "86" },
  { code: "TW", name: "Taiwan", dial: "886" },
  { code: "MY", name: "Malaysia", dial: "60" },
  { code: "ID", name: "Indonesia", dial: "62" },
  { code: "TH", name: "Thailand", dial: "66" },
  { code: "VN", name: "Vietnam", dial: "84" },
  { code: "IN", name: "India", dial: "91" },
  { code: "AE", name: "United Arab Emirates", dial: "971" },
  { code: "SA", name: "Saudi Arabia", dial: "966" },
  { code: "QA", name: "Qatar", dial: "974" },
  { code: "KW", name: "Kuwait", dial: "965" },
  { code: "DE", name: "Germany", dial: "49" },
  { code: "FR", name: "France", dial: "33" },
  { code: "IT", name: "Italy", dial: "39" },
  { code: "ES", name: "Spain", dial: "34" },
  { code: "NL", name: "Netherlands", dial: "31" },
  { code: "CH", name: "Switzerland", dial: "41" },
  { code: "IE", name: "Ireland", dial: "353" },
];

export function buildInternationalPhone(countryCode: string, nationalNumber: string): string {
  const country =
    COUNTRY_DIAL_CODES.find((c) => c.code === countryCode) ??
    COUNTRY_DIAL_CODES.find((c) => c.code === DEFAULT_COUNTRY_CODE)!;
  const digits = nationalNumber.replace(/\D/g, "").replace(/^0+/, "");
  return `+${country.dial}${digits}`;
}

export interface ParsedPhoneInput {
  countryCode: string;
  national: string;
}

/**
 * Handles guests typing/pasting a full international number instead of just the
 * local part. Recognises "+63 928...", "0063 928..." and "63928..." (when the
 * remainder is long enough to be a full national number) and switches the
 * country accordingly. Anything else is treated as a national number.
 */
export function parsePhoneInput(raw: string, selectedCountryCode: string): ParsedPhoneInput {
  const selected =
    COUNTRY_DIAL_CODES.find((c) => c.code === selectedCountryCode) ??
    COUNTRY_DIAL_CODES.find((c) => c.code === DEFAULT_COUNTRY_CODE)!;

  const trimmed = raw.trimStart();
  const digits = trimmed.replace(/\D/g, "");
  const explicitInternational = trimmed.startsWith("+") || trimmed.startsWith("00");

  if (explicitInternational) {
    const withoutPrefix = trimmed.startsWith("+") ? digits : digits.replace(/^00/, "");
    const match = [...COUNTRY_DIAL_CODES]
      .sort((a, b) => b.dial.length - a.dial.length)
      .find((c) => withoutPrefix.startsWith(c.dial));
    if (match) {
      const country = match.dial === selected.dial ? selected : match;
      return {
        countryCode: country.code,
        national: withoutPrefix.slice(country.dial.length),
      };
    }
    return { countryCode: selected.code, national: raw };
  }

  if (digits.startsWith(selected.dial) && digits.length >= selected.dial.length + 8) {
    return { countryCode: selected.code, national: digits.slice(selected.dial.length) };
  }

  return { countryCode: selected.code, national: raw };
}

/**
 * Splits a masked saved number ("+639••••••567") into the country and the
 * national part to show in the phone field.
 */
export function parseMaskedPhone(masked: string): ParsedPhoneInput {
  const rest = masked.replace(/^\+/, "");
  const match = [...COUNTRY_DIAL_CODES]
    .sort((a, b) => b.dial.length - a.dial.length)
    .find((c) => rest.startsWith(c.dial));
  if (!match) return { countryCode: DEFAULT_COUNTRY_CODE, national: rest };
  return { countryCode: match.code, national: rest.slice(match.dial.length) };
}
