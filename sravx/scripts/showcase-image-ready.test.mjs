import test from 'node:test'
import assert from 'node:assert/strict'
import { waitForShowcaseImages } from '../common/showcase-image-ready.mjs'

class TestImage extends EventTarget {
  complete = false
  naturalWidth = 0
  decode = () => Promise.resolve()
  load() { this.complete = true; this.naturalWidth = 300; this.dispatchEvent(new Event('load')) }
  fail() { this.complete = true; this.dispatchEvent(new Event('error')) }
}
const tick = () => new Promise(resolve => setTimeout(resolve, 0))

test('group stays hidden until all selected images finish decoding, not just downloading', async () => {
  const first = new TestImage(), second = new TestImage()
  let decode, calls = 0
  second.decode = () => new Promise(resolve => { decode = resolve })
  const cancel = waitForShowcaseImages([first, second], failed => { calls++; assert.equal(failed.size, 0) })
  first.load(); second.load()
  await tick(); assert.equal(calls, 0)
  decode(); await tick(); assert.equal(calls, 1)
  first.load(); await tick(); assert.equal(calls, 1)
  cancel()
})

test('cached images and broken images settle without waiting for a missed load event', async () => {
  const cached = new TestImage(), broken = new TestImage()
  cached.complete = true; cached.naturalWidth = 300; broken.complete = true
  let failed
  waitForShowcaseImages([cached, broken], result => { failed = result })
  await tick(); assert.deepEqual([...failed], [broken])
})

test('HTTP/decode errors produce placeholders while successful tools can still show', async () => {
  const httpError = new TestImage(), decodeError = new TestImage(), good = new TestImage()
  decodeError.decode = () => Promise.reject(new Error('decode failed'))
  let failed
  waitForShowcaseImages([httpError, decodeError, good], result => { failed = result })
  httpError.fail(); decodeError.load(); good.load()
  await tick(); assert.equal(failed.size, 2); assert.ok(!failed.has(good))
})

test('a stalled image has a bounded wait; late events cannot change the settled group', async () => {
  const slow = new TestImage()
  let calls = 0
  waitForShowcaseImages([slow], failed => { calls++; assert.ok(failed.has(slow)) }, 15)
  await new Promise(resolve => setTimeout(resolve, 30))
  slow.load(); await tick(); assert.equal(calls, 1)
})

test('unmount cancels pending decode, listeners and timeout callbacks', async () => {
  const img = new TestImage()
  let calls = 0, decode
  img.decode = () => new Promise(resolve => { decode = resolve })
  const cancel = waitForShowcaseImages([img], () => calls++, 15)
  img.load(); await tick(); cancel(); decode()
  await new Promise(resolve => setTimeout(resolve, 30))
  img.fail(); assert.equal(calls, 0)
})
