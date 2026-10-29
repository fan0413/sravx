import { homeMaterials } from './home-materials.mjs'
import { showcaseScissors } from './scissor-orbit.mjs'

// Shared with the generated head script; do not guess the route after Vue mounts.
export function firstImageForRoute(hash, mobile, images) {
  const route = hash.replace(/^#/, '').split('?')[0]
  if (route === '/pages/index/index') return images.home
  if (['', '/', '/pages/welcome/index'].includes(route)) return mobile ? images.mobile : images.desktop
  return null
}

// Inline a tiny classic script so image discovery does not wait for the Vue bundle.
// Asset URLs come from the same configurations as the visible images.
export function earlyImagePreloadScript(dev = false) {
  const prefix = dev ? '/public' : ''
  const images = {
    home: prefix + homeMaterials['navy-curve'].image,
    mobile: prefix + showcaseScissors[0].mobileImage,
    desktop: prefix + showcaseScissors[0].image
  }
  return `<script data-home-image-preload>(function(){var src=(${firstImageForRoute.toString()})(location.hash,matchMedia('(max-width: 700px)').matches,${JSON.stringify(images)});if(!src)return;var link=document.createElement('link');link.rel='preload';link.as='image';link.href=src;link.fetchPriority='high';document.head.appendChild(link)})()</script>`
}

// Warm only the next page's hero, after the showcase is ready. Never fetch all
// original PNGs speculatively or compete with a slow/metered connection.
export function createHomeImageWarmup(win, source) {
  let timer, idle, image, started = false, disposed = false
  const allowed = () => {
    const connection = win.navigator.connection
    return !disposed && !started && !win.document.hidden && !connection?.saveData && !['slow-2g', '2g', '3g'].includes(connection?.effectiveType)
  }
  const clearQueue = () => {
    win.clearTimeout(timer)
    if (idle !== undefined) win.cancelIdleCallback?.(idle)
    timer = idle = undefined
  }
  const start = () => {
    clearQueue()
    if (!allowed()) return
    started = true
    image = new win.Image()
    image.decoding = 'async'
    image.fetchPriority = 'low'
    image.src = source
  }
  return {
    schedule(intent = false) {
      if (!allowed()) return
      if (intent) { start(); return }
      if (timer !== undefined || idle !== undefined) return
      timer = win.setTimeout(() => {
        timer = undefined
        if (!allowed()) return
        // No idle timeout: optional work must not force its way onto a busy frame.
        if (win.requestIdleCallback) idle = win.requestIdleCallback(start)
        else start()
      }, 2000)
    },
    cancel() {
      disposed = true
      clearQueue()
      // An already-started image remains cacheable for the immediate navigation.
      image = undefined
    }
  }
}
