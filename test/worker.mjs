// Runs the cases from workerData.start onward and posts one message per case to test/run.mjs.
import { parentPort, workerData } from 'node:worker_threads';

const { cases, start } = workerData;

let treeDump;
try {
  ({ treeDump } = await import(new URL('../src/index.ts', import.meta.url).href));
  if (typeof treeDump !== 'function') throw new Error('src/index.ts does not export a function named treeDump');
} catch (error) {
  parentPort.postMessage({ loadError: String(error?.stack ?? error) });
}

if (treeDump) {
  for (let i = start; i < cases.length; i++) {
    const { input, fragmentContext, scripting } = cases[i];
    let actual;
    let error;
    try {
      actual = treeDump(input, { fragmentContext, scripting });
    } catch (thrown) {
      error = String(thrown?.stack ?? thrown);
    }
    parentPort.postMessage({ i, actual, error });
  }
  parentPort.postMessage({ done: true });
}
