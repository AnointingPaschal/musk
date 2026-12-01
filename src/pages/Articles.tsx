import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Bold, CalendarDays, Clock, Eye, FileText, Heart, Heading1, Italic,
  List, Pencil, Plus, Search, Trash2,
} from 'lucide-react'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea } from '../components/ui'
import { useStore } from '../lib/store'
import { useArticles } from '../lib/queries'
import { timeAgo } from '../lib/utils'
import type { Article } from '../lib/types'

/* Simple markdown rendering for article bodies (bold, italic, headings, lists). */
function renderBody(body: string) {
  const lines = body.split('\n')
  const out: React.ReactNode[] = []
  let listBuf: string[] = []
  const flushList = () => {
    if (listBuf.length > 0) {
      out.push(<ul key={`ul-${out.length}`} className="my-2 list-disc space-y-1 pl-5">{listBuf.map((li, i) => <li key={i}>{inline(li)}</li>)}</ul>)
      listBuf = []
    }
  }
  const inline = (text: string): React.ReactNode => {
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g)
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>
      if (part.startsWith('`') && part.endsWith('`')) return <code key={i} className="rounded bg-mist px-1 py-0.5 text-xs dark:bg-navy-800">{part.slice(1, -1)}</code>
      return part
    })
  }
  lines.forEach((line, idx) => {
    if (line.startsWith('## ')) { flushList(); out.push(<h2 key={idx} className="mb-1 mt-6 text-lg font-bold">{inline(line.slice(3))}</h2>) }
    else if (line.startsWith('# ')) { flushList(); out.push(<h1 key={idx} className="mb-1 mt-6 text-xl font-bold">{inline(line.slice(2))}</h1>) }
    else if (line.startsWith('- ') || line.startsWith('* ')) { listBuf.push(line.slice(2)) }
    else if (line.trim() === '') { flushList() }
    else { flushList(); out.push(<p key={idx} className="mb-3 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">{inline(line)}</p>) }
  })
  flushList()
  return <div>{out}</div>
}

function readingMinutes(body: string) {
  const words = body.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

function ArticleCard({ article }: { article: Article }) {
  const { state } = useStore()
  const author = state.users.find((u) => u.id === article.authorId)
  return (
    <Card className="overflow-hidden">
      {article.coverUrl && <img src={article.coverUrl} alt="" className="h-40 w-full object-cover" />}
      <div className="p-5">
        <div className="flex flex-wrap gap-1.5">
          {article.tags.map((t) => <Badge key={t} tone="royal">{t}</Badge>)}
          {article.status !== 'published' && <Badge tone="amber">{article.status}</Badge>}
        </div>
        <Link to={`/articles/${article.slug}`} className="mt-2 block text-base font-bold leading-snug hover:text-royal">{article.title}</Link>
        <p className="mt-1 line-clamp-2 text-sm text-textgrey dark:text-slate-400">{article.excerpt}</p>
        <div className="mt-3 flex items-center gap-2 text-xs text-textgrey">
          <Avatar user={author} size={24} />
          <span>{author?.displayName}</span>
          <span>· {timeAgo(article.createdAt)}</span>
          <span>· {readingMinutes(article.body)} min read</span>
          <span className="ml-auto flex items-center gap-3"><span className="flex items-center gap-1"><Eye size={13} /> {article.views}</span><span className="flex items-center gap-1"><Heart size={13} /> {article.likes.length}</span></span>
        </div>
      </div>
    </Card>
  )
}

/* ---------- Editor ---------- */

function ArticleEditor({ existing, onDone }: { existing?: Article; onDone: () => void }) {
  const { createArticle, updateArticle, publishArticle, pushToast } = useStore()
  const navigate = useNavigate()
  const [title, setTitle] = useState(existing?.title ?? '')
  const [excerpt, setExcerpt] = useState(existing?.excerpt ?? '')
  const [body, setBody] = useState(existing?.body ?? '')
  const [coverUrl, setCoverUrl] = useState(existing?.coverUrl ?? '')
  const [tagInput, setTagInput] = useState((existing?.tags ?? []).join(', '))
  const [scheduledAt, setScheduledAt] = useState(existing?.scheduledAt ? existing.scheduledAt.slice(0, 16) : '')
  const [preview, setPreview] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const bodyRef = useRef<HTMLTextAreaElement>(null)

  const tags = tagInput.split(',').map((t) => t.trim()).filter(Boolean)
  const validate = () => {
    const errs: Record<string, string> = {}
    if (title.trim().length < 4) errs.title = 'Give your article a title (at least 4 characters).'
    if (body.trim().length < 50) errs.body = 'Write at least 50 characters of body text.'
    if (coverUrl.trim() && !/^https?:\/\/.+\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(coverUrl.trim())) errs.coverUrl = 'Enter a valid image URL (jpg, png, webp or gif).'
    if (scheduledAt && new Date(scheduledAt).getTime() <= Date.now()) errs.scheduledAt = 'Schedule a future date and time.'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const insertAround = (before: string, after: string, placeholder = 'text') => {
    const ta = bodyRef.current
    if (!ta) return
    const start = ta.selectionStart
    const end = ta.selectionEnd
    const selected = body.slice(start, end) || placeholder
    const next = body.slice(0, start) + before + selected + after + body.slice(end)
    setBody(next)
    requestAnimationFrame(() => {
      ta.focus()
      ta.setSelectionRange(start + before.length, start + before.length + selected.length)
    })
  }
  const insertLine = (prefix: string) => {
    const ta = bodyRef.current
    if (!ta) return
    const start = ta.selectionStart
    const next = body.slice(0, start) + prefix + body.slice(start)
    setBody(next)
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(start + prefix.length, start + prefix.length) })
  }

  const save = (publish: boolean) => {
    if (!validate()) return
    const opts = { excerpt: excerpt.trim() || undefined, tags, coverUrl: coverUrl.trim() || undefined, scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined }
    if (existing) {
      updateArticle(existing.id, { title: title.trim(), excerpt: opts.excerpt ?? body.slice(0, 140), body, coverUrl: opts.coverUrl, tags, scheduledAt: opts.scheduledAt, status: scheduledAt ? 'scheduled' : publish ? 'published' : existing.status })
      if (publish) publishArticle(existing.id)
      pushToast({ title: publish ? 'Article published' : 'Draft saved', kind: 'success' })
      onDone()
    } else {
      const id = createArticle(title.trim(), body, { ...opts, status: scheduledAt ? 'scheduled' : publish ? 'published' : 'draft' })
      pushToast({ title: publish ? 'Article published' : 'Draft saved', kind: 'success' })
      onDone()
      navigate('/articles')
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <Btn variant="ghost" onClick={onDone} className="mb-4 px-2"><ArrowLeft size={16} /> Back to articles</Btn>
      <PageHeader title={existing ? 'Edit article' : 'Write an article'} subtitle="Long-form writing with markdown formatting, a cover and tags." />
      <Card className="p-5 sm:p-6">
        <div className="space-y-4">
          <div>
            <Label htmlFor="a-title">Title</Label>
            <Input id="a-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="A title people will want to read" />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title}</p>}
          </div>
          <div>
            <Label htmlFor="a-excerpt">Excerpt</Label>
            <Input id="a-excerpt" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} placeholder="One or two sentences that summarise the article" />
          </div>
          <div>
            <Label htmlFor="a-cover">Cover image URL</Label>
            <Input id="a-cover" value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} placeholder="https://example.com/cover.jpg" />
            {errors.coverUrl && <p className="mt-1 text-xs text-rose-600">{errors.coverUrl}</p>}
          </div>
          <div>
            <Label htmlFor="a-tags">Tags (comma separated)</Label>
            <Input id="a-tags" value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder="design, process, tokens" />
          </div>
          <div>
            <Label htmlFor="a-schedule">Schedule (optional)</Label>
            <Input id="a-schedule" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            {errors.scheduledAt && <p className="mt-1 text-xs text-rose-600">{errors.scheduledAt}</p>}
            <p className="mt-1 text-xs text-textgrey">Leave empty to publish immediately, or pick a future time to schedule it.</p>
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <Label htmlFor="a-body">Body</Label>
              <Btn variant="secondary" className="px-3 py-1 text-xs" onClick={() => setPreview((v) => !v)}>{preview ? 'Edit' : 'Preview'}</Btn>
            </div>
            {!preview && (
              <>
                <div className="mb-2 flex flex-wrap gap-1">
                  <Btn variant="secondary" className="px-2.5 py-1.5 text-xs" onClick={() => insertAround('**', '**', 'bold text')} aria-label="Bold"><Bold size={14} /> Bold</Btn>
                  <Btn variant="secondary" className="px-2.5 py-1.5 text-xs" onClick={() => insertAround('*', '*', 'italic text')} aria-label="Italic"><Italic size={14} /> Italic</Btn>
                  <Btn variant="secondary" className="px-2.5 py-1.5 text-xs" onClick={() => insertLine('\n# Heading\n')} aria-label="Heading"><Heading1 size={14} /> Heading</Btn>
                  <Btn variant="secondary" className="px-2.5 py-1.5 text-xs" onClick={() => insertLine('\n- List item\n')} aria-label="List"><List size={14} /> List</Btn>
                </div>
                <textarea id="a-body" ref={bodyRef} rows={14} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your article here. Use **bold**, *italic*, # headings and - lists." className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100 resize-y" />
                {errors.body && <p className="mt-1 text-xs text-rose-600">{errors.body}</p>}
                <p className="mt-1 text-xs text-textgrey">{body.trim().split(/\s+/).filter(Boolean).length} words · ~{readingMinutes(body)} min read</p>
              </>
            )}
            {preview && (
              <div className="rounded-[10px] border border-border p-4 dark:border-navy-700">
                <h2 className="text-xl font-bold">{title || 'Untitled'}</h2>
                {renderBody(body || 'Nothing to preview yet.')}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-border pt-4 dark:border-navy-700">
            <Btn onClick={() => save(true)}>{scheduledAt ? 'Schedule article' : 'Publish'}</Btn>
            <Btn variant="secondary" onClick={() => save(false)}>Save draft</Btn>
            <Btn variant="ghost" onClick={onDone}>Cancel</Btn>
          </div>
        </div>
      </Card>
    </div>
  )
}

/* ---------- Detail ---------- */

function ArticleDetail({ slug }: { slug: string }) {
  const { state, me, likeArticle, deleteArticle, updateArticle, publishArticle } = useStore()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const articlesQuery = useArticles()
  const articles = articlesQuery.data ?? state.articles
  const article = articles.find((a) => a.slug === slug)
  const counted = useRef<string | null>(null)

  useEffect(() => {
    if (article && counted.current !== article.id) {
      counted.current = article.id
      updateArticle(article.id, { views: article.views + 1 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article?.id])

  if (!article) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <EmptyState icon={<FileText size={24} />} title="Article not found" body="This article may have been deleted or the link is wrong." action={<Link to="/articles"><Btn>Browse articles</Btn></Link>} />
      </div>
    )
  }
  if (editing) return <ArticleEditor existing={article} onDone={() => setEditing(false)} />

  const author = state.users.find((u) => u.id === article.authorId)
  const isAuthor = me?.id === article.authorId
  const liked = me ? article.likes.includes(me.id) : false
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <Btn variant="ghost" onClick={() => navigate('/articles')} className="mb-4 px-2"><ArrowLeft size={16} /> All articles</Btn>
      {article.coverUrl && <img src={article.coverUrl} alt="" className="mb-6 h-64 w-full rounded-xl object-cover" />}
      <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl dark:text-white">{article.title}</h1>
      <p className="mt-2 text-base text-textgrey dark:text-slate-400">{article.excerpt}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3 border-b border-border pb-4 dark:border-navy-700">
        <Avatar user={author} size={40} />
        <div>
          <p className="text-sm font-semibold">{author?.displayName}</p>
          <p className="flex items-center gap-2 text-xs text-textgrey"><CalendarDays size={12} /> {timeAgo(article.createdAt)} · <Clock size={12} /> {readingMinutes(article.body)} min read</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Btn variant={liked ? 'primary' : 'secondary'} className="px-3 py-1.5 text-xs" disabled={!me} onClick={() => likeArticle(article.id)}>
            <Heart size={14} fill={liked ? 'currentColor' : 'none'} /> {article.likes.length} {liked ? 'Liked' : 'Like'}
          </Btn>
          {isAuthor && (
            <>
              {article.status !== 'published' && <Btn variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => publishArticle(article.id)}>Publish now</Btn>}
              <Btn variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => setEditing(true)}><Pencil size={13} /> Edit</Btn>
              <Btn variant="danger" className="px-3 py-1.5 text-xs" onClick={() => setConfirmDelete(true)}><Trash2 size={13} /> Delete</Btn>
            </>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 py-4">
        {article.tags.map((t) => <Badge key={t} tone="royal">{t}</Badge>)}
        <Badge tone="slate">{article.status}</Badge>
      </div>
      <article>{renderBody(article.body)}</article>
      <div className="mt-8 flex flex-wrap items-center gap-4 rounded-xl border border-border p-4 text-sm text-textgrey dark:border-navy-700">
        <span className="flex items-center gap-1.5"><Eye size={15} /> {article.views} views</span>
        <span className="flex items-center gap-1.5"><Heart size={15} /> {article.likes.length} likes</span>
        {isAuthor && <span className="ml-auto rounded-[10px] bg-lightblue px-3 py-1.5 text-xs font-semibold text-navy-900 dark:bg-navy-800 dark:text-slate-200">Author analytics: {article.views} views · {article.likes.length} likes · status: {article.status}</span>}
      </div>
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this article?">
        <p className="text-sm text-textgrey">“{article.title}” will be permanently deleted. This cannot be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { deleteArticle(article.id); navigate('/articles') }}>Delete article</Btn>
        </div>
      </Modal>
    </div>
  )
}

/* ---------- List ---------- */

export default function ArticlesPage() {
  const { state, me } = useStore()
  const { slug } = useParams()
  const [search, setSearch] = useState('')
  const [tag, setTag] = useState('all')
  const [writing, setWriting] = useState(false)

  // Articles come through TanStack Query (src/lib/queries.ts): live API
  // when it is reachable, demo data from the store when it is not. The
  // hook runs before the early returns below so hook order never changes.
  const articlesQuery = useArticles()
  const articles = articlesQuery.data ?? state.articles

  if (slug) return <ArticleDetail slug={slug} />
  if (writing) return <ArticleEditor onDone={() => setWriting(false)} />

  const allTags = useMemo(() => [...new Set(articles.flatMap((a) => a.tags))].sort(), [articles])
  const myArticles = me ? articles.filter((a) => a.authorId === me.id) : []
  const published = articles.filter((a) => a.status === 'published')
  const q = search.trim().toLowerCase()
  const visible = published.filter((a) =>
    (tag === 'all' || a.tags.includes(tag)) &&
    (!q || a.title.toLowerCase().includes(q) || a.excerpt.toLowerCase().includes(q) || a.body.toLowerCase().includes(q) || a.tags.some((t) => t.toLowerCase().includes(q))),
  )
  const myDrafts = myArticles.filter((a) => a.status !== 'published')

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <PageHeader
        title="Articles"
        subtitle="Long-form writing from the MUSK community."
        action={me ? <Btn onClick={() => setWriting(true)}><Plus size={16} /> Write an article</Btn> : <Link to="/login"><Btn>Sign in to write</Btn></Link>}
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-textgrey" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search articles…" className="pl-9" aria-label="Search articles" />
        </div>
        <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Filter by tag" className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
          <option value="all">All tags</option>
          {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {myDrafts.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-bold">Your drafts & scheduled</h2>
          <div className="space-y-3">
            {myDrafts.map((a) => (
              <Card key={a.id} className="flex flex-wrap items-center gap-3 p-4">
                <FileText size={18} className="text-royal" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{a.title}</p>
                  <p className="text-xs text-textgrey">{a.status}{a.scheduledAt ? ` · scheduled for ${new Date(a.scheduledAt).toLocaleString()}` : ''} · {timeAgo(a.createdAt)}</p>
                </div>
                <Link to={`/articles/${a.slug}`}><Btn variant="secondary" className="px-3 py-1.5 text-xs">Open</Btn></Link>
              </Card>
            ))}
          </div>
        </section>
      )}

      {visible.length === 0 ? (
        <EmptyState
          icon={<FileText size={24} />}
          title="No articles found"
          body={q || tag !== 'all' ? 'Try a different search or tag.' : 'No articles have been published yet.'}
          action={me ? <Btn onClick={() => setWriting(true)}>Write the first article</Btn> : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">{visible.map((a) => <ArticleCard key={a.id} article={a} />)}</div>
      )}
    </div>
  )
}
