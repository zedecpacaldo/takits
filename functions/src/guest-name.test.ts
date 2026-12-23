import { test } from "node:test";
import assert from "node:assert/strict";
import { guestNameProblem, parseInviteGuestNames } from "./guest-name";

test("single names are accepted", () => {
  for (const name of ["Ana Cruz", "Mary Ann Santos", "Juan Santos", "Anand Rao", "Ben", "", "   ", "Santos, Jr.", "Cruz, III"]) {
    assert.equal(guestNameProblem(name), null, name);
  }
});

test("multiple names in one field are rejected", () => {
  for (const name of [
    "Ana & Ben",
    "Ana and Ben",
    "Ana AND Ben",
    "Ana, Ben",
    "Ana + Ben",
    "Ana/Ben",
    "Ana; Ben",
    "Ana | Ben",
    "Ana\nBen",
    "Ana Cruz, Ben Cruz, Jr.",
  ]) {
    assert.ok(guestNameProblem(name), name);
  }
});

test("invite guest names are trimmed and must fit the extra seats", () => {
  assert.deepEqual(parseInviteGuestNames([" Sample  Sponsor ", ""], 3), { names: ["Sample Sponsor"] });
  assert.deepEqual(parseInviteGuestNames([], 1), { names: [] });
  assert.ok("error" in parseInviteGuestNames(["Ana", "Ben"], 2));
  assert.ok("error" in parseInviteGuestNames(["Ana & Ben"], 3));
  assert.ok("error" in parseInviteGuestNames("Ana", 3));
});
