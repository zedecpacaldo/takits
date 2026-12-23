export const GUEST_EMAIL_THROTTLE_MS = 10 * 60 * 1000;

/** At most one guest email per invite every 10 minutes. */
export function shouldSendGuestEmail(lastSentAt: Date | null, now: Date): boolean {
  return lastSentAt === null || now.getTime() - lastSentAt.getTime() >= GUEST_EMAIL_THROTTLE_MS;
}

/**
 * Milliseconds a guest must still wait before they may change an RSVP again:
 * one change per invite every 10 minutes. 0 means the change is allowed.
 */
export function rsvpEditWaitMs(lastChangedAt: Date | null, now: Date): number {
  if (lastChangedAt === null) return 0;
  const elapsed = now.getTime() - lastChangedAt.getTime();
  // A timestamp in the future (clock skew) counts as "just changed".
  if (elapsed < 0) return GUEST_EMAIL_THROTTLE_MS;
  return Math.max(0, GUEST_EMAIL_THROTTLE_MS - elapsed);
}
