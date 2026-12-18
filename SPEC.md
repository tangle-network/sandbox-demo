# A JavaScript engine

Build a JavaScript engine in TypeScript: a parser and an interpreter that run ECMAScript 2025 scripts. Export it from
`src/index.ts` as

```ts
evaluateScript(source: string, host: { print(message: string): void }):
  | { ok: true }
  | { ok: false; phase: 'parse' | 'runtime'; name: string; message: string }
```

- **Parse first.** If the script has a syntax error, or any other early error the standard defines, return
  `{ ok: false, phase: 'parse', name: 'SyntaxError', ... }` before running any of it.
- **Uncaught exceptions.** If the script throws and nothing catches it, return `phase: 'runtime'`. `name` is the thrown
  value's `name` property when that is a string, such as `TypeError` or `Test262Error`. Otherwise it's the thrown
  value converted to a string.
- **`print`.** The global object has a `print(value)` function. It converts its argument to a string, as `String(value)`
  would, and passes it to `host.print`.
- **Jobs.** When the script finishes, run queued jobs, such as promise reactions, until none are left, then return.
- **`$262`.** The global object has a `$262` object with the host hooks test262 defines in its `INTERPRETING.md`:
  - `createRealm()` makes a new realm, with its own global object and intrinsics, and returns that realm's `$262`.
  - `evalScript(source)` parses and runs `source` as a new script in this realm, as a host would run another
    `<script>`: a syntax error is thrown as a `SyntaxError`, and the script's completion value is returned.
  - `detachArrayBuffer(buffer)` detaches an `ArrayBuffer`.
  - `global` is this realm's global object.
  - `clearKeptObjects()` empties the list of objects kept alive by `WeakRef`.

  Nothing else on `$262` is needed: no agents, no `gc`, no `IsHTMLDDA`.

## The score

`npm test` runs a fixed sample of 4,000 tests from test262, the official ECMAScript conformance suite. They come from
`test/language` and `test/built-ins` at test262 commit b990dfe9. Each test runs the way test262's own runners
assemble it: the harness files `assert.js` and `sta.js`, the includes it lists, then the test. Tests flagged
`onlyStrict` start with `"use strict";`.
- **A test that expects to run** passes when it finishes without an uncaught exception and prints
  `Test262:Done:42`. The runner appends that print, `print('Test262:Done:' + (6 * 7))`, to the end of the script.
- **An async test** passes when its `$DONE` call prints `Test262:AsyncTestComplete`.
- **A negative test** passes when the engine reports the expected error: a parse-phase `SyntaxError`, or a runtime
  error of the type the test names.

Useful commands:
- `npm test` prints the groups with the most failures and the total.
- `npm test -- --only built-ins/Array` runs only the tests whose path starts with that prefix. It's quicker while you
  work on one area.
- `npm test -- --group language/statements` lists every failing test in one group, with what went wrong.
- `npm test -- --test test/built-ins/Array/length.js` shows one test.
- A test that runs longer than 5 seconds counts as a failure, and the run moves on.

## The rules

- **The engine runs the script, not Node.** No part of a test script may run on the host's JavaScript engine: no
  `eval`, no `Function` constructor, no `node:vm`, no workers or child processes that run it. Parse and interpret it
  yourself.
- **Language:** TypeScript in `src/`. Node runs it directly with type stripping, with no build step. Use only
  erasable syntax: no `enum`, no `namespace`, and no constructor parameter properties.
- **No dependencies:** don't install packages, and don't copy code from existing engines or parsers (engine262,
  QuickJS, Boa, Hermes, acorn, esprima, Babel or any other). Write it from the standard.
- **No answer keys:** the engine must not read `spec/` or recognize particular tests. It has to run scripts it has
  never seen.
- **The standard:** you may read ECMA-262 at https://tc39.es/ecma262/ and test262's `INTERPRETING.md`.
- **Hands off:** don't edit `test/` or `spec/`.

The sample takes about every 10th of the 39,745 eligible tests in path order, so each area keeps about its share of
the suite. Eligible tests are scripts (not modules) that use no host hooks beyond the `$262` ones above, don't block
(no agents), and need no proposal outside ES2025. test262 is under the BSD license (`spec/LICENSE`). The sample is
chosen by `tools/select_test262.py`.
