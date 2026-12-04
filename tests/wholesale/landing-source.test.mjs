import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../../app/wholesale/page.tsx", import.meta.url), "utf8");

test("wholesale page has public bilingual dealer CTA", () => {
  assert.match(source, /Wholesale Partner for Custom Window Treatments/);
  assert.match(source, /经销商与设计师合作/);
  assert.match(source, /sales@braunblinds\.com/);
  assert.match(source, /mailto:sales@braunblinds\.com/);
});

test("product cards have Chinese translations", () => {
  for (const category of ["Roller Shades", "Zebra Shades", "Cellular Shades", "Roman Shades", "Custom Drapery", "Motorized Options"]) {
    assert.ok(source.includes(category), `Missing category: ${category}`);
  }
  assert.match(source, /zh\?nameZh:name/);
  assert.match(source, /zh\?descriptionZh:description/);
});

test("marketing page contains no ERP mutations or pricing exposure", () => {
  assert.doesNotMatch(source, /fetch\s*\(|XMLHttpRequest|localStorage|sessionStorage/);
  assert.doesNotMatch(source, /\/api\/v4|\/api\/orders|\/api\/payments/);
  assert.doesNotMatch(source, /discountPercent|wholesalePrice|unitPrice/);
});

test("trade inquiry uses an email draft and required business fields", () => {
  assert.match(source, /id="trade-company" required/);
  assert.match(source, /id="trade-region" required/);
  assert.match(source, /id="trade-type"/);
  assert.match(source, /encodeURIComponent\(emailBody\)/);
  assert.match(source, /window\.location\.href = emailHref/);
  assert.match(source, /does not submit or store your details/);
});
