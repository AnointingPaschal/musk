import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, FileText, FolderPlus, Heart, Image as ImageIcon, Lock, Play, Search, Trash2, Video, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { cx, timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, VerifiedBadge } from '../components/ui'

type Tab = 'all' | 'posts' | 'articles' | 'videos' | 'resources'

const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: 'All saved' },
  { id: 'posts', label: 'Posts' },
  { id: 'articles', label: 'Articles' },
  { id: 'videos', label: 'Videos' },
  { id: 'resources', label: 'Resources' },
]

export default function BookmarksPage() {
  const { state, me, toggleSave, toggleLike, likeArticle, createCollection, savePostToCollection, saveArticleToCollection, deleteCollection, pushToast } = useStore()
  const [tab, setTab] = useState<Tab>('all')
  const [query, setQuery] = useState('')
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [nameError, setNameError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [saveTarget, setSaveTarget] = useState<{ kind: 'post' | 'article'; id: string } | null>(null)
  const [saveCollectionId, setSaveCollectionId] = useState('')

  if (!me) return null

  const myCollections = useMemo(() => state.collections.filter((c) => c.ownerId === me.id), [state.collections, me])
  const savedPosts = useMemo(() => state.posts.filter((p) => p.savedBy.includes(me.id)).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)), [state.posts, me])
  const collectionArticleIds = useMemo(() => new Set(myCollections.flatMap((c) => c.articleIds)), [myCollections])
  const savedArticles = useMemo(() => state.articles.filter((a) => collectionArticleIds.has(a.id)), [state.articles, collectionArticleIds])
  const myVideos = useMemo(() => state.media.filter((f) => f.ownerId === me.id && f.kind === 'video'), [state.media, me])
  const myResources = useMemo(() => state.media.filter((f) => f.ownerId === me.id && (f.kind === 'document' || f.kind === 'audio' || f.kind === 'voice')), [state.media, me])

  const needle = query.trim().toLowerCase()
  const matches = (s: string) => !needle || s.toLowerCase().includes(needle)
  const filteredPosts = savedPosts.filter((p) => {
    const a = state.users.find((u) => u.id === p.authorId)
    return matches(`${p.text} ${a?.displayName ?? ''} ${a?.username ?? ''}`)
  })
  const filteredArticles = savedArticles.filter((a) => matches(`${a.title} ${a.excerpt} ${a.tags.join(' ')}`))

  const activeCollection = selectedCollection ? myCollections.find((c) => c.id === selectedCollection) : undefined
  const collectionPosts = activeCollection ? state.posts.filter((p) => activeCollection.postIds.includes(p.id)) : []
  const collectionArticles = activeCollection ? state.articles.filter((a) => activeCollection.articleIds.includes(a.id)) : []

  const create = () => {
    const name = newName.trim()
    if (name.length < 2) { setNameError('Give the collection a name of at least 2 characters.'); return }
    if (myCollections.some((c) => c.name.toLowerCase() === name.toLowerCase())) { setNameError('You already have a collection with that name.'); return }
    createCollection(name)
    setNewName('')
    setNameError('')
  }

  const doSaveToCollection = () => {
    if (!saveTarget || !saveCollectionId) return
    if (saveTarget.kind === 'post') savePostToCollection(saveCollectionId, saveTarget.id)
    else saveArticleToCollection(saveCollectionId, saveTarget.id)
    setSaveTarget(null)
    setSaveCollectionId('')
  }

  const visibleCount = tab === 'posts' ? filteredPosts.length : tab === 'articles' ? filteredArticles.length : tab === 'videos' ? myVideos.length : tab === 'resources' ? myResources.length : filteredPosts.length + filteredArticles.length

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Bookmarks"
        subtitle="Everything you saved — posts, articles, videos and resources — kept in one private place."
        action={<Btn onClick={() => document.getElementById('new-collection-name')?.focus()}><FolderPlus size={16} /> New collection</Btn>}
      />

      <Card className="mb-5 flex items-center gap-2 p-3">
        <Lock size={16} className="ml-1 shrink-0 text-royal" />
        <p className="text-sm text-textgrey dark:text-slate-400">Collections are private — only you can see them. Saving a post also keeps it in your bookmarks.</p>
      </Card>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search saved posts and articles…" aria-label="Search saved items" className="!pl-10" />
        </div>
        <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Saved items">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors', tab === t.id ? 'bg-navy-900 text-white dark:bg-royal' : 'bg-white text-slate-600 border border-border dark:bg-navy-900 dark:border-navy-700 dark:text-slate-300')}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          {visibleCount === 0 ? (
            <Card>
              <EmptyState
                icon={<Bookmark size={26} />}
                title={needle ? `Nothing saved matches “${query}”` : tab === 'posts' ? 'No saved posts yet' : tab === 'articles' ? 'No saved articles yet' : tab === 'videos' ? 'No saved videos yet' : tab === 'resources' ? 'No saved resources yet' : 'Nothing saved yet'}
                body={needle ? 'Try a different search.' : 'Tap the bookmark on any post, or save an article to a collection, and it will appear here.'}
                action={needle ? <Btn variant="outline" onClick={() => setQuery('')}>Clear search</Btn> : <Btn onClick={() => window.location.assign('/')}>Browse the feed</Btn>}
              />
            </Card>
          ) : (
            <div className="space-y-4">
              {(tab === 'all' || tab === 'posts') && filteredPosts.map((p) => {
                const a = state.users.find((u) => u.id === p.authorId)
                if (!a) return null
                return (
                  <Card key={p.id} className="p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <Link to={`/profile/${a.username}`}><Avatar user={a} size={40} /></Link>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold">{a.displayName}{a.verified && <VerifiedBadge size={12} />} <span className="font-normal text-textgrey">@{a.username} · {timeAgo(p.createdAt)}</span></p>
                        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">{p.text}</p>
                        {p.imageUrl && <img src={p.imageUrl} alt="" className="mt-3 max-h-64 w-full rounded-xl object-cover" />}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button type="button" onClick={() => toggleLike(p.id)} className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold', p.likes.includes(me.id) ? 'bg-rose-500/10 text-rose-600' : 'text-slate-500 hover:bg-mist dark:hover:bg-navy-800')}><Heart size={14} fill={p.likes.includes(me.id) ? 'currentColor' : 'none'} /> {p.likes.length}</button>
                          <button type="button" onClick={() => { setSaveTarget({ kind: 'post', id: p.id }); setSaveCollectionId(myCollections[0]?.id ?? '') }} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-royal hover:bg-lightblue dark:hover:bg-navy-800"><FolderPlus size={14} /> Save to collection</button>
                          <button type="button" onClick={() => { toggleSave(p.id); pushToast({ title: 'Removed from saved', kind: 'info' }) }} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-mist dark:hover:bg-navy-800"><Bookmark size={14} fill="currentColor" /> Saved</button>
                        </div>
                      </div>
                    </div>
                  </Card>
                )
              })}
              {(tab === 'all' || tab === 'articles') && filteredArticles.map((a) => {
                const author = state.users.find((u) => u.id === a.authorId)
                return (
                  <Card key={a.id} className="p-4 sm:p-5">
                    <p className="flex items-center gap-2 text-xs font-semibold text-textgrey"><FileText size={14} className="text-royal" /> Article · {author?.displayName ?? 'Unknown'} · {timeAgo(a.createdAt)}</p>
                    <h3 className="mt-1.5 text-base font-bold">{a.title}</h3>
                    <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{a.excerpt}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button type="button" onClick={() => likeArticle(a.id)} className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold', a.likes.includes(me.id) ? 'bg-rose-500/10 text-rose-600' : 'text-slate-500 hover:bg-mist dark:hover:bg-navy-800')}><Heart size={14} fill={a.likes.includes(me.id) ? 'currentColor' : 'none'} /> {a.likes.length}</button>
                      <span className="text-xs text-textgrey">{a.views} views</span>
                      <button type="button" onClick={() => { setSaveTarget({ kind: 'article', id: a.id }); setSaveCollectionId(myCollections[0]?.id ?? '') }} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-royal hover:bg-lightblue dark:hover:bg-navy-800"><FolderPlus size={14} /> Save to collection</button>
                    </div>
                  </Card>
                )
              })}
              {tab === 'videos' && myVideos.map((f) => (
                <Card key={f.id} className="flex items-center gap-3 p-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lightblue text-royal dark:bg-navy-800"><Video size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{f.name}</span>
                    <span className="text-xs text-textgrey">Video · {(f.sizeBytes / (1024 * 1024)).toFixed(1)} MB · {timeAgo(f.createdAt)}</span>
                  </span>
                  <Link to="/media" className="text-xs font-semibold text-royal hover:underline">Open in Media</Link>
                </Card>
              ))}
              {tab === 'resources' && myResources.map((f) => (
                <Card key={f.id} className="flex items-center gap-3 p-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lightblue text-royal dark:bg-navy-800"><FileText size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{f.name}</span>
                    <span className="text-xs text-textgrey">{f.kind} · {(f.sizeBytes / 1024).toFixed(0)} KB · {timeAgo(f.createdAt)}</span>
                  </span>
                  <Link to="/media" className="text-xs font-semibold text-royal hover:underline">Open in Media</Link>
                </Card>
              ))}
            </div>
          )}

          {activeCollection && (
            <Card className="mt-6 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold">“{activeCollection.name}” <span className="text-sm font-normal text-textgrey">· {activeCollection.postIds.length + activeCollection.articleIds.length} item{activeCollection.postIds.length + activeCollection.articleIds.length === 1 ? '' : 's'}</span></h2>
                <button type="button" onClick={() => setSelectedCollection(null)} className="rounded-full p-1.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-800" aria-label="Close collection"><X size={16} /></button>
              </div>
              {collectionPosts.length === 0 && collectionArticles.length === 0 ? (
                <p className="mt-2 text-sm text-textgrey">This collection is empty. Use “Save to collection” on any saved post or article to add to it.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {collectionPosts.map((p) => <li key={p.id} className="rounded-xl bg-mist px-3 py-2 text-sm dark:bg-navy-800"><span className="font-semibold">Post:</span> {p.text.slice(0, 120)}</li>)}
                  {collectionArticles.map((a) => <li key={a.id} className="rounded-xl bg-mist px-3 py-2 text-sm dark:bg-navy-800"><span className="font-semibold">Article:</span> {a.title}</li>)}
                </ul>
              )}
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="p-4">
            <h2 className="text-base font-bold">New collection</h2>
            <div className="mt-3 space-y-2">
              <Label htmlFor="new-collection-name">Collection name</Label>
              <Input id="new-collection-name" value={newName} onChange={(e) => { setNewName(e.target.value); setNameError('') }} onKeyDown={(e) => { if (e.key === 'Enter') create() }} placeholder="e.g. Design inspiration" />
              {nameError && <p className="text-xs font-medium text-rose-600" role="alert">{nameError}</p>}
              <Btn onClick={create} disabled={newName.trim().length < 2} className="w-full"><FolderPlus size={16} /> Create collection</Btn>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Your collections ({myCollections.length})</h2>
            {myCollections.length === 0 ? (
              <p className="mt-2 text-sm text-textgrey">No collections yet. Create one to organise what you save.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {myCollections.map((c) => (
                  <li key={c.id} className={cx('rounded-xl border px-3 py-2.5', selectedCollection === c.id ? 'border-royal bg-lightblue dark:bg-navy-800' : 'border-border dark:border-navy-700')}>
                    <button type="button" onClick={() => setSelectedCollection(selectedCollection === c.id ? null : c.id)} className="flex w-full items-center gap-2 text-left">
                      <FolderPlus size={16} className="shrink-0 text-royal" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{c.name}</span>
                        <span className="block text-xs text-textgrey">{c.postIds.length} posts · {c.articleIds.length} articles · {timeAgo(c.createdAt)}</span>
                      </span>
                      <Badge tone="slate"><Lock size={10} /> Private</Badge>
                    </button>
                    <button type="button" onClick={() => setDeleteTarget(c.id)} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"><Trash2 size={12} /> Delete collection</button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-4">
            <h2 className="flex items-center gap-2 text-base font-bold"><Play size={16} className="text-royal" /> At a glance</h2>
            <p className="mt-2 text-sm text-textgrey">{savedPosts.length} saved post{savedPosts.length === 1 ? '' : 's'} · {savedArticles.length} saved article{savedArticles.length === 1 ? '' : 's'} · {myVideos.length} video{myVideos.length === 1 ? '' : 's'} · {myResources.length} resource{myResources.length === 1 ? '' : 's'}</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-textgrey"><ImageIcon size={13} /> Bookmarked posts stay here even if you remove them from a collection.</p>
          </Card>
        </aside>
      </div>

      <Modal open={saveTarget !== null} onClose={() => setSaveTarget(null)} title="Save to collection">
        {myCollections.length === 0 ? (
          <div>
            <p className="text-sm text-textgrey">You have no collections yet — create one first.</p>
            <div className="mt-4 flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => setSaveTarget(null)}>Cancel</Btn>
              <Btn onClick={() => { setSaveTarget(null); document.getElementById('new-collection-name')?.focus() }}>Create one</Btn>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <Label htmlFor="save-collection">Choose a collection</Label>
            <select id="save-collection" value={saveCollectionId} onChange={(e) => setSaveCollectionId(e.target.value)} className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
              {myCollections.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.postIds.length + c.articleIds.length} items)</option>)}
            </select>
            <div className="flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => setSaveTarget(null)}>Cancel</Btn>
              <Btn onClick={doSaveToCollection} disabled={!saveCollectionId}>Save</Btn>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Delete this collection?">
        <p className="text-sm text-slate-600 dark:text-slate-300">The collection will be removed. Posts and articles in it stay bookmarked — only the grouping is deleted.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { if (deleteTarget) deleteCollection(deleteTarget); if (selectedCollection === deleteTarget) setSelectedCollection(null); setDeleteTarget(null) }}><Trash2 size={15} /> Delete</Btn>
        </div>
      </Modal>
    </div>
  )
}
