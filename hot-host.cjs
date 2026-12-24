'use strict';
/**
 * dsh-docknote — host-side business fragment.
 *
 * The fragment handles file operations only: notes, images, listings,
 * deletion, configuration and diagnostics. The page addresses a note by its
 * scope (daily or session) and a relative path; this file resolves the
 * absolute path and verifies that every target stays inside its root.
 *
 * lib/index.js evaluates this file with new Function and must receive
 * { version, handlers, teardown }. Optional host context supplies the live
 * workspace registry so configured note folders work independently of cwd.
 */
const VERSION = '0.2.6';
let HOST_CONTEXT = null;

const MAX_TEXT_BYTES = 16 * 1024 * 1024;
const MAX_IMAGE_BYTES = 24 * 1024 * 1024;
const CONFIG_FILE = path.join(DSH_HOME, 'quicknote.json');
const IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif']);
const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', avif: 'image/avif',
};

function readConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? v : {};
  } catch (err) {
    return {};
  }
}

/** Workspace root: the nearest ancestor of cwd containing .dsh-sync or plugins. */
function guessWorkspaceRoot() {
  let d = process.cwd();
  for (let i = 0; i < 6; i++) {
    try {
      if (fs.existsSync(path.join(d, '.dsh-sync')) || fs.existsSync(path.join(d, 'plugins'))) return d;
    } catch (err) { }
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  return '';
}

function str(v) {
  return typeof v === 'string' && v.trim() ? v.trim() : '';
}

/** Paths and deletion mode: explicit configuration wins over workspace defaults. */
function resolvePaths() {
  const cfg = readConfig();
  const ws = guessWorkspaceRoot();
  const base = ws ? path.join(ws, 'notes') : path.join(DSH_HOME, 'quicknote');
  const day = str(cfg.dayRoot) || str(cfg.root) || base;
  return {
    day: path.resolve(day),
    session: path.resolve(str(cfg.sessionRoot) || path.join(day, 'sessions')),
    trash: path.resolve(str(cfg.trashRoot) || path.join(day, '.trash')),
    deleteMode: cfg.deleteMode === 'purge' ? 'purge' : 'trash',
    fontSize: Number.isFinite(Number(cfg.fontSize)) ? Math.min(32, Math.max(10, Math.round(Number(cfg.fontSize)))) : 14,
    shortcutTodo: str(cfg.shortcutTodo) || 'Alt+T',
  };
}

function rootOf(paths, scope) {
  return scope === 'session' ? paths.session : paths.day;
}

function normAbs(raw) {
  const p = typeof raw === 'string' ? raw.trim() : '';
  if (!p) return { ok: false, error: 'empty-path' };
  if (p.includes('\0')) return { ok: false, error: 'bad-path' };
  if (!path.isAbsolute(p)) return { ok: false, error: 'not-absolute' };
  return { ok: true, abs: path.resolve(p) };
}

/** Expose only a short error code; raw exception text can contain absolute paths. */
function safeErrCode(err, fallback) {
  const code = err && typeof err.code === 'string' ? err.code : '';
  return /^[A-Za-z0-9_-]{1,40}$/.test(code) ? code : (fallback || 'unknown');
}

/**
 * Resolve a path to its real location while allowing the leaf to be absent.
 * Existing symbolic links are followed; dangling or unresolvable links are
 * rejected so that reads and writes cannot escape the configured root.
 */
function canonicalPath(abs) {
  let cur = path.resolve(abs);
  const tail = [];
  for (let depth = 0; depth < 64; depth++) {
    try {
      fs.lstatSync(cur);
    } catch (err) {
      if (String((err && err.code) || '') === 'ENOENT') {
        const parent = path.dirname(cur);
        if (parent === cur) return { ok: false, error: 'bad-path' };
        tail.unshift(path.basename(cur));
        cur = parent;
        continue;
      }
      return { ok: false, error: 'stat-failed' };
    }
    let real = '';
    try {
      real = fs.realpathSync(cur);
    } catch (err) {
      return { ok: false, error: 'out-of-root' };
    }
    const full = tail.length ? path.join(real, ...tail) : real;
    return { ok: true, path: path.resolve(full) };
  }
  return { ok: false, error: 'bad-path' };
}

/** Whether a resolved target is inside root (root itself included). */
function guardInRoot(abs, root) {
  const a = path.resolve(abs);
  const r = path.resolve(root);
  if (a === r) return true;
  const rel = path.relative(r, a);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

/**
 * The three roots may live only inside the workspace or DSH_HOME.
 * Any other location is rejected so deletion cannot reach unrelated files.
 */
function allowedRootScopes() {
  const list = [];
  const ws = guessWorkspaceRoot();
  if (ws) list.push(path.resolve(ws));
  if (str(DSH_HOME)) list.push(path.resolve(DSH_HOME));
  // Each entry and registry lookup is isolated: one malformed workspace or
  // throwing accessor must not drop the roots registered by the others.
  const addScope = (value) => {
    if (typeof value === 'string' && path.isAbsolute(value)) list.push(path.resolve(value));
  };
  try {
    const registry = HOST_CONTEXT && typeof HOST_CONTEXT.get === 'function'
      ? HOST_CONTEXT.get('workspaceRegistry') : null;
    const workspaces = registry && typeof registry.list === 'function' ? registry.list() : [];
    if (Array.isArray(workspaces)) {
      for (let i = 0; i < workspaces.length; i++) {
        try {
          const workspace = workspaces[i];
          if (!workspace) continue;
          // Legacy workspaces carry their directory as a plain path string.
          let legacy = '';
          try { legacy = workspace.path; } catch (err) { legacy = ''; }
          addScope(legacy);
          // Current workspaces store an environment id and resolve it through
          // the live registry; the mapping may be missing or throw.
          let envId = '';
          try { envId = workspace.defaultEnvironmentId; } catch (err) { envId = ''; }
          if (typeof envId !== 'string' || !envId.trim()) continue;
          let environments = null;
          try { environments = registry.environments; } catch (err) { environments = null; }
          let mainDirectory = null;
          try { mainDirectory = environments && environments.mainDirectory; } catch (err) { mainDirectory = null; }
          if (typeof mainDirectory !== 'function') continue;
          let dir = null;
          try { dir = mainDirectory.call(environments, envId); } catch (err) { dir = null; }
          addScope(dir);
        } catch (err) { }
      }
    }
  } catch (err) { }
  return list;
}

/** Whether an absolute path resolves inside the workspace or DSH_HOME. */
function inAllowedScope(abs) {
  const target = canonicalPath(abs);
  if (!target.ok) return false;
  const scopes = allowedRootScopes();
  for (let i = 0; i < scopes.length; i++) {
    const scope = canonicalPath(scopes[i]);
    if (scope.ok && guardInRoot(target.path, scope.path)) return true;
  }
  return false;
}

function getterOf(params) {
  if (params && typeof params.get === 'function') return (n) => params.get(n);
  const o = params && typeof params === 'object' ? params : {};
  return (n) => (typeof o[n] === 'string' ? o[n] : null);
}

/**
 * Resolve the target described by scope plus rel (or an absolute path).
 * @param get - (name) => string | null
 */
function targetFrom(get) {
  const paths = resolvePaths();
  const scope = get('scope') === 'session' ? 'session' : 'day';
  const root = rootOf(paths, scope);
  const rootCanon = canonicalPath(root);
  if (!rootCanon.ok) return { ok: false, error: rootCanon.error === 'bad-path' ? 'out-of-root' : rootCanon.error };
  // The configuration can be edited by hand, so recheck the root on every access.
  if (!inAllowedScope(root)) return { ok: false, error: 'out-of-root' };
  let abs = '';
  let rel = '';
  const relRaw = get('rel');
  if (typeof relRaw === 'string' && relRaw.trim()) {
    const relPath = relRaw.trim().replace(/\\/g, '/');
    if (relPath.includes('\0') || relPath.startsWith('/') || relPath.split('/').indexOf('..') !== -1) {
      return { ok: false, error: 'bad-rel' };
    }
    abs = path.join(root, relPath);
    if (!guardInRoot(abs, root)) return { ok: false, error: 'out-of-root' };
    rel = relPath;
  } else {
    const t = normAbs(get('abs'));
    if (!t.ok) return { ok: false, error: t.error };
    if (!guardInRoot(t.abs, root)) return { ok: false, error: 'out-of-root' };
    abs = t.abs;
    rel = path.relative(root, abs).replace(/\\/g, '/');
  }
  const canon = canonicalPath(abs);
  if (!canon.ok) return { ok: false, error: canon.error === 'bad-path' ? 'out-of-root' : canon.error };
  if (!guardInRoot(canon.path, rootCanon.path)) return { ok: false, error: 'out-of-root' };
  return { ok: true, abs, real: canon.path, root, realRoot: rootCanon.path, rel, scope, paths };
}

/** Note endpoints accept only top-level Markdown files; images live under images/. */
function noteTargetFrom(get, opts) {
  const t = targetFrom(get);
  if (!t.ok) return t;
  const relNorm = String(t.rel || '').replace(/\\/g, '/');
  const baseName = path.basename(relNorm);
  if (path.extname(baseName).toLowerCase() !== '.md' || baseName.length <= 3) {
    return { ok: false, error: 'not-a-note', reason: 'note-only' };
  }
  if (opts && opts.forDelete) {
    const trash = canonicalPath(t.paths.trash);
    if (trash.ok && trash.path !== t.realRoot && guardInRoot(t.real, trash.path)) {
      return { ok: false, error: 'not-a-note', reason: 'trash-note' };
    }
  }
  if (!relNorm || relNorm.indexOf('/') !== -1) {
    return { ok: false, error: 'not-a-note', reason: 'note-only' };
  }
  // A symlink inside the root must not alias a note endpoint onto another
  // file (for example images/x.png or a sibling note).
  const relReal = path.relative(t.realRoot, t.real).replace(/\\/g, '/');
  const sameTarget = process.platform === 'win32'
    ? relReal.toLowerCase() === relNorm.toLowerCase()
    : relReal === relNorm;
  if (!sameTarget) return { ok: false, error: 'not-a-note', reason: 'note-only' };
  return t;
}

function statFile(abs) {
  try {
    const st = fs.statSync(abs);
    if (!st.isFile()) return { ok: false, error: 'not-a-file' };
    return { ok: true, mtimeMs: st.mtimeMs, bytes: st.size };
  } catch (err) {
    return { ok: false, error: safeErrCode(err) === 'ENOENT' ? 'not-found' : 'stat-failed' };
  }
}

function stamp(d) {
  const t = d || new Date();
  const p = (n) => String(n).padStart(2, '0');
  return String(t.getFullYear()) + p(t.getMonth() + 1) + p(t.getDate())
    + '-' + p(t.getHours()) + p(t.getMinutes()) + p(t.getSeconds());
}

/** GET /read — missing notes are not errors; return exists:false. */
function readNote(params) {
  const t = noteTargetFrom(getterOf(params));
  if (!t.ok) return { body: { ok: false, error: t.error, ...(t.reason ? { reason: t.reason } : {}) } };
  const st = statFile(t.real);
  if (!st.ok) {
    if (st.error === 'not-found') return { body: { ok: true, exists: false, text: '', mtimeMs: 0 } };
    return { body: { ok: false, error: st.error } };
  }
  if (st.bytes > MAX_TEXT_BYTES) return { body: { ok: false, error: 'too-large' } };
  try {
    return { body: { ok: true, exists: true, text: fs.readFileSync(t.real, 'utf8'), mtimeMs: st.mtimeMs, bytes: st.bytes } };
  } catch (err) {
    return { body: { ok: false, error: 'read-failed' } };
  }
}

/** POST /save — write a temporary file, flush it, then rename over the note. */
function saveNote(body) {
  const b = body && typeof body === 'object' ? body : {};
  const t = noteTargetFrom(getterOf(b));
  if (!t.ok) return { body: { ok: false, error: t.error, ...(t.reason ? { reason: t.reason } : {}) } };
  const text = typeof b.text === 'string' ? b.text : null;
  if (text === null) return { body: { ok: false, error: 'text-must-be-string' } };
  const buf = Buffer.from(text, 'utf8');
  if (buf.length > MAX_TEXT_BYTES) return { body: { ok: false, error: 'too-large' } };

  // Only an explicit force skips the external-change check. A file created
  // elsewhere while the page expected none, and a file removed while the
  // page expected it to exist, both return changed for conflict handling.
  const cur = statFile(t.real);
  const ifM = Number(b.ifMtimeMs);
  if (!cur.ok && cur.error !== 'not-found') return { body: { ok: false, error: cur.error } };
  const knownMtime = Number.isFinite(ifM) && ifM > 0;
  const conflict = cur.ok
    ? (!knownMtime || Math.abs(cur.mtimeMs - ifM) > 0.5)
    : (knownMtime && cur.error === 'not-found');
  if (conflict && b.force !== true) {
    // Report the current disk size and the proposed size for conflict copy.
    return {
      body: {
        ok: false, error: 'changed',
        mtimeMs: cur.ok ? cur.mtimeMs : 0,
        bytes: cur.ok ? cur.bytes : 0,
        writeBytes: buf.length,
      },
    };
  }

  const tmp = path.join(path.dirname(t.real), '.qn-' + process.pid + '-' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '.tmp');
  let created = false;
  try {
    fs.mkdirSync(path.dirname(t.real), { recursive: true });
    const fd = fs.openSync(tmp, 'wx'); // Exclusive creation: never overwrite a temporary file.
    created = true;
    try {
      fs.writeFileSync(fd, buf);
      // Flush data before rename; otherwise power loss can leave an empty file.
      fs.fsyncSync(fd);
    } finally {
      try { fs.closeSync(fd) } catch (e) { }
    }
    fs.renameSync(tmp, t.real);
  } catch (err) {
    // Remove only the temporary file created by this attempt.
    if (created) { try { fs.unlinkSync(tmp) } catch (e) { } }
    return { body: { ok: false, error: 'write-failed:' + safeErrCode(err) } };
  }
  const after = statFile(t.real);
  return { body: { ok: true, mtimeMs: after.ok ? after.mtimeMs : 0, bytes: buf.length } };
}

/** GET /exists */
function existsNote(params) {
  const t = noteTargetFrom(getterOf(params));
  if (!t.ok) return { body: { ok: false, error: t.error, ...(t.reason ? { reason: t.reason } : {}) } };
  const st = statFile(t.real);
  if (!st.ok && st.error !== 'not-found') return { body: { ok: false, error: st.error } };
  return { body: { ok: true, exists: st.ok, mtimeMs: st.ok ? st.mtimeMs : 0, bytes: st.ok ? st.bytes : 0 } };
}

/** GET /list — list one directory level. */
function listDir(params) {
  const g = getterOf(params);
  const t = typeof g('rel') === 'string' && String(g('rel')).trim()
    ? targetFrom(g)
    : (function () {
      const paths = resolvePaths();
      const root = rootOf(paths, g('scope') === 'session' ? 'session' : 'day');
      return targetFrom((n) => n === 'abs' ? root : (n === 'scope' ? g('scope') : null));
    })();
  if (!t.ok) return { body: { ok: false, error: t.error } };
  try {
    if (!fs.statSync(t.real).isDirectory()) return { body: { ok: false, error: 'not-a-dir' } };
    const entries = fs.readdirSync(t.real, { withFileTypes: true }).map((e) => {
      let mtimeMs = 0, bytes = 0;
      try { const st = fs.lstatSync(path.join(t.real, e.name)); mtimeMs = st.mtimeMs; bytes = st.size } catch (err) { }
      return { name: e.name, dir: e.isDirectory() && !e.isSymbolicLink(), mtimeMs, bytes };
    });
    return { body: { ok: true, dir: t.abs, entries } };
  } catch (err) {
    if (safeErrCode(err) === 'ENOENT') return { body: { ok: true, dir: t.abs, entries: [] } };
    return { body: { ok: false, error: 'list-failed' } };
  }
}

/** POST /putImage — store a pasted image under the scope root's images/ directory. */
function putImage(body) {
  const b = body && typeof body === 'object' ? body : {};
  const paths = resolvePaths();
  const scope = b.scope === 'session' ? 'session' : 'day';
  const root = rootOf(paths, scope);
  const rootCanon = canonicalPath(root);
  if (!rootCanon.ok || !inAllowedScope(root)) return { body: { ok: false, error: 'out-of-root' } };
  const dataUrl = typeof b.dataUrl === 'string' ? b.dataUrl : '';
  const m = /^data:image\/([a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(dataUrl);
  if (!m) return { body: { ok: false, error: 'bad-data-url' } };
  let ext = String(m[1]).toLowerCase();
  if (ext === 'jpeg') ext = 'jpg';
  if (ext === 'svg+xml') ext = 'svg';
  if (!IMAGE_EXT.has(ext)) return { body: { ok: false, error: 'unsupported-image-type' } };
  let buf;
  try { buf = Buffer.from(m[2], 'base64') } catch (err) { return { body: { ok: false, error: 'bad-base64' } } }
  if (!buf || buf.length === 0) return { body: { ok: false, error: 'empty-image' } };
  if (buf.length > MAX_IMAGE_BYTES) return { body: { ok: false, error: 'image-too-large' } };

  const dir = path.join(root, 'images');
  const name = stamp() + '-' + crypto.randomBytes(3).toString('hex') + '.' + ext;
  const dirCanon = canonicalPath(dir);
  if (!dirCanon.ok) return { body: { ok: false, error: 'out-of-root' } };
  if (!guardInRoot(dirCanon.path, rootCanon.path)) return { body: { ok: false, error: 'out-of-root' } };
  const fileCanon = canonicalPath(path.join(dirCanon.path, name));
  if (!fileCanon.ok || !guardInRoot(fileCanon.path, rootCanon.path)) return { body: { ok: false, error: 'out-of-root' } };
  try {
    fs.mkdirSync(dirCanon.path, { recursive: true });
    fs.writeFileSync(fileCanon.path, buf, { flag: 'wx' });
  } catch (err) {
    return { body: { ok: false, error: 'write-failed:' + safeErrCode(err) } };
  }
  return { body: { ok: true, rel: 'images/' + name, bytes: buf.length } };
}

/**
 * Confirm a directory is writable by creating it if absent and writing a
 * small probe file. A read-only disk, a full disk or missing permissions
 * surface only on a real write. The probe is created and removed here.
 */
function ensureDirWritable(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch (err) {
    return { ok: false, reason: 'mkdir:' + safeErrCode(err) };
  }
  const probe = path.join(dir, '.qn-write-probe-' + process.pid + '-' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '.tmp');
  let created = false;
  let fd = null;
  try {
    fd = fs.openSync(probe, 'wx'); // Exclusive creation: never overwrite an existing file.
    created = true;
    fs.writeSync(fd, 'ok');
  } catch (err) {
    return { ok: false, reason: 'probe:' + safeErrCode(err) };
  } finally {
    if (fd !== null) { try { fs.closeSync(fd) } catch (e) { } }
    if (created) { try { fs.unlinkSync(probe) } catch (e) { } }
  }
  return { ok: true };
}

/**
 * Convert a directory path into a file URL safe for Explorer.
 *
 * Explorer splits command-line fields at commas and equals signs, so a raw
 * path containing them opens the wrong folder silently. Encode the path as
 * file:///, escape comma and equals, then decode percent-encoded non-ASCII
 * bytes back to literal characters because Explorer does not accept those
 * escapes and falls back to the Documents folder.
 */
function explorerTarget(abs, toFileURL) {
  const href = toFileURL(String(abs), { windows: true }).href;
  return href
    .replace(/(?:%[89A-F][0-9A-F])+/gi, (escaped) => decodeURIComponent(escaped))
    .replaceAll(',', '%2C')
    .replaceAll('=', '%3D');
}

/**
 * Prefer the absolute executable under the system directory. Resolving
 * through PATH could start a same-named binary planted in a writable PATH
 * directory. Fall back to the bare name only when no system directory exists.
 */
function explorerCandidates(internals) {
  const override = internals.explorerPath;
  if (typeof override === 'string' && override) return [override];
  const env = internals.env || process.env;
  const root = env.SystemRoot || env.windir;
  if (!root) return ['explorer.exe'];
  const exe = path.join(root, 'explorer.exe');
  return [exe, 'explorer.exe'];
}

/** PowerShell also prefers the absolute system path and falls back to its bare name. */
function powershellCandidates(internals) {
  const override = internals.powershellPath;
  if (typeof override === 'string' && override) return [override];
  const env = internals.env || process.env;
  const root = env.SystemRoot || env.windir;
  if (!root) return ['powershell.exe'];
  return [path.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), 'powershell.exe'];
}

/**
 * Start a child process detached from the host: do not await it and do not
 * kill it on cleanup. Success means only that the spawn event fired, not a
 * zero exit code, because Explorer hands off to an existing window and exits
 * immediately. Retry the next candidate only after ENOENT.
 */
function spawnDetached(spawnFn, candidates, args, opts) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (v) => { if (!settled) { settled = true; resolve(v) } };
    const attempt = (i) => {
      let child = null;
      try {
        child = spawnFn(candidates[i], args, opts);
      } catch (err) {
        finish({ ok: false, error: 'open-failed', reason: safeErrCode(err, 'spawn-failed') });
        return;
      }
      if (!child || typeof child.on !== 'function') {
        finish({ ok: false, error: 'open-failed', reason: 'bad-child' });
        return;
      }
      // Detach before attaching listeners in case an event fires synchronously.
      try { if (typeof child.unref === 'function') child.unref() } catch (err) { }
      child.on('error', (err) => {
        if (err && err.code === 'ENOENT' && i + 1 < candidates.length) { attempt(i + 1); return }
        finish({ ok: false, error: 'open-failed', reason: safeErrCode(err, 'spawn-failed') });
      });
      child.on('spawn', () => finish({ ok: true }));
    };
    attempt(0);
  });
}

/**
 * Build the PowerShell script that brings a folder window to the front.
 *
 * Windows foreground-window locking lets a background host only flash its
 * Explorer window in the taskbar. SetForegroundWindow alone is insufficient.
 * AttachThreadInput temporarily borrows the foreground thread's input queue,
 * then the script restores the window, raises it and detaches the queue.
 *
 * 'AUTO' tries A, B and C in order; A/B/C/D run a single strategy for
 * diagnostics.
 */
function activateWindowScript(targetUri, mode) {
  const m = typeof mode === 'string' && mode ? mode : 'AUTO';
  // Embed the target in a PowerShell single-quoted literal by doubling quotes.
  const lit = "'" + String(targetUri).replace(/'/g, "''") + "'";
  const L = [];
  L.push('$ErrorActionPreference = \'SilentlyContinue\'');
  L.push('$target = ' + lit);
  L.push("Add-Type -TypeDefinition @'");
  L.push('using System;');
  L.push('using System.Runtime.InteropServices;');
  L.push('public class QnFg {');
  L.push('  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();');
  L.push('  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);');
  L.push('  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);');
  L.push('  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);');
  L.push('  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);');
  L.push('  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);');
  L.push('  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);');
  L.push('  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);');
  L.push('  [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int dwProcessId);');
  L.push('  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);');
  L.push('  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();');
  L.push('}');
  L.push("'@");
  // Find the folder window by LocationURL through Shell.Application. The
  // window can appear after the script starts, so poll for at most 3 seconds.
  // Decode both URLs because non-ASCII directories may use either form.
  L.push('$shell = New-Object -ComObject Shell.Application');
  L.push('$want = [uri]::UnescapeDataString($target).TrimEnd(\'/\')');
  L.push('$hwnd = [IntPtr]::Zero');
  L.push('$deadline = (Get-Date).AddSeconds(3)');
  L.push('while ($hwnd -eq [IntPtr]::Zero -and (Get-Date) -lt $deadline) {');
  L.push('  foreach ($w in $shell.Windows()) {');
  L.push('    try {');
  L.push('      $u = [string]$w.LocationURL');
  L.push('      if ($u -and ([uri]::UnescapeDataString($u).TrimEnd(\'/\') -ieq $want)) { $hwnd = [IntPtr]$w.HWND; break }');
  L.push('    } catch { }');
  L.push('  }');
  L.push('  if ($hwnd -eq [IntPtr]::Zero) { Start-Sleep -Milliseconds 150 }');
  L.push('}');
  L.push('if ($hwnd -eq [IntPtr]::Zero) { \'QN-FG-NOWINDOW\' } else {');

  /* Each activation strategy is emitted as a small block. */
  const pushA = (ind) => {
    // A: borrow the foreground thread's input queue to gain foreground rights.
    L.push(ind + '$fg = [QnFg]::GetForegroundWindow()');
    L.push(ind + '$fgPid = 0');
    L.push(ind + '$fgTid = [QnFg]::GetWindowThreadProcessId($fg, [ref]$fgPid)');
    L.push(ind + '$myTid = [QnFg]::GetCurrentThreadId()');
    L.push(ind + '$att = $false');
    L.push(ind + 'if ($fgTid -ne 0 -and $fgTid -ne $myTid) { $att = [QnFg]::AttachThreadInput($fgTid, $myTid, $true) }');
    L.push(ind + '[void][QnFg]::ShowWindow($hwnd, 9)');
    L.push(ind + '[void][QnFg]::BringWindowToTop($hwnd)');
    L.push(ind + '[void][QnFg]::SetForegroundWindow($hwnd)');
    L.push(ind + 'if ($att) { [void][QnFg]::AttachThreadInput($fgTid, $myTid, $false) }');
  };
  const pushB = (ind) => {
    // B: allow any process to set the foreground window, then raise it.
    L.push(ind + '[void][QnFg]::AllowSetForegroundWindow(-1)');
    L.push(ind + '[void][QnFg]::ShowWindow($hwnd, 9)');
    L.push(ind + '[void][QnFg]::BringWindowToTop($hwnd)');
    L.push(ind + '[void][QnFg]::SetForegroundWindow($hwnd)');
  };
  const pushC = (ind) => {
    // C: synthesize an ALT tap so Windows permits the foreground change.
    // It briefly affects user input and runs only after A and B fail.
    L.push(ind + '[QnFg]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero)');
    L.push(ind + '[QnFg]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)');
    L.push(ind + '[void][QnFg]::ShowWindow($hwnd, 9)');
    L.push(ind + '[void][QnFg]::BringWindowToTop($hwnd)');
    L.push(ind + '[void][QnFg]::SetForegroundWindow($hwnd)');
  };
  const pushD = (ind) => {
    // D: WScript.Shell AppActivate, the lowest-priority fallback.
    L.push(ind + '$title = \'\'');
    L.push(ind + 'try { foreach ($w in $shell.Windows()) { if ([IntPtr]$w.HWND -eq $hwnd) { $title = [string]$w.LocationName; break } } } catch { }');
    L.push(ind + 'if ($title) { (New-Object -ComObject WScript.Shell).AppActivate($title) | Out-Null }');
  };
  // A minimized window can still be the foreground window, so require it to
  // be both non-minimized and visible.
  const pushCheck = (ind) => {
    L.push(ind + '$fgNow = [QnFg]::GetForegroundWindow()');
    L.push(ind + '$front = ($fgNow -eq $hwnd) -and (-not [QnFg]::IsIconic($hwnd)) -and [QnFg]::IsWindowVisible($hwnd)');
  };

  if (m === 'AUTO') {
    L.push('  $front = $false');
    L.push('  $step = \'A\'');
    L.push('  # Step 1: AttachThreadInput');
    pushA('  ');
    L.push('  Start-Sleep -Milliseconds 350');
    pushCheck('  ');
    L.push('  # Step 2: AllowSetForegroundWindow');
    L.push('  if (-not $front) {');
    L.push('    $step = \'B\'');
    pushB('    ');
    L.push('    Start-Sleep -Milliseconds 350');
    pushCheck('    ');
    L.push('  }');
    L.push('  # Step 3: synthesize an ALT tap');
    L.push('  if (-not $front) {');
    L.push('    $step = \'C\'');
    pushC('    ');
    L.push('    Start-Sleep -Milliseconds 350');
    pushCheck('    ');
    L.push('  }');
    // Report which step succeeded for the openFolder-fg diagnostic trace.
    L.push('  if ($front) { \'QN-FG-OK-\' + $step } else { \'QN-FG-FAIL\' }');
  } else {
    L.push('  $front = $false');
    if (m === 'B') pushB('  ');
    else if (m === 'C') pushC('  ');
    else if (m === 'D') pushD('  ');
    else pushA('  ');
    L.push('  Start-Sleep -Milliseconds 350');
    pushCheck('  ');
    L.push('  if ($front) { \'QN-FG-OK-' + m + '\' } else { \'QN-FG-FAIL\' }');
  }
  L.push('}');
  return L.join('\n');
}

/**
 * Keep at most this many output characters from the activation script.
 */
const FG_OUT_CAP = 512;

/**
 * Collect the first cap characters of PowerShell output.
 *
 * Continue draining stdout after the cap is reached; leaving a pipe unread
 * can block the child once its buffer fills.
 */
function makeFgCollector(cap) {
  const limit = Number.isFinite(cap) && cap > 0 ? cap : FG_OUT_CAP;
  let text = '';
  let done = false;
  return {
    push(chunk) {
      if (done) return;
      try {
        const s = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
        if (text.length >= limit) return; // Keep draining without accumulating.
        text += s.slice(0, limit - text.length);
      } catch (err) { }
    },
    stop() { done = true; },
    text() { return text; },
  };
}

/** Pick the QN-FG-* result line, or return the first 40 characters. */
function fgResultLine(raw) {
  const s = String(raw == null ? '' : raw);
  const m = /QN-FG-[A-Za-z-]*/.exec(s);
  const pick = m ? m[0] : s.replace(/\s+/g, ' ').trim();
  return pick.slice(0, 40);
}

/**
 * Bring the folder window to the front after opening it. This is best-effort:
 * it does not await or block, never throws, and never changes the open
 * result. Only an in-memory diagnostic trace is kept.
 *
 * Pass the script through -EncodedCommand as UTF-16LE base64. -Command would
 * need several layers of quoting for quotes, newlines and non-ASCII paths;
 * -File with UTF-8 without BOM is misread by Windows PowerShell 5.1 under
 * its ANSI code page, so the window cannot be matched. -EncodedCommand
 * avoids code-page interpretation entirely.
 */
function activateFolderWindow(targetUri, internals) {
  const opt = internals && typeof internals === 'object' ? internals : {};
  let spawnFn = opt.spawn || null;
  try {
    if (!spawnFn) {
      const cp = process.getBuiltinModule('node:child_process');
      if (cp && typeof cp.spawn === 'function') spawnFn = cp.spawn;
    }
  } catch (err) { spawnFn = null; }
  if (!spawnFn) { trace('openFolder-activate-fail', 'no-child-process'); return { ok: false, error: 'no-child-process' }; }

  let encoded = '';
  try {
    encoded = Buffer.from(activateWindowScript(targetUri, opt.mode), 'utf16le').toString('base64');
  } catch (err) {
    trace('openFolder-activate-fail', 'encode-failed');
    return { ok: false, error: 'encode-failed' };
  }
  const args = ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded];

  /* The script prints QN-FG-OK-A/B/C, QN-FG-FAIL or QN-FG-NOWINDOW. Drain
     stdout and record one diagnostic trace on close without changing the
     return value. */
  const collector = makeFgCollector(FG_OUT_CAP);
  let lastChild = null;
  const spawnWithCapture = (cmd, args2, opts2) => {
    const child = spawnFn(cmd, args2, opts2);
    lastChild = child;
    try {
      const so = child && child.stdout;
      // A data listener drains stdout so the child cannot block on a full pipe.
      if (so && typeof so.on === 'function') so.on('data', (chunk) => collector.push(chunk));
    } catch (err) { }
    try {
      if (child && typeof child.on === 'function') {
        child.on('close', () => {
          // An ENOENT retry starts a second child; only the last one reports.
          if (child !== lastChild) return;
          collector.stop();
          const line = fgResultLine(collector.text());
          trace('openFolder-fg', line || 'no-output');
        });
      }
    } catch (err) { }
    return child;
  };

  // Fire and forget: spawnDetached already listens for spawn errors.
  spawnDetached(spawnWithCapture, powershellCandidates(opt), args, {
    // PowerShell is a console program, so hide its console window. Explorer
    // must use the opposite setting below.
    windowsHide: true,
    // Pipe stdout only, to read QN-FG-*; discard stdin and stderr.
    stdio: ['ignore', 'pipe', 'ignore'],
    // Do not set detached here: on Windows it conflicts with windowsHide,
    // so PowerShell fails to start without reporting an error. Explorer below
    // uses the opposite combination.
  }).then((res) => {
    if (!res || !res.ok) trace('openFolder-activate-fail', (res && (res.reason || res.error)) || 'unknown');
  }).catch(() => { });
  return { ok: true };
}

/**
 * POST /openFolder — open the daily, session or trash folder in Explorer.
 *
 * The page supplies only which folder; the host reads the configured path
 * and validates it again. The page can never pass an arbitrary path.
 *
 * - If the folder is missing and create is not true, return exists:false
 *   without creating or opening anything. Explorer would otherwise open
 *   Documents for a nonexistent path.
 * - With create:true, create the folder, confirm it is writable, then open it.
 * - If Explorer cannot start, return a failure code instead of throwing.
 *
 * The optional internals object supplies spawn, env, platform and activation
 * overrides; production calls omit it and use the system defaults.
 */
async function openFolder(body, internals) {
  const opt = internals && typeof internals === 'object' ? internals : {};
  const b = body && typeof body === 'object' ? body : {};
  const which = b.which;
  if (which !== 'day' && which !== 'session' && which !== 'trash') {
    return { body: { ok: false, error: 'bad-which' } };
  }
  const p = resolvePaths();
  const rawDir = which === 'session' ? p.session : (which === 'trash' ? p.trash : p.day);

  // Recheck scope because the on-disk configuration may have been edited.
  if (!inAllowedScope(rawDir)) return { body: { ok: false, error: 'out-of-scope' } };
  const dirCanon = canonicalPath(rawDir);
  if (!dirCanon.ok) return { body: { ok: false, error: 'out-of-scope' } };
  const dir = rawDir;

  // statFile accepts files only; a directory check needs statSync.
  let st = null;
  try { st = fs.statSync(dir) } catch (err) { st = null }
  if (st && !st.isDirectory()) return { body: { ok: false, error: 'not-a-dir' } };
  if (!st) {
    if (b.create !== true) return { body: { ok: true, exists: false } };
    const wr = ensureDirWritable(dirCanon.path); // Create recursively and write a temporary probe.
    if (!wr.ok) return { body: { ok: false, error: 'mkdir-failed', reason: wr.reason } };
    if (!inAllowedScope(dir)) return { body: { ok: false, error: 'out-of-scope' } };
  }

  const platform = opt.platform || process.platform;
  if (platform !== 'win32') return { body: { ok: false, error: 'unsupported-platform' } };

  // This fragment is evaluated with new Function and has no require.
  // process.getBuiltinModule is the synchronous built-in loader (Node 22.3+).
  let spawnFn = opt.spawn || null;
  let toFileURL = opt.pathToFileURL || null;
  try {
    if (!spawnFn) {
      const cp = process.getBuiltinModule('node:child_process');
      if (cp && typeof cp.spawn === 'function') spawnFn = cp.spawn;
    }
    if (!toFileURL) {
      const url = process.getBuiltinModule('node:url');
      if (url && typeof url.pathToFileURL === 'function') toFileURL = url.pathToFileURL;
    }
  } catch (err) { /* Handled as unavailable below. */ }
  if (!spawnFn || !toFileURL) return { body: { ok: false, error: 'no-child-process' } };

  const target = explorerTarget(dirCanon.path, toFileURL);
  const res = await spawnDetached(spawnFn, explorerCandidates(opt), [target], {
    // Keep windowsHide false for Explorer. It is a GUI program and shows no
    // console with false; Node's default true makes Explorer start hidden,
    // so the process runs but no window appears.
    windowsHide: false,
    stdio: 'ignore',
    detached: true, // The Explorer process owns the window and must outlive the host.
  });

  if (!res.ok) {
    trace('openFolder-fail', which + ' ' + (res.reason || res.error || ''));
    return { body: { ok: false, error: res.error || 'open-failed', reason: String(res.reason || 'unknown').slice(0, 60) } };
  }
  // A window started by a background process is usually only flashed in the
  // taskbar. Bring it forward best-effort without awaiting or changing the result.
  try {
    if (typeof opt.activate === 'function') opt.activate(target, opt);
    else activateFolderWindow(target, opt);
  } catch (err) {
    trace('openFolder-activate-fail', safeErrCode(err, 'activate-error'));
  }
  trace('openFolder', which);
  return { body: { ok: true, exists: true, opened: true } };
}

/**
 * POST /delete — remove a note using the configured deletion mode.
 * trash moves it into the recoverable trash directory; purge deletes it
 * permanently without a copy.
 */
function deleteNote(body) {
  const b = body && typeof body === 'object' ? body : {};
  const t = noteTargetFrom(getterOf(b), { forDelete: true });
  if (!t.ok) return { body: { ok: false, error: t.error, ...(t.reason ? { reason: t.reason } : {}) } };

  const st = statFile(t.real);
  if (!st.ok) return { body: { ok: false, error: st.error } };

  if (t.paths.deleteMode === 'purge') {
    try {
      fs.unlinkSync(t.real);
    } catch (err) {
      return { body: { ok: false, error: 'purge-failed:' + safeErrCode(err), mode: 'purge', irreversible: true } };
    }
    return { body: { ok: true, mode: 'purge', irreversible: true } };
  }

  // Confirm the trash directory is writable before moving. If not, refuse
  // rather than silently deleting permanently and losing recovery.
  const trashCanon = canonicalPath(t.paths.trash);
  if (!trashCanon.ok || !inAllowedScope(t.paths.trash)) {
    return {
      body: {
        ok: false,
        error: 'trash-unwritable',
        mode: 'trash',
        irreversible: false,
        reason: 'out-of-scope',
      },
    };
  }
  const wr = ensureDirWritable(trashCanon.path);
  if (!wr.ok) {
    return {
      body: {
        ok: false,
        error: 'trash-unwritable',
        mode: 'trash',
        irreversible: false,
        reason: wr.reason,
      },
    };
  }

  let to = path.join(trashCanon.path, stamp() + '-' + path.basename(t.real));
  try {
    let n = 1;
    while (fs.existsSync(to)) { to = path.join(trashCanon.path, stamp() + '-' + n + '-' + path.basename(t.real)); n++ }
    fs.renameSync(t.real, to);
  } catch (err) {
    return { body: { ok: false, error: 'trash-failed:' + safeErrCode(err), mode: 'trash', irreversible: false } };
  }
  return { body: { ok: true, mode: 'trash', irreversible: false, to: path.relative(trashCanon.path, to).replace(/\\/g, '/') } };
}

/** GET /file — return image bytes for <img> elements on the page. */
function serveFile(params) {
  const t = targetFrom(getterOf(params));
  if (!t.ok) return { http: 400, body: { ok: false, error: t.error } };
  const relNorm = String(t.rel || '').replace(/\\/g, '/');
  const parts = relNorm.split('/');
  if (parts.length !== 2 || parts[0] !== 'images' || !parts[1] || parts[1] === '.' || parts[1] === '..') {
    return { http: 400, body: { ok: false, error: 'bad-rel' } };
  }
  const ext = String(path.extname(parts[1])).slice(1).toLowerCase();
  if (!IMAGE_EXT.has(ext)) return { http: 400, body: { ok: false, error: 'unsupported-image-type' } };
  const st = statFile(t.real);
  if (!st.ok) return { http: 404, body: { ok: false, error: st.error } };
  if (st.bytes > MAX_IMAGE_BYTES) return { http: 413, body: { ok: false, error: 'too-large' } };
  let buf;
  try { buf = fs.readFileSync(t.real) } catch (err) { return { http: 500, body: { ok: false, error: 'read-failed' } } }
  return { raw: { type: MIME[ext], buffer: buf } };
}

/* Diagnostic trace: process memory only; nothing is written or sent out. */
const TRACE = [];
function trace(kind, detail) {
  try {
    TRACE.push({
      at: Date.now(),
      kind: String(kind || '?').slice(0, 60),
      detail: String(detail === undefined ? '' : detail).slice(0, 160),
    });
    if (TRACE.length > 200) TRACE.splice(0, TRACE.length - 200);
  } catch (e) { }
}
function diagPatch(body) {
  const b = body && typeof body === 'object' ? body : {};
  trace(b.kind, b.detail);
  return { body: { ok: true } };
}
function diagGet() {
  return { body: { ok: true, trace: TRACE.slice(-120) } };
}

/** GET /config */
function configGet() {
  const p = resolvePaths();
  return {
    body: {
      ok: true,
      config: {
        dayRoot: p.day,
        sessionRoot: p.session,
        trashRoot: p.trash,
        deleteMode: p.deleteMode,
        fontSize: p.fontSize,
        shortcutTodo: p.shortcutTodo,
      },
      configFile: CONFIG_FILE,
    },
  };
}

/** POST /config */
function configSet(body) {
  const cfg = readConfig();
  const next = Object.assign({}, cfg);
  const patch = (body && body.config) || {};

  const fields = [['dayRoot', 'dayRoot'], ['sessionRoot', 'sessionRoot'], ['trashRoot', 'trashRoot']];
  for (let i = 0; i < fields.length; i++) {
    const key = fields[i][1];
    if (patch[key] === undefined) continue;
    const v = str(patch[key]);
    if (!v) { delete next[key]; continue; }
    const t = normAbs(v);
    if (!t.ok) return { body: { ok: false, error: key + '-' + t.error } };
    // Roots must stay inside the workspace or DSH_HOME so deletion cannot reach elsewhere.
    if (!inAllowedScope(t.abs)) {
      return {
        body: {
          ok: false,
          error: 'root-out-of-scope',
          field: key,
        },
      };
    }
    next[key] = t.abs;
  }
  if (patch.deleteMode !== undefined) {
    if (patch.deleteMode !== 'trash' && patch.deleteMode !== 'purge') {
      return { body: { ok: false, error: 'bad-delete-mode' } };
    }
    next.deleteMode = patch.deleteMode;
  }
  if (patch.fontSize !== undefined) {
    const n = Number(patch.fontSize);
    if (!Number.isFinite(n) || n < 10 || n > 32) return { body: { ok: false, error: 'font-size-out-of-range' } };
    next.fontSize = Math.round(n);
  }
  if (patch.shortcutTodo !== undefined) {
    const v = str(patch.shortcutTodo);
    if (v.length > 40) return { body: { ok: false, error: 'bad-shortcut' } };
    next.shortcutTodo = v;
  }
  delete next.root;
  try {
    fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2), 'utf8');
  } catch (err) {
    return { body: { ok: false, error: 'config-write-failed' } };
  }
  return configGet();
}

const handlers = {
  read: (params) => readNote(params),
  save: (body) => saveNote(body),
  exists: (params) => existsNote(params),
  list: (params) => listDir(params),
  file: (params) => serveFile(params),
  putImage: (body) => putImage(body),
  delete: (body) => deleteNote(body),
  openFolder: (body) => openFolder(body),
  configGet: () => configGet(),
  configSet: (body) => configSet(body),
  diag: (body) => diagPatch(body),
  diagGet: () => diagGet(),
};

const teardown = function () { };

return {
  version: VERSION,
  configure(context) { HOST_CONTEXT = context || null; },
  handlers,
  teardown,
  _test: {
    VERSION, CONFIG_FILE, resolvePaths, guardInRoot, normAbs, targetFrom, noteTargetFrom, canonicalPath, safeErrCode, statFile, stamp,
    allowedRootScopes, inAllowedScope,
    readNote, saveNote, existsNote, listDir, serveFile, putImage, deleteNote, ensureDirWritable, configGet, configSet,
    openFolder, explorerTarget, explorerCandidates, spawnDetached,
    activateWindowScript, activateFolderWindow, powershellCandidates,
    makeFgCollector, fgResultLine, FG_OUT_CAP,
  },
};
