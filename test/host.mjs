import test from 'node:test';
import assert from 'node:assert/strict';
import fsReal from 'node:fs';
import osReal from 'node:os';
import pathReal from 'node:path';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const hostSrc = read('hot-host.cjs');
const indexSrc = read('lib/index.js');
const shellSrc = read('lib/client.js');
const patchSrc = read('cordis.patch.yml');
const PKG = JSON.parse(read('package.json'));

const WIN = pathReal.win32;
const HOME = 'F:\\sandbox\\home';
const WS = 'F:\\sandbox\\workspace';
const DAY = WS + '\\notes';
const SESSION = DAY + '\\sessions';
const TRASH = DAY + '\\.trash';
const CONFIG = HOME + '\\quicknote.json';

/* A small in-memory file system. Every path is normalized to a Windows-style
 * absolute path; parent directories are synthesized on demand. Nothing in
 * this file touches the real disk except reading the candidate sources. */
function createMemoryFs() {
  const nodes = new Map();
  const normalize = (p) => WIN.resolve(String(p).replaceAll('/', '\\'));
  const parent = (p) => WIN.dirname(p);
  const isWithin = (p, dir) => {
    const rel = WIN.relative(normalize(dir), normalize(p));
    return rel === '' || (rel !== '..' && !rel.startsWith('..\\') && !WIN.isAbsolute(rel));
  };
  const ensureParents = (p) => {
    const chain = [];
    for (let cur = parent(p); cur !== parent(cur); cur = parent(cur)) chain.push(cur);
    for (const dir of chain.reverse()) {
      const node = nodes.get(dir);
      if (!node) nodes.set(dir, { type: 'dir', children: new Set() });
      else if (node.type !== 'dir') throw Object.assign(new Error('ENOTDIR'), { code: 'ENOTDIR' });
    }
  };
  const attach = (p, node) => {
    ensureParents(p);
    nodes.set(p, node);
    const par = nodes.get(parent(p));
    if (par && par.type === 'dir') par.children.add(WIN.basename(p));
  };
  const detach = (p) => {
    nodes.delete(p);
    const par = nodes.get(parent(p));
    if (par && par.type === 'dir') par.children.delete(WIN.basename(p));
  };
  const memoryFs = {
    nodes, normalize, isWithin,
    putFile(p, content) {
      p = normalize(p);
      const text = typeof content === 'string' ? content : Buffer.from(content).toString('utf8');
      attach(p, { type: 'file', data: Buffer.from(text, 'utf8'), mtimeMs: 1700000000000, ino: memoryFs.nextIno++ });
      return p;
    },
    putDir(p) { p = normalize(p); attach(p, { type: 'dir', children: new Set() }); return p; },
    putLink(p, target) { p = normalize(p); attach(p, { type: 'link', target: normalize(target) }); return p; },
    readText(p) { const n = nodes.get(normalize(p)); return n && n.type === 'file' ? n.data.toString('utf8') : null; },
    resolve(p) {
      p = normalize(p);
      let cur = p;
      for (let hops = 0; hops < 32; hops++) {
        const n = nodes.get(cur);
        if (!n || n.type !== 'link') return cur;
        const link = n.target;
        const rest = WIN.relative(cur, p);
        cur = rest ? WIN.join(link, rest) : link;
      }
      throw Object.assign(new Error('ELOOP'), { code: 'ELOOP' });
    },
    nextIno: 1,
  };
  const codeError = (code) => Object.assign(new Error(code), { code });
  memoryFs.fs = {
    existsSync(p) { return nodes.has(memoryFs.resolve(p)); },
    lstatSync(p) {
      p = memoryFs.resolve(p);
      const n = nodes.get(p);
      if (!n) throw codeError('ENOENT');
      return {
        mtimeMs: n.mtimeMs || 1700000000000, size: n.type === 'file' ? n.data.length : 0,
        isFile: () => n.type === 'file', isDirectory: () => n.type === 'dir',
        isSymbolicLink: () => n.type === 'link', ino: n.ino || 0,
      };
    },
    statSync(p) {
      p = memoryFs.resolve(p);
      const n = nodes.get(p);
      if (!n) throw codeError('ENOENT');
      return {
        mtimeMs: n.mtimeMs || 1700000000000, size: n.type === 'file' ? n.data.length : 0,
        isFile: () => n.type === 'file', isDirectory: () => n.type === 'dir',
      };
    },
    realpathSync(p) {
      const resolved = memoryFs.resolve(p);
      if (!nodes.has(resolved)) throw codeError('ENOENT');
      return resolved;
    },
    readFileSync(p, encoding) {
      const n = nodes.get(memoryFs.resolve(p));
      if (!n) throw codeError('ENOENT');
      if (n.type === 'dir') throw codeError('EISDIR');
      if (n.type === 'link') throw codeError('ELOOP');
      if (encoding === 'utf8') return n.data.toString('utf8');
      return Buffer.from(n.data);
    },
    readdirSync(p, opts) {
      const n = nodes.get(memoryFs.resolve(p));
      if (!n) throw codeError('ENOENT');
      if (n.type !== 'dir') throw codeError('ENOTDIR');
      const names = [...n.children];
      if (!opts || !opts.withFileTypes) return names;
      return names.map((name) => {
        const child = nodes.get(WIN.join(memoryFs.resolve(p), name));
        return {
          name, isDirectory: () => child && child.type === 'dir',
          isSymbolicLink: () => child && child.type === 'link', isFile: () => child && child.type === 'file',
        };
      });
    },
    mkdirSync(p) {
      p = normalize(p);
      for (let cur = p; cur !== parent(cur); cur = parent(cur)) {
        const existing = nodes.get(cur);
        if (existing && existing.type !== 'dir') throw codeError('ENOTDIR');
        if (!existing) attach(cur, { type: 'dir', children: new Set() });
      }
    },
    openSync(p, flags) {
      p = memoryFs.resolve(p);
      if (flags !== 'wx') throw codeError('EINVAL');
      if (nodes.has(p)) throw codeError('EEXIST');
      ensureParents(p);
      const n = { type: 'file', data: Buffer.alloc(0), mtimeMs: 1700000000000, ino: memoryFs.nextIno++ };
      nodes.set(p, n);
      const par = nodes.get(parent(p));
      if (par && par.type === 'dir') par.children.add(WIN.basename(p));
      return { path: p, node: n, closed: false };
    },
    writeSync(fd, data) {
      if (!fd || fd.closed) throw codeError('EBADF');
      const bytes = Buffer.isBuffer(data) ? data : Buffer.from(String(data));
      fd.node.data = Buffer.concat([fd.node.data, bytes]);
      return bytes.length;
    },
    fsyncSync(fd) { if (!fd || fd.closed) throw codeError('EBADF'); },
    closeSync(fd) { if (fd) fd.closed = true; },
    writeFileSync(p, data, opts) {
      if (p && typeof p === 'object' && p.node) {
        const bytes = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
        p.node.data = Buffer.concat([p.node.data, bytes]);
        return;
      }
      p = memoryFs.resolve(p);
      if (opts && opts.flag === 'wx' && nodes.has(p)) throw codeError('EEXIST');
      ensureParents(p);
      const bytes = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
      attach(p, { type: 'file', data: bytes, mtimeMs: 1700000000000, ino: memoryFs.nextIno++ });
    },
    renameSync(from, to) {
      from = memoryFs.resolve(from);
      const n = nodes.get(from);
      if (!n) throw codeError('ENOENT');
      to = memoryFs.resolve(to);
      ensureParents(to);
      detach(from);
      attach(to, n);
    },
    unlinkSync(p) {
      p = memoryFs.resolve(p);
      const n = nodes.get(p);
      if (!n) throw codeError('ENOENT');
      if (n.type === 'dir') throw codeError('EPERM');
      detach(p);
    },
  };
  memoryFs.putDir(HOME); memoryFs.putDir(WS); memoryFs.putDir(WS + '\\.dsh-sync'); memoryFs.putDir(DAY); memoryFs.putDir(SESSION); memoryFs.putDir(TRASH);
  memoryFs.putFile(CONFIG, JSON.stringify({ dayRoot: DAY, sessionRoot: SESSION, trashRoot: TRASH, deleteMode: 'trash', fontSize: 15 }));
  return memoryFs;
}

function createHost(options = {}) {
  const mem = options.mem || createMemoryFs();
  const proc = { cwd: () => WS, pid: 4242, platform: 'win32', env: { SystemRoot: 'F:\\sandbox\\win', windir: 'F:\\sandbox\\win' }, getBuiltinModule: () => undefined };
  const crypto = { randomBytes: (n) => Buffer.alloc(n, 0xab) };
  const logs = [];
  const factory = new Function('fs', 'os', 'path', 'crypto', 'DSH_HOME', 'log', 'process', hostSrc);
  const bus = factory(mem.fs, osReal, WIN, crypto, HOME, (...a) => logs.push(a), proc);
  return { mem, bus, H: bus.handlers, T: bus._test, logs, proc };
}

test('configured notes outside cwd stay readable in desktop when the workspace registry owns them', () => {
  const { mem, bus, H } = createHost();
  const workspace = 'F:\\notes-home';
  const dayRoot = workspace + '\\notes';
  mem.putDir(workspace);
  mem.putDir(dayRoot);
  mem.putFile(dayRoot + '\\2026-12-15.md', '桌面笔记\n');
  mem.putFile(CONFIG, JSON.stringify({ dayRoot, deleteMode: 'trash' }));
  // Desktop cwd is the profile directory under HOME, not an ancestor of workspace.
  const desktop = createHost({ mem });
  desktop.proc.cwd = () => HOME + '\\profiles\\desktop';
  assert.equal(bodyOf(H.read(Q(day('2026-12-15.md')))).error, 'out-of-root');
  const ctx = { get(name) { return name === 'workspaceRegistry' ? { list: () => [{ path: workspace }] } : null; } };
  desktop.bus.configure(ctx);
  const note = bodyOf(desktop.H.read(Q(day('2026-12-15.md'))));
  assert.equal(note.ok, true);
  assert.equal(note.text, '桌面笔记\n');
  const saved = bodyOf(desktop.H.save({ ...day('2026-12-15.md'), text: '保存成功\n', ifMtimeMs: note.mtimeMs }));
  assert.equal(saved.ok, true, JSON.stringify(saved));
  assert.equal(mem.readText(dayRoot + '\\2026-12-15.md'), '保存成功\n');
  // Registry ownership does not make unrelated files or other roots allowed.
  mem.putFile('F:\\private\\secret.md', 'private\n');
  assert.equal(bodyOf(desktop.H.read(Q({ scope: 'day', abs: 'F:\\private\\secret.md' }))).error, 'out-of-root');
  assert.equal(bodyOf(desktop.H.configSet({ config: { dayRoot: 'F:\\private' } })).error, 'root-out-of-scope');
});

test('v3 workspace registry resolves notes through defaultEnvironmentId and mainDirectory', () => {
  const { mem, bus, H } = createHost();
  const workspace = 'F:\\notes-home';
  const dayRoot = workspace + '\\notes';
  mem.putDir(workspace);
  mem.putDir(dayRoot);
  mem.putFile(dayRoot + '\\2026-12-15.md', '新结构笔记\n');
  mem.putFile(CONFIG, JSON.stringify({ dayRoot, deleteMode: 'trash' }));
  const desktop = createHost({ mem });
  desktop.proc.cwd = () => HOME + '\\profiles\\desktop';
  assert.equal(bodyOf(desktop.H.read(Q(day('2026-12-15.md')))).error, 'out-of-root');
  const calls = [];
  const registry = {
    list: () => [{ id: 'ws-notes', title: '笔记', defaultEnvironmentId: 'env-notes' }],
    environments: {
      mainDirectory(id) { calls.push(id); return id === 'env-notes' ? workspace : null; },
    },
  };
  desktop.bus.configure({ get: (name) => name === 'workspaceRegistry' ? registry : null });
  const note = bodyOf(desktop.H.read(Q(day('2026-12-15.md'))));
  assert.equal(note.ok, true);
  assert.equal(note.text, '新结构笔记\n');
  assert.ok(calls.length > 0, 'mainDirectory must be consulted');
  assert.equal(calls.every((id) => id === 'env-notes'), true, JSON.stringify(calls));
  const saved = bodyOf(desktop.H.save({ ...day('2026-12-15.md'), text: '保存成功\n', ifMtimeMs: note.mtimeMs }));
  assert.equal(saved.ok, true, JSON.stringify(saved));
  assert.equal(mem.readText(dayRoot + '\\2026-12-15.md'), '保存成功\n');
  assert.equal(calls.every((id) => id === 'env-notes'), true);
  // The environment mapping only allows the directories it returns.
  mem.putFile('F:\\private\\secret.md', 'private\n');
  assert.equal(bodyOf(desktop.H.read(Q({ scope: 'day', abs: 'F:\\private\\secret.md' }))).error, 'out-of-root');
  assert.equal(bodyOf(desktop.H.configSet({ config: { dayRoot: 'F:\\private' } })).error, 'root-out-of-scope');
});

test('mixed legacy path and v3 environment workspaces are both allowed', () => {
  const { mem, bus, H } = createHost();
  const legacy = 'F:\\notes-legacy';
  const modern = 'F:\\notes-modern';
  const dual = 'F:\\notes-dual';
  for (const dir of [legacy, modern, dual]) {
    mem.putDir(dir);
    mem.putDir(dir + '\\notes');
    mem.putFile(dir + '\\notes\\2026-12-15.md', dir + '\n');
  }
  mem.putFile('F:\\private\\notes\\2026-12-15.md', 'private\n');
  const desktop = createHost({ mem });
  desktop.proc.cwd = () => HOME + '\\profiles\\desktop';
  const byEnv = { 'env-modern': modern, 'env-dual': dual };
  const registry = {
    list: () => [
      { id: 'ws-legacy', path: legacy },
      { id: 'ws-modern', defaultEnvironmentId: 'env-modern' },
      { id: 'ws-dual', path: dual, defaultEnvironmentId: 'env-dual' },
    ],
    environments: { mainDirectory: (id) => (Object.prototype.hasOwnProperty.call(byEnv, id) ? byEnv[id] : null) },
  };
  desktop.bus.configure({ get: (name) => name === 'workspaceRegistry' ? registry : null });
  const scopes = desktop.T.allowedRootScopes();
  assert.equal(new Set(scopes).has(HOME), true, 'DSH_HOME stays allowed');
  for (const dir of [legacy, modern, dual]) {
    assert.equal(scopes.includes(dir), true, dir + ' should be an allowed root');
    assert.equal(bodyOf(desktop.H.configSet({ config: { dayRoot: dir + '\\notes' } })).ok, true, dir);
    const note = bodyOf(desktop.H.read(Q(day('2026-12-15.md'))));
    assert.equal(note.ok, true, dir);
    assert.equal(note.text, dir + '\n');
    assert.equal(bodyOf(desktop.H.save({ ...day('2026-12-15.md'), text: 'saved\n', ifMtimeMs: note.mtimeMs })).ok, true, dir);
    assert.equal(mem.readText(dir + '\\notes\\2026-12-15.md'), 'saved\n');
  }
  // A dual-field workspace keeps its legacy directory even if the environment lookup fails.
  const fallback = createHost({ mem });
  fallback.proc.cwd = () => HOME + '\\profiles\\desktop';
  fallback.bus.configure({
    get: (name) => name === 'workspaceRegistry' ? {
      list: () => [{ path: dual, defaultEnvironmentId: 'env-missing' }],
      environments: { mainDirectory: () => { throw new Error('boom'); } },
    } : null,
  });
  assert.equal(fallback.T.allowedRootScopes().includes(dual), true);
  assert.equal(bodyOf(fallback.H.configSet({ config: { dayRoot: dual + '\\notes' } })).ok, true);
  assert.equal(bodyOf(fallback.H.read(Q(day('2026-12-15.md')))).ok, true);
  // Unregistered directories stay rejected for reads and for root configuration.
  assert.equal(bodyOf(desktop.H.configSet({ config: { dayRoot: 'F:\\private\\notes' } })).error, 'root-out-of-scope');
  assert.equal(bodyOf(desktop.H.configSet({ config: { dayRoot: 'F:\\private' } })).error, 'root-out-of-scope');
  assert.equal(bodyOf(desktop.H.read(Q({ scope: 'day', abs: 'F:\\private\\notes\\2026-12-15.md' }))).error, 'out-of-root');
  assert.equal(mem.readText('F:\\private\\notes\\2026-12-15.md'), 'private\n');
});

test('malformed workspace entries and mainDirectory results are skipped without dropping valid roots', () => {
  const { mem, bus, H } = createHost();
  const legacy = 'F:\\notes-legacy';
  const legacyOnly = 'F:\\notes-legacy-env';
  const modern = 'F:\\notes-modern';
  for (const dir of [legacy, legacyOnly, modern]) {
    mem.putDir(dir);
    mem.putDir(dir + '\\notes');
    mem.putFile(dir + '\\notes\\2026-12-15.md', dir + '\n');
  }
  const desktop = createHost({ mem });
  desktop.proc.cwd = () => HOME + '\\profiles\\desktop';
  // A throwing legacy accessor must not hide the valid environment id, and a
  // throwing id accessor must not hide the valid legacy path.
  const throwingPath = { get path() { throw new Error('boom'); }, defaultEnvironmentId: 'env-modern' };
  const throwingEnv = { path: legacyOnly, get defaultEnvironmentId() { throw new Error('boom'); } };
  const outcomes = {
    'env-modern': () => modern,
    'env-throws': () => { throw new Error('boom'); },
    'env-number': () => 42,
    'env-object': () => ({ path: 'F:\\evil' }),
    'env-array': () => ['F:\\evil'],
    'env-relative': () => 'notes',
    'env-dotdot': () => '..\\evil',
    'env-empty': () => '',
    'env-null': () => null,
  };
  const registry = {
    list: () => [
      null, undefined, 'string-entry', 7,
      { path: 'relative\\legacy' }, { path: 123 }, { path: legacy },
      throwingPath, throwingEnv,
      { path: legacy, defaultEnvironmentId: 'env-throws' },
      ...Object.keys(outcomes).filter((id) => id !== 'env-modern').map((id) => ({ defaultEnvironmentId: id })),
    ],
    environments: { mainDirectory(id) { return outcomes[id](); } },
  };
  desktop.bus.configure({ get: (name) => name === 'workspaceRegistry' ? registry : null });
  const scopes = desktop.T.allowedRootScopes();
  assert.deepEqual([...new Set(scopes)].sort(), [HOME, legacy, legacyOnly, modern].sort());
  assert.equal(scopes.every((s) => WIN.isAbsolute(s)), true, JSON.stringify(scopes));
  for (const dir of [legacy, legacyOnly, modern]) {
    assert.equal(bodyOf(desktop.H.configSet({ config: { dayRoot: dir + '\\notes' } })).ok, true, dir);
    const note = bodyOf(desktop.H.read(Q(day('2026-12-15.md'))));
    assert.equal(note.ok, true, dir);
    assert.equal(note.text, dir + '\n');
  }
  // Nothing derived from a rejected value becomes reachable.
  mem.putFile('F:\\evil\\x.md', 'evil\n');
  assert.equal(desktop.T.inAllowedScope('F:\\evil\\x.md'), false);
  assert.equal(desktop.T.inAllowedScope(pathReal.resolve('notes')), false);
  assert.equal(desktop.T.inAllowedScope('F:\\notes-modern-other\\x.md'), false);
  assert.equal(bodyOf(desktop.H.configSet({ config: { dayRoot: 'F:\\evil' } })).error, 'root-out-of-scope');
});

test('broken registry plumbing keeps the cwd workspace and DSH_HOME roots', () => {
  const { mem, bus, H } = createHost();
  const legacy = 'F:\\notes-legacy';
  const modern = 'F:\\notes-modern';
  mem.putDir(legacy);
  mem.putDir(legacy + '\\notes');
  mem.putFile(legacy + '\\notes\\2026-12-15.md', 'legacy\n');
  mem.putDir(modern);
  mem.putDir(modern + '\\notes');
  mem.putFile(modern + '\\notes\\2026-12-15.md', 'modern\n');
  mem.putDir(HOME + '\\quicknote');
  mem.putFile(HOME + '\\quicknote\\2026-12-15.md', 'home\n');
  const desktop = createHost({ mem });
  desktop.proc.cwd = () => HOME + '\\profiles\\desktop';
  const setRegistry = (registry) => desktop.bus.configure({ get: (name) => name === 'workspaceRegistry' ? registry : null });
  const scopesAreHomeOnly = () => assert.deepEqual(desktop.T.allowedRootScopes(), [HOME]);

  setRegistry(null);
  scopesAreHomeOnly();
  setRegistry({});
  scopesAreHomeOnly();
  setRegistry({ list: () => { throw new Error('boom'); } });
  scopesAreHomeOnly();
  setRegistry({ list: 'not-a-function' });
  scopesAreHomeOnly();
  setRegistry({ list: () => 'not-an-array' });
  scopesAreHomeOnly();
  setRegistry({ list: () => [{ path: legacy }, { defaultEnvironmentId: 'env-modern' }] });
  assert.deepEqual(desktop.T.allowedRootScopes(), [HOME, legacy]);
  setRegistry({
    list: () => [{ path: legacy }, { defaultEnvironmentId: 'env-modern' }],
    environments: { mainDirectory: () => modern },
  });
  assert.deepEqual(desktop.T.allowedRootScopes(), [HOME, legacy, modern]);
  setRegistry({
    list: () => [{ path: legacy }, { defaultEnvironmentId: 'env-modern' }],
    environments: { mainDirectory: 'not-a-function' },
  });
  assert.deepEqual(desktop.T.allowedRootScopes(), [HOME, legacy]);
  const throwingEnvironments = { list: () => [{ path: legacy }, { defaultEnvironmentId: 'env-modern' }] };
  Object.defineProperty(throwingEnvironments, 'environments', { get() { throw new Error('boom'); } });
  setRegistry(throwingEnvironments);
  assert.deepEqual(desktop.T.allowedRootScopes(), [HOME, legacy]);
  setRegistry({
    list: () => [{ path: legacy }, { defaultEnvironmentId: 'env-modern' }],
    environments: Object.defineProperty({}, 'mainDirectory', { get() { throw new Error('boom'); } }),
  });
  assert.deepEqual(desktop.T.allowedRootScopes(), [HOME, legacy]);
  // HOST_CONTEXT itself throwing is isolated too.
  desktop.bus.configure({ get() { throw new Error('boom'); } });
  scopesAreHomeOnly();

  // With no registry at all, notes under DSH_HOME still work while a registered directory does not.
  setRegistry(null);
  assert.equal(bodyOf(desktop.H.configSet({ config: { dayRoot: HOME + '\\quicknote' } })).ok, true);
  const homeNote = bodyOf(desktop.H.read(Q(day('2026-12-15.md'))));
  assert.equal(homeNote.ok, true);
  assert.equal(homeNote.text, 'home\n');
  assert.equal(bodyOf(desktop.H.configSet({ config: { dayRoot: legacy + '\\notes' } })).error, 'root-out-of-scope');
});

test('v3 registry entries do not change the cwd workspace or DSH_HOME scope', () => {
  const { mem, bus, H, T } = createHost();
  const modern = 'F:\\notes-modern';
  mem.putDir(modern);
  mem.putDir(modern + '\\notes');
  mem.putFile(modern + '\\notes\\2026-12-15.md', 'modern\n');
  mem.putDir(HOME + '\\quicknote');
  mem.putFile(HOME + '\\quicknote\\2026-12-15.md', 'home\n');
  mem.putFile('F:\\private\\secret.md', 'private\n');
  const registry = {
    list: () => [{ id: 'ws-modern', defaultEnvironmentId: 'env-modern' }],
    environments: { mainDirectory: (id) => (id === 'env-modern' ? modern : null) },
  };
  bus.configure({ get: (name) => name === 'workspaceRegistry' ? registry : null });
  assert.deepEqual(T.allowedRootScopes(), [WS, HOME, modern]);
  assert.equal(bodyOf(H.save({ ...day('2026-12-15.md'), text: 'cwd note\n', ifMtimeMs: 0 })).ok, true);
  assert.equal(mem.readText(DAY + '\\2026-12-15.md'), 'cwd note\n');
  assert.equal(bodyOf(H.configSet({ config: { dayRoot: HOME + '\\quicknote' } })).ok, true);
  const homeNote = bodyOf(H.read(Q(day('2026-12-15.md'))));
  assert.equal(homeNote.ok, true);
  assert.equal(homeNote.text, 'home\n');
  assert.equal(bodyOf(H.configSet({ config: { dayRoot: modern + '\\notes' } })).ok, true);
  assert.equal(bodyOf(H.read(Q(day('2026-12-15.md')))).text, 'modern\n');
  assert.equal(bodyOf(H.configSet({ config: { dayRoot: 'F:\\private' } })).error, 'root-out-of-scope');
  assert.equal(bodyOf(H.read(Q({ scope: 'day', abs: 'F:\\private\\secret.md' }))).error, 'out-of-root');
  // A broken registry must not remove the roots that come from cwd and DSH_HOME.
  bus.configure({ get: () => ({ list: () => { throw new Error('boom'); } }) });
  assert.deepEqual(T.allowedRootScopes(), [WS, HOME]);
  assert.equal(bodyOf(H.configSet({ config: { dayRoot: DAY } })).ok, true);
  assert.equal(bodyOf(H.read(Q(day('2026-12-15.md')))).ok, true);
});

const Q = (o) => new URLSearchParams(o);
const bodyOf = (r) => r && r.body;
const day = (rel) => ({ scope: 'day', rel });
const session = (rel) => ({ scope: 'session', rel });

test('host loads in memory with the public contract and stable codes', () => {
  const { bus, H, T } = createHost();
  assert.equal(typeof bus.version, 'string');
  assert.equal(typeof bus.teardown, 'function');
  for (const name of ['read', 'save', 'exists', 'list', 'file', 'putImage', 'delete', 'openFolder', 'configGet', 'configSet', 'diag', 'diagGet']) {
    assert.equal(typeof H[name], 'function', name);
  }
  assert.equal(typeof T.canonicalPath, 'function');
  assert.equal(typeof T.noteTargetFrom, 'function');
});

test('config get/read defaults and write/read/list round-trip in memory', () => {
  const { mem, H } = createHost();
  const cfg = bodyOf(H.configGet()).config;
  assert.equal(cfg.dayRoot, DAY);
  assert.equal(cfg.sessionRoot, SESSION);
  assert.equal(cfg.trashRoot, TRASH);
  assert.equal(cfg.deleteMode, 'trash');
  assert.equal(cfg.fontSize, 15);

  const missing = bodyOf(H.read(Q(day('2026-12-15.md'))));
  assert.deepEqual(missing, { ok: true, exists: false, text: '', mtimeMs: 0 });
  assert.equal(mem.nodes.has(DAY + '\\2026-12-15.md'), false, 'reading a missing day must not create a file');

  const text = '# 标题\n- [ ] 待办\n- [x] 完成\n<img src="images/a.png" width="120">\n';
  const saved = bodyOf(H.save({ ...day('2026-12-15.md'), text, ifMtimeMs: 0 }));
  assert.equal(saved.ok, true);
  assert.equal(saved.bytes, Buffer.byteLength(text));
  assert.equal(typeof saved.mtimeMs, 'number');
  const read = bodyOf(H.read(Q(day('2026-12-15.md'))));
  assert.equal(read.ok, true);
  assert.equal(read.exists, true);
  assert.equal(read.text, text);
  assert.equal(read.mtimeMs, saved.mtimeMs);
  assert.equal(bodyOf(H.exists(Q(day('2026-12-15.md')))).exists, true);

  const listed = bodyOf(H.list(Q({ scope: 'day' })));
  assert.equal(listed.ok, true);
  const noteEntries = listed.entries.filter((e) => e.name === '2026-12-15.md');
  assert.equal(noteEntries.length, 1);
  assert.equal(noteEntries[0].dir, false);
  assert.equal(listed.entries.some((e) => e.name === 'sessions' && e.dir), true);
  assert.equal(bodyOf(H.list(Q(session('')))).entries.length, 0);
  assert.equal(mem.readText(DAY + '\\2026-12-15.md'), text);
});

test('daily and session notes stay in their own roots', () => {
  const { mem, H } = createHost();
  assert.equal(bodyOf(H.save({ ...day('2026-12-15.md'), text: 'daily\n' })).ok, true);
  assert.equal(bodyOf(H.save({ ...session('sess-1.md'), text: 'session\n' })).ok, true);
  assert.equal(mem.readText(DAY + '\\2026-12-15.md'), 'daily\n');
  assert.equal(mem.readText(SESSION + '\\sess-1.md'), 'session\n');
  assert.equal(bodyOf(H.read(Q(day('sess-1.md')))).exists, false);
  assert.equal(bodyOf(H.read(Q(session('2026-12-15.md')))).exists, false);
});

test('changed protects both an unexpected existing file and a vanished known file', () => {
  const { mem, H } = createHost();
  const path = DAY + '\\2026-12-16.md';
  assert.equal(bodyOf(H.save({ ...day('2026-12-16.md'), text: 'from other window\n', ifMtimeMs: 0 })).ok, true);
  const originalMtime = bodyOf(H.exists(Q(day('2026-12-16.md')))).mtimeMs;

  const createdElsewhere = bodyOf(H.save({ ...day('2026-12-16.md'), text: 'stale tab\n', ifMtimeMs: 0 }));
  assert.equal(createdElsewhere.ok, false);
  assert.equal(createdElsewhere.error, 'changed');
  assert.equal(createdElsewhere.bytes, 18);
  assert.equal(createdElsewhere.writeBytes, 10);
  assert.equal(createdElsewhere.mtimeMs, originalMtime);
  assert.equal(mem.readText(path), 'from other window\n');

  mem.nodes.get(path).mtimeMs = originalMtime + 5000;
  const changed = bodyOf(H.save({ ...day('2026-12-16.md'), text: 'mine\n', ifMtimeMs: originalMtime }));
  assert.equal(changed.error, 'changed');
  assert.equal(changed.mtimeMs, originalMtime + 5000);
  assert.equal(changed.bytes, 18);
  assert.equal(changed.writeBytes, 5);
  assert.equal(mem.readText(path), 'from other window\n');

  mem.putDir(SESSION); // no-op: keep the fixture explicit
  mem.fs.unlinkSync(path);
  const removed = bodyOf(H.save({ ...day('2026-12-16.md'), text: 'recreated\n', ifMtimeMs: originalMtime }));
  assert.equal(removed.ok, false);
  assert.equal(removed.error, 'changed');
  assert.equal(removed.mtimeMs, 0);
  assert.equal(removed.bytes, 0);
  assert.equal(removed.writeBytes, 10);
  assert.equal(mem.nodes.has(path), false, 'non-force save must not recreate a removed file');

  const forced = bodyOf(H.save({ ...day('2026-12-16.md'), text: 'explicit overwrite\n', ifMtimeMs: originalMtime, force: true }));
  assert.equal(forced.ok, true);
  assert.equal(mem.readText(path), 'explicit overwrite\n');
});

test('only Markdown notes are accepted by note endpoints; images are separate', () => {
  const { mem, H } = createHost();
  for (const rel of ['images/a.png', 'nested/2026-12-15.md', '2026-12-15.txt', '2026-12-15.md.bak']) {
    const read = bodyOf(H.read(Q(day(rel))));
    assert.equal(read.error, 'not-a-note', rel);
    assert.equal(read.reason, 'note-only', rel);
    const save = bodyOf(H.save({ ...day(rel), text: 'x' }));
    assert.equal(save.error, 'not-a-note', rel);
    assert.equal(save.reason, 'note-only', rel);
  }
  assert.equal(mem.nodes.has(DAY + '\\images\\a.png'), false);
  assert.equal(mem.nodes.has(DAY + '\\nested'), false);

  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const img = bodyOf(H.putImage({ scope: 'day', dataUrl: png }));
  assert.equal(img.ok, true);
  assert.match(img.rel, /^images\/\d{8}-\d{6}-[0-9a-f]{6}\.png$/);
  const raw = H.file(Q(day(img.rel)));
  assert.equal(raw.raw.type, 'image/png');
  assert.ok(Buffer.isBuffer(raw.raw.buffer));
  assert.equal(bodyOf(H.file(Q(day('2026-12-15.md')))).error, 'bad-rel');
  assert.equal(bodyOf(H.file(Q(day('other/a.png')))).error, 'bad-rel');
  assert.equal(bodyOf(H.file(Q(day('images/not-image.txt')))).error, 'unsupported-image-type');
  const unsupported = bodyOf(H.putImage({ scope: 'day', dataUrl: 'data:image/tiff;base64,AAAA' }));
  assert.equal(unsupported.error, 'unsupported-image-type');
  assert.equal(bodyOf(H.putImage({ scope: 'day', dataUrl: 'not-an-image' })).error, 'bad-data-url');
  assert.equal(bodyOf(H.putImage({ scope: 'day', dataUrl: 'data:image/png;base64,' })).error, 'bad-data-url');
  assert.equal(bodyOf(H.list(Q(day('images')))).ok, true);
});

test('trash and purge deletion paths, and note-only guards', () => {
  const { mem, H } = createHost();
  assert.equal(bodyOf(H.save({ ...day('2026-12-17.md'), text: 'keep me\n' })).ok, true);
  const deleted = bodyOf(H.delete(day('2026-12-17.md')));
  assert.equal(deleted.ok, true);
  assert.equal(deleted.mode, 'trash');
  assert.equal(deleted.irreversible, false);
  assert.match(deleted.to, /^2026\d{4}-\d{6}-2026-12-17\.md$/);
  assert.equal(mem.readText(DAY + '\\2026-12-17.md'), null);
  assert.equal(mem.readText(TRASH + '\\' + deleted.to), 'keep me\n');

  const inTrash = bodyOf(H.delete(day('.trash/' + deleted.to)));
  assert.equal(inTrash.ok, false);
  assert.equal(inTrash.error, 'not-a-note');
  assert.equal(inTrash.reason, 'trash-note');
  assert.equal(mem.readText(TRASH + '\\' + deleted.to), 'keep me\n');

  const png = bodyOf(H.putImage({ scope: 'day', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }));
  const delImg = bodyOf(H.delete(day(png.rel)));
  assert.equal(delImg.error, 'not-a-note');
  assert.equal(delImg.reason, 'note-only');

  assert.equal(bodyOf(H.configSet({ config: { deleteMode: 'purge' } })).ok, true);
  assert.equal(bodyOf(H.save({ ...day('2026-12-18.md'), text: 'gone\n' })).ok, true);
  const purged = bodyOf(H.delete(day('2026-12-18.md')));
  assert.equal(purged.ok, true);
  assert.equal(purged.mode, 'purge');
  assert.equal(purged.irreversible, true);
  assert.equal(mem.nodes.has(DAY + '\\2026-12-18.md'), false);
  assert.equal(bodyOf(H.delete(day('2026-12-18.md'))).error, 'not-found');
});

test('failed trash or purge operations refuse deletion and return only short codes', () => {
  const { mem, H } = createHost();
  assert.equal(bodyOf(H.save({ ...day('2026-12-21.md'), text: 'keep\n' })).ok, true);
  mem.fs.openSync = () => { throw Object.assign(new Error('EACCES at F:\\sandbox\\secret'), { code: 'EACCES' }); };
  const unwritable = bodyOf(H.delete(day('2026-12-21.md')));
  assert.equal(unwritable.ok, false);
  assert.equal(unwritable.error, 'trash-unwritable');
  assert.equal(unwritable.mode, 'trash');
  assert.equal(unwritable.irreversible, false);
  assert.equal(unwritable.reason, 'probe:EACCES');
  assert.equal(JSON.stringify(unwritable).includes('F:'), false);
  assert.equal(mem.readText(DAY + '\\2026-12-21.md'), 'keep\n', 'a failed trash move keeps the note in place');
  mem.fs.unlinkSync = () => { throw Object.assign(new Error('EPERM at F:\\sandbox\\secret'), { code: 'EPERM' }); };
  assert.equal(bodyOf(H.configSet({ config: { deleteMode: 'purge' } })).ok, true);
  const failedPurge = bodyOf(H.delete(day('2026-12-21.md')));
  assert.equal(failedPurge.ok, false);
  assert.equal(failedPurge.error, 'purge-failed:EPERM');
  assert.equal(failedPurge.mode, 'purge');
  assert.equal(failedPurge.irreversible, true);
  assert.equal(JSON.stringify(failedPurge).includes('F:'), false);
  assert.equal(mem.readText(DAY + '\\2026-12-21.md'), 'keep\n');
});

test('image writes refuse a symlinked images directory that escapes the scope', () => {
  const { mem, H } = createHost();
  mem.putDir(WS + '\\elsewhere');
  mem.putLink(DAY + '\\images', WS + '\\elsewhere');
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const rejected = bodyOf(H.putImage({ scope: 'day', dataUrl: png }));
  assert.equal(rejected.ok, false);
  assert.equal(rejected.error, 'out-of-root');
  assert.deepEqual(Object.keys(rejected).sort(), ['error', 'ok']);
  assert.deepEqual([...mem.nodes.keys()].some((p) => p.startsWith(WS + '\\elsewhere\\')), false);
});

test('openFolder reports a bad scope without leaking the configured path', async () => {
  const { mem, H, T } = createHost();
  mem.putFile(CONFIG, JSON.stringify({ dayRoot: 'F:\\outside', sessionRoot: SESSION, trashRoot: TRASH }));
  const res = bodyOf(await T.openFolder({ which: 'day' }, { platform: 'win32' }));
  assert.deepEqual(res, { ok: false, error: 'out-of-scope' });
  void H;
});

test('root confinement rejects traversal, absolute escapes and symlink escapes', () => {
  const { mem, H } = createHost();
  const outside = WS + '\\outside.md';
  mem.putFile(outside, 'secret\n');
  assert.equal(bodyOf(H.read(Q(day('../../outside.md')))).error, 'bad-rel');
  assert.equal(bodyOf(H.read(Q({ scope: 'day', abs: outside }))).error, 'out-of-root');
  assert.equal(bodyOf(H.save({ scope: 'day', abs: outside, text: 'overwrite' })).error, 'out-of-root');
  assert.equal(mem.readText(outside), 'secret\n');
  assert.equal(bodyOf(H.read(Q(day('')))).error, 'empty-path');
  assert.equal(bodyOf(H.read(Q(day('C:relative.md')))).exists, false);

  // A directory symlink inside the root must not redirect reads or writes.
  mem.putDir(WS + '\\elsewhere');
  mem.putFile(WS + '\\elsewhere\\escape.md', 'outside\n');
  mem.putLink(DAY + '\\linked', WS + '\\elsewhere');
  assert.equal(bodyOf(H.read(Q(day('linked/escape.md')))).error, 'out-of-root');
  assert.equal(bodyOf(H.save({ ...day('linked/escape.md'), text: 'written' })).error, 'out-of-root');
  assert.equal(mem.readText(WS + '\\elsewhere\\escape.md'), 'outside\n');

  // A file symlink with a .md name must not alias an image or another note.
  const png = mem.putFile(DAY + '\\images\\pic.png', 'PNG');
  mem.putLink(DAY + '\\alias.md', png);
  const aliased = bodyOf(H.read(Q(day('alias.md'))));
  assert.equal(aliased.error, 'not-a-note');
  assert.equal(aliased.reason, 'note-only');

  // A hand-edited configuration pointing outside the allowed scopes is refused.
  mem.putDir(WS + '\\alt');
  mem.putFile('F:\\outside\\escape.md', 'outside\n');
  mem.putFile(CONFIG, JSON.stringify({ dayRoot: 'F:\\outside', sessionRoot: SESSION, trashRoot: TRASH }));
  assert.equal(bodyOf(H.read(Q(day('escape.md')))).error, 'out-of-root');
  assert.equal(bodyOf(H.save({ ...day('escape.md'), text: 'written' })).error, 'out-of-root');
  assert.equal(mem.readText('F:\\outside\\escape.md'), 'outside\n');
  // Restore a valid root for the remaining tests.
  assert.equal(bodyOf(H.configSet({ config: { dayRoot: DAY } })).ok, true);
});

test('configSet validates roots and exposes only stable fields on errors', () => {
  const { mem, H } = createHost();
  const badRoot = bodyOf(H.configSet({ config: { dayRoot: 'C:\\Windows\\system32' } }));
  assert.equal(badRoot.ok, false);
  assert.equal(badRoot.error, 'root-out-of-scope');
  assert.equal(badRoot.field, 'dayRoot');
  assert.deepEqual(Object.keys(badRoot).sort(), ['error', 'field', 'ok']);
  assert.equal(bodyOf(H.configSet({ config: { dayRoot: 'relative/path' } })).error, 'dayRoot-not-absolute');
  assert.equal(bodyOf(H.configSet({ config: { trashRoot: 'F:\\sandbox\\outside' } })).error, 'root-out-of-scope');
  assert.equal(bodyOf(H.configSet({ config: { fontSize: 9 } })).error, 'font-size-out-of-range');
  assert.equal(bodyOf(H.configSet({ config: { fontSize: 33 } })).error, 'font-size-out-of-range');
  assert.equal(bodyOf(H.configSet({ config: { deleteMode: 'shred' } })).error, 'bad-delete-mode');
  assert.equal(bodyOf(H.configSet({ config: { shortcutTodo: 'x'.repeat(41) } })).error, 'bad-shortcut');
  assert.equal(bodyOf(H.configSet({ config: { fontSize: 18 } })).config.fontSize, 18);
  assert.equal(bodyOf(H.configSet({ config: { shortcutTodo: 'Ctrl+Alt+T' } })).config.shortcutTodo, 'Ctrl+Alt+T');
  assert.equal(mem.readText(CONFIG).includes('dayRoot'), true);
});

test('missing notes and invalid request fields return stable errors without paths', () => {
  const { mem, H } = createHost();
  const bad = bodyOf(H.read(Q({ scope: 'day', rel: 'a\0b.md' })));
  assert.equal(bad.error, 'bad-rel');
  assert.deepEqual(Object.keys(bad).sort(), ['error', 'ok']);
  assert.equal(bodyOf(H.save({ ...day('2026-12-19.md'), text: 123 })).error, 'text-must-be-string');
  assert.equal(bodyOf(H.read(Q({ scope: 'day', abs: 'relative.md' }))).error, 'not-absolute');
  assert.equal(bodyOf(H.read(Q(day('missing.md')))).ok, true);
  const notDir = bodyOf(H.list(Q(day('2026-12-19.md'))));
  assert.equal(notDir.ok, true, 'a missing directory is listed as empty');
  mem.putFile(DAY + '\\a-file.md', 'x');
  assert.equal(bodyOf(H.list(Q(day('a-file.md')))).error, 'not-a-dir');
  // A failed write leaves no temporary file behind.
  mem.fs.openSync = () => { throw Object.assign(new Error('disk full at F:\\secret'), { code: 'ENOSPC' }); };
  const failed = bodyOf(H.save({ ...day('2026-12-20.md'), text: 'x' }));
  assert.equal(failed.error, 'write-failed:ENOSPC');
  assert.equal(JSON.stringify(failed).includes('F:'), false);
  assert.equal([...mem.nodes.keys()].some((p) => p.includes('.qn-')), false);
});

test('openFolder is injectable and never launches a real process', async () => {
  const { H, T } = createHost();
  const missing = DAY + '\\not-yet';
  assert.equal(bodyOf(H.configSet({ config: { dayRoot: missing } })).ok, true);
  const calls = [];
  const spawn = (cmd, args, opts) => {
    calls.push({ cmd, args, opts });
    const child = new EventEmitter();
    queueMicrotask(() => child.emit('spawn'));
    return child;
  };
  const toUrl = (p) => ({ href: 'file:///' + p.replaceAll('\\', '/') });
  const notPresent = bodyOf(await T.openFolder({ which: 'day' }, { platform: 'win32', spawn, pathToFileURL: toUrl }));
  assert.equal(notPresent.ok, true);
  assert.equal(notPresent.exists, false);
  assert.equal(calls.length, 0);
  assert.equal(bodyOf(await T.openFolder({ which: 'nope' }, { platform: 'win32', spawn })).error, 'bad-which');
  const wrongSystem = bodyOf(await T.openFolder({ which: 'session' }, { platform: 'linux', spawn, pathToFileURL: toUrl }));
  assert.equal(wrongSystem.error, 'unsupported-platform');
  assert.equal(calls.length, 0);
  let activated = null;
  const opened = bodyOf(await T.openFolder({ which: 'day', create: true }, {
    platform: 'win32', spawn, pathToFileURL: toUrl,
    activate: (target) => { activated = target; },
    env: { SystemRoot: 'F:\\sandbox\\win' },
  }));
  assert.equal(opened.ok, true);
  assert.equal(opened.exists, true);
  assert.equal(opened.opened, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].opts.windowsHide, false);
  assert.equal(calls[0].opts.detached, true);
  assert.match(calls[0].args[0], /^file:\/\/\//);
  assert.equal(typeof activated, 'string');
  assert.equal(JSON.stringify(opened).includes('F:'), false, 'openFolder error/success responses must not leak paths');
});

test('loader mounts /dsh-qn, proxies business routes, and disposes cleanly', async () => {
  // The loader reads its hot fragments through an in-memory reader below.
  const mod = await import(new URL('../lib/index.js', import.meta.url).href);
  assert.equal(mod.name, 'dsh-docknote');
  assert.deepEqual(mod.inject, ['webServer']);
  assert.equal(mod._test.HOT_HOST.endsWith('hot-host.cjs'), true);
  assert.equal(mod._test.HOT_CLIENT.endsWith('hot-client.cjs'), true);
  assert.equal(mod._test.parseSub('/dsh-qn/health?x=1'), '/health');
  assert.equal(mod._test.requestRejection({ headers: { host: 'a', origin: 'http://a' } }), 0);
  assert.equal(mod._test.requestRejection({ headers: { host: 'a', origin: 'http://b' } }), 403);
  assert.equal(mod._test.requestRejection({ headers: { origin: 'not a url' } }), 403);
  assert.equal(mod._test.requestRejection({ headers: {} }), 0);

  let route = null; let cleanup = null;
  const loggerLines = [];
  const ctx = {
    logger: {
      info: (...a) => loggerLines.push(['info', ...a]),
      warn: (...a) => loggerLines.push(['warn', ...a]),
      error: (...a) => loggerLines.push(['error', ...a]),
    },
    webServer: { register: (r) => { route = r; return () => { route = null; }; } },
    effect: (fn) => { cleanup = fn(); return () => cleanup(); },
  };
  const realSetInterval = globalThis.setInterval;
  let pollFn = null;
  globalThis.setInterval = (fn, ms) => { pollFn = fn; return { fn, ms }; };
  const realClearInterval = globalThis.clearInterval;
  globalThis.clearInterval = () => {};
  try {
    // Replace only the source-reading loader's file hash inputs for this in-memory test.
    const savedHost = fsReal.readFileSync;
    fsReal.readFileSync = (file, enc) => {
      if (String(file).endsWith('hot-host.cjs')) return 'return { version: "9.9.9", handlers: { echo: (p) => ({ body: { ok: true, got: p instanceof URLSearchParams ? p.get("x") : p.x } }), boom: () => { throw new Error("F:\\\\secret\\\\path"); }, raw: () => ({ raw: { type: "image/png", buffer: Buffer.from([1,2,3]) } }) }, teardown: function () { this.torn = (this.torn || 0) + 1; } }';
      if (String(file).endsWith('hot-client.cjs')) return 'client-code';
      return savedHost(file, enc);
    };
    try {
      mod.apply(ctx);
      assert.equal(route.path, '/dsh-qn');
      assert.equal(route.kind, 'prefix');
      assert.equal(typeof route.handler, 'function');
      const call = async (method, url, body, contentType, headers = {}) => {
        const listeners = {};
        const req = {
          method, url, headers: { host: 'same-origin.example', ...(body === undefined ? {} : { 'content-type': contentType || 'application/json' }), ...headers },
          on(ev, cb) { (listeners[ev] = listeners[ev] || []).push(cb); },
          destroy() {},
        };
        let status = 200; const outHeaders = {}; let payload;
        const res = { writeHead(s, h) { status = s; Object.assign(outHeaders, h || {}); }, end(c) { payload = c; } };
        const pending = route.handler(req, res);
        if (body !== undefined) queueMicrotask(() => {
          for (const f of listeners.data || []) f(typeof body === 'string' ? body : JSON.stringify(body));
          for (const f of listeners.end || []) f();
        });
        await pending;
        return { status, headers: outHeaders, payload, json: () => JSON.parse(String(payload)) };
      };
      const health = await call('GET', '/dsh-qn/health');
      assert.equal(health.status, 200);
      assert.equal(health.json().ok, true);
      assert.equal(health.json().hostV, '9.9.9');
      const echo = await call('POST', '/dsh-qn/echo', { x: 'hello' });
      assert.equal(echo.json().got, 'hello');
      const raw = await call('GET', '/dsh-qn/raw');
      assert.equal(raw.headers['Content-Type'], 'image/png');
      assert.deepEqual([...raw.payload], [1, 2, 3]);
      const boom = await call('GET', '/dsh-qn/boom');
      assert.deepEqual(boom.json(), { ok: false, error: 'internal-error' });
      assert.equal(JSON.stringify(boom.json()).includes('secret'), false);
      assert.equal((await call('GET', '/dsh-qn/unknown')).status, 404);
      assert.equal((await call('POST', '/dsh-qn/echo', 'plain', 'text/plain')).status, 415);
      assert.equal((await call('POST', '/dsh-qn/echo', '{bad', 'application/json')).json().error, 'body-too-large-or-bad-json');
      assert.equal((await call('GET', '/dsh-qn/health', undefined, undefined, { origin: 'https://evil.example' })).status, 403);
      const rev = await call('GET', '/dsh-qn/rev');
      assert.equal(rev.json().ok, true);
      assert.equal(typeof rev.json().h, 'string');
      assert.equal(typeof rev.json().c, 'string');
      const pull = await call('GET', '/dsh-qn/pull');
      assert.equal(pull.json().code, 'client-code');
      assert.equal((await call('GET', '/dsh-qn/ping-client?v=v1')).json().ok, true);
      assert.equal((await call('GET', '/dsh-qn/health')).json().clientV, 'v1');
      assert.equal(typeof pollFn, 'function');
      assert.equal(loggerLines.some(([level, tag, text]) => level === 'info' && tag === '[dsh-docknote]' && text === 'host loaded or reloaded:'), true);
      assert.equal(loggerLines.some(([level, tag, text]) => level === 'warn' && tag === '[dsh-docknote]' && text === 'handler failed:'), true);
    } finally {
      fsReal.readFileSync = savedHost;
    }
  } finally {
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
  }
  assert.equal(typeof cleanup, 'function');
  cleanup();
  assert.equal(route, null, 'disposer removes the route');
});

test('identity is consistent across manifest, patch, loader and shell; legacy data paths stay', () => {
  assert.equal(PKG.name, 'dsh-docknote');
  assert.match(patchSrc, /- id: dsh-docknote/);
  assert.match(patchSrc, /name: 'dsh-docknote'/);
  assert.match(patchSrc, /inject: \['webServer'\]/);
  assert.match(shellSrc, /window\.__ModuleLoader__\.load\(\{\s*id: "dsh-docknote"/);
  assert.match(shellSrc, /const name = "dsh-docknote"/);
  assert.match(shellSrc, /const CELL = "dsh-docknote\/left"/);
  assert.match(hostSrc, /'quicknote\.json'/);
  assert.equal(hostSrc.includes('/dsh-qn'), false);
});

test('shell language follows html lang, then navigator.language, defaulting to Chinese', () => {
  const registrations = [];
  const previous = { window: globalThis.window, document: globalThis.document, navigator: globalThis.navigator };
  try {
    globalThis.window = { __ModuleLoader__: { load: (r) => registrations.push(r) } };
    const react = {
      createElement: (tag, props, ...children) => ({ tag, props, children }),
      Fragment: {}, memo: (f) => f, useState: (v) => [v, () => {}], useReducer: (f, v) => [f(v), () => {}],
      useEffect: () => {}, useRef: (v) => ({ current: v }), useCallback: (f) => f, useMemo: (f) => f(),
    };
    new Function('window', shellSrc)(globalThis.window);
    assert.equal(registrations.length, 1);
    assert.equal(registrations[0].id, 'dsh-docknote');
    const exports = registrations[0].factory((name) => { assert.equal(name, 'react'); return react; });
    assert.equal(exports.name, 'dsh-docknote');
    const T = exports._test;
    const setLang = (htmlLang, navLang) => {
      globalThis.document = { documentElement: { lang: htmlLang } };
      Object.defineProperty(globalThis, 'navigator', { value: { language: navLang }, configurable: true });
    };
    setLang('', '');
    assert.equal(T.currentLanguage(), 'zh');
    setLang('en', 'zh-CN');
    assert.equal(T.currentLanguage(), 'en');
    setLang('en-US', 'zh-CN');
    assert.equal(T.currentLanguage(), 'en');
    setLang('fr', 'en-US');
    assert.equal(T.currentLanguage(), 'zh', 'html lang takes priority over navigator');
    setLang('', 'en-GB');
    assert.equal(T.currentLanguage(), 'en');
    setLang('', 'zh-TW');
    assert.equal(T.currentLanguage(), 'zh');
    setLang('', 'fr-FR');
    assert.equal(T.currentLanguage(), 'zh');
    setLang(undefined, 'EN');
    assert.equal(T.currentLanguage(), 'en');
    setLang('en', 'zh-CN');
    T.bus.cur = null; T.bus.error = '';
    assert.equal(T.Shell({ wide: true }).children[0], T.COPY.en.loading);
    setLang('zh', 'en-US');
    assert.equal(T.Shell({ wide: true }).children[0], T.COPY.zh.loading);
    assert.equal(T.Shell({ wide: false }), null);
    T.bus.error = 'business-missing-body';
    setLang('en-US', 'zh-CN');
    assert.equal(T.Shell({ wide: true }).children[0], T.COPY.en.loadFailed + T.COPY.en.badBody);
    T.bus.error = 'business-not-object';
    assert.equal(T.Shell({ wide: true }).children[0], T.COPY.en.loadFailed + T.COPY.en.badResult);
    setLang('zh-CN', 'en-US');
    T.bus.error = 'load-failed';
    assert.equal(T.Shell({ wide: true }).children[0], T.COPY.zh.loadFailed + T.COPY.zh.unavailable);
    assert.equal(T.compileBus('return { version: "1", Body: function Body() {} }', {}).Body instanceof Function, true);
    assert.throws(() => T.compileBus('return 1', {}), /business-not-object/);
    assert.throws(() => T.compileBus('return {}', {}), /business-missing-body/);
    assert.deepEqual(Object.keys(T.COPY.zh).sort(), Object.keys(T.COPY.en).sort());
    assert.equal(shellSrc.includes('dsh-quicknote'), false);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key]; else Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    }
  }
});

async function createShellHarness(options = {}) {
  const previous = {
    window: Object.getOwnPropertyDescriptor(globalThis, 'window'),
    document: Object.getOwnPropertyDescriptor(globalThis, 'document'),
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    fetch: Object.getOwnPropertyDescriptor(globalThis, 'fetch'),
    setInterval: globalThis.setInterval,
    clearInterval: globalThis.clearInterval,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  };
  const registrations = [];
  globalThis.window = { __ModuleLoader__: { load: (r) => registrations.push(r) } };
  new Function('window', shellSrc)(globalThis.window);
  const react = {
    createElement: (tag, props, ...children) => ({ tag, props, children }),
    Fragment: {}, memo: (f) => f, useState: (v) => [v, () => {}], useReducer: (f, v) => [f(v), () => {}],
    useEffect: () => {}, useRef: (v) => ({ current: v }), useCallback: (f) => f, useMemo: (f) => f(),
  };
  const reactDom = { createPortal: (children, container) => ({ portal: children, container }) };
  const moduleTable = { react, 'react-dom': reactDom, ...(options.modules || {}) };
  const requestedModules = [];
  const requireFn = (name) => {
    requestedModules.push(name);
    if (!Object.prototype.hasOwnProperty.call(moduleTable, name)) throw new Error('module not found: ' + name);
    return moduleTable[name];
  };
  const exports = registrations[0].factory(requireFn);
  const styles = [];
  const listeners = new Map();
  const document = {
    hidden: false,
    documentElement: { lang: 'zh' },
    querySelector(selector) {
      const m = /data-plugin-css="([^"]+)"/.exec(selector);
      return m ? styles.find((tag) => tag.dataset.pluginCss === m[1]) || null : null;
    },
    createElement() {
      const tag = { dataset: {}, textContent: '', remove() { const i = styles.indexOf(tag); if (i >= 0) styles.splice(i, 1); } };
      return tag;
    },
    head: { appendChild(tag) { styles.push(tag); return tag; } },
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(fn); },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (!list) return;
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    },
  };
  globalThis.document = document;
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'zh-CN' }, configurable: true, writable: true });
  let nextId = 1;
  const intervals = new Map();
  const timeouts = new Map();
  globalThis.setInterval = (fn, ms) => { const id = nextId++; intervals.set(id, { fn, ms }); return id; };
  globalThis.clearInterval = (id) => { intervals.delete(id); };
  globalThis.setTimeout = (fn, ms) => {
    const id = nextId++;
    timeouts.set(id, { ms, fn: () => { timeouts.delete(id); fn(); } });
    return id;
  };
  globalThis.clearTimeout = (id) => { timeouts.delete(id); };
  const fetches = [];
  globalThis.fetch = (url, init) => new Promise((resolve, reject) => { fetches.push({ url: String(url), init, resolve, reject }); });
  const slots = options.slots === undefined
    ? { inject: (_name, callback) => { const dispose = callback(); return () => { if (typeof dispose === 'function') dispose(); }; }, register: () => () => {} }
    : options.slots;
  const ctx = {
    compiled: 0,
    torn: 0,
    officialRequire: requireFn,
    get(name) {
      if (name === 'slots') return slots;
      if (name === 'sessions') return null;
      return undefined;
    },
    effect(fn) { cleanupFn = fn(); return cleanupFn; },
    logger: { info() {}, warn() {}, error() {} },
  };
  let cleanupFn = null;
  let cleaned = false;
  exports.apply(ctx);
  const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
  return {
    exports, T: exports._test, ctx, document, listeners, styles, intervals, timeouts, fetches, flush,
    requireFn, requestedModules, react, reactDom,
    cleanup() { if (cleaned) return; cleaned = true; if (cleanupFn) cleanupFn(); },
    restore() {
      for (const [key, value] of Object.entries(previous)) {
        if (key === 'setInterval' || key === 'clearInterval' || key === 'setTimeout' || key === 'clearTimeout') globalThis[key] = value;
        else if (value === undefined) delete globalThis[key];
        else Object.defineProperty(globalThis, key, value);
      }
    },
  };
}

test('shell keeps retrying a failed slot registration until it succeeds', async () => {
  let injectCalls = 0;
  let registerCalls = 0;
  let removed = 0;
  let registered = null;
  const slots = {
    inject(name, callback) {
      injectCalls++;
      if (injectCalls === 1) throw new Error('slot service not ready');
      assert.equal(name, 'sidebar.footer.action');
      const dispose = callback();
      return () => { if (typeof dispose === 'function') dispose(); };
    },
    register(arg, component) {
      registerCalls++;
      registered = { arg, component };
      return () => { removed++; };
    },
  };
  const H = await createShellHarness({ slots });
  try {
    assert.equal(injectCalls, 1);
    assert.equal(registerCalls, 0, 'a thrown inject must not count as registered');
    assert.equal(H.intervals.size, 1);
    const poll = [...H.intervals.values()][0];
    assert.equal(poll.ms, 150);
    poll.fn();
    assert.equal(injectCalls, 2);
    assert.equal(registerCalls, 1);
    assert.equal(H.intervals.size, 0, 'a successful registration stops the retry timer');
    assert.deepEqual(registered.arg, { name: 'sidebar.footer.action', id: 'dsh-docknote/left' });
    assert.equal(typeof registered.component, 'function');
    H.cleanup();
    assert.equal(removed, 1);
    assert.equal(H.intervals.size, 0);
  } finally {
    H.cleanup();
    H.restore();
  }
});

test('shell retries when the slot callback fails after a late declaration', async () => {
  let injectCalls = 0;
  let registerCalls = 0;
  let removed = 0;
  let late = null;
  const slots = {
    inject(name, callback) {
      injectCalls++;
      if (injectCalls === 1) {
        /* Mimic a declaration that arrives later, outside the inject() call. */
        late = callback;
        return () => {};
      }
      return callback();
    },
    register() {
      registerCalls++;
      if (registerCalls === 1) throw new Error('late registration failed');
      return () => { removed++; };
    },
  };
  const H = await createShellHarness({ slots });
  try {
    assert.equal(injectCalls, 1);
    assert.equal(registerCalls, 0);
    assert.equal(H.intervals.size, 0, 'inject succeeded, so its timer was cleared');
    late();
    assert.equal(registerCalls, 1);
    await H.flush();
    assert.equal(H.intervals.size, 1, 'a failed late callback re-arms registration');
    assert.equal(H.intervals.values().next().value.ms, 150);
    [...H.intervals.values()][0].fn();
    assert.equal(injectCalls, 2);
    assert.equal(registerCalls, 2);
    assert.equal(H.intervals.size, 0);
    H.cleanup();
    assert.equal(removed, 1);
  } finally {
    H.cleanup();
    H.restore();
  }
});

test('shell surfaces a failed first pull and loads after retrying', async () => {
  const H = await createShellHarness();
  try {
    assert.equal(H.fetches.length, 1);
    assert.equal(H.fetches[0].url, '/dsh-qn/pull');
    H.fetches[0].resolve({ json: async () => ({ ok: false, error: 'client-code-missing' }) });
    await H.flush();
    assert.equal(H.T.bus.cur, null);
    assert.equal(H.T.bus.error, 'load-failed');
    assert.equal(H.T.Shell({ wide: true }).children[0], H.T.COPY.zh.loadFailed + H.T.COPY.zh.unavailable);
    assert.equal(H.timeouts.size, 1);
    const retry = [...H.timeouts.values()][0];
    assert.equal(retry.ms, 150);
    retry.fn();
    await H.flush();
    assert.equal(H.fetches.length, 2);
    assert.equal(H.fetches[1].url, '/dsh-qn/pull');
    H.fetches[1].resolve({
      json: async () => ({
        ok: true,
        code: 'ENV.ctx.compiled += 1; return { version: "1.2.3", Body: function Body() {}, teardown: function () { ENV.ctx.torn += 1; } }',
        c: 'rev-1',
      }),
    });
    await H.flush();
    assert.equal(H.ctx.compiled, 1);
    assert.equal(typeof H.T.bus.cur.Body, 'function');
    assert.equal(H.T.bus.error, '');
    assert.equal(H.T.Shell({ wide: true }).tag, H.T.bus.cur.Body);
    assert.equal(H.T.Shell({ wide: true }).props.key, H.T.bus.gen);
    assert.equal(H.fetches.some((f) => f.url === '/dsh-qn/ping-client?v=1.2.3'), true);
    assert.equal(H.timeouts.size, 1);
    assert.equal([...H.timeouts.values()][0].ms, 2000);
  } finally {
    H.cleanup();
    H.restore();
  }
});

test('shell hands the factory require and react-dom to the business module', async () => {
  const H = await createShellHarness();
  try {
    H.fetches[0].resolve({
      json: async () => ({
        ok: true,
        code: [
          'var rd = ENV.require("react-dom");',
          'var reactAgain = ENV.require("react");',
          'ENV.ctx.got = {',
          '  sameRequire: ENV.require === ENV.ctx.officialRequire,',
          '  sameReact: reactAgain === ENV.react,',
          '  portal: typeof rd.createPortal,',
          '};',
          'return { version: "1.3.0", Body: function Body() {} };',
        ].join('\n'),
        c: 'rev-1',
      }),
    });
    await H.flush();
    assert.equal(typeof H.T.bus.cur.Body, 'function');
    assert.equal(H.ctx.got.sameRequire, true, 'ENV.require is the require passed to the factory');
    assert.equal(H.ctx.got.sameReact, true);
    assert.equal(H.ctx.got.portal, 'function');
    assert.equal(H.requestedModules.includes('react-dom'), true);
    assert.equal(H.requestedModules.includes('react'), true);
    assert.equal(H.requestedModules.every((name) => typeof name === 'string'), true);
  } finally {
    H.cleanup();
    H.restore();
  }
});

test('shell ignores a first pull that settles after unmount', async () => {
  const H = await createShellHarness();
  try {
    assert.equal(H.fetches.length, 1);
    H.cleanup();
    const before = H.T.bus.gen;
    H.fetches[0].resolve({
      json: async () => ({
        ok: true,
        code: 'ENV.ctx.compiled += 1; return { version: "9.9.9", Body: function Body() {}, teardown: function () { ENV.ctx.torn += 1; } }',
        c: 'late',
      }),
    });
    await H.flush();
    assert.equal(H.ctx.compiled, 0, 'a late pull must not compile business code');
    assert.equal(H.ctx.torn, 0);
    assert.equal(H.T.bus.cur, null);
    assert.equal(H.T.bus.error, '');
    assert.equal(H.T.bus.gen, before);
    assert.equal(H.styles.length, 0);
    assert.equal(H.timeouts.size, 0);
    assert.equal(H.intervals.size, 0);
    assert.equal(H.fetches.length, 1, 'no ping or further poll after unmount');
  } finally {
    H.cleanup();
    H.restore();
  }
});

test('shell ignores a revision check that settles after unmount', async () => {
  const H = await createShellHarness();
  try {
    H.fetches[0].resolve({ json: async () => ({ ok: true, code: 'ENV.ctx.compiled += 1; return { version: "1.0.0", Body: function Body() {}, teardown: function () { ENV.ctx.torn += 1; } }', c: 'rev-1' }) });
    await H.flush();
    assert.equal(H.ctx.compiled, 1);
    const timer = [...H.timeouts.values()][0];
    timer.fn();
    await H.flush();
    assert.equal(H.fetches.length, 3);
    assert.equal(H.fetches[2].url, '/dsh-qn/rev');
    H.cleanup();
    H.fetches[2].resolve({ json: async () => ({ ok: true, c: 'rev-2' }) });
    await H.flush();
    assert.equal(H.fetches.length, 3, 'a late revision result must not request the new code');
    assert.equal(H.ctx.compiled, 1);
    assert.equal(H.ctx.torn, 1);
    assert.equal(H.T.bus.cur, null);
    assert.equal(H.T.bus.error, '');
    assert.equal(H.styles.length, 0);
    assert.equal(H.timeouts.size, 0);
  } finally {
    H.cleanup();
    H.restore();
  }
});

test('shell ignores a hot reload pull that settles after unmount', async () => {
  const H = await createShellHarness();
  try {
    H.fetches[0].resolve({ json: async () => ({ ok: true, code: 'ENV.ctx.compiled += 1; return { version: "1.0.0", Body: function Body() {}, teardown: function () { ENV.ctx.torn += 1; } }', c: 'rev-1' }) });
    await H.flush();
    assert.equal(H.ctx.compiled, 1);
    [...H.timeouts.values()][0].fn();
    await H.flush();
    H.fetches[2].resolve({ json: async () => ({ ok: true, c: 'rev-2' }) });
    await H.flush();
    assert.equal(H.fetches.length, 4);
    assert.equal(H.fetches[3].url, '/dsh-qn/pull');
    const styleBefore = H.styles[0];
    const genBefore = H.T.bus.gen;
    H.cleanup();
    H.fetches[3].resolve({
      json: async () => ({
        ok: true,
        code: 'ENV.ctx.compiled += 100; return { version: "2.0.0", Body: function Body() {}, teardown: function () { ENV.ctx.torn += 100; } }',
        c: 'rev-2',
      }),
    });
    await H.flush();
    assert.equal(H.ctx.compiled, 1, 'a late hot pull must not compile business code');
    assert.equal(H.ctx.torn, 1, 'a late hot pull must not replace or tear down the old version');
    assert.equal(H.T.bus.cur, null);
    assert.equal(H.T.bus.gen, genBefore);
    assert.equal(H.T.bus.error, '');
    assert.equal(H.styles.length, 0);
    assert.equal(H.styles.includes(styleBefore), false);
    assert.equal(H.fetches.length, 4, 'no ping after unmount');
    assert.equal(H.timeouts.size, 0);
  } finally {
    H.cleanup();
    H.restore();
  }
});

test('loader retries a failed host load and keeps the previous version after a failed reload', async () => {
  const mod = await import(new URL('../lib/index.js', import.meta.url).href);
  let route = null;
  let cleanup = null;
  const logs = [];
  const ctx = {
    logger: {
      info: (...a) => logs.push(['info', ...a]),
      warn: (...a) => logs.push(['warn', ...a]),
      error: (...a) => logs.push(['error', ...a]),
    },
    webServer: { register: (r) => { route = r; return () => { route = null; }; } },
    effect: (fn) => { cleanup = fn(); return () => cleanup(); },
  };
  const realSetInterval = globalThis.setInterval;
  const realClearInterval = globalThis.clearInterval;
  let pollFn = null;
  globalThis.setInterval = (fn) => { pollFn = fn; return { fn }; };
  globalThis.clearInterval = () => {};
  const savedHost = fsReal.readFileSync;
  let hostText = 'throw Object.assign(new Error("broken at F:\\\\private"), { code: "BROKEN" })';
  fsReal.readFileSync = (file, enc) => {
    if (String(file).endsWith('hot-host.cjs')) return hostText;
    if (String(file).endsWith('hot-client.cjs')) return 'client-code';
    return savedHost(file, enc);
  };
  const getJson = async (url) => {
    let payload;
    let status = 200;
    const req = { method: 'GET', url, headers: { host: 'same-origin.example' }, on() {}, destroy() {} };
    const res = { writeHead(s) { status = s; }, end(c) { payload = c; } };
    await route.handler(req, res);
    return { status, json: () => JSON.parse(String(payload)) };
  };
  const warnCount = () => logs.filter(([level]) => level === 'warn').length;
  try {
    mod.apply(ctx);
    assert.equal(typeof pollFn, 'function');
    assert.equal((await getJson('/dsh-qn/health')).json().hostV, null);
    assert.equal(warnCount(), 1);
    assert.equal(JSON.stringify(logs).includes('private'), false, 'loader logs only short error codes');
    pollFn();
    assert.equal(warnCount(), 1, 'the same failing hash is logged once while polling retries');
    hostText = 'return { version: "2.0.0", handlers: { ping: () => ({ body: { ok: true } }) }, teardown: function () { this.torn = (this.torn || 0) + 1; } }';
    pollFn();
    assert.equal((await getJson('/dsh-qn/health')).json().hostV, '2.0.0');
    assert.equal((await getJson('/dsh-qn/ping')).json().ok, true);
    hostText = 'throw Object.assign(new Error("broken again at F:\\\\private"), { code: "BROKEN2" })';
    pollFn();
    assert.equal((await getJson('/dsh-qn/health')).json().hostV, '2.0.0', 'a failed reload keeps the previous host');
    assert.equal(warnCount(), 2);
    pollFn();
    assert.equal(warnCount(), 2);
    hostText = 'return { version: "2.1.0", handlers: { ping: () => ({ body: { ok: true, v: "2.1.0" } }) }, teardown: function () { this.torn = (this.torn || 0) + 1; } }';
    pollFn();
    assert.equal((await getJson('/dsh-qn/health')).json().hostV, '2.1.0');
    assert.equal((await getJson('/dsh-qn/ping')).json().v, '2.1.0');
  } finally {
    fsReal.readFileSync = savedHost;
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
    if (cleanup) cleanup();
  }
});

const PROBE_HOST = [
  'return {',
  '  version: "probe",',
  '  handlers: {',
  '    slow: () => { globalThis.__loaderProbe.calls += 1; return globalThis.__loaderProbe.gate; },',
  '    echo: () => { globalThis.__loaderProbe.calls += 1; return { body: { ok: true } }; },',
  '  },',
  '  teardown: function () { globalThis.__loaderProbe.torn += 1; },',
  '}',
].join('\n');

async function withLoader(run) {
  const mod = await import(new URL('../lib/index.js', import.meta.url).href);
  let route = null;
  let cleanup = null;
  let stopped = false;
  const ctx = {
    logger: { info() {}, warn() {}, error() {} },
    webServer: { register: (r) => { route = r; return () => { route = null; }; } },
    effect: (fn) => { cleanup = fn(); return () => cleanup(); },
  };
  const realSetInterval = globalThis.setInterval;
  const realClearInterval = globalThis.clearInterval;
  const savedRead = fsReal.readFileSync;
  globalThis.setInterval = (fn) => ({ fn });
  globalThis.clearInterval = () => {};
  fsReal.readFileSync = (file, enc) => {
    if (String(file).endsWith('hot-host.cjs')) return PROBE_HOST;
    if (String(file).endsWith('hot-client.cjs')) return 'client-code';
    return savedRead(file, enc);
  };
  const stop = () => {
    if (stopped || !cleanup) return;
    stopped = true;
    cleanup();
  };
  try {
    mod.apply(ctx);
    assert.equal(typeof route.handler, 'function');
    await run({ handler: route.handler, stop });
  } finally {
    fsReal.readFileSync = savedRead;
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
    stop();
  }
}

function makeLoaderRequest(handler, method, url, withBody = false) {
  const listeners = {};
  const req = {
    method, url,
    headers: { host: 'same-origin.example', ...(withBody ? { 'content-type': 'application/json' } : {}) },
    on(ev, cb) { (listeners[ev] = listeners[ev] || []).push(cb); },
    destroy() {},
  };
  let status = null;
  let payload;
  let ended = false;
  const headers = {};
  const res = {
    writeHead(s, h) { status = s; Object.assign(headers, h || {}); },
    end(c) { payload = c; ended = true; },
  };
  const pending = handler(req, res);
  return {
    pending,
    emit(ev, chunk) { for (const fn of listeners[ev] || []) fn(chunk); },
    result() {
      return { status, ended, headers, payload, json: () => JSON.parse(String(payload)) };
    },
  };
}

test('loader lets an already running business handler finish its response after unmount', async () => {
  const probe = { calls: 0, torn: 0, gate: null, release: null };
  probe.gate = new Promise((resolve) => { probe.release = resolve; });
  globalThis.__loaderProbe = probe;
  try {
    await withLoader(async ({ handler, stop }) => {
      const call = makeLoaderRequest(handler, 'GET', '/dsh-qn/slow');
      assert.equal(probe.calls, 1, 'the handler started before unmount');
      stop();
      assert.equal(probe.torn, 1, 'unmount tears down the loaded host');
      assert.equal(call.result().ended, false, 'the handler is still running');
      probe.release({ body: { ok: true, finished: true } });
      await call.pending;
      const out = call.result();
      assert.equal(out.ended, true, 'an in-flight handler must always end its response');
      assert.equal(out.status, 200);
      assert.deepEqual(out.json(), { ok: true, finished: true });
    });
  } finally {
    delete globalThis.__loaderProbe;
  }
});

test('loader answers 503 and skips the handler when unmount happens before the body ends', async () => {
  const probe = { calls: 0, torn: 0, gate: null, release: null };
  globalThis.__loaderProbe = probe;
  try {
    await withLoader(async ({ handler, stop }) => {
      const call = makeLoaderRequest(handler, 'POST', '/dsh-qn/echo', true);
      stop();
      call.emit('data', '{"x":1}');
      call.emit('end');
      await call.pending;
      const out = call.result();
      assert.equal(out.ended, true);
      assert.equal(out.status, 503);
      assert.deepEqual(out.json(), { ok: false, error: 'host-business-not-loaded' });
      assert.equal(probe.calls, 0, 'a stopped loader must not call the business handler');
    });
  } finally {
    delete globalThis.__loaderProbe;
  }
});

test('loader answers 503 and skips the handler when unmount happens right after the body is read', async () => {
  const probe = { calls: 0, torn: 0, gate: null, release: null };
  globalThis.__loaderProbe = probe;
  try {
    await withLoader(async ({ handler, stop }) => {
      const call = makeLoaderRequest(handler, 'POST', '/dsh-qn/echo', true);
      call.emit('data', '{"x":1}');
      call.emit('end');
      stop();
      await call.pending;
      const out = call.result();
      assert.equal(out.ended, true);
      assert.equal(out.status, 503);
      assert.deepEqual(out.json(), { ok: false, error: 'host-business-not-loaded' });
      assert.equal(probe.calls, 0, 'the handler must not run after the loader stopped');
    });
  } finally {
    delete globalThis.__loaderProbe;
  }
});

test('loader answers 503 at entry once it has stopped', async () => {
  const probe = { calls: 0, torn: 0, gate: null, release: null };
  globalThis.__loaderProbe = probe;
  try {
    await withLoader(async ({ handler, stop }) => {
      stop();
      for (const [method, url] of [['GET', '/dsh-qn/echo'], ['GET', '/dsh-qn/health']]) {
        const call = makeLoaderRequest(handler, method, url);
        await call.pending;
        const out = call.result();
        assert.equal(out.ended, true);
        assert.equal(out.status, 503);
        assert.deepEqual(out.json(), { ok: false, error: 'host-business-not-loaded' });
      }
      assert.equal(probe.calls, 0);
    });
  } finally {
    delete globalThis.__loaderProbe;
  }
});
