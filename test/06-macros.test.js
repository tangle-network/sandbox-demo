import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "../src/cron.js";

const same = (macro, expr) => assert.deepEqual(parse(macro), parse(expr), macro);

test("[6] @yearly and @annually", () => { same("@yearly", "0 0 1 1 *"); same("@annually", "0 0 1 1 *"); });
test("[6] @monthly", () => same("@monthly", "0 0 1 * *"));
test("[6] @weekly", () => same("@weekly", "0 0 * * 0"));
test("[6] @daily and @midnight", () => { same("@daily", "0 0 * * *"); same("@midnight", "0 0 * * *"); });
test("[6] @hourly", () => same("@hourly", "0 * * * *"));
