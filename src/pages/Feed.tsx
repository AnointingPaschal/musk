import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  BarChart3, Bookmark, Flag, Heart, Image as ImageIcon, MessageCircle, Repeat2,
  Search, Share2, Smile, TrendingUp, Users, X,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { fileToDataUrl, timeAgo, uid } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, Skeleton, Textarea, VerifiedBadge } from '../components/ui'
import { cx } from '../lib/utils'
import type { Post } from '../lib/types'

const REACT_EMOJIS = ['❤️', '👍', '😂', '🔥', '🎉']

function PostCard({ post }: { post: Post }) {
  const { state, me, toggleLike, reactPost, addComment, toggleRepost, toggleSave, votePoll, reportPost, pushToast } = useStore()
  const author = state.users.find((u) => u.id === post.authorId)
  const [showComments, setShowComments] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [showReactions, setShowReactions] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reason, setReason] = useState('Spam')
  if (!me || !author) return null
  const liked = post.likes.includes(me.id)
  const reposted = post.reposts.includes(me.id)
  const saved = post.savedBy.includes(me.id)
  const totalVotes = post.poll ? post.poll.options.reduce((n, o) => n + o.votes.length, 0) : 0
  const myVote = post.poll?.options.find((o) => o.votes.includes(me.id))

  const share = async () => {
    const link = `${window.location.origin}/?post=${post.id}`
    try {
      await navigator.clipboard.writeText(link)
      pushToast({ title: 'Link copied', body: 'Share this post with anyone.', kind: 'success' })
    } catch {
      pushToast({ title: 'Link ready', body: link, kind: 'info' })
    }
  }

  const submitComment = () => {
    const text = commentText.trim()
    if (!text) return
    addComment(post.id, text)
    setCommentText('')
  }

  return (
    <Card className="p-4 sm:p-5">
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
          </div>
          <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800 dark:text-slate-100">{post.text}</p>
        </div>
      </div>

      {post.imageUrl && (
        <img src={post.imageUrl} alt="Post attachment" className="mt-3 max-h-[420px] w-full rounded-2xl object-cover" />
      )}

      {post.poll && (
        <div className="mt-3 rounded-2xl border border-slate-200 dark:border-navy-700 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold"><BarChart3 size={16} className="text-violet dark:text-cyanx" />{post.poll.question}</p>
          <div className="mt-2 space-y-2">
            {post.poll.options.map((opt) => {
              const pct = totalVotes === 0 ? 0 : Math.round((opt.votes.length / totalVotes) * 100)
              const mine = myVote?.id === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => votePoll(post.id, opt.id)}
                  aria-pressed={mine}
                  aria-label={`Vote for ${opt.label}`}
                  className={cx('relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-sm transition-colors', mine ? 'border-violet bg-violet/10 dark:border-cyanx' : 'border-slate-200 hover:border-violet/50 dark:border-navy-600')}
                >
                  <span className="absolute inset-y-0 left-0 bg-violet/15 dark:bg-cyanx/15" style={{ width: `${pct}%` }} aria-hidden="true" />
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
            <button key={r.emoji} type="button" onClick={() => reactPost(post.id, r.emoji)} aria-label={`React ${r.emoji}`} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold dark:bg-navy-800">
              {r.emoji} {r.userIds.length}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3 dark:border-navy-800">
        <button type="button" onClick={() => toggleLike(post.id)} aria-pressed={liked} aria-label="Like" className={cx('flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors', liked ? 'text-rose-600' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800')}>
          <Heart size={18} fill={liked ? 'currentColor' : 'none'} />{post.likes.length > 0 && post.likes.length}
        </button>
        <div className="relative">
          <button type="button" onClick={() => setShowReactions((v) => !v)} aria-label="React to post" aria-expanded={showReactions} className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800">
            <Smile size={18} />React
          </button>
          {showReactions && (
            <div className="absolute bottom-10 left-0 z-20 flex gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-lift dark:border-navy-600 dark:bg-navy-800" role="menu">
              {REACT_EMOJIS.map((e) => (
                <button key={e} type="button" aria-label={`React ${e}`} onClick={() => { reactPost(post.id, e); setShowReactions(false) }} className="rounded-xl p-1.5 text-xl hover:bg-slate-100 dark:hover:bg-navy-700">{e}</button>
              ))}
            </div>
          )}
        </div>
        <button type="button" onClick={() => setShowComments((v) => !v)} aria-label="Comments" aria-expanded={showComments} className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800">
          <MessageCircle size={18} />{post.comments.length > 0 && post.comments.length}
        </button>
        <button type="button" onClick={() => toggleRepost(post.id)} aria-pressed={reposted} aria-label="Repost" className={cx('flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors', reposted ? 'text-emerald-600' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800')}>
          <Repeat2 size={18} />{post.reposts.length > 0 && post.reposts.length}
        </button>
        <button type="button" onClick={() => toggleSave(post.id)} aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save post'} className={cx('flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors', saved ? 'text-violet dark:text-cyanx' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800')}>
          <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={share} aria-label="Share post" className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800">
          <Share2 size={18} />
        </button>
        <button type="button" onClick={() => setReportOpen(true)} aria-label="Report post" className="ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800">
          <Flag size={16} />
        </button>
      </div>

      {showComments && (
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 dark:border-navy-800">
          {post.comments.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No comments yet — be the first to reply.</p>}
          {post.comments.map((c) => {
            const cu = state.users.find((u) => u.id === c.authorId)
            if (!cu) return null
            return (
              <div key={c.id} className="flex items-start gap-2.5">
                <Avatar user={cu} size={32} />
                <div className="min-w-0 flex-1 rounded-2xl bg-slate-100 px-3 py-2 dark:bg-navy-800">
                  <p className="text-xs font-semibold">{cu.displayName} <span className="font-normal text-slate-500 dark:text-slate-400">· {timeAgo(c.createdAt)}</span></p>
                  <p className="mt-0.5 text-sm">{c.text}</p>
                </div>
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
        <select id="report-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800">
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

type Tab = 'foryou' | 'following' | 'saved'

export default function FeedPage() {
  const { state, me, createPost, follow, pushToast } = useStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const q = (searchParams.get('q') ?? '').trim()
  const [tab, setTab] = useState<Tab>('foryou')
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined)
  const [imageName, setImageName] = useState('')
  const [showPoll, setShowPoll] = useState(false)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState<string[]>(['', ''])
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 600)
    return () => clearTimeout(t)
  }, [])

  const posts = useMemo(() => {
    if (!me) return []
    let list = [...state.posts].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    if (tab === 'following') list = list.filter((p) => p.authorId === me.id || me.following.includes(p.authorId))
    if (tab === 'saved') list = list.filter((p) => p.savedBy.includes(me.id))
    if (q) {
      const needle = q.toLowerCase()
      list = list.filter((p) => {
        const author = state.users.find((u) => u.id === p.authorId)
        return p.text.toLowerCase().includes(needle) || author?.displayName.toLowerCase().includes(needle) || author?.username.toLowerCase().includes(needle)
      })
    }
    return list
  }, [state.posts, state.users, tab, q, me])

  const trending = useMemo(() => [...state.posts].sort((a, b) => b.likes.length - a.likes.length).slice(0, 3), [state.posts])
  const suggestions = useMemo(() => {
    if (!me) return []
    return state.users.filter((u) => u.id !== me.id && !me.following.includes(u.id) && u.status === 'active').slice(0, 3)
  }, [state.users, me])
  const myCommunities = useMemo(() => {
    if (!me) return []
    return state.communities.filter((c) => c.members.some((m) => m.userId === me.id))
  }, [state.communities, me])

  if (!me) return null
  const pollsOn = state.featureFlags.polls

  const onAttach = async (file: File | undefined) => {
    if (!file) return
    try {
      const url = await fileToDataUrl(file)
      setImageUrl(url)
      setImageName(file.name)
    } catch {
      pushToast({ title: 'Could not attach that image', body: 'Please try another file.', kind: 'error' })
    }
  }

  const submitPost = () => {
    const body = text.trim()
    let poll: Post['poll']
    if (showPoll && pollsOn) {
      const opts = pollOptions.map((o) => o.trim()).filter(Boolean)
      if (!pollQuestion.trim() || opts.length < 2) {
        pushToast({ title: 'Poll needs a question and at least 2 options', kind: 'error' })
        return
      }
      poll = { question: pollQuestion.trim(), options: opts.map((label) => ({ id: uid(), label, votes: [] })), endsAt: new Date(Date.now() + 24 * 3600000).toISOString() }
    }
    if (!body && !imageUrl && !poll) return
    createPost(body || (poll ? pollQuestion.trim() : ''), { imageUrl, poll })
    setText('')
    setImageUrl(undefined)
    setImageName('')
    setShowPoll(false)
    setPollQuestion('')
    setPollOptions(['', ''])
    pushToast({ title: 'Posted', body: 'Your post is live on the feed.', kind: 'success' })
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'foryou', label: 'For you' },
    { id: 'following', label: 'Following' },
    { id: 'saved', label: 'Saved' },
  ]

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Home</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">See what people you follow and the wider community are sharing.</p>

        {q && (
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-violet/30 bg-violet/5 px-4 py-3 dark:border-cyanx/30 dark:bg-cyanx/5">
            <p className="text-sm"><span className="text-slate-500 dark:text-slate-400">Results for</span> <strong>“{q}”</strong> · {posts.length} post{posts.length === 1 ? '' : 's'}</p>
            <button type="button" onClick={() => setSearchParams({})} className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-violet hover:bg-violet/10 dark:text-cyanx"><X size={14} /> Clear</button>
          </div>
        )}

        <Card className="mt-4 p-4">
          <div className="flex gap-3">
            <Avatar user={me} size={44} />
            <div className="min-w-0 flex-1">
              <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="What's happening?" aria-label="Write a post" className="border-0 bg-transparent px-0 focus:outline-none dark:bg-transparent" />
              {imageUrl && (
                <div className="relative mt-2">
                  <img src={imageUrl} alt={imageName || 'Attached image'} className="max-h-64 w-full rounded-2xl object-cover" />
                  <button type="button" aria-label="Remove image" onClick={() => { setImageUrl(undefined); setImageName('') }} className="absolute right-2 top-2 rounded-full bg-navy-950/70 p-1.5 text-white"><X size={16} /></button>
                </div>
              )}
              {showPoll && pollsOn && (
                <div className="mt-2 space-y-2 rounded-2xl border border-slate-200 p-3 dark:border-navy-700">
                  <Input value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} placeholder="Poll question" aria-label="Poll question" />
                  {pollOptions.map((opt, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input value={opt} onChange={(e) => setPollOptions((prev) => prev.map((o, j) => (j === i ? e.target.value : o)))} placeholder={`Option ${i + 1}`} aria-label={`Poll option ${i + 1}`} />
                      {pollOptions.length > 2 && (
                        <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => setPollOptions((prev) => prev.filter((_, j) => j !== i))} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800"><X size={16} /></button>
                      )}
                    </div>
                  ))}
                  {pollOptions.length < 4 && (
                    <button type="button" onClick={() => setPollOptions((prev) => [...prev, ''])} className="text-xs font-semibold text-violet dark:text-cyanx">+ Add option</button>
                  )}
                </div>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3 dark:border-navy-800">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="Attach an image" onChange={(e) => { void onAttach(e.target.files?.[0]); e.target.value = '' }} />
                <button type="button" onClick={() => fileRef.current?.click()} aria-label="Add a photo" className="rounded-full p-2 text-violet hover:bg-violet/10 dark:text-cyanx"><ImageIcon size={20} /></button>
                {pollsOn && (
                  <button type="button" onClick={() => setShowPoll((v) => !v)} aria-label="Add a poll" aria-pressed={showPoll} className={cx('rounded-full p-2 hover:bg-violet/10', showPoll ? 'text-violet dark:text-cyanx' : 'text-slate-500 dark:text-slate-400')}><BarChart3 size={20} /></button>
                )}
                <span className="ml-auto text-xs text-slate-400">{imageName}</span>
                <Btn onClick={submitPost} disabled={!text.trim() && !imageUrl && !(showPoll && pollQuestion.trim())}>Post</Btn>
              </div>
            </div>
          </div>
        </Card>

        <div className="mt-5 flex gap-2" role="tablist" aria-label="Feed">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cx('rounded-full px-4 py-2 text-sm font-semibold transition-colors', tab === t.id ? 'gradient-bg text-white shadow-soft' : 'bg-white text-slate-600 border border-slate-200 dark:bg-navy-900 dark:border-navy-700 dark:text-slate-300')}>
              {t.label}
            </button>
          ))}
        </div>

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
          ) : posts.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Search size={26} />}
                title={q ? `No posts match “${q}”` : tab === 'saved' ? 'Nothing saved yet' : tab === 'following' ? 'Nothing from people you follow yet' : 'No posts yet'}
                body={q ? 'Try a different word or clear the search.' : tab === 'saved' ? 'Tap the bookmark on any post to keep it here.' : tab === 'following' ? 'Follow people to fill this feed with their posts.' : 'Be the first to share something.'}
                action={q ? <Btn variant="outline" onClick={() => setSearchParams({})}>Clear search</Btn> : undefined}
              />
            </Card>
          ) : (
            posts.map((p) => <PostCard key={p.id} post={p} />)
          )}
        </div>
      </div>

      <aside className="hidden space-y-4 lg:block">
        <Card className="p-4">
          <h2 className="flex items-center gap-2 font-display text-base font-bold"><TrendingUp size={18} className="text-violet dark:text-cyanx" />Trending</h2>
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
          <h2 className="flex items-center gap-2 font-display text-base font-bold"><Users size={18} className="text-violet dark:text-cyanx" />Who to follow</h2>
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
          <h2 className="font-display text-base font-bold">Your communities</h2>
          {myCommunities.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">You have not joined any communities yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {myCommunities.map((c) => (
                <li key={c.id}>
                  <Link to={`/communities/${c.id}`} className="flex items-center gap-2.5 rounded-xl px-2 py-2 hover:bg-slate-100 dark:hover:bg-navy-800">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ background: c.color }}>{c.name.slice(0, 1)}</span>
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold">{c.name}</span><span className="block text-xs text-slate-500 dark:text-slate-400">{c.members.length} members</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link to="/communities" className="mt-3 inline-block text-sm font-semibold text-violet dark:text-cyanx">Browse all communities →</Link>
        </Card>
      </aside>
    </div>
  )
}
