import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "../src/cron.js";

const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

test("[1] * expands every field to its full range", () => {
  assert.deepEqual(parse("* * * * *"), {
    minute: span(0, 59), hour: span(0, 23), dayOfMonth: span(1, 31), month: span(1, 12), dayOfWeek: span(0, 6),
  });
});
test("[1] single numbers", () => {
  const c = parse("5 4 3 2 1");
  assert.deepEqual([c.minute, c.hour, c.dayOfMonth, c.month, c.dayOfWeek], [[5], [4], [3], [2], [1]]);
});
test("[1] field bounds are inclusive", () => {
  const c = parse("59 23 31 12 6");
  assert.deepEqual([c.minute, c.hour, c.dayOfMonth, c.month, c.dayOfWeek], [[59], [23], [31], [12], [6]]);
  const d = parse("0 0 1 1 0");
  assert.deepEqual([d.minute, d.hour, d.dayOfMonth, d.month, d.dayOfWeek], [[0], [0], [1], [1], [0]]);
});
test("[1] extra whitespace between fields", () => {
  assert.deepEqual(parse("  5   4 *\t* *  ").minute, [5]);
});
