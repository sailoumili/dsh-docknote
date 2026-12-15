import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const clientSrc = read('hot-client.cjs');

const baseReact = {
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
const baseCtx = {
  get: () => null,
  on: () => {},
  slots: { register: () => {}, inject: () => {} },
  effect: () => {},
};

function loadClient(overrides = {}) {
  const factory = new Function('ENV', '"use strict";' + clientSrc);
  return factory({ react: baseReact, ctx: baseCtx, require: () => null, ...overrides });
}

function sliceFunction(src, name) {
  const start = src.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'missing function ' + name);
  const rest = src.slice(start);
  const next = rest.slice(1).search(/\n(?:async )?function |\n(?:const|let|var) [A-Za-z_$][\w$]*\s*=|\nreturn\s*\{/);
  return next === -1 ? rest : rest.slice(0, next + 1);
}

function tabKindOf(src) {
  const m = /\bconst TAB_KIND\s*=\s*(['"])(.*?)\1/.exec(src);
  assert.ok(m, 'missing TAB_KIND declaration');
  return m[2];
}

function sliceArrowFunction(src, name) {
  const m = new RegExp('const ' + name + ' = (?:async )?\\(').exec(src);
  assert.ok(m, 'missing arrow function ' + name);
  const start = m.index;
  const bodyStart = src.indexOf('{', start);
  assert.notEqual(bodyStart, -1, 'missing body for ' + name);
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let i = bodyStart; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (lineComment) {
      if (ch === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (ch === '*' && next === '/') { blockComment = false; i++; }
      continue;
    }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') { lineComment = true; i++; continue; }
    if (ch === '/' && next === '*') { blockComment = true; i++; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  assert.fail('unterminated arrow function ' + name);
}

test('client loads in memory and exposes contract', () => {
  const mod = loadClient();
  assert.equal(typeof mod.version, 'string');
  assert.ok(mod.version);
  assert.equal(typeof mod.Body, 'function');
  assert.equal(typeof mod.teardown, 'function');
  assert.equal(typeof mod.css, 'string');
  assert.ok(mod.css.length > 2000);
  assert.equal(typeof mod._test, 'object');
  assert.equal(typeof mod._test.parseDoc, 'function');
});

test('document parsing, todo prefixes, serialization and emptiness', () => {
  const T = loadClient()._test;
  const doc = [
    '# heading',
    '- [ ] alpha',
    '- [x] beta',
    '<img src="images/a.png" width="320">',
    'plain line',
    '',
  ].join('\n');
  const blocks = T.parseDoc(doc);
  assert.deepEqual(blocks.map((b) => b.kind), ['text', 'todo', 'todo', 'text', 'text']);
  assert.equal(blocks[1].done, false);
  assert.equal(blocks[2].done, true);
  const img = blocks[3].parts.find((p) => p.t === 'img');
  assert.ok(img);
  assert.equal(img.src, 'images/a.png');
  assert.equal(img.width, 320);

  const out = T.serializeDoc(blocks);
  assert.ok(out.includes('- [ ] alpha\n'));
  assert.ok(out.includes('- [x] beta\n'));
  assert.ok(out.includes('<img src="images/a.png" width="320">\n'));
  assert.equal(T.serializeDoc(T.parseDoc(out)), out);
  assert.deepEqual(T.parseDoc(out).map((b) => b.kind), blocks.map((b) => b.kind));

  const prefixes = [
    ['- item', true, false, 'item'],
    ['- [ ] item', true, false, 'item'],
    ['- [x] item', true, true, 'item'],
    ['* [ ] item', true, false, 'item'],
    ['[] item', true, false, 'item'],
    ['[ ] item', true, false, 'item'],
    ['[x] item', true, true, 'item'],
    ['[X] item', true, true, 'item'],
    ['plain', false, false, 'plain'],
    ['-not-prefix', false, false, '-not-prefix'],
  ];
  for (const [line, isTodo, done, rest] of prefixes) {
    const m = T.matchTodoPrefix(line);
    if (!isTodo) {
      assert.equal(m, null, line);
      continue;
    }
    assert.ok(m, line);
    assert.equal(m.done, done, line);
    assert.equal(m.rest, rest, line);
  }

  const emptiness = [
    ['', true],
    ['\n\n', true],
    ['- [ ] \n- [x] \n', true],
    ['x\n', false],
    ['- [ ] item\n', false],
    ['<img src="images/a.png">\n', false],
  ];
  for (const [text, want] of emptiness) assert.equal(T.docIsEmpty(T.parseDoc(text)), want, JSON.stringify(text));
  assert.equal(T.docUntouched(T.parseDoc('')), true);
  assert.equal(T.docUntouched(T.parseDoc('\n\n')), false);
  assert.equal(T.docUntouched(T.parseDoc('- [ ] \n')), false);
});

test('inline parts: text and local images round-trip and external images are localized', () => {
  const T = loadClient()._test;
  const line = 'before <img src="images/a.png" width="120"> after';
  const parts = T.parseLine(line);
  assert.equal(parts.length, 3);
  assert.equal(parts[0].v, 'before ');
  assert.equal(parts[1].t, 'img');
  assert.equal(parts[1].width, 120);
  assert.equal(parts[2].v, ' after');
  assert.equal(T.serializeParts(parts), line);

  const ext = T.localizeParts(T.parseLine('a <img src="https://example.test/x.png" width="10"> b'));
  assert.equal(ext.dropped, 1);
  assert.equal(ext.parts.some((p) => p.t === 'img'), false);
  assert.equal(T.serializeParts(ext.parts), 'a  b');

  const local = T.localizeParts(T.parseLine('<img src="images/b.png">'));
  assert.equal(local.dropped, 0);
  assert.equal(local.parts[0].src, 'images/b.png');
  assert.equal(local.parts[0].width, 0);
  assert.equal(T.serializeParts(local.parts), '<img src="images/b.png">');
});

test('pure editor plans and image atomic operations', () => {
  const T = loadClient()._test;
  assert.equal(T.enterPlan({ atEnd: false }, [], 'text'), 'split');
  assert.equal(T.enterPlan({ atEnd: true }, [], 'text'), 'new-block');
  assert.equal(T.enterPlan({ atEnd: true }, [], 'todo'), 'new-block');

  const info = (o = {}) => ({ beforeImg: false, imgBefore: 0, atStart: false, atEnd: false, ...o });
  assert.equal(T.backspacePlan(info({ beforeImg: true, imgBefore: 1 }), [], 'todo', true), 'del-img');
  assert.equal(T.backspacePlan(info(), [], 'text', true), 'browser');
  assert.equal(T.backspacePlan(info({ atStart: true }), [], 'todo', true), 'todo-to-text');
  assert.equal(T.backspacePlan(info({ atStart: true }), [], 'todo', true, true), 'restore-prefix');
  assert.equal(T.backspacePlan(info({ atStart: true }), [], 'text', false), 'none');
  assert.equal(T.backspacePlan(info({ atStart: true }), [], 'text', true), 'drop-line');
  assert.equal(T.backspacePlan(info({ atStart: true }), [{ t: 'text', v: 'x' }], 'text', true), 'merge');

  assert.equal(T.deletePlan(info(), true, false), 'browser');
  assert.equal(T.deletePlan(info({ atEnd: true }), false, false), 'none');
  assert.equal(T.deletePlan(info({ atEnd: true }), true, true), 'del-img');
  assert.equal(T.deletePlan(info({ atEnd: true }), true, false), 'merge');

  assert.deepEqual(T.mergeKind({ kind: 'text', parts: [{ t: 'text', v: '' }] }, { kind: 'todo', done: true, parts: [] }), { kind: 'todo', done: true });
  assert.deepEqual(T.mergeKind({ kind: 'todo', done: true, parts: [{ t: 'text', v: 'x' }] }, { kind: 'text' }), { kind: 'todo', done: true });
  assert.deepEqual(T.mergeKind({ kind: 'text', parts: [{ t: 'text', v: 'x' }] }, { kind: 'todo', done: true }), { kind: 'text', done: false });

  const parts = T.parseLine('ab<img src="images/a.png" width="100">cd');
  assert.equal(T.rowUnits(parts), 5);
  assert.equal(T.imgCount(parts), 1);
  assert.equal(T.partsTextLen(parts), 4);
  assert.equal(T.isPureImage(T.parseLine('<img src="images/a.png">')), true);
  assert.equal(T.isPureImage(T.parseLine('x<img src="images/a.png">')), false);
  assert.equal(T.isEmptyParts(T.parseLine('  ')), true);
  assert.equal(T.isEmptyParts(parts), false);

  const left = T.sliceParts(parts, 0, 1);
  assert.equal(T.serializeParts(left), 'a');
  const withImg = T.sliceParts(parts, 1, 3);
  assert.equal(T.serializeParts(withImg), 'b<img src="images/a.png" width="100">');
  assert.equal(T.serializeParts(T.sliceParts(parts, 0, 5)), T.serializeParts(parts));
  assert.equal(T.serializeParts(T.sliceParts(parts, 4, 99)), 'd');

  const dropped = T.dropImgAt(parts, 0);
  assert.ok(dropped);
  assert.equal(dropped.at, 2);
  assert.equal(T.serializeParts(dropped.parts), 'abcd');
  assert.equal(T.dropImgAt(parts, 1), null);

  const split = T.splitPartsAt(parts, { textOff: 1, imgBefore: 0 });
  assert.equal(T.serializeParts(split[0]), 'a');
  assert.equal(T.serializeParts(split[1]), 'b<img src="images/a.png" width="100">cd');
  const split2 = T.splitPartsAt(parts, { textOff: 3, imgBefore: 1 });
  assert.equal(T.serializeParts(split2[0]), 'ab<img src="images/a.png" width="100">c');
  assert.equal(T.serializeParts(split2[1]), 'd');

  const inserted = T.insertPartsAt(T.parseLine('ac'), { textOff: 1, imgBefore: 0 }, T.parseLine('b'));
  assert.equal(T.serializeParts(inserted), 'abc');
  const insertedImg = T.insertPartsAt(T.parseLine('ac'), { textOff: 1, imgBefore: 0 }, [{ t: 'img', src: 'images/x.png', width: 80 }]);
  assert.equal(T.serializeParts(insertedImg), 'a<img src="images/x.png" width="80">c');
});

test('paste and HTML import preserve lines and drop remote images', () => {
  const T = loadClient()._test;
  assert.deepEqual(T.pasteLines('a\tb\r\nc\n\n'), ['a    b', 'c']);
  assert.deepEqual(T.pasteLines(''), ['']);

  const empty = T.planPaste(['- [ ] one', 'two'], { atStart: true, atEnd: true }, [], 'text');
  assert.equal(empty.emptyLine, true);
  assert.equal(empty.head.kind, 'todo');
  assert.equal(T.serializeDoc([empty.head, ...empty.inserts]), '- [ ] one\ntwo\n');

  const mid = T.planPaste(['X', 'Y'], { atStart: false, atEnd: false, textOff: 1, imgBefore: 0 }, T.parseLine('ab'), 'text');
  assert.equal(mid.emptyLine, false);
  assert.equal(mid.caretAt, 2);
  assert.equal(T.serializeDoc([mid.head, ...mid.inserts]), 'aXb\nY\n');

  const html = T.htmlToText('<p>a &amp; b</p><div>c<br>d</div><img src="https://example.test/x.png"><script>e</script>');
  assert.equal(html.dropped, 1);
  assert.equal(html.text.includes('a & b'), true);
  assert.equal(html.text.includes('c\nd'), true);
  assert.equal(html.text.includes('<img'), false);
});

test('calendar dates, month grids, pending-todo marks and offset eviction', () => {
  const T = loadClient()._test;
  assert.equal(T.shiftKey('2024-03-01', -1), '2024-02-29');
  assert.equal(T.shiftKey('2025-03-01', -1), '2025-02-28');
  assert.equal(T.shiftKey('2024-12-31', 1), '2025-01-01');
  assert.equal(T.shiftKey('2024-01-01', -1), '2023-12-31');

  const weeks = T.buildWeeks(2024, 1);
  assert.equal(weeks.length, 6);
  assert.equal(weeks.every((w) => w.length === 7), true);
  assert.equal(weeks.flat().filter((d) => !d.outside).length, 29);
  const keys = weeks.flat().map((d) => d.key);
  assert.equal(new Set(keys).size, 42);
  assert.equal(keys[0], '2024-01-28');

  const hits = (text, term) => JSON.stringify(T.matchOffsets(text, term));
  assert.equal(hits('Aa', 'a'), JSON.stringify([[0, 1], [1, 2]]));
  assert.equal(hits('x a[.*] y', '[.*]'), JSON.stringify([[3, 7]]));
  assert.equal(hits('abc', ''), JSON.stringify([]));
  assert.equal(hits('a\u00a0b', 'a b'), JSON.stringify([[0, 3]]));
  const api = runInNewContext(
    ['const noteOffsets = new Map();', sliceFunction(clientSrc, 'rememberOffset'), '({rememberOffset,noteOffsets})'].join('\n'),
    {},
  );
  for (let i = 0; i < 81; i++) api.rememberOffset('k' + i, i);
  assert.equal(api.noteOffsets.size, 80);
  assert.equal(api.noteOffsets.has('k0'), false);
  assert.equal(api.noteOffsets.has('k80'), true);
});

test('shortcuts match modifiers, letters, and IME state', () => {
  const T = loadClient()._test;
  const ev = (o) => ({ altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, key: '', ...o });
  assert.equal(T.matchShortcut(ev({ altKey: true, key: 't' }), 'Alt+T'), true);
  assert.equal(T.matchShortcut(ev({ altKey: true, key: 'T' }), 'Alt+T'), true);
  assert.equal(T.matchShortcut(ev({ key: 't' }), 'Alt+T'), false);
  assert.equal(T.matchShortcut(ev({ altKey: true, ctrlKey: true, key: 't' }), 'Alt+T'), false);
  assert.equal(T.matchShortcut(ev({ ctrlKey: true, shiftKey: true, key: 'k' }), 'Ctrl+Shift+K'), true);
  assert.equal(T.matchShortcut(ev({ ctrlKey: true, key: 'k' }), 'Ctrl+Shift+K'), false);
  assert.equal(T.matchShortcut(ev({ altKey: true, key: '\u00e9', code: 'KeyT' }), 'Alt+T'), true);
  assert.equal(T.matchShortcut(ev({ altKey: true, key: 't', isComposing: true }), 'Alt+T'), false);
  assert.equal(T.matchShortcut(ev({ altKey: true, key: 't', keyCode: 229 }), 'Alt+T'), false);
  assert.equal(T.comboFromEvent(ev({ altKey: true, key: 't' })), 'Alt+T');
  assert.equal(T.comboFromEvent(ev({ ctrlKey: true, altKey: true, shiftKey: true, key: ' ' })), 'Ctrl+Alt+Shift+Space');
  assert.equal(T.comboFromEvent(ev({ altKey: true, key: 'Alt' })), '');
});

test('floating window bounds stay inside a small viewport', () => {
  const T = loadClient()._test;
  const vw = 190;
  const vh = 160;
  const prevWindow = globalThis.window;
  const prevDoc = globalThis.document;
  globalThis.window = { innerWidth: vw, innerHeight: vh, addEventListener: () => {}, removeEventListener: () => {} };
  globalThis.document = {
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {} }),
    body: {},
  };
  try {
    for (const rect of [
      { x: -10, y: 400, width: 900, height: 900 },
      { x: 100, y: 80, width: 50, height: 50 },
      { x: 0, y: 0, width: 190, height: 120 },
    ]) {
      const r = T.normalizeFloatRect(rect);
      assert.ok(r.x >= 0 && r.y >= 0);
      assert.ok(r.x + r.width <= vw);
      assert.ok(r.y + r.height <= vh);
      assert.ok(r.width >= Math.min(220, vw));
      assert.ok(r.height >= Math.min(140, vh));
    }
    const box = T.dockRectOf('float', {
      left: { left: 0, top: 0, width: 120, height: 800 },
      right: { left: 150, top: 0, width: 40, height: 800 },
      vw: 190,
      vh: 120,
    });
    assert.ok(box.left >= 128, 'float must not overlap the left column');
    assert.ok(box.left + box.width <= vw - 8);
    assert.ok(box.top >= 0 && box.top + box.height <= vh);
    assert.ok(box.width >= 0 && box.height >= 140);
  } finally {
    if (prevWindow === undefined) delete globalThis.window; else globalThis.window = prevWindow;
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
  }
});

test('docking rectangles, panel inset and right bar geometry', () => {
  const T = loadClient()._test;
  const left = { left: 0, top: 0, width: 280, height: 800 };
  const right = { left: 800, top: 0, width: 480, height: 800 };
  const env = { left, right, vw: 1280, vh: 800, split: 0.4, leftHeight: 300, foot: { bottom: 790, settingsRowH: 40 } };

  const l = T.dockRectOf('left', env);
  assert.deepEqual(l, { left: 0, top: 450, width: 280, height: 300 });
  assert.equal(l.height, env.leftHeight);

  const rf = T.dockRectOf('right-full', env);
  assert.deepEqual(rf, right);

  const rb = T.dockRectOf('right-bottom', env);
  assert.equal(rb.left, 800);
  assert.equal(rb.width, 480);
  assert.equal(rb.height, 320);
  assert.equal(rb.top + rb.height, 800);

  const high = T.dockRectOf('right-bottom', { ...env, split: 0.95 });
  assert.equal(high.height, 680);
  const low = T.dockRectOf('right-bottom', { ...env, split: 0.01 });
  assert.equal(low.height, 120);

  const p = T.panelRectOf(rf, 12);
  assert.deepEqual(p, { left: 812, top: 0, width: 456, height: 800 });
  assert.equal(T.panelRectOf(rf, -4).left, 800);
  assert.equal(T.panelInsetPad() >= 0, true);

  assert.equal(T.sameRect({ left: 1, top: 2, width: 3, height: 4 }, { left: 1.2, top: 2.2, width: 3.2, height: 4.2 }), true);
  assert.equal(T.sameRect(null, null), true);
  assert.equal(T.sameRect({ left: 1 }, null), false);

  const r = T.rightRectForZones(1280, 800, left);
  assert.ok(r.width >= 300 && r.left + r.width === 1280);
  const fb = T.fallbackRightRectOf(1000, left);
  assert.equal(fb.left + fb.width, 1000);
  assert.ok(fb.width >= 300);
  assert.equal(T.contentAreaRect({ vw: 1280, vh: 800, left, right }).width, 520);
  const center = T.contentAreaRect({ vw: 1280, vh: 800, center: { left: 280, top: 0, width: 520, height: 800 } });
  assert.deepEqual(center, { left: 280, top: 0, width: 520, height: 800 });
});

test('floating close/restore logic recognizes only the current official tab kind', () => {
  const T = loadClient()._test;
  assert.equal(typeof T.qnClosedFloat, 'function');
  const kind = tabKindOf(clientSrc);
  assert.equal(kind, 'docknote');
  const row = { kind, sessionId: 'a' };
  assert.equal(T.qnClosedFloat('float', row, 'a', []), true);
  assert.equal(T.qnClosedFloat('float', row, 'a', [row]), false);
  assert.equal(T.qnClosedFloat('float', row, 'b', []), false);
  assert.equal(T.qnClosedFloat('float', null, 'a', []), false);
  assert.equal(T.qnClosedTab('right-full', row, 'a', []), true);
  assert.equal(T.qnClosedFloat('float', row, 'a', null), false);
  const legacy = { kind: 'quicknote', sessionId: 'a' };
  assert.equal(T.qnClosedFloat('float', legacy, 'a', []), false);
  assert.equal(T.qnClosedFloat('float', row, 'a', [legacy]), true);
});

test('right sidebar helpers select visible content, not hidden panes', () => {
  const T = loadClient()._test;
  const mkEl = (rect, style = {}) => ({
    _rect: rect,
    style: { ...style },
    children: [],
    getBoundingClientRect() { return { ...this._rect } },
    contains(el) { return el === this || this.children.includes(el) },
    querySelector() { return null },
    querySelectorAll() { return [] },
  });

  const pane = mkEl({ left: 800, top: 0, width: 480, height: 800 });
  const hiddenBody = mkEl({ left: 0, top: 0, width: 0, height: 0 }, { maxHeight: 'calc(100% - 200px)', overflow: 'auto' });
  const visibleBody = mkEl({ left: 800, top: 38, width: 480, height: 400 });
  const other = mkEl({ left: 0, top: 0, width: 0, height: 0 });
  pane.querySelectorAll = () => [hiddenBody, visibleBody];
  assert.equal(T.rightContentBodyOf(pane), visibleBody);
  pane.querySelectorAll = () => [hiddenBody, other];
  assert.equal(T.rightContentBodyOf(pane), null);

  hiddenBody.style.maxHeight = 'calc(100% - 320px)';
  hiddenBody.style.overflow = 'auto';
  T.qnClearStaleSqueeze(hiddenBody);
  assert.equal(hiddenBody.style.maxHeight, '');
  assert.equal(hiddenBody.style.overflow, '');
  const custom = mkEl({ left: 0, top: 0, width: 1, height: 1 }, { maxHeight: 'calc(100% - 10%)', overflow: 'scroll' });
  T.qnClearStaleSqueeze(custom);
  assert.equal(custom.style.maxHeight, 'calc(100% - 10%)');
  assert.equal(custom.style.overflow, 'scroll');
});

test('right divider selects the visible pane by depth and height', () => {
  const T = loadClient()._test;
  const prevWindow = globalThis.window;
  const prevDoc = globalThis.document;
  const mkEl = (rect, style = {}, kids = []) => {
    const el = {
      _rect: rect, style: { ...style }, children: kids, parentElement: null,
      getBoundingClientRect() { return { ...this._rect } },
      contains(target) { return target === this || this.children.some((c) => c.contains(target)) },
      querySelector() { return null },
      querySelectorAll() { return [] },
    };
    kids.forEach((c) => { c.parentElement = el });
    return el;
  };
  const surface = mkEl({ left: 800, top: 0, width: 480, height: 800 });
  const paneBody = mkEl({ left: 800, top: 38, width: 480, height: 762 });
  const pane = mkEl({ left: 800, top: 0, width: 480, height: 800 }, { borderLeftWidth: '1px' }, [paneBody]);
  const visibleBody = mkEl({ left: 800, top: 38, width: 480, height: 762 });
  surface.children = [pane];
  pane.parentElement = surface;
  surface.querySelectorAll = (sel) => (String(sel).includes('paneBody') ? [paneBody] : []);
  pane.querySelectorAll = (sel) => (String(sel).includes('paneBody') ? [visibleBody] : []);
  visibleBody.parentElement = pane;
  globalThis.window = { getComputedStyle: (el) => el.style };
  globalThis.document = { querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {} }) };
  try {
    assert.equal(T.rightContentBodyOf(pane), visibleBody);
    assert.equal(T.rightDividerEl(surface), pane);
  } finally {
    if (prevWindow === undefined) delete globalThis.window; else globalThis.window = prevWindow;
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
  }
});

test('range and character selection operations preserve data', () => {
  const T = loadClient()._test;
  const doc = T.parseDoc('- [ ] one\n- [x] two\nplain\n- [ ] three\n');
  const allTodo = T.rangeAllTodo(doc, 0, 1);
  assert.equal(allTodo, true);
  assert.equal(T.rangeAllTodo(doc, 0, 2), false);

  const toggled = T.toggleTodoRange(doc, 1, 2);
  assert.equal(toggled[1].kind, 'todo');
  assert.equal(toggled[1].done, true);
  assert.equal(toggled[2].kind, 'todo');
  assert.equal(toggled[2].done, false);
  const untoggled = T.toggleTodoRange(doc, 0, 1);
  assert.equal(untoggled[0].kind, 'text');
  assert.equal(untoggled[1].kind, 'text');
  assert.equal(untoggled[3].kind, 'todo');

  const done = T.toggleDoneRange(doc, 0, 2);
  assert.equal(done[0].done, true);
  assert.equal(done[1].done, true);
  assert.equal(done[2].kind, 'text');
  assert.equal(T.toggleDoneRange(doc, 2, 2), null);
  assert.equal(T.rangeMarkdown(doc, 0, 1), '- [ ] one\n- [x] two\n');

  const removed = T.deleteRange(doc, 0, 1);
  assert.equal(removed.length, 2);
  assert.equal(removed[0].kind, 'text');
  assert.equal(T.deleteRange(doc, 0, 3).length, 1);

  const sel = { anchor: { rowId: doc[1].id, off: 4 }, head: { rowId: doc[2].id, off: 2 } };
  const n = T.normSel(doc, sel);
  assert.equal(n.from.rowId, doc[1].id);
  assert.equal(n.to.rowId, doc[2].id);
  assert.equal(n.sameRow, false);
  assert.equal(n.empty, false);
  const reversed = T.normSel(doc, { anchor: sel.head, head: sel.anchor });
  assert.deepEqual(reversed.from, n.from);
  assert.deepEqual(reversed.to, n.to);
  assert.equal(T.selUnitsCount(doc, sel), 2);
  const whole = T.selWholeDoc(doc);
  assert.equal(T.selUnitsCount(doc, whole), T.rowUnits(doc[0].parts) + T.rowUnits(doc[1].parts) + T.rowUnits(doc[2].parts) + T.rowUnits(doc[3].parts));
});

test('image width fit and style/asset hooks remain usable', () => {
  const T = loadClient()._test;
  assert.equal(T.fitImageWidth(0, 100, 480), 0);
  assert.equal(T.fitImageWidth(1200, 800, 480), 480);
  assert.equal(T.fitImageWidth(300, 200, 480), 300);
  assert.equal(T.fitImageWidth(2000, 1000, 480), 480);
  assert.ok(T.fitImageWidth(100, 100, 30) >= 40);
  const mod = loadClient();
  assert.ok(mod.css.includes('.qn-doc-ph'));
  assert.ok(mod.css.includes(':focus-within'));
  assert.ok(mod.css.includes('display:none'));
});

test('DOM-backed line serialization and partial-copy slices use stable units', () => {
  const T = loadClient()._test;
  const textNode = (value) => ({ nodeType: 3, nodeValue: value, get textContent() { return value } });
  const elem = (tagName, attrs = {}, kids = []) => ({
    nodeType: 1, tagName, attrs, childNodes: kids,
    classList: { contains: (c) => String(attrs.class || '').split(/\s+/).includes(c) },
    getAttribute: (k) => attrs[k] ?? null,
    textContent: kids.map((k) => k.nodeValue || k.textContent || '').join(''),
  });
  const image = elem('SPAN', { class: 'qn-imgobj', 'data-src': 'images/a.png', 'data-width': '100' });
  const box = elem('SPAN', { class: 'qn-box' });
  const br = elem('BR');
  const line = elem('DIV', { class: 'qn-line', 'data-kind': 'todo', 'data-done': '1' }, [textNode('ab'), image, textNode('cd'), box, br]);
  assert.equal(T.qnLineKind(line), 'todo');
  assert.equal(T.qnLineDone(line), true);
  assert.equal(T.qnHasInline(line), true);
  assert.equal(T.qnReadLineInline(line), 'ab<img src="images/a.png" width="100">cd');
  assert.equal(T.qnSerializeLineEl(line), '- [x] ab<img src="images/a.png" width="100">cd');

  const items = T.qnInlineItems(line);
  assert.equal(T.qnItemsUnits(items), 5);
  assert.equal(T.qnSliceItemsMarkdown(items, 0, 5, '- [x] '), '- [x] ab<img src="images/a.png" width="100">cd');
  assert.equal(T.qnSliceLineMarkdown(line, 0, 2), '- [x] ab');
  assert.equal(T.qnSliceLineMarkdown(line, 1, 3), 'b<img src="images/a.png" width="100">');
  assert.equal(T.qnSliceLineMarkdown(line, 4, 5), 'd');
  assert.equal(T.qnSliceLineMarkdown(line, 3, 4), 'c');
  const text = textNode('xy');
  const offsetLine = elem('DIV', { class: 'qn-line', 'data-kind': 'text' }, [textNode('ab'), image, text]);
  assert.equal(T.qnOffsetIn(offsetLine, text, 1), 4);
  assert.equal(T.qnOffsetIn(offsetLine, offsetLine, 2), 3);
  assert.equal(T.qnOffsetIn(offsetLine, offsetLine, 3), 5);

  const plain = elem('DIV', { class: 'qn-line', 'data-kind': 'text' }, [textNode(' \u00a0plain  ')]);
  assert.equal(T.qnReadLineInline(plain), '  plain');
  assert.equal(T.qnSerializeLineEl(plain), '  plain');
  const blank = elem('DIV', { class: 'qn-line', 'data-kind': 'text' }, [br]);
  assert.equal(T.qnHasInline(blank), false);
  assert.equal(T.qnSerializeLineEl(blank), '');
});

test('todo DOM identity helpers toggle without touching content', () => {
  const T = loadClient()._test;
  assert.equal(typeof T.qnGripHit, 'function');
  assert.equal(typeof T.qnGripKind, 'function');
  assert.equal(T.qnGripKind('todo'), 'text');
  assert.equal(T.qnGripKind('text'), 'todo');
  for (const [x, y, hit] of [[2, 10, true], [19, 29, true], [20, 10, false], [1, 10, false], [10, 30, false], [5, 9, false]]) {
    assert.equal(T.qnGripHit(x, y, { left: 20, top: 10 }, 20), hit);
  }
});

test('pending-todo calendar marks follow day scope and file mtime', () => {
  const T = loadClient()._test;
  const recordPending = T.recordPending;
  assert.equal(typeof recordPending, 'function');
  const key = '2026-12-13.md';
  for (const [text, want] of [
    ['- [ ] item\n', true],
    ['* [ ] item\n', true],
    ['- [x] done\n', false],
    ['- [ ]  \nbody\n', false],
    ['plain\n', false],
  ]) {
    const got = recordPending('day', key, { text, mtimeMs: 11 });
    assert.equal(got, want, JSON.stringify(text));
  }
  assert.equal(recordPending('session', key, { text: '- [ ] x', mtimeMs: 1 }), false);
  assert.equal(recordPending('day', 'not-a-day.md', { text: '- [ ] x', mtimeMs: 1 }), false);
});

test('closing the DockNote tab returns left, unlike collapsing the sidebar or switching sessions', () => {
  const { qnClosedTab } = loadClient()._test;
  const row = { kind: tabKindOf(clientSrc), sessionId: 'a', tabId: 'note' };
  const file = { kind: 'file', sessionId: 'a', tabId: 'readme' };
  assert.equal(qnClosedTab('right-full', row, 'a', [file]), true);
  assert.equal(qnClosedTab('right-full', row, 'a', [file, row]), false);
  assert.equal(qnClosedTab('right-full', row, 'b', []), false);
  assert.equal(qnClosedTab('right-full', row, undefined, []), false);
  assert.equal(qnClosedTab('right-full', null, 'a', []), false);
  assert.equal(qnClosedTab('right-bottom', row, 'a', []), false);
});

test('closed floating tab is detected only for the same session', () => {
  const T = loadClient()._test;
  assert.equal(typeof T.qnClosedFloat, 'function');
  const kind = tabKindOf(clientSrc);
  assert.equal(kind, 'docknote');
  const row = { kind, sessionId: 'a' };
  assert.equal(T.qnClosedFloat('float', row, 'a', []), true);
  assert.equal(T.qnClosedFloat('float', row, 'a', [row]), false);
  assert.equal(T.qnClosedFloat('float', row, 'b', []), false);
  assert.equal(T.qnClosedFloat('float', null, 'a', []), false);
  assert.equal(T.qnClosedTab('right-full', row, 'a', []), true);
  assert.equal(T.qnClosedFloat('float', row, 'a', null), false);
  const legacy = { kind: 'quicknote', sessionId: 'a' };
  assert.equal(T.qnClosedFloat('float', legacy, 'a', []), false);
  assert.equal(T.qnClosedFloat('float', row, 'a', [legacy]), true);
});

test('ourTabRow uses the same real TAB_KIND and does not adopt legacy quicknote rows', () => {
  const T = loadClient()._test;
  const kind = tabKindOf(clientSrc);
  assert.equal(kind, 'docknote');
  const api = runInNewContext([
    'const TAB_KIND = globalThis.__kind;',
    sliceFunction(clientSrc, 'ourTabRow'),
    'ourTabRow',
  ].join('\n'), { __kind: kind });
  const row = { kind, tabId: 't1', sessionId: 'a' };
  const legacy = { kind: 'quicknote', tabId: 'old', sessionId: 'a' };
  const sr = (rows, mounted = 'a') => ({
    openTabs: { getSnapshot: () => rows },
    mounted: { getSnapshot: () => mounted },
  });
  assert.equal(api(sr([row])), row);
  assert.equal(api(sr([legacy])), null);
  assert.equal(api(sr([legacy, row])), row);
  assert.equal(api(sr([row], 'b')), null);
  assert.equal(api(sr([row], null)), row);
  // A legacy row must not be counted as the open official card by qnClosedFloat either.
  assert.equal(T.qnClosedFloat('float', row, 'a', [legacy]), true);
  assert.equal(T.qnClosedFloat('float', row, 'a', [row]), false);
});

test('paragraph grip hit area and todo toggle identity', () => {
  const T = loadClient()._test;
  assert.equal(T.qnGripKind('todo'), 'text');
  assert.equal(T.qnGripKind('text'), 'todo');
  for (const [x, y, hit] of [[2, 10, true], [19, 29, true], [20, 10, false], [1, 10, false], [10, 30, false], [5, 9, false]]) {
    assert.equal(T.qnGripHit(x, y, { left: 20, top: 10 }, 20), hit);
  }
});

test('position reconcile restores left only when the floating card was already closed', () => {
  const prev = {
    localStorage: globalThis.localStorage,
    window: globalThis.window,
    document: globalThis.document,
    G: globalThis.__dshQuicknote,
  };
  try {
    globalThis.window = { innerWidth: 1280, innerHeight: 800 };
    globalThis.document = { documentElement: { lang: 'en' }, hidden: false };
    const make = (stored, row, snapshot) => {
      delete globalThis.__dshQuicknote;
      const saved = new Map();
      if (stored != null) saved.set('dsh-quicknote.position', stored);
      globalThis.localStorage = {
        getItem: (k) => saved.has(k) ? saved.get(k) : null,
        setItem: (k, v) => saved.set(k, v),
      };
      const T = loadClient()._test;
      assert.equal(typeof T.reconcileG, 'function');
      T.reconcileG({ get: (name) => (name === 'sidebarRight'
        ? { openTabs: { getSnapshot: () => snapshot } }
        : null) });
      return { pos: globalThis.__dshQuicknote.pos, saved };
    };
    const kind = tabKindOf(clientSrc);
    const row = { kind, tabId: 't1', sessionId: 'a' };
    assert.equal(make('float', null, []).pos, 'left');
    assert.equal(make('right-full', null, []).pos, 'left');
    assert.equal(make('float', row, [row]).pos, 'float');
    assert.equal(make('right-bottom', null, []).pos, 'right-bottom');
    const legacy = { kind: 'quicknote', tabId: 'legacy', sessionId: 'a' };
    assert.equal(make('float', null, [legacy]).pos, 'left');
    assert.equal(make('float', legacy, [legacy]).pos, 'left');
  } finally {
    for (const [key, value] of [
      ['localStorage', prev.localStorage],
      ['window', prev.window],
      ['document', prev.document],
      ['__dshQuicknote', prev.G],
    ]) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});

test('save-as helpers normalize names and preserve the original conflict on a same-name failure', () => {
  const T = loadClient()._test;
  assert.equal(typeof T.saveAsRel, 'function');
  assert.equal(typeof T.saveAsConflictState, 'function');

  assert.equal(T.saveAsRel({ name: '  plan.md  ' }, 'fallback'), 'plan.md');
  assert.equal(T.saveAsRel({ name: 'plan.MD' }, 'fallback'), 'plan.md');
  assert.equal(T.saveAsRel({ name: 'a/b' }, 'fallback'), 'a-b.md');
  assert.equal(T.saveAsRel({ name: 'note' }, 'fallback'), 'note.md');
  assert.equal(T.saveAsRel({ name: '' }, '2026-12-15-copy'), '2026-12-15-copy.md');
  assert.equal(T.saveAsRel({ name: '   ' }, 'fallback'), 'fallback.md');
  assert.equal(T.saveAsRel({ name: '' }, 'a/b'), 'a-b.md');
  assert.equal(T.saveAsRel({}, ''), '');
  assert.equal(T.saveAsRel(null, ''), '');

  const original = { bytes: 120, writeBytes: 42, name: 'note', saveAs: true, targetExists: false, orig: null };
  const response = { ok: false, error: 'changed', bytes: 120, writeBytes: 42, mtimeMs: 99 };
  const state = T.saveAsConflictState(original, response, 'note.md');
  assert.equal(state.targetExists, true);
  assert.equal(state.target, 'note.md');
  assert.equal(state.name, 'note');
  assert.equal(state.saveAs, true);
  assert.equal(state.bytes, 120);
  assert.equal(state.writeBytes, 42);
  assert.deepEqual(state.orig, original);
  assert.notEqual(state, original);
  assert.equal(original.targetExists, false);
  assert.equal(original.target, undefined);

  const retry = T.saveAsConflictState(state, { bytes: 200, writeBytes: 30 }, 'note-2.md');
  assert.equal(retry.target, 'note-2.md');
  assert.equal(retry.name, 'note-2');
  assert.equal(retry.bytes, 200);
  assert.equal(retry.writeBytes, 30);
  assert.deepEqual(retry.orig, original);
  assert.notEqual(retry.orig, state);
});

test('same-name save-as failure keeps the original note state and never forces a write', async () => {
  const T = loadClient()._test;
  const calls = { posts: [], statuses: [], conflicts: [], recordPending: [], overrides: [] };
  let nextResponse;
  let text = 'my text';
  const ctx = {
    saveAsBusyRef: { current: false },
    revRef: { current: 5 },
    scopeRef: { current: 'day' },
    relRef: { current: 'note.md' },
    mtimeRef: { current: 111 },
    existsRef: { current: true },
    dirtyRef: { current: true },
    pausedRef: { current: false },
    skipLoadRef: { current: null },
    saveAsConflictState: T.saveAsConflictState,
    tr: (key) => key,
    errText: (error) => String(error),
    currentText: () => text,
    apiPost: async (sub, body) => {
      calls.posts.push({ sub, body: JSON.parse(JSON.stringify(body)) });
      return nextResponse;
    },
    setConflict: (value) => calls.conflicts.push(value),
    setStatus: (value) => calls.statuses.push(value),
    setRelOverride: (value) => calls.overrides.push(value),
    recordPending: (...args) => calls.recordPending.push(args),
  };
  const api = runInNewContext([
    sliceArrowFunction(clientSrc, 'commitSaveAs'),
    sliceArrowFunction(clientSrc, 'doSaveAsTo'),
    '({commitSaveAs,doSaveAsTo})',
  ].join('\n'), ctx);

  const original = { bytes: 120, writeBytes: 42, name: 'note', saveAs: true, targetExists: false, orig: null };
  nextResponse = { ok: false, error: 'changed', bytes: 120, writeBytes: 42, mtimeMs: 99 };
  const result = await api.doSaveAsTo('note.md', false, original);
  assert.equal(result, false);
  assert.equal(calls.posts.length, 1);
  assert.equal(calls.posts[0].sub, 'save');
  assert.deepEqual(calls.posts[0].body, {
    scope: 'day', rel: 'note.md', text: 'my text', ifMtimeMs: 0, force: false,
  });
  assert.equal(ctx.relRef.current, 'note.md');
  assert.equal(ctx.mtimeRef.current, 111);
  assert.equal(ctx.existsRef.current, true);
  assert.equal(ctx.dirtyRef.current, true);
  assert.equal(ctx.skipLoadRef.current, null);
  assert.equal(calls.overrides.length, 0);
  assert.equal(ctx.revRef.current, 5);
  assert.equal(ctx.pausedRef.current, true);
  assert.equal(ctx.saveAsBusyRef.current, false);
  assert.equal(calls.recordPending.length, 0);
  assert.deepEqual(calls.statuses, ['status.saveAsExists']);
  assert.equal(calls.conflicts.length, 1);
  const conflict = calls.conflicts[0];
  assert.equal(conflict.targetExists, true);
  assert.equal(conflict.target, 'note.md');
  assert.equal(conflict.name, 'note');
  assert.equal(conflict.bytes, 120);
  assert.equal(conflict.writeBytes, 42);
  assert.deepEqual(conflict.orig, original);
  assert.equal(original.targetExists, false);
  assert.equal(original.target, undefined);

  nextResponse = { ok: false, error: 'changed', bytes: 200, writeBytes: 30, mtimeMs: 100 };
  assert.equal(await api.doSaveAsTo('note-2.md', false, conflict), false);
  assert.equal(calls.posts[1].body.rel, 'note-2.md');
  assert.equal(calls.posts[1].body.force, false);
  assert.equal(calls.posts[1].body.ifMtimeMs, 0);
  const retry = calls.conflicts[1];
  assert.equal(retry.target, 'note-2.md');
  assert.equal(retry.name, 'note-2');
  assert.deepEqual(retry.orig, original);
  assert.equal(ctx.relRef.current, 'note.md');
  assert.equal(ctx.mtimeRef.current, 111);
  assert.equal(ctx.existsRef.current, true);
  assert.equal(ctx.dirtyRef.current, true);

  nextResponse = { ok: true, mtimeMs: 222, bytes: 7 };
  assert.equal(await api.doSaveAsTo('note-2.md', false, retry), true);
  assert.equal(calls.posts[2].body.force, false);
  assert.equal(calls.posts[2].body.ifMtimeMs, 0);
  assert.equal(ctx.relRef.current, 'note-2.md');
  assert.equal(ctx.mtimeRef.current, 222);
  assert.equal(ctx.existsRef.current, true);
  assert.equal(ctx.dirtyRef.current, false);
  assert.equal(ctx.pausedRef.current, false);
  assert.equal(ctx.skipLoadRef.current, 'note-2.md');
  assert.deepEqual(calls.overrides, ['note-2.md']);
  assert.deepEqual(JSON.parse(JSON.stringify(calls.recordPending)), [['day', 'note-2.md', { text: 'my text', mtimeMs: 222 }]]);
  assert.equal(calls.conflicts[calls.conflicts.length - 1], null);
  assert.equal(calls.statuses[calls.statuses.length - 1], 'status.savedAs');

  // Only the explicit "overwrite target" action may pass force: true.
  nextResponse = { ok: true, mtimeMs: 333, bytes: 7 };
  assert.equal(await api.doSaveAsTo('note.md', true, original), true);
  assert.equal(calls.posts[3].body.force, true);
  assert.equal(calls.posts[3].body.ifMtimeMs, 0);
  assert.match(clientSrc, /await doSaveAsTo\(newRel, false, cur\);/);
  assert.match(clientSrc, /await doSaveAsTo\(targetRel, true, cur\);/);
});

test('save-as helper states copy, keep target/orig, clear errors on input, and normalize the default name', () => {
  const T = loadClient()._test;
  assert.equal(typeof T.saveAsErrorState, 'function');
  assert.equal(typeof T.saveAsDefaultName, 'function');
  assert.equal(typeof T.saveAsNameInput, 'function');

  assert.equal(T.saveAsDefaultName(' 2026-12-15-copy '), '2026-12-15-copy');
  assert.equal(T.saveAsDefaultName('2026-12-15-copy.md'), '2026-12-15-copy');
  assert.equal(T.saveAsDefaultName('a/b:c*?"<>|d.MD'), 'a-b-c------d');
  assert.equal(T.saveAsDefaultName('   '), '');
  assert.equal(T.saveAsDefaultName(null), '');
  assert.equal(T.saveAsDefaultName(undefined), '');

  const base = {
    bytes: 120, writeBytes: 42, name: 'note-2', saveAs: true, targetExists: true,
    target: 'note-2.md', orig: { bytes: 10, writeBytes: 20, name: 'note', saveAs: true },
    error: 'old error',
  };
  const original = JSON.parse(JSON.stringify(base));
  const errored = T.saveAsErrorState(base, 'disk full');
  assert.deepEqual(errored, { ...base, saveAs: true, error: 'disk full' });
  assert.notEqual(errored, base);
  assert.deepEqual(base, original);
  assert.equal(T.saveAsErrorState(null, null).error, '');
  assert.equal(T.saveAsErrorState(base, null).error, '');
  assert.equal(T.saveAsErrorState(base, 0).error, '0');
  assert.equal(T.saveAsErrorState(base, undefined).error, '');
  assert.equal(T.saveAsErrorState(base, 'x').target, 'note-2.md');
  assert.deepEqual(T.saveAsErrorState(base, 'x').orig, original.orig);

  const renamed = T.saveAsNameInput(base, 'other');
  assert.equal(renamed.name, 'other');
  assert.equal(renamed.target, undefined);
  assert.equal(renamed.error, '');
  assert.equal(renamed.targetExists, true);
  assert.equal(renamed.saveAs, true);
  assert.deepEqual(renamed.orig, original.orig);
  assert.notEqual(renamed, base);
  assert.equal(base.name, 'note-2');
  assert.equal(base.target, 'note-2.md');
  assert.equal(base.error, 'old error');
  assert.equal(T.saveAsNameInput(null, 'x').name, 'x');
  assert.equal(T.saveAsNameInput(base, null).name, '');
  assert.equal(T.saveAsNameInput(base, undefined).name, '');

  const changed = T.saveAsConflictState(base, { bytes: 9, writeBytes: 8 }, 'other.md');
  assert.equal(changed.error, '');
  assert.equal(changed.target, 'other.md');
  assert.deepEqual(changed.orig, original.orig);
});

test('save-as non-changed failures keep the dialog open with an inline error and never force a write', async () => {
  const T = loadClient()._test;
  const calls = { posts: [], statuses: [], conflicts: [], recordPending: [], overrides: [] };
  let nextResponse;
  let shouldThrow = false;
  const ctx = {
    saveAsBusyRef: { current: false },
    deleteBusyRef: { current: false },
    revRef: { current: 5 },
    scopeRef: { current: 'day' },
    relRef: { current: 'note.md' },
    mtimeRef: { current: 111 },
    existsRef: { current: true },
    dirtyRef: { current: true },
    pausedRef: { current: false },
    skipLoadRef: { current: null },
    saveAsErrorState: T.saveAsErrorState,
    tr: (key, vars) => key + (vars && vars.error ? ':' + vars.error : ''),
    errText: (error) => 'ERR:' + String(error),
    currentText: () => 'my text',
    apiPost: async (sub, body) => {
      calls.posts.push({ sub, body: JSON.parse(JSON.stringify(body)) });
      if (shouldThrow) throw new Error('offline');
      return nextResponse;
    },
    setConflict: (value) => calls.conflicts.push(value),
    setStatus: (value) => calls.statuses.push(value),
    setRelOverride: (value) => calls.overrides.push(value),
    recordPending: (...args) => calls.recordPending.push(args),
  };
  const api = runInNewContext([
    sliceArrowFunction(clientSrc, 'commitSaveAs'),
    sliceArrowFunction(clientSrc, 'doSaveAsTo'),
    '({commitSaveAs,doSaveAsTo})',
  ].join('\n'), ctx);

  const cur = {
    bytes: 120, writeBytes: 42, name: 'note-2', saveAs: true, targetExists: true,
    target: 'note-2.md', orig: { bytes: 1, writeBytes: 2, name: 'note', saveAs: true },
  };
  const snapshot = JSON.parse(JSON.stringify(cur));
  nextResponse = { ok: false, error: 'write-failed:EACCES' };
  assert.equal(await api.doSaveAsTo('note-2.md', false, cur), false);
  assert.equal(calls.posts[0].body.force, false);
  assert.equal(calls.posts[0].body.ifMtimeMs, 0);
  assert.equal(calls.posts[0].body.rel, 'note-2.md');
  assert.deepEqual(calls.statuses, ['status.saveAsError:ERR:write-failed:EACCES']);
  assert.equal(calls.conflicts.length, 1);
  assert.equal(calls.conflicts[0].error, 'status.saveAsError:ERR:write-failed:EACCES');
  assert.equal(calls.conflicts[0].target, 'note-2.md');
  assert.equal(calls.conflicts[0].saveAs, true);
  assert.equal(calls.conflicts[0].name, 'note-2');
  assert.deepEqual(calls.conflicts[0].orig, snapshot.orig);
  assert.deepEqual(cur, snapshot);
  assert.equal(ctx.relRef.current, 'note.md');
  assert.equal(ctx.mtimeRef.current, 111);
  assert.equal(ctx.existsRef.current, true);
  assert.equal(ctx.dirtyRef.current, true);
  assert.equal(ctx.skipLoadRef.current, null);
  assert.equal(ctx.saveAsBusyRef.current, false);
  assert.equal(calls.overrides.length, 0);
  assert.equal(calls.recordPending.length, 0);
  assert.equal(ctx.pausedRef.current, false);

  shouldThrow = true;
  assert.equal(await api.doSaveAsTo('note-2.md', false, cur), false);
  assert.deepEqual(calls.statuses.slice(1), ['status.saveAsNet']);
  const net = calls.conflicts[1];
  assert.equal(net.error, 'status.saveAsNet');
  assert.equal(net.target, 'note-2.md');
  assert.equal(net.targetExists, true);
  assert.equal(net.saveAs, true);
  assert.deepEqual(net.orig, snapshot.orig);
  assert.equal(ctx.saveAsBusyRef.current, false);
  assert.equal(ctx.relRef.current, 'note.md');
  assert.equal(ctx.dirtyRef.current, true);

  shouldThrow = false;
  ctx.deleteBusyRef.current = true;
  assert.equal(await api.doSaveAsTo('note-2.md', false, cur), false);
  assert.equal(calls.posts.length, 2);
  assert.equal(ctx.saveAsBusyRef.current, false);
  ctx.deleteBusyRef.current = false;
});

test('delete locks freeze scope, rel, and load sequence', () => {
  const T = loadClient()._test;
  assert.equal(typeof T.deleteLock, 'function');
  assert.equal(typeof T.deleteTargetMatches, 'function');
  const lock = T.deleteLock('day', '2026-12-15.md', 7);
  assert.deepEqual(lock, { scope: 'day', rel: '2026-12-15.md', seq: 7 });
  assert.equal(T.deleteTargetMatches(lock, 'day', '2026-12-15.md', 7), true);
  assert.equal(T.deleteTargetMatches(lock, 'session', '2026-12-15.md', 7), false);
  assert.equal(T.deleteTargetMatches(lock, 'day', 'other.md', 7), false);
  assert.equal(T.deleteTargetMatches(lock, 'day', '2026-12-15.md', 8), false);
  assert.equal(T.deleteTargetMatches(null, 'day', '2026-12-15.md', 7), false);
  assert.equal(T.deleteLock('day', '', 7), null);
  assert.equal(T.deleteLock('day', '   ', 7), null);
  assert.equal(T.deleteLock('day', null, 7), null);
  assert.equal(T.deleteLock('day', undefined, 7), null);
  assert.equal(T.deleteLock(null, 'note.md', 0).scope, '');
  assert.equal(T.deleteLock('day', 'note.md', undefined).seq, undefined);
});

test('delete flow waits for pending saves, sends only the locked target, and cleans up on every exit', async () => {
  const T = loadClient()._test;
  assert.equal(typeof T.deleteNoteFlow, 'function');

  const make = (overrides = {}) => {
    const events = [];
    const state = { scope: 'day', rel: 'note.md', seq: 3, canDelete: true, confirm: true, begin: true };
    const deps = {
      lock: () => { events.push('lock'); return T.deleteLock(state.scope, state.rel, state.seq); },
      canDelete: () => { events.push('canDelete'); return state.canDelete; },
      confirm: async () => { events.push('confirm'); return state.confirm; },
      sameTarget: (lk) => { events.push('sameTarget'); return T.deleteTargetMatches(lk, state.scope, state.rel, state.seq); },
      begin: () => { events.push('begin'); return state.begin; },
      waitPending: async () => { events.push('waitPending'); },
      send: async (lk) => { events.push('send:' + lk.scope + '/' + lk.rel); return { ok: true, mode: 'trash', irreversible: false }; },
      onGone: (r) => { events.push('onGone:' + r.mode); },
      onFailed: (r) => { events.push('onFailed'); },
      onNetFailed: (e) => { events.push('onNetFailed:' + e.message); },
      end: () => { events.push('end'); },
      ...overrides,
    };
    return { deps, events, state };
  };

  let { deps, events, state } = make();
  const current = () => ({ deps, events, state });
  const reset = (overrides) => {
    const next = make(overrides);
    deps = next.deps; events = next.events; state = next.state;
    return next;
  };
  let r = await T.deleteNoteFlow(deps);
  assert.deepEqual(r, { ok: true, gone: false });
  assert.deepEqual(events, ['lock', 'canDelete', 'confirm', 'sameTarget', 'begin', 'waitPending', 'sameTarget', 'send:day/note.md', 'sameTarget', 'onGone:trash', 'end']);

  reset({ send: async (lk) => { events.push('send:' + lk.rel); return { ok: true, mode: 'purge', irreversible: true }; } });
  r = await T.deleteNoteFlow(deps);
  assert.deepEqual(r, { ok: true, gone: true });
  assert.deepEqual(events.slice(-4), ['send:note.md', 'sameTarget', 'onGone:purge', 'end']);

  reset({ send: async () => ({ ok: true, mode: 'trash', irreversible: true }) });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: true, gone: true });

  reset({ lock: () => { events.push('lock'); return null; } });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: false, reason: 'blocked' });
  assert.deepEqual(events, ['lock']);

  reset({ canDelete: () => { events.push('canDelete'); return false; } });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: false, reason: 'blocked' });
  assert.deepEqual(events, ['lock', 'canDelete', 'end']);

  reset({ confirm: async () => { events.push('confirm'); return false; } });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: false, reason: 'cancelled' });
  assert.deepEqual(events, ['lock', 'canDelete', 'confirm', 'end']);

  reset({ begin: () => { events.push('begin'); return false; } });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: false, reason: 'busy' });
  assert.deepEqual(events, ['lock', 'canDelete', 'confirm', 'sameTarget', 'begin', 'end']);

  reset({ send: async () => { events.push('send:day/note.md'); return { ok: false, error: 'write-failed:EACCES' }; } });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: false, reason: 'failed' });
  assert.deepEqual(events.slice(-4), ['send:day/note.md', 'sameTarget', 'onFailed', 'end']);

  reset({ send: async () => { events.push('send'); throw new Error('offline'); } });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: false, reason: 'network' });
  assert.deepEqual(events.slice(-4), ['sameTarget', 'send', 'onNetFailed:offline', 'end']);

  // Switching after the confirm: nothing is sent, the lock is released.
  reset({ confirm: async () => { events.push('confirm'); state.rel = 'next.md'; return true; } });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: false, reason: 'switched' });
  assert.deepEqual(events, ['lock', 'canDelete', 'confirm', 'sameTarget', 'end']);

  // Switching while the pending save drains: still no send.
  reset({ waitPending: async () => { events.push('waitPending'); state.seq++; } });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: false, reason: 'switched' });
  assert.deepEqual(events, ['lock', 'canDelete', 'confirm', 'sameTarget', 'begin', 'waitPending', 'sameTarget', 'end']);

  // Switching while the delete request is in flight: the response is ignored (no onGone/onFailed).
  reset({ send: async (lk) => { events.push('send:' + lk.rel); state.rel = 'next.md'; return { ok: true, mode: 'purge' }; } });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: false, reason: 'switched' });
  assert.deepEqual(events, ['lock', 'canDelete', 'confirm', 'sameTarget', 'begin', 'waitPending', 'sameTarget', 'send:note.md', 'sameTarget', 'end']);

  // An in-flight failure after a switch is also ignored.
  reset({ send: async () => { state.seq++; return { ok: false, error: 'not-found' }; } });
  assert.deepEqual(await T.deleteNoteFlow(deps), { ok: false, reason: 'switched' });
  assert.deepEqual(events.slice(-2), ['sameTarget', 'end']);
});

test('delete flow sends the locked target and ignores an in-flight response after a switch', async () => {
  const T = loadClient()._test;
  const live = { scope: 'day', rel: 'note.md', seq: 3 };
  const events = [];
  let resolvePending;
  const pending = new Promise((resolve) => { resolvePending = resolve; });
  const run = T.deleteNoteFlow({
    lock: () => T.deleteLock(live.scope, live.rel, live.seq),
    canDelete: () => true,
    confirm: async () => true,
    sameTarget: (lk) => T.deleteTargetMatches(lk, live.scope, live.rel, live.seq),
    begin: () => true,
    waitPending: () => pending,
    send: (lk) => {
      events.push({ sent: { ...lk }, live: { ...live } });
      live.rel = 'switched.md';
      return { ok: true, mode: 'purge' };
    },
    onGone: () => events.push('gone'),
    onFailed: () => events.push('failed'),
    onNetFailed: () => events.push('netfailed'),
    end: () => events.push('end'),
  });
  // While waitPending is unresolved the flow has not sent anything.
  for (let i = 0; i < 10; i++) await Promise.resolve();
  assert.deepEqual(events, []);
  resolvePending();
  assert.deepEqual(await run, { ok: false, reason: 'switched' });
  assert.deepEqual(events, [
    { sent: { scope: 'day', rel: 'note.md', seq: 3 }, live: { scope: 'day', rel: 'note.md', seq: 3 } },
    'end',
  ]);
});

test('resetDocAfterDelete invalidates old loads, clears DOM and undo stacks, timers, selection and status', () => {
  const T = loadClient()._test;
  assert.equal(typeof T.resetDocAfterDelete, 'function');
  const cleared = [];
  const calls = [];
  const children = [{ id: 'old1' }, { id: 'old2' }, { id: 'old3' }];
  const docEl = {
    firstChild: children[0],
    removeChild(node) { const i = children.indexOf(node); if (i >= 0) children.splice(i, 1); this.firstChild = children[0] || null; },
  };
  const refs = {
    loadSeqRef: { current: 4 },
    docRenderedSeqRef: { current: 4 },
    pendingCaretRef: { current: { rowId: 'r1', off: 2 } },
    structUndoRef: { current: [{ x: 1 }] },
    structRedoRef: { current: [{ x: 2 }] },
    undoRef: { current: [{ x: 3 }] },
    redoRef: { current: [{ x: 4 }] },
    lastStructAtRef: { current: 1234 },
    lastNativeAtRef: { current: 5678 },
    lastConvertRef: { current: 'x' },
    compTimerRef: { current: 'comp-timer' },
    saveTimerRef: { current: 'save-timer' },
    composingRef: { current: true },
    pausedRef: { current: true },
    docEl,
    dragRef: { current: { detach: () => calls.push('detach') } },
    clearNativeSelection: () => calls.push('clearNativeSelection'),
    emptyBlocks: () => [{ id: 'new-empty', kind: 'text', parts: [{ t: 'text', v: '' }] }],
    setBlocks: (value) => calls.push(['setBlocks', value]),
    setSel: (value) => calls.push(['setSel', value]),
    setFiltered: (value) => calls.push(['setFiltered', value]),
    setFinding: (value) => calls.push(['setFinding', value]),
    setConflict: (value) => calls.push(['setConflict', value]),
    setHlRects: (value) => calls.push(['setHlRects', value]),
    setStatus: (value) => calls.push(['setStatus', value]),
    setReady: (value) => calls.push(['setReady', value]),
    setLoadedSeq: (value) => calls.push(['setLoadedSeq', value]),
  };
  const oldClearTimeout = globalThis.clearTimeout;
  const timeouts = [];
  globalThis.clearTimeout = (id) => timeouts.push(id);
  try {
    assert.equal(T.resetDocAfterDelete(refs), 5);
  } finally {
    globalThis.clearTimeout = oldClearTimeout;
  }
  assert.deepEqual(timeouts.sort(), ['comp-timer', 'save-timer']);
  assert.equal(refs.loadSeqRef.current, 5);
  assert.equal(refs.docRenderedSeqRef.current, -1);
  assert.equal(refs.pendingCaretRef.current, null);
  assert.deepEqual(refs.structUndoRef.current, []);
  assert.deepEqual(refs.structRedoRef.current, []);
  assert.deepEqual(refs.undoRef.current, []);
  assert.deepEqual(refs.redoRef.current, []);
  assert.equal(refs.lastStructAtRef.current, 0);
  assert.equal(refs.lastNativeAtRef.current, 0);
  assert.equal(refs.lastConvertRef.current, null);
  assert.equal(refs.compTimerRef.current, null);
  assert.equal(refs.saveTimerRef.current, null);
  assert.equal(refs.composingRef.current, false);
  assert.equal(refs.pausedRef.current, false);
  assert.equal(refs.dragRef.current, null);
  assert.deepEqual(children, []);
  assert.equal(calls.includes('detach'), true);
  assert.equal(calls.includes('clearNativeSelection'), true);
  assert.deepEqual(calls.filter((c) => Array.isArray(c)), [
    ['setBlocks', [{ id: 'new-empty', kind: 'text', parts: [{ t: 'text', v: '' }] }]],
    ['setSel', null], ['setFiltered', false], ['setFinding', false], ['setConflict', null],
    ['setHlRects', null], ['setStatus', ''], ['setReady', true], ['setLoadedSeq', 5],
  ]);

  // Minimal env: every field optional except setBlocks; docRef is accepted and default blocks is [].
  const minimalCalls = [];
  const doc = { children: ['a', 'b'], replaceChildren() { this.children = []; } };
  assert.equal(T.resetDocAfterDelete({ docRef: { current: doc }, setBlocks: (v) => minimalCalls.push(v) }), 1);
  assert.deepEqual(doc.children, []);
  assert.deepEqual(minimalCalls, [[]]);
  assert.equal(T.resetDocAfterDelete({}), 1);
  assert.doesNotThrow(() => T.resetDocAfterDelete());
});

test('delete UI resets after success, reports failure/network, and guards in-flight saves', () => {
  assert.match(clientSrc, /const result = await deleteNoteFlow\(\{/);
  assert.match(clientSrc, /const lock = deleteLock\(scopeRef\.current, relRef\.current, loadSeqRef\.current\);/);
  assert.match(clientSrc, /send: \(lk\) => apiPost\('delete', \{ scope: lk\.scope, rel: lk\.rel \}\),/);
  assert.match(clientSrc, /if \(deleteBusyRef\.current\) return false;   \/\* 正在删除这一篇：绝不再写回去 \*\//);
  assert.match(clientSrc, /if \(deleteBusyRef\.current\) return;/);
  assert.match(clientSrc, /if \(deleteBusyRef\.current\) \{ saveTimer\.current = null; return; \}/);
  const start = clientSrc.indexOf('const doDelete = useCallback(async () => {');
  assert.notEqual(start, -1);
  const end = clientSrc.indexOf('\n  /* ---- 拖动换位置 ---- */', start);
  assert.ok(end > start);
  const body = clientSrc.slice(start, end);
  assert.equal(body.includes('pushUndo('), false);
  assert.equal(body.includes('undoRef'), false);
  assert.match(body, /\}, \[rel, cfg\.deleteMode\]\);/);
  assert.match(body, /onGone: \(r\) => \{/);
  assert.match(body, /purgeDocAfterDelete\(\);/);
  assert.match(body, /onFailed: \(r\) => \{\s+setStatus\(tr\('status\.deleteFailed', \{ error: errText\(r && r\.error, r\) \}\)\);/);
  assert.match(body, /onNetFailed: \(\) => \{\s+setStatus\(tr\('status\.deleteFailedNet'\)\);/);
  assert.match(body, /if \(result && result\.reason === 'switched'\) setStatus\(tr\('status\.deleteSwitched'\)\);/);
  const purge = clientSrc.indexOf('const purgeDocAfterDelete = useCallback(() => {');
  assert.notEqual(purge, -1);
  const purgeBody = clientSrc.slice(purge, start);
  assert.match(purgeBody, /resetDocAfterDelete\(\{/);
  assert.match(purgeBody, /loadSeqRef, docRenderedSeqRef, pendingCaretRef,/);
  assert.match(purgeBody, /structUndoRef, structRedoRef, undoRef, redoRef,/);
  assert.match(purgeBody, /compTimerRef, saveTimerRef: saveTimer, composingRef, pausedRef, docRef,/);
  assert.match(purgeBody, /setBlocks, setSel, setFiltered, setFinding, setConflict, setHlRects, setStatus, setReady, setLoadedSeq,/);
  assert.match(purgeBody, /emptyBlocks: \(\) => parseDoc\(''\),/);
  assert.match(clientSrc, /const \[conflict, setConflict\] = useState\(null\);/);
  assert.match(clientSrc, /className: 'qn-modal-err', role: 'alert' \}, conflict\.error\)/);
  assert.match(clientSrc, /conflict\.blankNameHint/);
  assert.ok(clientSrc.includes('.qn-modal-err{'));
});

test('React comes from ENV.react and ReactDOM/icons from the public ENV.require', () => {
  assert.equal(clientSrc.includes('makeRequire'), false);
  assert.equal(clientSrc.includes("ctx.get('modules')"), false);
  assert.equal(clientSrc.includes('ctx.get("modules")'), false);
  assert.match(clientSrc, /function resolveReact\(\) \{\s+if \(ENV && ENV\.react && typeof ENV\.react\.createElement === 'function'\) return ENV\.react;/);
  assert.match(clientSrc, /const req = ENV && typeof ENV\.require === 'function' \? ENV\.require : null;/);
  assert.match(clientSrc, /req\('react-dom'\)/);
  assert.match(clientSrc, /req\('react-dom\/client'\)/);
  assert.match(clientSrc, /req\('@deepseek-ai\/dsh-client-ui-primitives'\)/);
  assert.equal(clientSrc.includes('react.no-makeRequire'), false);
  assert.equal(clientSrc.includes('react.throw'), false);
  const T = loadClient()._test;
  assert.ok(T.i18n.zh['react.unavailable'] && T.i18n.en['react.unavailable']);
  assert.ok(T.i18n.zh['react.failed'] && T.i18n.en['react.failed']);
  assert.equal(T.i18n.zh['react.failed'].includes('{tried}'), true);

  // Missing/invalid ENV.react fails with a localized, stable message.
  const real = loadClient();
  assert.equal(typeof real.Body, 'function');
  for (const bad of [undefined, null, {}, { createElement: 'nope' }]) {
    let err;
    try {
      loadClient({ react: bad });
    } catch (e) { err = e; }
    assert.ok(err instanceof Error, 'expected load failure for react=' + String(bad));
    assert.equal(err.message, T.i18n.zh['react.failed'].replace('{tried}', T.i18n.zh['react.unavailable']));
    assert.equal(err.message.includes('makeRequire'), false);
  }

  // ENV.require is consulted for react-dom and the primitives package; a working createPortal is reflected in version.
  const asked = [];
  const portal = (children, container) => ({ __portal: true, children, container });
  const withPortal = loadClient({
    require: (id) => {
      asked.push(id);
      if (id === 'react-dom') return { createPortal: portal };
      throw new Error('not available: ' + id);
    },
  });
  assert.equal(typeof withPortal.Body, 'function');
  assert.equal(withPortal.version.endsWith('+portal'), true);
  assert.equal(asked[0], 'react-dom');
  assert.equal(asked.includes('react-dom/client'), false);

  // react-dom missing createPortal -> try react-dom/client; still fall back cleanly.
  const asked2 = [];
  const withClientPortal = loadClient({
    require: (id) => {
      asked2.push(id);
      if (id === 'react-dom') throw new Error('no react-dom');
      if (id === 'react-dom/client') return { default: { createPortal: portal } };
      throw new Error('not available: ' + id);
    },
  });
  assert.equal(withClientPortal.version.endsWith('+portal'), true);
  assert.deepEqual(asked2, ['react-dom', 'react-dom/client']);

  const asked3 = [];
  const withoutPortal = loadClient({ require: (id) => { asked3.push(id); throw new Error('missing ' + id); } });
  assert.equal(typeof withoutPortal.Body, 'function');
  assert.equal(withoutPortal.version.endsWith('+portal'), false);
  assert.deepEqual(asked3, ['react-dom', 'react-dom/client']);

  // No ENV.require: still loads, just no portal.
  const noRequire = loadClient({ require: undefined });
  assert.equal(typeof noRequire.Body, 'function');
  assert.equal(noRequire.version.endsWith('+portal'), false);
});

test('folder icon uses the primitives module when present and falls back to the drawn icon', () => {
  const calls = [];
  const api = runInNewContext([
    'let OFFICIAL_FOLDER_ICON = null; let officialFolderIconTried = false;',
    'const h = (type, props) => ({ type, props });',
    'const ICON = { folderOpen: () => ({ drawn: true }) };',
    'const IconBoundary = null;',
    'const ENV = globalThis.__ENV;',
    sliceFunction(clientSrc, 'officialFolderIcon'),
    sliceFunction(clientSrc, 'folderIcon'),
    '({officialFolderIcon,folderIcon})',
  ].join('\n'), {
    __ENV: {
      require: (id) => {
        calls.push(id);
        if (id === '@deepseek-ai/dsh-client-ui-primitives') return { IconFolderOpenOutlineRegular: function OfficialIcon() {} };
        throw new Error('unknown module ' + id);
      },
    },
  });
  const off = api.officialFolderIcon();
  assert.equal(typeof off, 'function');
  assert.equal(calls.length, 1);
  assert.equal(calls[0], '@deepseek-ai/dsh-client-ui-primitives');
  // Cached: asking again does not require the module again.
  assert.equal(api.officialFolderIcon(), off);
  assert.equal(calls.length, 1);
  assert.equal(api.folderIcon(14).type, off);

  const failing = runInNewContext([
    'let OFFICIAL_FOLDER_ICON = null; let officialFolderIconTried = false;',
    'const h = (type, props) => ({ type, props });',
    'const ICON = { folderOpen: () => ({ drawn: true }) };',
    'const IconBoundary = null;',
    'const ENV = globalThis.__ENV;',
    sliceFunction(clientSrc, 'officialFolderIcon'),
    sliceFunction(clientSrc, 'folderIcon'),
    '({officialFolderIcon,folderIcon})',
  ].join('\n'), {
    __ENV: { require: () => { throw new Error('no primitives'); } },
  });
  assert.equal(failing.officialFolderIcon(), null);
  assert.equal(failing.folderIcon(14).drawn, true);
});
