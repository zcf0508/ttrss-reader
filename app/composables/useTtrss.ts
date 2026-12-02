import { useLocalStorage } from '@vueuse/core'
import type { FeedCategory, FeedLite } from '~/utils/reader'
import { describeTtrssError, isNotLoggedInError, toList } from '~/utils/reader'

export interface ApiEnvelope<T = unknown> {
  status: number
  seq?: number
  content: T
  error?: string
}

interface ErrorContent {
  error?: string
}

function errorCodeOf(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null
  const record = payload as Record<string, unknown>
  const content = record.content
  if (content && typeof content === 'object') {
    const code = (content as ErrorContent).error
    if (typeof code === 'string' && code) return code
  }
  const outer = record.error
  return typeof outer === 'string' && outer ? outer : null
}

async function postJson(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  return await $fetch('/api/ttrss', { method: 'POST', body }) as Record<string, unknown>
}

export function useTtrss() {
  const sid = useLocalStorage<string>('ttrss:sid', '')
  const username = useLocalStorage<string>('ttrss:user', '')

  async function api<T = unknown>(op: string, params: Record<string, unknown> = {}): Promise<T> {
    const payload = await postJson({ op, sid: sid.value || undefined, ...params })

    if (isNotLoggedInError(payload)) {
      sid.value = ''
      throw new Error(describeTtrssError('NOT_LOGGED_IN'))
    }

    const code = errorCodeOf(payload)
    if (code) {
      if (code === 'NOT_LOGGED_IN') sid.value = ''
      throw new Error(describeTtrssError(code))
    }

    return (payload as { content?: T }).content as T
  }

  async function apiList<T>(op: string, params: Record<string, unknown> = {}, fallback: T[] = []): Promise<T[]> {
    const content = await api<unknown>(op, params)
    const list = toList<T>(content)
    if (list) return list
    if (content == null) return fallback
    throw new Error(`${op} 返回的数据不是列表`)
  }

  async function login(user: string, password: string): Promise<void> {
    const payload = await postJson({ op: 'login', user, password })
    const code = errorCodeOf(payload)
    if (code) throw new Error(describeTtrssError(code))

    const content = ((payload as { content?: { session_id?: string } }).content ?? {})
    const sessionId = content.session_id
    if (!sessionId) throw new Error('登录失败：服务器未返回会话')

    sid.value = sessionId
    username.value = user
  }

  function logout() {
    sid.value = ''
    username.value = ''
  }

  function getFeeds(): Promise<FeedLite[]> {
    return apiList<FeedLite>('getFeeds', { cat_id: -4, unread_only: false, include_nested: true })
  }

  function getCategories(): Promise<FeedCategory[]> {
    return apiList<FeedCategory>('getCategories', { unread_only: false })
  }

  function getHeadlines(feedId: number | string, options: { limit?: number; viewMode?: 'all_articles' | 'unread' | 'marked'; skip?: number } = {}): Promise<ArticleLite[]> {
    return apiList<ArticleLite>('getHeadlines', {
      feed_id: String(feedId),
      is_cat: false,
      limit: options.limit ?? 50,
      skip: options.skip ?? 0,
      show_excerpt: true,
      show_content: false,
      view_mode: options.viewMode ?? 'unread',
      include_attachments: true,
      sanitize: true,
    })
  }

  function getArticle(articleId: number | string): Promise<ArticleLite[]> {
    return apiList<ArticleLite>('getArticle', { article_id: String(articleId) })
  }

  function updateArticle(ids: Array<number | string>, field: 0 | 2, mode: 0 | 1 | 2 = 0) {
    return api<{ status: string; updated: number }>('updateArticle', {
      article_ids: ids.join(','),
      field,
      mode,
    })
  }

  function markRead(ids: Array<number | string>) {
    return updateArticle(ids, 2, 0)
  }

  function markUnread(ids: Array<number | string>) {
    return updateArticle(ids, 2, 1)
  }

  function toggleStarred(ids: Array<number | string>, starred: boolean) {
    return updateArticle(ids, 0, starred ? 1 : 0)
  }

  function catchupFeed(feedId: number | string) {
    return api<{ status: string }>('catchupFeed', { feed_id: String(feedId), is_cat: false })
  }

  function getUnread() {
    return api<{ unread: string }>('getUnread')
  }

  return {
    sid,
    username,
    api,
    apiList,
    login,
    logout,
    getFeeds,
    getCategories,
    getHeadlines,
    getArticle,
    updateArticle,
    markRead,
    markUnread,
    toggleStarred,
    catchupFeed,
    getUnread,
  }
}
