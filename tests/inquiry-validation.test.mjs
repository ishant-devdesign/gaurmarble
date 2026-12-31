import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml, validateInquiry, quoteText, ValidationError } from "../lib/inquiry/validation.ts";
const id = "550e8400-e29b-41d4-a716-446655440000";
const requestId = "550e8400-e29b-41d4-a716-446655440001";
const base = { requestId, name: " Alice ", email: "ALICE@example.com", message: "hello", phone: "+91 99999 99999" };
test("normalizes ordinary inquiry", () => {
  assert.deepEqual(validateInquiry(base), { ...base, name: "Alice", email: "alice@example.com", items: [] });
});
test("quote works without free-text message and validates item fields", () => {
  const result = validateInquiry({ ...base, message: "", items: [{ id, quantity: "2 slabs", notes: "polished" }] });
  assert.equal(result.items[0].quantity, "2 slabs");
  assert.equal(quoteText([{ ...result.items[0], name: "Black granite", serial_number: "42" }]), "1. Black granite (#42) — Quantity/size: 2 slabs — Notes: polished");
});
test("malformed, long, duplicate and bot inputs rejected", () => {
  for (const value of [
    null, { ...base, requestId: "bad" }, { ...base, name: "Hi\nInjected" },
    { ...base, email: "a@bad" }, { ...base, message: "x".repeat(3001) },
    { ...base, message: "", items: [] }, { ...base, website: "bot" },
    { ...base, items: [{ id }, { id }] },
    { ...base, items: [{ id, notes: "x".repeat(301) }] },
    { ...base, items: Array(21).fill({ id }) }, { ...base, items: [{ id: "not-a-uuid" }] },
  ]) assert.throws(() => validateInquiry(value), ValidationError);
});
test("escape email HTML content including quotes and ampersands", () => {
  assert.equal(escapeHtml('<img src=x onerror="evil"> & \'x\''), "&lt;img src=x onerror=&quot;evil&quot;&gt; &amp; &#39;x&#39;");
});
