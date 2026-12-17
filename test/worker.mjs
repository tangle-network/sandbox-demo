// Runs the spec examples from workerData.start onward and posts one message per example to test/run.mjs.
import { readFileSync } from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';

const examples = JSON.parse(readFileSync(new URL('../spec/spec.json', import.meta.url), 'utf8'));

let toHtml;
try {
  ({ toHtml } = await import(new URL('../src/index.ts', import.meta.url).href));
  if (typeof toHtml !== 'function') throw new Error('src/index.ts does not export a function named toHtml');
} catch (error) {
  parentPort.postMessage({ loadError: String(error?.stack ?? error) });
}

if (toHtml) {
  for (let i = workerData.start; i < examples.length; i++) {
    let actual;
    let error;
    try {
      actual = toHtml(examples[i].markdown);
    } catch (thrown) {
      error = String(thrown?.stack ?? thrown);
    }
    parentPort.postMessage({ i, actual, error });
  }
  parentPort.postMessage({ done: true });
}
