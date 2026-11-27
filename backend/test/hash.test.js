const test = require("node:test");
const assert = require("node:assert/strict");
const { sha256Hex, toBytes32, hashesMatch, looksLikePdf } = require("../services/hash");

test("sha256Hex matches the known SHA-256 of 'abc'", () => {
  assert.equal(sha256Hex(Buffer.from("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("SHA-256 mismatch: changing a single byte produces a completely different hash", () => {
  const original = Buffer.from("%PDF-1.4 Certificate for Aarav Mehta - First Class with Distinction");
  const tampered = Buffer.from("%PDF-1.4 Certificate for Aarav Mehta - First Class with Distinctioo"); // 1 char changed
  const a = sha256Hex(original);
  const b = sha256Hex(tampered);
  assert.notEqual(a, b);
  assert.equal(a.length, 64);
  // Avalanche effect: roughly half of the hex digits should differ.
  let differing = 0;
  for (let i = 0; i < 64; i++) if (a[i] !== b[i]) differing++;
  assert.ok(differing > 30, `expected most characters to differ, got ${differing}/64`);
  assert.equal(hashesMatch(a, b), false);
});

test("identical bytes always give identical hashes", () => {
  const data = Buffer.from("same bytes");
  assert.equal(sha256Hex(data), sha256Hex(Buffer.from("same bytes")));
});

test("toBytes32 and hashesMatch ignore 0x prefix and case", () => {
  const h = sha256Hex(Buffer.from("x"));
  assert.equal(toBytes32(h), "0x" + h);
  assert.equal(hashesMatch("0x" + h.toUpperCase(), h), true);
});

test("looksLikePdf checks the %PDF- signature", () => {
  assert.equal(looksLikePdf(Buffer.from("%PDF-1.7\n...")), true);
  assert.equal(looksLikePdf(Buffer.from("MZ not a pdf")), false);
  assert.equal(looksLikePdf(Buffer.alloc(0)), false);
});
