import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BadgeCheck, Building2, Clock, Globe, MapPin, Megaphone, MessageSquare, Plus, Send, ShieldCheck, Star, Tag, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Stat, Textarea, VerifiedBadge } from '../components/ui'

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

interface SavedReply { id: string; title: string; body: string }

export default function BusinessPage() {
  const { state, me, createBusiness, updateBusiness, addBusinessAnnouncement, addBusinessTeamMember, requestVerification, sendMessage, pushToast } = useStore()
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
  // Saved replies are kept in this component (no store collection exists for them).
  const [savedReplies, setSavedReplies] = useState<SavedReply[]>([
    { id: 'sr-1', title: 'Welcome', body: 'Hello! Thanks for reaching out — how can we help you today?' },
    { id: 'sr-2', title: 'Opening hours', body: 'We are open Monday to Saturday, 9am to 6pm. We will get back to you as soon as we can.' },
  ])
  const [replyTitle, setReplyTitle] = useState('')
  const [replyBody, setReplyBody] = useState('')
  const [welcomeOn, setWelcomeOn] = useState(false)
  const [openNow, setOpenNow] = useState(true)
  const [historyCustomerId, setHistoryCustomerId] = useState<string | null>(null)
  const [quickReply, setQuickReply] = useState('')
  const [replyTargetConv, setReplyTargetConv] = useState<string | null>(null)

  const myBusinesses = me ? state.businesses.filter((b) => b.ownerId === me.id) : []
  const selectedBusiness = myBusinesses.find((b) => b.id === selectedBusinessId) ?? myBusinesses[0] ?? null

  useEffect(() => {
    if (selectedBusiness) {
      setEditName(selectedBusiness.name)
      setEditCategory(selectedBusiness.category)
      setEditDescription(selectedBusiness.description)
    }
  }, [selectedBusiness?.id, selectedBusiness?.name, selectedBusiness?.category, selectedBusiness?.description])

  const customerConversations = useMemo(
    () => (me ? state.conversations.filter((c) => c.type === 'dm' && c.memberIds.includes(me.id)) : []),
    [me, state.conversations],
  )
  const otherParty = (convMemberIds: string[]) => {
    const otherId = convMemberIds.find((id) => id !== me?.id)
    return otherId ? state.users.find((u) => u.id === otherId) : undefined
  }
  const historyMessages = useMemo(() => {
    if (!historyCustomerId) return []
    const convIds = customerConversations.filter((c) => c.memberIds.includes(historyCustomerId)).map((c) => c.id)
    return state.messages.filter((m) => convIds.includes(m.conversationId) && !m.deleted).slice(-20)
  }, [historyCustomerId, customerConversations, state.messages])
  const feedback = useMemo(() => {
    // Recent customer messages double as feedback: what customers are actually saying.
    const convIds = new Set(customerConversations.map((c) => c.id))
    return state.messages.filter((m) => convIds.has(m.conversationId) && !m.deleted && m.senderId !== me?.id).slice(-8).reverse()
  }, [customerConversations, state.messages, me?.id])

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

  const handleBroadcast = () => {
    if (!selectedBusiness || !annTitle.trim()) return
    addBusinessAnnouncement(selectedBusiness.id, annTitle.trim(), annBody.trim())
    setAnnTitle('')
    setAnnBody('')
    pushToast({ title: 'Broadcast posted', body: 'Sent to your subscribers and followers only — never to people who have not opted in.', kind: 'success' })
  }

  const toggleWelcome = () => {
    if (!selectedBusiness) return
    const next = !welcomeOn
    setWelcomeOn(next)
    if (next) {
      addBusinessAnnouncement(selectedBusiness.id, `Welcome to ${selectedBusiness.name}`, 'Thanks for following us! Send us a message any time — we reply as soon as we can.')
      pushToast({ title: 'Welcome message on', body: 'A welcome announcement was posted for new followers.', kind: 'success' })
    } else {
      pushToast({ title: 'Welcome message off', body: 'New followers will no longer get the automatic welcome.', kind: 'success' })
    }
  }

  const addSavedReply = () => {
    if (!replyTitle.trim() || !replyBody.trim()) { pushToast({ title: 'Give the reply a title and text', kind: 'info' }); return }
    setSavedReplies((prev) => [...prev, { id: `sr-${Date.now()}`, title: replyTitle.trim(), body: replyBody.trim() }])
    setReplyTitle('')
    setReplyBody('')
    pushToast({ title: 'Saved reply added', kind: 'success' })
  }

  const sendQuickReply = () => {
    if (!replyTargetConv || !quickReply.trim()) return
    sendMessage(replyTargetConv, quickReply.trim())
    setQuickReply('')
    setReplyTargetConv(null)
    pushToast({ title: 'Reply sent', kind: 'success' })
  }

  const createModal = (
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
  )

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
        {createModal}
      </div>
    )
  }

  const verificationPending = selectedBusiness
    ? selectedBusiness.verificationStatus === 'pending' || verificationRequested.has(selectedBusiness.id)
    : false
  const historyCustomer = historyCustomerId ? state.users.find((u) => u.id === historyCustomerId) : undefined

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
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-textgrey dark:text-slate-400">My businesses</h2>
          <div className="flex flex-col gap-2">
            {myBusinesses.map((biz) => (
              <button
                key={biz.id}
                onClick={() => setSelectedBusinessId(biz.id)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  selectedBusiness?.id === biz.id ? 'bg-lightblue text-navy-900 dark:bg-navy-800 dark:text-white' : 'hover:bg-mist dark:hover:bg-navy-800'
                }`}
                aria-pressed={selectedBusiness?.id === biz.id}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lightblue text-royal dark:bg-navy-800">
                  <Building2 size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{biz.name}</span>
                    {biz.verified && <VerifiedBadge size={14} />}
                  </span>
                  <span className="block truncate text-xs text-textgrey dark:text-slate-400">{biz.category}</span>
                </span>
                <Badge tone={VERIFICATION_TONE[biz.verificationStatus]}>{VERIFICATION_LABEL[biz.verificationStatus]}</Badge>
              </button>
            ))}
          </div>
        </Card>

        {/* Detail */}
        {selectedBusiness && (
          <div className="flex flex-col gap-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <Stat label="Announcements" value={selectedBusiness.announcements.length} sub="Posted to followers" />
              <Stat label="Support team" value={selectedBusiness.teamMemberIds.length} sub="People answering customers" />
              <Stat label="Verification" value={selectedBusiness.verified ? 'Verified' : 'Not verified'} sub={VERIFICATION_LABEL[selectedBusiness.verificationStatus]} />
            </div>

            <Card className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lightblue text-royal dark:bg-navy-800">
                    <Building2 size={24} />
                  </span>
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold">
                      {selectedBusiness.name}
                      {selectedBusiness.verified && <VerifiedBadge size={18} />}
                    </h2>
                    <p className="text-sm text-textgrey dark:text-slate-400">{selectedBusiness.category}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setOpenNow((v) => !v)} aria-pressed={openNow} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${openNow ? 'bg-success/10 text-success' : 'bg-slate-500/10 text-slate-500'}`}>
                    {openNow ? 'Open now' : 'Closed'}
                  </button>
                  <Badge tone={VERIFICATION_TONE[selectedBusiness.verificationStatus]}>
                    {verificationPending && selectedBusiness.verificationStatus !== 'pending'
                      ? 'Verification pending'
                      : VERIFICATION_LABEL[selectedBusiness.verificationStatus]}
                  </Badge>
                </div>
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
                <div>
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
                {selectedBusiness.verified && (
                  <span className="inline-flex items-center gap-1.5 text-sm text-success dark:text-emerald-400">
                    <BadgeCheck size={16} /> Your business is verified.
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm text-textgrey dark:text-slate-400">{selectedBusiness.description || 'No description yet.'}</p>

              <div className="mt-5 grid gap-3 border-t border-border pt-4 text-sm dark:border-navy-700 sm:grid-cols-3">
                <p className="flex items-center gap-2 text-textgrey dark:text-slate-400"><Globe size={15} /> {selectedBusiness.website ? <a href={selectedBusiness.website} target="_blank" rel="noreferrer" className="font-semibold text-royal hover:underline">{selectedBusiness.website}</a> : 'No website set'}</p>
                <p className="flex items-center gap-2 text-textgrey dark:text-slate-400"><MapPin size={15} /> {selectedBusiness.location || 'No location set'}</p>
                <p className="flex items-center gap-2 text-textgrey dark:text-slate-400"><Clock size={15} /> {selectedBusiness.hours || 'No hours set'}</p>
              </div>
              <p className="mt-2 text-xs text-textgrey dark:text-slate-400">Website, location and hours are shown from your profile, but the store only lets you edit name, category and description right now — those three fields cannot be changed from this page yet.</p>

              {selectedBusiness.labels.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Tag size={14} className="text-textgrey" />
                  {selectedBusiness.labels.map((l) => <Badge key={l} tone="slate">{l}</Badge>)}
                </div>
              )}
            </Card>

            {/* Catalogue */}
            <Card className="p-5">
              <h3 className="flex items-center gap-2 text-base font-bold"><Tag size={18} /> Products &amp; services</h3>
              {selectedBusiness.catalogue.length === 0 ? (
                <p className="mt-2 text-sm text-textgrey dark:text-slate-400">No products or services listed yet. The store does not provide a way to add catalogue items from this page yet — once it does, they will appear here with name, price and description.</p>
              ) : (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {selectedBusiness.catalogue.map((item) => (
                    <li key={item.id} className="rounded-xl border border-border p-3.5 dark:border-navy-700">
                      <p className="text-sm font-semibold">{item.name}</p>
                      <p className="text-sm font-bold text-royal">${item.price.toFixed(2)}</p>
                      {item.description && <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">{item.description}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Support team */}
            <Card className="p-5">
              <h3 className="flex items-center gap-2 text-base font-bold"><Users size={18} /> Support team</h3>
              <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">People who help answer customers for {selectedBusiness.name}.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {selectedBusiness.teamMemberIds.length === 0 ? (
                  <p className="text-sm text-textgrey dark:text-slate-400">No support team yet.</p>
                ) : (
                  selectedBusiness.teamMemberIds.map((id) => {
                    const u = state.users.find((x) => x.id === id)
                    if (!u) return null
                    return (
                      <span key={id} className="flex items-center gap-2 rounded-full border border-border py-1 pl-1 pr-3 dark:border-navy-700">
                        <Avatar user={u} size={28} />
                        <span className="text-sm font-medium">{u.displayName}</span>
                        {id === selectedBusiness.ownerId && <Badge tone="slate">Owner</Badge>}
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
                  className="w-full flex-1 rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800"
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

            {/* Customer inbox */}
            <Card className="p-5">
              <h3 className="flex items-center gap-2 text-base font-bold"><MessageSquare size={18} /> Customer inbox</h3>
              <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">
                Conversations customers start with your business. Pick a customer to see their history, then reply with a saved reply or your own words.
              </p>
              {customerConversations.length === 0 ? (
                <p className="mt-4 text-sm text-textgrey dark:text-slate-400">No customer messages yet. When a customer writes to you, it will appear here.</p>
              ) : (
                <ul className="mt-4 flex flex-col gap-2">
                  {customerConversations.map((conv) => {
                    const other = otherParty(conv.memberIds)
                    const last = state.messages.filter((m) => m.conversationId === conv.id && !m.deleted).slice(-1)[0]
                    return (
                      <li key={conv.id} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5 dark:border-navy-700">
                        <Avatar user={other} size={36} showOnline />
                        <button type="button" onClick={() => { setHistoryCustomerId(other?.id ?? null); setReplyTargetConv(conv.id) }} className="min-w-0 flex-1 text-left">
                          <p className="truncate text-sm font-semibold">{other?.displayName ?? 'Customer'}</p>
                          <p className="truncate text-xs text-textgrey dark:text-slate-400">{last ? last.text.slice(0, 80) : 'No messages yet'} · {last ? timeAgo(last.createdAt) : ''}</p>
                        </button>
                        <Btn variant="outline" onClick={() => navigate('/chat')}>Open chat</Btn>
                      </li>
                    )
                  })}
                </ul>
              )}

              {historyCustomer && (
                <div className="mt-4 rounded-xl border border-border p-4 dark:border-navy-700">
                  <h4 className="text-sm font-bold">History with {historyCustomer.displayName}</h4>
                  {historyMessages.length === 0 ? (
                    <p className="mt-2 text-sm text-textgrey dark:text-slate-400">No messages in this conversation yet.</p>
                  ) : (
                    <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto">
                      {historyMessages.map((m) => {
                        const sender = state.users.find((u) => u.id === m.senderId)
                        return (
                          <li key={m.id} className="text-sm">
                            <span className="font-semibold">{sender?.displayName ?? 'Someone'}</span>{' '}
                            <span className="text-xs text-slate-400">{timeAgo(m.createdAt)}</span>
                            <p className="text-slate-600 dark:text-slate-300">{m.text}</p>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  <div className="mt-3 flex gap-2">
                    <Input aria-label="Reply to customer" placeholder="Write a reply…" value={quickReply} onChange={(e) => setQuickReply(e.target.value)} />
                    <Btn onClick={sendQuickReply} disabled={!quickReply.trim()}><Send size={15} /> Send</Btn>
                  </div>
                  <p className="mt-2 text-xs text-textgrey dark:text-slate-400">Or use a saved reply below — tap one to fill the box.</p>
                </div>
              )}
            </Card>

            {/* Saved replies */}
            <Card className="p-5">
              <h3 className="flex items-center gap-2 text-base font-bold"><MessageSquare size={18} /> Saved replies</h3>
              <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">Short answers your team can reuse. Tap one to copy it into the reply box above.</p>
              <div className="mt-3 flex flex-col gap-2">
                {savedReplies.map((r) => (
                  <div key={r.id} className="flex items-start justify-between gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setQuickReply(r.body); pushToast({ title: 'Reply ready', body: 'Pasted into the customer reply box.', kind: 'success' }) }}>
                      <p className="text-sm font-semibold">{r.title}</p>
                      <p className="text-sm text-textgrey dark:text-slate-400">{r.body}</p>
                    </button>
                    <Btn variant="ghost" className="px-2 py-1 text-xs text-rose-600" onClick={() => setSavedReplies((prev) => prev.filter((x) => x.id !== r.id))}>Delete</Btn>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-2">
                <Input aria-label="Saved reply title" placeholder="Reply title, e.g. Delivery times" value={replyTitle} onChange={(e) => setReplyTitle(e.target.value)} />
                <Textarea aria-label="Saved reply text" placeholder="The reply text…" value={replyBody} onChange={(e) => setReplyBody(e.target.value)} />
                <Btn variant="outline" className="self-start" onClick={addSavedReply} disabled={!replyTitle.trim() || !replyBody.trim()}><Plus size={15} /> Add saved reply</Btn>
              </div>
            </Card>

            {/* Announcements + broadcasts */}
            <Card className="p-5">
              <h3 className="flex items-center gap-2 text-base font-bold"><Megaphone size={18} /> Announcements &amp; broadcasts</h3>
              <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">
                Broadcasts go only to people who follow or subscribe to your business. We never send unsolicited bulk messages — anyone who has not opted in will not receive them, and followers can leave at any time.
              </p>
              <div className="mt-4 flex flex-col gap-3">
                <Input aria-label="Announcement title" placeholder="Announcement title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
                <Textarea aria-label="Announcement body" placeholder="What do you want your customers to know?" value={annBody} onChange={(e) => setAnnBody(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  <Btn onClick={handleAddAnnouncement} disabled={!annTitle.trim()}>
                    <Send size={16} /> Post announcement
                  </Btn>
                  <Btn variant="outline" onClick={handleBroadcast} disabled={!annTitle.trim()}>
                    <Megaphone size={16} /> Broadcast to subscribers
                  </Btn>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                <div>
                  <p className="text-sm font-semibold">Automated welcome message</p>
                  <p className="text-xs text-textgrey dark:text-slate-400">When on, new followers get a welcome announcement from your business.</p>
                </div>
                <button type="button" role="switch" aria-checked={welcomeOn} aria-label="Automated welcome message" onClick={toggleWelcome} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${welcomeOn ? 'bg-royal' : 'bg-slate-300 dark:bg-navy-700'}`}>
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${welcomeOn ? 'left-[22px]' : 'left-0.5'}`} />
                </button>
              </div>
              {selectedBusiness.announcements.length === 0 ? (
                <p className="mt-4 text-sm text-textgrey dark:text-slate-400">No announcements yet.</p>
              ) : (
                <ul className="mt-4 flex flex-col gap-3">
                  {selectedBusiness.announcements.map((a) => (
                    <li key={a.id} className="rounded-xl border border-border p-3.5 dark:border-navy-700">
                      <p className="text-sm font-semibold">{a.title}</p>
                      {a.body && <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{a.body}</p>}
                      <p className="mt-1 text-xs text-slate-400">{timeAgo(a.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Feedback */}
            <Card className="p-5">
              <h3 className="flex items-center gap-2 text-base font-bold"><Star size={18} /> Customer feedback</h3>
              <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">The latest messages from your customers — what they are asking for and saying about you.</p>
              {feedback.length === 0 ? (
                <p className="mt-4 text-sm text-textgrey dark:text-slate-400">No customer feedback yet. Messages from customers will show up here.</p>
              ) : (
                <ul className="mt-4 flex flex-col gap-3">
                  {feedback.map((m) => {
                    const sender = state.users.find((u) => u.id === m.senderId)
                    return (
                      <li key={m.id} className="flex items-start gap-3 rounded-xl border border-border p-3.5 dark:border-navy-700">
                        <Avatar user={sender} size={32} />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{sender?.displayName ?? 'Customer'} <span className="font-normal text-xs text-slate-400">· {timeAgo(m.createdAt)}</span></p>
                          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{m.text}</p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </div>
        )}
      </div>

      {createModal}
    </div>
  )
}
