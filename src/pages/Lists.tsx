import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff, Globe, ListPlus, Lock, Search, Trash2, UserPlus, Users, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { cx, timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea, Toggle, VerifiedBadge } from '../components/ui'

export default function ListsPage() {
  const { state, me, createList, addUserToList, removeUserFromList, deleteList, follow, unfollow, pushToast } = useStore()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [formError, setFormError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [addUserId, setAddUserId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [followedLists, setFollowedLists] = useState<string[]>([])
  const [visibilityOverride, setVisibilityOverride] = useState<Record<string, boolean>>({})
  const [search, setSearch] = useState('')

  if (!me) return null

  const myLists = useMemo(() => state.lists.filter((l) => l.ownerId === me.id).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)), [state.lists, me])
  const publicLists = useMemo(() => state.lists.filter((l) => l.ownerId !== me.id && l.public), [state.lists, me])
  const selected = selectedId ? state.lists.find((l) => l.id === selectedId) : undefined
  const selectedMembers = selected ? selected.memberIds.map((id) => state.users.find((u) => u.id === id)).filter((u): u is NonNullable<typeof u> => !!u) : []
  const selectedPosts = useMemo(() => {
    if (!selected) return []
    return state.posts.filter((p) => selected.memberIds.includes(p.authorId)).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  }, [state.posts, selected])
  const addableUsers = useMemo(() => {
    if (!selected) return []
    const needle = search.trim().toLowerCase()
    return state.users.filter((u) => u.id !== me.id && !selected.memberIds.includes(u.id) && u.status === 'active' && (!needle || u.displayName.toLowerCase().includes(needle) || u.username.toLowerCase().includes(needle)))
  }, [state.users, selected, me, search])

  const effectivePublic = (listId: string, fallback: boolean) => visibilityOverride[listId] ?? fallback

  const create = () => {
    const n = name.trim()
    if (n.length < 2) { setFormError('Give the list a name of at least 2 characters.'); return }
    if (myLists.some((l) => l.name.toLowerCase() === n.toLowerCase())) { setFormError('You already have a list with that name.'); return }
    const id = createList(n, description.trim(), isPublic)
    setName(''); setDescription(''); setIsPublic(true); setFormError('')
    setSelectedId(id)
  }

  const toggleFollowList = (listId: string, listName: string) => {
    setFollowedLists((prev) => {
      const next = prev.includes(listId) ? prev.filter((x) => x !== listId) : [...prev, listId]
      pushToast({ title: next.includes(listId) ? `Following “${listName}”` : `Unfollowed “${listName}”`, kind: 'success' })
      return next
    })
  }

  const toggleVisibility = (listId: string, current: boolean) => {
    setVisibilityOverride((prev) => ({ ...prev, [listId]: !current }))
    pushToast({ title: !current ? 'List is now public' : 'List is now private', kind: 'success' })
  }

  const listCard = (l: (typeof myLists)[number], mine: boolean) => {
    const pub = effectivePublic(l.id, l.public)
    const owner = state.users.find((u) => u.id === l.ownerId)
    return (
      <Card key={l.id} className={cx('p-4', selectedId === l.id && 'ring-2 ring-royal')}>
        <div className="flex items-start justify-between gap-2">
          <button type="button" onClick={() => setSelectedId(selectedId === l.id ? null : l.id)} className="min-w-0 flex-1 text-left">
            <span className="flex items-center gap-2">
              <span className="truncate text-sm font-bold">{l.name}</span>
              <Badge tone={pub ? 'slate' : 'rose'}>{pub ? <><Globe size={10} /> Public</> : <><Lock size={10} /> Private</>}</Badge>
            </span>
            {l.description && <span className="mt-1 block text-sm text-textgrey dark:text-slate-400">{l.description}</span>}
            <span className="mt-1 block text-xs text-textgrey">{l.memberIds.length} member{l.memberIds.length === 1 ? '' : 's'} · by {mine ? 'you' : owner?.displayName ?? 'someone'} · {timeAgo(l.createdAt)}</span>
          </button>
          {mine && (
            <button type="button" aria-label={`Delete ${l.name}`} onClick={() => setDeleteTarget(l.id)} className="rounded-full p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"><Trash2 size={16} /></button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Btn variant={selectedId === l.id ? 'primary' : 'outline'} className="!px-3 !py-1.5 text-xs" onClick={() => setSelectedId(selectedId === l.id ? null : l.id)}>
            {selectedId === l.id ? 'Hide feed' : 'View feed'}
          </Btn>
          {!mine && (
            <Btn variant={followedLists.includes(l.id) ? 'outline' : 'ghost'} className="!px-3 !py-1.5 text-xs" onClick={() => toggleFollowList(l.id, l.name)}>
              {followedLists.includes(l.id) ? 'Following list' : 'Follow list'}
            </Btn>
          )}
          {mine && (
            <span className="ml-auto flex items-center gap-2 text-xs font-semibold text-textgrey">
              {pub ? <Globe size={13} /> : <Lock size={13} />} Public
              <Toggle checked={pub} onChange={() => toggleVisibility(l.id, pub)} label={`Make ${l.name} ${pub ? 'private' : 'public'}`} />
            </span>
          )}
        </div>
        <div className="mt-3 flex -space-x-2">
          {l.memberIds.slice(0, 5).map((id) => {
            const u = state.users.find((x) => x.id === id)
            if (!u) return null
            return <Avatar key={id} user={u} size={28} className="ring-2 ring-white dark:ring-navy-900" />
          })}
          {l.memberIds.length > 5 && <span className="flex h-7 w-7 items-center justify-center rounded-full bg-mist text-[10px] font-bold ring-2 ring-white dark:bg-navy-800 dark:ring-navy-900">+{l.memberIds.length - 5}</span>}
          {l.memberIds.length === 0 && <span className="text-xs text-textgrey">No members yet — add people below.</span>}
        </div>
      </Card>
    )
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Lists" subtitle="Group the accounts you care about into custom lists, then read just their posts." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {selected && (
            <Card className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">{selected.name} — feed</h2>
                  <p className="text-sm text-textgrey">Posts from the {selected.memberIds.length} account{selected.memberIds.length === 1 ? '' : 's'} in this list, newest first.</p>
                </div>
                <button type="button" onClick={() => setSelectedId(null)} aria-label="Close list feed" className="rounded-full p-1.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-800"><X size={16} /></button>
              </div>

              <div className="mt-4">
                <Label htmlFor="list-add-user">Add someone to this list</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search people to add…" aria-label="Search people to add" className="!pl-9" />
                  </div>
                  <select id="list-add-user" value={addUserId} onChange={(e) => setAddUserId(e.target.value)} className="rounded-xl border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                    <option value="">Choose a person…</option>
                    {addableUsers.map((u) => <option key={u.id} value={u.id}>{u.displayName} (@{u.username})</option>)}
                  </select>
                  <Btn disabled={!addUserId} onClick={() => { addUserToList(selected.id, addUserId); pushToast({ title: 'Added to list', kind: 'success' }); setAddUserId(''); setSearch('') }}><UserPlus size={15} /> Add</Btn>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-sm font-bold">Members ({selectedMembers.length})</p>
                {selectedMembers.length === 0 ? (
                  <p className="mt-1 text-sm text-textgrey">No members yet.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {selectedMembers.map((u) => {
                      const followingThem = me.following.includes(u.id)
                      return (
                        <li key={u.id} className="flex items-center gap-3 rounded-xl border border-border p-2.5 dark:border-navy-700">
                          <Link to={`/profile/${u.username}`}><Avatar user={u} size={36} /></Link>
                          <Link to={`/profile/${u.username}`} className="min-w-0 flex-1">
                            <span className="flex items-center gap-1 truncate text-sm font-bold">{u.displayName}{u.verified && <VerifiedBadge size={12} />}</span>
                            <span className="block truncate text-xs text-textgrey">@{u.username}</span>
                          </Link>
                          <Btn variant={followingThem ? 'outline' : 'primary'} className="!px-3 !py-1.5 text-xs" onClick={() => (followingThem ? unfollow(u.id) : follow(u.id))}>{followingThem ? 'Following' : 'Follow'}</Btn>
                          {selected.ownerId === me.id && (
                            <button type="button" onClick={() => { removeUserFromList(selected.id, u.id); pushToast({ title: `Removed @${u.username} from the list`, kind: 'info' }) }} className="rounded-full p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove ${u.displayName} from list`}><X size={15} /></button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              <div className="mt-5 border-t border-border pt-4 dark:border-navy-700">
                <p className="text-sm font-bold">List feed</p>
                {selectedPosts.length === 0 ? (
                  <p className="mt-1 text-sm text-textgrey">Nobody in this list has posted yet.</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {selectedPosts.map((p) => {
                      const a = state.users.find((u) => u.id === p.authorId)
                      return (
                        <li key={p.id} className="rounded-xl bg-mist p-3 dark:bg-navy-800">
                          <p className="flex items-center gap-1.5 text-xs font-semibold">{a?.displayName ?? 'Unknown'} <span className="font-normal text-textgrey">· {timeAgo(p.createdAt)}</span></p>
                          <p className="mt-1 text-sm">{p.text}</p>
                          <p className="mt-1 text-xs text-textgrey">{p.likes.length} likes · {p.comments.length} comments</p>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </Card>
          )}

          <div>
            <h2 className="mb-3 text-base font-bold">Your lists ({myLists.length})</h2>
            {myLists.length === 0 ? (
              <Card><EmptyState icon={<Users size={26} />} title="No lists yet" body="Create a list to group the accounts you want to follow closely." /></Card>
            ) : (
              <div className="space-y-4">{myLists.map((l) => listCard(l, true))}</div>
            )}
          </div>

          <div>
            <h2 className="mb-3 text-base font-bold">Public lists to follow</h2>
            {publicLists.length === 0 ? (
              <Card><EmptyState icon={<Globe size={26} />} title="No public lists yet" body="When other people make a list public, it will show up here." /></Card>
            ) : (
              <div className="space-y-4">{publicLists.map((l) => listCard(l, false))}</div>
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <Card className="p-4">
            <h2 className="flex items-center gap-2 text-base font-bold"><ListPlus size={17} className="text-royal" /> Create a list</h2>
            <div className="mt-3 space-y-3">
              <div>
                <Label htmlFor="list-name">Name</Label>
                <Input id="list-name" value={name} onChange={(e) => { setName(e.target.value); setFormError('') }} placeholder="e.g. Design people" />
              </div>
              <div>
                <Label htmlFor="list-desc">Description</Label>
                <Textarea id="list-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this list for?" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-semibold">{isPublic ? <Globe size={15} className="text-royal" /> : <Lock size={15} className="text-royal" />} {isPublic ? 'Public — anyone can follow it' : 'Private — only you see it'}</span>
                <Toggle checked={isPublic} onChange={setIsPublic} label="List is public" />
              </div>
              {formError && <p className="text-xs font-medium text-rose-600" role="alert">{formError}</p>}
              <Btn onClick={create} disabled={name.trim().length < 2} className="w-full"><ListPlus size={16} /> Create list</Btn>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="flex items-center gap-2 text-base font-bold"><Eye size={16} className="text-royal" /> How lists work</h2>
            <ul className="mt-2 space-y-2 text-sm text-textgrey dark:text-slate-400">
              <li>· Private lists are visible only to you.</li>
              <li>· Public lists can be followed by anyone.</li>
              <li>· Open a list to read a feed of just its members.</li>
              <li>· Removing someone from a list does not unfollow them.</li>
            </ul>
            {followedLists.length > 0 && (
              <p className="mt-3 text-xs font-semibold text-royal">You follow {followedLists.length} list{followedLists.length === 1 ? '' : 's'}.</p>
            )}
            <p className="mt-3 flex items-center gap-1.5 text-xs text-textgrey"><EyeOff size={13} /> Private lists never appear in the public section.</p>
          </Card>
        </aside>
      </div>

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Delete this list?">
        <p className="text-sm text-slate-600 dark:text-slate-300">The list and its membership will be removed. The accounts in it are not unfollowed.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { if (deleteTarget) deleteList(deleteTarget); if (selectedId === deleteTarget) setSelectedId(null); setDeleteTarget(null) }}><Trash2 size={15} /> Delete list</Btn>
        </div>
      </Modal>
    </div>
  )
}
