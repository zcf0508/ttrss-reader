import { describe, expect, it } from 'vitest'
import {
  bookColor,
  clampFontSize,
  clampLineHeight,
  computeReadingProgress,
  countReadableChars,
  describeTtrssError,
  estimateReadingMinutes,
  filterFeeds,
  findArticleIndex,
  formatRelativeTime,
  groupFeedsByCategory,
  isNotLoggedInError,
  loopNextId,
  loopPrevId,
  makeExcerpt,
  measureWidth,
  parseTtRssTime,
  readerBodyStyle,
  sortFeedsByUnread,
  stripHtml,
  toList,
  toNumber,
  unreadTotal,
  withDecrementedUnread,
  withUnreadFlag,
} from '../app/utils/reader'

describe('toNumber', () => {
  it('Given ttrss numeric shapes, When converted, Then returns finite numbers', () => {
    expect(toNumber('3')).toBe(3)
    expect(toNumber(2)).toBe(2)
    expect(toNumber(true)).toBe(1)
    expect(toNumber(false)).toBe(0)
    expect(toNumber('oops')).toBe(0)
    expect(toNumber(undefined)).toBe(0)
    expect(toNumber(Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe('time handling', () => {
  it('Given unix timestamp in seconds, When parsed, Then returns a Date', () => {
    const date = parseTtRssTime(1700000000)
    expect(date?.getTime()).toBe(1700000000 * 1000)
  })

  it('Given missing timestamp, When parsed, Then returns null', () => {
    expect(parseTtRssTime('')).toBeNull()
    expect(parseTtRssTime(undefined)).toBeNull()
  })

  it('Given recent time, When formatted, Then shows Chinese relative labels', () => {
    const now = new Date('2026-11-30T12:00:00')
    expect(formatRelativeTime(new Date('2026-11-30T11:59:30'), now)).toBe('刚刚')
    expect(formatRelativeTime(new Date('2026-11-30T11:30:00'), now)).toBe('30 分钟前')
    expect(formatRelativeTime(new Date('2026-11-30T09:00:00'), now)).toBe('3 小时前')
    expect(formatRelativeTime(null, now)).toBe('')
  })
})

describe('article text', () => {
  it('Given article html, When stripped, Then tags, scripts and entities are removed', () => {
    expect(stripHtml('<p>你好&nbsp;<b>读者</b></p>')).toBe('你好 读者')
    expect(stripHtml('<script>evil()</script><p>正文</p>')).toBe('正文')
  })

  it('Given long html, When excerpted, Then truncates with ellipsis', () => {
    const html = `<p>${'字'.repeat(120)}</p>`
    expect(makeExcerpt(html, 10)).toBe(`${'字'.repeat(10)}…`)
  })
})

describe('reading progress', () => {  it('Given a scroll position, When metrics are computed, Then progress is clamped to 0..1', () => {
    expect(computeReadingProgress(0, 2000, 1000)).toBe(0)
    expect(computeReadingProgress(500, 2000, 1000)).toBe(0.5)
    expect(computeReadingProgress(1800, 2000, 1000)).toBe(1)
  })

  it('Given a document shorter than the viewport, When progress is computed, Then it stays 0', () => {
    expect(computeReadingProgress(0, 800, 1000)).toBe(0)
    expect(computeReadingProgress(300, 800, 1000)).toBe(0)
  })
})

describe('shelf decisions', () => {
  it('Given feeds, When sorted, Then higher unread count comes first without mutating input', () => {
    const feeds = [
      { id: 1, title: '少', unread: '1' },
      { id: 2, title: '多', unread: '10' },
    ]
    const sorted = sortFeedsByUnread(feeds)
    expect(sorted.map(f => f.id)).toEqual([2, 1])
    expect(feeds.map(f => f.id)).toEqual([1, 2])
  })

  it('Given feeds and query, When filtered, Then matches title case-insensitively', () => {
    const feeds = [
      { id: 1, title: 'Node 周刊' },
      { id: 2, title: 'Rust 观察' },
    ]
    expect(filterFeeds(feeds, 'node').map(f => f.id)).toEqual([1])
    expect(filterFeeds(feeds, '   ')).toHaveLength(2)
  })

  it('Given feeds with mixed unread shapes, When totalled, Then sums only numeric values', () => {
    expect(unreadTotal([
      { id: 1, title: 'a', unread: '3' },
      { id: 2, title: 'b', unread: 4 },
      { id: 3, title: 'c' },
    ])).toBe(7)
  })

  it('Given an article was read, When its feed counter is decremented, Then it clamps at zero and leaves others untouched', () => {
    const feeds = [
      { id: 1, title: 'a', unread: '2' },
      { id: 2, title: 'b', unread: 0 },
    ]
    const once = withDecrementedUnread(feeds, 1)
    expect(once.find(f => f.id === 1)?.unread).toBe(1)
    expect(once.find(f => f.id === 2)?.unread).toBe(0)

    const clamped = withDecrementedUnread(feeds, 2)
    expect(clamped.find(f => f.id === 2)?.unread).toBe(0)
    expect(feeds.find(f => f.id === 1)?.unread).toBe('2')
  })

  it('Given font size out of range, When clamped, Then it stays in 14..22', () => {
    expect(clampFontSize(5)).toBe(14)
    expect(clampFontSize(99)).toBe(22)
    expect(clampFontSize(17.6)).toBe(18)
  })

  it('Given a feed title, When used as a cover, Then it maps to a stable colour', () => {
    expect(bookColor('少数派')).toBe(bookColor('少数派'))
    expect(bookColor('少数派')).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe('ttrss envelope and navigation', () => {
  it('Given NOT_LOGGED_IN envelope, When checked, Then it is detected', () => {
    expect(isNotLoggedInError({ content: { error: 'NOT_LOGGED_IN' } })).toBe(true)
    expect(isNotLoggedInError({ content: { status: 'OK' } })).toBe(false)
    expect(isNotLoggedInError(null)).toBe(false)
  })

  it('Given ttrss error codes, When described, Then each maps to a readable message', () => {
    expect(describeTtrssError('LOGIN_ERROR')).toBe('用户名或密码不正确')
    expect(describeTtrssError('API_DISABLED')).toBe('这个 TTRSS 账号没有开启 API 权限')
    expect(describeTtrssError('NOT_LOGGED_IN')).toBe('登录已过期，请重新登录')
    expect(describeTtrssError('WHATEVER')).toBe('TTRSS 返回错误：WHATEVER')
  })

  it('Given a non-array payload, When coerced to a list, Then it returns null instead of throwing', () => {
    expect(toList([1, 2])).toEqual([1, 2])
    expect(toList({ error: 'LOGIN_ERROR' })).toBeNull()
    expect(toList(null)).toBeNull()
    expect(toList('nope')).toBeNull()
  })

  it('Given article list, When next and previous ids are resolved, Then the ends loop around', () => {
    const list = [{ id: 10, title: 'a' }, { id: 11, title: 'b' }, { id: 12, title: 'c' }]
    expect(findArticleIndex(list, '11')).toBe(1)
    expect(loopNextId(list, 11)).toBe('12')
    expect(loopPrevId(list, 11)).toBe('10')
    expect(loopNextId(list, 12)).toBe('10')
    expect(loopPrevId(list, 10)).toBe('12')
  })

  it('Given an empty or unknown article, When ids are resolved, Then it degrades without throwing', () => {
    expect(loopNextId([], 1)).toBeNull()
    expect(loopPrevId([], 1)).toBeNull()
    expect(loopNextId([{ id: 1, title: 'a' }], 99)).toBe('1')
    expect(loopPrevId([{ id: 1, title: 'a' }], 99)).toBe('1')
  })
})

describe('reader typography', () => {
  it('Given out-of-range line height, When clamped, Then it stays in 1.5..2.2', () => {
    expect(clampLineHeight(1)).toBe(1.5)
    expect(clampLineHeight(3)).toBe(2.2)
    expect(clampLineHeight(1.9000001)).toBe(1.9)
  })

  it('Given a measure setting, When mapped, Then each option yields a distinct reading width', () => {
    expect(measureWidth('narrow')).toBe('34rem')
    expect(measureWidth('normal')).toBe('40rem')
    expect(measureWidth('wide')).toBe('46rem')
  })

  it('Given reader settings, When body style is built, Then values are clamped and applied', () => {
    const style = readerBodyStyle({ fontSize: 99, lineHeight: 0.5, measure: 'narrow', font: 'serif' })
    expect(style.fontSize).toBe('22px')
    expect(style.lineHeight).toBe('1.5')
    expect(style.maxWidth).toBe('34rem')
    expect(style.fontFamily).toContain('serif')

    const sansStyle = readerBodyStyle({ fontSize: 18, lineHeight: 1.9, measure: 'normal', font: 'sans' })
    expect(sansStyle.fontSize).toBe('18px')
    expect(sansStyle.maxWidth).toBe('40rem')
    expect(sansStyle.fontFamily).toContain('sans-serif')
  })

  it('Given a cached list, When one item flips to read, Then it stays in place with only its flag changed', () => {
    const list = [
      { id: 1, title: 'a', unread: true },
      { id: 2, title: 'b', unread: true },
      { id: 3, title: 'c', unread: '1' },
    ]
    const next = withUnreadFlag(list, 2, false)
    expect(next).not.toBeNull()
    expect(next!.map(item => String(item.id))).toEqual(['1', '2', '3'])
    expect(next![1].unread).toBe(false)
    expect(next![0].unread).toBe(true)
    expect(list[1].unread).toBe(true)

    expect(withUnreadFlag(list, 9, false)).toBeNull()
  })

  it('Given article html, When estimating reading time, Then it ignores markup and whitespace', () => {
    expect(countReadableChars('<p>你好 世界</p>')).toBe(4)
    expect(estimateReadingMinutes('<p>你好 世界</p>', 1)).toBe(4)
    expect(estimateReadingMinutes('')).toBe(0)
    const long = `<p>${'字'.repeat(1200)}</p>`
    expect(estimateReadingMinutes(long)).toBe(3)
  })

  it('Given feeds and categories, When grouped, Then order follows the server and uncategorised sinks last', () => {
    const feeds = [
      { id: 1, title: 'A', cat_id: 12, unread: 2 },
      { id: 2, title: 'B', cat_id: 0, unread: 3 },
      { id: 3, title: 'C', cat_id: 11, unread: 5 },
      { id: 4, title: 'D', cat_id: 12, unread: '4' },
      { id: 5, title: 'nested-cat', is_cat: true },
    ]
    const categories = [
      { id: 11, title: '技术' },
      { id: 12, title: '设计' },
      { id: -1, title: 'Special' },
    ]

    const groups = groupFeedsByCategory(feeds, categories)
    expect(groups.map(g => g.title)).toEqual(['技术', '设计', '未分类'])
    expect(groups[1].feeds.map(f => String(f.id))).toEqual(['1', '4'])
    expect(groups[1].unread).toBe(6)
    expect(groups[2].unread).toBe(3)
  })

  it('Given every feed in one category, When grouped, Then only that single group remains', () => {
    const groups = groupFeedsByCategory(
      [{ id: 1, title: 'A', cat_id: 7, unread: 1 }],
      [{ id: 7, title: '技术' }],
    )
    expect(groups).toHaveLength(1)
    expect(groups[0].title).toBe('技术')
  })
})
