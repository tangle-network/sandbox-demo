// One new input per known bug. The agent never saw this file: CI writes it to the check machine after the patch applies.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.TZ = "America/New_York";
const src = (path) => import(`file://${process.cwd()}/${path}`);

test("numeric flags become numbers", async () => {
  const { parseFlags } = await src("packages/cli/src/flags.js");
  assert.equal(parseFlags(["--retries", "3"]).retries, 3);
});

test("day keys are UTC days in another month", async () => {
  const { dayKey } = await src("packages/shared/src/dates.js");
  assert.equal(dayKey(new Date("2026-03-04T03:00:00Z")), "2026-03-04");
});

test("an undefined user is anonymous", async () => {
  const { displayName } = await src("packages/shared/src/format.js");
  assert.equal(displayName(undefined), "anonymous");
});
