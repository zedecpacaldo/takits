import { isValidEmail } from "./validate";

export const REMINDER_COOLDOWN_MS = 48 * 60 * 60 * 1000;

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000; // Asia/Manila is UTC+8 with no DST
const DAY_MS = 24 * 60 * 60 * 1000;

function manilaDayIndex(date: Date): number {
  return Math.floor((date.getTime() + MANILA_OFFSET_MS) / DAY_MS);
}

/** True from 00:00 Manila, 7 calendar days before the wedding day, until the wedding starts. */
export function isReminderDue(weddingDate: Date | null, now: Date): boolean {
  if (!weddingDate) return false;
  return now.getTime() < weddingDate.getTime() && manilaDayIndex(now) >= manilaDayIndex(weddingDate) - 7;
}

export interface ReminderCandidate {
  id: string;
  primaryAttending: boolean;
  email?: string;
  reminderSentAt: Date | null;
  /** Latest of the RSVP's updatedAt / createdAt. */
  lastActivityAt: Date;
}

/**
 * RSVPs that should get the reminder: attending, with an email, not yet
 * reminded, and not confirmed or edited within the last 48 hours.
 */
export function selectReminderRecipients<T extends ReminderCandidate>(
  candidates: T[],
  now: Date
): T[] {
  return candidates.filter(
    (c) =>
      c.primaryAttending &&
      isValidEmail(c.email) &&
      c.reminderSentAt === null &&
      now.getTime() - c.lastActivityAt.getTime() > REMINDER_COOLDOWN_MS
  );
}

export interface SmsReminderCandidate {
  id: string;
  primaryAttending: boolean;
  phone?: string;
  smsReminderSentAt: Date | null;
  /** Latest of the RSVP's updatedAt / createdAt. */
  lastActivityAt: Date;
}

/** Same rules as the email reminder, tracked separately so each channel is sent once. */
export function selectSmsReminderRecipients<T extends SmsReminderCandidate>(
  candidates: T[],
  now: Date
): T[] {
  return candidates.filter(
    (c) =>
      c.primaryAttending &&
      typeof c.phone === "string" &&
      c.phone.length > 0 &&
      c.smsReminderSentAt === null &&
      now.getTime() - c.lastActivityAt.getTime() > REMINDER_COOLDOWN_MS
  );
}
