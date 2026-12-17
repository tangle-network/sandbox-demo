You are one pass of a loop building the CommonMark parser described in SPEC.md.
Earlier passes left their notes in PROGRESS.md; read it first.

1. Read SPEC.md and run `npm test`.
2. Choose ONE piece of work that will make the most failing examples pass: a spec section, or a bug that several
   sections share. Read that part of spec/spec.txt before you change code.
3. Change the code in src/. Don't edit test/, spec/ or SPEC.md.
4. Run `npm test` again. No example that passed before may fail.
5. Append one line to PROGRESS.md: `- <passing before> -> <passing after>: <what you did, in under 15 words>`.

Stop after that one piece of work, even if you could do more. The next pass takes the next piece.
