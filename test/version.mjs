import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const client = read('hot-client.cjs');

const react = {
  createElement: () => ({}),
  Fragment: {},
  memo: (f) => f,
  useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
  useEffect: () => {},
  useLayoutEffect: () => {},
  useRef: (v) => ({ current: v }),
  useCallback: (f) => f,
  useMemo: (f) => (typeof f === 'function' ? f() : f),
};
const ctx = {
  get: () => null,
  on: () => {},
  slots: { register: () => {}, inject: () => {} },
  effect: () => {},
};
const ENV = { react, ctx };

function load() {
  return new Function('ENV', '"use strict";' + client)(ENV);
}

test('package and runtime versions are declared', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(typeof pkg.name, 'string');
  assert.ok(pkg.name.length > 0);
  assert.equal(pkg.version, '0.11.4');
  assert.equal(pkg.engines.dsh, '>=0.3.0-rc.1');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.private, false);
  assert.equal(pkg.repository.url, 'git+https://github.com/sailoumili/dsh-docknote.git');
  assert.equal(pkg.homepage, 'https://github.com/sailoumili/dsh-docknote#readme');
  assert.equal(pkg.bugs.url, 'https://github.com/sailoumili/dsh-docknote/issues');
  assert.equal(new Set(pkg.keywords).size, pkg.keywords.length);
  assert.ok(pkg.dsh && pkg.dsh.bundle && typeof pkg.dsh.bundle.patch === 'string');
  assert.ok(pkg.dsh.client && pkg.dsh.client.platform === 'web');
  assert.equal(pkg.exports['./client'], './lib/client.js');
  assert.equal(pkg.exports['.'], './lib/index.js');
  assert.equal(Array.isArray(pkg.files), true);
  assert.ok(pkg.files.includes('cordis.patch.yml'));
  assert.equal(pkg.files.includes('test'), false);
  assert.equal(pkg.dependencies === undefined || Object.keys(pkg.dependencies).length === 0, true);
});

test('client runtime version is consistent and remains loadable', () => {
  const mod = load();
  assert.equal(typeof mod.version, 'string');
  assert.match(mod.version, /^0\.11\.4(?:\+[A-Za-z0-9._-]+)?$/);
  assert.equal(typeof mod.Body, 'function');
  assert.equal(typeof mod.teardown, 'function');
  assert.equal(typeof mod.css, 'string');
  assert.ok(mod.css.length > 2000);
  assert.equal(typeof mod._test, 'object');
  for (const key of [
    'parseDoc', 'serializeDoc', 'shiftKey', 'buildWeeks', 'matchTodoPrefix', 'docIsEmpty',
    'parseLine', 'serializeParts', 'matchShortcut', 'comboFromEvent', 'normalizeFloatRect',
    'enterPlan', 'backspacePlan', 'deletePlan', 'mergeKind', 'pasteLines', 'planPaste',
    'htmlToText', 'localizeParts', 'fitImageWidth', 'rightDividerEl', 'rightContentBodyOf',
    'panelRectOf', 'dockRectOf', 'qnClearStaleSqueeze',
  ]) {
    assert.equal(typeof mod._test[key], 'function', 'missing test hook ' + key);
  }
});

test('stylesheet preserves editor placeholder and read-only rules', () => {
  const css = load().css;
  assert.ok(css.includes('.qn-doc-ph'));
  assert.ok(css.includes('.qn-doc:focus-within ~ .qn-doc-ph'));
  assert.ok(css.includes('display:none!important'));
  assert.ok(css.includes('.qn-ro'));
  assert.ok(css.includes('.qn-filtered'));
  assert.ok(css.includes('.qn-imgobj-h'));
  assert.ok(css.includes('.qn-calday'));
});

test('runtime hot-reload and legacy storage keys are kept', () => {
  const pkg = JSON.parse(read('package.json'));
  for (const key of [
    'dsh-quicknote.position',
    'dsh-quicknote.rightSplit',
    'dsh-quicknote.leftHeight',
    'dsh-quicknote.floatRect',
    'dsh-quicknote.restored.0.11.1',
  ]) assert.ok(client.includes(key), 'storage key missing: ' + key);
  assert.ok(client.includes('window.__ModuleLoader__') === false);
  const loader = read('lib/client.js');
  assert.ok(loader.includes('window.__ModuleLoader__'));
  assert.ok(loader.includes(pkg.name));
  assert.ok(client.includes('function reconcileG('));
  assert.ok(client.includes('function qnClosedFloat('));
});

test('save guards and read-only/filter protections are present in code', () => {
  for (const marker of [
    'docRenderedSeqRef.current !== loadSeqRef.current',
    'loadedSeq !== loadSeqRef.current',
    'pausedRef.current',
    'flush(false)',
    'flush(true, true)',
    'docUntouched',
    'sendBeacon',
    'readOnlyRef.current',
  ]) assert.ok(client.includes(marker), 'save guard marker missing: ' + marker);
  assert.equal((client.match(/flush\(false\)/g) || []).length >= 2, true);
});

test('legacy version module still parses and exports metadata', () => {
  const mod = load();
  assert.equal(mod.version.split('+')[0], '0.11.4');
  assert.ok(typeof fileURLToPath(root) === 'string');
});
