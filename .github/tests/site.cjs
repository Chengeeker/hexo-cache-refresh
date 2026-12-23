'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const root = path.resolve(__dirname, '../..')
const site = fs.mkdtempSync(path.join(os.tmpdir(), 'hexo-cache-refresh-'))
const version = process.env.HEXO_VERSION
const offline = process.env.HEXO_OFFLINE_VERSION
assert.ok(['7.3.0', '8.1.2'].includes(version))
assert.ok(['3.0.0', '4.0.0', '5.0.0'].includes(offline))

const read = file => fs.readFileSync(path.join(site, file), 'utf8')
const write = (file, content) => fs.writeFileSync(path.join(site, file), content)
// npm and npx are .cmd shims on Windows, which recent Node releases refuse to
// spawn directly. There the command is joined into one string and run through
// the shell (no argument list is passed, so Node's DEP0190 does not apply).
// Every argument used below is a plain flag, package name or version.
const isWindows = process.platform === 'win32'
const run = (cmd, ...args) => {
  const result = isWindows
    ? spawnSync([cmd, ...args].join(' '), { cwd: site, stdio: 'inherit', shell: true })
    : spawnSync(cmd, args, { cwd: site, stdio: 'inherit' })
  if (result.status !== 0) process.exit(result.status ?? 1)
}
const worker = 'source/workbox-refresh-once.js'
const files = ['cache-refresh.txt', 'hexo-offline.config.cjs', worker]

fs.mkdirSync(path.join(site, 'source/post'), { recursive: true })
write('package.json', JSON.stringify({
  name: 'hexo-cache-refresh-fixture', private: true, hexo: { version },
  dependencies: { hexo: version, 'hexo-offline': offline }
}))
write('_config.yml', 'url: https://example.org\ntheme: false\nskip_render: "**/*"\n')
write('source/index.html', '<html><head></head><body>Home</body></html>')
write('source/icon.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>')
write('source/search.xml', '<search/>')

// hexo-offline 3.0.0 declares peer support up to Hexo 7, so the Hexo 8 fixture
// needs the exception to install it. 4.0.0+ already allows Hexo 8: assert that
// no exception is needed there, which is the compatibility this repo recommends.
const legacy = offline === '3.0.0' && version.startsWith('8.')
const options = legacy ? ['--legacy-peer-deps'] : []
run('npm', 'install', '--ignore-scripts', '--no-fund', '--no-audit', ...options)

// hexo-offline 5 builds the worker through Hexo routes and requires newer Node.
const supportsNode = offline !== '5.0.0' || (() => {
  const [major, minor] = process.versions.node.split('.').map(Number)
  return major > 22 || (major === 22 && minor >= 5) || (major === 20 && minor >= 17)
})()
assert.ok(supportsNode, 'hexo-offline 5.0.0 needs Node ^20.17.0 or >=22.5.0')

function generate (label, enabled) {
  console.log('Testing', label)
  write('source/post/index.html', '<html><body>' + label + '</body></html>')
  write('source/theme.css', '/* ' + label + ' */')
  write('source/app.js', 'console.log(' + JSON.stringify(label) + ')')
  run('npx', '--no-install', 'hexo', 'clean')
  run('npx', '--no-install', 'hexo', 'generate')
  assert.ok(read('public/post/index.html').includes(label))
  assert.ok(read('public/theme.css').includes(label))
  assert.ok(read('public/app.js').includes(label))
  assert.ok(read('public/index.html').includes('navigator.serviceWorker.register("service-worker.js")'))
  for (const local of ['cache-refresh.txt', 'hexo-offline.config.cjs']) {
    assert.ok(!fs.existsSync(path.join(site, 'public', local)))
  }
  const sw = read('public/service-worker.js')
  assert.equal(sw.includes('workbox-refresh-once.js'), enabled)
  assert.equal(sw.includes('hexo-site-content-v1'), enabled)
  assert.ok(sw.includes('icon.svg'))
  // The migration script is useless on its own and must never be precached,
  // otherwise switching the file off would leave it in the default policy.
  assert.ok(!sw.includes('url:"workbox-refresh-once.js"'))
  for (const url of ['index.html', 'post/index.html', 'theme.css', 'app.js']) {
    assert.equal(sw.includes('url:"' + url + '"'), !enabled, url)
  }
  if (enabled) {
    for (const file of files) {
      assert.equal(read(file), fs.readFileSync(path.join(root, file), 'utf8'))
    }
    assert.equal(read('public/workbox-refresh-once.js'), read(worker))
    assert.ok(sw.includes('no-cache') && sw.includes('skipWaiting'))
    const runtime = sw.match(/workbox-[a-f0-9]+/)
    assert.ok(runtime && fs.existsSync(path.join(site, 'public', runtime[0] + '.js')))
  }
}

generate('Default cache', false)
for (const file of files) fs.copyFileSync(path.join(root, file), path.join(site, file))
generate('First deployment', true)
generate('Content update without touching the switch', true)
write('cache-refresh.txt', read('cache-refresh.txt').replace(/^1/, '0'))
generate('Back to default cache', false)
console.log('All four site builds passed on Hexo', version, 'with hexo-offline', offline)
