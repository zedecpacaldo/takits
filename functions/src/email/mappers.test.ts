import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveInviteRole, toEmailWedding } from "./mappers";

test("toEmailWedding converts the Timestamp-like date and fills defaults", () => {
  const when = new Date("2027-10-16T07:00:00Z");
  const result = toEmailWedding({
    coupleNames: "Alex & Jamie",
    date: { toDate: () => when },
    venue: "The Peninsula Manila",
    rsvpDeadline: "2026-12-20",
  });
  assert.deepEqual(result, {
    coupleNames: "Alex & Jamie",
    date: when,
    venue: "The Peninsula Manila",
    venueAddress: "",
    ceremonyVenue: undefined,
    ceremonyAddress: undefined,
    rsvpDeadline: "2026-12-20",
  });
});

test("toEmailWedding handles a missing date and deadline", () => {
  const result = toEmailWedding({ coupleNames: "A & B", date: null });
  assert.equal(result.date, null);
  assert.equal(result.rsvpDeadline, "");
  assert.equal(result.venue, "");
});

test("resolveInviteRole defaults to guest", () => {
  assert.equal(resolveInviteRole("sponsor"), "sponsor");
  assert.equal(resolveInviteRole("guest"), "guest");
  assert.equal(resolveInviteRole(undefined), "guest");
  assert.equal(resolveInviteRole("anything"), "guest");
});
