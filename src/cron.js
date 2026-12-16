// Implement SPEC.md here.
export class CronError extends Error {}

export function parse(expr) {
  throw new CronError("not implemented");
}

export function next(expr, from) {
  throw new CronError("not implemented");
}

export function nextN(expr, from, n) {
  throw new CronError("not implemented");
}
