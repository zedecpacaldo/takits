import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMailOptions } from "./send";

test("buildMailOptions sets From name/address and Reply-To", () => {
  const options = buildMailOptions(
    {
      to: "ana@example.com",
      subject: "Hi",
      html: "<p>Hi</p>",
      fromName: "Alex & Jamie",
      replyTo: ["a@x.com", "b@x.com"],
    },
    "sender@gmail.com"
  );
  assert.deepEqual(options, {
    from: { name: "Alex & Jamie", address: "sender@gmail.com" },
    to: "ana@example.com",
    subject: "Hi",
    html: "<p>Hi</p>",
    replyTo: ["a@x.com", "b@x.com"],
  });
});

test("buildMailOptions omits Reply-To when none is given", () => {
  const base = { to: "t@x.com", subject: "S", html: "H", fromName: "N" };
  assert.ok(!("replyTo" in buildMailOptions(base, "sender@gmail.com")));
  assert.ok(!("replyTo" in buildMailOptions({ ...base, replyTo: [] }, "sender@gmail.com")));
});
