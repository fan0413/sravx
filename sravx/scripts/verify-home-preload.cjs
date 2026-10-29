// Local public-page checks only; never log in or submit business requests.
const assert = require('node:assert/strict')
const { chromium } = require(process.env.SRAVX_BROWSER_MODULE || 'playwright')
const base = process.env.SRAVX_WEB_TEST_URL || 'http://127.0.0.1:5181/'
const baseline = process.argv.includes('--baseline')
;(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.SRAVX_BROWSER_EXECUTABLE })
  const errors = []
  try {
    for (const width of [1440, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 500 })
      const page = await context.newPage()
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(base + '#/pages/index/index', { waitUntil: 'domcontentloaded' })
      await page.locator('.stage-pro img').evaluate(img => img.decode())
      const direct = await page.evaluate(() => performance.getEntriesByType('resource').filter(r => r.name.includes('/official/')).map(r => ({ path: new URL(r.name).pathname, initiator: r.initiatorType, start: Math.round(r.startTime), bytes: r.transferSize })))
      console.log(JSON.stringify({ width, route: 'home', resources: direct }))
      if (!baseline) {
        const hero = direct.filter(r => r.path.endsWith('/navy-curve-original-v1.png'))
        assert.equal(hero.length, 1, 'the preload must be reused by the visible image')
        assert.equal(hero[0].initiator, 'link')
        assert.ok(direct.every(r => !r.path.includes('/orbit/')), 'home must not preload unrelated showcase images')
      }
      await context.close()
    }
    if (!baseline) {
      const context = await browser.newContext()
      const page = await context.newPage()
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(base + '#/pages/welcome/index', { waitUntil: 'domcontentloaded' })
      await page.locator('.showcase-viewport.images-ready').waitFor()
      await page.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.endsWith('/navy-curve-original-v1.png')))
      const before = await page.evaluate(() => performance.getEntriesByType('resource').filter(r => r.name.endsWith('/navy-curve-original-v1.png')).length)
      assert.equal(before, 1)
      await page.locator('.showcase-catalog').click()
      await page.waitForURL(/#\/pages\/index\/index/)
      await page.locator('.stage-pro img').evaluate(img => img.decode())
      const entries = await page.evaluate(() => performance.getEntriesByType('resource').filter(r => r.name.endsWith('/navy-curve-original-v1.png')).map(r => ({ initiator: r.initiatorType, bytes: r.transferSize })))
      assert.ok(entries.length <= 2)
      assert.ok(entries.slice(1).every(r => r.bytes === 0), 'navigation must reuse the warmed image, not transfer it twice')
      console.log(JSON.stringify({ route: 'welcome-to-home', entries }))
      await context.close()
      const slow = await browser.newContext()
      await slow.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
      const slowPage = await slow.newPage()
      await slowPage.goto(base + '#/pages/welcome/index', { waitUntil: 'domcontentloaded' })
      await slowPage.locator('.showcase-viewport.images-ready').waitFor()
      await slowPage.waitForTimeout(3500)
      assert.equal(await slowPage.evaluate(() => performance.getEntriesByType('resource').filter(r => r.name.includes('/official/home/')).length), 0)
      console.log('Save-Data: no speculative homepage image download')
      await slow.close()
    }
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
