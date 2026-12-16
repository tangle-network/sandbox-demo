import { test } from "node:test";
import assert from "node:assert/strict";
import { next, CronError } from "../src/cron.js";

const at = (iso) => new Date(iso);
const is = (expr, from, want) => assert.equal(next(expr, at(from)).toISOString(), want, `${expr} after ${from}`);

test("[8] the next quarter hour", () => is("*/15 * * * *", "2026-01-01T00:07:30Z", "2026-01-01T00:15:00.000Z"));
test("[8] strictly after from", () => is("0 * * * *", "2026-01-01T00:00:00Z", "2026-01-01T01:00:00.000Z"));
test("[8] tomorrow when today's time has passed", () => is("30 9 * * *", "2026-01-01T10:00:00Z", "2026-01-02T09:30:00.000Z"));
test("[8] the first of next month", () => is("0 0 1 * *", "2026-01-15T00:00:00Z", "2026-02-01T00:00:00.000Z"));
test("[8] skips months without a 31st", () => is("0 0 31 * *", "2026-04-01T00:00:00Z", "2026-05-31T00:00:00.000Z"));
test("[8] year rollover", () => is("0 0 1 1 *", "2026-12-31T23:59:00Z", "2027-01-01T00:00:00.000Z"));
test("[8] leap day", () => is("0 0 29 2 *", "2026-01-01T00:00:00Z", "2028-02-29T00:00:00.000Z"));
test("[8] a weekday", () => is("0 12 * * MON", "2026-01-01T00:00:00Z", "2026-01-05T12:00:00.000Z"));
test("[8] the last minute of the year", () => is("59 23 31 12 *", "2026-06-01T00:00:00Z", "2026-12-31T23:59:00.000Z"));
test("[8] an impossible date throws instead of looping", () => {
  assert.throws(() => next("0 0 30 2 *", at("2026-01-01T00:00:00Z")), CronError);
});
