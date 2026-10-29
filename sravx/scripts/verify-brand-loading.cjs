// Local Chrome checks only: no login, orders, payment, or production mutation.
const assert = require('node:assert/strict')
const { mkdirSync } = require('node:fs')
const { chromium } = require(process.env.SRAVX_BROWSER_MODULE || 'playwright')
const base = process.env.SRAVX_WEB_TEST_URL || 'http://127.0.0.1:5181/'
const output = process.env.SRAVX_BRAND_SCREENSHOTS || '../.local-backup/brand-loading-20261018'
;(async () => {
  mkdirSync(output, { recursive: true })
  const browser = await chromium.launch({ headless: true, executablePath: process.env.SRAVX_BROWSER_EXECUTABLE })
  const errors = [], writes = []
  const contexts = []
  function deferred() { let resolve; const promise = new Promise(done => { resolve = done }); return { promise, resolve } }
  async function fresh(options = {}) {
    const context = await browser.newContext(options)
    contexts.push(context)
    // Do not intercept Vite's /common/api/*.js source modules in dev.
    await context.route('**/api/v1/**', route => {
      if (route.request().method() !== 'GET') writes.push(route.request().method())
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"data":[]}' })
    })
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    return page
  }
  async function revealed(page) {
    await page.locator('#sravx-brand-loader').waitFor({ state: 'hidden', timeout: 11000 })
    assert.equal(await page.locator('#app').evaluate(el => el.inert), false)
  }
  try {
    for (const width of [1440, 390]) {
      const page = await fresh({ viewport: { width, height: 900 }, isMobile: width < 500 })
      const gate = deferred()
      await page.route('**/silver-straight-v1-*.webp', async route => { await gate.promise; await route.continue() })
      try {
        await page.goto(base, { waitUntil: 'domcontentloaded' })
        await page.locator('#showcase-title').waitFor({ state: 'attached' })
        assert.equal(await page.locator('#app').evaluate(el => el.inert), false)
        assert.equal(await page.locator('#sravx-brand-loader').isVisible(), false)
        assert.equal(await page.locator('.showcase-loading').count(), 0)
        assert.ok(await page.locator('.showcase-catalog').isVisible())
        await page.screenshot({ path: output + '/showcase-direct-' + width + '.png' })
      } finally { gate.resolve() }
      await revealed(page)
      await page.locator('.showcase-viewport.images-ready').waitFor()
      await page.screenshot({ path: output + '/ready-' + width + '.png' })
      assert.equal(await page.locator('.showcase-item').count(), 13)
      // Cached/warmer navigation must not leave the next page cloaked until timeout.
      await page.evaluate(() => {
        window.__brandStarts = 0
        addEventListener('sravx:page-start', () => { window.__brandStarts += 1 })
      })
      await page.locator('.showcase-catalog').click()
      await page.waitForURL(/#\/pages\/index\/index/, { waitUntil: 'domcontentloaded' })
      assert.ok(await page.evaluate(() => window.__brandStarts > 0), 'navigation intent must start the loader even without hashchange')
      await page.locator('.stage-product-pro img').waitFor({ state: 'attached' })
      await revealed(page)
      assert.ok(await page.locator('.stage-product-pro img').evaluate(el => el.complete && el.naturalWidth === 2048))
      await page.close()
    }
    for (const width of [1440, 390]) {
    const home = await fresh({ viewport: { width, height: 900 }, isMobile: width < 500 })
    const hero = deferred(), lower = deferred()
    await home.route('**/official/home/*', async route => {
      await (route.request().url().includes('/navy-curve-') ? hero.promise : lower.promise)
      await route.continue()
    })
    try {
      await home.goto(base + '#/pages/index/index', { waitUntil: 'domcontentloaded' })
      assert.equal(await home.locator('#app').evaluate(el => el.inert), true)
      const shell = home.locator('#sravx-brand-loader')
      const logo = shell.locator('img')
      await logo.evaluate(img => img.decode())
      assert.equal(await shell.innerText(), '')
      const ring = shell.locator('.brand-loading-ring')
      assert.equal(await ring.evaluate(el => getComputedStyle(el, '::after').animationName), 'sravx-brand-orbit')
      const imageBox = await logo.boundingBox(), ringBox = await ring.boundingBox()
      assert.ok(imageBox.x > ringBox.x && imageBox.y > ringBox.y && imageBox.y + imageBox.height < ringBox.y + ringBox.height)
      const rotation = await ring.evaluate(el => getComputedStyle(el, '::after').transform)
      await home.waitForTimeout(150)
      assert.notEqual(await ring.evaluate(el => getComputedStyle(el, '::after').transform), rotation)
      await home.screenshot({ path: output + '/home-ring-' + width + '.png' })
      await home.emulateMedia({ reducedMotion: 'reduce' })
      assert.equal(await ring.evaluate(el => getComputedStyle(el, '::after').animationName), 'none')
      hero.resolve()
      await revealed(home)
      assert.ok(await home.locator('.stage-product-pro img').evaluate(el => el.complete && el.naturalWidth === 2048))
      assert.equal(await home.locator('.stage-basic img').evaluate(el => el.complete), false, 'below-fold images must not block the page')
      await home.screenshot({ path: output + '/home-ready.png' })
    } finally { hero.resolve(); lower.resolve() }
    await home.close()
    }

    const skipped = await fresh()
    const skipGate = deferred()
    await skipped.route('**/navy-curve-original-v1.png', async route => { await skipGate.promise; await route.continue() })
    try {
      await skipped.goto(base + '#/pages/index/index', { waitUntil: 'domcontentloaded' })
      await skipped.locator('#sravx-loading-skip').click()
      await revealed(skipped)
      assert.equal(await skipped.locator('.stage-product-pro img').evaluate(el => el.complete), false)
      // Unrelated routes must stay interactive, not show the brand waiting screen.
      await skipped.evaluate(() => { location.hash = '#/pages/shop/index?series=basic' })
      // This scenario deliberately keeps the old hero response pending, so the
      // document's full load event need not fire after a same-document hash change.
      await skipped.waitForURL(/series=basic/, { waitUntil: 'domcontentloaded' })
      await revealed(skipped)
    } finally { skipGate.resolve() }
    await skipped.close()

    const timed = await fresh()
    const timeoutGate = deferred()
    await timed.route('**/navy-curve-original-v1.png', async route => { await timeoutGate.promise; await route.continue() })
    try {
      await timed.goto(base + '#/pages/index/index', { waitUntil: 'domcontentloaded' })
      await revealed(timed)
      assert.equal(await timed.locator('.stage-product-pro img').evaluate(el => el.complete), false)
    } finally { timeoutGate.resolve() }
    await timed.close()

    const broken = await fresh()
    // Dev serves /main.js and source modules; production serves hashed /assets/*.js.
    await broken.route('**/*', route => route.request().resourceType() === 'script' ? route.abort() : route.continue())
    await broken.goto(base + '#/pages/index/index', { waitUntil: 'domcontentloaded' })
    await broken.locator('#sravx-loading-retry').waitFor({ state: 'visible', timeout: 10000 })
    assert.equal(await broken.locator('#sravx-brand-loader').innerText(), '')
    assert.equal(await broken.locator('#sravx-loading-retry').getAttribute('aria-label'), '刷新重试')
    await broken.screenshot({ path: output + '/bundle-failure.png' })
    await broken.close()
    assert.deepEqual(errors, [])
    assert.deepEqual(writes, [])
    console.log('PASS showcase opens directly; home-only logo/ring with no visible text, 1440/390 rotation/reveal, cached entry→home, hero-only wait, reduced motion, skip, 8s timeout, icon retry and adjacent route; no business writes')
  } finally {
    for (const context of contexts) await context.close()
    await browser.close()
  }
})().catch(error => { console.error(error); process.exitCode = 1 })
