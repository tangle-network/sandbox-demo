import { readFileSync } from "node:fs";
import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});
const repo = "https://github.com/tangle-network/sandbox-demo";
// Both machines are Firecracker microVMs ("docker" is the routing label). A full region fails the create at once (503).
const machine = { driver: { type: "docker" as const, runtimeBackend: "firecracker" as const }, retry: { capacity: false } };

// The only paths a patch may touch: source files under src/ or packages/<name>/src/, and nothing
// whose name mentions test, spec, mock or fixture. Tests, helpers, config, lockfiles, .npmrc and every package.json are refused.
const allowed = (f: string) => /^(packages\/[^/ ]+\/)?src\/[^ ]+$/.test(f) && !/test|spec|mock|fixture/i.test(f);
// What `npm test` prints at the starting commit. A run passes only with exactly these counts, not on exit 0 alone.
const baseline = "# tests 9, # pass 9, # fail 0";
// Tests the agent never saw: they sit beside this file, outside the repository the agent clones.
const heldout = readFileSync(new URL("./heldout.test.mjs", import.meta.url), "utf8");

// The agent edits on one machine, which is deleted before the check starts.
// A second machine, which never ran beside the agent, decides.
export async function fixAndVerify(task = "`npm test` fails. Find the cause and fix it.") {
  const { patch, ...run } = await agentPatch(task);
  return { ...(await checkPatch(run.commit, patch)), ...run };
}

async function agentPatch(task: string) {
  const agentBox = await client.create({ git: { url: repo }, backend: { type: "claude-code" }, ...machine });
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
  const checkBox = await client.create({ git: { url: repo, ref: commit }, ...machine });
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
    await checkBox.write("/tmp/heldout.test.mjs", heldout); // only after the patch applies
    const held = await checkBox.exec("node --test /tmp/heldout.test.mjs");
    const heldOut = held.stdout.match(/^# (pass|fail) \d+$/gm)?.join(", ");
    const passed = tests.exitCode === 0 && counts === baseline && held.exitCode === 0;
    return { verdict: passed ? "passed" : "failed", files, exitCode: tests.exitCode, counts, heldOut };
  } finally {
    await checkBox.delete();
  }
}

// No arguments: run the agent, then check its patch. With <commit> <patch file>: check a patch you already have.
if (import.meta.url === `file://${process.argv[1]}`) {
  const [commit, patchFile] = process.argv.slice(2);
  console.log(patchFile ? await checkPatch(commit, readFileSync(patchFile, "utf8")) : await fixAndVerify());
}
