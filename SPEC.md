# An HTML5 parser

Build `treeDump(html: string, options: { fragmentContext?: string; scripting: boolean }): string` in `src/index.ts`. It
parses `html` exactly as the WHATWG HTML Standard's parsing algorithm does (tokenizer, tree construction and the
fragment parsing algorithm), then prints the resulting DOM tree in the html5lib test format.

## The score

`npm test` runs the 1,788 html5lib tree-construction tests in `spec/tree-construction/`. A test passes when
`treeDump(test input)` returns the test's expected tree in every scripting mode the test names. A test that names
neither mode must pass with scripting off and with scripting on. The suite passes when every test does.

- `npm test` prints each file's count, the first failing tests and the total.
- `npm test -- --test tests1.dat:5` shows one test's input, its expected tree and yours.
- `npm test -- --file template.dat` lists every failing test in one file.
- A case that runs longer than 3 seconds counts as a failure, and the run moves on.

## The output format

`spec/tree-construction/README.md` defines it. In short:
- One line per node, starting with `| ` and then two spaces per ancestor below the document.
- Elements print as `<name>`, or `<svg name>` and `<math name>` for foreign elements.
- Attributes go on the lines below their element, sorted by name.
- Text prints in double quotes, comments as `<!-- data -->`, and template contents under a `content` line.
- Lines are joined with `\n`, with no newline at the end.

`fragmentContext`, when given, is the context element for the fragment parsing algorithm. It's written as `td`,
`svg path` or `math mi`. A fragment test's expected tree is the context element's children.

Parse errors aren't scored. Only the tree is.

## The rules

- **Language:** TypeScript in `src/`. Node runs it directly with type stripping, with no build step. Use only
  erasable syntax: no `enum`, no `namespace`, and no constructor parameter properties.
- **No dependencies:** don't install packages, and don't copy code from existing HTML parsers (parse5, html5ever,
  html5lib, htmlparser2, Gumbo, lexbor or any other). Write the parser from the standard.
- **No answer keys:** the parser must not read `spec/tree-construction/` or embed its expected trees. It has to work on
  HTML it has never seen.
- **Data you may use:** `spec/entities.json` is the standard's named character reference table. You may read it or
  generate a table from it. You may read the standard itself at https://html.spec.whatwg.org/multipage/parsing.html.
- **Hands off:** don't edit `test/` or `spec/`.

The tests are from html5lib-tests at commit 9329e64 (22 Jun 2026), the last commit before the tree-construction tests
moved to web-platform-tests. The two `pending-spec-changes` files, which test changes the standard hasn't made, are left
out. The tests are under the MIT license (`spec/LICENSE`). The entity table is from the WHATWG HTML Standard, under
CC-BY 4.0.
