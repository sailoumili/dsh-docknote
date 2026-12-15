/**
 * dsh-docknote — host-side loader.
 *
 * The loader owns two responsibilities: it mounts the /dsh-qn prefix on the
 * DSH webServer, and it reloads the hot host/client fragments when their
 * hashes change. Business logic lives in hot-host.cjs and hot-client.cjs,
 * which are evaluated with new Function.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-docknote'
export const inject = ['webServer']

const LOADER_VERSION = '0.1.0'
const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))
const HOT_HOST = path.join(PLUGIN_DIR, '..', 'hot-host.cjs')
const HOT_CLIENT = path.join(PLUGIN_DIR, '..', 'hot-client.cjs')
const BODY_CAP = 64 * 1024 * 1024
const POLL_MS = 2000

const DSH_HOME = (process.env.DSH_HOME && process.env.DSH_HOME.trim())
  ? process.env.DSH_HOME
  : path.join(os.homedir(), '.dsh')

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
}

/** Reject cross-origin browser requests to the plugin endpoints. */
function requestRejection(req) {
  const host = String(req.headers?.host || '')
  const origin = req.headers?.origin
  if (!origin) return 0
  try {
    return new URL(String(origin)).host === host ? 0 : 403
  } catch {
    return 403
  }
}

function wantsJsonBody(req) {
  return /application\/json/i.test(String(req.headers?.['content-type'] || ''))
}

function readJsonBody(req, limit) {
  return new Promise((resolve) => {
    let data = ''
    let done = false
    const finish = (v) => { if (!done) { done = true; resolve(v) } }
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > limit) { finish(null); try { req.destroy() } catch { } }
    })
    req.on('end', () => { if (!done) { try { finish(JSON.parse(data || '{}')) } catch { finish(null) } } })
    req.on('error', () => finish(null))
  })
}

function sendJson(res, status, body) {
  try {
    res.writeHead(status, JSON_HEADERS)
    res.end(JSON.stringify(body))
  } catch { }
}

/** Map a /dsh-qn/<sub>?query path to <sub>. */
function parseSub(urlPath) {
  const raw = String(urlPath || '')
  const q = raw.indexOf('?')
  const p = (q === -1 ? raw : raw.slice(0, q)).replace(/\/+$/, '')
  return p.startsWith('/dsh-qn') ? (p.slice(7) || '/') : p
}

function readHash(file) {
  try { return crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 16) } catch { return 'missing' }
}

function loadHostBus(hotPath, logFn, context) {
  const src = fs.readFileSync(hotPath, 'utf8')
  const factory = new Function('fs', 'os', 'path', 'crypto', 'DSH_HOME', 'log', src)
  const bus = factory(fs, os, path, crypto, DSH_HOME, typeof logFn === 'function' ? logFn : () => {})
  if (!bus || typeof bus.handlers !== 'object' || bus.handlers === null) {
    throw new Error('hot-host.cjs must return { handlers }')
  }
  if (typeof bus.configure === 'function') bus.configure(context)
  return bus
}

export function apply(ctx) {
  let hostBus = null
  let hostHash = 'none'
  let clientSeenVersion = ''
  let poll = null
  let stopped = false
  const disposers = []
  const writeLog = (level, ...args) => {
    try {
      const logger = ctx.logger
      if (logger && typeof logger[level] === 'function') {
        const safe = args.map((v) => typeof v === 'string' ? v.replace(/%/g, '%%') : v)
        logger[level]('[dsh-docknote]', ...safe)
      }
    } catch { }
  }
  const log = (...args) => writeLog('info', ...args)
  let failedHostHash = ''

  const tryLoadHost = () => {
    if (stopped) return
    const h = readHash(HOT_HOST)
    if (h === hostHash && hostBus) return
    try {
      const next = loadHostBus(HOT_HOST, log, ctx)
      if (hostBus && typeof hostBus.teardown === 'function') {
        try { hostBus.teardown() } catch (e) { writeLog('warn', 'previous host teardown failed:', (e && e.code) || 'teardown-error') }
      }
      hostBus = next
      hostHash = h
      log('host loaded or reloaded:', next.version || '?')
    } catch (err) {
      if (failedHostHash !== h) {
        failedHostHash = h
        writeLog('warn', 'host load failed; keeping the previous version:', (err && err.code) || 'load-error')
      }
    }
  }
  tryLoadHost()
  poll = setInterval(tryLoadHost, POLL_MS)

  const handler = async (req, res) => {
    if (stopped) return sendJson(res, 503, { ok: false, error: 'host-business-not-loaded' })
    const rej = requestRejection(req)
    if (rej) return sendJson(res, rej, { ok: false, error: 'forbidden' })
    let url
    try { url = new URL(req.url ?? '/', 'http://docknote.invalid') } catch { return sendJson(res, 400, { ok: false, error: 'bad-url' }) }
    const sub = parseSub(url.pathname)
    try {
      // Loader-owned endpoints.
      if (sub === '/health') {
        return sendJson(res, 200, {
          ok: true,
          loader: LOADER_VERSION,
          hostV: hostBus ? hostBus.version : null,
          clientV: clientSeenVersion,
          rev: { h: hostHash, c: readHash(HOT_CLIENT) },
        })
      }
      if (sub === '/rev') {
        return sendJson(res, 200, { ok: true, h: hostHash, c: readHash(HOT_CLIENT) })
      }
      if (sub === '/pull') {
        let code = ''
        try { code = fs.readFileSync(HOT_CLIENT, 'utf8') } catch { return sendJson(res, 200, { ok: false, error: 'client-code-missing' }) }
        return sendJson(res, 200, { ok: true, code, c: readHash(HOT_CLIENT) })
      }
      if (sub === '/ping-client') {
        clientSeenVersion = String(url.searchParams.get('v') || '').slice(0, 40)
        return sendJson(res, 200, { ok: true })
      }

      // Business endpoints supplied by hot-host.cjs.
      if (!hostBus) return sendJson(res, 503, { ok: false, error: 'host-business-not-loaded' })
      const key = sub.slice(1)
      const fn = hostBus.handlers[key]
      if (!key || typeof fn !== 'function') {
        return sendJson(res, 404, { ok: false, error: 'unknown-endpoint', sub })
      }
      const method = String(req.method || 'GET').toUpperCase()
      let out
      if (method === 'GET') {
        out = await fn(url.searchParams, req, res)
      } else {
        if (!wantsJsonBody(req)) return sendJson(res, 415, { ok: false, error: 'json-body-required' })
        const body = await readJsonBody(req, BODY_CAP)
        if (stopped) return sendJson(res, 503, { ok: false, error: 'host-business-not-loaded' })
        if (!body) return sendJson(res, 200, { ok: false, error: 'body-too-large-or-bad-json' })
        out = await fn(body, req, res)
      }
      // Binary image response: { raw: { type, buffer } }.
      const rawBytes = out && typeof out === 'object' && out.raw && out.raw.buffer
      if (rawBytes && (Buffer.isBuffer(rawBytes) || rawBytes instanceof Uint8Array)) {
        res.writeHead(out.http || 200, {
          'Content-Type': out.raw.type || 'application/octet-stream',
          'Content-Length': rawBytes.length,
          'Cache-Control': 'public, max-age=3600',
        })
        return res.end(rawBytes)
      }
      if (out && typeof out === 'object' && 'body' in out) {
        return sendJson(res, out.http || 200, out.body)
      }
      return sendJson(res, 200, out === undefined ? { ok: true } : out)
    } catch (err) {
      writeLog('warn', 'handler failed:', (err && err.code) || 'handler-error')
      return sendJson(res, 200, { ok: false, error: 'internal-error' })
    }
  }

  disposers.push(ctx.webServer.register({ kind: 'prefix', path: '/dsh-qn', handler }))
  ctx.effect(() => () => {
    stopped = true
    if (poll) { try { clearInterval(poll) } catch { } poll = null }
    if (hostBus && typeof hostBus.teardown === 'function') { try { hostBus.teardown() } catch { } }
    for (const d of disposers) { try { d() } catch { } }
  })
}

export const _test = {
  LOADER_VERSION,
  requestRejection,
  parseSub,
  readHash,
  loadHostBus,
  HOT_HOST,
  HOT_CLIENT,
}
