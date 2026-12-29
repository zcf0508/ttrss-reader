import { defineNuxtConfig } from 'nuxt/config'

// 允许把构建产物写到独立目录（NUXT_BUILD_DIR=.nuxt-verify），
// 这样在 dev 服务器运行时做验证构建不会重写它正在用的 .nuxt。
const buildDir = process.env.NUXT_BUILD_DIR

export default defineNuxtConfig({
  ...(buildDir ? { buildDir } : {}),
  compatibilityDate: '2025-09-01',
  devtools: { enabled: false },
  modules: [
    '@unocss/nuxt', 
    '@vueuse/nuxt',
    ['unplugin-https-reverse-proxy/nuxt', {
      target: 'local.ttrss-reader.huali.cafe',
      https: true,
    }]
  ],
  vite: {
    server: {
      allowedHosts: ['local.ttrss-reader.huali.cafe'],
    },
  },
  css: [
    '@unocss/reset/tailwind.css',
    '~/assets/css/vars.css',
    '~/assets/css/main.css',
  ],
  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: '慢读',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: '把你自己的 TTRSS 订阅变成一座安静的书架。' },
        { name: 'theme-color', content: '#fafaf9', media: '(prefers-color-scheme: light)' },
        { name: 'theme-color', content: '#121212', media: '(prefers-color-scheme: dark)' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: '慢读' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/icons/icon-192.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/icons/apple-touch-icon.png' },
      ],
    },
  },
  runtimeConfig: {
    ttrssBaseUrl: process.env.NUXT_TTRSS_BASE_URL ?? 'https://ttrss.huali.cafe',
    public: {
      // 每次构建生成新的缓存版本号，Service Worker 据此丢弃旧缓存
      buildId: Date.now().toString(36),
    },
  },
  routeRules: {
    // 朗读资源路径带版本号且内容固定，浏览器按 immutable 缓存一年，不必每次协商
    '/tts/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
  },
})
