import { test } from "node:test";
import assert from "node:assert/strict";
import { next, nextN } from "../src/cron.js";

const is = (expr, from, want) => assert.equal(next(expr, new Date(from)).toISOString(), want, `${expr} after ${from}`);

test("[9] day of month OR day of week when both are set", () => {
  // 2026-01-02 is a Friday; the 13th is a Tuesday.
  is("0 0 13 * FRI", "2026-01-01T00:00:00Z", "2026-01-02T00:00:00.000Z");
  is("0 0 13 * FRI", "2026-01-10T00:00:00Z", "2026-01-13T00:00:00.000Z");
  is("0 0 1 * 1", "2026-01-01T00:00:00Z", "2026-01-05T00:00:00.000Z");
});
test("[9] only the restricted day field applies when the other is *", () => {
  is("0 0 13 * *", "2026-01-01T00:00:00Z", "2026-01-13T00:00:00.000Z");
  is("0 0 * * FRI", "2026-01-03T00:00:00Z", "2026-01-09T00:00:00.000Z");
});
test("[9] nextN lists run times in order", () => {
  assert.deepEqual(nextN("0 */6 * * *", new Date("2026-01-01T00:00:00Z"), 3).map((d) => d.toISOString()),
    ["2026-01-01T06:00:00.000Z", "2026-01-01T12:00:00.000Z", "2026-01-01T18:00:00.000Z"]);
  assert.deepEqual(nextN("@monthly", new Date("2026-11-15T00:00:00Z"), 2).map((d) => d.toISOString()),
    ["2026-12-01T00:00:00.000Z", "2027-01-01T00:00:00.000Z"]);
});
