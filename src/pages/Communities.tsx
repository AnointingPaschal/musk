import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Hash, Megaphone, Plus, Search, Settings, Trash2, Users,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, Textarea, VerifiedBadge } from '../components/ui'
import { cx } from '../lib/utils'
import type { Post } from '../lib/types'

function PostRow({ post }: { post: Post }) {
  const { state, me, toggleLike, addComment, toggleRepost, toggleSave } = useStore()
  const author = state.users.find((u) => u.id === post.authorId)
  const [showComments, setShowComments] = useState(false)
  const [commentText, setCommentText] = useState('')
  if (!me || !author) return null
  const liked = post.likes.includes(me.id)
  const reposted = post.reposts.includes(me.id)
  const saved = post.savedBy.includes(me.id)
  const submit = () => {
    const t = commentText.trim()
    if (!t) return
    addComment(post.id, t)
    setCommentText('')
  }
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <Avatar user={author} size={40} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
            <span className="font-bold">{author.displayName}</span>
            {author.verified && <VerifiedBadge />}
            <span className="text-slate-500 dark:text-slate-400">@{author.username} · {timeAgo(post.createdAt)}</span>
          </p>
          <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">{post.text}</p>
          {post.imageUrl && <img src={post.imageUrl} alt="Post attachment" className="mt-2 max-h-72 w-full rounded-2xl object-cover" />}
          {post.poll && (
            <div className="mt-2 rounded-xl border border-slate-200 p-2.5 text-sm dark:border-navy-700">
              <strong>{post.poll.question}</strong>
              <p className="text-xs text-slate-500 dark:text-slate-400">{post.poll.options.reduce((n, o) => n + o.votes.length, 0)} votes</p>
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1 text-sm">
            <button type="button" onClick={() => toggleLike(post.id)} aria-pressed={liked} aria-label="Like" className={cx('rounded-full px-2.5 py-1 font-medium', liked ? 'text-rose-600' : 'text-slate-500 dark:text-slate-400')}>♥ {post.likes.length}</button>
            <button type="button" onClick={() => setShowComments((v) => !v)} aria-label="Comments" aria-expanded={showComments} className="rounded-full px-2.5 py-1 font-medium text-slate-500 dark:text-slate-400">💬 {post.comments.length}</button>
            <button type="button" onClick={() => toggleRepost(post.id)} aria-pressed={reposted} aria-label="Repost" className={cx('rounded-full px-2.5 py-1 font-medium', reposted ? 'text-emerald-600' : 'text-slate-500 dark:text-slate-400')}>↻ {post.reposts.length}</button>
            <button type="button" onClick={() => toggleSave(post.id)} aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save post'} className={cx('rounded-full px-2.5 py-1 font-medium', saved ? 'text-violet dark:text-cyanx' : 'text-slate-500 dark:text-slate-400')}>{saved ? '★ Saved' : '☆ Save'}</button>
          </div>
          {showComments && (
            <div className="mt-2 space-y-2 border-t border-slate-100 pt-2 dark:border-navy-800">
              {post.comments.map((c) => {
                const cu = state.users.find((u) => u.id === c.authorId)
                if (!cu) return null
                return (
                  <div key={c.id} className="flex items-start gap-2">
                    <Avatar user={cu} size={28} />
                    <div className="rounded-2xl bg-slate-100 px-3 py-1.5 text-sm dark:bg-navy-800"><strong className="text-xs">{cu.displayName}</strong><p>{c.text}</p></div>
                  </div>
                )
              })}
              <div className="flex gap-2">
                <Input value={commentText} onChange={(e) => setCommentText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit() }} placeholder="Write a comment…" aria-label="Write a comment" />
                <Btn onClick={submit} disabled={!commentText.trim()} className="shrink-0 px-3">Reply</Btn>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

export default function CommunitiesPage() {
  const { state, me, createCommunity, joinCommunity, leaveCommunity, createChannel, removeMember, createPost, pushToast } = useStore()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newCategory, setNewCategory] = useState('Design')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [channelName, setChannelName] = useState('')
  const [channelType, setChannelType] = useState<'text' | 'announcement'>('text')
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<'posts' | 'members'>('posts')
  const [composerText, setComposerText] = useState('')

  const community = id ? state.communities.find((c) => c.id === id) : undefined
  const categories = useMemo(() => ['All', ...Array.from(new Set(state.communities.map((c) => c.category)))], [state.communities])

  useEffect(() => {
    setSelectedChannelId(community?.channels[0]?.id ?? null)
    setDetailTab('posts')
    setComposerText('')
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!me) return null

  // ---------- Detail view ----------
  if (id) {
    if (!community) {
      return (
        <Card>
          <EmptyState icon={<Users size={26} />} title="Community not found" body="It may have been removed, or the link is wrong." action={<Btn onClick={() => navigate('/communities')}>Browse communities</Btn>} />
        </Card>
      )
    }
    const myMembership = community.members.find((m) => m.userId === me.id)
    const isMember = !!myMembership
    const isOwner = myMembership?.role === 'owner'
    const isAdmin = isOwner || myMembership?.role === 'admin'
    const channel = community.channels.find((c) => c.id === selectedChannelId) ?? community.channels[0]
    const channelPosts = [...state.posts]
      .filter((p) => p.communityId === community.id && p.channelId === channel?.id)
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    const canPostInChannel = isMember && !(channel?.type === 'announcement' && !isAdmin)

    const submitChannelPost = () => {
      if (!channel || !composerText.trim()) return
      createPost(composerText.trim(), { communityId: community.id, channelId: channel.id })
      setComposerText('')
      pushToast({ title: 'Posted to the community', kind: 'success' })
    }

    return (
      <div>
        <button type="button" onClick={() => navigate('/communities')} className="text-sm font-semibold text-violet dark:text-cyanx">← All communities</button>
        <Card className="mt-3 overflow-hidden">
          <div className="h-24 w-full" style={{ background: `linear-gradient(135deg, ${community.color}, #0B1020)` }} aria-hidden="true" />
          <div className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-extrabold tracking-tight">{community.name}</h1>
                <p className="mt-1 max-w-xl text-sm text-slate-500 dark:text-slate-400">{community.description}</p>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                  <Badge tone="violet">{community.category}</Badge>
                  <span className="inline-flex items-center gap-1"><Users size={14} /> {community.members.length} member{community.members.length === 1 ? '' : 's'}</span>
                  <span>· {community.channels.length} channel{community.channels.length === 1 ? '' : 's'}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <Btn variant="outline" onClick={() => setSettingsOpen(true)} aria-label="Community settings"><Settings size={16} /> Settings</Btn>
                )}
                {isOwner ? (
                  <Btn variant="outline" disabled>You own this community</Btn>
                ) : isMember ? (
                  <Btn variant="outline" onClick={() => { leaveCommunity(community.id); pushToast({ title: `You left ${community.name}`, kind: 'info' }) }}>Leave</Btn>
                ) : (
                  <Btn onClick={() => { joinCommunity(community.id); pushToast({ title: `Welcome to ${community.name}`, kind: 'success' }) }}>Join community</Btn>
                )}
              </div>
            </div>
          </div>
        </Card>

        <div className="mt-4 flex gap-2" role="tablist" aria-label="Community">
          {(['posts', 'members'] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={detailTab === t} onClick={() => setDetailTab(t)} className={cx('rounded-full px-4 py-2 text-sm font-semibold capitalize', detailTab === t ? 'gradient-bg text-white shadow-soft' : 'bg-white text-slate-600 border border-slate-200 dark:bg-navy-900 dark:border-navy-700 dark:text-slate-300')}>
              {t === 'posts' ? 'Channels & posts' : `Members (${community.members.length})`}
            </button>
          ))}
        </div>

        {detailTab === 'members' ? (
          <Card className="mt-4 p-4">
            <h2 className="font-display text-base font-bold">Members</h2>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-navy-800">
              {community.members.map((m) => {
                const u = state.users.find((x) => x.id === m.userId)
                if (!u) return null
                return (
                  <li key={m.userId} className="flex items-center gap-3 py-3">
                    <Avatar user={u} size={40} showOnline />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-semibold">{u.displayName}{u.verified && <VerifiedBadge size={13} />}<Badge tone={m.role === 'owner' ? 'violet' : m.role === 'admin' ? 'cyan' : 'slate'}>{m.role}</Badge></p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">@{u.username}</p>
                    </div>
                    {isAdmin && m.role !== 'owner' && m.userId !== me.id && (
                      <Btn variant="ghost" className="text-rose-600" onClick={() => { removeMember(community.id, m.userId); pushToast({ title: `${u.displayName} was removed`, kind: 'info' }) }}><Trash2 size={15} /> Remove</Btn>
                    )}
                  </li>
                )
              })}
            </ul>
          </Card>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
            <Card className="h-fit p-3">
              <h2 className="px-2 pb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Channels</h2>
              {community.channels.length === 0 ? (
                <p className="px-2 py-2 text-sm text-slate-500 dark:text-slate-400">No channels yet.</p>
              ) : (
                <ul className="space-y-1">
                  {community.channels.map((ch) => (
                    <li key={ch.id}>
                      <button type="button" onClick={() => setSelectedChannelId(ch.id)} aria-current={channel?.id === ch.id} className={cx('flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm font-medium', channel?.id === ch.id ? 'bg-violet/10 text-violet dark:bg-cyanx/10 dark:text-cyanx' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800')}>
                        {ch.type === 'announcement' ? <Megaphone size={15} /> : <Hash size={15} />}
                        <span className="min-w-0 flex-1 truncate">{ch.name}</span>
                        {ch.type === 'announcement' && <Badge tone="amber">Announcements</Badge>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <div className="space-y-4">
              {channel ? (
                <>
                  <div className="flex items-center gap-2">
                    {channel.type === 'announcement' ? <Megaphone size={18} className="text-amber-500" /> : <Hash size={18} className="text-violet dark:text-cyanx" />}
                    <h2 className="font-display text-lg font-bold">{channel.name}</h2>
                    {channel.description && <span className="truncate text-sm text-slate-500 dark:text-slate-400">— {channel.description}</span>}
                  </div>

                  {isMember ? (
                    canPostInChannel ? (
                      <Card className="p-4">
                        <div className="flex gap-3">
                          <Avatar user={me} size={40} />
                          <div className="flex-1">
                            <Textarea value={composerText} onChange={(e) => setComposerText(e.target.value)} rows={2} placeholder={`Share something in #${channel.name}…`} aria-label={`Post in ${channel.name}`} />
                            <div className="mt-2 flex justify-end"><Btn onClick={submitChannelPost} disabled={!composerText.trim()}>Post</Btn></div>
                          </div>
                        </div>
                      </Card>
                    ) : (
                      <Card className="p-4"><p className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><Megaphone size={16} className="text-amber-500" /> Only community owners and admins can post in announcement channels.</p></Card>
                    )
                  ) : (
                    <Card className="p-4">
                      <p className="text-sm text-slate-500 dark:text-slate-400">Join this community to post in its channels.</p>
                      <Btn className="mt-3" onClick={() => joinCommunity(community.id)}>Join community</Btn>
                    </Card>
                  )}

                  {channelPosts.length === 0 ? (
                    <Card><EmptyState icon={<Hash size={26} />} title={`No posts in #${channel.name} yet`} body="Be the first to start the conversation here." /></Card>
                  ) : (
                    channelPosts.map((p) => <PostRow key={p.id} post={p} />)
                  )}
                </>
              ) : (
                <Card><EmptyState icon={<Hash size={26} />} title="No channel selected" body="Pick a channel from the list to see its posts." /></Card>
              )}
            </div>
          </div>
        )}

        <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title={`${community.name} settings`}>
          <h3 className="font-display text-sm font-bold">Create a channel</h3>
          <div className="mt-2 space-y-3">
            <div>
              <Label htmlFor="channel-name">Channel name</Label>
              <Input id="channel-name" value={channelName} onChange={(e) => setChannelName(e.target.value)} placeholder="e.g. introductions" />
            </div>
            <div>
              <Label htmlFor="channel-type">Channel type</Label>
              <select id="channel-type" value={channelType} onChange={(e) => setChannelType(e.target.value as 'text' | 'announcement')} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800">
                <option value="text">Discussion</option>
                <option value="announcement">Announcement (owners and admins only)</option>
              </select>
            </div>
            <Btn onClick={() => {
              if (!channelName.trim()) { pushToast({ title: 'Give the channel a name', kind: 'error' }); return }
              createChannel(community.id, channelName.trim(), channelType)
              setChannelName('')
              pushToast({ title: 'Channel created', kind: 'success' })
            }}>Create channel</Btn>
          </div>
          <h3 className="mt-6 font-display text-sm font-bold">Members ({community.members.length})</h3>
          <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">
            {community.members.map((m) => {
              const u = state.users.find((x) => x.id === m.userId)
              if (!u) return null
              return (
                <li key={m.userId} className="flex items-center gap-2.5">
                  <Avatar user={u} size={32} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{u.displayName} <span className="text-xs text-slate-500 dark:text-slate-400">· {m.role}</span></span>
                  {m.role !== 'owner' && m.userId !== me.id && (
                    <button type="button" aria-label={`Remove ${u.displayName}`} onClick={() => { removeMember(community.id, m.userId); pushToast({ title: `${u.displayName} was removed`, kind: 'info' }) }} className="rounded-full p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"><Trash2 size={15} /></button>
                  )}
                </li>
              )
            })}
          </ul>
        </Modal>
      </div>
    )
  }

  // ---------- Discover view ----------
  const filtered = state.communities.filter((c) => {
    const okCat = category === 'All' || c.category === category
    const needle = search.trim().toLowerCase()
    const okSearch = !needle || c.name.toLowerCase().includes(needle) || c.description.toLowerCase().includes(needle)
    return okCat && okSearch
  })

  const submitCreate = () => {
    if (!newName.trim()) { pushToast({ title: 'Give your community a name', kind: 'error' }); return }
    const newId = createCommunity(newName.trim(), newDesc.trim() || 'A new community on MUSK.', newCategory)
    setCreateOpen(false)
    setNewName('')
    setNewDesc('')
    pushToast({ title: 'Community created', body: `${newName.trim()} is ready.`, kind: 'success' })
    navigate(`/communities/${newId}`)
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Communities</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Find your people — or start a space of your own.</p>
        </div>
        <Btn onClick={() => setCreateOpen(true)}><Plus size={16} /> Create community</Btn>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search communities…" aria-label="Search communities" className="pl-10" />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {categories.map((cat) => (
          <button key={cat} type="button" onClick={() => setCategory(cat)} aria-pressed={category === cat} className={cx('rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors', category === cat ? 'gradient-bg text-white shadow-soft' : 'bg-white text-slate-600 border border-slate-200 dark:bg-navy-900 dark:border-navy-700 dark:text-slate-300')}>
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card className="mt-5">
          <EmptyState icon={<Users size={26} />} title="No communities found" body={search ? 'Try a different search or category.' : 'No communities in this category yet — why not create one?'} action={<Btn onClick={() => setCreateOpen(true)}><Plus size={16} /> Create community</Btn>} />
        </Card>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const member = c.members.find((m) => m.userId === me.id)
            const isOwner = member?.role === 'owner'
            return (
              <Card key={c.id} className="overflow-hidden">
                <button type="button" onClick={() => navigate(`/communities/${c.id}`)} className="block w-full text-left" aria-label={`Open ${c.name}`}>
                  <div className="flex h-20 items-end p-4" style={{ background: `linear-gradient(135deg, ${c.color}, #0B1020)` }}>
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur">{c.category}</span>
                  </div>
                  <div className="p-4">
                    <h2 className="font-display text-base font-bold">{c.name}</h2>
                    <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500 dark:text-slate-400">{c.description}</p>
                    <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400"><Users size={13} /> {c.members.length} member{c.members.length === 1 ? '' : 's'} · {c.channels.length} channel{c.channels.length === 1 ? '' : 's'}</p>
                  </div>
                </button>
                <div className="px-4 pb-4">
                  {isOwner ? (
                    <Btn variant="outline" className="w-full" disabled>You own this community</Btn>
                  ) : member ? (
                    <Btn variant="outline" className="w-full" onClick={() => { leaveCommunity(c.id); pushToast({ title: `You left ${c.name}`, kind: 'info' }) }}>Joined ✓ — Leave</Btn>
                  ) : (
                    <Btn className="w-full" onClick={() => { joinCommunity(c.id); pushToast({ title: `Welcome to ${c.name}`, kind: 'success' }) }}>Join</Btn>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create a community">
        <div className="space-y-4">
          <div>
            <Label htmlFor="community-name">Name</Label>
            <Input id="community-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Night Owls Club" />
          </div>
          <div>
            <Label htmlFor="community-desc">Description</Label>
            <Textarea id="community-desc" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} rows={3} placeholder="What is this community about?" />
          </div>
          <div>
            <Label htmlFor="community-category">Category</Label>
            <select id="community-category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800">
              {Array.from(new Set([...categories.filter((c) => c !== 'All'), 'Technology', 'Music', 'Sports', 'Gaming', 'Art', 'Food'])).map((cat) => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Btn>
            <Btn onClick={submitCreate}>Create community</Btn>
          </div>
        </div>
      </Modal>
    </div>
  )
}
