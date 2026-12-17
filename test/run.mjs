// Scores src/index.ts against the 652 examples of the CommonMark 0.31.2 spec (spec/spec.json).
//   npm test                          each section's count, the first failures and the total; exits 0 only if all pass
//   npm test -- --example 42          one example: input, expected HTML, your output
//   npm test -- --section "Links"     every failing example in one section
//   npm test -- --json                the counts as JSON
// Each example runs in a worker thread. One that runs past LIMIT_MS, or crashes the worker, fails and the run moves on.
import { readFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';

const LIMIT_MS = 3000;
const LOAD_MS = 10000;
const examples = JSON.parse(readFileSync(new URL('../spec/spec.json', import.meta.url), 'utf8'));
const args = process.argv.slice(2);
const option = name => {
  const at = args.indexOf(name);
  return at === -1 ? undefined : (args[at + 1] ?? '');
};

function runAll() {
  return new Promise(resolve => {
    const results = new Array(examples.length);
    const finish = loadError => resolve({ results, loadError });
    const start = from => {
      if (from >= examples.length) return finish();
      const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
        workerData: { start: from },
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
const passes = i => results[i] !== undefined && results[i].error === undefined && results[i].actual === examples[i].html;
const sections = new Map();
examples.forEach((example, i) => {
  const row = sections.get(example.section) ?? { pass: 0, total: 0 };
  row.total += 1;
  if (passes(i)) row.pass += 1;
  sections.set(example.section, row);
});
const passed = examples.filter((_, i) => passes(i)).length;
const failing = examples.filter((_, i) => !passes(i)).map(example => example.example);
const show = (label, value) => console.log(`${label.padEnd(10)}${JSON.stringify(value)}`);

if (loadError) console.log(`src/index.ts did not load:\n${loadError}\n`);

const exampleNumber = option('--example');
const sectionName = option('--section');
if (exampleNumber !== undefined) {
  const i = examples.findIndex(example => String(example.example) === exampleNumber);
  if (i === -1) {
    console.log(`No example ${exampleNumber}; they run from 1 to ${examples.length}.`);
    process.exit(2);
  }
  const example = examples[i];
  console.log(`Example ${example.example} (${example.section}, spec/spec.txt line ${example.start_line}): ${passes(i) ? 'passes' : 'FAILS'}`);
  show('markdown', example.markdown);
  show('expected', example.html);
  if (results[i]?.error) console.log(`error     ${results[i].error}`);
  else show('actual', results[i]?.actual);
} else if (sectionName !== undefined) {
  const row = sections.get(sectionName);
  if (!row) {
    console.log(`No section "${sectionName}". Sections: ${[...sections.keys()].join(', ')}`);
    process.exit(2);
  }
  console.log(`${sectionName}: ${row.pass} of ${row.total} pass`);
  examples.forEach((example, i) => {
    if (example.section !== sectionName || passes(i)) return;
    console.log(`\nExample ${example.example} (spec/spec.txt line ${example.start_line})`);
    show('markdown', example.markdown);
    show('expected', example.html);
    if (results[i]?.error) console.log(`error     ${results[i].error.split('\n')[0]}`);
    else show('actual', results[i]?.actual);
  });
} else if (args.includes('--json')) {
  console.log(JSON.stringify({
    spec: '0.31.2',
    total: examples.length,
    passed,
    sections: Object.fromEntries([...sections].map(([name, row]) => [name, [row.pass, row.total]])),
    failing,
  }));
} else {
  console.log(`CommonMark 0.31.2 spec: ${passed} of ${examples.length} examples pass\n`);
  for (const [name, row] of sections) console.log(`${`${row.pass}/${row.total}`.padStart(9)}  ${name}`);
  if (failing.length) {
    console.log(`\nFailing examples (first 20 of ${failing.length}): ${failing.slice(0, 20).join(' ')}`);
    console.log('See one: npm test -- --example <n>    A section: npm test -- --section "<name>"');
  }
  console.log(`\n# tests ${examples.length}\n# pass ${passed}\n# fail ${examples.length - passed}`);
}
process.exit(exampleNumber === undefined && sectionName === undefined && passed !== examples.length ? 1 : 0);
