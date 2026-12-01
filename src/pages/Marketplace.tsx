import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MessageSquare, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { useModules } from '../lib/modules'
import type { Listing } from '../lib/modules'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea, VerifiedBadge } from '../components/ui'

const CATEGORIES = ['Electronics', 'Furniture', 'Art', 'Fashion', 'Books', 'Other']
const CONDITIONS: Listing['condition'][] = ['New', 'Like new', 'Good', 'Fair']
const CURRENCIES = ['USD', 'EUR', 'NGN']

export default function MarketplacePage() {
  const { state, me, createDm, pushToast } = useStore()
  const { listings, addListing, markListingSold, deleteListing } = useModules()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [newCategory, setNewCategory] = useState(CATEGORIES[0])
  const [condition, setCondition] = useState<Listing['condition']>('Good')
  const [description, setDescription] = useState('')

  const categories = useMemo(() => ['All', ...Array.from(new Set(listings.map((l) => l.category)))], [listings])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return listings.filter((l) => (category === 'All' || l.category === category) && (!q || l.title.toLowerCase().includes(q) || l.description.toLowerCase().includes(q)))
  }, [listings, query, category])
  const selected = selectedId ? listings.find((l) => l.id === selectedId) : undefined

  const handleCreate = () => {
    if (!me || !title.trim() || !price || Number(price) <= 0) return
    addListing({ title: title.trim(), price: Number(price), currency, category: newCategory, condition, sellerId: me.id, description: description.trim() })
    setModalOpen(false)
    setTitle('')
    setPrice('')
    setDescription('')
    pushToast({ title: 'Listing created', body: `"${title.trim()}" is now for sale.`, kind: 'success' })
  }

  const messageSeller = (sellerId: string) => {
    if (!me) return
    const convId = createDm(sellerId)
    pushToast({ title: 'Chat opened', body: 'Say hello to the seller.', kind: 'success' })
    navigate(`/messages/${convId}`)
  }

  const fmtPrice = (l: Listing) => `${l.currency} ${l.price.toLocaleString()}`

  return (
    <div>
      <PageHeader
        title="Marketplace"
        subtitle="Buy and sell with people on MUSK — no fees, just a direct message."
        action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Plus size={16} /> Sell an item</Btn>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Search marketplace" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search items…" className="pl-9" />
        </div>
        <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        {filtered.length === 0 ? (
          <Card>
            <EmptyState
              icon={<ShoppingBag size={28} />}
              title="No listings found"
              body={query ? `Nothing matches "${query}".` : 'Nothing for sale in this category yet.'}
              action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Plus size={16} /> Sell an item</Btn>}
            />
          </Card>
        ) : (
          <div className="grid content-start gap-4 sm:grid-cols-2">
            {filtered.map((l) => {
              const seller = state.users.find((u) => u.id === l.sellerId)
              const mine = me?.id === l.sellerId
              return (
                <Card key={l.id} className={`flex flex-col p-4 ${selectedId === l.id ? 'ring-2 ring-royal' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-white"><ShoppingBag size={18} /></span>
                    {l.status === 'sold' ? <Badge tone="slate">Sold</Badge> : <Badge tone="green">Available</Badge>}
                  </div>
                  <button onClick={() => setSelectedId(l.id)} className="mt-3 text-left text-base font-bold hover:text-royal">{l.title}</button>
                  <p className="mt-1 line-clamp-2 flex-1 text-sm text-textgrey dark:text-slate-400">{l.description}</p>
                  <p className="mt-2 text-base font-bold">{fmtPrice(l)}</p>
                  <p className="mt-0.5 text-xs text-textgrey dark:text-slate-400">{l.condition} · {l.category} · {timeAgo(l.createdAt)}</p>
                  <div className="mt-3 flex items-center gap-2 border-t border-border pt-3 dark:border-navy-700">
                    <Avatar user={seller} size={28} />
                    <span className="min-w-0 flex-1 break-words text-sm font-semibold leading-snug" title={seller?.displayName}>{seller?.displayName} {seller?.verified && <VerifiedBadge />}</span>
                    {mine && <Badge tone="slate" className="shrink-0">Your listing</Badge>}
                  </div>
                </Card>
              )
            })}
          </div>
        )}

        <Card className="h-fit p-5">
          {!selected ? (
            <div>
              <h2 className="text-base font-bold">Listing details</h2>
              <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Select a listing to see the seller and message them.</p>
            </div>
          ) : (
            <div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-bold">{selected.title}</h2>
                {selected.status === 'sold' ? <Badge tone="slate">Sold</Badge> : <Badge tone="green">Available</Badge>}
              </div>
              <p className="mt-1 text-xl font-bold">{fmtPrice(selected)}</p>
              <p className="mt-2 text-sm">{selected.description}</p>
              <p className="mt-2 text-xs text-textgrey dark:text-slate-400">{selected.condition} · {selected.category} · listed {timeAgo(selected.createdAt)}</p>
              <div className="mt-4 flex items-center gap-3 border-t border-border pt-4 dark:border-navy-700">
                <Avatar user={state.users.find((u) => u.id === selected.sellerId)} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold leading-snug" title={state.users.find((u) => u.id === selected.sellerId)?.displayName}>{state.users.find((u) => u.id === selected.sellerId)?.displayName}</p>
                  <p className="text-xs text-textgrey dark:text-slate-400">Seller on MUSK</p>
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-2">
                {me?.id === selected.sellerId ? (
                  <>
                    {selected.status === 'available' && (
                      <Btn onClick={() => { markListingSold(selected.id); pushToast({ title: 'Marked as sold', body: `"${selected.title}" is no longer available.`, kind: 'success' }) }}>Mark as sold</Btn>
                    )}
                    <Btn variant="danger" onClick={() => { deleteListing(selected.id); setSelectedId(null); pushToast({ title: 'Listing deleted', kind: 'info' }) }}><Trash2 size={16} /> Delete listing</Btn>
                  </>
                ) : (
                  <Btn disabled={!me || selected.status === 'sold'} onClick={() => messageSeller(selected.sellerId)}>
                    <MessageSquare size={16} /> {selected.status === 'sold' ? 'Sold — no longer available' : 'Message seller'}
                  </Btn>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Sell an item">
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="listing-title">Title</Label>
            <Input id="listing-title" placeholder="e.g. Sony A7 III camera body" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="listing-price">Price</Label>
              <Input id="listing-price" type="number" min="1" placeholder="0" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="listing-currency">Currency</Label>
              <select id="listing-currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="listing-category">Category</Label>
              <select id="listing-category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="listing-condition">Condition</Label>
              <select id="listing-condition" value={condition} onChange={(e) => setCondition(e.target.value as Listing['condition'])} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <Label htmlFor="listing-desc">Description</Label>
            <Textarea id="listing-desc" placeholder="Condition, what is included, pickup or delivery…" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <Btn onClick={handleCreate} disabled={!title.trim() || !price || Number(price) <= 0}>Create listing</Btn>
        </div>
      </Modal>
    </div>
  )
}
