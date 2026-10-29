// This function is also serialized into index.html. Keep it self-contained so
// the white loading shell can work before Vue (and even if the app bundle fails).
export function installBrandLoader(win) {
  const doc = win.document
  const shell = doc.getElementById('sravx-brand-loader')
  const root = doc.getElementById('app')
  const skip = doc.getElementById('sravx-loading-skip')
  const retry = doc.getElementById('sravx-loading-retry')
  let route, deadline, fadeTimer, previousInert = root.inert
  const canonical = hash => {
    const path = hash.replace(/^#/, '').split('?')[0]
    return path === '/pages/index/index' ? path : null
  }
  const clearTimers = () => {
    win.clearTimeout(deadline); win.clearTimeout(fadeTimer)
  }
  const close = () => {
    clearTimers()
    root.inert = previousInert
    doc.documentElement.classList.remove('sravx-brand-loading')
    shell.setAttribute('aria-busy', 'false')
    shell.inert = true
    shell.dataset.state = 'ready'
    fadeTimer = win.setTimeout(() => { shell.hidden = true }, win.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300)
  }
  const begin = hint => {
    const next = hint === '/pages/index/index' ? hint : canonical(win.location.hash)
    // Ignore duplicate mount/hash notifications; a late bundle must not restart
    // an already-expired eight-second wait on the same route.
    if (next === route) return
    close()
    route = next
    if (!next) { win.clearTimeout(fadeTimer); shell.hidden = true; return }
    win.clearTimeout(fadeTimer)
    previousInert = root.inert
    root.inert = true
    shell.hidden = false
    shell.inert = false
    shell.dataset.state = 'loading'
    shell.setAttribute('aria-busy', 'true')
    skip.hidden = false; retry.hidden = true
    shell.setAttribute('aria-label', '首页加载中，点击品牌标识或按Escape跳过等待')
    doc.documentElement.classList.add('sravx-brand-loading')
    deadline = win.setTimeout(() => {
      close()
      if (!doc.querySelector('.official')) {
        // If JavaScript itself failed, show a useful retry instead of an empty screen.
        win.clearTimeout(fadeTimer)
        shell.hidden = false
        shell.inert = false
        shell.dataset.state = 'error'
        shell.setAttribute('aria-label', '首页加载暂未完成，点击刷新按钮重试')
        retry.hidden = false
      }
    }, 8000)
  }
  const ready = event => {
    if (event.detail?.route !== canonical(win.location.hash)) return
    // A cached page can mount before the browser delivers hashchange.
    begin()
    close()
  }
  const reload = () => win.location.reload()
  // uni-app can use history.replaceState, which does not emit hashchange.
  const start = event => { if (event.detail?.route === '/pages/index/index') begin(event.detail.route) }
  const onKey = event => { if (event.key === 'Escape' && !shell.hidden) close() }
  skip.addEventListener('click', close)
  retry.addEventListener('click', reload)
  win.addEventListener('hashchange', begin)
  win.addEventListener('sravx:page-ready', ready)
  win.addEventListener('sravx:page-start', start)
  win.addEventListener('keydown', onKey)
  begin()
  return () => {
    close(); clearTimers(); shell.hidden = true
    skip.removeEventListener('click', close); retry.removeEventListener('click', reload)
    win.removeEventListener('hashchange', begin); win.removeEventListener('sravx:page-ready', ready)
    win.removeEventListener('sravx:page-start', start)
    win.removeEventListener('keydown', onKey)
  }
}

// Only H5 presentation components emit this, after real DOM images are decoded.
export function notifyBrandPageReady(route) {
  window.dispatchEvent(new CustomEvent('sravx:page-ready', { detail: { route } }))
}

export function notifyBrandPageStart(route) {
  window.dispatchEvent(new CustomEvent('sravx:page-start', { detail: { route } }))
}

export function brandLoadingShell(logoDataUrl) {
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(logoDataUrl)) throw new Error('Expected a local inline PNG logo')
  return `<style>
html.sravx-brand-loading,html.sravx-brand-loading body{overflow:hidden!important;background:#fff!important}
#app{transition:opacity .3s ease}html.sravx-brand-loading #app{opacity:0;visibility:hidden}
#sravx-brand-loader{position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;background:#fff;color:#151719;font-family:"SF Pro Display","PingFang SC","Microsoft YaHei",sans-serif;opacity:1;transition:opacity .3s ease}
#sravx-brand-loader[hidden]{display:none}#sravx-brand-loader[data-state="ready"]{opacity:0;pointer-events:none}
#sravx-brand-loader .brand-loading-visual{position:relative;display:flex;align-items:center;justify-content:center;width:184px;height:184px}
#sravx-brand-loader .brand-loading-ring{position:absolute;inset:0;box-sizing:border-box;border:1px solid #e5e5e7;border-radius:50%;pointer-events:none}
#sravx-brand-loader .brand-loading-ring::after{position:absolute;inset:-1px;box-sizing:border-box;content:'';border:2px solid transparent;border-top-color:#151719;border-radius:50%;animation:sravx-brand-orbit 1.3s linear infinite}
#sravx-brand-loader img{display:block;width:88px;height:auto;opacity:.85}
#sravx-brand-loader button{appearance:none;display:flex;align-items:center;justify-content:center;padding:0;margin:0;border:0;border-radius:0;background:none;color:#6e6e73;cursor:pointer}
#sravx-loading-skip{position:relative;z-index:1}#sravx-loading-retry{position:absolute;top:calc(50% + 116px);left:calc(50% - 22px);width:44px;height:44px}
#sravx-loading-retry svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
#sravx-brand-loader[data-state="error"] .brand-loading-ring::after{animation:none}
#sravx-brand-loader button[hidden]{display:none}#sravx-brand-loader button:focus-visible{outline:2px solid #0071e3;outline-offset:4px}
@keyframes sravx-brand-orbit{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){#app,#sravx-brand-loader{transition:none}#sravx-brand-loader .brand-loading-ring::after{animation:none}}
</style><div id="sravx-brand-loader" hidden data-state="loading" role="status" aria-label="首页加载中" aria-live="polite" aria-busy="false"><div class="brand-loading-visual"><span class="brand-loading-ring" aria-hidden="true"></span><button id="sravx-loading-skip" type="button" aria-label="跳过等待"><img src="${logoDataUrl}" width="240" height="318" alt="Sravx" decoding="sync"></button></div><button id="sravx-loading-retry" type="button" aria-label="刷新重试" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17a8 8 0 1 0 1-10"/></svg></button></div><script data-brand-loading>(${installBrandLoader.toString()})(window)</script><noscript><p>请启用 JavaScript 后浏览官网。</p></noscript>`
}
