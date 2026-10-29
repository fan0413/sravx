import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { earlyImagePreloadScript, createHomeImageWarmup } from '../common/home-image-preload.mjs'
import { homeMaterials } from '../common/home-materials.mjs'
import { showcaseScissors } from '../common/scissor-orbit.mjs'

function headPreloads(hash, mobile, dev = false) {
  const links = []
  const script = earlyImagePreloadScript(dev).replace(/^<script[^>]*>|<\/script>$/g, '')
  vm.runInNewContext(script, {
    location: { hash }, matchMedia: () => ({ matches: mobile }),
    document: { createElement: () => ({}), head: { appendChild: link => links.push(link) } }
  })
  return links
}
test('early head script selects just the current route hero and correct device size', () => {
  for (const dev of [false, true]) for (const mobile of [false, true]) {
    const prefix = dev ? '/public' : ''
    for (const hash of ['', '#/', '#/pages/welcome/index', '#/pages/welcome/index?from=menu']) {
      const links = headPreloads(hash, mobile, dev)
      assert.equal(links.length, 1)
      assert.equal(links[0].href, prefix + (mobile ? showcaseScissors[0].mobileImage : showcaseScissors[0].image))
      assert.equal(links[0].fetchPriority, 'high')
      assert.equal(links[0].as, 'image')
    }
    const home = headPreloads('#/pages/index/index?from=entry', mobile, dev)
    assert.equal(home.length, 1)
    assert.equal(home[0].href, prefix + homeMaterials['navy-curve'].image)
    for (const route of ['shop', 'purchase', 'login']) assert.deepEqual(headPreloads(`#/pages/${route}/index`, mobile, dev), [])
  }
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.ok(html.indexOf('name="viewport"') < html.indexOf('<!--route-image-preload-->'))
})

function fakeWindow(connection = {}, idleSupport = true) {
  const timers = new Map(), idles = new Map(), images = []
  let id = 0
  const win = {
    navigator: { connection }, document: { hidden: false },
    setTimeout: fn => { timers.set(++id, fn); return id }, clearTimeout: key => timers.delete(key),
    Image: class { constructor() { images.push(this) } }
  }
  if (idleSupport) {
    win.requestIdleCallback = fn => { idles.set(++id, fn); return id }
    win.cancelIdleCallback = key => idles.delete(key)
  }
  const flush = queue => { const callbacks = [...queue.values()]; queue.clear(); callbacks.forEach(fn => fn()) }
  return { win, timers, idles, images, timer: () => flush(timers), idle: () => flush(idles) }
}
test('warmup waits for delay and idle, uses low priority, and never duplicates', () => {
  const env = fakeWindow(), warmup = createHomeImageWarmup(env.win, '/hero.png')
  warmup.schedule(); warmup.schedule()
  assert.equal(env.timers.size, 1)
  assert.equal(env.images.length, 0)
  env.timer()
  assert.equal(env.images.length, 0)
  env.idle()
  assert.equal(env.images.length, 1)
  assert.equal(env.images[0].src, '/hero.png')
  assert.equal(env.images[0].fetchPriority, 'low')
  warmup.schedule(true); warmup.schedule()
  assert.equal(env.images.length, 1)
})
test('save-data and slow connections skip speculative original images', () => {
  for (const connection of [{ saveData: true }, { effectiveType: 'slow-2g' }, { effectiveType: '2g' }, { effectiveType: '3g' }]) {
    const env = fakeWindow(connection), warmup = createHomeImageWarmup(env.win, '/hero.png')
    warmup.schedule(); warmup.schedule(true); env.timer(); env.idle()
    assert.equal(env.images.length, 0)
    assert.equal(env.timers.size, 0)
  }
})
test('hidden tabs and connection changes are rechecked before downloading', () => {
  const env = fakeWindow(), warmup = createHomeImageWarmup(env.win, '/hero.png')
  warmup.schedule(); env.timer(); env.win.document.hidden = true; env.idle()
  assert.equal(env.images.length, 0)
  env.win.document.hidden = false
  warmup.schedule(); env.timer(); env.win.navigator.connection.saveData = true; env.idle()
  assert.equal(env.images.length, 0)
})
test('unmount cancels queued work both before delay and while waiting for idle', () => {
  for (const afterTimer of [false, true]) {
    const env = fakeWindow(), warmup = createHomeImageWarmup(env.win, '/hero.png')
    warmup.schedule()
    if (afterTimer) env.timer()
    warmup.cancel(); env.timer(); env.idle(); warmup.schedule(true)
    assert.equal(env.images.length, 0)
    assert.equal(env.timers.size + env.idles.size, 0)
  }
})
test('hover/focus intent starts once and browsers without idle callback use delayed fallback', () => {
  const env = fakeWindow(), warmup = createHomeImageWarmup(env.win, '/hero.png')
  warmup.schedule(); warmup.schedule(true)
  assert.equal(env.timers.size, 0)
  assert.equal(env.images.length, 1)
  const fallback = fakeWindow({}, false)
  createHomeImageWarmup(fallback.win, '/hero.png').schedule()
  assert.equal(fallback.images.length, 0)
  fallback.timer()
  assert.equal(fallback.images.length, 1)
})
