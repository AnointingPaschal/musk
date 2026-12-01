import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BadgeCheck, Ban, Bookmark, CalendarDays, Edit3, Eye, EyeOff, FileText, Flag, Globe, Heart, Image as ImageIcon, Link2, MapPin, MessageCircle, MessageSquare, Repeat2, Send, ShieldCheck, UserPlus, UserRound, UserX, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { cx, fileToDataUrl, timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, Textarea, Toggle, VerifiedBadge } from '../components/ui'
import type { User } from '../lib/types'

const AVATAR_COLORS = ['#142B4A', '#2864DC', '#64748B', '#F59E0B', '#16865B', '#0B1729', '#E21D24', '#234876']

type ProfileTab = 'posts' | 'replies' | 'media' | 'articles' | 'likes' | 'communities'

const TABS: { id: ProfileTab; label: string }[] = [
  { id: 'posts', label: 'Posts' },
  { id: 'replies', label: 'Replies' },
  { id: 'media', label: 'Media' },
  { id: 'articles', label: 'Articles' },
  { id: 'likes', label: 'Likes' },
  { id: 'communities', label: 'Communities' },
]

export default function ProfilePage() {
  const { state, me, updateProfile, follow, unfollow, blockUser, unblockUser, createDm, requestVerification, toggleLike, addComment, toggleSave, toggleRepost, decideFollowRequest, removeFollower, createArticle, publishArticle, deleteArticle, likeArticle, pushToast } = useStore()
  const { username } = useParams()
  const navigate = useNavigate()

  const user: User | undefined = useMemo(() => {
    if (!username) return me ?? undefined
    return state.users.find((u) => u.username.toLowerCase() === username.toLowerCase())
  }, [username, me, state.users])

  const isOwn = !!me && !!user && me.id === user.id
  const isFollowing = !!me && !!user && me.following.includes(user.id)
  const isBlocked = !!me && !!user && me.blocked.includes(user.id)
  const alreadyRequested = !!user && state.verificationRequests.some((r) => r.userId === user.id && r.status === 'pending')

  const [tab, setTab] = useState<ProfileTab>('posts')
  const [listKind, setListKind] = useState<'followers' | 'following' | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmBlock, setConfirmBlock] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('Impersonation')
  const [impersonationReported, setImpersonationReported] = useState(false)
  const [muted, setMuted] = useState(false)
  const [editName, setEditName] = useState('')
  const [editUsername, setEditUsername] = useState('')
  const [editBio, setEditBio] = useState('')
  const [editColor, setEditColor] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editWebsite, setEditWebsite] = useState('')
  // Location / website are not fields on the User type, so they live in
  // this page's local extras (per user id) for the session.
  const [extras, setExtras] = useState<Record<string, { location: string; website: string }>>({})
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({})
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({})
  const [articleOpen, setArticleOpen] = useState(false)
  const [artTitle, setArtTitle] = useState('')
  const [artBody, setArtBody] = useState('')
  const [artTags, setArtTags] = useState('')
  const [artError, setArtError] = useState('')

  const openEdit = () => {
    if (!user) return
    setEditName(user.displayName)
    setEditUsername(user.username)
    setEditBio(user.bio)
    setEditColor(user.avatarColor)
    setEditLocation(extras[user.id]?.location ?? '')
    setEditWebsite(extras[user.id]?.website ?? '')
    setEditOpen(true)
  }

  const saveEdit = () => {
    if (!user) return
    const name = editName.trim()
    const uname = editUsername.trim()
    if (name.length < 2) return pushToast({ title: 'Display name too short', kind: 'error' })
    if (uname.length < 3 || uname.length > 20 || !/^[a-zA-Z0-9_]+$/.test(uname)) {
      return pushToast({ title: 'Username must be 3–20 characters, letters, numbers and underscores only', kind: 'error' })
    }
    const taken = state.users.some((u) => u.id !== user.id && u.username.toLowerCase() === uname.toLowerCase())
    if (taken) return pushToast({ title: 'That username is already taken', kind: 'error' })
    updateProfile({ displayName: name, username: uname, bio: editBio.trim(), avatarColor: editColor })
    setExtras((prev) => ({ ...prev, [user.id]: { location: editLocation.trim(), website: editWebsite.trim() } }))
    pushToast({ title: 'Profile updated', kind: 'success' })
    setEditOpen(false)
  }

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return pushToast({ title: 'Choose an image file', kind: 'error' })
    try {
      const dataUrl = await fileToDataUrl(file)
      updateProfile({ avatarUrl: dataUrl })
      pushToast({ title: 'Profile photo updated', kind: 'success' })
    } catch {
      pushToast({ title: 'Could not read that image', kind: 'error' })
    }
  }

  const handleMessage = () => {
    if (!user) return
    if (isBlocked) return pushToast({ title: 'Unblock this person to message them', kind: 'error' })
    const convId = createDm(user.id)
    navigate(`/chat?conversation=${convId}`)
  }

  const handleBlock = () => {
    if (!user) return
    blockUser(user.id)
    pushToast({ title: `You blocked @${user.username}`, body: 'You will not see their posts or messages.', kind: 'success' })
    setConfirmBlock(false)
  }

  const handleVerification = () => {
    requestVerification('user')
    pushToast({ title: 'Verification request sent', body: 'We will review your profile and let you know.', kind: 'success' })
  }

  const submitArticle = (publish: boolean) => {
    if (artTitle.trim().length < 3) { setArtError('Give your article a title of at least 3 characters.'); return }
    if (artBody.trim().length < 20) { setArtError('Write at least 20 characters of body text.'); return }
    const tags = artTags.split(',').map((t) => t.trim()).filter(Boolean)
    createArticle(artTitle.trim(), artBody.trim(), { tags, status: publish ? 'published' : 'draft', excerpt: artBody.trim().slice(0, 140) })
    setArtTitle(''); setArtBody(''); setArtTags(''); setArtError(''); setArticleOpen(false)
  }

  if (!user) {
    return (
      <div>
        <EmptyState
          icon={<UserRound size={26} />}
          title="Profile not found"
          body="This person may have changed their username or their profile is no longer available."
          action={<Btn onClick={() => navigate('/')}>Back to home</Btn>}
        />
      </div>
    )
  }

  const listUsers = (ids: string[]) => ids.map((id) => state.users.find((u) => u.id === id)).filter((u): u is User => !!u)
  const followers = listUsers(user.followers)
  const following = listUsers(user.following)
  const posts = state.posts.filter((p) => p.authorId === user.id).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  const pinnedPosts = state.pinnedPostIds.map((id) => posts.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p)
  const likedPosts = state.posts.filter((p) => me && p.likes.includes(user.id)).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  const replies = state.posts.flatMap((p) => p.comments.filter((c) => c.authorId === user.id).map((c) => ({ post: p, comment: c }))).sort((a, b) => +new Date(b.comment.createdAt) - +new Date(a.comment.createdAt))
  const mediaPosts = posts.filter((p) => !!p.imageUrl)
  const myMediaFiles = state.media.filter((f) => f.ownerId === user.id)
  const myArticles = state.articles.filter((a) => a.authorId === user.id).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  const myCommunities = state.communities.filter((c) => c.members.some((m) => m.userId === user.id))
  const incomingRequests = isOwn ? state.followRequests.filter((r) => r.toId === user.id && r.status === 'pending') : []
  const outgoingRequests = isOwn ? state.followRequests.filter((r) => r.fromId === user.id && r.status === 'pending') : []
  const joined = new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const extra = extras[user.id] ?? { location: '', website: '' }
  const badges: string[] = []
  if (user.verified) badges.push('Verified')
  if (Date.now() - new Date(user.createdAt).getTime() > 90 * 86400000) badges.push('Early member')
  if (posts.length >= 2) badges.push('Active poster')
  if (myCommunities.length > 0) badges.push('Community member')
  if (myArticles.length > 0) badges.push('Writer')

  return (
    <div className="mx-auto max-w-3xl">
      <Card className="overflow-hidden">
        {/* Solid navy cover with a CSS dot pattern built from plain shapes — no gradients. */}
        <div className="relative h-32 overflow-hidden bg-navy-900 dark:bg-navy-950" aria-hidden="true">
          <span className="absolute -right-8 -top-10 h-36 w-36 rounded-full border-[22px] border-navy-800" />
          <span className="absolute -bottom-12 left-16 h-28 w-28 rounded-full border-[18px] border-royal/30" />
          <span className="absolute left-8 top-6 h-3 w-3 rounded-full bg-royal" />
          <span className="absolute left-24 top-16 h-2 w-2 rounded-full bg-white/40" />
          <span className="absolute right-32 top-8 h-2 w-2 rounded-full bg-white/30" />
          <span className="absolute right-48 bottom-4 h-3 w-3 rounded-full bg-royal/60" />
          <span className="absolute bottom-0 left-0 h-1 w-full bg-royal" />
        </div>
        <div className="p-5 sm:p-6">
          <div className="-mt-16 flex items-end justify-between gap-3">
            <div className="rounded-full border-4 border-white dark:border-navy-900">
              <Avatar user={user} size={96} showOnline />
            </div>
            <div className="flex flex-wrap gap-2 pb-1">
              {isOwn ? (
                <Btn variant="outline" onClick={openEdit}><Edit3 size={15} /> Edit profile</Btn>
              ) : (
                <>
                  <Btn variant={isFollowing ? 'outline' : 'primary'} onClick={() => (isFollowing ? unfollow(user.id) : follow(user.id))}>
                    <UserPlus size={15} /> {isFollowing ? 'Following' : 'Follow'}
                  </Btn>
                  <Btn variant="secondary" onClick={handleMessage}><MessageSquare size={15} /> Message</Btn>
                  <Btn variant="ghost" onClick={() => { setMuted((v) => !v); pushToast({ title: muted ? `Unmuted @${user.username}` : `Muted @${user.username}`, body: muted ? undefined : 'Their posts will be hidden from your feed.', kind: 'success' }) }}>
                    {muted ? <Eye size={15} /> : <EyeOff size={15} />} {muted ? 'Unmute' : 'Mute'}
                  </Btn>
                  <Btn variant="ghost" onClick={() => setReportOpen(true)}><Flag size={15} /> Report</Btn>
                  {isBlocked ? (
                    <Btn variant="outline" onClick={() => { unblockUser(user.id); pushToast({ title: `You unblocked @${user.username}`, kind: 'success' }) }}>
                      <Ban size={15} /> Unblock
                    </Btn>
                  ) : (
                    <Btn variant="ghost" onClick={() => setConfirmBlock(true)}><UserX size={15} /> Block</Btn>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight">{user.displayName}</h1>
            {user.verified && <VerifiedBadge size={20} />}
            {user.role !== 'user' && <Badge tone="slate">{user.role}</Badge>}
            {user.status === 'suspended' && <Badge tone="rose">Suspended</Badge>}
            {!user.privacy.profilePublic && <Badge tone="amber">Private profile</Badge>}
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">@{user.username}</p>
          {user.bio && <p className="mt-3 text-sm leading-relaxed">{user.bio}</p>}

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
            {extra.location && <span className="inline-flex items-center gap-1.5"><MapPin size={14} /> {extra.location}</span>}
            {extra.website && (
              <a href={extra.website.startsWith('http') ? extra.website : `https://${extra.website}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-royal hover:underline"><Link2 size={14} /> {extra.website}</a>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className={cx('h-2 w-2 rounded-full', user.online ? 'bg-success' : 'bg-slate-400')} aria-hidden="true" />
              {user.online ? 'Online now' : `Last seen ${timeAgo(user.lastSeen)}`}
            </span>
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} /> Joined {joined}</span>
          </div>

          {badges.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Badges">
              {badges.map((b) => <Badge key={b} tone="slate"><ShieldCheck size={12} /> {b}</Badge>)}
            </div>
          )}

          <div className="mt-4 flex gap-5">
            <button type="button" onClick={() => setListKind('followers')} className="text-sm hover:underline" aria-label={`View ${user.followers.length} followers`}>
              <span className="font-bold text-slate-900 dark:text-white">{user.followers.length}</span>{' '}
              <span className="text-slate-500 dark:text-slate-400">Followers</span>
            </button>
            <button type="button" onClick={() => setListKind('following')} className="text-sm hover:underline" aria-label={`View ${user.following.length} following`}>
              <span className="font-bold text-slate-900 dark:text-white">{user.following.length}</span>{' '}
              <span className="text-slate-500 dark:text-slate-400">Following</span>
            </button>
            <span className="text-sm"><span className="font-bold text-slate-900 dark:text-white">{posts.length}</span> <span className="text-slate-500 dark:text-slate-400">Posts</span></span>
          </div>

          {isOwn && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-mist p-4 dark:bg-navy-800">
              <div>
                <p className="flex items-center gap-2 text-sm font-semibold"><Globe size={15} className="text-royal" /> Profile visibility</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{user.privacy.profilePublic ? 'Anyone can view your profile.' : 'Only people you approve can follow you — requests appear below.'}</p>
              </div>
              <Toggle checked={user.privacy.profilePublic} onChange={(v) => { updateProfile({ privacy: { ...user.privacy, profilePublic: v } }); pushToast({ title: v ? 'Profile is now public' : 'Profile is now private', kind: 'success' }) }} label="Public profile" />
            </div>
          )}

          {isOwn && incomingRequests.length > 0 && (
            <Card className="mt-4 border-royal/30 p-4">
              <h2 className="flex items-center gap-2 text-base font-bold"><UserPlus size={16} className="text-royal" /> Follow requests ({incomingRequests.length})</h2>
              <ul className="mt-3 space-y-2">
                {incomingRequests.map((r) => {
                  const from = state.users.find((u) => u.id === r.fromId)
                  if (!from) return null
                  return (
                    <li key={r.id} className="flex items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                      <Avatar user={from} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{from.displayName}</span>
                        <span className="block text-xs text-slate-500">@{from.username} wants to follow you</span>
                      </span>
                      <Btn className="!px-3 !py-1.5 text-xs" onClick={() => decideFollowRequest(r.id, true)}>Approve</Btn>
                      <Btn variant="outline" className="!px-3 !py-1.5 text-xs" onClick={() => decideFollowRequest(r.id, false)}>Decline</Btn>
                    </li>
                  )
                })}
              </ul>
            </Card>
          )}
          {isOwn && outgoingRequests.length > 0 && (
            <p className="mt-3 text-xs text-textgrey dark:text-slate-400">
              Pending requests you sent: {outgoingRequests.map((r) => state.users.find((u) => u.id === r.toId)?.username).filter(Boolean).map((n) => `@${n}`).join(', ')}.
            </p>
          )}

          {isOwn && !user.verified && (
            <div className="mt-5 rounded-xl bg-lightblue border border-royal/20 p-4 dark:bg-navy-800 dark:border-navy-700">
              <p className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={16} className="text-royal" /> Get verified</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">A verified badge shows people this profile is authentic.</p>
              <Btn variant="outline" className="mt-3 !py-2 text-xs" disabled={alreadyRequested} onClick={handleVerification}>
                <BadgeCheck size={14} /> {alreadyRequested ? 'Request pending' : 'Request verification'}
              </Btn>
            </div>
          )}
        </div>
      </Card>

      {pinnedPosts.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-3 flex items-center gap-2"><Bookmark size={16} className="text-royal" /> Pinned posts</h2>
          <div className="space-y-4">
            {pinnedPosts.map((post) => (
              <Card key={post.id} className="p-4">
                <p className="text-sm">{post.text}</p>
                <p className="mt-1 text-xs text-textgrey">{timeAgo(post.createdAt)} · {post.likes.length} likes · {post.comments.length} comments</p>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Profile sections">
        {TABS.map((t) => {
          const locked = t.id === 'likes' && !isOwn
          return (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors', tab === t.id ? 'bg-navy-900 text-white dark:bg-royal' : 'bg-white text-slate-600 border border-border dark:bg-navy-900 dark:border-navy-700 dark:text-slate-300')}>
              {t.label}{locked ? ' 🔒' : ''}
            </button>
          )
        })}
      </div>

      <div className="mt-4">
        {tab === 'posts' && (
          posts.length === 0 ? (
            <Card><EmptyState icon={<MessageCircle size={26} />} title="No posts yet" body={isOwn ? 'Share your first post from the home feed.' : 'This person has not posted anything yet.'} action={isOwn ? <Btn onClick={() => navigate('/')}>Go to feed</Btn> : undefined} /></Card>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => {
                const author = state.users.find((u) => u.id === post.authorId) ?? user
                const liked = !!me && post.likes.includes(me.id)
                const saved = !!me && post.savedBy.includes(me.id)
                const reposted = !!me && post.reposts.includes(me.id)
                const commentsOpen = !!openComments[post.id]
                return (
                  <Card key={post.id} className="p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <Avatar user={author} size={40} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold">{author.displayName}</span>
                          {author.verified && <VerifiedBadge />}
                          <span className="text-xs text-slate-500 dark:text-slate-400">@{author.username} · {timeAgo(post.createdAt)}</span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">{post.text}</p>
                        {post.imageUrl && <img src={post.imageUrl} alt="" className="mt-3 max-h-80 w-full rounded-xl object-cover" />}
                        <div className="mt-3 flex flex-wrap items-center gap-1">
                          <button type="button" onClick={() => toggleLike(post.id)} aria-label={liked ? 'Unlike' : 'Like'} className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold', liked ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'text-slate-500 hover:bg-mist dark:hover:bg-navy-800')}>
                            <Heart size={15} fill={liked ? 'currentColor' : 'none'} /> {post.likes.length}
                          </button>
                          <button type="button" onClick={() => setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))} aria-label="Comments" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-mist dark:hover:bg-navy-800">
                            <MessageCircle size={15} /> {post.comments.length}
                          </button>
                          <button type="button" onClick={() => toggleRepost(post.id)} aria-label="Repost" className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold', reposted ? 'bg-success/10 text-success' : 'text-slate-500 hover:bg-mist dark:hover:bg-navy-800')}>
                            <Repeat2 size={15} /> {post.reposts.length}
                          </button>
                          <button type="button" onClick={() => toggleSave(post.id)} aria-label={saved ? 'Unsave' : 'Save'} className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold', saved ? 'bg-royal/10 text-royal' : 'text-slate-500 hover:bg-mist dark:hover:bg-navy-800')}>
                            <Bookmark size={15} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved' : 'Save'}
                          </button>
                        </div>
                        {commentsOpen && (
                          <div className="mt-3 space-y-3 border-t border-border pt-3 dark:border-navy-700">
                            {post.comments.map((c) => {
                              const ca = state.users.find((u) => u.id === c.authorId)
                              return (
                                <div key={c.id} className="flex gap-2">
                                  <Avatar user={ca} size={28} />
                                  <div className="min-w-0 rounded-xl bg-mist px-3 py-2 dark:bg-navy-800">
                                    <p className="text-xs font-bold">{ca?.displayName ?? 'Unknown'} <span className="font-normal text-slate-400">· {timeAgo(c.createdAt)}</span></p>
                                    <p className="text-sm">{c.text}</p>
                                  </div>
                                </div>
                              )
                            })}
                            <div className="flex gap-2">
                              <Input aria-label="Write a comment" placeholder="Write a comment…" value={commentDrafts[post.id] ?? ''} onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter' && (commentDrafts[post.id] ?? '').trim()) { addComment(post.id, (commentDrafts[post.id] ?? '').trim()); setCommentDrafts((prev) => ({ ...prev, [post.id]: '' })) } }} />
                              <Btn aria-label="Send comment" onClick={() => { const t = (commentDrafts[post.id] ?? '').trim(); if (!t) return; addComment(post.id, t); setCommentDrafts((prev) => ({ ...prev, [post.id]: '' })) }}><Send size={15} /></Btn>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )
        )}

        {tab === 'replies' && (
          replies.length === 0 ? (
            <Card><EmptyState icon={<MessageSquare size={26} />} title="No replies yet" body="Replies to other people's posts will show up here." /></Card>
          ) : (
            <div className="space-y-3">
              {replies.map(({ post, comment }) => {
                const pa = state.users.find((u) => u.id === post.authorId)
                return (
                  <Card key={comment.id} className="p-4">
                    <p className="text-xs text-textgrey">Replied to <Link to={`/profile/${pa?.username ?? ''}`} className="font-semibold text-royal">@{pa?.username ?? 'unknown'}</Link> · {timeAgo(comment.createdAt)}</p>
                    <p className="mt-1.5 text-sm">{comment.text}</p>
                    <p className="mt-2 line-clamp-2 rounded-xl bg-mist px-3 py-2 text-xs text-textgrey dark:bg-navy-800">{post.text}</p>
                  </Card>
                )
              })}
            </div>
          )
        )}

        {tab === 'media' && (
          mediaPosts.length === 0 && myMediaFiles.length === 0 ? (
            <Card><EmptyState icon={<ImageIcon size={26} />} title="No media yet" body="Photos and files shared by this person will show up here." /></Card>
          ) : (
            <div className="space-y-4">
              {mediaPosts.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {mediaPosts.map((p) => (
                    <img key={p.id} src={p.imageUrl} alt={p.text.slice(0, 80)} className="h-44 w-full rounded-xl object-cover" />
                  ))}
                </div>
              )}
              {myMediaFiles.length > 0 && (
                <Card className="divide-y divide-border dark:divide-navy-700">
                  {myMediaFiles.map((f) => (
                    <div key={f.id} className="flex items-center gap-3 px-4 py-3">
                      <FileText size={18} className="text-royal" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.name}</span>
                      <span className="text-xs text-textgrey">{f.kind} · {(f.sizeBytes / 1024).toFixed(0)} KB</span>
                    </div>
                  ))}
                </Card>
              )}
            </div>
          )
        )}

        {tab === 'articles' && (
          <div className="space-y-4">
            {isOwn && (
              <Card className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold">Your articles</h2>
                    <p className="text-sm text-textgrey">Long-form writing, published or kept as drafts.</p>
                  </div>
                  <Btn onClick={() => setArticleOpen(true)}><FileText size={15} /> New article</Btn>
                </div>
              </Card>
            )}
            {myArticles.length === 0 ? (
              <Card><EmptyState icon={<FileText size={26} />} title="No articles yet" body={isOwn ? 'Write your first article to share longer ideas.' : 'This person has not published any articles yet.'} /></Card>
            ) : (
              myArticles.map((a) => (
                <Card key={a.id} className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold">{a.title}</h3>
                      <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{a.excerpt}</p>
                      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-textgrey">
                        <Badge tone={a.status === 'published' ? 'green' : 'slate'}>{a.status}</Badge>
                        <span>{a.views} views</span><span>·</span><span>{a.likes.length} likes</span><span>·</span><span>{timeAgo(a.createdAt)}</span>
                      </p>
                      {a.tags.length > 0 && <p className="mt-1 text-xs font-semibold text-royal">{a.tags.map((t) => `#${t}`).join(' ')}</p>}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {!isOwn && me && <Btn variant="outline" className="!px-3 !py-1.5 text-xs" onClick={() => likeArticle(a.id)}><Heart size={14} /> {a.likes.includes(me.id) ? 'Liked' : 'Like'}</Btn>}
                    {isOwn && a.status !== 'published' && <Btn className="!px-3 !py-1.5 text-xs" onClick={() => publishArticle(a.id)}>Publish</Btn>}
                    {isOwn && <Btn variant="ghost" className="!px-3 !py-1.5 text-xs text-rose-600" onClick={() => { deleteArticle(a.id) }}>Delete</Btn>}
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {tab === 'likes' && (
          !isOwn ? (
            <Card><EmptyState icon={<Heart size={26} />} title="Likes are private" body="This person keeps the posts they like private — only they can see this list." /></Card>
          ) : likedPosts.length === 0 ? (
            <Card><EmptyState icon={<Heart size={26} />} title="No likes yet" body="Posts you like will be collected here, visible only to you." /></Card>
          ) : (
            <div className="space-y-3">
              {likedPosts.map((p) => {
                const a = state.users.find((u) => u.id === p.authorId)
                return (
                  <Card key={p.id} className="p-4">
                    <p className="text-xs text-textgrey">Liked · {a?.displayName ?? 'Unknown'} · {timeAgo(p.createdAt)}</p>
                    <p className="mt-1 text-sm">{p.text}</p>
                  </Card>
                )
              })}
            </div>
          )
        )}

        {tab === 'communities' && (
          myCommunities.length === 0 ? (
            <Card><EmptyState icon={<Users size={26} />} title="No communities yet" body={isOwn ? 'Join a community to see it here.' : 'This person has not joined any communities yet.'} action={<Btn variant="outline" onClick={() => navigate('/communities')}>Browse communities</Btn>} /></Card>
          ) : (
            <div className="space-y-3">
              {myCommunities.map((c) => (
                <Card key={c.id} className="p-4">
                  <Link to={`/communities/${c.id}`} className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold text-white" style={{ background: c.color }}>{c.name.slice(0, 1)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{c.name}</span>
                      <span className="block truncate text-xs text-textgrey">{c.description}</span>
                      <span className="mt-0.5 block text-xs text-textgrey">{c.members.length} members · {c.members.find((m) => m.userId === user.id)?.role ?? 'member'}</span>
                    </span>
                  </Link>
                </Card>
              ))}
            </div>
          )
        )}
      </div>

      <Modal open={listKind !== null} onClose={() => setListKind(null)} title={listKind === 'followers' ? 'Followers' : 'Following'}>
        <div className="space-y-2">
          {(listKind === 'followers' ? followers : following).length === 0 && (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">Nobody here yet.</p>
          )}
          {(listKind === 'followers' ? followers : following).map((u) => {
            const followingThem = !!me && me.following.includes(u.id)
            const isSelf = me?.id === u.id
            return (
              <div key={u.id} className="flex items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                <button type="button" onClick={() => { setListKind(null); navigate(`/profile/${u.username}`) }} aria-label={`View ${u.displayName}'s profile`}>
                  <Avatar user={u} size={40} showOnline />
                </button>
                <button type="button" onClick={() => { setListKind(null); navigate(`/profile/${u.username}`) }} className="min-w-0 flex-1 text-left">
                  <span className="flex items-center gap-1 text-sm font-bold">{u.displayName} {u.verified && <VerifiedBadge />}</span>
                  <span className="block truncate text-xs text-slate-500 dark:text-slate-400">@{u.username}</span>
                </button>
                {isOwn && listKind === 'followers' && !isSelf && (
                  <Btn variant="ghost" className="!px-3 !py-1.5 text-xs text-rose-600" onClick={() => removeFollower(u.id)}>Remove</Btn>
                )}
                {!isSelf && (
                  <Btn variant={followingThem ? 'outline' : 'primary'} className="!px-3 !py-1.5 text-xs" onClick={() => (followingThem ? unfollow(u.id) : follow(u.id))}>
                    {followingThem ? 'Following' : 'Follow'}
                  </Btn>
                )}
              </div>
            )
          })}
        </div>
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit profile" wide>
        <div className="space-y-4">
          <div>
            <Label htmlFor="edit-name">Display name</Label>
            <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="edit-username">Username</Label>
            <Input id="edit-username" value={editUsername} onChange={(e) => setEditUsername(e.target.value)} />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">3–20 characters, letters, numbers and underscores.</p>
          </div>
          <div>
            <Label htmlFor="edit-bio">Bio</Label>
            <Textarea id="edit-bio" rows={3} placeholder="Tell people about yourself…" value={editBio} onChange={(e) => setEditBio(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="edit-location">Location</Label>
              <Input id="edit-location" value={editLocation} onChange={(e) => setEditLocation(e.target.value)} placeholder="City, Country" />
            </div>
            <div>
              <Label htmlFor="edit-website">Website</Label>
              <Input id="edit-website" value={editWebsite} onChange={(e) => setEditWebsite(e.target.value)} placeholder="yoursite.com" />
            </div>
          </div>
          <div>
            <Label>Avatar colour</Label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar colour">
              {AVATAR_COLORS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={editColor === c} aria-label={`Avatar colour ${c}`} onClick={() => setEditColor(c)} className={cx('h-9 w-9 rounded-full border-2 transition-transform', editColor === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent')} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div>
            <Label htmlFor="avatar-upload">Profile photo</Label>
            <Input id="avatar-upload" type="file" accept="image/*" onChange={(e) => { void handleAvatarUpload(e.target.files?.[0]); e.target.value = '' }} />
            {user.avatarUrl && (
              <button type="button" className="mt-2 text-xs font-semibold text-rose-600 hover:underline" onClick={() => updateProfile({ avatarUrl: undefined })}>
                Remove photo
              </button>
            )}
          </div>
          {me && (
            <div className="space-y-3 rounded-xl bg-mist p-4 dark:bg-navy-800">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Privacy</p>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm">Public profile</span>
                <Toggle checked={me.privacy.profilePublic} onChange={(v) => updateProfile({ privacy: { ...me.privacy, profilePublic: v } })} label="Public profile" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm">Show when I&apos;m online</span>
                <Toggle checked={me.privacy.showOnline} onChange={(v) => updateProfile({ privacy: { ...me.privacy, showOnline: v } })} label="Show online status" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="edit-allow-messages" className="text-sm text-slate-900 dark:text-slate-100">Who can message me</label>
                <select id="edit-allow-messages" value={me.privacy.allowMessages} onChange={(e) => updateProfile({ privacy: { ...me.privacy, allowMessages: e.target.value as User['privacy']['allowMessages'] } })} className="rounded-xl border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800">
                  <option value="everyone">Everyone</option>
                  <option value="followers">Followers only</option>
                  <option value="none">No one</option>
                </select>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Btn variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Btn>
            <Btn onClick={saveEdit}>Save changes</Btn>
          </div>
        </div>
      </Modal>

      <Modal open={confirmBlock} onClose={() => setConfirmBlock(false)} title={`Block @${user.username}?`}>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          They will not be able to follow you, message you or see your posts. You can unblock them later from Settings.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setConfirmBlock(false)}>Cancel</Btn>
          <Btn variant="danger" onClick={handleBlock}><Ban size={15} /> Block</Btn>
        </div>
      </Modal>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title={`Report @${user.username}`}>
        <Label htmlFor="impersonation-reason">What is wrong with this profile?</Label>
        <select id="impersonation-reason" value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          {['Impersonation', 'Fake account', 'Harassment', 'Spam', 'Something else'].map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Reports are reviewed by the MUSK team. The person is not told who reported them.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setReportOpen(false)}>Cancel</Btn>
          <Btn variant="danger" disabled={impersonationReported} onClick={() => { setImpersonationReported(true); setReportOpen(false); pushToast({ title: 'Report sent', body: `${reportReason} report for @${user.username} has been filed.`, kind: 'success' }) }}>
            {impersonationReported ? 'Already reported' : 'Send report'}
          </Btn>
        </div>
      </Modal>

      <Modal open={articleOpen} onClose={() => setArticleOpen(false)} title="Write an article" wide>
        <div className="space-y-4">
          <div>
            <Label htmlFor="art-title">Title</Label>
            <Input id="art-title" value={artTitle} onChange={(e) => setArtTitle(e.target.value)} placeholder="A title people will want to read" />
          </div>
          <div>
            <Label htmlFor="art-body">Body</Label>
            <Textarea id="art-body" rows={8} value={artBody} onChange={(e) => setArtBody(e.target.value)} placeholder="Write your article…" />
          </div>
          <div>
            <Label htmlFor="art-tags">Tags (comma separated)</Label>
            <Input id="art-tags" value={artTags} onChange={(e) => setArtTags(e.target.value)} placeholder="design, process" />
          </div>
          {artError && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 dark:bg-rose-950 dark:text-rose-300" role="alert">{artError}</p>}
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setArticleOpen(false)}>Cancel</Btn>
            <Btn variant="outline" onClick={() => submitArticle(false)}>Save as draft</Btn>
            <Btn onClick={() => submitArticle(true)}>Publish</Btn>
          </div>
        </div>
      </Modal>
    </div>
  )
}
