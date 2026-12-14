// Horizontal intent must be clear; vertical scrolling, taps and pinch remain native.
export function horizontalSwipeStep(dx, dy, threshold = 40) {
  return Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? 1 : -1) : 0
}

const bindings = new WeakMap()
const swipeBindings = new WeakMap()
export const swipeGallery = {
  mounted(el, binding) {
    const state = { value: binding.value, start: null }
    const finish = event => {
      if (event.type === 'lostpointercapture' && event.target !== el) return
      if (!state.start || state.start.id !== event.pointerId) return
      const start = state.start; state.start = null; el.classList.remove('is-gallery-swiping')
      if (el.hasPointerCapture(start.id)) el.releasePointerCapture(start.id)
      if (event.type === 'pointerup' && state.value.enabled) {
        const step = horizontalSwipeStep(event.clientX - start.x, event.clientY - start.y)
        if (step) state.value.onSwipe(step)
      }
    }
    const down = event => {
      if (!state.value.enabled || !event.isPrimary || event.button !== 0) return
      state.start = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false }
    }
    const move = event => {
      const start = state.start
      if (!start || start.id !== event.pointerId) return
      const dx = event.clientX - start.x, dy = event.clientY - start.y
      if (!start.dragging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        start.dragging = true; el.classList.add('is-gallery-swiping'); el.setPointerCapture(start.id)
      }
      if (start.dragging && event.cancelable) event.preventDefault()
    }
    const key = event => {
      if (!state.value.enabled || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      event.preventDefault(); state.value.onSwipe(event.key === 'ArrowRight' ? 1 : -1)
    }
    const nativeDrag = event => event.preventDefault()
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('keydown', key); el.addEventListener('dragstart', nativeDrag)
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, finish)
    state.cleanup = () => {
      if (state.start && el.hasPointerCapture(state.start.id)) el.releasePointerCapture(state.start.id)
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('keydown', key); el.removeEventListener('dragstart', nativeDrag)
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.removeEventListener(type, finish)
    }
    swipeBindings.set(el, state)
  },
  updated(el, binding) { const state = swipeBindings.get(el); if (state) state.value = binding.value },
  beforeUnmount(el) { swipeBindings.get(el)?.cleanup(); swipeBindings.delete(el) }
}
export const dragScroll = {
  mounted(el) {
    let start = null, suppressClick = false
    const down = event => {
      if (event.isPrimary) suppressClick = false
      if (event.pointerType !== 'mouse' || event.button !== 0 || !event.isPrimary || el.scrollWidth <= el.clientWidth) return
      start = { id: event.pointerId, x: event.clientX, y: event.clientY, left: el.scrollLeft, dragging: false }
    }
    const move = event => {
      if (!start || event.pointerId !== start.id) return
      const dx = event.clientX - start.x, dy = event.clientY - start.y
      if (!start.dragging) {
        if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy) * 1.2) return
        start.dragging = true; suppressClick = true
        el.classList.add('is-scroll-dragging'); el.setPointerCapture(event.pointerId)
      }
      if (event.cancelable) event.preventDefault()
      el.scrollLeft = start.left - dx
    }
    const finish = event => {
      if (event.type === 'lostpointercapture' && event.target !== el) return
      if (!start || start.id !== event.pointerId) return
      const id = start.id; start = null; el.classList.remove('is-scroll-dragging')
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
    }
    const click = event => { if (suppressClick && event.detail !== 0) { event.preventDefault(); event.stopImmediatePropagation() } }
    const nativeDrag = event => event.preventDefault()
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move)
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, finish)
    el.addEventListener('click', click, true); el.addEventListener('dragstart', nativeDrag)
    bindings.set(el, () => {
      if (start && el.hasPointerCapture(start.id)) el.releasePointerCapture(start.id)
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move)
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.removeEventListener(type, finish)
      el.removeEventListener('click', click, true); el.removeEventListener('dragstart', nativeDrag)
    })
  },
  beforeUnmount(el) { bindings.get(el)?.(); bindings.delete(el) }
}
