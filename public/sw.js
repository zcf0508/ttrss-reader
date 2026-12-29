/* 慢读的 Service Worker：页面网络优先、4 秒超时回落缓存；
   指纹资源缓存优先；接口、视频、跨域请求一律不缓存。 */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev'
const SHELL_CACHE = `mandu-shell-${VERSION}`
const ASSET_CACHE = `mandu-assets-${VERSION}`
const NETWORK_TIMEOUT = 4000

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(
      keys
        .filter(key => key !== SHELL_CACHE && key !== ASSET_CACHE)
        .map(key => caches.delete(key)),
    )
    await self.clients.claim()
  })())
})

function isFingerprintedAsset(url) {
  return url.pathname.startsWith('/_nuxt/')
    || url.pathname.startsWith('/icons/')
    || url.pathname.startsWith('/tts/')
    || url.pathname === '/manifest.webmanifest'
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  // 跨域内容（RSS 图片、字体）不进缓存，避免把别人的图存到本地
  if (url.origin !== self.location.origin) return
  // 接口永远走网络，绝不缓存
  if (url.pathname.startsWith('/api/')) return
  // 视频分片与音视频请求不拦截
  if (request.headers.has('range')) return
  if (request.destination === 'video' || request.destination === 'audio') return

  if (isFingerprintedAsset(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE)
      const hit = await cache.match(request)
      if (hit) return hit
      const response = await fetch(request)
      if (response.ok) cache.put(request, response.clone())
      return response
    })())
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE)
      try {
        const response = await Promise.race([
          fetch(request),
          new Promise((_, reject) => {
            setTimeout(() => reject(new Error('network-timeout')), NETWORK_TIMEOUT)
          }),
        ])
        if (response && response.ok) cache.put(request, response.clone())
        return response
      }
      catch {
        const cached = await cache.match(request)
        if (cached) return cached
        const shell = await cache.match('/')
        if (shell) return shell
        return new Response('当前离线，网络恢复后刷新即可。', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      }
    })())
  }
})
