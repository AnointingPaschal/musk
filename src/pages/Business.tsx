import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BadgeCheck, Building2, Megaphone, MessageSquare, Plus, Send, ShieldCheck, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea, VerifiedBadge } from '../components/ui'

const VERIFICATION_TONE: Record<string, 'green' | 'amber' | 'rose' | 'slate'> = {
  verified: 'green',
  pending: 'amber',
  rejected: 'rose',
  none: 'slate',
}

const VERIFICATION_LABEL: Record<string, string> = {
  verified: 'Verified',
  pending: 'Verification pending',
  rejected: 'Verification declined',
  none: 'Not verified',
}

export default function BusinessPage() {
  const { state, me, createBusiness, updateBusiness, addBusinessAnnouncement, addBusinessTeamMember, requestVerification, pushToast } = useStore()
  const navigate = useNavigate()

  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [editName, setEditName] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [memberToAdd, setMemberToAdd] = useState('')
  const [verificationRequested, setVerificationRequested] = useState<Set<string>>(new Set())

  const myBusinesses = me ? state.businesses.filter((b) => b.ownerId === me.id) : []
  const selectedBusiness = myBusinesses.find((b) => b.id === selectedBusinessId) ?? myBusinesses[0] ?? null

  useEffect(() => {
    if (selectedBusiness) {
      setEditName(selectedBusiness.name)
      setEditCategory(selectedBusiness.category)
      setEditDescription(selectedBusiness.description)
    }
  }, [selectedBusiness?.id, selectedBusiness?.name, selectedBusiness?.category, selectedBusiness?.description])

  if (!state.featureFlags.business) {
    return (
      <div>
        <PageHeader title="Business" subtitle="Profiles, support and announcements for your business." />
        <Card>
          <EmptyState
            icon={<Building2 size={28} />}
            title="Business profiles are currently unavailable"
            body="Business tools are turned off for now. Check back soon to set up your business profile."
          />
        </Card>
      </div>
    )
  }

  const handleCreate = () => {
    if (!name.trim()) return
    const id = createBusiness(name.trim(), category.trim() || 'General', description.trim())
    setCreateOpen(false)
    setName('')
    setCategory('')
    setDescription('')
    setSelectedBusinessId(id)
    pushToast({ title: 'Business profile created', body: `${name.trim()} is ready — add your details and team below.`, kind: 'success' })
  }

  const saveEdits = () => {
    if (!selectedBusiness) return
    updateBusiness(selectedBusiness.id, {
      name: editName.trim() || selectedBusiness.name,
      category: editCategory.trim() || selectedBusiness.category,
      description: editDescription.trim(),
    })
    pushToast({ title: 'Business updated', body: 'Your changes are live on your profile.', kind: 'success' })
  }

  const handleRequestVerification = () => {
    if (!selectedBusiness) return
    requestVerification('business', selectedBusiness.id)
    setVerificationRequested((prev) => new Set(prev).add(selectedBusiness.id))
    pushToast({ title: 'Request sent — we\'ll review it', body: 'You will hear back once your business has been reviewed.', kind: 'success' })
  }

  const handleAddMember = () => {
    if (!selectedBusiness || !memberToAdd) return
    addBusinessTeamMember(selectedBusiness.id, memberToAdd)
    const user = state.users.find((u) => u.id === memberToAdd)
    setMemberToAdd('')
    pushToast({ title: 'Team member added', body: user ? `${user.displayName} can now help with support.` : undefined, kind: 'success' })
  }

  const handleAddAnnouncement = () => {
    if (!selectedBusiness || !annTitle.trim()) return
    addBusinessAnnouncement(selectedBusiness.id, annTitle.trim(), annBody.trim())
    setAnnTitle('')
    setAnnBody('')
    pushToast({ title: 'Announcement published', body: 'Your followers will see it on your business profile.', kind: 'success' })
  }

  // Customer messages: direct conversations customers start with the business owner.
  const customerConversations = me
    ? state.conversations.filter((c) => c.type === 'dm' && c.memberIds.includes(me.id))
    : []

  const otherParty = (convMemberIds: string[]) => {
    const otherId = convMemberIds.find((id) => id !== me?.id)
    return otherId ? state.users.find((u) => u.id === otherId) : undefined
  }

  if (myBusinesses.length === 0) {
    return (
      <div>
        <PageHeader title="Business" subtitle="Profiles, support and announcements for your business." />
        <Card>
          <EmptyState
            icon={<Building2 size={28} />}
            title="You don't have a business profile yet"
            body="Create a business profile to share what you do, answer customers and post announcements — all in one place."
            action={<Btn onClick={() => setCreateOpen(true)}><Plus size={16} /> Create business profile</Btn>}
          />
        </Card>
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create business profile">
          <div className="flex flex-col gap-4">
            <div>
              <Label htmlFor="biz-name">Business name</Label>
              <Input id="biz-name" placeholder="e.g. Ada's Bakery" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="biz-category">Category</Label>
              <Input id="biz-category" placeholder="e.g. Food & Drink, Fashion, Services" value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="biz-desc">Description</Label>
              <Textarea id="biz-desc" placeholder="What does your business do?" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <Btn onClick={handleCreate} disabled={!name.trim()}>Create business profile</Btn>
          </div>
        </Modal>
      </div>
    )
  }

  const verificationPending = selectedBusiness
    ? selectedBusiness.verificationStatus === 'pending' || verificationRequested.has(selectedBusiness.id)
    : false

  return (
    <div>
      <PageHeader
        title="Business"
        subtitle="Profiles, support and announcements for your business."
        action={<Btn onClick={() => setCreateOpen(true)}><Plus size={16} /> Create business profile</Btn>}
      />

      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        {/* My businesses */}
        <Card className="h-fit p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">My businesses</h2>
          <div className="flex flex-col gap-2">
            {myBusinesses.map((biz) => (
              <button
                key={biz.id}
                onClick={() => setSelectedBusinessId(biz.id)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  selectedBusiness?.id === biz.id ? 'bg-violet/10 text-violet dark:text-cyanx' : 'hover:bg-slate-100 dark:hover:bg-navy-800'
                }`}
                aria-pressed={selectedBusiness?.id === biz.id}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet/10 text-violet dark:text-cyanx">
                  <Building2 size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{biz.name}</span>
                    {biz.verified && <VerifiedBadge size={14} />}
                  </span>
                  <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{biz.category}</span>
                </span>
                <Badge tone={VERIFICATION_TONE[biz.verificationStatus]}>{VERIFICATION_LABEL[biz.verificationStatus]}</Badge>
              </button>
            ))}
          </div>
        </Card>

        {/* Detail */}
        {selectedBusiness && (
          <div className="flex flex-col gap-5">
            <Card className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet/10 text-violet dark:text-cyanx">
                    <Building2 size={24} />
                  </span>
                  <div>
                    <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                      {selectedBusiness.name}
                      {selectedBusiness.verified && <VerifiedBadge size={18} />}
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{selectedBusiness.category}</p>
                  </div>
                </div>
                <Badge tone={VERIFICATION_TONE[selectedBusiness.verificationStatus]}>
                  {verificationPending && selectedBusiness.verificationStatus !== 'pending'
                    ? 'Verification pending'
                    : VERIFICATION_LABEL[selectedBusiness.verificationStatus]}
                </Badge>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="edit-biz-name">Name</Label>
                  <Input id="edit-biz-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="edit-biz-category">Category</Label>
                  <Input id="edit-biz-category" value={editCategory} onChange={(e) => setEditCategory(e.target.value)} />
                </div>
                <div className="sm:col-span-1">
                  <Label htmlFor="edit-biz-desc">Description</Label>
                  <Input id="edit-biz-desc" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Btn onClick={saveEdits}>Save changes</Btn>
                {(selectedBusiness.verificationStatus === 'none' || selectedBusiness.verificationStatus === 'rejected') && !verificationRequested.has(selectedBusiness.id) && (
                  <Btn variant="outline" onClick={handleRequestVerification}>
                    <ShieldCheck size={16} /> Request verification
                  </Btn>
                )}
                {verificationPending && (
                  <span className="inline-flex items-center gap-1.5 text-sm text-amber-600 dark:text-amber-400">
                    <ShieldCheck size={16} /> Verification request sent — we'll review it.
                  </span>
                )}
                {selectedBusiness.verificationStatus === 'verified' && (
                  <span className="inline-flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
                    <BadgeCheck size={16} /> Your business is verified.
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{selectedBusiness.description || 'No description yet.'}</p>
            </Card>

            {/* Support team */}
            <Card className="p-5">
              <h3 className="flex items-center gap-2 font-display text-base font-bold"><Users size={18} /> Support team</h3>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">People who help answer customers for {selectedBusiness.name}.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {selectedBusiness.teamMemberIds.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">No support team yet.</p>
                ) : (
                  selectedBusiness.teamMemberIds.map((id) => {
                    const u = state.users.find((x) => x.id === id)
                    if (!u) return null
                    return (
                      <span key={id} className="flex items-center gap-2 rounded-full border border-slate-200/80 py-1 pl-1 pr-3 dark:border-navy-700/60">
                        <Avatar user={u} size={28} />
                        <span className="text-sm font-medium">{u.displayName}</span>
                      </span>
                    )
                  })
                )}
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <select
                  aria-label="Choose a person to add to the support team"
                  value={memberToAdd}
                  onChange={(e) => setMemberToAdd(e.target.value)}
                  className="w-full flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800"
                >
                  <option value="">Choose someone to add…</option>
                  {state.users
                    .filter((u) => u.id !== me?.id && !selectedBusiness.teamMemberIds.includes(u.id))
                    .map((u) => (
                      <option key={u.id} value={u.id}>{u.displayName} (@{u.username})</option>
                    ))}
                </select>
                <Btn onClick={handleAddMember} disabled={!memberToAdd}><Plus size={16} /> Add member</Btn>
              </div>
            </Card>

            {/* Announcements */}
            <Card className="p-5">
              <h3 className="flex items-center gap-2 font-display text-base font-bold"><Megaphone size={18} /> Announcements</h3>
              <div className="mt-4 flex flex-col gap-3">
                <Input aria-label="Announcement title" placeholder="Announcement title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
                <Textarea aria-label="Announcement body" placeholder="What do you want your customers to know?" value={annBody} onChange={(e) => setAnnBody(e.target.value)} />
                <Btn className="self-start" onClick={handleAddAnnouncement} disabled={!annTitle.trim()}>
                  <Send size={16} /> Post announcement
                </Btn>
              </div>
              {selectedBusiness.announcements.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No announcements yet.</p>
              ) : (
                <ul className="mt-4 flex flex-col gap-3">
                  {selectedBusiness.announcements.map((a) => (
                    <li key={a.id} className="rounded-xl border border-slate-200/80 p-3.5 dark:border-navy-700/60">
                      <p className="text-sm font-semibold">{a.title}</p>
                      {a.body && <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{a.body}</p>}
                      <p className="mt-1 text-xs text-slate-400">{timeAgo(a.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Customer inbox */}
            <Card className="p-5">
              <h3 className="flex items-center gap-2 font-display text-base font-bold"><MessageSquare size={18} /> Customer messages</h3>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                These are the conversations customers start with your business. Replying opens the chat.
              </p>
              {customerConversations.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No customer messages yet. When a customer writes to you, it will appear here.</p>
              ) : (
                <ul className="mt-4 flex flex-col gap-2">
                  {customerConversations.map((conv) => {
                    const other = otherParty(conv.memberIds)
                    return (
                      <li key={conv.id} className="flex items-center gap-3 rounded-xl border border-slate-200/80 px-3 py-2.5 dark:border-navy-700/60">
                        <Avatar user={other} size={36} showOnline />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{other?.displayName ?? 'Customer'}</p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">@{other?.username ?? 'customer'}</p>
                        </div>
                        <Btn variant="outline" onClick={() => navigate('/chat')}>Reply</Btn>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </div>
        )}
      </div>

      {/* Create business modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create business profile">
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="biz-name-2">Business name</Label>
            <Input id="biz-name-2" placeholder="e.g. Ada's Bakery" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="biz-category-2">Category</Label>
            <Input id="biz-category-2" placeholder="e.g. Food & Drink, Fashion, Services" value={category} onChange={(e) => setCategory(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="biz-desc-2">Description</Label>
            <Textarea id="biz-desc-2" placeholder="What does your business do?" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <Btn onClick={handleCreate} disabled={!name.trim()}>Create business profile</Btn>
        </div>
      </Modal>
    </div>
  )
}
