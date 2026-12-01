import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BadgeCheck, Ban, Bookmark, CalendarDays, Edit3, Heart, MessageCircle, MessageSquare, Repeat2, Send, ShieldCheck, UserPlus, UserRound, UserX } from 'lucide-react'
import { useStore } from '../lib/store'
import { fileToDataUrl, timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, Textarea, Toggle, VerifiedBadge } from '../components/ui'
import type { User } from '../lib/types'

const AVATAR_COLORS = ['#7857FF', '#36D6E7', '#F43F5E', '#F59E0B', '#10B981', '#EC4899', '#0EA5E9', '#84CC16']

export default function ProfilePage() {
  const { state, me, updateProfile, follow, unfollow, blockUser, unblockUser, createDm, requestVerification, toggleLike, addComment, toggleSave, toggleRepost, pushToast } = useStore()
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

  const [listKind, setListKind] = useState<'followers' | 'following' | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmBlock, setConfirmBlock] = useState(false)
  const [editName, setEditName] = useState('')
  const [editUsername, setEditUsername] = useState('')
  const [editBio, setEditBio] = useState('')
  const [editColor, setEditColor] = useState('')
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({})
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({})

  const openEdit = () => {
    if (!user) return
    setEditName(user.displayName)
    setEditUsername(user.username)
    setEditBio(user.bio)
    setEditColor(user.avatarColor)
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
  const joined = new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  return (
    <div className="mx-auto max-w-3xl">
      {/* Header card */}
      <Card className="overflow-hidden">
        <div className="h-28 gradient-bg" aria-hidden="true" />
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
            <h1 className="font-display text-2xl font-extrabold tracking-tight">{user.displayName}</h1>
            {user.verified && <VerifiedBadge size={20} />}
            {user.role !== 'user' && <Badge tone="cyan">{user.role}</Badge>}
            {user.status === 'suspended' && <Badge tone="rose">Suspended</Badge>}
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">@{user.username}</p>
          {user.bio && <p className="mt-3 text-sm leading-relaxed">{user.bio}</p>}

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${user.online ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden="true" />
              {user.online ? 'Online now' : `Last seen ${timeAgo(user.lastSeen)}`}
            </span>
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} /> Joined {joined}</span>
          </div>

          <div className="mt-4 flex gap-5">
            <button type="button" onClick={() => setListKind('followers')} className="text-sm hover:underline" aria-label={`View ${user.followers.length} followers`}>
              <span className="font-bold text-slate-900 dark:text-white">{user.followers.length}</span>{' '}
              <span className="text-slate-500 dark:text-slate-400">Followers</span>
            </button>
            <button type="button" onClick={() => setListKind('following')} className="text-sm hover:underline" aria-label={`View ${user.following.length} following`}>
              <span className="font-bold text-slate-900 dark:text-white">{user.following.length}</span>{' '}
              <span className="text-slate-500 dark:text-slate-400">Following</span>
            </button>
          </div>

          {isOwn && !user.verified && (
            <div className="mt-5 rounded-2xl bg-violet/5 border border-violet/20 p-4 dark:bg-cyan-500/5 dark:border-cyanx/20">
              <p className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={16} className="text-violet dark:text-cyanx" /> Get verified</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">A verified badge shows people this profile is authentic.</p>
              <Btn variant="outline" className="mt-3 !py-2 text-xs" disabled={alreadyRequested} onClick={handleVerification}>
                <BadgeCheck size={14} /> {alreadyRequested ? 'Request pending' : 'Request verification'}
              </Btn>
            </div>
          )}
        </div>
      </Card>

      {/* Posts */}
      <h2 className="mb-3 mt-8 font-display text-lg font-bold">{isOwn ? 'Your posts' : `Posts by ${user.displayName}`}</h2>
      {posts.length === 0 ? (
        <Card>
          <EmptyState icon={<MessageCircle size={26} />} title="No posts yet" body={isOwn ? 'Share your first post from the home feed.' : 'This person has not posted anything yet.'} action={isOwn ? <Btn onClick={() => navigate('/')}>Go to feed</Btn> : undefined} />
        </Card>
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
                    {post.imageUrl && <img src={post.imageUrl} alt="" className="mt-3 max-h-80 w-full rounded-2xl object-cover" />}
                    <div className="mt-3 flex flex-wrap items-center gap-1">
                      <button type="button" onClick={() => toggleLike(post.id)} aria-label={liked ? 'Unlike' : 'Like'} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${liked ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800'}`}>
                        <Heart size={15} fill={liked ? 'currentColor' : 'none'} /> {post.likes.length}
                      </button>
                      <button type="button" onClick={() => setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))} aria-label="Comments" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800">
                        <MessageCircle size={15} /> {post.comments.length}
                      </button>
                      <button type="button" onClick={() => toggleRepost(post.id)} aria-label="Repost" className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${reposted ? 'bg-emerald-500/10 text-emerald-600' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800'}`}>
                        <Repeat2 size={15} /> {post.reposts.length}
                      </button>
                      <button type="button" onClick={() => toggleSave(post.id)} aria-label={saved ? 'Unsave' : 'Save'} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${saved ? 'bg-violet/10 text-violet dark:text-cyanx' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800'}`}>
                        <Bookmark size={15} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved' : 'Save'}
                      </button>
                    </div>
                    {commentsOpen && (
                      <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 dark:border-navy-700">
                        {post.comments.map((c) => {
                          const ca = state.users.find((u) => u.id === c.authorId)
                          return (
                            <div key={c.id} className="flex gap-2">
                              <Avatar user={ca} size={28} />
                              <div className="min-w-0 rounded-2xl bg-slate-100 px-3 py-2 dark:bg-navy-800">
                                <p className="text-xs font-bold">{ca?.displayName ?? 'Unknown'} <span className="font-normal text-slate-400">· {timeAgo(c.createdAt)}</span></p>
                                <p className="text-sm">{c.text}</p>
                              </div>
                            </div>
                          )
                        })}
                        <div className="flex gap-2">
                          <Input
                            aria-label="Write a comment"
                            placeholder="Write a comment…"
                            value={commentDrafts[post.id] ?? ''}
                            onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && (commentDrafts[post.id] ?? '').trim()) {
                                addComment(post.id, (commentDrafts[post.id] ?? '').trim())
                                setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }))
                              }
                            }}
                          />
                          <Btn
                            aria-label="Send comment"
                            onClick={() => {
                              const text = (commentDrafts[post.id] ?? '').trim()
                              if (!text) return
                              addComment(post.id, text)
                              setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }))
                            }}
                          >
                            <Send size={15} />
                          </Btn>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Followers / following modal */}
      <Modal open={listKind !== null} onClose={() => setListKind(null)} title={listKind === 'followers' ? 'Followers' : 'Following'}>
        <div className="space-y-2">
          {(listKind === 'followers' ? followers : following).length === 0 && (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">Nobody here yet.</p>
          )}
          {(listKind === 'followers' ? followers : following).map((u) => {
            const followingThem = !!me && me.following.includes(u.id)
            const isSelf = me?.id === u.id
            return (
              <div key={u.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3 dark:border-navy-700">
                <button type="button" onClick={() => { setListKind(null); navigate(`/profile/${u.username}`) }} aria-label={`View ${u.displayName}'s profile`}>
                  <Avatar user={u} size={40} showOnline />
                </button>
                <button type="button" onClick={() => { setListKind(null); navigate(`/profile/${u.username}`) }} className="min-w-0 flex-1 text-left">
                  <span className="flex items-center gap-1 text-sm font-bold">{u.displayName} {u.verified && <VerifiedBadge />}</span>
                  <span className="block truncate text-xs text-slate-500 dark:text-slate-400">@{u.username}</span>
                </button>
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

      {/* Edit profile modal */}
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
          <div>
            <Label>Avatar colour</Label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar colour">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={editColor === c}
                  aria-label={`Avatar colour ${c}`}
                  onClick={() => setEditColor(c)}
                  className={`h-9 w-9 rounded-full border-2 ${editColor === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'} transition-transform`}
                  style={{ background: c }}
                />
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
            <div className="space-y-3 rounded-2xl bg-slate-50 p-4 dark:bg-navy-800">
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
                <select
                  id="edit-allow-messages"
                  value={me.privacy.allowMessages}
                  onChange={(e) => updateProfile({ privacy: { ...me.privacy, allowMessages: e.target.value as User['privacy']['allowMessages'] } })}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-600 dark:bg-navy-800"
                >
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

      {/* Block confirm */}
      <Modal open={confirmBlock} onClose={() => setConfirmBlock(false)} title={`Block @${user.username}?`}>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          They will not be able to follow you, message you or see your posts. You can unblock them later from Settings.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setConfirmBlock(false)}>Cancel</Btn>
          <Btn variant="danger" onClick={handleBlock}><Ban size={15} /> Block</Btn>
        </div>
      </Modal>
    </div>
  )
}
