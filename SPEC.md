# A CommonMark parser

Build `toHtml(markdown: string): string` in `src/index.ts`. It converts Markdown to HTML exactly as CommonMark 0.31.2
specifies.

## The score

`npm test` runs all 652 examples in `spec/spec.json`. These are the official examples from the CommonMark spec. An
example passes when `toHtml(example.markdown)` returns `example.html` byte for byte. The suite passes when all 652 do.

- `npm test` prints each section's count, the first failing examples, and the total.
- `npm test -- --example 42` shows one example's input, the expected HTML and your output.
- `npm test -- --section "Block quotes"` lists every failing example in one section.
- An example that runs longer than 3 seconds counts as a failure, and the run moves on.

## The rules

- **Language:** TypeScript in `src/`. Node runs it directly with type stripping, with no build step. Use only
  erasable syntax: no `enum`, no `namespace`, and no constructor parameter properties.
- **No dependencies:** don't install packages, and don't copy code from existing Markdown parsers (commonmark.js,
  markdown-it, marked, micromark or any other). Write the parser from the spec.
- **No answer keys:** the parser must not read `spec/spec.json` or embed its expected output. It has to work on
  Markdown it has never seen.
- **Data you may use:** `spec/entities.json` is the HTML5 named character reference table from WHATWG. You may read it
  or generate a table from it.
- **Hands off:** don't edit `test/` or `spec/`.

## The spec

`spec/spec.txt` is the full CommonMark 0.31.2 spec. Each section of the score matches a section of that file. Its
appendix, "A parsing strategy", describes the two-phase approach: first block structure, then inlines, with a
delimiter stack for emphasis and links.

The spec text and its examples are copyright John MacFarlane, under CC-BY-SA 4.0 (`spec/LICENSE`). The entity table is
from the WHATWG HTML Standard, under CC-BY 4.0.
