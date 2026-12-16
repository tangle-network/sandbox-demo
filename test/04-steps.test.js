import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "../src/cron.js";

test("[4] */15 minutes", () => {
  assert.deepEqual(parse("*/15 * * * *").minute, [0, 15, 30, 45]);
});
test("[4] */n starts at the field minimum", () => {
  assert.deepEqual(parse("0 0 */10 * *").dayOfMonth, [1, 11, 21, 31]);
  assert.deepEqual(parse("0 0 1 */4 *").month, [1, 5, 9]);
});
test("[4] a stepped range", () => {
  assert.deepEqual(parse("1-30/10 * * * *").minute, [1, 11, 21]);
  assert.deepEqual(parse("0 8-18/5 * * *").hour, [8, 13, 18]);
});
test("[4] steps inside a list", () => {
  assert.deepEqual(parse("0 */12,7 * * *").hour, [0, 7, 12]);
});
