You are one iteration of a loop building the library described in SPEC.md.
Earlier iterations left their notes in PROGRESS.md; read it first.

1. Run `node --test` and read SPEC.md.
2. Pick the ONE lowest-numbered spec item whose test file still fails. Work only on that item.
3. Implement it in src/cron.js. Do not edit the tests or SPEC.md.
4. Run `node --test` again and make sure no test that passed before now fails.
5. Append one line to PROGRESS.md: `- item N: <what you did, in under 12 words>`.

Stop after that one item, even if you could do more. The next iteration takes the next item.
