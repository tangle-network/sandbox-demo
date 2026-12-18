"""Pick a fixed sample of test262 tests for the JavaScript-engine loop task (v2), and write the task's spec folder.

  python3 -I select_test262_v2.py <test262 checkout> <task dir> <sample size>

v2 differs from v1 (tag ralph-js-engine-v1) in three ways:
- Tests that use the host-defined `$262` object are eligible when they use only the parts SPEC.md asks the engine
  to provide: createRealm, evalScript, detachArrayBuffer, global and clearKeptObjects. Tests that need agents,
  a garbage collector, IsHTMLDDA or module sources stay out.
- Atomics and SharedArrayBuffer tests are eligible when they do not block (no CanBlock flags, no agents).
- Post-ES2025 proposals that leaked into v1 (iterator chunking, includes and join, RegExp.escape) are excluded,
  along with Array.fromAsync and the Error.prototype.stack accessor.
Eligible: script tests (not modules) under test/language and test/built-ins. The sample takes every k-th eligible
path in sorted order, so each directory keeps about its share of the suite.
"""
import json
import re
import shutil
import sys
from pathlib import Path

root, task, size = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3])

EXCLUDED_FEATURES = {
    'Temporal', 'ShadowRealm', 'decorators', 'explicit-resource-management', 'source-phase-imports',
    'import-defer', 'Atomics.waitAsync', 'Atomics.pause', 'IsHTMLDDA', 'host-gc-required',
    'tail-call-optimization', 'json-parse-with-source', 'upsert', 'iterator-sequencing', 'Math.sumPrecise',
    'uint8array-base64', 'canonical-tz', 'legacy-regexp', 'Error.isError', 'import-attributes', 'json-modules',
    'dynamic-import', 'import.meta', 'top-level-await', 'array-grouping', 'nonextensible-applies-to-private',
    'immutable-arraybuffer', 'await-dictionary', 'joint-iteration', 'Intl.Locale-info', 'Intl.DurationFormat',
    'Intl.Era-monthcode', 'iterator-chunking', 'iterator-includes', 'iterator-join', 'RegExp.escape',
    'Array.fromAsync', 'Iterator.prototype.join', 'error-stack-accessor',
}
EXCLUDED_DIRS = ('test/built-ins/Temporal/', 'test/built-ins/ShadowRealm/', 'test/language/module-code/',
                 'test/language/import/', 'test/language/export/', 'test/built-ins/AsyncDisposableStack/',
                 'test/built-ins/DisposableStack/', 'test/built-ins/SuppressedError/')
HOST_HOOKS = {'createRealm', 'evalScript', 'detachArrayBuffer', 'global', 'clearKeptObjects'}
USES_262 = re.compile(r'\$262(?:\.(\w+))?')
FRONT = re.compile(r'/\*---(.*?)---\*/', re.S)


def field_list(meta, name):
    inline = re.search(rf'^{name}:\s*\[(.*?)\]', meta, re.M | re.S)
    if inline:
        return [item.strip().strip('\'"') for item in inline.group(1).split(',') if item.strip()]
    block = re.search(rf'^{name}:\s*\n((?:\s+-\s*.*\n?)+)', meta, re.M)
    if block:
        return [line.strip()[1:].strip().strip('\'"') for line in block.group(1).splitlines() if line.strip()]
    return []


def negative(meta):
    found = re.search(r'^negative:\s*\n((?:[ \t]+.*\n?)+)', meta, re.M)
    if not found:
        return None
    phase = re.search(r'phase:\s*(\S+)', found.group(1))
    kind = re.search(r'type:\s*(\S+)', found.group(1))
    return {'phase': phase.group(1), 'type': kind.group(1)} if phase and kind else None


def hooks_ok(text):
    # Every use of $262 must name one of the hooks SPEC.md defines.
    return all(name in HOST_HOOKS for name in (m.group(1) for m in USES_262.finditer(text)))


harness = root / 'harness'
eligible = []
for path in sorted(root.glob('test/language/**/*.js')) + sorted(root.glob('test/built-ins/**/*.js')):
    rel = path.relative_to(root).as_posix()
    if path.name.endswith('_FIXTURE.js') or rel.startswith(EXCLUDED_DIRS):
        continue
    text = path.read_text(encoding='utf-8', errors='surrogateescape')
    front = FRONT.search(text)
    if not front:
        continue
    meta = front.group(1)
    flags = field_list(meta, 'flags')
    features = field_list(meta, 'features')
    includes = field_list(meta, 'includes')
    if 'module' in flags or 'CanBlockIsFalse' in flags or 'CanBlockIsTrue' in flags:
        continue
    if EXCLUDED_FEATURES.intersection(features):
        continue
    if any(not (harness / name).exists() for name in includes):
        continue
    if not hooks_ok(text) or not all(hooks_ok((harness / name).read_text()) for name in includes):
        continue
    neg = negative(meta)
    if neg and neg['phase'] == 'resolution':
        continue
    eligible.append({'id': rel, 'flags': flags, 'includes': includes, 'negative': neg, 'features': features})

step = len(eligible) / size
sample = [eligible[int(i * step)] for i in range(size)]
spec = task / 'spec'
if spec.exists():
    shutil.rmtree(spec)
needed = {'assert.js', 'sta.js', 'doneprintHandle.js'}
for test in sample:
    target = spec / 'test262' / test['id']
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(root / test['id'], target)
    needed.update(test['includes'])
(spec / 'harness').mkdir(parents=True)
for name in sorted(needed):
    shutil.copyfile(harness / name, spec / 'harness' / name)
shutil.copyfile(root / 'LICENSE', spec / 'LICENSE')
(spec / 'manifest.json').write_text(json.dumps([{k: t[k] for k in ('id', 'flags', 'includes', 'negative')} for t in sample], indent=0) + '\n')

groups, feats = {}, {}
for test in sample:
    parts = test['id'].split('/')
    groups[f'{parts[1]}/{parts[2]}'] = groups.get(f'{parts[1]}/{parts[2]}', 0) + 1
    for f in test['features']:
        feats[f] = feats.get(f, 0) + 1
hooks = sum(1 for t in sample if '$262' in (root / t['id']).read_text(encoding='utf-8', errors='surrogateescape')
            or any('$262' in (harness / n).read_text() for n in t['includes']))
print(json.dumps({
    'eligible': len(eligible), 'sample': len(sample), 'harness_files': len(needed), 'uses_262': hooks,
    'negative': sum(1 for t in sample if t['negative']), 'async': sum(1 for t in sample if 'async' in t['flags']),
    'onlyStrict': sum(1 for t in sample if 'onlyStrict' in t['flags']), 'raw': sum(1 for t in sample if 'raw' in t['flags']),
    'groups': len(groups), 'largest': sorted(groups.items(), key=lambda kv: -kv[1])[:12],
    'features': sorted(feats.items(), key=lambda kv: -kv[1]),
}))
