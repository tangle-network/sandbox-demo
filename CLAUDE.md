# How work happens in this repository

This repository is a JavaScript engine being built by a loop of agent sessions. Every session gets the same one-line
request. Here it means: make `npm test` pass more of the test262 conformance tests described in SPEC.md, without
breaking any that pass.

Each session is one pass of the loop. Earlier passes left their notes in PROGRESS.md; read it first.

1. Read SPEC.md and run `npm test`.
2. Choose ONE piece of work that will make the most failing tests pass: a part of the grammar, a kind of statement or
   expression, a built-in object, or a bug that several groups share. Read that part of the standard before you
   change code.
3. Change the code in src/. Don't edit test/, spec/, tools/ or SPEC.md.
4. Run `npm test` again. No test that passed before may fail.
5. Append one line to PROGRESS.md: `- <passing before> -> <passing after>: <what you did, in under 15 words>`.

Then stop, even if you could do more. The loop commits your work and starts the next pass, which takes the next
piece.
