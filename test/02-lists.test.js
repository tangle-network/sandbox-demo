import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "../src/cron.js";

test("[2] a comma list", () => {
  assert.deepEqual(parse("1,15,30 * * * *").minute, [1, 15, 30]);
});
test("[2] lists come back sorted and unique", () => {
  assert.deepEqual(parse("30,1,15,1 * * * *").minute, [1, 15, 30]);
});
test("[2] lists in every field", () => {
  const c = parse("0,30 8,20 1,15 3,9 1,5");
  assert.deepEqual([c.minute, c.hour, c.dayOfMonth, c.month, c.dayOfWeek], [[0, 30], [8, 20], [1, 15], [3, 9], [1, 5]]);
});
