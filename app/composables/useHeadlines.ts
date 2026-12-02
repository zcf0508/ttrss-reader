import type { ArticleLite } from '~/utils/reader'
import { withUnreadFlag } from '~/utils/reader'

const PAGE_SIZE = 60

interface HeadlineSnapshot {
  list: ArticleLite[]
  hasMore: boolean
}

/**
 * 列表快照：一个视图（未读 / 某个分类）只在首次进入和手动刷新时向服务端要数据。
 * 之后在阅读页标已读、标未读，都只改快照里的那一条，顺序和内容保持不变，
 * 所以「点进一篇文章再退出，它还留在列表里，只是未读点没了」。
 */
export function useHeadlineStore() {
  const ttrss = useTtrss()
  const snapshots = useState<Record<string, HeadlineSnapshot>>('ttrss:headlines', () => ({}))

  function get(key: string): HeadlineSnapshot | undefined {
    return snapshots.value[key]
  }

  async function fetchFirst(key: string, apiFeedId: string, viewMode: 'unread' | 'all_articles') {
    const page = await ttrss.getHeadlines(apiFeedId, { limit: PAGE_SIZE, viewMode, skip: 0 })
    snapshots.value = {
      ...snapshots.value,
      [key]: { list: page, hasMore: page.length === PAGE_SIZE },
    }
    return page
  }

  async function fetchMore(key: string, apiFeedId: string, viewMode: 'unread' | 'all_articles') {
    const current = snapshots.value[key]
    if (!current) return []
    const page = await ttrss.getHeadlines(apiFeedId, {
      limit: PAGE_SIZE,
      viewMode,
      skip: current.list.length,
    })
    snapshots.value = {
      ...snapshots.value,
      [key]: {
        list: [...current.list, ...page],
        hasMore: page.length === PAGE_SIZE,
      },
    }
    return page
  }

  /** 只改未读标记，不动顺序、不移除条目 */
  function patchUnread(articleId: number | string, unread: boolean) {
    let changed = false
    const next: Record<string, HeadlineSnapshot> = {}

    for (const [key, snapshot] of Object.entries(snapshots.value)) {
      const patched = withUnreadFlag(snapshot.list, articleId, unread)
      next[key] = patched ? { ...snapshot, list: patched } : snapshot
      if (patched) changed = true
    }

    if (changed) snapshots.value = next
  }

  function markAllRead(key: string) {
    const snapshot = snapshots.value[key]
    if (!snapshot) return
    snapshots.value = {
      ...snapshots.value,
      [key]: { ...snapshot, list: snapshot.list.map(item => ({ ...item, unread: false })) },
    }
  }

  function drop(key: string) {
    const { [key]: _removed, ...rest } = snapshots.value
    snapshots.value = rest
  }

  function reset() {
    snapshots.value = {}
  }

  return { get, fetchFirst, fetchMore, patchUnread, markAllRead, drop, reset }
}
