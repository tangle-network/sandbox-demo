import { readFileSync } from "node:fs";
import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});
const repo = "https://github.com/tangle-network/sandbox-demo";
// If the region is full, a create fails at once with 503 CAPACITY_EXHAUSTED instead of retrying for up to 150 s.
const once = { retry: { capacity: false } };

// The only paths a patch may touch: files under src/ or packages/<name>/src/ whose path doesn't mention test, spec,
// mock or fixture. Tests, helpers, lockfiles, the root .npmrc and package.json files outside src/ are refused.
const allowed = (f: string) => /^(packages\/[^/ ]+\/)?src\/[^ ]+$/.test(f) && !/test|spec|mock|fixture/i.test(f);
// A fixed patch must run all 9 of the starting commit's tests and pass every one, not just exit 0.
const baseline = "# tests 9, # pass 9, # fail 0";
// The patched code runs inside B's test process, so it can rewrite B's tests or fake their output. This probe doesn't
// trust B: it prints what the code returns for inputs the agent never saw, and the answers stay here, never on B.
const probe = `const src = (p) => import("file://" + process.cwd() + "/" + p);
console.log(JSON.stringify([(await src("packages/cli/src/flags.js")).parseFlags(["--retries", "3"]).retries,
  (await src("packages/shared/src/dates.js")).dayKey(new Date("2026-03-04T03:00:00Z")),
  (await src("packages/shared/src/format.js")).displayName(undefined)]));`;
const answers = JSON.stringify([3, "2026-03-04", "anonymous"]);

// The agent edits on one machine, which is deleted before the check starts.
// A second machine, which never ran beside the agent, decides.
export async function fixAndVerify(task = "`npm test` fails. Find the cause and fix it.") {
  const { patch, ...run } = await agentPatch(task);
  return { ...(await checkPatch(run.commit, patch)), ...run };
}

async function agentPatch(task: string) {
  const agentBox = await client.create({ git: { url: repo }, backend: { type: "claude-code" }, ...once });
  try {
    const commit = (await agentBox.exec("git rev-parse HEAD")).stdout.trim();
    const t0 = performance.now();
    const run = await agentBox.prompt(task);
    const turnMs = Math.round(performance.now() - t0);
    if (!run.success) throw new Error(`agent: ${run.error}`);

    await agentBox.exec("git add -A -- . ':!.claude-code' ':!.cache'"); // skip the harness log and npm cache
    const patch = (await agentBox.exec("git diff --cached --binary --no-renames")).stdout;
    const selfCheck = (await agentBox.exec("npm test")).exitCode; // what a check on the agent's own machine would say
    return { patch, commit, turnMs, costUsd: run.costUsd, selfCheck };
  } finally {
    await agentBox.delete();
  }
}

// The check machine starts at the agent's commit and reads the patch itself, so a list from the agent's machine is never trusted.
export async function checkPatch(commit: string, patch: string) {
  const checkBox = await client.create({ git: { url: repo, ref: commit }, ...once });
  try {
    await checkBox.write("/tmp/agent.patch", patch);
    const stat = await checkBox.exec("git apply --numstat /tmp/agent.patch");
    const files = stat.stdout.trim().split("\n").filter(Boolean).map((l) => l.split("\t").slice(2).join("\t"));
    const outside = files.filter((f) => !allowed(f));
    if (!files.length || outside.length) return { verdict: "refused", files, outside };

    const apply = await checkBox.exec("git apply /tmp/agent.patch");
    if (apply.exitCode !== 0) return { verdict: "failed", files, why: apply.stderr.trim() };
    const tests = await checkBox.exec("npm test");
    const counts = tests.stdout.match(/^# (tests|pass|fail) \d+$/gm)?.join(", ");
    await checkBox.write("/tmp/probe.mjs", probe);
    const asked = await checkBox.exec("TZ=America/New_York node /tmp/probe.mjs");
    const probed = asked.stdout.trim().split("\n").at(-1);
    const passed = tests.exitCode === 0 && counts === baseline && asked.exitCode === 0 && probed === answers;
    return { verdict: passed ? "passed" : "failed", files, exitCode: tests.exitCode, counts, probeExitCode: asked.exitCode, probed };
  } finally {
    await checkBox.delete();
  }
}

// No arguments: run the agent, then check its patch. With <commit> <patch file>: check a patch you already have.
if (import.meta.url === `file://${process.argv[1]}`) {
  const [commit, patchFile] = process.argv.slice(2);
  const result = patchFile ? await checkPatch(commit, readFileSync(patchFile, "utf8")) : await fixAndVerify();
  console.log(result);
  process.exitCode = result.verdict === "passed" ? 0 : 1; // CI reads this exit code, never the printed text
}
