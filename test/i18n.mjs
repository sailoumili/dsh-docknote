// Bilingual dictionary checks for the DockNote client (candidate/hot-client.cjs).
//
// The client is one big `new Function('ENV', ...)` body. We evaluate it with the
// same lightweight stubs the other tests use, then inspect the exported `_test`
// helpers (`i18n`, `tr`, `errText`, `detectLang`, `POS_LABEL`).
//
// No external dependencies: node:test + node:assert only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
// Normalize line endings: the source may be CRLF in the worktree on Windows,
// while the boundary markers below are written with LF.
const src = readFileSync(new URL('hot-client.cjs', root), 'utf8').replace(/\r\n/g, '\n');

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

const mod = new Function('ENV', '"use strict";' + src)({ react, ctx });
const T = mod._test;

// ---------------------------------------------------------------- locale helpers
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
const hadDocument = Object.prototype.hasOwnProperty.call(globalThis, 'document');
const originalDocument = hadDocument ? Object.getOwnPropertyDescriptor(globalThis, 'document') : null;

function setNavigatorLanguage(language) {
  Object.defineProperty(globalThis, 'navigator', { value: { language }, configurable: true, writable: true });
}
function setDocumentLang(lang) {
  Object.defineProperty(globalThis, 'document', {
    value: { documentElement: { lang } }, configurable: true, writable: true,
  });
}
function clearDocument() {
  delete globalThis.document;
}
function restoreLocale() {
  if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
  else delete globalThis.navigator;
  if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
  else if (!hadDocument) delete globalThis.document;
}
/** Run fn with a given (document lang, navigator.language) and always restore. */
function withLocale(docLang, navLang, fn) {
  try {
    if (docLang === undefined) clearDocument();
    else setDocumentLang(docLang);
    if (navLang === undefined) setNavigatorLanguage(undefined);
    else setNavigatorLanguage(navLang);
    return fn();
  } finally {
    restoreLocale();
  }
}
const inZh = (fn) => withLocale('zh-CN', 'en-US', fn);
const inEn = (fn) => withLocale('en-US', 'zh-CN', fn);

// ---------------------------------------------------------------- dictionary shape
test('i18n exports a zh and en dictionary with identical keys', () => {
  assert.equal(typeof T.i18n, 'object');
  assert.equal(typeof T.i18n.zh, 'object');
  assert.equal(typeof T.i18n.en, 'object');
  const zh = Object.keys(T.i18n.zh);
  const en = Object.keys(T.i18n.en);
  assert.ok(zh.length > 200, 'expected a substantial dictionary, got ' + zh.length);
  assert.deepEqual(en, zh, 'en must have exactly the same keys, in the same order, as zh');
  const dup = zh.filter((k, i) => zh.indexOf(k) !== i);
  assert.deepEqual(dup, []);
});

test('every dictionary value is a non-empty string and placeholders match across languages', () => {
  const placeholders = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  for (const key of Object.keys(T.i18n.zh)) {
    const zh = T.i18n.zh[key];
    const en = T.i18n.en[key];
    assert.equal(typeof zh, 'string', key + ' zh must be a string');
    assert.equal(typeof en, 'string', key + ' en must be a string');
    assert.ok(zh.trim().length > 0, key + ' zh is empty');
    assert.ok(en.trim().length > 0, key + ' en is empty');
    assert.equal(placeholders(zh), placeholders(en), key + ' placeholders differ between zh and en');
    // zh values are Chinese except punctuation-only separators (e.g. react.listSep).
    // zh values are Chinese except pure punctuation/placeholder templates (e.g. react.listSep, err.fieldError).
    if (!/^[\s\p{P}\p{S}]+$/u.test(zh.replace(/\{\w+\}/g, ''))) assert.match(zh, /[\u3400-\u9fff]/, key + ' zh should contain Chinese text');
    assert.doesNotMatch(en, /[\u3400-\u9fff]/, key + ' en must not contain Chinese');
  }
});

test('tr() reads the current language and substitutes {placeholders}', () => {
  inZh(() => {
    assert.equal(T.tr('tab.title'), '随手记');
    assert.equal(T.tr('status.savedAs', { name: 'a.md' }), '已另存为 a.md');
    assert.equal(T.tr('doc.selBar', { rows: 2, chars: 5, shortcut: 'Alt+T' }), '已选 2 行中的 5 个字符：Delete 删除 · Alt+T 转为待办 · 点击勾选框一起勾选 · Ctrl+C 复制 · Esc 取消');
  });
  inEn(() => {
    assert.equal(T.tr('tab.title'), 'DockNote');
    assert.equal(T.tr('status.savedAs', { name: 'a.md' }), 'Saved as a.md');
    assert.match(T.tr('doc.selBar', { rows: 2, chars: 5, shortcut: 'Alt+T' }), /Selected 5 characters across 2 lines.*Alt\+T/);
  });
  // Unknown keys fall back to the key itself; missing vars leave the placeholder intact.
  assert.equal(T.tr('no.such.key'), 'no.such.key');
  inZh(() => assert.equal(T.tr('status.savedAs', {}), '已另存为 {name}'));
});

test('language detection: <html lang> wins, then navigator.language, en-* only, default Chinese', () => {
  const cases = [
    // [documentElement.lang, navigator.language, expected]
    ['en-US', 'zh-CN', 'en'],
    ['en', 'zh-CN', 'en'],
    ['EN_gb', 'zh-CN', 'en'],
    [' en-AU ', 'zh-CN', 'en'],
    ['zh-CN', 'en-US', 'zh'],
    ['fr-FR', 'en-US', 'zh'],       // a known non-English page language stays Chinese (default)
    ['eng', 'en-US', 'zh'],         // "eng" is not the en tag
    ['', 'en-US', 'en'],            // empty html lang falls through to navigator
    [undefined, 'en-GB', 'en'],
    [undefined, 'zh-CN', 'zh'],
    [undefined, 'ja-JP', 'zh'],     // unsupported languages fall back to Chinese
    [undefined, undefined, 'zh'],   // nothing known → Chinese
    ['', '', 'zh'],
    ['zh-CN', '', 'zh'],
  ];
  for (const [docLang, navLang, expected] of cases) {
    const got = withLocale(docLang, navLang, () => T.detectLang());
    assert.equal(got, expected, 'doc=' + JSON.stringify(docLang) + ' nav=' + JSON.stringify(navLang));
  }
});

test('the language is resolved at call time, so switching <html lang> switches tr() immediately', () => {
  const seen = [];
  withLocale('zh-CN', 'zh-CN', () => {
    seen.push(T.tr('settings.title'));
    setDocumentLang('en-US');
    seen.push(T.tr('settings.title'));
    setDocumentLang('zh-CN');
    seen.push(T.tr('settings.title'));
  });
  assert.deepEqual(seen, ['设置', 'Settings', '设置']);
});

test('POS_LABEL is a live getter map: position names follow the current language', () => {
  inZh(() => {
    assert.deepEqual(Object.keys(T.POS_LABEL).sort(), ['float', 'left', 'right-bottom', 'right-full']);
    assert.equal(T.POS_LABEL.left, '左下');
    assert.equal(T.POS_LABEL['right-bottom'], '右下');
    assert.equal(T.POS_LABEL['right-full'], '右栏整栏');
    assert.equal(T.POS_LABEL.float, '小窗');
  });
  inEn(() => {
    assert.equal(T.POS_LABEL.left, 'Bottom left');
    assert.equal(T.POS_LABEL.float, 'Floating window');
    // enumerated through JSON as well (getters must be enumerable)
    assert.equal(JSON.parse(JSON.stringify(T.POS_LABEL)).left, 'Bottom left');
  });
});

// ---------------------------------------------------------------- source coverage
test('every static tr(...) key in the client exists in both dictionaries', () => {
  const start = src.indexOf('function detectLang()');
  assert.ok(start > 0);
  const code = src.slice(start);
  const used = new Set();
  const re = /\btr\(\s*(['"])((?:(?!\1)[^\\]|\\.)*?)\1\s*[,)]/g;
  let m;
  while ((m = re.exec(code)) !== null) used.add(m[2]);
  assert.ok(used.size > 150, 'expected many tr() call sites, got ' + used.size);
  const missing = [...used].filter((k) => !Object.prototype.hasOwnProperty.call(T.i18n.zh, k) || !Object.prototype.hasOwnProperty.call(T.i18n.en, k));
  assert.deepEqual(missing, [], 'tr() keys missing from the dictionary');
});

test('error text keys used by errText() exist in both dictionaries', () => {
  const zh = T.i18n.zh;
  const en = T.i18n.en;
  const required = ['err.unknown', 'err.unknownWithCode', 'err.fieldError', 'err.field.dayRoot', 'err.field.sessionRoot', 'err.field.trashRoot',
    'err.reason.note-only', 'err.reason.trash-note',
    'err.detail.write-failed', 'err.detail.purge-failed', 'err.detail.trash-failed'];
  for (const k of required) {
    assert.ok(Object.prototype.hasOwnProperty.call(zh, k), 'missing zh ' + k);
    assert.ok(Object.prototype.hasOwnProperty.call(en, k), 'missing en ' + k);
  }
  // Every `err.<code>` the function can look up directly must exist in both.
  for (const k of Object.keys(zh).filter((k) => /^err\.(?!field\.|detail\.|reason\.|unknown)/.test(k))) {
    assert.ok(Object.prototype.hasOwnProperty.call(en, k), 'en missing ' + k);
  }
});

test('no Chinese string literal survives outside the dictionary (comments are fine)', () => {
  // Locate the dictionary block and blank it; everything after `function detectLang()`
  // is runtime code. A small lexer skips comments and regex literals so quotes inside
  // those never confuse the scan.
  const dictStart = src.indexOf('const I18N = {');
  const dictEndMarker = '\n};\n\nfunction detectLang()';
  const dictEnd = src.indexOf(dictEndMarker, dictStart);
  assert.ok(dictStart > 0 && dictEnd > dictStart, 'dictionary block not found');
  const code = src.slice(dictEnd + dictEndMarker.length - 'function detectLang()'.length);
  const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;

  const strings = [];
  const regexAllowedAfter = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', 'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'case', 'do', 'else', 'yield', 'await']);
  let i = 0;
  let prev = null; // last significant token value, or null at expression start
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { i++; continue; }
    if (ch === '/' && code[i + 1] === '/') { while (i < n && code[i] !== '\n') i++; continue; }
    if (ch === '/' && code[i + 1] === '*') { const e = code.indexOf('*/', i + 2); assert.notEqual(e, -1, 'unterminated block comment'); i = e + 2; continue; }
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      let j = i + 1;
      let raw = '';
      while (j < n) {
        if (code[j] === '\\') { raw += code[j] + code[j + 1]; j += 2; continue; }
        if (code[j] === quote) break;
        raw += code[j]; j++;
      }
      assert.ok(j < n, 'unterminated string literal');
      strings.push({ value: raw, index: i });
      i = j + 1;
      prev = 'string';
      continue;
    }
    if (ch === '`') {
      // The client has no template literals outside the dictionary; support simple ones anyway.
      let j = i + 1;
      let raw = '';
      while (j < n) {
        if (code[j] === '\\') { raw += code[j] + code[j + 1]; j += 2; continue; }
        if (code[j] === '`') break;
        raw += code[j]; j++;
      }
      assert.ok(j < n, 'unterminated template literal');
      strings.push({ value: raw, index: i });
      i = j + 1;
      prev = 'string';
      continue;
    }
    if (ch === '/') {
      const allowRegex = prev === null || regexAllowedAfter.has(prev) || prev === 'regex' ? prev !== 'regex' : false;
      if (allowRegex) {
        let j = i + 1;
        let inClass = false;
        while (j < n) {
          const c = code[j];
          if (c === '\\') { j += 2; continue; }
          if (c === '[') inClass = true;
          else if (c === ']') inClass = false;
          else if (c === '/' && !inClass) break;
          else if (c === '\n') assert.fail('unterminated regex literal at ' + j);
          j++;
        }
        j++;
        while (j < n && /[a-z]/i.test(code[j])) j++;
        i = j;
        prev = 'regex';
        continue;
      }
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[\w$]/.test(code[j])) j++;
      prev = code.slice(i, j);
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[\w.]/.test(code[j])) j++;
      prev = 'number';
      i = j;
      continue;
    }
    prev = ch;
    i++;
  }
  const offenders = strings.filter((s) => CJK.test(s.value));
  assert.deepEqual(offenders.map((s) => s.value), [], 'Chinese runtime string literals must live in the dictionary and go through tr()');
});

// ---------------------------------------------------------------- error codes
// All stable codes the host / loader can return (collected from hot-host.cjs and
// lib/index.js). The client must never show the bare code to the user.
const CODES = [
  'bad-base64', 'bad-data-url', 'bad-delete-mode', 'bad-path', 'bad-rel', 'bad-shortcut', 'bad-url', 'bad-which',
  'body-too-large-or-bad-json', 'changed', 'client-code-missing', 'config-write-failed', 'empty-image', 'empty-path',
  'encode-failed', 'font-size-out-of-range', 'forbidden', 'host-business-not-loaded', 'image-too-large', 'internal-error',
  'json-body-required', 'list-failed', 'mkdir-failed', 'no-child-process', 'not-a-dir', 'not-a-file', 'not-a-note',
  'not-absolute', 'open-failed', 'out-of-root', 'out-of-scope', 'read-failed', 'root-out-of-scope', 'stat-failed',
  'text-must-be-string', 'too-large', 'trash-unwritable', 'unknown-endpoint', 'unsupported-image-type',
  'unsupported-platform',
];
const DETAIL_CODES = ['write-failed:EPERM', 'purge-failed:EACCES', 'trash-failed:ENOSPC'];
const CONFIG_CODES = ['dayRoot-empty-path', 'dayRoot-bad-path', 'dayRoot-not-absolute', 'sessionRoot-empty-path', 'sessionRoot-bad-path', 'sessionRoot-not-absolute', 'trashRoot-empty-path', 'trashRoot-bad-path', 'trashRoot-not-absolute'];

test('every known error code has a real message in both languages (never the bare code)', () => {
  for (const code of [...CODES, ...DETAIL_CODES, ...CONFIG_CODES]) {
    for (const lang of ['zh', 'en']) {
      const text = (lang === 'zh' ? inZh : inEn)(() => T.errText(code, { reason: 'other' }));
      assert.equal(typeof text, 'string', code + ' ' + lang);
      assert.ok(text.trim().length > 0, code + ' ' + lang + ' is empty');
      assert.notEqual(text, code, code + ' ' + lang + ' returned the bare code');
      assert.ok(!text.includes(code), code + ' ' + lang + ' leaked the raw code: ' + text);
      assert.ok(!/\berr\./.test(text), code + ' ' + lang + ' leaked a dictionary key: ' + text);
    }
    const zhText = inZh(() => T.errText(code, { reason: 'other' }));
    const enText = inEn(() => T.errText(code, { reason: 'other' }));
    assert.notEqual(zhText, enText, code + ' should be translated differently in zh and en');
  }
});

test('error messages use the response reason / field / detail when present', () => {
  // not-a-note has two distinct reasons, plus a generic fallback.
  const trashZh = inZh(() => T.errText('not-a-note', { error: 'not-a-note', reason: 'trash-note' }));
  const onlyZh = inZh(() => T.errText('not-a-note', { error: 'not-a-note', reason: 'note-only' }));
  const genericZh = inZh(() => T.errText('not-a-note'));
  assert.notEqual(trashZh, onlyZh);
  assert.notEqual(genericZh, trashZh);
  assert.equal(inEn(() => T.errText('not-a-note', 'trash-note')), 'Notes in the trash cannot be changed through this endpoint.');
  assert.match(inEn(() => T.errText('not-a-note', { reason: 'note-only' })), /top-level Markdown/);
  // detail codes keep the localized sentence and embed the detail
  assert.match(inZh(() => T.errText('write-failed:EACCES')), /EACCES/);
  assert.match(inEn(() => T.errText('purge-failed:EACCES')), /EACCES/);
  assert.doesNotMatch(inEn(() => T.errText('write-failed:EACCES')), /write-failed/);
  // config field errors name the field and the inner error
  assert.equal(inZh(() => T.errText('sessionRoot-bad-path')), '会话小记目录：路径无效。');
  assert.equal(inEn(() => T.errText('trashRoot-empty-path')), 'Trash folder: The path cannot be empty.');
  assert.equal(inEn(() => T.errText('root-out-of-scope', { field: 'dayRoot' })), 'Daily notes folder: That folder is outside the allowed scope (only folders under the workspace or .dsh are allowed).');
  // changed carries sizes on the wire, but the message itself is a plain sentence
  assert.match(inEn(() => T.errText('changed', { bytes: 12, writeBytes: 15 })), /modified elsewhere/i);
});

test('unknown or empty error codes degrade to a localized unknown message without crashing', () => {
  for (const bad of [undefined, null, '', '   ']) {
    for (const lang of ['zh', 'en']) {
      const text = (lang === 'zh' ? inZh : inEn)(() => T.errText(bad));
      assert.ok(text.trim().length > 0);
      assert.notEqual(text, String(bad));
    }
  }
  const unknownZh = inZh(() => T.errText('some-future-code'));
  const unknownEn = inEn(() => T.errText('some-future-code'));
  assert.ok(unknownZh.includes('some-future-code'));
  assert.ok(unknownEn.includes('some-future-code'));
  assert.match(unknownZh, /[\u3400-\u9fff]/);
  assert.match(unknownEn, /Unknown error/);
  // `write-failed:` without a detail still gets the generic message, not the key.
  assert.equal(inZh(() => T.errText('write-failed:')), '无法写入文件。');
  assert.equal(inEn(() => T.errText('purge-failed:')), 'Could not permanently delete the file.');
  // dayRoot-unknown falls back to the nested unknown-with-code text.
  const nested = inEn(() => T.errText('dayRoot-zzz'));
  assert.match(nested, /^Daily notes folder: Unknown error \(zzz\)$/);
});

// ---------------------------------------------------------------- delete copy (no false undo promise)
test('delete copy makes no Ctrl+Z / undo promise; trash is manual, purge is irreversible', () => {
  for (const key of ['delete.msgPurge', 'delete.msgTrash', 'status.deletedPurge', 'status.deletedTrash']) {
    for (const lang of ['zh', 'en']) {
      const text = T.i18n[lang][key];
      assert.doesNotMatch(text, /Ctrl\s*\+\s*Z/i, key + ' ' + lang + ' still promises Ctrl+Z: ' + text);
      assert.doesNotMatch(text, /撤回/, key + ' ' + lang + ' still promises 撤回: ' + text);
      assert.doesNotMatch(text, /\b(can undo|undo it|undo this|to undo)\b/i, key + ' ' + lang + ' still promises undo: ' + text);
    }
  }
  // Purge: says clearly that it cannot be undone / restored.
  assert.match(T.i18n.zh['delete.msgPurge'], /无法撤销/);
  assert.match(T.i18n.zh['delete.msgPurge'], /无法从回收站恢复/);
  assert.match(T.i18n.en['delete.msgPurge'], /cannot be undone/i);
  assert.match(T.i18n.en['delete.msgPurge'], /cannot be restored from the trash/i);
  assert.match(T.i18n.zh['status.deletedPurge'], /无法恢复/);
  assert.match(T.i18n.en['status.deletedPurge'], /cannot be undone/i);
  // Trash: says it can be retrieved manually from the trash folder (no automatic restore).
  assert.match(T.i18n.zh['delete.msgTrash'], /回收站/);
  assert.match(T.i18n.zh['delete.msgTrash'], /手动取回/);
  assert.match(T.i18n.en['delete.msgTrash'], /trash folder/i);
  assert.match(T.i18n.en['delete.msgTrash'], /manually/i);
  assert.match(T.i18n.zh['status.deletedTrash'], /回收站/);
  assert.match(T.i18n.zh['status.deletedTrash'], /手动取回/);
  assert.match(T.i18n.en['status.deletedTrash'], /manually/i);

  // The single-editor delete flow must not push onto the legacy whole-document undo stack.
  const a = src.indexOf('const doDelete = useCallback');
  const b = src.indexOf('/* ---- 拖动换位置 ---- */', a);
  assert.ok(a > 0 && b > a);
  const del = src.slice(a, b);
  assert.ok(!del.includes('pushUndo('), 'doDelete must not push a legacy undo snapshot');
  assert.ok(!del.includes('undoRef'), 'doDelete must not touch undoRef');
  assert.match(del, /\}, \[rel, cfg\.deleteMode\]\);/);
});

// ---------------------------------------------------------------- float-closed hint matches the actual fallback
test('floatClosed hint says the note moved back to bottom left and saved that position', () => {
  const zh = T.i18n.zh['hint.floatClosed'];
  const en = T.i18n.en['hint.floatClosed'];
  assert.match(zh, /已回到左下并保存该位置/);
  assert.match(en, /moved back to the bottom left and saved that position/i);
  // Closing the official floating window falls back to the left sidebar and persists that position,
  // so the hint must not claim the position setting is unchanged.
  for (const text of [zh, en]) {
    assert.doesNotMatch(text, /位置设置未变|position setting unchanged/i);
    assert.doesNotMatch(text, /暂时显示|temporarily shown/i);
  }
  // The right-sidebar hints still describe hiding without changing the saved position.
  assert.match(T.i18n.zh['hint.rightCollapsed'], /位置设置未变/);
  assert.match(T.i18n.en['hint.tabClosed'], /position setting unchanged/i);
  assert.match(src, /else hint = tr\("hint\.floatClosed"\);/);
});

// ---------------------------------------------------------------- CSS title selector
test('narrow-bar rule uses fixed classes, not localized title text', () => {
  const css = mod.css;
  assert.ok(!/\[title/.test(css), 'CSS must not select on localized title text');
  assert.ok(css.includes('.qn-bar-mid>button.qn-navprev,.qn-bar-mid>button.qn-navnext'), 'fixed nav classes missing from CSS');
  // The buttons carry those fixed classes next to their localized titles.
  assert.match(src, /key: 'p', className: 'qn-icobtn qn-navprev', title: tr\("bar\.prevDay"\)/);
  assert.match(src, /key: 'n', className: 'qn-icobtn qn-navnext', title: tr\("bar\.nextDay"\)/);
  // And the stylesheet no longer depends on the active language at module load time.
  const loadCssIn = (lang) => withLocale(lang, lang, () => new Function('ENV', '"use strict";' + src)({ react, ctx }).css);
  assert.equal(loadCssIn('zh-CN'), loadCssIn('en-US'), 'stylesheet must be language-independent');
});
// ---------------------------------------------------------------- save-as target invalidation
function sliceArrowFunction(srcText, name) {
  const m = new RegExp('const ' + name + ' = (?:async )?\\(').exec(srcText);
  assert.ok(m, 'missing arrow function ' + name);
  const start = m.index;
  const bodyStart = srcText.indexOf('{', start);
  assert.notEqual(bodyStart, -1, 'missing body for ' + name);
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let i = bodyStart; i < srcText.length; i++) {
    const ch = srcText[i];
    const next = srcText[i + 1];
    if (lineComment) { if (ch === '\n') lineComment = false; continue; }
    if (blockComment) { if (ch === '*' && next === '/') { blockComment = false; i++; } continue; }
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
    else if (ch === '}') { depth--; if (depth === 0) return srcText.slice(start, i + 1); }
  }
  assert.fail('unterminated arrow function ' + name);
}

test('renaming in the save-as conflict box clears the old confirmed target', () => {
  const original = { bytes: 120, writeBytes: 42, name: 'note', saveAs: true, targetExists: false, orig: null };
  const first = T.saveAsConflictState(original, { bytes: 120, writeBytes: 42 }, 'note.md');
  assert.equal(first.target, 'note.md');
  assert.equal(typeof T.saveAsNameInput, 'function');
  // Typing a new name: target is gone immediately, everything else is preserved, input is not mutated.
  const renamed = T.saveAsNameInput(first, 'note-2');
  assert.equal(renamed.name, 'note-2');
  assert.equal(renamed.target, undefined);
  assert.equal(renamed.targetExists, true);
  assert.equal(renamed.saveAs, true);
  assert.deepEqual(renamed.orig, original);
  assert.equal(renamed.bytes, 120);
  assert.equal(renamed.writeBytes, 42);
  assert.equal(first.target, 'note.md');
  assert.equal(first.name, 'note');
  // Clearing the input entirely also drops the target.
  const cleared = T.saveAsNameInput(first, '');
  assert.equal(cleared.name, '');
  assert.equal(cleared.target, undefined);
  // A second collision on the new name records the NEW target, keeping the original conflict.
  const second = T.saveAsConflictState(renamed, { bytes: 200, writeBytes: 30 }, 'note-2.md');
  assert.equal(second.target, 'note-2.md');
  assert.equal(second.name, 'note-2');
  assert.deepEqual(second.orig, original);
  // The modal wires the input through saveAsNameInput and only shows the overwrite button when a target is armed.
  assert.match(src, /onChange: \(e\) => setConflict\(saveAsNameInput\(conflict, e\.target\.value\)\)/);
  assert.match(src, /conflict\.target\s*\?\s*h\('button', \{ className: 'qn-mbtn qn-mbtn-primary', onClick: doSaveAsOverwrite \}, tr\("conflict\.overwriteTarget"\)\)\s*:\s*null/);
});

test('overwrite button never forces an unconfirmed or renamed target', async () => {
  const saveAsRelFn = T.saveAsRel;
  const calls = [];
  const run = (conflictState) => {
    calls.length = 0;
    const sandbox = {
      conflict: conflictState,
      saveAsBase: () => 'fallback-copy',
      doSaveAsTo: async (rel, force, cur) => { calls.push({ rel, force, cur }); return true; },
      tr: (k) => k,
    };
    const api = runInNewContext([
      'const saveAsRel = ' + String(saveAsRelFn),      sliceArrowFunction(src, 'doSaveAs'),
      sliceArrowFunction(src, 'doSaveAsOverwrite'),
      '({doSaveAs, doSaveAsOverwrite})',
    ].join('\n'), sandbox);
    return api;
  };
  const original = { bytes: 120, writeBytes: 42, name: 'note', saveAs: true, targetExists: false, orig: null };
  const collided = T.saveAsConflictState(original, { bytes: 120, writeBytes: 42 }, 'note.md');
  // Confirmed collision on note.md, no rename: explicit overwrite of that exact target is allowed to force.
  let api = run(collided);
  await api.doSaveAsOverwrite();
  assert.deepEqual(calls.map((c) => [c.rel, c.force]), [['note.md', true]]);
  // After renaming to note-2, overwrite must go through a normal (non-forced) save-as to note-2.md.
  const renamed = T.saveAsNameInput(collided, 'note-2');
  api = run(renamed);
  await api.doSaveAsOverwrite();
  assert.deepEqual(calls.map((c) => [c.rel, c.force]), [['note-2.md', false]]);
  // Empty name after clearing: nothing is written at all.
  const cleared = T.saveAsNameInput(collided, '');
  api = run(cleared);
  await api.doSaveAsOverwrite();
  assert.deepEqual(calls.map((c) => [c.rel, c.force]), [['fallback-copy.md', false]]);
});
