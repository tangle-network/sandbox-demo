import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "../src/cron.js";

test("[3] an hour range", () => {
  assert.deepEqual(parse("0 9-17 * * *").hour, [9, 10, 11, 12, 13, 14, 15, 16, 17]);
});
test("[3] a one-value range", () => {
  assert.deepEqual(parse("5-5 * * * *").minute, [5]);
});
test("[3] ranges inside a list", () => {
  assert.deepEqual(parse("0 * * * 1-2,4-5").dayOfWeek, [1, 2, 4, 5]);
  assert.deepEqual(parse("0-2,58-59 * * * *").minute, [0, 1, 2, 58, 59]);
});
