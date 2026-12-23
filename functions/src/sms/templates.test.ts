import { test } from "node:test";
import assert from "node:assert/strict";
import { renderConfirmationSms, renderReminderSms } from "./templates";
import type { EmailContext } from "../email/types";

function ctx(overrides: Partial<EmailContext["party"]> = {}): EmailContext {
  return {
    wedding: {
      coupleNames: "Alex & Jamie",
      date: new Date("2027-10-16T07:00:00Z"), // 3:00 pm Manila
      venue: "The Reception Hall",
      venueAddress: "Tagaytay",
      ceremonyVenue: "St. Mary's Church",
      rsvpDeadline: "2026-12-01",
    },
    party: {
      inviteName: "Ana Cruz",
      role: "guest",
      reservedSeats: 2,
      attending: true,
      additionalGuests: ["Ben Cruz"],
      ...overrides,
    },
    siteUrl: "https://example.com/",
  };
}

const GSM_SAFE = /^[\x20-\x7e]*$/;

test("new confirmation names the date, seats and the site", () => {
  assert.equal(
    renderConfirmationSms(ctx(), "new"),
    "Hi Ana Cruz, you're confirmed for Alex & Jamie's wedding on Sat, Oct 16, 2027! 2 seats. Details: https://example.com"
  );
});

test("updated confirmation, single seat", () => {
  assert.equal(
    renderConfirmationSms(ctx({ additionalGuests: [] }), "updated"),
    "Hi Ana Cruz, your RSVP for Alex & Jamie's wedding on Sat, Oct 16, 2027 is updated: 1 seat. Details: https://example.com"
  );
});

test("not attending, new and updated", () => {
  assert.match(renderConfirmationSms(ctx({ attending: false }), "new"), /can't make it/);
  assert.match(renderConfirmationSms(ctx({ attending: false }), "updated"), /updated: not attending/);
});

test("reminder uses the ceremony venue, date and time", () => {
  assert.equal(
    renderReminderSms(ctx()),
    "Hi Ana Cruz! One week to go until Alex & Jamie's wedding on Sat, Oct 16, 2027, 3:00 PM at St. Mary's Church. See you there! Details: https://example.com"
  );
});

test("every message stays in the plain GSM range", () => {
  for (const message of [
    renderConfirmationSms(ctx(), "new"),
    renderConfirmationSms(ctx(), "updated"),
    renderConfirmationSms(ctx({ attending: false }), "new"),
    renderConfirmationSms(ctx({ attending: false }), "updated"),
    renderReminderSms(ctx()),
  ]) {
    assert.match(message, GSM_SAFE);
  }
});
