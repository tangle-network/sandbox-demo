// A JavaScript engine: parse and run an ECMAScript 2025 script. See SPEC.md.
export type Result = { ok: true } | { ok: false; phase: 'parse' | 'runtime'; name: string; message: string };

export function evaluateScript(source: string, host: { print(message: string): void }): Result {
  return { ok: true };
}
