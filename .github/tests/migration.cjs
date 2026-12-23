'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const test = require('node:test')
const root = path.resolve(__dirname, '../..')
const script = fs.readFileSync(path.join(root, 'source/workbox-refresh-once.js'), 'utf8')
const config = require(path.join(root, 'hexo-offline.config.cjs'))
const scope = 'https://example.org/blog/'

// Each event gets a fresh worker context. Only the cache survives a restart.
function browser ({ old = true, active = true, online = true } = {}) {
  const records = new Map()
  const visits = []
  const page = (url, focused) => ({
    url, focused, visibilityState: 'visible', frameType: 'top-level',
    navigate: async target => { visits.push(target) }
  })
  const windows = [
    page('https://example.org/another/', true),
    page(scope + 'background/', false),
    page(scope + 'article/?lang=en#comments', true)
  ]
  const caches = {
    async match (url, options) {
      if (options.cacheName === 'workbox-precache-v2-' + scope) {
        if (old && options.ignoreSearch && url === scope + 'index.html') return new Response('old')
        return undefined
      }
      return records.get(options.cacheName + url)?.clone()
    },
    async open (name) {
      return { put: async (url, value) => records.set(name + url, value) }
    }
  }
  async function emit (event) {
    const handlers = {}
    const self = {
      registration: { active, scope }, navigator: { onLine: online },
      clients: { matchAll: async () => windows },
      addEventListener: (name, fn) => { handlers[name] = fn }
    }
    vm.runInNewContext(script, { self, caches, Response, URL })
    let completion
    handlers[event]({ waitUntil: promise => { completion = promise } })
    await completion
  }
  return { visits, upgrade: async () => { await emit('install'); await emit('activate') } }
}

test('one migration per scope, one focused tab, same URL', async () => {
  const site = browser()
  await site.upgrade()
  await site.upgrade()
  assert.deepEqual(site.visits, [scope + 'article/?lang=en#comments'])
})

test('new visitors, later updates and offline activation skip the extra navigation', async () => {
  for (const options of [{ active: false }, { old: false }, { online: false }]) {
    const site = browser(options)
    await site.upgrade()
    assert.deepEqual(site.visits, [])
  }
})

test('network-first requests stay on the same origin and preserve PJAX headers', async () => {
  const rule = config.runtimeCaching[0]
  assert.equal(rule.handler, 'NetworkFirst')
  const request = new Request(scope + 'page', { headers: { 'X-PJAX': 'true' } })
  const url = new URL(request.url)
  assert.ok(rule.urlPattern({ sameOrigin: true, url, request }))
  assert.ok(!rule.urlPattern({ sameOrigin: false, url, request }))
  const checked = await rule.options.plugins[0].requestWillFetch({ request })
  assert.equal(checked.cache, 'no-cache')
  assert.equal(checked.headers.get('X-PJAX'), 'true')
})

test('the migration script is excluded from precache in both switch positions', () => {
  const ignores = config.globIgnores
  assert.ok(Array.isArray(ignores))
  assert.ok(ignores.some(glob => glob.includes('workbox-refresh-once.js')))

  // Switching off must only relax the custom rules, not revive the script.
  const original = fs.readFileSync(path.join(root, 'cache-refresh.txt'), 'utf8')
  try {
    fs.writeFileSync(path.join(root, 'cache-refresh.txt'), '0\n')
    delete require.cache[require.resolve(path.join(root, 'hexo-offline.config.cjs'))]
    const off = require(path.join(root, 'hexo-offline.config.cjs'))
    assert.equal(off.runtimeCaching, undefined)
    assert.equal(off.importScripts, undefined)
    assert.ok(off.globIgnores.some(glob => glob.includes('workbox-refresh-once.js')))
  } finally {
    fs.writeFileSync(path.join(root, 'cache-refresh.txt'), original)
    delete require.cache[require.resolve(path.join(root, 'hexo-offline.config.cjs'))]
  }
})
