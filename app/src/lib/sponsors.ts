/**
 * Principal sponsors, as printed on the invitation. Single source for the
 * Entourage page and for mapping invites to a guest/sponsor role.
 */
export const PRINCIPAL_SPONSORS = {
  left: [
    "Mr. Sample Sponsor 01",
    "Mr. Sample Sponsor 02",
    "Mr. Sample Sponsor 03",
    "Mr. Sample Sponsor 04",
    "Mr. Sample Sponsor 05",
    "Mr. Sample Sponsor 06",
  ],
  right: [
    "Mrs. Sample Sponsor 07",
    "Mrs. Sample Sponsor 08",
    "Mrs. Sample Sponsor 09",
    "Mrs. Sample Sponsor 10",
    "Mrs. Sample Sponsor 11",
    "Mrs. Sample Sponsor 12",
    "Mrs. Sample Sponsor 13",
  ],
};

export const PRINCIPAL_SPONSOR_NAMES: string[] = [
  ...PRINCIPAL_SPONSORS.left,
  ...PRINCIPAL_SPONSORS.right,
];

const TITLES = new Set([
  "mr", "mrs", "ms", "miss", "dr", "engr", "arch", "atty", "hon", "sir", "madam", "fr",
]);

function nameTokens(name: string): string[] {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s-]/g, " ")
    .replace(/-/g, " ")
    .split(/\s+/)
    .filter((t) => t && !TITLES.has(t));
}

/**
 * The principal sponsors an invite name refers to. A sponsor matches when both
 * their first and last name appear in the invite name, so couple invites such
 * as "Sample Sponsor 01 & Sample Sponsor 07" match each sponsor they include.
 */
export function matchPrincipalSponsors(inviteName: string): string[] {
  const tokens = new Set(nameTokens(inviteName));
  return PRINCIPAL_SPONSOR_NAMES.filter((sponsor) => {
    const parts = nameTokens(sponsor);
    if (parts.length < 2) return false;
    return tokens.has(parts[0]) && tokens.has(parts[parts.length - 1]);
  });
}
