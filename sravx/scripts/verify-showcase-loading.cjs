// Local, unauthenticated checks: no server data or business actions are needed.
const assert = require('node:assert/strict')
const { mkdirSync, writeFileSync } = require('node:fs')
const { chromium } = require(process.env.SRAVX_BROWSER_MODULE || 'playwright')
const base = process.env.SRAVX_WEB_TEST_URL || 'http://127.0.0.1:5181/'
const output = process.env.SRAVX_ORBIT_SCREENSHOTS || '../.local-backup/orbit-preview/materials-20261015'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

;(async () => {
  mkdirSync(output, { recursive: true })
  const count = (await import('../common/scissor-orbit.mjs')).showcaseScissors.length
  const browser = await chromium.launch({ headless: true, executablePath: process.env.SRAVX_BROWSER_EXECUTABLE })
  const errors = []
  const results = {}
  try {
    for (const mobile of [false, true]) {
      const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1050 }, isMobile: mobile, hasTouch: mobile })
      page.on('pageerror', error => errors.push(error.message))
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Network.enable')
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
      // Fixed 200 kB/s and 150 ms latency, matching the old-build local baseline.
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 100000 })
      await page.goto(base, { waitUntil: 'domcontentloaded' })
      await page.locator('.showcase-viewport.images-ready').waitFor()
      results[mobile ? 'mobile' : 'desktop'] = await page.evaluate(() => ({
        groupReadyMs: performance.now(),
        resources: performance.getEntriesByType('resource').filter(item => item.name.includes('/official/orbit/')).map(item => ({ file: item.name.split('/').pop(), bytes: item.encodedBodySize, finishedMs: item.responseEnd })),
        images: [...document.querySelectorAll('.showcase-item img')].map(img => ({ src: img.currentSrc, height: img.naturalHeight }))
      }))
      const sample = results[mobile ? 'mobile' : 'desktop']
      assert.equal(sample.resources.length, count, 'preload must reuse the selected image, not download both sizes')
      assert.ok(sample.images.every(img => img.height === (mobile ? 480 : 900)))
      await page.waitForTimeout(800)
      await page.screenshot({ path: output + (mobile ? '/loading-mobile.png' : '/loading-desktop.png'), fullPage: true })
      await page.close()
    }

    // Delay one file: other tools must not appear one by one or start autoplay.
    const delayed = await browser.newPage({ viewport: { width: 1440, height: 1050 } })
    await delayed.route('**/rainbow-texture-v1-900.webp', async route => { await sleep(5400); await route.continue() })
    await delayed.goto(base, { waitUntil: 'domcontentloaded' })
    await delayed.locator('.showcase-viewport[aria-busy="true"]').waitFor()
    assert.equal(await delayed.locator('.showcase-loading').count(), 0)
    await delayed.waitForTimeout(4700)
    assert.equal(await delayed.locator('.showcase-info h1').innerText(), '银色直剪')
    assert.ok(await delayed.locator('.showcase-item').evaluateAll(items => items.every(item => getComputedStyle(item).visibility === 'hidden')))
    await delayed.locator('.showcase-viewport.images-ready').waitFor()
    assert.equal(await delayed.locator('.showcase-image-error').count(), 0)
    await delayed.close()
    results.staggered = 'whole group reveal; no autoplay while loading'

    const broken = await browser.newPage()
    let fail = true
    await broken.route('**/gold-straight-v1-900.webp*', route => fail ? route.abort() : route.continue())
    await broken.goto(base)
    await broken.locator('.showcase-viewport.images-ready').waitFor()
    assert.equal(await broken.locator('.showcase-image-error').count(), 1)
    fail = false
    await broken.getByRole('button', { name: '重新加载图片' }).click()
    await broken.locator('.showcase-viewport.images-ready').waitFor()
    assert.equal(await broken.locator('.showcase-image-error').count(), 0)
    await broken.close()
    results.failure = 'placeholder and retry recover'

    const stalled = await browser.newPage()
    await stalled.route('**/rainbow-texture-v1-900.webp', () => {})
    await stalled.goto(base, { waitUntil: 'domcontentloaded' })
    await stalled.locator('.showcase-viewport.images-ready').waitFor({ timeout: 12000 })
    assert.equal(await stalled.locator('.showcase-image-error').count(), 1)
    await stalled.getByRole('button', { name: '进入官网', exact: false }).click()
    await stalled.locator('.stage-product-pro').waitFor()
    await stalled.close()
    results.timeout = 'bounded wait; catalog entry remains usable'

    const leaving = await browser.newPage()
    leaving.on('pageerror', error => errors.push(error.message))
    await leaving.route('**/rainbow-texture-v1-900.webp', async route => { await sleep(1500); await route.continue().catch(() => {}) })
    await leaving.goto(base, { waitUntil: 'domcontentloaded' })
    await leaving.getByRole('button', { name: '进入官网', exact: false }).click()
    await leaving.locator('.stage-product-pro').waitFor()
    await leaving.waitForTimeout(1600)
    await leaving.close()
    results.unmount = 'leaving during loading does not call an unmounted component'
    assert.deepEqual(errors, [])
    writeFileSync(output + '/loading-results.json', JSON.stringify(results, null, 2) + '\n')
    console.log(JSON.stringify(results))
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
