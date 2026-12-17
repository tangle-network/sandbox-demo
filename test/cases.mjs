// Reads the html5lib tree-construction tests in spec/tree-construction/*.dat (format: spec/tree-construction/README.md).
// Each test becomes one case per scripting mode it must pass in: a test that names no mode must pass in both.
import { readdirSync, readFileSync } from 'node:fs';

const HEADINGS = new Set(['data', 'errors', 'new-errors', 'document-fragment', 'document', 'script-off', 'script-on']);
const dir = new URL('../spec/tree-construction/', import.meta.url);

function parseFile(text) {
  const tests = [];
  let test = null;
  let key = null;
  for (const line of text.split(/(?<=\n)/)) {
    const heading = line.startsWith('#') ? line.slice(1).replace(/\n$/, '') : null;
    if (heading !== null && HEADINGS.has(heading)) {
      if (heading === 'data' && test) {
        test[key] = test[key].slice(0, -1); // the blank line between tests
        tests.push(test);
        test = null;
      }
      test ??= {};
      key = heading;
      test[key] = '';
    } else if (key !== null) {
      test[key] += line;
    }
  }
  if (test) tests.push(test);
  return tests.map(raw => Object.fromEntries(Object.entries(raw).map(([name, value]) => [name, value.replace(/\n$/, '')])));
}

export function loadTests() {
  const tests = [];
  for (const file of readdirSync(dir).filter(name => name.endsWith('.dat')).sort()) {
    parseFile(readFileSync(new URL(file, dir), 'utf8')).forEach((raw, index) => {
      tests.push({
        id: `${file}:${index + 1}`,
        file,
        input: raw.data,
        fragmentContext: 'document-fragment' in raw ? raw['document-fragment'] : undefined,
        modes: 'script-off' in raw ? [false] : 'script-on' in raw ? [true] : [false, true],
        expected: raw.document,
      });
    });
  }
  return tests;
}
