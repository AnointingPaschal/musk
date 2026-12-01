import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bot, CheckCircle2, ClipboardList, Copy, FileText, Languages, ListChecks, PenLine, Search, Send, ShieldAlert, Sparkles, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { callOpenRouter, localAssistantReply, localRewrite, localSummary, localTranslate } from '../lib/ai'
import type { AiChatMessage } from '../lib/ai'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, PageHeader, Stat, Textarea } from '../components/ui'

type ChatMsg = { role: 'user' | 'assistant'; text: string; source?: 'local' | 'model' }

function copyText(text: string, pushToast: (t: { title: string; body?: string; kind: 'success' | 'error' | 'info' }) => void, label = 'Copied to clipboard') {
  navigator.clipboard?.writeText(text).then(
    () => pushToast({ title: label, kind: 'success' }),
    () => pushToast({ title: 'Copy failed', body: 'Select the text and copy it manually.', kind: 'error' }),
  )
}

export default function AIPage() {
  const { state, me, aiKey, setAiKey, pushToast, addTask, createArticle, resolveReport, removePost, setAiSettings, markAllNotificationsRead } = useStore()
  const navigate = useNavigate()
  const [chat, setChat] = useState<ChatMsg[]>([
    { role: 'assistant', text: 'Hello! I can summarise conversations, translate messages, and help you draft posts. Ask me anything, or try one of the tools on the left.', source: 'local' },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [model, setModel] = useState(state.ai.defaultModel)
  const [keyInput, setKeyInput] = useState('')
  const [showKey, setShowKey] = useState(false)

  // Summarise tool
  const [sumConvId, setSumConvId] = useState(state.conversations[0]?.id ?? '')
  const [summary, setSummary] = useState('')
  // Meeting summary
  const [meetingText, setMeetingText] = useState('')
  const [meetingSummary, setMeetingSummary] = useState('')
  // Translate tool
  const [trText, setTrText] = useState('')
  const [trLang, setTrLang] = useState<'es' | 'fr' | 'de'>('es')
  const [trResult, setTrResult] = useState<{ text: string; coverage: number } | null>(null)
  // Writing tool
  const [draft, setDraft] = useState('')
  const [rewrite, setRewrite] = useState('')
  // Article assistance
  const [articleTopic, setArticleTopic] = useState('')
  const [articleOutline, setArticleOutline] = useState('')
  // Task extraction
  const [extractText, setExtractText] = useState('')
  const [extractProjectId, setExtractProjectId] = useState(state.projects[0]?.id ?? '')
  const [extracted, setExtracted] = useState<string[]>([])
  // Notification summary
  const [notifSummary, setNotifSummary] = useState('')
  // Community discovery
  const [discoverQuery, setDiscoverQuery] = useState('')
  // Smart search
  const [query, setQuery] = useState('')

  const endRef = useRef<HTMLDivElement>(null)

  if (!state.featureFlags.aiAssistant || !state.ai.enabled) {
    return (
      <div>
        <PageHeader title="AI Assistant" subtitle="Summaries, translations and writing help." />
        <EmptyState icon={<Bot size={26} />} title="AI assistant is currently unavailable" body="The AI assistant has been turned off. Check back later." />
      </div>
    )
  }

  const convName = (id: string) => {
    const c = state.conversations.find((x) => x.id === id)
    if (!c) return 'Conversation'
    if (c.name) return c.name
    const others = c.memberIds.map((m) => state.users.find((u) => u.id === m)?.displayName).filter(Boolean)
    return others.join(', ') || 'Direct message'
  }

  const sendChat = async () => {
    const text = input.trim()
    if (!text || sending) return
    setInput('')
    const next: ChatMsg[] = [...chat, { role: 'user', text }]
    setChat(next)
    setSending(true)
    const context = state.messages.slice(-20).map((m) => m.text)
    if (aiKey && model) {
      try {
        const history: AiChatMessage[] = next.map((m) => ({ role: m.role, text: m.text }))
        const reply = await callOpenRouter(aiKey, model, history)
        setChat([...next, { role: 'assistant', text: reply, source: 'model' }])
      } catch {
        pushToast({ title: 'Model request failed', body: 'Falling back to the local assistant.', kind: 'error' })
        setChat([...next, { role: 'assistant', text: localAssistantReply(text, context), source: 'local' }])
      }
    } else {
      setChat([...next, { role: 'assistant', text: localAssistantReply(text, context), source: 'local' }])
    }
    setSending(false)
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50)
  }

  const doSummarise = () => {
    const msgs = state.messages.filter((m) => m.conversationId === sumConvId && !m.deleted)
    if (!msgs.length) { pushToast({ title: 'Nothing to summarise', body: 'That conversation has no messages yet.', kind: 'info' }); return }
    setSummary(localSummary(msgs.map((m) => m.text).join(' '), 3))
    pushToast({ title: 'Summary ready', kind: 'success' })
  }

  const doMeetingSummary = () => {
    if (!meetingText.trim()) { pushToast({ title: 'Paste meeting notes first', kind: 'info' }); return }
    setMeetingSummary(localSummary(meetingText, 3))
    pushToast({ title: 'Meeting summary ready', kind: 'success' })
  }

  const doTranslate = () => {
    if (!trText.trim()) { pushToast({ title: 'Enter text to translate', kind: 'info' }); return }
    setTrResult(localTranslate(trText, trLang))
  }

  const doRewrite = (mode: 'improve' | 'shorten' | 'expand') => {
    if (!draft.trim()) { pushToast({ title: 'Enter a draft first', kind: 'info' }); return }
    setRewrite(localRewrite(draft, mode))
  }

  const doArticleOutline = () => {
    const topic = articleTopic.trim()
    if (!topic) { pushToast({ title: 'Enter an article topic first', kind: 'info' }); return }
    setArticleOutline(
      `Working title: ${topic}\n\n1. Why ${topic} matters now\n2. The key ideas, in plain language\n3. What to do next — practical steps\n4. Common mistakes to avoid\n5. A short conclusion and a question for readers`,
    )
  }

  const saveArticleDraft = () => {
    if (!articleOutline) return
    const title = articleTopic.trim() || 'Untitled article'
    createArticle(title, articleOutline, { status: 'draft', tags: ['ai-assisted'] })
    pushToast({ title: 'Article draft saved', body: 'Find it in Articles as a draft.', kind: 'success' })
  }

  const doExtractTasks = () => {
    const lines = extractText.split('\n').map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim()).filter((l) => l.length > 2)
    if (!lines.length) { pushToast({ title: 'Nothing to extract', body: 'Paste action items, one per line.', kind: 'info' }); return }
    setExtracted(lines)
  }

  const addExtractedTasks = () => {
    if (!extractProjectId) { pushToast({ title: 'Pick a project first', body: 'Create a project in Workspace if you have none yet.', kind: 'info' }); return }
    extracted.forEach((title) => addTask(extractProjectId, title, me?.id))
    pushToast({ title: `${extracted.length} task${extracted.length === 1 ? '' : 's'} added`, body: 'They are on your Workspace board as To do.', kind: 'success' })
    setExtracted([])
    setExtractText('')
  }

  const doNotifSummary = () => {
    const mine = state.notifications.filter((n) => n.userId === me?.id)
    if (!mine.length) { pushToast({ title: 'No notifications to summarise', kind: 'info' }); return }
    const unread = mine.filter((n) => !n.read).length
    const byKind = new Map<string, number>()
    mine.forEach((n) => byKind.set(n.kind, (byKind.get(n.kind) ?? 0) + 1))
    const breakdown = Array.from(byKind.entries()).map(([k, v]) => `${v} ${k}`).join(', ')
    setNotifSummary(`You have ${mine.length} notifications (${unread} unread): ${breakdown}. Latest: ${mine[0].title} — ${mine[0].body.slice(0, 120)}`)
    pushToast({ title: 'Notification summary ready', kind: 'success' })
  }

  const langName = trLang === 'es' ? 'Spanish' : trLang === 'fr' ? 'French' : 'German'
  const reportedPosts = state.posts.filter((p) => p.reported)
  const openReports = state.reports.filter((r) => r.status === 'open' && r.targetType === 'post')

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q.length < 2) return null
    const posts = state.posts.filter((p) => p.text.toLowerCase().includes(q)).slice(0, 5)
    const messages = state.messages.filter((m) => !m.deleted && m.text.toLowerCase().includes(q)).slice(0, 5)
    const users = state.users.filter((u) => u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)).slice(0, 5)
    const communities = state.communities.filter((c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)).slice(0, 5)
    return { posts, messages, users, communities, total: posts.length + messages.length + users.length + communities.length }
  }, [query, state])

  const discoverResults = useMemo(() => {
    const q = discoverQuery.trim().toLowerCase()
    if (q.length < 2) return null
    return state.communities.filter((c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) || c.category.toLowerCase().includes(q))
  }, [discoverQuery, state.communities])

  const selectCls = 'w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100'
  const resultBox = 'mt-3 rounded-xl bg-mist p-3 text-sm dark:bg-navy-800'

  return (
    <div>
      <PageHeader title="AI Assistant" subtitle="Summaries, translations, writing help and smart search — powered locally, or by a model when you connect a key." />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Stat label="Models available" value={state.ai.models.length} sub={`Default: ${state.ai.defaultModel}`} />
        <Stat label="Reported posts" value={reportedPosts.length} sub={`${openReports.length} open reports`} />
        <Stat label="Your notifications" value={state.notifications.filter((n) => n.userId === me?.id).length} sub={`${state.notifications.filter((n) => n.userId === me?.id && !n.read).length} unread`} />
      </div>

      {/* Smart search */}
      <Card className="mb-5 p-4">
        <Label htmlFor="ai-search">Smart search</Label>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input id="ai-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search posts, messages, people and communities…" className="pl-9" />
        </div>
        {searchResults && (
          <div className="mt-4 space-y-4">
            {searchResults.total === 0 && <p className="text-sm text-textgrey dark:text-slate-400">No results for “{query}”.</p>}
            {searchResults.posts.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-textgrey">Posts</p>
                {searchResults.posts.map((p) => (
                  <Link key={p.id} to="/" className="block rounded-lg px-2 py-1.5 text-sm hover:bg-mist dark:hover:bg-navy-800">
                    {p.text.slice(0, 120)}{p.text.length > 120 ? '…' : ''} <span className="text-xs text-slate-400">· {timeAgo(p.createdAt)}</span>
                  </Link>
                ))}
              </div>
            )}
            {searchResults.messages.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-textgrey">Messages</p>
                {searchResults.messages.map((m) => (
                  <button key={m.id} type="button" onClick={() => navigate('/chat')} className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-mist dark:hover:bg-navy-800">
                    {m.text.slice(0, 120)}{m.text.length > 120 ? '…' : ''} <span className="text-xs text-slate-400">· {timeAgo(m.createdAt)}</span>
                  </button>
                ))}
              </div>
            )}
            {searchResults.users.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-textgrey">People</p>
                {searchResults.users.map((u) => (
                  <Link key={u.id} to={`/profile/${u.username}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-mist dark:hover:bg-navy-800">
                    <Avatar user={u} size={24} /> {u.displayName} <span className="text-xs text-slate-400">@{u.username}</span>
                  </Link>
                ))}
              </div>
            )}
            {searchResults.communities.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-textgrey">Communities</p>
                {searchResults.communities.map((c) => (
                  <Link key={c.id} to={`/communities/${c.id}`} className="block rounded-lg px-2 py-1.5 text-sm hover:bg-mist dark:hover:bg-navy-800">
                    {c.name} <span className="text-xs text-slate-400">· {c.description.slice(0, 80)}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        {/* Left tool panel */}
        <div className="space-y-5">
          {/* Model + key */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Sparkles size={18} className="text-royal" /> Model &amp; key</h2>
            <Label htmlFor="ai-model">Model</Label>
            <select id="ai-model" value={model} onChange={(e) => setModel(e.target.value)} className={`${selectCls} mb-3`}>
              {state.ai.models.map((m) => <option key={m} value={m}>{m}{m === state.ai.defaultModel ? ' (default)' : ''}</option>)}
            </select>
            <p className="mb-3 text-xs text-textgrey dark:text-slate-400">Models are set by the admin ({state.ai.models.length} available). Your key stays in this session only.</p>
            {me?.role === 'admin' && model !== state.ai.defaultModel && (
              <Btn variant="outline" className="mb-3" onClick={() => { setAiSettings({ defaultModel: model }); pushToast({ title: 'Default model updated', body: model, kind: 'success' }) }}>Set {model} as default</Btn>
            )}
            <Label htmlFor="ai-key">OpenRouter API key</Label>
            <Input id="ai-key" type={showKey ? 'text' : 'password'} value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder={aiKey ? 'Key saved for this session' : 'sk-or-…'} autoComplete="off" />
            <p className="mt-1.5 text-xs text-textgrey dark:text-slate-400">Your key is kept only in this browser session and never saved.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Btn onClick={() => { if (!keyInput.trim()) { pushToast({ title: 'Enter a key first', kind: 'info' }); return } setAiKey(keyInput.trim()); setKeyInput(''); pushToast({ title: 'Key saved for this session', kind: 'success' }) }}>Save key</Btn>
              <Btn variant="outline" onClick={() => { setAiKey(''); setKeyInput(''); pushToast({ title: 'Key cleared', kind: 'success' }) }} disabled={!aiKey}>Clear</Btn>
              <Btn variant="ghost" onClick={() => setShowKey((v) => !v)}>{showKey ? 'Hide' : 'Show'}</Btn>
              {aiKey && <Badge tone="green">Key set</Badge>}
            </div>
          </Card>

          {/* Summarise */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><FileText size={18} className="text-royal" /> Summarise conversation</h2>
            <Label htmlFor="ai-sum-conv">Conversation</Label>
            <select id="ai-sum-conv" value={sumConvId} onChange={(e) => setSumConvId(e.target.value)} className={`${selectCls} mb-3`}>
              {state.conversations.map((c) => <option key={c.id} value={c.id}>{convName(c.id)}</option>)}
            </select>
            <Btn onClick={doSummarise}>Summarise</Btn>
            {summary && (
              <div className={resultBox}>
                <p>{summary}</p>
                <Btn variant="ghost" className="mt-2 px-2 py-1 text-xs" onClick={() => copyText(summary, pushToast, 'Summary copied')}><Copy size={14} /> Copy</Btn>
              </div>
            )}
          </Card>

          {/* Meeting summary */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><ClipboardList size={18} className="text-royal" /> Meeting summary</h2>
            <Label htmlFor="ai-meeting">Meeting notes or transcript</Label>
            <Textarea id="ai-meeting" rows={4} value={meetingText} onChange={(e) => setMeetingText(e.target.value)} placeholder="Paste the notes from your meeting…" />
            <Btn className="mt-3" onClick={doMeetingSummary}>Summarise meeting</Btn>
            {meetingSummary && (
              <div className={resultBox}>
                <p>{meetingSummary}</p>
                <Btn variant="ghost" className="mt-2 px-2 py-1 text-xs" onClick={() => copyText(meetingSummary, pushToast, 'Meeting summary copied')}><Copy size={14} /> Copy</Btn>
              </div>
            )}
          </Card>

          {/* Translate */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Languages size={18} className="text-royal" /> Translate</h2>
            <Label htmlFor="ai-tr-text">Text (English)</Label>
            <Textarea id="ai-tr-text" rows={3} value={trText} onChange={(e) => setTrText(e.target.value)} placeholder="Hello, thank you for the meeting…" />
            <div className="mt-3 flex gap-2">
              <select value={trLang} onChange={(e) => setTrLang(e.target.value as 'es' | 'fr' | 'de')} aria-label="Target language" className="flex-1 rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
              </select>
              <Btn onClick={doTranslate}>Translate</Btn>
            </div>
            {trResult && (
              <div className={resultBox}>
                <p>{trResult.text}</p>
                <p className="mt-2 text-xs text-textgrey dark:text-slate-400">Translated with the built-in dictionary — connect a model for full translation. Dictionary coverage: {Math.round(trResult.coverage * 100)}%.</p>
                <Btn variant="ghost" className="mt-2 px-2 py-1 text-xs" onClick={() => copyText(trResult.text, pushToast, 'Translation copied')}><Copy size={14} /> Copy</Btn>
              </div>
            )}
          </Card>

          {/* Writing assistant */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><PenLine size={18} className="text-royal" /> Writing assistant</h2>
            <Label htmlFor="ai-draft">Your draft</Label>
            <Textarea id="ai-draft" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a rough draft…" />
            <div className="mt-3 flex flex-wrap gap-2">
              <Btn variant="secondary" onClick={() => doRewrite('improve')}>Improve</Btn>
              <Btn variant="outline" onClick={() => doRewrite('shorten')}>Shorten</Btn>
              <Btn variant="outline" onClick={() => doRewrite('expand')}>Expand</Btn>
            </div>
            {rewrite && (
              <div className={resultBox}>
                <p>{rewrite}</p>
                <Btn variant="ghost" className="mt-2 px-2 py-1 text-xs" onClick={() => copyText(rewrite, pushToast, 'Text copied — paste it into your post')}><Copy size={14} /> Copy</Btn>
              </div>
            )}
          </Card>

          {/* Article assistance */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><FileText size={18} className="text-royal" /> Article assistance</h2>
            <Label htmlFor="ai-article-topic">Article topic</Label>
            <Input id="ai-article-topic" value={articleTopic} onChange={(e) => setArticleTopic(e.target.value)} placeholder="e.g. How small teams ship faster" />
            <Btn className="mt-3" onClick={doArticleOutline}>Draft an outline</Btn>
            {articleOutline && (
              <div className={resultBox}>
                <p className="whitespace-pre-wrap">{articleOutline}</p>
                <div className="mt-2 flex gap-2">
                  <Btn variant="ghost" className="px-2 py-1 text-xs" onClick={() => copyText(articleOutline, pushToast, 'Outline copied')}><Copy size={14} /> Copy</Btn>
                  <Btn variant="outline" className="px-2 py-1 text-xs" onClick={saveArticleDraft}>Save as article draft</Btn>
                </div>
              </div>
            )}
          </Card>

          {/* Task extraction */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><ListChecks size={18} className="text-royal" /> Extract tasks</h2>
            <Label htmlFor="ai-extract">Paste action items, one per line</Label>
            <Textarea id="ai-extract" rows={4} value={extractText} onChange={(e) => setExtractText(e.target.value)} placeholder={'Email Ada the proposal\nBook the studio for Friday\nReview the launch checklist'} />
            <Label htmlFor="ai-extract-project">Add tasks to project</Label>
            <select id="ai-extract-project" value={extractProjectId} onChange={(e) => setExtractProjectId(e.target.value)} className={selectCls}>
              {state.projects.length === 0 && <option value="">No projects yet — create one in Workspace</option>}
              {state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <Btn className="mt-3" onClick={doExtractTasks}>Extract tasks</Btn>
            {extracted.length > 0 && (
              <div className={resultBox}>
                <ul className="list-disc space-y-1 pl-5">
                  {extracted.map((t, i) => <li key={i}>{t}</li>)}
                </ul>
                <Btn className="mt-3" onClick={addExtractedTasks}><CheckCircle2 size={15} /> Add {extracted.length} task{extracted.length === 1 ? '' : 's'} to Workspace</Btn>
              </div>
            )}
          </Card>

          {/* Notification summary */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Bot size={18} className="text-royal" /> Smart notification summary</h2>
            <p className="text-sm text-textgrey dark:text-slate-400">Get a one-paragraph catch-up on your notifications instead of scrolling through them.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Btn onClick={doNotifSummary}>Summarise my notifications</Btn>
              <Btn variant="outline" onClick={() => { markAllNotificationsRead(); pushToast({ title: 'All notifications marked as read', kind: 'success' }) }}>Mark all read</Btn>
            </div>
            {notifSummary && (
              <div className={resultBox}>
                <p>{notifSummary}</p>
                <Btn variant="ghost" className="mt-2 px-2 py-1 text-xs" onClick={() => copyText(notifSummary, pushToast, 'Summary copied')}><Copy size={14} /> Copy</Btn>
              </div>
            )}
          </Card>

          {/* Community discovery */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Users size={18} className="text-royal" /> Discover communities</h2>
            <Label htmlFor="ai-discover">What are you interested in?</Label>
            <Input id="ai-discover" value={discoverQuery} onChange={(e) => setDiscoverQuery(e.target.value)} placeholder="e.g. design, music, photography" />
            {discoverResults && (
              <div className="mt-3 space-y-2">
                {discoverResults.length === 0 && <p className="text-sm text-textgrey dark:text-slate-400">No communities match “{discoverQuery}” yet.</p>}
                {discoverResults.map((c) => (
                  <Link key={c.id} to={`/communities/${c.id}`} className="block rounded-xl border border-border p-3 hover:bg-mist dark:border-navy-700 dark:hover:bg-navy-800">
                    <p className="text-sm font-semibold">{c.name}</p>
                    <p className="text-xs text-textgrey dark:text-slate-400">{c.description.slice(0, 100)} · {c.members.length} members</p>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Moderation suggestions */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><ShieldAlert size={18} className="text-royal" /> Moderation suggestions</h2>
            {reportedPosts.length === 0 ? (
              <p className="text-sm text-textgrey dark:text-slate-400">No reported posts right now. When someone reports a post, it appears here with a suggested action.</p>
            ) : (
              <ul className="space-y-3">
                {reportedPosts.map((p) => {
                  const author = state.users.find((u) => u.id === p.authorId)
                  const report = openReports.find((r) => r.targetId === p.id)
                  const looksSpam = /spam|click here|get rich|!!!/i.test(p.text)
                  const suggestion = looksSpam ? 'Looks like spam — remove the post.' : 'Review the report — dismiss it if the post is fine.'
                  return (
                    <li key={p.id} className="rounded-xl border border-border p-3 dark:border-navy-700">
                      <p className="text-sm font-semibold">{author?.displayName ?? 'Someone'} <span className="font-normal text-textgrey">· {timeAgo(p.createdAt)}</span></p>
                      <p className="mt-1 text-sm">{p.text.slice(0, 160)}</p>
                      <p className="mt-1 text-xs text-textgrey dark:text-slate-400">Suggestion: {suggestion}{report ? ` · Report: “${report.reason}”` : ''}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => { removePost(p.id); pushToast({ title: 'Post removed', kind: 'success' }) }}>Remove post</Btn>
                        {report && <Btn variant="ghost" className="!py-1.5 text-xs" onClick={() => { resolveReport(report.id, 'dismissed'); pushToast({ title: 'Report dismissed', kind: 'success' }) }}>Dismiss report</Btn>}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>

        {/* Assistant chat */}
        <Card className="flex min-h-[540px] flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-border px-4 py-3 dark:border-navy-700">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lightblue text-royal dark:bg-navy-800"><Bot size={20} /></span>
            <div>
              <p className="text-sm font-bold">MUSK Assistant</p>
              <p className="text-xs text-textgrey dark:text-slate-400">{aiKey ? `Connected model: ${model}` : 'Local assistant — connect a key for full model answers'}</p>
            </div>
            <span className="ml-auto"><Badge tone={aiKey ? 'green' : 'slate'}>{aiKey ? 'Model' : 'Local assistant'}</Badge></span>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {chat.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${m.role === 'user' ? 'bg-navy-900 text-white dark:bg-royal' : 'bg-mist dark:bg-navy-800'}`}>
                  {m.role === 'assistant' && (
                    <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide opacity-70">
                      {m.source === 'model' ? <><Sparkles size={11} /> {model}</> : <><Bot size={11} /> Local assistant</>}
                    </p>
                  )}
                  {m.text}
                  {m.role === 'assistant' && (
                    <button type="button" onClick={() => copyText(m.text, pushToast)} className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold opacity-70 hover:opacity-100" aria-label="Copy reply">
                      <Copy size={11} /> Copy
                    </button>
                  )}
                </div>
              </div>
            ))}
            {sending && <p className="text-sm text-slate-400">Thinking…</p>}
            <div ref={endRef} />
          </div>
          <form className="flex gap-2 border-t border-border p-3 dark:border-navy-700" onSubmit={(e) => { e.preventDefault(); void sendChat() }}>
            <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask the assistant…" aria-label="Message the assistant" />
            <Btn type="submit" disabled={sending || !input.trim()}><Send size={16} /> Send</Btn>
          </form>
        </Card>
      </div>
      <p className="mt-4 text-xs text-slate-400">Replies labelled “Local assistant” are generated on your device; model replies use the key you entered in this session. The assistant never sends messages or makes changes on your behalf — every action above asks you first.</p>
    </div>
  )
}
