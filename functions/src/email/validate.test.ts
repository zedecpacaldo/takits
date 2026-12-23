import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidEmail } from "./validate";

test("accepts a single plain address", () => {
  assert.equal(isValidEmail("ana@example.com"), true);
  assert.equal(isValidEmail("a.b+c@sub.example.co"), true);
});

test("rejects lists, display names, angle brackets and malformed addresses", () => {
  for (const value of [
    "",
    "a@x.com, b@y.com",
    "a@x.com;b@y.com",
    "a b@x.com",
    "<a@x.com>",
    "Ana <a@x.com>",
    "no-at",
    "a@b",
  ]) {
    assert.equal(isValidEmail(value), false, JSON.stringify(value));
  }
});

test("rejects addresses longer than 254 characters", () => {
  const longAddress = "a".repeat(255 - "@x.com".length) + "@x.com";
  assert.equal(longAddress.length, 255);
  assert.equal(isValidEmail(longAddress), false);
  assert.equal(isValidEmail(longAddress.slice(1)), true);
});

test("rejects non-strings", () => {
  assert.equal(isValidEmail(undefined), false);
  assert.equal(isValidEmail(42), false);
  assert.equal(isValidEmail(null), false);
});
