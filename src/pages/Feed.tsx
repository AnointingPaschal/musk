import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  BarChart3, Bookmark, CalendarClock, ChevronDown, Clock, Eye, FileText, Flag, Globe,
  Heart, Image as ImageIcon, Link2, MessageCircle, MoreHorizontal, Pin, Repeat2, Search,
  Share2, Smile, TrendingUp, Users, Video, X,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { useFeedPosts } from '../lib/queries'
import { getTrendingHashtags } from '../lib/trending'
import { cx, extractHashtags, fileToDataUrl, timeAgo, uid } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, Skeleton, Textarea, Toggle, VerifiedBadge } from '../components/ui'
import type { Post, User } from '../lib/types'

const REACT_EMOJIS = ['❤️', '👍', '😂', '🔥', '🎉']
const URL_RE = /(https?:\/\/[^\s]+)/i

export interface PostMeta {
  audience?: 'everyone' | 'followers' | 'close'
  altText?: string
  mediaUrls?: string[]
  videoUrls?: string[]
  attachments?: { name: string; kind: string }[]
  quoteOfId?: string
}

export function renderRichText(text: string) {
  const parts = text.split(/(#[\w]+|@[\w]+|https?:\/\/[^\s]+)/g)
  return parts.map((part, i) => {
    if (part.startsWith('#')) return <span key={i} className="font-semibold text-royal">{part}</span>
    if (part.startsWith('@')) return <span key={i} className="font-semibold text-royal">{part}</span>
    if (/^https?:\/\//.test(part)) return <a key={i} href={part} target="_blank" rel="noreferrer" className="font-medium text-royal underline break-all" onClick={(e) => e.stopPropagation()}>{part}</a>
    return <span key={i}>{part}</span>
  })
}

function LinkPreview({ text }: { text: string }) {
  const m = text.match(URL_RE)
  if (!m) return null
  let host = ''
  try { host = new URL(m[1]).hostname } catch { host = m[1] }
  return (
    <a href={m[1]} target="_blank" rel="noreferrer" className="mt-3 flex items-center gap-3 rounded-xl border border-border bg-mist p-3 hover:bg-lightblue dark:border-navy-700 dark:bg-navy-800">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-royal dark:bg-navy-700"><Link2 size={18} /></span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{host}</span>
        <span className="block truncate text-xs text-textgrey dark:text-slate-400">{m[1]}</span>
      </span>
    </a>
  )
}

interface Reply { id: string; authorId: string; text: string; createdAt: string }

function PostCard({ post, meta, onQuote, muted, onMute, onBlock }: {
  post: Post
  meta?: PostMeta
  onQuote: (p: Post) => void
  muted: boolean
  onMute: (authorId: string) => void
  onBlock: (authorId: string) => void
}) {
  const { state, me, toggleLike, reactPost, addComment, toggleRepost, toggleSave, votePoll, reportPost, follow, unfollow, pinPost, unpinPost, pushToast } = useStore()
  const author = state.users.find((u) => u.id === post.authorId)
  const quoted = meta?.quoteOfId ? state.posts.find((p) => p.id === meta.quoteOfId) : undefined
  const quotedAuthor = quoted ? state.users.find((u) => u.id === quoted.authorId) : undefined
  const [showComments, setShowComments] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [showReactions, setShowReactions] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [reason, setReason] = useState('Spam')
  const [replies, setReplies] = useState<Record<string, Reply[]>>({})
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  if (!me || !author) return null
  const liked = post.likes.includes(me.id)
  const reposted = post.reposts.includes(me.id)
  const saved = post.savedBy.includes(me.id)
  const isOwn = post.authorId === me.id
  const isPinned = state.pinnedPostIds.includes(post.id)
  const isFollowingAuthor = me.following.includes(author.id)
  const totalVotes = post.poll ? post.poll.options.reduce((n, o) => n + o.votes.length, 0) : 0
  const myVote = post.poll?.options.find((o) => o.votes.includes(me.id))

  const share = async () => {
    const link = `${window.location.origin}/home?post=${post.id}`
    try {
      await navigator.clipboard.writeText(link)
      pushToast({ title: 'Link copied', body: 'Share this post with anyone.', kind: 'success' })
    } catch {
      pushToast({ title: 'Link ready', body: link, kind: 'info' })
    }
  }

  const submitComment = () => {
    const t = commentText.trim()
    if (!t) return
    addComment(post.id, t)
    setCommentText('')
  }

  const submitReply = (commentId: string) => {
    const t = replyText.trim()
    if (!t) return
    setReplies((prev) => ({ ...prev, [commentId]: [...(prev[commentId] ?? []), { id: uid(), authorId: me.id, text: t, createdAt: new Date().toISOString() }] }))
    setReplyText('')
    setReplyTo(null)
  }

  if (muted) {
    return (
      <Card className="p-4">
        <p className="text-sm text-textgrey dark:text-slate-400">Post from @{author.username} is muted.</p>
        <button type="button" className="mt-1 text-sm font-semibold text-royal hover:underline" onClick={() => onMute(author.id)}>Unmute @{author.username}</button>
      </Card>
    )
  }

  return (
    <Card className="p-4 sm:p-5">
      {isPinned && (
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-textgrey dark:text-slate-400"><Pin size={13} /> Pinned post</p>
      )}
      {post.scheduledAt && (
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-royal"><CalendarClock size={13} /> Scheduled for {new Date(post.scheduledAt).toLocaleString()}</p>
      )}
      <div className="flex items-start gap-3">
        <Link to={`/profile/${author.username}`} aria-label={`${author.displayName}'s profile`}>
          <Avatar user={author} size={44} showOnline />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <Link to={`/profile/${author.username}`} className="truncate text-sm font-bold hover:underline">{author.displayName}</Link>
            {author.verified && <VerifiedBadge />}
            <span className="truncate text-sm text-slate-500 dark:text-slate-400">@{author.username}</span>
            <span className="text-sm text-slate-400">·</span>
            <span className="text-sm text-slate-500 dark:text-slate-400">{timeAgo(post.createdAt)}</span>
            {meta?.audience && meta.audience !== 'everyone' && (
              <Badge tone="slate">{meta.audience === 'close' ? 'Close friends' : 'Followers'}</Badge>
            )}
            <span className="relative ml-auto">
              <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-label="Post options" aria-expanded={menuOpen} className="rounded-full p-1.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-800"><MoreHorizontal size={18} /></button>
              {menuOpen && (
                <span className="absolute right-0 z-30 mt-1 w-52 rounded-xl border border-border bg-white py-1 shadow-lift dark:border-navy-700 dark:bg-navy-800">
                  {!isOwn && (
                    <>
                      <button type="button" className="block w-full px-4 py-2 text-left text-sm hover:bg-mist dark:hover:bg-navy-700" onClick={() => { isFollowingAuthor ? unfollow(author.id) : follow(author.id); setMenuOpen(false); pushToast({ title: isFollowingAuthor ? `Unfollowed @${author.username}` : `Following @${author.username}`, kind: 'success' }) }}>{isFollowingAuthor ? 'Unfollow author' : 'Follow author'}</button>
                      <button type="button" className="block w-full px-4 py-2 text-left text-sm hover:bg-mist dark:hover:bg-navy-700" onClick={() => { onMute(author.id); setMenuOpen(false) }}>Mute @{author.username}</button>
                      <button type="button" className="block w-full px-4 py-2 text-left text-sm text-rose-600 hover:bg-mist dark:hover:bg-navy-700" onClick={() => { onBlock(author.id); setMenuOpen(false) }}>Block @{author.username}</button>
                    </>
                  )}
                  {isOwn && (
                    <button type="button" className="block w-full px-4 py-2 text-left text-sm hover:bg-mist dark:hover:bg-navy-700" onClick={() => { isPinned ? unpinPost(post.id) : pinPost(post.id); setMenuOpen(false) }}>{isPinned ? 'Unpin post' : 'Pin post'}</button>
                  )}
                  <button type="button" className="block w-full px-4 py-2 text-left text-sm hover:bg-mist dark:hover:bg-navy-700" onClick={() => { setMenuOpen(false); setReportOpen(true) }}>Report post</button>
                </span>
              )}
            </span>
          </div>
          <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800 dark:text-slate-100">{renderRichText(post.text)}</p>
          {quoted && (
            <div className="mt-3 rounded-xl border border-border bg-mist p-3 dark:border-navy-700 dark:bg-navy-800">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-textgrey dark:text-slate-400"><Repeat2 size={13} /> Quoted from @{quotedAuthor?.username ?? 'unknown'}</p>
              <p className="mt-1 line-clamp-3 text-sm">{quoted.text}</p>
            </div>
          )}
        </div>
      </div>

      {post.imageUrl && (
        <img src={post.imageUrl} alt={meta?.altText ?? 'Post attachment'} className="mt-3 max-h-[420px] w-full rounded-xl object-cover" />
      )}
      {meta?.mediaUrls && meta.mediaUrls.length > 0 && (
        <div className={cx('mt-3 grid gap-2', meta.mediaUrls.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
          {meta.mediaUrls.map((u, i) => (
            <img key={i} src={u} alt={meta.altText ?? `Attached image ${i + 1}`} className="max-h-[320px] w-full rounded-xl object-cover" />
          ))}
        </div>
      )}
      {meta?.videoUrls?.map((u, i) => (
        <video key={i} src={u} controls className="mt-3 max-h-[420px] w-full rounded-xl bg-navy-950" />
      ))}
      {meta?.attachments?.map((a, i) => (
        <p key={i} className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-mist px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800"><FileText size={16} className="text-royal" />{a.name} <span className="text-xs text-textgrey">· {a.kind}</span></p>
      ))}
      <LinkPreview text={post.text} />

      {post.poll && (
        <div className="mt-3 rounded-xl border border-border p-3 dark:border-navy-700">
          <p className="flex items-center gap-2 text-sm font-semibold"><BarChart3 size={16} className="text-royal" />{post.poll.question}</p>
          <div className="mt-2 space-y-2">
            {post.poll.options.map((opt) => {
              const pct = totalVotes === 0 ? 0 : Math.round((opt.votes.length / totalVotes) * 100)
              const mine = myVote?.id === opt.id
              return (
                <button key={opt.id} type="button" onClick={() => votePoll(post.id, opt.id)} aria-pressed={mine} aria-label={`Vote for ${opt.label}`} className={cx('relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-sm transition-colors', mine ? 'border-royal bg-royal/10' : 'border-border hover:border-royal/50 dark:border-navy-700')}>
                  <span className="absolute inset-y-0 left-0 bg-royal/15" style={{ width: `${pct}%` }} aria-hidden="true" />
                  <span className="relative flex items-center justify-between gap-2">
                    <span className="font-medium">{opt.label}{mine ? ' ✓' : ''}</span>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{pct}% · {opt.votes.length}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{totalVotes} vote{totalVotes === 1 ? '' : 's'} · tap an option to vote or change your vote</p>
        </div>
      )}

      {post.reactions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {post.reactions.map((r) => (
            <button key={r.emoji} type="button" onClick={() => reactPost(post.id, r.emoji)} aria-label={`React ${r.emoji}`} className="rounded-full bg-mist px-2.5 py-1 text-xs font-semibold dark:bg-navy-800">
              {r.emoji} {r.userIds.length}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-border pt-3 dark:border-navy-800">
        <button type="button" onClick={() => toggleLike(post.id)} aria-pressed={liked} aria-label="Like" className={cx('flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors', liked ? 'text-rose-600' : 'text-slate-500 hover:bg-mist dark:text-slate-400 dark:hover:bg-navy-800')}>
          <Heart size={18} fill={liked ? 'currentColor' : 'none'} />{post.likes.length > 0 && post.likes.length}
        </button>
        <span className="relative">
          <button type="button" onClick={() => setShowReactions((v) => !v)} aria-label="React to post" aria-expanded={showReactions} className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-slate-500 hover:bg-mist dark:text-slate-400 dark:hover:bg-navy-800">
            <Smile size={18} />React
          </button>
          {showReactions && (
            <span className="absolute bottom-10 left-0 z-20 flex gap-1 rounded-xl border border-border bg-white p-2 shadow-lift dark:border-navy-700 dark:bg-navy-800" role="menu">
              {REACT_EMOJIS.map((e) => (
                <button key={e} type="button" aria-label={`React ${e}`} onClick={() => { reactPost(post.id, e); setShowReactions(false) }} className="rounded-xl p-1.5 text-xl hover:bg-mist dark:hover:bg-navy-700">{e}</button>
              ))}
            </span>
          )}
        </span>
        <button type="button" onClick={() => setShowComments((v) => !v)} aria-label="Comments" aria-expanded={showComments} className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-slate-500 hover:bg-mist dark:text-slate-400 dark:hover:bg-navy-800">
          <MessageCircle size={18} />{post.comments.length > 0 && post.comments.length}
        </button>
        <button type="button" onClick={() => toggleRepost(post.id)} aria-pressed={reposted} aria-label="Repost" className={cx('flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors', reposted ? 'text-success' : 'text-slate-500 hover:bg-mist dark:text-slate-400 dark:hover:bg-navy-800')}>
          <Repeat2 size={18} />{post.reposts.length > 0 && post.reposts.length}
        </button>
        <button type="button" onClick={() => { onQuote(post); }} aria-label="Quote post" className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-slate-500 hover:bg-mist dark:text-slate-400 dark:hover:bg-navy-800">
          <MessageCircle size={18} className="rotate-180" />Quote
        </button>
        <button type="button" onClick={() => { toggleSave(post.id); pushToast({ title: saved ? 'Removed from saved' : 'Post saved', body: saved ? undefined : 'Find it in Bookmarks.', kind: 'success' }) }} aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save post'} className={cx('flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors', saved ? 'text-royal' : 'text-slate-500 hover:bg-mist dark:text-slate-400 dark:hover:bg-navy-800')}>
          <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={share} aria-label="Share post" className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-slate-500 hover:bg-mist dark:text-slate-400 dark:hover:bg-navy-800">
          <Share2 size={18} />
        </button>
        <button type="button" onClick={() => setReportOpen(true)} aria-label="Report post" className="ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-slate-500 hover:bg-mist dark:text-slate-400 dark:hover:bg-navy-800">
          <Flag size={16} />
        </button>
      </div>

      {isOwn && (
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-mist px-3 py-2 text-xs text-textgrey dark:bg-navy-800 dark:text-slate-400">
          <span className="font-semibold text-navy-900 dark:text-white">Your analytics</span>
          <span className="inline-flex items-center gap-1"><Eye size={13} /> {post.views ?? 0} views</span>
          <span><Heart size={13} className="inline" /> {post.likes.length} likes</span>
          <span><Repeat2 size={13} className="inline" /> {post.reposts.length} reposts</span>
          <span><MessageCircle size={13} className="inline" /> {post.comments.length} comments</span>
          <span><Bookmark size={13} className="inline" /> {post.savedBy.length} saves</span>
        </p>
      )}

      {showComments && (
        <div className="mt-3 space-y-3 border-t border-border pt-3 dark:border-navy-800">
          {post.comments.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No comments yet — be the first to reply.</p>}
          {post.comments.map((c) => {
            const cu = state.users.find((u) => u.id === c.authorId)
            if (!cu) return null
            const nested = replies[c.id] ?? []
            return (
              <div key={c.id}>
                <div className="flex items-start gap-2.5">
                  <Avatar user={cu} size={32} />
                  <div className="min-w-0 flex-1 rounded-xl bg-mist px-3 py-2 dark:bg-navy-800">
                    <p className="text-xs font-semibold">{cu.displayName} <span className="font-normal text-slate-500 dark:text-slate-400">· {timeAgo(c.createdAt)}</span></p>
                    <p className="mt-0.5 text-sm">{c.text}</p>
                    <button type="button" className="mt-1 text-xs font-semibold text-royal hover:underline" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>Reply</button>
                  </div>
                </div>
                {nested.length > 0 && (
                  <div className="ml-10 mt-2 space-y-2 border-l-2 border-border pl-3 dark:border-navy-700">
                    {nested.map((r) => {
                      const ru = state.users.find((u) => u.id === r.authorId)
                      return (
                        <div key={r.id} className="flex items-start gap-2">
                          <Avatar user={ru} size={26} />
                          <div className="min-w-0 flex-1 rounded-xl bg-mist px-3 py-2 dark:bg-navy-800">
                            <p className="text-xs font-semibold">{ru?.displayName ?? 'Unknown'} <span className="font-normal text-slate-500">· {timeAgo(r.createdAt)}</span></p>
                            <p className="mt-0.5 text-sm">{r.text}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
                {replyTo === c.id && (
                  <div className="ml-10 mt-2 flex items-center gap-2">
                    <Input value={replyText} onChange={(e) => setReplyText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submitReply(c.id) }} placeholder={`Reply to ${cu.displayName}…`} aria-label="Write a reply" />
                    <Btn onClick={() => submitReply(c.id)} disabled={!replyText.trim()} className="shrink-0 px-3">Reply</Btn>
                  </div>
                )}
              </div>
            )
          })}
          <div className="flex items-center gap-2">
            <Avatar user={me} size={32} />
            <Input value={commentText} onChange={(e) => setCommentText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submitComment() }} placeholder="Write a comment…" aria-label="Write a comment" />
            <Btn onClick={submitComment} disabled={!commentText.trim()} className="shrink-0 px-3">Reply</Btn>
          </div>
        </div>
      )}

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report this post">
        <Label htmlFor="report-reason">Why are you reporting this?</Label>
        <select id="report-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          {['Spam', 'Harassment', 'Hate speech', 'Misinformation', 'Violence', 'Something else'].map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Reports are reviewed and the author is not told who reported them.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setReportOpen(false)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { reportPost(post.id, reason); setReportOpen(false); pushToast({ title: 'Report sent', body: 'Thanks — we will take a look.', kind: 'success' }) }}>Send report</Btn>
        </div>
      </Modal>
    </Card>
  )
}

type Tab = 'foryou' | 'following' | 'communities' | 'latest' | 'media' | 'popular'
type Audience = 'everyone' | 'followers' | 'close'

interface ComposerImage { url: string; name: string; alt: string }
interface ScheduledLocal { id: string; text: string; scheduledAt: string; audience: Audience }

export default function FeedPage() {
  const { state, me, createPost, follow, saveDraft, deleteDraft, saveSearch, blockUser, pushToast } = useStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const q = (searchParams.get('q') ?? '').trim()
  const composeParam = searchParams.get('compose') === '1'
  const [tab, setTab] = useState<Tab>('foryou')
  // Feed posts come through TanStack Query (src/lib/queries.ts), whose
  // queryFn reads the store snapshot via the demo wrapper in src/lib/api.ts.
  // Mutations (likes, new posts, …) still go through the context store;
  // the query refetches because its key carries a posts signature.
  const feedQuery = useFeedPosts({ tab, q: q || undefined })
  const loading = feedQuery.isPending
  const feedError = feedQuery.isError
  /** All loaded pages flattened — the feed is paginated (50/page). */
  const allPosts = useMemo(() => feedQuery.data?.pages.flatMap((pg) => pg.data) ?? [], [feedQuery.data])
  const totalPosts = feedQuery.data?.pages.length ? feedQuery.data.pages[feedQuery.data.pages.length - 1].total : 0
  const [composerOpen, setComposerOpen] = useState(false)
  const [text, setText] = useState('')
  const [images, setImages] = useState<ComposerImage[]>([])
  const [videoUrl, setVideoUrl] = useState<string | undefined>(undefined)
  const [videoName, setVideoName] = useState('')
  const [docName, setDocName] = useState('')
  const [showPoll, setShowPoll] = useState(false)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState<string[]>(['', ''])
  const [audience, setAudience] = useState<Audience>('everyone')
  const [scheduledAt, setScheduledAt] = useState('')
  const [quoteOf, setQuoteOf] = useState<Post | null>(null)
  const [composerError, setComposerError] = useState('')
  const [showPrefs, setShowPrefs] = useState(false)
  const [showReposts, setShowReposts] = useState(true)
  const [mediaOnly, setMediaOnly] = useState(false)
  const [showDrafts, setShowDrafts] = useState(false)
  const [metaMap, setMetaMap] = useState<Record<string, PostMeta>>({})
  const [pendingMeta, setPendingMeta] = useState<PostMeta | null>(null)
  const [mutedAuthors, setMutedAuthors] = useState<string[]>([])
  const [scheduled, setScheduled] = useState<ScheduledLocal[]>([])
  const [mentionQuery, setMentionQuery] = useState<string | null>(null)
  const imageRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLInputElement>(null)
  const docRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (composeParam) {
      setComposerOpen(true)
      document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Write a post"]')?.focus()
    }
  }, [composeParam])

  // Attach composer extras (media / audience / quote / alt text) to the post
  // createPost just created — it is always the newest post by me.
  useEffect(() => {
    if (!pendingMeta || !me) return
    const newest = state.posts[0]
    if (newest && newest.authorId === me.id && !metaMap[newest.id]) {
      setMetaMap((prev) => ({ ...prev, [newest.id]: pendingMeta }))
      setPendingMeta(null)
    }
  }, [state.posts, pendingMeta, me, metaMap])

  const posts = useMemo(() => {
    if (!me) return []
    let list = [...allPosts].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    if (tab === 'following') list = list.filter((p) => p.authorId === me.id || me.following.includes(p.authorId))
    if (tab === 'communities') list = list.filter((p) => !!p.communityId)
    if (tab === 'latest') list = [...list]
    if (tab === 'media') list = list.filter((p) => !!p.imageUrl || (metaMap[p.id]?.mediaUrls?.length ?? 0) > 0 || (metaMap[p.id]?.videoUrls?.length ?? 0) > 0)
    if (tab === 'popular') list = [...list].sort((a, b) => (b.likes.length + b.reposts.length * 2) - (a.likes.length + a.reposts.length * 2))
    if (!showReposts) list = list.filter((p) => p.authorId === me.id || !p.reposts.includes(me.id))
    if (mediaOnly) list = list.filter((p) => !!p.imageUrl || (metaMap[p.id]?.mediaUrls?.length ?? 0) > 0 || (metaMap[p.id]?.videoUrls?.length ?? 0) > 0)
    if (q) {
      const needle = q.toLowerCase()
      list = list.filter((p) => {
        const author = state.users.find((u) => u.id === p.authorId)
        return p.text.toLowerCase().includes(needle) || author?.displayName.toLowerCase().includes(needle) || author?.username.toLowerCase().includes(needle)
      })
    }
    return list
  }, [allPosts, state.users, tab, q, me, showReposts, mediaOnly, metaMap])

  const pinnedPosts = useMemo(() => {
    if (!me) return []
    return state.pinnedPostIds.map((id) => allPosts.find((p) => p.id === id)).filter((p): p is Post => !!p)
  }, [state.pinnedPostIds, allPosts, me])

  // "Trending posts" (this label is deliberate — never "Trending topics")
  // is derived from the ONE shared helper getTrendingHashtags
  // (src/lib/trending.ts), the same derivation Explore, Search and the
  // Layout rail use: the most-liked posts among those carrying a top
  // trending tag, falling back to the most-liked posts overall when no
  // post carries a trending tag yet.
  const trending = useMemo(() => {
    const posts = allPosts
    const topTags = new Set(getTrendingHashtags(posts, 5).map((t) => t.tag.slice(1)))
    const tagged = posts.filter((p) => extractHashtags(p.text).some((t) => topTags.has(t)))
    const pool = tagged.length > 0 ? tagged : posts
    return [...pool].sort((a, b) => b.likes.length - a.likes.length).slice(0, 3)
  }, [allPosts])
  const suggestions = useMemo(() => {
    if (!me) return []
    return state.users.filter((u) => u.id !== me.id && !me.following.includes(u.id) && u.status === 'active').slice(0, 3)
  }, [state.users, me])
  const myCommunities = useMemo(() => {
    if (!me) return []
    return state.communities.filter((c) => c.members.some((m) => m.userId === me.id))
  }, [state.communities, me])

  const mentionMatches = useMemo(() => {
    if (mentionQuery === null) return []
    const needle = mentionQuery.toLowerCase()
    return state.users.filter((u) => u.username.toLowerCase().includes(needle) || u.displayName.toLowerCase().includes(needle)).slice(0, 5)
  }, [mentionQuery, state.users])

  if (!me) return null
  const pollsOn = state.featureFlags.polls

  const onTextChange = (value: string) => {
    setText(value)
    const m = value.match(/@([\w]*)$/)
    setMentionQuery(m ? m[1] : null)
  }

  const insertMention = (u: User) => {
    setText((prev) => prev.replace(/@[\w]*$/, `@${u.username} `))
    setMentionQuery(null)
    document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Write a post"]')?.focus()
  }

  const onAttachImages = async (files: FileList | null) => {
    if (!files) return
    const next: ComposerImage[] = []
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) { pushToast({ title: 'Only image files can be attached as photos', kind: 'error' }); continue }
      try { next.push({ url: await fileToDataUrl(file), name: file.name, alt: '' }) } catch { pushToast({ title: 'Could not read that image', kind: 'error' }) }
    }
    setImages((prev) => [...prev, ...next].slice(0, 4))
  }

  const onAttachVideo = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('video/')) return pushToast({ title: 'Choose a video file', kind: 'error' })
    if (file.size > 50 * 1024 * 1024) return pushToast({ title: 'Video is over the 50 MB limit', kind: 'error' })
    try { setVideoUrl(await fileToDataUrl(file)); setVideoName(file.name) } catch { pushToast({ title: 'Could not read that video', kind: 'error' }) }
  }

  const onAttachDoc = (file: File | undefined) => {
    if (!file) return
    if (file.size > 50 * 1024 * 1024) return pushToast({ title: 'Document is over the 50 MB limit', kind: 'error' })
    setDocName(file.name)
    pushToast({ title: 'Document attached', body: file.name, kind: 'success' })
  }

  const resetComposer = () => {
    setText(''); setImages([]); setVideoUrl(undefined); setVideoName(''); setDocName('')
    setShowPoll(false); setPollQuestion(''); setPollOptions(['', '']); setAudience('everyone')
    setScheduledAt(''); setQuoteOf(null); setComposerError(''); setMentionQuery(null)
  }

  const submitPost = () => {
    const body = text.trim()
    let poll: Post['poll']
    if (showPoll && pollsOn) {
      const opts = pollOptions.map((o) => o.trim()).filter(Boolean)
      if (!pollQuestion.trim() || opts.length < 2) { setComposerError('A poll needs a question and at least 2 options.'); return }
      poll = { question: pollQuestion.trim(), options: opts.map((label) => ({ id: uid(), label, votes: [] })), endsAt: new Date(Date.now() + 24 * 3600000).toISOString() }
    }
    if (!body && images.length === 0 && !videoUrl && !docName && !poll && !quoteOf) { setComposerError('Write something, add media, or start a poll before posting.'); return }
    if (scheduledAt) {
      const when = new Date(scheduledAt)
      if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) { setComposerError('Choose a future date and time to schedule this post.'); return }
      setScheduled((prev) => [{ id: uid(), text: body, scheduledAt: when.toISOString(), audience }, ...prev])
      resetComposer()
      setComposerOpen(false)
      pushToast({ title: 'Post scheduled', body: `It will be ready to publish on ${when.toLocaleString()}.`, kind: 'success' })
      return
    }
    const meta: PostMeta = {
      audience,
      altText: images[0]?.alt || undefined,
      mediaUrls: images.length > 0 ? images.map((i) => i.url) : undefined,
      videoUrls: videoUrl ? [videoUrl] : undefined,
      attachments: docName ? [{ name: docName, kind: 'document' }] : undefined,
      quoteOfId: quoteOf?.id,
    }
    const hasMeta = !!(meta.mediaUrls || meta.videoUrls || meta.attachments || meta.quoteOfId || meta.audience !== 'everyone' || meta.altText)
    createPost(body || (poll ? pollQuestion.trim() : quoteOf ? `Quoted @${state.users.find((u) => u.id === quoteOf.authorId)?.username ?? ''}` : ''), { imageUrl: images[0]?.url, poll })
    if (hasMeta) setPendingMeta(meta)
    resetComposer()
    setComposerOpen(false)
    pushToast({ title: 'Posted', body: 'Your post is live on the feed.', kind: 'success' })
  }

  const handleSaveDraft = () => {
    if (!text.trim() && images.length === 0) { setComposerError('Nothing to save — write something first.'); return }
    saveDraft(text.trim() || '[post with attachment]')
    pushToast({ title: 'Draft saved', body: 'Find it under Drafts below the composer.', kind: 'success' })
  }

  const restoreDraft = (id: string, draftText: string) => {
    setText(draftText)
    setComposerOpen(true)
    deleteDraft(id)
    pushToast({ title: 'Draft restored', kind: 'info' })
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'foryou', label: 'For you' },
    { id: 'following', label: 'Following' },
    { id: 'communities', label: 'Communities' },
    { id: 'latest', label: 'Latest' },
    { id: 'media', label: 'Media' },
    { id: 'popular', label: 'Popular' },
  ]

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <h1>Home</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">See what people you follow and the wider community are sharing.</p>

        {q && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-royal/30 bg-lightblue px-4 py-3 dark:border-royal/40 dark:bg-navy-800">
            <p className="text-sm"><span className="text-slate-500 dark:text-slate-400">Results for</span> <strong>“{q}”</strong> · {posts.length} post{posts.length === 1 ? '' : 's'}</p>
            <span className="flex items-center gap-2">
              <button type="button" onClick={() => { saveSearch(q); pushToast({ title: 'Search saved', body: `“${q}” is saved for later.`, kind: 'success' }) }} className="rounded-full px-3 py-1 text-xs font-semibold text-royal hover:bg-royal/10">Save search</button>
              <button type="button" onClick={() => setSearchParams({})} className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-royal hover:bg-royal/10"><X size={14} /> Clear</button>
            </span>
          </div>
        )}

        {state.savedSearches.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-textgrey">Saved searches:</span>
            {state.savedSearches.map((s) => (
              <button key={s} type="button" onClick={() => setSearchParams({ q: s })} className="rounded-full border border-border bg-white px-3 py-1 text-xs font-semibold hover:border-royal hover:text-royal dark:bg-navy-900 dark:border-navy-700">{s}</button>
            ))}
          </div>
        )}

        {!composerOpen ? (
          <Card className="mt-4 p-4">
            <button type="button" onClick={() => setComposerOpen(true)} className="flex w-full items-center gap-3 text-left">
              <Avatar user={me} size={44} />
              <span className="flex-1 rounded-full border border-border bg-mist px-4 py-2.5 text-sm text-textgrey dark:border-navy-700 dark:bg-navy-800">What&apos;s happening?</span>
              <Btn onClick={(e) => { e.stopPropagation(); setComposerOpen(true) }}>Post</Btn>
            </button>
          </Card>
        ) : (
          <Card className="mt-4 p-4">
            <div className="flex gap-3">
              <Avatar user={me} size={44} />
              <div className="min-w-0 flex-1">
                {quoteOf && (
                  <div className="mb-2 flex items-center justify-between rounded-xl border border-border bg-mist px-3 py-2 dark:border-navy-700 dark:bg-navy-800">
                    <p className="min-w-0 truncate text-xs"><span className="font-semibold">Quoting @{state.users.find((u) => u.id === quoteOf.authorId)?.username}:</span> {quoteOf.text}</p>
                    <button type="button" aria-label="Remove quote" onClick={() => setQuoteOf(null)} className="ml-2 shrink-0 rounded-full p-1 text-slate-500 hover:bg-white dark:hover:bg-navy-700"><X size={14} /></button>
                  </div>
                )}
                <div className="relative">
                  <Textarea value={text} onChange={(e) => onTextChange(e.target.value)} rows={3} placeholder="What's happening?" aria-label="Write a post" className="border-0 bg-transparent px-0 focus:outline-none dark:bg-transparent" />
                  {mentionQuery !== null && mentionMatches.length > 0 && (
                    <div className="absolute left-0 top-full z-30 w-64 rounded-xl border border-border bg-white py-1 shadow-lift dark:border-navy-700 dark:bg-navy-800">
                      <p className="px-3 py-1.5 text-xs font-semibold text-textgrey">Mention someone</p>
                      {mentionMatches.map((u) => (
                        <button key={u.id} type="button" onClick={() => insertMention(u)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-mist dark:hover:bg-navy-700">
                          <Avatar user={u} size={28} /><span className="font-semibold">{u.displayName}</span><span className="text-textgrey">@{u.username}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {text.match(URL_RE) && <LinkPreview text={text} />}
                {images.length > 0 && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {images.map((img, i) => (
                      <div key={i} className="relative">
                        <img src={img.url} alt={img.alt || img.name} className="max-h-48 w-full rounded-xl object-cover" />
                        <button type="button" aria-label="Remove image" onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))} className="absolute right-2 top-2 rounded-full bg-navy-950/70 p-1.5 text-white"><X size={16} /></button>
                        <Input value={img.alt} onChange={(e) => setImages((prev) => prev.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} placeholder="Alt text — describe this image" aria-label={`Alt text for image ${i + 1}`} className="mt-1.5 !py-1.5 text-xs" />
                      </div>
                    ))}
                  </div>
                )}
                {videoUrl && (
                  <div className="relative mt-2">
                    <video src={videoUrl} controls className="max-h-64 w-full rounded-xl bg-navy-950" />
                    <button type="button" aria-label="Remove video" onClick={() => { setVideoUrl(undefined); setVideoName('') }} className="absolute right-2 top-2 rounded-full bg-navy-950/70 p-1.5 text-white"><X size={16} /></button>
                    <p className="mt-1 text-xs text-textgrey">{videoName}</p>
                  </div>
                )}
                {docName && (
                  <p className="mt-2 flex items-center justify-between rounded-xl border border-border bg-mist px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800">
                    <span className="flex items-center gap-2"><FileText size={16} className="text-royal" />{docName}</span>
                    <button type="button" aria-label="Remove document" onClick={() => setDocName('')} className="rounded-full p-1 text-slate-500 hover:bg-white"><X size={14} /></button>
                  </p>
                )}
                {showPoll && pollsOn && (
                  <div className="mt-2 space-y-2 rounded-xl border border-border p-3 dark:border-navy-700">
                    <Input value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} placeholder="Poll question" aria-label="Poll question" />
                    {pollOptions.map((opt, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <Input value={opt} onChange={(e) => setPollOptions((prev) => prev.map((o, j) => (j === i ? e.target.value : o)))} placeholder={`Option ${i + 1}`} aria-label={`Poll option ${i + 1}`} />
                        {pollOptions.length > 2 && (
                          <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => setPollOptions((prev) => prev.filter((_, j) => j !== i))} className="rounded-full p-1.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-800"><X size={16} /></button>
                        )}
                      </div>
                    ))}
                    {pollOptions.length < 4 && (
                      <button type="button" onClick={() => setPollOptions((prev) => [...prev, ''])} className="text-xs font-semibold text-royal">+ Add option</button>
                    )}
                  </div>
                )}
                {composerError && <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 dark:bg-rose-950 dark:text-rose-300" role="alert">{composerError}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor="composer-audience">Who can see this post</label>
                  <select id="composer-audience" value={audience} onChange={(e) => setAudience(e.target.value as Audience)} className="rounded-xl border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800">
                    <option value="everyone">Everyone</option>
                    <option value="followers">Followers only</option>
                    <option value="close">Close friends</option>
                  </select>
                  <label className="sr-only" htmlFor="composer-schedule">Schedule this post</label>
                  <input id="composer-schedule" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="rounded-xl border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800" title="Schedule this post" />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-border pt-3 dark:border-navy-800">
                  <input ref={imageRef} type="file" accept="image/*" multiple className="hidden" aria-label="Attach photos" onChange={(e) => { void onAttachImages(e.target.files); e.target.value = '' }} />
                  <input ref={videoRef} type="file" accept="video/*" className="hidden" aria-label="Attach a video" onChange={(e) => { void onAttachVideo(e.target.files?.[0]); e.target.value = '' }} />
                  <input ref={docRef} type="file" accept=".pdf,.doc,.docx,.txt,.zip" className="hidden" aria-label="Attach a document" onChange={(e) => { onAttachDoc(e.target.files?.[0]); e.target.value = '' }} />
                  <button type="button" onClick={() => imageRef.current?.click()} aria-label="Add photos" className="rounded-full p-2 text-royal hover:bg-lightblue dark:hover:bg-navy-800"><ImageIcon size={20} /></button>
                  <button type="button" onClick={() => videoRef.current?.click()} aria-label="Add a video" className="rounded-full p-2 text-royal hover:bg-lightblue dark:hover:bg-navy-800"><Video size={20} /></button>
                  <button type="button" onClick={() => docRef.current?.click()} aria-label="Attach a document" className="rounded-full p-2 text-royal hover:bg-lightblue dark:hover:bg-navy-800"><FileText size={20} /></button>
                  {pollsOn && (
                    <button type="button" onClick={() => setShowPoll((v) => !v)} aria-label="Add a poll" aria-pressed={showPoll} className={cx('rounded-full p-2 hover:bg-lightblue dark:hover:bg-navy-800', showPoll ? 'text-royal' : 'text-slate-500 dark:text-slate-400')}><BarChart3 size={20} /></button>
                  )}
                  <span className="ml-auto flex items-center gap-2">
                    <Btn variant="ghost" onClick={handleSaveDraft}>Save draft</Btn>
                    <Btn variant="outline" onClick={() => { resetComposer(); setComposerOpen(false) }}>Cancel</Btn>
                    <Btn onClick={submitPost} disabled={!text.trim() && images.length === 0 && !videoUrl && !docName && !(showPoll && pollQuestion.trim()) && !quoteOf}>
                      {scheduledAt ? <><Clock size={15} /> Schedule</> : 'Post'}
                    </Btn>
                  </span>
                </div>
              </div>
            </div>
          </Card>
        )}

        {state.drafts.length > 0 && (
          <Card className="mt-4 p-4">
            <button type="button" onClick={() => setShowDrafts((v) => !v)} className="flex w-full items-center justify-between text-left" aria-expanded={showDrafts}>
              <span className="flex items-center gap-2 text-sm font-bold"><FileText size={16} className="text-royal" /> Drafts ({state.drafts.length})</span>
              <ChevronDown size={16} className={cx('transition-transform', showDrafts && 'rotate-180')} />
            </button>
            {showDrafts && (
              <ul className="mt-3 space-y-2">
                {state.drafts.map((d) => (
                  <li key={d.id} className="flex items-center gap-2 rounded-xl border border-border bg-mist px-3 py-2 dark:border-navy-700 dark:bg-navy-800">
                    <span className="min-w-0 flex-1 truncate text-sm">{d.text}</span>
                    <span className="shrink-0 text-xs text-textgrey">{timeAgo(d.createdAt)}</span>
                    <Btn variant="outline" className="!px-3 !py-1.5 text-xs" onClick={() => restoreDraft(d.id, d.text)}>Restore</Btn>
                    <button type="button" aria-label="Delete draft" onClick={() => { deleteDraft(d.id); pushToast({ title: 'Draft deleted', kind: 'info' }) }} className="rounded-full p-1.5 text-slate-500 hover:bg-white dark:hover:bg-navy-700"><X size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {scheduled.length > 0 && (
          <Card className="mt-4 p-4">
            <h2 className="flex items-center gap-2 text-base font-bold"><CalendarClock size={17} className="text-royal" /> Scheduled posts ({scheduled.length})</h2>
            <ul className="mt-3 space-y-2">
              {scheduled.map((s) => (
                <li key={s.id} className="flex items-center gap-2 rounded-xl border border-border bg-mist px-3 py-2 dark:border-navy-700 dark:bg-navy-800">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{s.text || '(no text)'}</span>
                    <span className="text-xs text-textgrey">For {new Date(s.scheduledAt).toLocaleString()} · {s.audience}</span>
                  </span>
                  <Btn variant="outline" className="!px-3 !py-1.5 text-xs" onClick={() => { createPost(s.text); setScheduled((prev) => prev.filter((x) => x.id !== s.id)); pushToast({ title: 'Scheduled post published', kind: 'success' }) }}>Post now</Btn>
                  <button type="button" aria-label="Cancel scheduled post" onClick={() => setScheduled((prev) => prev.filter((x) => x.id !== s.id))} className="rounded-full p-1.5 text-slate-500 hover:bg-white"><X size={15} /></button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Feed">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cx('rounded-full px-4 py-2 text-sm font-semibold transition-colors', tab === t.id ? 'bg-navy-900 text-white shadow-soft dark:bg-royal' : 'bg-white text-slate-600 border border-border dark:bg-navy-900 dark:border-navy-700 dark:text-slate-300')}>
              {t.label}
            </button>
          ))}
          <span className="ml-auto">
            <Btn variant="outline" className="!px-3 !py-1.5 text-xs" onClick={() => setShowPrefs((v) => !v)}>Feed preferences</Btn>
          </span>
        </div>

        {showPrefs && (
          <Card className="mt-3 p-4">
            <p className="text-sm font-bold">Feed preferences</p>
            <div className="mt-3 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm">Show reposts</span>
                <Toggle checked={showReposts} onChange={setShowReposts} label="Show reposts" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm">Media only</span>
                <Toggle checked={mediaOnly} onChange={setMediaOnly} label="Media only" />
              </div>
            </div>
          </Card>
        )}

        {pinnedPosts.length > 0 && tab === 'foryou' && (
          <div className="mt-4">
            <h2 className="mb-2 flex items-center gap-2 text-base font-bold"><Pin size={16} className="text-royal" /> Pinned</h2>
            <div className="space-y-4">
              {pinnedPosts.map((p) => (
                <PostCard key={p.id} post={p} meta={metaMap[p.id]} muted={mutedAuthors.includes(p.authorId)} onMute={(id) => setMutedAuthors((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])} onBlock={(id) => { blockUser(id); pushToast({ title: 'User blocked', kind: 'success' }) }} onQuote={(pp) => { setQuoteOf(pp); setComposerOpen(true) }} />
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 space-y-4">
          {loading ? (
            <>
              {[0, 1, 2].map((i) => (
                <Card key={i} className="p-5">
                  <div className="flex gap-3"><Skeleton className="h-11 w-11 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></div></div>
                  <Skeleton className="mt-4 h-40 w-full" />
                </Card>
              ))}
            </>
          ) : feedError ? (
            <Card>
              <EmptyState
                icon={<Search size={26} />}
                title="Could not load the feed"
                body="Something went wrong while loading posts. Your posts are safe — try again."
                action={<Btn onClick={() => void feedQuery.refetch()}>Try again</Btn>}
              />
            </Card>
          ) : posts.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Search size={26} />}
                title={q ? `No posts match “${q}”` : tab === 'following' ? 'Nothing from people you follow yet' : tab === 'communities' ? 'No community posts yet' : tab === 'media' ? 'No media posts yet' : 'No posts yet'}
                body={q ? 'Try a different word or clear the search.' : tab === 'following' ? 'Follow people to fill this feed with their posts.' : tab === 'communities' ? 'Join a community to see its posts here.' : 'Be the first to share something.'}
                action={q ? <Btn variant="outline" onClick={() => setSearchParams({})}>Clear search</Btn> : <Btn onClick={() => setComposerOpen(true)}>Write a post</Btn>}
              />
            </Card>
          ) : (
            posts.filter((p) => !pinnedPosts.some((pp) => pp.id === p.id && tab === 'foryou')).map((p) => (
              <PostCard key={p.id} post={p} meta={metaMap[p.id]} muted={mutedAuthors.includes(p.authorId)} onMute={(id) => setMutedAuthors((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])} onBlock={(id) => { blockUser(id); pushToast({ title: 'User blocked', kind: 'success' }) }} onQuote={(pp) => { setQuoteOf(pp); setComposerOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
            ))
          )}
        </div>

        {!loading && !feedError && posts.length > 0 && (
          <div className="mt-5 text-center">
            {(tab === 'foryou' || tab === 'latest') && totalPosts > 0 && (
              <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">
                Showing {posts.length} of {totalPosts.toLocaleString()} posts
              </p>
            )}
            {feedQuery.hasNextPage ? (
              <Btn variant="outline" onClick={() => void feedQuery.fetchNextPage()} disabled={feedQuery.isFetchingNextPage}>
                {feedQuery.isFetchingNextPage ? 'Loading…' : 'Load more posts'}
              </Btn>
            ) : (
              allPosts.length > 50 && <p className="text-sm text-slate-500 dark:text-slate-400">You&rsquo;ve reached the end of the feed.</p>
            )}
          </div>
        )}
      </div>

      <aside className="hidden space-y-4 lg:block">
        <Card className="p-4">
          <h2 className="flex items-center gap-2 text-base font-bold"><TrendingUp size={18} className="text-royal" />Trending posts</h2>
          {trending.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No trending posts yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {trending.map((p) => {
                const a = state.users.find((u) => u.id === p.authorId)
                if (!a) return null
                return (
                  <li key={p.id} className="flex items-start gap-2.5">
                    <Avatar user={a} size={32} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{a.displayName}</p>
                      <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{p.text}</p>
                      <p className="mt-0.5 text-xs font-semibold text-rose-600">♥ {p.likes.length} like{p.likes.length === 1 ? '' : 's'}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="flex items-center gap-2 text-base font-bold"><Users size={18} className="text-royal" />Who to follow</h2>
          {suggestions.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">You are following everyone here.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {suggestions.map((u) => (
                <li key={u.id} className="flex items-center gap-2.5">
                  <Avatar user={u} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-sm font-semibold">{u.displayName}{u.verified && <VerifiedBadge size={12} />}</p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">@{u.username}</p>
                  </div>
                  <Btn variant="outline" className="px-3 py-1.5 text-xs" onClick={() => follow(u.id)}>Follow</Btn>
                </li>
              ))}
            </ul>
          )}
          {me.following.length > 0 && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Following {me.following.length} {me.following.length === 1 ? 'person' : 'people'} — tap a name on a post to open their profile and unfollow.</p>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="text-base font-bold">Your communities</h2>
          {myCommunities.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">You have not joined any communities yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {myCommunities.map((c) => (
                <li key={c.id}>
                  <Link to={`/communities/${c.id}`} className="flex items-center gap-2.5 rounded-xl px-2 py-2 hover:bg-mist dark:hover:bg-navy-800">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ background: c.color }}>{c.name.slice(0, 1)}</span>
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold">{c.name}</span><span className="block text-xs text-slate-500 dark:text-slate-400">{c.members.length} members</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link to="/communities" className="mt-3 inline-block text-sm font-semibold text-royal">Browse all communities →</Link>
        </Card>

        <Card className="p-4">
          <h2 className="flex items-center gap-2 text-base font-bold"><Globe size={17} className="text-royal" /> Explore more</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/bookmarks" className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-royal hover:text-royal dark:border-navy-700">Bookmarks</Link>
            <Link to="/lists" className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-royal hover:text-royal dark:border-navy-700">Lists</Link>
            <Link to="/media" className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-royal hover:text-royal dark:border-navy-700">Media centre</Link>
            <Link to="/moments" className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-royal hover:text-royal dark:border-navy-700">Moments</Link>
          </div>
        </Card>
      </aside>
    </div>
  )
}
