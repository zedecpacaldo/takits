import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeHtml } from "./escape";

test("escapes the five HTML-significant characters", () => {
  assert.equal(
    escapeHtml(`<a href="x">Tom & 'Jerry'</a>`),
    "&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;"
  );
});

test("leaves plain text untouched", () => {
  assert.equal(escapeHtml("Ana Cruz"), "Ana Cruz");
});

test("escapes ampersands first so entities are not double-escaped twice", () => {
  assert.equal(escapeHtml("&lt;"), "&amp;lt;");
});
