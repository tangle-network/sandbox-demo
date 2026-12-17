// Scores src/index.ts against a fixed sample of 2,000 test262 tests (spec/manifest.json, files in spec/test262/).
//   npm test                                   the groups with the most failures, and the total; exits 0 only if all pass
//   npm test -- --only built-ins/Array         run only the tests whose path starts with this (fast iteration)
//   npm test -- --test <path>                  one test: its metadata, what was expected and what happened
//   npm test -- --group language/statements    every failing test in one group, with what happened
//   npm test -- --json                         the counts as JSON
// Each case runs in a worker thread, split across one chain of workers per CPU. A case that runs past LIMIT_MS, or
// crashes its worker, fails and the chain moves on.
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

const LIMIT_MS = 5000;
const LOAD_MS = 10000;
const SENTINEL = 'Test262:Done:42';
const spec = new URL('../spec/', import.meta.url);
const read = path => readFileSync(new URL(path, spec), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const args = process.argv.slice(2);
const option = name => {
  const at = args.indexOf(name);
  return at === -1 ? undefined : (args[at + 1] ?? '');
};
const group = id => id.split('/').slice(1, 3).join('/');

// The source a test runs as: harness, includes and test, the way test262's own runners assemble it. A positive
// script ends by printing a value it has to compute, so an engine that runs nothing can't pass it.
const harnessCache = new Map();
const harness = name => harnessCache.get(name) ?? harnessCache.set(name, read(`harness/${name}`)).get(name);
function assemble(test) {
  const body = read(`test262/${test.id}`);
  if (test.flags.includes('raw')) return test.negative ? body : `${body}\n;print('Test262:Done:' + (6 * 7));\n`;
  const parts = ['assert.js', 'sta.js', ...(test.flags.includes('async') ? ['doneprintHandle.js'] : []), ...test.includes];
  const source = [...new Set(parts)].map(harness).join('\n') + '\n' + body;
  const tail = test.negative || test.flags.includes('async') ? '' : `\n;print('Test262:Done:' + (6 * 7));\n`;
  return (test.flags.includes('onlyStrict') ? '"use strict";\n' : '') + source + tail;
}

const only = option('--only');
const tests = manifest.filter(test => only === undefined || test.id.startsWith(only));
const cases = tests.map(test => ({ source: assemble(test) }));

function verdict(test, outcome) {
  if (!outcome) return { pass: false, why: 'no result' };
  const { result, printed = [] } = outcome;
  if (outcome.error) return { pass: false, why: outcome.error };
  if (!result || typeof result.ok !== 'boolean') return { pass: false, why: `evaluateScript returned ${JSON.stringify(result)}` };
  if (test.negative) {
    const phase = test.negative.phase === 'parse' ? 'parse' : 'runtime';
    if (result.ok) return { pass: false, why: `expected a ${phase} ${test.negative.type}, but the script ran to the end` };
    if (result.phase !== phase || result.name !== test.negative.type) {
      return { pass: false, why: `expected a ${phase} ${test.negative.type}, got a ${result.phase} ${result.name}: ${result.message}` };
    }
    return { pass: true };
  }
  if (!result.ok) return { pass: false, why: `${result.phase} ${result.name}: ${result.message}` };
  if (test.flags.includes('async')) {
    const failure = printed.find(line => line.startsWith('Test262:AsyncTestFailure'));
    if (failure) return { pass: false, why: failure };
    return printed.includes('Test262:AsyncTestComplete') ? { pass: true } : { pass: false, why: `$DONE never printed Test262:AsyncTestComplete (printed: ${JSON.stringify(printed)})` };
  }
  return printed.includes(SENTINEL) ? { pass: true } : { pass: false, why: `ran without error but never printed ${SENTINEL} (printed: ${JSON.stringify(printed)})` };
}

function runChain(indices, outcomes) {
  const sources = indices.map(i => cases[i].source);
  return new Promise(resolve => {
    let loadError;
    const start = from => {
      if (from >= indices.length) return resolve(loadError);
      const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
        workerData: { sources, from },
        resourceLimits: { maxOldGenerationSizeMb: 768 },
      });
      let next = from;
      let dead = false;
      let timer;
      const fail = error => {
        if (dead) return;
        dead = true;
        clearTimeout(timer);
        outcomes[indices[next]] = { error };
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
          loadError = message.loadError;
          return resolve(loadError);
        }
        if (message.done) {
          dead = true;
          clearTimeout(timer);
          return resolve(loadError);
        }
        outcomes[indices[message.at]] = message;
        next = message.at + 1;
        arm(LIMIT_MS);
      });
      worker.on('error', error => fail(String(error?.message ?? error).slice(0, 300)));
    };
    start(0);
  });
}

const outcomes = new Array(cases.length);
const chains = Math.max(1, Math.min(availableParallelism(), 4));
const lanes = Array.from({ length: chains }, (_, lane) => cases.map((_, i) => i).filter(i => i % chains === lane));
const loadErrors = (await Promise.all(lanes.map(indices => runChain(indices, outcomes)))).filter(Boolean);
const verdicts = tests.map((test, i) => verdict(test, outcomes[i]));
const passed = verdicts.filter(v => v.pass).length;
const groups = new Map();
tests.forEach((test, i) => {
  const row = groups.get(group(test.id)) ?? { pass: 0, total: 0 };
  row.total += 1;
  if (verdicts[i].pass) row.pass += 1;
  groups.set(group(test.id), row);
});

if (loadErrors.length) console.log(`src/index.ts did not load:\n${loadErrors[0]}\n`);

const testId = option('--test');
const groupName = option('--group');
const describe = (test, i) => {
  const flags = test.flags.length ? ` [${test.flags.join(', ')}]` : '';
  const expect = test.negative ? `expects a ${test.negative.phase} ${test.negative.type}` : 'expects to run to the end';
  console.log(`\n${test.id}${flags}: ${verdicts[i].pass ? 'passes' : 'FAILS'} (${expect})`);
  if (!verdicts[i].pass) console.log(`  ${verdicts[i].why}`);
};
if (testId !== undefined) {
  const i = tests.findIndex(test => test.id === testId);
  if (i === -1) {
    console.log(`No test ${testId} in this run. Ids look like test/built-ins/Array/length.js; see spec/manifest.json.`);
    process.exit(2);
  }
  describe(tests[i], i);
  console.log(`  includes: ${['assert.js', 'sta.js', ...tests[i].includes].join(', ')}; file: spec/test262/${tests[i].id}`);
} else if (groupName !== undefined) {
  const row = groups.get(groupName);
  if (!row) {
    console.log(`No group ${groupName} in this run. Groups: ${[...groups.keys()].join(' ')}`);
    process.exit(2);
  }
  console.log(`${groupName}: ${row.pass} of ${row.total} pass`);
  tests.forEach((test, i) => {
    if (group(test.id) === groupName && !verdicts[i].pass) describe(test, i);
  });
} else if (args.includes('--json')) {
  console.log(JSON.stringify({
    suite: 'test262 @ 77a3f8b4, fixed sample',
    total: tests.length,
    passed,
    sections: Object.fromEntries([...groups].map(([name, row]) => [name, [row.pass, row.total]])),
  }));
} else {
  console.log(`test262 sample${only ? ` (only ${only})` : ''}: ${passed} of ${tests.length} tests pass\n`);
  const worst = [...groups].filter(([, row]) => row.pass < row.total).sort((a, b) => (b[1].total - b[1].pass) - (a[1].total - a[1].pass));
  console.log(`Groups with failures (${worst.length} of ${groups.size}), most failing first:`);
  const rows = worst.slice(0, 30).map(([name, row]) => `${`${row.pass}/${row.total}`.padStart(9)} ${name}`);
  const half = Math.ceil(rows.length / 2);
  for (let i = 0; i < half; i++) console.log(`${rows[i].padEnd(48)}${rows[i + half] ?? ''}`);
  if (worst.length > 30) console.log(`  ... and ${worst.length - 30} more (npm test -- --json lists every group)`);
  console.log('\nSee a group: npm test -- --group <group>    One test: npm test -- --test <path>    Subset: npm test -- --only <prefix>');
  console.log(`\n# tests ${tests.length}\n# pass ${passed}\n# fail ${tests.length - passed}`);
}
process.exit(testId === undefined && groupName === undefined && only === undefined && passed !== tests.length ? 1 : 0);
