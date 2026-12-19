'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const root = path.resolve(__dirname, '../..')
const site = fs.mkdtempSync(path.join(os.tmpdir(), 'hexo-cache-refresh-'))
const version = process.env.HEXO_VERSION
assert.ok(['7.3.0', '8.1.2'].includes(version))

const read = file => fs.readFileSync(path.join(site, file), 'utf8')
const write = (file, content) => fs.writeFileSync(path.join(site, file), content)
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: site, stdio: 'inherit' })
const worker = 'source/workbox-refresh-once.js'
const files = ['cache-refresh.txt', 'hexo-offline.config.cjs', worker]

fs.mkdirSync(path.join(site, 'source/post'), { recursive: true })
write('package.json', JSON.stringify({
  name: 'hexo-cache-refresh-fixture', private: true, hexo: { version },
  dependencies: { hexo: version, 'hexo-offline': '3.0.0', 'workbox-build': '7.3.0' }
}))
write('_config.yml', 'url: https://example.org\ntheme: false\nskip_render: "**/*"\n')
write('source/index.html', '<html><head></head><body>Home</body></html>')
write('source/icon.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>')
write('source/search.xml', '<search/>')

// hexo-offline 3.0.0 declares peer support up to Hexo 7.
// Limit the compatibility exception to the disposable Hexo 8 test site.
const options = version.startsWith('8.') ? ['--legacy-peer-deps'] : []
run('npm', 'install', '--ignore-scripts', '--no-fund', '--no-audit', ...options)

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
  for (const url of ['index.html', 'post/index.html', 'theme.css', 'app.js']) {
    assert.equal(sw.includes('url:"' + url + '"'), !enabled, url)
  }
  if (enabled) {
    for (const file of files) {
      assert.equal(read(file), fs.readFileSync(path.join(root, file), 'utf8'))
    }
    assert.equal(read('public/workbox-refresh-once.js'), read(worker))
    assert.ok(sw.includes('no-cache') && sw.includes('skipWaiting'))
    const runtime = sw.match(/workbox-[a-f0-9]{8}/)
    assert.ok(runtime && fs.existsSync(path.join(site, 'public', runtime[0] + '.js')))
  }
}

generate('Default cache', false)
for (const file of files) fs.copyFileSync(path.join(root, file), path.join(site, file))
generate('First deployment', true)
generate('Content update without touching the switch', true)
write('cache-refresh.txt', read('cache-refresh.txt').replace(/^1/, '0'))
generate('Back to default cache', false)
console.log('All four site builds passed on Hexo', version)
