// Browser/HTTP checks only; no login or business writes.
const assert = require('node:assert/strict')
const { chromium } = require(process.env.SRAVX_BROWSER_MODULE || 'playwright')
const base = process.env.SRAVX_WEB_TEST_URL || 'http://127.0.0.1:5181/'
;(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.SRAVX_BROWSER_EXECUTABLE })
  try {
    const page = await browser.newPage()
    const errors = [], icons = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => { if (/favicon\.ico|sravx-icon-v2/.test(response.url())) icons.push({ url: response.url(), status: response.status() }) })
    // Tab icons depend on the document head, not completion of every product photo.
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 })
    assert.equal(await page.locator('link[rel="icon"]').count(), 2)
    for (const [selector, mime] of [['link[type="image/x-icon"]', /image\//], ['link[type="image/png"]', /image\/png/], ['link[rel="apple-touch-icon"]', /image\/png/]]) {
      const url = await page.locator(selector).evaluate(link => link.href)
      const response = await page.evaluate(async url => {
        const result = await fetch(url, { credentials: 'omit' })
        await result.arrayBuffer()
        return { status: result.status, type: result.headers.get('content-type') }
      }, url)
      assert.equal(response.status, 200)
      assert.match(response.type, mime)
    }
    const decoded = await page.evaluate(async () => {
      const image = new Image(); image.src = document.querySelector('link[rel="icon"][type="image/png"]').href
      await image.decode()
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 32
      const context = canvas.getContext('2d'); context.drawImage(image, 0, 0)
      const pixels = context.getImageData(0, 0, 32, 32).data
      let dark = 0
      for (let index = 0; index < pixels.length; index += 4) if (pixels[index] < 100 && pixels[index + 1] < 100 && pixels[index + 2] < 100) dark++
      return { width: image.naturalWidth, height: image.naturalHeight, dark }
    })
    assert.equal(decoded.width, 32); assert.equal(decoded.height, 32); assert.ok(decoded.dark > 100)
    await page.goto(base + '#/pages/index/index')
    await page.locator('.stage-basic').waitFor()
    assert.match(await page.locator('.stage-product-pro img').getAttribute('src'), /original-v1\.png$/)
    assert.equal(await page.locator('link[rel="icon"]').count(), 2)
    await page.reload()
    await page.locator('.stage-basic').waitFor()
    assert.deepEqual(errors, [])
    console.log(JSON.stringify({ result: 'PASS favicon links, PNG decoding, ICO/PNG MIME, homepage/refresh and original product image retained', browserIconRequests: icons, pageErrors: 0 }))
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
