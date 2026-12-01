import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Lock, MessageSquare, Plus, Search, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { useModules } from '../lib/modules'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea, VerifiedBadge } from '../components/ui'

const CATEGORIES = ['Photography', 'Design', 'Startups', 'Technology', 'Fitness', 'Music', 'Other']

export default function GroupsPage() {
  const { state, me, pushToast } = useStore()
  const { groups, addGroup, joinGroup, leaveGroup, deleteGroup, addGroupPost } = useModules()
  const { id: routeId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [newCategory, setNewCategory] = useState(CATEGORIES[0])
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public')
  const [postDraft, setPostDraft] = useState('')

  const selected = routeId ? groups.find((g) => g.id === routeId) : undefined
  const categories = useMemo(() => ['All', ...Array.from(new Set(groups.map((g) => g.category)))], [groups])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return groups.filter((g) => (category === 'All' || g.category === category) && (!q || g.name.toLowerCase().includes(q) || g.description.toLowerCase().includes(q)))
  }, [groups, query, category])

  const handleCreate = () => {
    if (!me || !name.trim()) return
    const id = addGroup(name.trim(), description.trim(), newCategory, privacy, me.id)
    setModalOpen(false)
    setName('')
    setDescription('')
    pushToast({ title: 'Group created', body: `${name.trim()} is ready — invite members to join the discussion.`, kind: 'success' })
    navigate(`/groups/${id}`)
  }

  const toggleMembership = (groupId: string, member: boolean) => {
    if (!me) return
    if (member) { leaveGroup(groupId, me.id); pushToast({ title: 'Left group', kind: 'info' }) }
    else { joinGroup(groupId, me.id); pushToast({ title: 'Joined group', body: 'You are now a member.', kind: 'success' }) }
  }

  const submitPost = () => {
    if (!me || !selected || !postDraft.trim()) return
    addGroupPost(selected.id, me.id, postDraft.trim())
    setPostDraft('')
    pushToast({ title: 'Posted to group', kind: 'success' })
  }

  if (routeId && !selected) {
    return (
      <div>
        <PageHeader title="Groups" subtitle="Find people who share what you love." />
        <Card>
          <EmptyState
            icon={<Users size={28} />}
            title="Group not found"
            body="This group may have been deleted, or the link is wrong."
            action={<Link to="/groups"><Btn variant="outline"><ArrowLeft size={16} /> Back to groups</Btn></Link>}
          />
        </Card>
      </div>
    )
  }

  if (selected) {
    const isMember = me ? selected.memberIds.includes(me.id) : false
    const isCreator = me ? selected.memberIds[0] === me.id : false
    const members = selected.memberIds.map((id) => state.users.find((u) => u.id === id)).filter((u): u is NonNullable<typeof u> => Boolean(u))
    return (
      <div>
        <Link to="/groups" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-royal"><ArrowLeft size={16} /> All groups</Link>
        <PageHeader
          title={selected.name}
          subtitle={`${selected.description} · ${selected.memberIds.length} members · ${selected.category}`}
          action={
            <div className="flex gap-2">
              {isCreator && (
                <Btn variant="danger" onClick={() => { deleteGroup(selected.id); pushToast({ title: 'Group deleted', kind: 'info' }) }}>Delete group</Btn>
              )}
              <Btn variant={isMember ? 'secondary' : 'primary'} disabled={!me} onClick={() => toggleMembership(selected.id, isMember)}>
                {isMember ? 'Leave group' : 'Join group'}
              </Btn>
            </div>
          }
        />
        {selected.privacy === 'private' && <p className="mb-4 flex items-center gap-1.5 text-sm text-textgrey dark:text-slate-400"><Lock size={15} /> Private group — only members can see the discussion.</p>}
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-bold"><MessageSquare size={18} /> Discussion</h2>
            {selected.privacy === 'private' && !isMember ? (
              <p className="mt-3 text-sm text-textgrey dark:text-slate-400">Join this group to read and join the discussion.</p>
            ) : selected.discussions.length === 0 ? (
              <p className="mt-3 text-sm text-textgrey dark:text-slate-400">No discussion yet — start the first thread below.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {[...selected.discussions].reverse().map((d) => {
                  const author = state.users.find((u) => u.id === d.authorId)
                  return (
                    <li key={d.id} className="flex items-start gap-3">
                      <Avatar user={author} size={36} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{author?.displayName} {author?.verified && <VerifiedBadge />} <span className="font-normal text-textgrey">· {timeAgo(d.createdAt)}</span></p>
                        <p className="mt-0.5 whitespace-pre-wrap text-sm">{d.text}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            {isMember && (
              <div className="mt-5 flex gap-2 border-t border-border pt-4 dark:border-navy-700">
                <Input aria-label="Write to the group" placeholder="Write something to the group…" value={postDraft} onChange={(e) => setPostDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submitPost() }} />
                <Btn onClick={submitPost} disabled={!postDraft.trim()}>Post</Btn>
              </div>
            )}
          </Card>
          <Card className="h-fit p-5">
            <h2 className="mb-3 text-base font-bold">Members ({members.length})</h2>
            <div className="flex flex-col gap-3">
              {members.map((u, i) => (
                <div key={u.id} className="flex items-center gap-2">
                  <Avatar user={u} size={32} showOnline />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{u.displayName} {u.verified && <VerifiedBadge />}</span>
                    <span className="block text-xs text-textgrey dark:text-slate-400">@{u.username}</span>
                  </span>
                  {i === 0 && <Badge tone="green">Creator</Badge>}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Groups"
        subtitle="Smaller circles for the things you care about — join one or start your own."
        action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Plus size={16} /> New group</Btn>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Search groups" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search groups…" className="pl-9" />
        </div>
        <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users size={28} />}
            title="No groups found"
            body={query ? `Nothing matches "${query}".` : 'No groups in this category yet.'}
            action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Plus size={16} /> Create a group</Btn>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((g) => {
            const member = me ? g.memberIds.includes(me.id) : false
            return (
              <Card key={g.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-sm font-bold text-white">{g.name.slice(0, 2).toUpperCase()}</span>
                  {g.privacy === 'private' ? <Badge tone="slate"><Lock size={12} /> Private</Badge> : <Badge tone="green">Public</Badge>}
                </div>
                <Link to={`/groups/${g.id}`} className="mt-3 text-base font-bold hover:text-royal">{g.name}</Link>
                <p className="mt-1 line-clamp-2 flex-1 text-sm text-textgrey dark:text-slate-400">{g.description}</p>
                <p className="mt-2 text-xs text-textgrey dark:text-slate-400">{g.memberIds.length} members · {g.category} · {g.discussions.length} discussions</p>
                <Btn variant={member ? 'secondary' : 'primary'} className="mt-4 w-full" disabled={!me} onClick={() => toggleMembership(g.id, member)}>
                  {member ? 'Joined' : 'Join group'}
                </Btn>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New group">
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="group-name">Group name</Label>
            <Input id="group-name" placeholder="e.g. Lisbon Light Walkers" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="group-desc">Description</Label>
            <Textarea id="group-desc" placeholder="What is this group about?" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="group-category">Category</Label>
            <select id="group-category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="group-privacy">Privacy</Label>
            <select id="group-privacy" value={privacy} onChange={(e) => setPrivacy(e.target.value as 'public' | 'private')} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
              <option value="public">Public — anyone can join</option>
              <option value="private">Private — discussion visible to members only</option>
            </select>
          </div>
          <Btn onClick={handleCreate} disabled={!name.trim()}>Create group</Btn>
        </div>
      </Modal>
    </div>
  )
}
