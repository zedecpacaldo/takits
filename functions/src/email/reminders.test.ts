import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isReminderDue,
  selectReminderRecipients,
  selectSmsReminderRecipients,
  type ReminderCandidate,
  type SmsReminderCandidate,
} from "./reminders";

const HOUR = 60 * 60 * 1000;
const weddingDate = new Date("2027-10-16T07:00:00Z"); // 3:00 pm Manila

test("isReminderDue: opens at 00:00 Manila, 7 calendar days before the wedding day", () => {
  assert.equal(isReminderDue(weddingDate, new Date("2027-10-08T15:59:59.999Z")), false);
  assert.equal(isReminderDue(weddingDate, new Date("2027-10-08T16:00:00Z")), true); // 00:00 Manila, Oct 9
  assert.equal(isReminderDue(weddingDate, new Date("2027-10-09T01:00:00Z")), true); // the 09:00 Manila run
  assert.equal(isReminderDue(weddingDate, new Date(weddingDate.getTime() - 1)), true);
  assert.equal(isReminderDue(weddingDate, weddingDate), false);
  assert.equal(isReminderDue(weddingDate, new Date("2027-10-17T00:00:00Z")), false);
});

test("isReminderDue: no date means no reminder", () => {
  assert.equal(isReminderDue(null, new Date("2027-10-13T00:00:00Z")), false);
});

const now = new Date("2027-10-10T00:00:00Z");

function candidate(overrides: Partial<ReminderCandidate> = {}): ReminderCandidate {
  return {
    id: "r1",
    primaryAttending: true,
    email: "ana@example.com",
    reminderSentAt: null,
    lastActivityAt: new Date(now.getTime() - 72 * HOUR),
    ...overrides,
  };
}

test("selects an attending RSVP with an email and old activity", () => {
  assert.deepEqual(selectReminderRecipients([candidate()], now).map((c) => c.id), ["r1"]);
});

test("excludes not attending, missing email, empty email, and already reminded", () => {
  const list = [
    candidate({ id: "declined", primaryAttending: false }),
    candidate({ id: "noemail", email: undefined }),
    candidate({ id: "empty", email: "" }),
    candidate({ id: "sent", reminderSentAt: new Date("2027-10-09T09:00:00Z") }),
    candidate({ id: "ok" }),
  ];
  assert.deepEqual(selectReminderRecipients(list, now).map((c) => c.id), ["ok"]);
});

test("excludes an email that is really a list of addresses", () => {
  const list = [candidate({ id: "list", email: "a@x.com, b@y.com" }), candidate({ id: "ok" })];
  assert.deepEqual(selectReminderRecipients(list, now).map((c) => c.id), ["ok"]);
});

test("48-hour cooldown after the last activity is strict", () => {
  const list = [
    candidate({ id: "recent", lastActivityAt: new Date(now.getTime() - 47 * HOUR) }),
    candidate({ id: "exactly48", lastActivityAt: new Date(now.getTime() - 48 * HOUR) }),
    candidate({ id: "just-over", lastActivityAt: new Date(now.getTime() - 48 * HOUR - 1) }),
  ];
  assert.deepEqual(selectReminderRecipients(list, now).map((c) => c.id), ["just-over"]);
});

test("preserves extra fields on the candidates it returns", () => {
  const [picked] = selectReminderRecipients([{ ...candidate(), extra: 42 }], now);
  assert.equal(picked.extra, 42);
});

function smsCandidate(overrides: Partial<SmsReminderCandidate> = {}): SmsReminderCandidate {
  return {
    id: "s1",
    primaryAttending: true,
    phone: "+639171234567",
    smsReminderSentAt: null,
    lastActivityAt: new Date(now.getTime() - 72 * HOUR),
    ...overrides,
  };
}

test("SMS reminder: attending, has a phone, not yet texted, outside the cooldown", () => {
  const list = [
    smsCandidate({ id: "declined", primaryAttending: false }),
    smsCandidate({ id: "nophone", phone: undefined }),
    smsCandidate({ id: "empty", phone: "" }),
    smsCandidate({ id: "sent", smsReminderSentAt: new Date("2027-10-09T09:00:00Z") }),
    smsCandidate({ id: "recent", lastActivityAt: new Date(now.getTime() - 47 * HOUR) }),
    smsCandidate({ id: "ok" }),
  ];
  assert.deepEqual(selectSmsReminderRecipients(list, now).map((c) => c.id), ["ok"]);
});
