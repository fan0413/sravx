// Wait for real DOM images (including <picture> selection), without double downloads.
// Decode the collection before revealing it. A failed/slow file must not block entry.
export function waitForShowcaseImages(images, onReady, timeoutMs = 8000) {
  let cancelled = false, finished = false
  const pending = new Set(images)
  const failed = new Set()
  const cleanup = []
  const finish = () => {
    if (cancelled || finished || pending.size) return
    finished = true
    clearTimeout(timer)
    cleanup.forEach(remove => remove())
    onReady(failed)
  }
  const settle = (img, success) => {
    if (cancelled || finished || !pending.has(img)) return
    pending.delete(img)
    if (!success) failed.add(img)
    finish()
  }
  const timer = setTimeout(() => {
    pending.forEach(img => failed.add(img))
    pending.clear()
    finish()
  }, timeoutMs)
  for (const img of images) {
    let decoding = false
    const loaded = () => {
      if (decoding || cancelled || finished) return
      if (!img.naturalWidth) return settle(img, false)
      decoding = true
      Promise.resolve().then(() => img.decode?.()).then(
        () => settle(img, true), () => settle(img, false)
      )
    }
    const error = () => settle(img, false)
    img.addEventListener('load', loaded)
    img.addEventListener('error', error)
    cleanup.push(() => { img.removeEventListener('load', loaded); img.removeEventListener('error', error) })
    if (img.complete) loaded()
  }
  finish()
  return () => {
    cancelled = true
    clearTimeout(timer)
    cleanup.forEach(remove => remove())
  }
}
