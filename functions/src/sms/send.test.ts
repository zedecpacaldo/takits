import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSemaphoreBody, buildTwilioBody, routeSms } from "./send";

test("Philippine mobile numbers go through Semaphore in either form", () => {
  for (const phone of ["+639171234567", "639171234567", "09171234567", "0917 123 4567"]) {
    assert.deepEqual(routeSms(phone), { provider: "semaphore", number: "639171234567" });
  }
});

test("other international numbers go through Twilio in E.164", () => {
  assert.deepEqual(routeSms("+14155550123"), { provider: "twilio", number: "+14155550123" });
  assert.deepEqual(routeSms("+44 7700 900123"), { provider: "twilio", number: "+447700900123" });
  assert.deepEqual(routeSms("+6591234567"), { provider: "twilio", number: "+6591234567" });
});

test("Philippine landlines, numbers without a country code, and junk get no route", () => {
  assert.equal(routeSms("+6328123456"), null);
  assert.equal(routeSms("+63917123456"), null);
  assert.equal(routeSms("4155550123"), null);
  assert.equal(routeSms("+1234"), null);
  assert.equal(routeSms(""), null);
});

test("buildSemaphoreBody sends the sender name only when set", () => {
  const withName = buildSemaphoreBody("key", "639171234567", "Hi", "EDLOU");
  assert.equal(withName.toString(), "apikey=key&number=639171234567&message=Hi&sendername=EDLOU");
  assert.equal(buildSemaphoreBody("key", "639171234567", "Hi", "").has("sendername"), false);
});

test("buildTwilioBody uses From for a number and MessagingServiceSid for a service", () => {
  assert.equal(
    buildTwilioBody("+14155550123", "Hi", "+15005550006").toString(),
    "To=%2B14155550123&Body=Hi&From=%2B15005550006"
  );
  const viaService = buildTwilioBody("+14155550123", "Hi", "MG123");
  assert.equal(viaService.get("MessagingServiceSid"), "MG123");
  assert.equal(viaService.has("From"), false);
});
