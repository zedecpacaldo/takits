import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Formats a stored `YYYY-MM-DD` RSVP deadline as e.g. "December 12, 2026". */
export function formatRsvpDeadline(value?: string | null): string {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  // Build in UTC so the displayed day never shifts with the viewer's timezone.
  return new Date(Date.UTC(+year, +month - 1, +day)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
