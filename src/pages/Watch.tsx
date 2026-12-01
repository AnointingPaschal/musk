import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Eye, Heart, MessageCircle, Play, Radio, Video } from 'lucide-react'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import { Avatar, Btn, Card, EmptyState, PageHeader } from '../components/ui'
import type { Post } from '../lib/types'

function videoUrl(post: Post): string | undefined {
  const urls = [...(post.mediaUrls ?? []), ...(post.imageUrl ? [post.imageUrl] : [])]
  return urls.find((u) => /\.(mp4|mov|webm)$/i.test(u.split('?')[0]))
}

function imageUrl(post: Post): string | undefined {
  const urls = [...(post.mediaUrls ?? []), ...(post.imageUrl ? [post.imageUrl] : [])]
  return urls.find((u) => !/\.(mp4|mov|webm)$/i.test(u.split('?')[0]))
}

export default function WatchPage() {
  const { state, me, toggleLike, toggleSave } = useStore()
  const [tab, setTab] = useState<'foryou' | 'following' | 'live'>('foryou')

  const videoPosts = useMemo(() => state.posts.filter((p) => videoUrl(p) || imageUrl(p)), [state.posts])
  const mediaVideos = useMemo(() => state.media.filter((m) => m.kind === 'video'), [state.media])
  const liveVideoRooms = useMemo(() => state.liveRooms.filter((r) => r.kind === 'video' && r.live), [state.liveRooms])

  const shownPosts = useMemo(() => {
    if (tab === 'following') return videoPosts.filter((p) => me && (me.following.includes(p.authorId) || p.authorId === me.id))
    return videoPosts
  }, [videoPosts, tab, me])

  const fmtSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`)

  return (
    <div>
      <PageHeader title="Watch" subtitle="Videos from people and rooms you follow." />
      <div className="mb-5 flex rounded-full border border-border bg-white p-1 dark:border-navy-700 dark:bg-navy-900" role="tablist" aria-label="Watch feed">
        {([
          { key: 'foryou', label: 'For you' },
          { key: 'following', label: 'Following' },
          { key: 'live', label: 'Live' },
        ] as const).map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${tab === t.key ? 'bg-navy-900 text-white dark:bg-royal' : 'text-slate-600 dark:text-slate-300'}`}>
            {t.key === 'live' && <Radio size={15} />} {t.label}
          </button>
        ))}
      </div>

      {tab === 'live' ? (
        liveVideoRooms.length === 0 ? (
          <Card><EmptyState icon={<Radio size={28} />} title="No live video rooms" body="When someone goes live on video, their room shows up here." action={<Link to="/live"><Btn variant="outline">Browse all live rooms</Btn></Link>} /></Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {liveVideoRooms.map((r) => {
              const host = state.users.find((u) => u.id === r.hostId)
              return (
                <Card key={r.id} className="p-4">
                  <div className="flex h-32 items-center justify-center rounded-[10px] bg-navy-900 text-white"><Play size={28} /></div>
                  <p className="mt-3 text-sm font-semibold">{r.title}</p>
                  <p className="mt-0.5 text-xs text-textgrey dark:text-slate-400">{r.topic} · hosted by {host?.displayName} · {r.audienceIds.length + r.speakers.length} watching</p>
                  <Link to={`/live/${r.id}`}><Btn className="mt-3 w-full">Watch live</Btn></Link>
                </Card>
              )
            })}
          </div>
        )
      ) : (
        <>
          {shownPosts.length === 0 && mediaVideos.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Video size={28} />}
                title={tab === 'following' ? 'No videos from people you follow' : 'No videos yet'}
                body="Videos shared in posts will appear here. The media library below may still have video files."
              />
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {shownPosts.map((post) => {
                const author = state.users.find((u) => u.id === post.authorId)
                const vid = videoUrl(post)
                const img = imageUrl(post)
                const liked = me ? post.likes.includes(me.id) : false
                const saved = me ? post.savedBy.includes(me.id) : false
                return (
                  <Card key={post.id} className="p-4">
                    {vid ? (
                      <video src={vid} controls preload="metadata" className="max-h-64 w-full rounded-[10px] bg-navy-900" aria-label={`Video in post by ${author?.displayName ?? 'someone'}`} />
                    ) : img ? (
                      <img src={img} alt={post.altText ?? 'Post image'} className="max-h-64 w-full rounded-[10px] object-cover" />
                    ) : null}
                    <div className="mt-3 flex items-start gap-3">
                      <Avatar user={author} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{author?.displayName} <span className="font-normal text-textgrey">· {timeAgo(post.createdAt)}</span></p>
                        <p className="mt-0.5 line-clamp-3 text-sm">{post.text}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-4 text-xs text-textgrey">
                      <button onClick={() => toggleLike(post.id)} disabled={!me} className={`flex items-center gap-1 ${liked ? 'font-semibold text-rose-600' : ''}`} aria-label="Like video post">
                        <Heart size={15} fill={liked ? 'currentColor' : 'none'} /> {post.likes.length}
                      </button>
                      <span className="flex items-center gap-1"><MessageCircle size={15} /> {post.comments.length}</span>
                      <span className="flex items-center gap-1"><Eye size={15} /> {post.views ?? 0}</span>
                      <button onClick={() => { toggleSave(post.id); }} disabled={!me} className={`ml-auto flex items-center gap-1 ${saved ? 'font-semibold text-royal' : ''}`} aria-label="Save video post">
                        <Bookmark size={15} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved' : 'Save'}
                      </button>
                    </div>
                  </Card>
                )
              })}
              {mediaVideos.map((v) => {
                const owner = state.users.find((u) => u.id === v.ownerId)
                return (
                  <Card key={v.id} className="p-4">
                    <div className="flex h-32 flex-col items-center justify-center gap-2 rounded-[10px] bg-navy-900 text-white">
                      <Play size={28} />
                      <span className="text-xs opacity-80">Video file — no preview stream stored</span>
                    </div>
                    <p className="mt-3 truncate text-sm font-semibold">{v.name}</p>
                    <p className="mt-0.5 text-xs text-textgrey dark:text-slate-400">by {owner?.displayName ?? 'Unknown'} · {fmtSize(v.sizeBytes)} · {timeAgo(v.createdAt)}</p>
                    <Link to="/media"><Btn variant="outline" className="mt-3 w-full">Open in Media</Btn></Link>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
