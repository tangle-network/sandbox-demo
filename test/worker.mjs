// Runs workerData.sources from position `from` onward and posts one message per script to test/run.mjs.
import { parentPort, workerData } from 'node:worker_threads';

const { sources, from } = workerData;

let evaluateScript;
try {
  ({ evaluateScript } = await import(new URL('../src/index.ts', import.meta.url).href));
  if (typeof evaluateScript !== 'function') throw new Error('src/index.ts does not export a function named evaluateScript');
} catch (error) {
  parentPort.postMessage({ loadError: String(error?.stack ?? error) });
}

if (evaluateScript) {
  for (let at = from; at < sources.length; at++) {
    const printed = [];
    let result;
    try {
      result = evaluateScript(sources[at], { print: message => printed.push(String(message)) });
    } catch (thrown) {
      result = { ok: false, phase: 'host', name: 'HostError', message: String(thrown?.stack ?? thrown).slice(0, 400) };
    }
    let plain;
    try {
      plain = JSON.parse(JSON.stringify(result ?? null));
    } catch {
      plain = { ok: false, phase: 'host', name: 'HostError', message: 'evaluateScript returned a value JSON cannot hold' };
    }
    parentPort.postMessage({ at, result: plain, printed: printed.slice(0, 20) });
  }
  parentPort.postMessage({ done: true });
}
