import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const asset = path => readFileSync(new URL('../public/' + path, import.meta.url))
test('site declares company tab and touch icons with explicit image formats', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /rel="icon" type="image\/x-icon" href="\/sravx-icon-v2\.ico"/)
  assert.match(html, /rel="icon" type="image\/png" sizes="32x32" href="\/sravx-icon-v2-32\.png"/)
  assert.match(html, /rel="apple-touch-icon" sizes="180x180"/)
})
test('PNG icons and every ICO frame have the declared dimensions and valid offsets', () => {
  for (const size of [32, 180]) {
    const png = asset(`sravx-icon-v2-${size}.png`)
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    assert.equal(png.readUInt32BE(16), size); assert.equal(png.readUInt32BE(20), size)
  }
  const ico = asset('sravx-icon-v2.ico')
  assert.deepEqual(asset('favicon.ico'), ico)
  assert.equal(ico.readUInt16LE(0), 0); assert.equal(ico.readUInt16LE(2), 1); assert.equal(ico.readUInt16LE(4), 3)
  let end = 6 + 3 * 16
  for (const [index, size] of [16, 32, 48].entries()) {
    const entry = 6 + index * 16, length = ico.readUInt32LE(entry + 8), offset = ico.readUInt32LE(entry + 12)
    assert.equal(ico[entry], size); assert.equal(ico[entry + 1], size)
    assert.equal(offset, end)
    const png = ico.subarray(offset, offset + length)
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    assert.equal(png.readUInt32BE(16), size); assert.equal(png.readUInt32BE(20), size)
    end = offset + length
  }
  assert.equal(end, ico.length)
})
