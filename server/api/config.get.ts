export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event)
  const base = String(config.ttrssBaseUrl ?? '').replace(/\/+$/, '')

  let host = 'ttrss'
  try {
    host = new URL(base).host
  }
  catch {
    host = base || 'ttrss'
  }

  return { host }
})
