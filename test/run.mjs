// Scores src/index.ts against the html5lib tree-construction tests (spec/tree-construction/*.dat).
//   npm test                          each file's count, the first failures and the total; exits 0 only if all pass
//   npm test -- --test tests1.dat:5   one test: input, expected tree, your tree (per scripting mode)
//   npm test -- --file tests1.dat     every failing test in one file
//   npm test -- --json                the counts as JSON
// A test passes when treeDump returns its expected tree in every scripting mode it names (both, if it names none).
// Each case runs in a worker thread. One that runs past LIMIT_MS, or crashes the worker, fails and the run moves on.
import { Worker } from 'node:worker_threads';
import { loadTests } from './cases.mjs';

const LIMIT_MS = 3000;
const LOAD_MS = 10000;
const tests = loadTests();
const cases = tests.flatMap((test, t) =>
  test.modes.map(scripting => ({ t, input: test.input, fragmentContext: test.fragmentContext, scripting })));
const args = process.argv.slice(2);
const option = name => {
  const at = args.indexOf(name);
  return at === -1 ? undefined : (args[at + 1] ?? '');
};

function runAll() {
  return new Promise(resolve => {
    const results = new Array(cases.length);
    const finish = loadError => resolve({ results, loadError });
    const start = from => {
      if (from >= cases.length) return finish();
      const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
        workerData: { cases, start: from },
        resourceLimits: { maxOldGenerationSizeMb: 512 },
      });
      let next = from;
      let dead = false;
      let timer;
      const fail = error => {
        if (dead) return;
        dead = true;
        clearTimeout(timer);
        results[next] = { error };
        worker.terminate();
        start(next + 1);
      };
      const arm = ms => {
        clearTimeout(timer);
        timer = setTimeout(() => fail(`timed out after ${LIMIT_MS / 1000} s`), ms);
      };
      arm(LOAD_MS + LIMIT_MS);
      worker.on('message', message => {
        if (dead) return;
        if (message.loadError) {
          dead = true;
          clearTimeout(timer);
          worker.terminate();
          return finish(message.loadError);
        }
        if (message.done) {
          dead = true;
          clearTimeout(timer);
          return finish();
        }
        results[message.i] = message;
        next = message.i + 1;
        arm(LIMIT_MS);
      });
      worker.on('error', error => fail(String(error?.stack ?? error)));
    };
    start(0);
  });
}

const { results, loadError } = await runAll();
const caseOk = i => results[i] !== undefined && results[i].error === undefined && results[i].actual === tests[cases[i].t].expected;
const passed = new Array(tests.length).fill(true);
cases.forEach((c, i) => {
  if (!caseOk(i)) passed[c.t] = false;
});
const files = new Map();
tests.forEach((test, t) => {
  const row = files.get(test.file) ?? { pass: 0, total: 0 };
  row.total += 1;
  if (passed[t]) row.pass += 1;
  files.set(test.file, row);
});
const total = passed.filter(Boolean).length;
const failing = tests.filter((_, t) => !passed[t]).map(test => test.id);
const show = (label, value) => console.log(`${label.padEnd(10)}${value === undefined ? '(none)' : JSON.stringify(value)}`);
const tree = text => (text === undefined ? '(none)' : `\n${text}`);

function detail(test, t) {
  console.log(`\n${test.id}${test.fragmentContext !== undefined ? ` (fragment, context <${test.fragmentContext}>)` : ''}: ${passed[t] ? 'passes' : 'FAILS'}`);
  show('input', test.input);
  console.log(`expected:${tree(test.expected)}`);
  cases.forEach((c, i) => {
    if (c.t !== t || caseOk(i)) return;
    const mode = `scripting ${c.scripting ? 'on' : 'off'}`;
    if (results[i]?.error) console.log(`error (${mode}): ${results[i].error.split('\n').slice(0, 3).join('\n')}`);
    else console.log(`yours (${mode}):${tree(results[i]?.actual)}`);
  });
}

if (loadError) console.log(`src/index.ts did not load:\n${loadError}\n`);

const testId = option('--test');
const fileName = option('--file');
if (testId !== undefined) {
  const t = tests.findIndex(test => test.id === testId);
  if (t === -1) {
    console.log(`No test ${testId}. Ids look like tests1.dat:5.`);
    process.exit(2);
  }
  detail(tests[t], t);
} else if (fileName !== undefined) {
  const row = files.get(fileName);
  if (!row) {
    console.log(`No file ${fileName}. Files: ${[...files.keys()].join(' ')}`);
    process.exit(2);
  }
  console.log(`${fileName}: ${row.pass} of ${row.total} pass`);
  tests.forEach((test, t) => {
    if (test.file === fileName && !passed[t]) detail(test, t);
  });
} else if (args.includes('--json')) {
  console.log(JSON.stringify({
    suite: 'html5lib-tests tree-construction @ 9329e64',
    total: tests.length,
    passed: total,
    sections: Object.fromEntries([...files].map(([name, row]) => [name, [row.pass, row.total]])),
    failing,
  }));
} else {
  console.log(`html5lib tree-construction: ${total} of ${tests.length} tests pass\n`);
  const rows = [...files].map(([name, row]) => `${`${row.pass}/${row.total}`.padStart(8)} ${name}`);
  const half = Math.ceil(rows.length / 2);
  for (let i = 0; i < half; i++) console.log(`${rows[i].padEnd(46)}${rows[i + half] ?? ''}`);
  if (failing.length) {
    console.log(`\nFailing tests (first 12 of ${failing.length}): ${failing.slice(0, 12).join(' ')}`);
    console.log('See one: npm test -- --test <file.dat:n>    A file: npm test -- --file <file.dat>');
  }
  console.log(`\n# tests ${tests.length}\n# pass ${total}\n# fail ${tests.length - total}`);
}
process.exit(testId === undefined && fileName === undefined && total !== tests.length ? 1 : 0);
