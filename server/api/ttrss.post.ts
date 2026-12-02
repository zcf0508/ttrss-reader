import { createError, readBody } from 'h3'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const base = String(config.ttrssBaseUrl || '').replace(/\/+$/, '')
  if (!base) {
    throw createError({ statusCode: 500, message: 'NUXT_TTRSS_BASE_URL 未配置' })
  }

  const body = await readBody(event)
  if (!body || typeof body !== 'object' || !body.op) {
    throw createError({ statusCode: 400, message: '缺少 op 参数' })
  }

  const upstreamUrl = `${base}/api/`
  try {
    return await $fetch(upstreamUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body,
      timeout: 30000,
    })
  } catch (error: any) {
    throw createError({
      statusCode: error?.response?.status ?? 502,
      message: error?.data?.message ?? error?.message ?? 'TTRSS 服务端请求失败',
    })
  }
})
