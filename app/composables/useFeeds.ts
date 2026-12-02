import type { FeedCategory, FeedLite } from '~/utils/reader'
import { unreadTotal, withDecrementedUnread } from '~/utils/reader'

export function useFeeds() {
  const ttrss = useTtrss()
  const feeds = useState<FeedLite[]>('ttrss:feeds', () => [])
  const categories = useState<FeedCategory[]>('ttrss:categories', () => [])
  const loading = useState<boolean>('ttrss:feeds-loading', () => false)
  const error = useState<string>('ttrss:feeds-error', () => '')
  const loaded = useState<boolean>('ttrss:feeds-loaded', () => false)

  async function load(force = false) {
    if (!ttrss.sid.value) return
    if (loaded.value && !force) return
    loading.value = true
    error.value = ''
    try {
      // 分类拿不到不该拖垮书架，降级成平铺
      const [nextFeeds, nextCategories] = await Promise.all([
        ttrss.getFeeds(),
        ttrss.getCategories().catch(() => [] as FeedCategory[]),
      ])
      feeds.value = nextFeeds
      categories.value = nextCategories
      loaded.value = true
    } catch (err: any) {
      error.value = err?.message ?? '加载订阅失败'
    } finally {
      loading.value = false
    }
  }

  function reset() {
    feeds.value = []
    categories.value = []
    loaded.value = false
    error.value = ''
  }

  function decreaseUnread(feedId: number | string) {
    if (feedId === '' || feedId == null) return
    feeds.value = withDecrementedUnread(feeds.value, feedId)
  }

  const total = computed(() => unreadTotal(feeds.value))

  return { feeds, categories, loading, error, loaded, total, load, reset, decreaseUnread }
}
