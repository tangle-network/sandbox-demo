import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, CronError } from "../src/cron.js";

const fails = (expr, field) => assert.throws(() => parse(expr), (e) => e instanceof CronError && e instanceof Error && e.message.includes(field), `${expr} should name ${field}`);

test("[7] wrong field counts name fields", () => { fails("* * * *", "fields"); fails("* * * * * *", "fields"); fails("", "fields"); });
test("[7] out-of-range values name their field", () => {
  fails("60 * * * *", "minute"); fails("* 24 * * *", "hour"); fails("* * 0 * *", "dayOfMonth");
  fails("* * 32 * *", "dayOfMonth"); fails("* * * 13 *", "month"); fails("* * * * 8", "dayOfWeek");
});
test("[7] a step of 0 and a reversed range", () => { fails("*/0 * * * *", "minute"); fails("* 5-1 * * *", "hour"); });
test("[7] garbage and unknown names", () => {
  fails("abc * * * *", "minute"); fails("* * * FOO *", "month"); fails("* * * * MONDAY", "dayOfWeek"); fails("1-2-3 * * * *", "minute");
});
test("[7] an unknown macro", () => assert.throws(() => parse("@fortnightly"), CronError));
