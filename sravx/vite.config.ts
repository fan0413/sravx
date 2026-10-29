import { defineConfig, type ProxyOptions } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import { CATALOG_PROXY_PREFIX, allowedCatalogRequest } from './common/catalog-transport.mjs'
import { earlyImagePreloadScript } from './common/home-image-preload.mjs'
import { readFileSync } from 'node:fs'
import { brandLoadingShell } from './common/brand-loading.mjs'

// Production uses /api on the site's origin. Preview mirrors the existing
// read-only dev proxy; it must not forward business writes or credentials.
const catalogProxy: ProxyOptions = {
  target: 'https://api.sravxpet.com', changeOrigin: true,
  rewrite: path => path.replace(/^\/sravx-catalog/, ''),
  bypass(req, res) {
    const url = req.url || ''
    const path = url.startsWith('/api/') ? CATALOG_PROXY_PREFIX + url : url
    if (!allowedCatalogRequest(path, req.method)) {
      res.statusCode = 403
      res.end('Only public catalog GET requests are allowed')
      return false
    }
  },
  configure(proxy) {
    proxy.on('proxyReq', request => {
      request.removeHeader('authorization')
      request.removeHeader('cookie')
    })
  }
}

export default defineConfig({
  plugins: [uni(), {
    name: 'route-image-preload',
    // Dev uses /public; production/preview must match the final image URL exactly.
    transformIndexHtml(html, context) {
      const logo = readFileSync(new URL('./public/sravx-loading-v2.png', import.meta.url)).toString('base64')
      const entry = context.server ? html.replace(/href="(\/sravx-icon-v2[^\"]+)"/g, 'href="/public$1"') : html
      return entry.replace('<!--route-image-preload-->', earlyImagePreloadScript(Boolean(context.server)))
        .replace('<!--brand-loading-shell-->', brandLoadingShell('data:image/png;base64,' + logo))
    }
  }],
  // Only the website uses curated showcase assets. Keep mini-program output unchanged.
  publicDir: process.env.UNI_PLATFORM === 'h5' ? 'public' : '__static__',
  preview: { proxy: { '/api': catalogProxy } },
  server: {
    proxy: {
      [CATALOG_PROXY_PREFIX]: catalogProxy
    }
  }
})
