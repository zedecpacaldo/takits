import { test } from "node:test";
import assert from "node:assert/strict";
import { maskEmail, maskPhone } from "./contact-mask";

test("maskEmail keeps the first character and the domain", () => {
  assert.equal(maskEmail("jane.doe@gmail.com"), "j\u2022\u2022\u2022\u2022\u2022\u2022\u2022@gmail.com");
  assert.equal(maskEmail("a@x.com"), "a\u2022\u2022\u2022@x.com");
});

test("maskEmail never reveals the local part", () => {
  assert.ok(!maskEmail("jane.doe@gmail.com").includes("ane"));
});

test("maskEmail returns empty for malformed input", () => {
  assert.equal(maskEmail(""), "");
  assert.equal(maskEmail("no-at"), "");
  assert.equal(maskEmail("@x.com"), "");
});

test("maskPhone keeps the first three and last three digits", () => {
  assert.equal(maskPhone("+639171234567"), "+639\u2022\u2022\u2022\u2022\u2022\u2022567");
});

test("maskPhone returns empty for numbers too short to mask", () => {
  assert.equal(maskPhone(""), "");
  assert.equal(maskPhone("+12345"), "");
});
