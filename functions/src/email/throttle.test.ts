import { test } from "node:test";
import assert from "node:assert/strict";
import { GUEST_EMAIL_THROTTLE_MS, shouldSendGuestEmail, rsvpEditWaitMs } from "./throttle";

const now = new Date("2027-10-10T00:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

test("the first guest email is always allowed", () => {
  assert.equal(shouldSendGuestEmail(null, now), true);
});

test("blocked until 10 minutes have passed", () => {
  assert.equal(GUEST_EMAIL_THROTTLE_MS, 10 * 60 * 1000);
  assert.equal(shouldSendGuestEmail(ago(9 * 60 * 1000 + 59_999), now), false);
  assert.equal(shouldSendGuestEmail(ago(10 * 60 * 1000), now), true);
});

test("just under, then just over, the limit", () => {
  assert.equal(shouldSendGuestEmail(ago(GUEST_EMAIL_THROTTLE_MS - 1), now), false);
  assert.equal(shouldSendGuestEmail(ago(GUEST_EMAIL_THROTTLE_MS + 1), now), true);
});

test("a timestamp in the future (clock skew) is throttled", () => {
  assert.equal(shouldSendGuestEmail(new Date(now.getTime() + 1000), now), false);
});

test("rsvp edit lock: allowed when never changed or after 10 minutes", () => {
  const now = new Date("2026-10-23T00:00:00Z");
  assert.equal(rsvpEditWaitMs(null, now), 0);
  assert.equal(rsvpEditWaitMs(new Date(now.getTime() - 10 * 60 * 1000), now), 0);
  assert.equal(rsvpEditWaitMs(new Date(now.getTime() - 60 * 60 * 1000), now), 0);
});

test("rsvp edit lock: reports the time left inside the window", () => {
  const now = new Date("2026-10-23T00:00:00Z");
  assert.equal(rsvpEditWaitMs(new Date(now.getTime() - 4 * 60 * 1000), now), 6 * 60 * 1000);
  assert.equal(rsvpEditWaitMs(now, now), 10 * 60 * 1000);
  assert.equal(rsvpEditWaitMs(new Date(now.getTime() + 5000), now), 10 * 60 * 1000);
});
