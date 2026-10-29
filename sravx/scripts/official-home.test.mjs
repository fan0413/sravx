import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { homeMaterials } from '../common/home-materials.mjs'

const source = readFileSync(new URL('../components/SravxOfficialH5.vue', import.meta.url), 'utf8')
test('home uses Basic branding, correct series destinations and no giant background text', () => {
  assert.match(source, /SRAVX BASIC SERIES/)
  assert.match(source, /SRAVX Basic/)
  assert.doesNotMatch(source, /SRAVX Air|SRAVX AIR|stage-air|pro-word/)
  for (const series of ['pro', 'basic', 'master']) assert.ok(source.includes(`goSeries('${series}')`))
})
test('home reveals layout wrappers instead of overwriting product positioning', () => {
  assert.match(source, /class="stage-visual reveal-ready"/)
  assert.doesNotMatch(source, /class="stage-product[^\"]*reveal-ready/)
  assert.match(source, /\.official \.stage-product\{[^}]*position:static/)
  assert.match(source, /\.official \.stage-inner\{[^}]*grid-template-columns:1fr 1fr/)
  assert.match(source, /\.official \.stage-copy\{[^}]*grid-column:1!important/)
})
test('home preserves original PNG resolution and hashes, without replacing server catalog goods', () => {
  for (const material of Object.values(homeMaterials)) {
    const png = readFileSync(new URL('../public' + material.image, import.meta.url))
    assert.match(material.image, /-original-v1\.png$/)
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    assert.equal(png.readUInt32BE(16), 2048)
    assert.equal(png.readUInt32BE(20), 2048)
    assert.equal(png[25], 6, 'RGBA PNG retains a real alpha channel')
    assert.equal(createHash('sha256').update(png).digest('hex'), material.sha256)
  }
  assert.match(source, /homeMaterials\[id\]\.image/)
  assert.doesNotMatch(source, /showcaseScissors|\.webp/)
  assert.doesNotMatch(source, /thinningImage|heroImage|callFunction|createOrder|uni\.request/)
  assert.match(source, /实际型号以商品页为准/)
  assert.match(source, /homeImage\('accessories'\)/)
  const entry = readFileSync(new URL('../pages/index/index.vue', import.meta.url), 'utf8')
  assert.match(entry, /\/\/ #ifdef H5\s+import SravxOfficialH5[^\n]+\s+\/\/ #endif/)
  assert.match(entry, /\/\/ #ifdef H5\s+SravxOfficialH5,\s+\/\/ #endif/)
})
