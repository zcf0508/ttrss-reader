export default defineNuxtPlugin(() => {
  if (import.meta.dev) return
  if (!('serviceWorker' in navigator)) return

  const buildId = String(useRuntimeConfig().public.buildId ?? 'dev')

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`/sw.js?v=${buildId}`, { scope: '/' })
      .catch(() => {
        // 注册失败不影响正常使用
      })
  })
})
