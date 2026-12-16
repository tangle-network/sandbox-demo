import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "../src/cron.js";

test("[5] month names", () => {
  assert.deepEqual(parse("0 0 1 JAN,jul,Dec *").month, [1, 7, 12]);
});
test("[5] day names and a named range", () => {
  assert.deepEqual(parse("0 0 * * MON-FRI").dayOfWeek, [1, 2, 3, 4, 5]);
  assert.deepEqual(parse("0 0 * * sun,SAT").dayOfWeek, [0, 6]);
});
test("[5] a named month range with a step", () => {
  assert.deepEqual(parse("0 0 1 JAN-DEC/3 *").month, [1, 4, 7, 10]);
});
test("[5] 7 is Sunday", () => {
  assert.deepEqual(parse("0 0 * * 7").dayOfWeek, [0]);
  assert.deepEqual(parse("0 0 * * 5-7").dayOfWeek, [0, 5, 6]);
});
