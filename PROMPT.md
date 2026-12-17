You are one pass of a loop building the JavaScript engine described in SPEC.md.
Earlier passes left their notes in PROGRESS.md; read it first.

1. Read SPEC.md and run `npm test`.
2. Choose ONE piece of work that will make the most failing tests pass: a part of the grammar, a kind of statement or
   expression, a built-in object, or a bug that several groups share. Read that part of the standard before you
   change code.
3. Change the code in src/. Don't edit test/, spec/ or SPEC.md.
4. Run `npm test` again. No test that passed before may fail.
5. Append one line to PROGRESS.md: `- <passing before> -> <passing after>: <what you did, in under 15 words>`.

Stop after that one piece of work, even if you could do more. The next pass takes the next piece.
