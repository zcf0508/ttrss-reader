export interface FeedLite {
  id: number | string
  title: string
  unread?: number | string
  is_cat?: boolean | number | string
  last_error?: string
  [key: string]: unknown
}

export interface ArticleLite {
  id: number | string
  title: string
  excerpt?: string
  content?: string
  updated?: number | string
  unread?: boolean | number | string
  marked?: boolean | number | string
  author?: string
  feed_title?: string
  feed_id?: number | string
  [key: string]: unknown
}

export interface FeedCategory {
  id: number | string
  title: string
  unread?: number | string
}

export interface FeedGroup {
  id: number
  title: string
  unread: number
  feeds: FeedLite[]
}

/**
 * 按 ttrss 的分类把订阅分组：分类顺序跟服务端一致，
 * 没有归属的进「未分类」排最后；空分组直接丢掉。
 */
export function groupFeedsByCategory(feeds: FeedLite[], categories: FeedCategory[]): FeedGroup[] {
  const titleById = new Map<number, string>()
  const orderById = new Map<number, number>()

  categories.forEach((category, index) => {
    const id = toNumber(category.id)
    if (id < 0) return
    titleById.set(id, String(category.title || '未分类'))
    orderById.set(id, index)
  })

  const buckets = new Map<number, FeedLite[]>()
  for (const feed of feeds) {
    if (feed.is_cat) continue
    const catId = toNumber(feed.cat_id as number | string | undefined)
    const bucket = buckets.get(catId)
    if (bucket) bucket.push(feed)
    else buckets.set(catId, [feed])
  }

  const groups: FeedGroup[] = []
  for (const [catId, list] of buckets) {
    if (!list.length) continue
    groups.push({
      id: catId,
      title: titleById.get(catId) ?? '未分类',
      unread: list.reduce((total, feed) => total + toNumber(feed.unread), 0),
      feeds: list,
    })
  }

  return groups.sort((a, b) => {
    const orderA = orderById.get(a.id) ?? Number.MAX_SAFE_INTEGER
    const orderB = orderById.get(b.id) ?? Number.MAX_SAFE_INTEGER
    return orderA - orderB || a.title.localeCompare(b.title)
  })
}

export function toNumber(value: number | string | boolean | undefined | null): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'string') {
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
  }
  return 0
}

export function parseTtRssTime(value: number | string | undefined | null): Date | null {
  if (value == null || value === '') return null
  if (typeof value === 'number') return new Date(value * 1000)
  const asNumber = Number(value)
  if (Number.isFinite(asNumber) && asNumber > 1e9 && asNumber < 1e11) return new Date(asNumber * 1000)
  const parsed = new Date(String(value).replace(' ', 'T'))
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function formatRelativeTime(date: Date | null, now: Date = new Date()): string {
  if (!date) return ''
  const diffSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000))
  if (diffSeconds < 60) return '刚刚'
  const minutes = Math.floor(diffSeconds / 60)
  if (minutes < 60) return `${minutes} 分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时前`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days} 天前`
  const pad = (v: number) => String(v).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function stripHtml(html: string | undefined | null): string {
  if (!html) return ''
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

export function makeExcerpt(html: string | undefined | null, max = 90): string {
  const text = stripHtml(html)
  if (text.length <= max) return text
  return `${text.slice(0, max).trimEnd()}…`
}

export function computeReadingProgress(scrollTop: number, documentHeight: number, viewportHeight: number): number {
  const maxScroll = documentHeight - viewportHeight
  if (maxScroll <= 0) return 0
  return Math.min(1, Math.max(0, scrollTop / maxScroll))
}

export function sortFeedsByUnread(feeds: FeedLite[]): FeedLite[] {
  return [...feeds].sort((a, b) => toNumber(b.unread) - toNumber(a.unread))
}

export function filterFeeds(feeds: FeedLite[], query: string): FeedLite[] {
  const q = query.trim().toLowerCase()
  if (!q) return feeds
  return feeds.filter(feed => String(feed.title).toLowerCase().includes(q))
}

export function feedTitle(feeds: FeedLite[], feedId: number | string): string {
  const found = feeds.find(feed => String(feed.id) === String(feedId))
  return found ? String(found.title) : '订阅源'
}

export function clampFontSize(value: number): number {
  const n = Number.isFinite(value) ? value : 16
  return Math.min(22, Math.max(14, Math.round(n)))
}

export function clampLineHeight(value: number): number {
  const n = Number.isFinite(value) ? value : 1.9
  return Math.min(2.2, Math.max(1.5, Math.round(n * 100) / 100))
}

export type ReaderFont = 'sans' | 'serif'
export type ReaderMeasure = 'narrow' | 'normal' | 'wide'
export type ReaderTone = 'paper' | 'sepia'

export function measureWidth(measure: ReaderMeasure): string {
  if (measure === 'narrow') return '34rem'
  if (measure === 'wide') return '46rem'
  return '40rem'
}

export function readerBodyStyle(options: {
  fontSize: number
  lineHeight: number
  measure: ReaderMeasure
  font: ReaderFont
}): Record<string, string> {
  return {
    fontSize: `${clampFontSize(options.fontSize)}px`,
    lineHeight: String(clampLineHeight(options.lineHeight)),
    maxWidth: measureWidth(options.measure),
    fontFamily: options.font === 'serif'
      ? '"Noto Serif SC", "Source Han Serif SC", Georgia, "Songti SC", serif'
      : '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  }
}

export function countReadableChars(html: string | undefined | null): number {
  return stripHtml(html).replace(/\s/g, '').length
}

/**
 * 只翻转列表里某一条的未读标记：条目不移除、顺序不变。
 * 找不到返回 null，调用方据此判断要不要写回。
 */
export function withUnreadFlag(list: ArticleLite[], articleId: number | string, unread: boolean): ArticleLite[] | null {
  const target = String(articleId)
  const index = list.findIndex(item => String(item.id) === target)
  if (index < 0) return null
  const current = list[index]
  if (!current) return null
  const next = list.slice()
  next[index] = { ...current, unread }
  return next
}

export function estimateReadingMinutes(html: string | undefined | null, charsPerMinute = 400): number {
  const chars = countReadableChars(html)
  if (chars <= 0) return 0
  return Math.max(1, Math.round(chars / charsPerMinute))
}

const BOOK_COLORS = [
  '#3f574f',
  '#6b4f3d',
  '#4a4f68',
  '#6d5840',
  '#4f5f5b',
  '#6a4a55',
  '#3f5666',
  '#586347',
]

export function bookColor(title: string): string {
  const code = [...String(title)].reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  return BOOK_COLORS[code % BOOK_COLORS.length] as string
}

export function isNotLoggedInError(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false
  const record = payload as Record<string, unknown>
  const content = record.content
  if (content && typeof content === 'object' && (content as Record<string, unknown>).error === 'NOT_LOGGED_IN') return true
  return record.error === 'NOT_LOGGED_IN'
}

export function describeTtrssError(code: string): string {
  switch (code) {
    case 'LOGIN_ERROR':
      return '用户名或密码不正确'
    case 'API_DISABLED':
      return '这个 TTRSS 账号没有开启 API 权限'
    case 'NOT_LOGGED_IN':
      return '登录已过期，请重新登录'
    case 'INCORRECT_USAGE':
      return '请求参数不被服务器接受'
    default:
      return `TTRSS 返回错误：${code}`
  }
}

export function toList<T>(value: unknown): T[] | null {
  return Array.isArray(value) ? (value as T[]) : null
}

export function findArticleIndex(list: ArticleLite[], articleId: number | string): number {
  return list.findIndex(item => String(item.id) === String(articleId))
}

export function loopNextId(list: ArticleLite[], currentId: number | string): string | null {
  if (!list.length) return null
  const index = findArticleIndex(list, currentId)
  if (index < 0) return String(list[0]?.id ?? '') || null
  return String(list[(index + 1) % list.length]?.id ?? '') || null
}

export function loopPrevId(list: ArticleLite[], currentId: number | string): string | null {
  if (!list.length) return null
  const index = findArticleIndex(list, currentId)
  if (index < 0) return String(list[list.length - 1]?.id ?? '') || null
  return String(list[(index - 1 + list.length) % list.length]?.id ?? '') || null
}

export function unreadTotal(feeds: FeedLite[]): number {
  return feeds.reduce((total, feed) => total + toNumber(feed.unread), 0)
}

export function withDecrementedUnread(feeds: FeedLite[], feedId: number | string): FeedLite[] {
  return feeds.map((feed) => {
    if (String(feed.id) !== String(feedId)) return feed
    return { ...feed, unread: Math.max(0, toNumber(feed.unread) - 1) }
  })
}
