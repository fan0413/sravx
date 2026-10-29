// Homepage UI checks, local only. Never submit a login, order or payment.
const assert = require('node:assert/strict')
const { mkdirSync } = require('node:fs')
const { chromium } = require(process.env.SRAVX_BROWSER_MODULE || 'playwright')
const base = process.env.SRAVX_WEB_TEST_URL || 'http://127.0.0.1:5181/'
const output = process.env.SRAVX_HOME_SCREENSHOTS || '../.local-backup/homepage-20261015'
async function openHome(page) {
  await page.goto(base + '#/pages/index/index', { waitUntil: 'domcontentloaded' })
  // Keyboard focus is intentionally blocked until the loading shell releases the app.
  await page.locator('.site-page').waitFor({ state: 'visible' })
}
;(async () => {
  mkdirSync(output, { recursive: true })
  const browser = await chromium.launch({ headless: true, executablePath: process.env.SRAVX_BROWSER_EXECUTABLE })
  const errors = [], writes = []
  try {
    for (const width of [1440, 390, 320]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, isMobile: width < 500 })
      page.on('pageerror', error => errors.push(error.message))
      await page.route('**/api/v1/**', route => {
        if (route.request().method() !== 'GET') { writes.push(route.request().method()); return route.abort() }
        // This is a layout/navigation check, not a live catalog acceptance test.
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"data":[]}' })
      })
      await openHome(page)
      assert.equal(await page.locator('.stage-basic .stage-title').innerText(), 'SRAVX Basic')
      assert.equal(await page.locator('.pro-word').count(), 0)
      const buttonStyle = await page.locator('.series-master .card-link').evaluate(el => ({ border: getComputedStyle(el).borderTopWidth, background: getComputedStyle(el).backgroundColor }))
      assert.deepEqual(buttonStyle, { border: '0px', background: 'rgba(0, 0, 0, 0)' })
      assert.doesNotMatch(await page.locator('.site-page').innerText(), /SRAVX Air|SRAVX AIR/)
      for (const section of ['.stage-pro', '.stage-basic', '.series-master', '.series-support']) {
        await page.locator(section).scrollIntoViewIfNeeded()
        await page.waitForTimeout(800)
        const image = page.locator(section + ' img').first()
        await image.evaluate(img => img.decode())
        assert.ok(await image.evaluate(img => img.complete && img.naturalWidth > 0))
        assert.match(await image.getAttribute('src'), /-original-v1\.png$/)
        assert.deepEqual(await image.evaluate(img => [img.naturalWidth, img.naturalHeight]), [2048, 2048])
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (width > 760) {
        const positions = await page.locator('.stage-pro .stage-copy, .stage-pro .stage-visual').evaluateAll(elements => elements.map(el => { const rect = el.getBoundingClientRect(); return { left: rect.left, right: rect.right } }))
        assert.ok(positions[0].right < positions[1].left)
      } else {
        const positions = await page.locator('.stage-basic .stage-copy, .stage-basic .stage-visual').evaluateAll(elements => elements.map(el => { const rect = el.getBoundingClientRect(); return { top: rect.top, bottom: rect.bottom } }))
        assert.ok(positions[0].bottom < positions[1].top)
      }
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: output + '/verified-' + width + '.png', fullPage: true })
      for (const [selector, series] of [['.stage-pro .button-primary', 'pro'], ['.stage-basic .button-primary', 'basic'], ['.series-master .card-link', 'master']]) {
        if (series === 'basic') {
          await page.locator(selector).scrollIntoViewIfNeeded()
          await page.locator(selector).focus()
          await page.keyboard.press('Enter')
        } else await page.locator(selector).click()
        await page.waitForURL(new RegExp('series=' + series), { waitUntil: 'domcontentloaded' })
        await page.locator('.h5-shop-head').waitFor({ state: 'visible' })
        // Let uni-app's scroll-view/resize observers finish before forcing a document reload.
        await page.waitForTimeout(300)
        await openHome(page)
      }
      await page.locator('.series-support .card-link').click()
      await page.waitForURL(/#\/pages\/shop\/index$/, { waitUntil: 'domcontentloaded' })
      await page.locator('.h5-shop-head').waitFor({ state: 'visible' })
      await page.waitForTimeout(300)
      await openHome(page)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.locator('.stage-basic').waitFor()
      // The welcome carousel remains a separate surface.
      await page.goto(base + '#/pages/welcome/index', { waitUntil: 'domcontentloaded' })
      await page.locator('.showcase-viewport.images-ready').waitFor()
      assert.equal(await page.locator('.showcase-item').count(), 13)
      assert.equal(await page.locator('.showcase-play').count(), 0)
      await page.close()
    }
    assert.deepEqual(errors, []); assert.deepEqual(writes, [])
    console.log('PASS homepage Basic branding, transparent assets, normal reveal motion, 1440/390/320 layout, Pro/Basic/Master/catalog navigation, refresh and welcome isolation; no business writes')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
