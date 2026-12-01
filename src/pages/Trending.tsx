import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Hash, Heart, MessageCircle, TrendingUp } from 'lucide-react'
import { useStore } from '../lib/store'
import { getTrendingHashtags } from '../lib/trending'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Card, EmptyState, PageHeader } from '../components/ui'

export default function TrendingPage() {
  const { state } = useStore()

  const tags = useMemo(() => getTrendingHashtags(state.posts, 10), [state.posts])
  const categories = useMemo(() => Array.from(new Set(state.communities.map((c) => c.category))), [state.communities])

  const postsForTag = (tag: string) => {
    const bare = tag.slice(1).toLowerCase()
    return state.posts
      .filter((p) => p.text.toLowerCase().includes(`#${bare}`) || p.text.toLowerCase().includes(bare))
      .sort((a, b) => b.likes.length + b.comments.length * 2 - (a.likes.length + a.comments.length * 2))
  }

  const topPosts = useMemo(
    () => [...state.posts].sort((a, b) => (b.likes.length + b.comments.length * 2) - (a.likes.length + a.comments.length * 2)).slice(0, 5),
    [state.posts],
  )

  return (
    <div>
      <PageHeader title="Trending" subtitle="What people on MUSK are talking about right now." />
      {tags.length === 0 ? (
        <Card>
          <EmptyState icon={<TrendingUp size={28} />} title="Nothing trending yet" body="Hashtags appear here once people start using them in posts." />
        </Card>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            {categories.map((c) => (
              <Badge key={c} tone="slate" className="px-3 py-1.5 text-sm">{c}</Badge>
            ))}
          </div>
          <div className="space-y-4">
            {tags.map(({ tag, count }, i) => {
              const posts = postsForTag(tag).slice(0, 3)
              return (
                <Card key={tag} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link to={`/search?q=${encodeURIComponent(tag)}`} className="flex items-center gap-2 text-lg font-bold hover:text-royal">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lightblue text-royal dark:bg-navy-800"><Hash size={18} /></span>
                      {tag}
                    </Link>
                    <span className="text-sm text-textgrey dark:text-slate-400">#{i + 1} trending · {count} {count === 1 ? 'post' : 'posts'}</span>
                  </div>
                  {posts.length === 0 ? (
                    <p className="mt-3 text-sm text-textgrey dark:text-slate-400">No posts to show for this topic yet.</p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {posts.map((p) => {
                        const author = state.users.find((u) => u.id === p.authorId)
                        return (
                          <li key={p.id} className="flex items-start gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                            <Avatar user={author} size={32} />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold">{author?.displayName} <span className="font-normal text-textgrey">· {timeAgo(p.createdAt)}</span></p>
                              <p className="mt-0.5 line-clamp-2 text-sm">{p.text}</p>
                              <p className="mt-1.5 flex items-center gap-3 text-xs text-textgrey dark:text-slate-400">
                                <span className="flex items-center gap-1"><Heart size={13} /> {p.likes.length}</span>
                                <span className="flex items-center gap-1"><MessageCircle size={13} /> {p.comments.length}</span>
                                <span className="flex items-center gap-1"><Eye size={13} /> {p.views ?? 0}</span>
                              </p>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </Card>
              )
            })}
          </div>
        </>
      )}

      <h2 className="mb-3 mt-8 flex items-center gap-2 text-base font-bold"><TrendingUp size={18} className="text-royal" /> Most talked-about posts</h2>
      {topPosts.length === 0 ? (
        <Card><EmptyState icon={<MessageCircle size={24} />} title="No posts yet" body="Posts will appear here once people start sharing." /></Card>
      ) : (
        <div className="space-y-3">
          {topPosts.map((p) => {
            const author = state.users.find((u) => u.id === p.authorId)
            return (
              <Card key={p.id} className="p-4">
                <div className="flex items-start gap-3">
                  <Avatar user={author} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{author?.displayName} <span className="font-normal text-textgrey">· {timeAgo(p.createdAt)}</span></p>
                    <p className="mt-1 text-sm">{p.text}</p>
                    <p className="mt-1.5 flex items-center gap-3 text-xs text-textgrey dark:text-slate-400">
                      <span className="flex items-center gap-1"><Heart size={13} /> {p.likes.length}</span>
                      <span className="flex items-center gap-1"><MessageCircle size={13} /> {p.comments.length}</span>
                    </p>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
