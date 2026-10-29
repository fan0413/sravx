import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { installBrandLoader, brandLoadingShell } from '../common/brand-loading.mjs'

function environment(hash = '#/pages/index/index', reduced = false) {
  let time = 0, id = 0, rendered = true, reloaded = false
  const timers = new Map(), listeners = new Map(), classes = new Set()
  function element() {
    const events = new Map()
    return { hidden: true, inert: false, dataset: {}, attrs: {}, textContent: '',
      setAttribute(key, value) { this.attrs[key] = value },
      addEventListener: (key, fn) => events.set(key, fn),
      removeEventListener: key => events.delete(key),
      click: () => events.get('click')?.()
    }
  }
  const elements = Object.fromEntries(['app', 'sravx-brand-loader', 'sravx-loading-skip', 'sravx-loading-retry'].map(key => [key, element()]))
  const win = {
    document: { getElementById: key => elements[key], querySelector: () => rendered ? {} : null,
      documentElement: { classList: { add: key => classes.add(key), remove: key => classes.delete(key) } } },
    location: { hash, reload: () => { reloaded = true } },
    matchMedia: () => ({ matches: reduced }),
    setTimeout: (fn, delay) => { timers.set(++id, { fn, at: time + delay }); return id },
    clearTimeout: key => timers.delete(key),
    addEventListener: (key, fn) => listeners.set(key, fn),
    removeEventListener: key => listeners.delete(key)
  }
  return { win, elements, classes, timers, listeners,
    get reloaded() { return reloaded },
    rendered(value) { rendered = value },
    advance(ms) {
      const end = time + ms
      while (true) {
        const next = [...timers.entries()].filter(([, task]) => task.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
        if (!next) break
        time = next[1].at; timers.delete(next[0]); next[1].fn()
      }
      time = end
    },
    changeHash(hash) { win.location.hash = hash; listeners.get('hashchange')?.() },
    ready(route) { listeners.get('sravx:page-ready')?.({ detail: { route } }) }
  }
}
test('brand shell runs before Vue, has inline small logo, and never waits for a separate logo request', () => {
  const logo = readFileSync(new URL('../public/sravx-loading-v2.png', import.meta.url))
  assert.ok(logo.length < 20000)
  const html = brandLoadingShell('data:image/png;base64,' + logo.toString('base64'))
  assert.match(html, /role="status"/)
  assert.match(html, /prefers-reduced-motion/)
  assert.match(html, /brand-loading-ring/)
  assert.doesNotMatch(html, /sravx-loading-message|>跳过等待<|>刷新重试</)
  const env = environment()
  vm.runInNewContext(html.match(/<script data-brand-loading>([\s\S]+?)<\/script>/)[1], { window: env.win })
  assert.equal(env.elements['sravx-brand-loader'].hidden, false)
  assert.equal(env.elements.app.inert, true)
  assert.ok(env.classes.has('sravx-brand-loading'))
  assert.throws(() => brandLoadingShell('https://example.com/logo.png'))
})
test('matching image-decode signal reveals page; stale signals cannot reveal the wrong route', () => {
  const env = environment('#/pages/index/index')
  installBrandLoader(env.win)
  env.ready('/pages/welcome/index')
  assert.equal(env.elements.app.inert, true)
  env.ready('/pages/index/index'); env.advance(300)
  assert.equal(env.elements.app.inert, false)
  assert.equal(env.elements['sravx-brand-loader'].hidden, true)
  assert.equal(env.timers.size, 0)
})
test('home has no timed text prompt and cannot be cloaked beyond eight seconds', () => {
  const env = environment()
  installBrandLoader(env.win)
  assert.equal(env.elements['sravx-loading-skip'].hidden, false)
  env.advance(8000)
  assert.equal(env.elements.app.inert, false)
  assert.equal(env.classes.size, 0)
  env.advance(300); assert.equal(env.elements['sravx-brand-loader'].hidden, true)
  env.changeHash('#/pages/index/index?from=menu')
  assert.equal(env.elements.app.inert, false, 'query-only changes must not restart the timeout')
})
test('bundle failure offers an accessible retry icon without visible text; late recovery removes it', () => {
  const env = environment()
  env.rendered(false)
  installBrandLoader(env.win)
  env.advance(8000)
  assert.equal(env.elements['sravx-brand-loader'].dataset.state, 'error')
  assert.match(env.elements['sravx-brand-loader'].attrs['aria-label'], /刷新按钮/)
  env.elements['sravx-loading-retry'].click(); assert.equal(env.reloaded, true)
  env.ready('/pages/index/index'); env.advance(300)
  assert.equal(env.elements['sravx-brand-loader'].hidden, true)
})
test('skip, adjacent routes and reduced-motion do not trap interactions', () => {
  const env = environment('#/pages/index/index', true)
  const dispose = installBrandLoader(env.win)
  env.listeners.get('keydown')({ key: 'Escape' }); env.advance(0)
  assert.equal(env.elements['sravx-brand-loader'].hidden, true)
  env.changeHash('#/pages/shop/index?series=basic'); env.advance(0)
  assert.equal(env.elements.app.inert, false)
  env.changeHash('#/pages/welcome/index'); assert.equal(env.elements.app.inert, false)
  env.changeHash('#/pages/index/index'); assert.equal(env.elements.app.inert, true)
  dispose()
  assert.equal(env.listeners.size + env.timers.size, 0)
  assert.equal(env.elements.app.inert, false)
})
test('warm cached navigation may report ready before hashchange without causing another wait', () => {
  const env = environment('#/')
  installBrandLoader(env.win)
  env.win.location.hash = '#/pages/index/index'
  env.ready('/pages/index/index')
  env.changeHash('#/pages/index/index'); env.advance(300)
  assert.equal(env.elements['sravx-brand-loader'].hidden, true)
  assert.equal(env.elements.app.inert, false)
})
test('only H5 presentation components declare readiness and cancel their image waits', () => {
  const home = readFileSync(new URL('../components/SravxOfficialH5.vue', import.meta.url), 'utf8')
  assert.match(home, /querySelector\('\.stage-product-pro img'\)/)
  assert.match(home, /this\.cancelHeroWait\?\.\(\)/)
  const showcase = readFileSync(new URL('../components/ScissorOrbitH5.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(showcase, /notifyBrandPageReady|showcase-loading|正在准备产品展示/)
  const entry = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.ok(entry.indexOf('<!--brand-loading-shell-->') < entry.indexOf('src="/main.js"'))
})

test('every welcome entry and unrelated route opens directly without hiding the app', () => {
  for (const hash of ['', '#/', '#/pages/welcome/index', '#/pages/welcome/index?from=menu', '#/pages/shop/index']) {
    const env = environment(hash)
    installBrandLoader(env.win)
    assert.equal(env.elements['sravx-brand-loader'].hidden, true)
    assert.equal(env.elements.app.inert, false)
    assert.equal(env.classes.size + env.timers.size, 0)
    env.ready('/pages/welcome/index')
    assert.equal(env.elements['sravx-brand-loader'].hidden, true)
  }
})

test('uni-app history navigation starts loading before the destination component or hash event', () => {
  const env = environment('#/')
  installBrandLoader(env.win)
  env.listeners.get('sravx:page-start')({ detail: { route: '/pages/index/index' } })
  assert.equal(env.elements.app.inert, true)
  assert.equal(env.elements['sravx-brand-loader'].hidden, false)
  env.win.location.hash = '#/pages/index/index' // replaceState deliberately emits no hashchange
  env.ready('/pages/index/index'); env.advance(300)
  assert.equal(env.elements.app.inert, false)
  assert.equal(env.elements['sravx-brand-loader'].hidden, true)
  const welcome = readFileSync(new URL('../pages/welcome/index.vue', import.meta.url), 'utf8')
  assert.ok(welcome.indexOf("notifyBrandPageStart('/pages/index/index')") < welcome.indexOf("uni.reLaunch({ url: '/pages/index/index' })"))
})
