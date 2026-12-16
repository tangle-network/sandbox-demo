# cron-next

A small, dependency-free cron library for Node 22. All times are UTC.
`src/cron.js` exports `parse`, `next`, `nextN` and `CronError`.
Each numbered item has its own test file in `test/`.

1. **Fields** (`test/01-fields.test.js`). `parse(expr)` takes five space-separated fields
   (minute 0-59, hour 0-23, day of month 1-31, month 1-12, day of week 0-6 with 0 = Sunday)
   and returns `{ minute, hour, dayOfMonth, month, dayOfWeek }`, each a sorted array of unique
   numbers. `*` means every value. A field may be a single number. Extra whitespace is allowed.
2. **Lists** (`test/02-lists.test.js`). A field may be a comma-separated list of any of the
   other forms: `1,15,30`.
3. **Ranges** (`test/03-ranges.test.js`). `a-b` is every value from a to b inclusive.
4. **Steps** (`test/04-steps.test.js`). `*/n` is every nth value from the field's minimum;
   `a-b/n` is every nth value from a to b.
5. **Names** (`test/05-names.test.js`). Months accept `JAN`-`DEC` and days `SUN`-`SAT`,
   case-insensitive, also inside ranges and lists. A day of week of `7` means Sunday (`0`).
6. **Macros** (`test/06-macros.test.js`). `@yearly` and `@annually` (`0 0 1 1 *`), `@monthly`
   (`0 0 1 * *`), `@weekly` (`0 0 * * 0`), `@daily` and `@midnight` (`0 0 * * *`), `@hourly` (`0 * * * *`).
7. **Errors** (`test/07-errors.test.js`). Invalid input throws `CronError` (a subclass of `Error`)
   whose message names the field: `minute`, `hour`, `dayOfMonth`, `month` or `dayOfWeek`.
   Wrong field counts name `fields`. Out-of-range values, a step of 0, a reversed range,
   an unknown name and an unknown macro are all errors.
8. **Next run** (`test/08-next.test.js`). `next(expr, from)` returns the first `Date`
   strictly after `from`, at second 0, whose minute, hour, day, month and weekday match. It must
   handle month lengths, leap years and year rollover, and search at most 5 years ahead
   before throwing `CronError`.
9. **Day semantics and nextN** (`test/09-days.test.js`). When both day of month and day of week are
   restricted (neither is `*`), a day matches if EITHER matches, as in Vixie cron. When one
   is `*`, only the other applies. `nextN(expr, from, n)` returns the next `n` run times in order.
