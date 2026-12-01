import type { Post } from './types'
import { extractHashtags } from './utils'

export interface TrendingTag {
  /** Hashtag text including the leading `#`. */
  tag: string
  /** Number of posts it was counted from. */
  count: number
}

const STOPWORDS = new Set([
  'about', 'after', 'again', 'all', 'also', 'and', 'any', 'are', 'because', 'been', 'before',
  'being', 'below', 'between', 'both', 'but', 'can', 'come', 'could', 'did', 'does', 'doing',
  'don', 'down', 'during', 'each', 'even', 'every', 'everyone', 'everything', 'for', 'from',
  'further', 'get', 'going', 'good', 'got', 'great', 'had', 'has', 'have', 'having', 'her',
  'here', 'hers', 'him', 'his', 'how', 'into', 'its', 'just', 'know', 'like', 'love', 'make',
  'many', 'more', 'most', 'much', 'must', 'need', 'not', 'now', 'once', 'only', 'our', 'out',
  'over', 'own', 'people', 'really', 'same', 'see', 'she', 'should', 'some', 'something',
  'take', 'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they', 'thing',
  'things', 'think', 'this', 'those', 'through', 'time', 'today', 'too', 'under', 'very',
  'want', 'was', 'way', 'we', 'well', 'were', 'what', 'when', 'where', 'which', 'while', 'who',
  'will', 'with', 'work', 'world', 'would', 'you', 'your', 'life', 'week',
])

/**
 * Derive trending hashtags from posts: count `#tag` occurrences across all
 * post text, most-mentioned first. When no post uses a hashtag yet, fall back
 * to the most frequent meaningful keywords in the most-liked posts, so the
 * rail still shows real topics from real posts — never hardcoded counts.
 * `count` is the number of posts the tag/keyword appears in.
 */
export function getTrendingHashtags(posts: Post[], limit = 5): TrendingTag[] {
  const counts = new Map<string, number>()
  for (const p of posts) {
    for (const tag of new Set(extractHashtags(p.text))) {
      counts.set(`#${tag}`, (counts.get(`#${tag}`) ?? 0) + 1)
    }
  }
  if (counts.size > 0) {
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([tag, count]) => ({ tag, count }))
  }

  // Fallback: keywords from the most-liked posts (one vote per post per word).
  const top = [...posts].sort((a, b) => b.likes.length - a.likes.length).slice(0, 10)
  const keywords = new Map<string, number>()
  for (const p of top) {
    const words = new Set(
      p.text
        .toLowerCase()
        .replace(/https?:\/\/\S+/g, ' ')
        .replace(/[#@][\w-]+/g, ' ')
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/),
    )
    for (const w of words) {
      if (w.length < 4 || STOPWORDS.has(w)) continue
      keywords.set(w, (keywords.get(w) ?? 0) + 1)
    }
  }
  return [...keywords.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => ({ tag: `#${word}`, count }))
}
