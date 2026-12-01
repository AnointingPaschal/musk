import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bot, Copy, FileText, Languages, PenLine, Search, Send, Sparkles, User as UserIcon } from 'lucide-react'
import { useStore } from '../lib/store'
import { callOpenRouter, localAssistantReply, localRewrite, localSummary, localTranslate } from '../lib/ai'
import type { AiChatMessage } from '../lib/ai'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, PageHeader, Textarea } from '../components/ui'

type ChatMsg = { role: 'user' | 'assistant'; text: string; source?: 'local' | 'model' }

function copyText(text: string, pushToast: (t: { title: string; body?: string; kind: 'success' | 'error' | 'info' }) => void, label = 'Copied to clipboard') {
  navigator.clipboard?.writeText(text).then(
    () => pushToast({ title: label, kind: 'success' }),
    () => pushToast({ title: 'Copy failed', body: 'Select the text and copy it manually.', kind: 'error' }),
  )
}

export default function AIPage() {
  const { state, aiKey, setAiKey, pushToast } = useStore()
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
  // Translate tool
  const [trText, setTrText] = useState('')
  const [trLang, setTrLang] = useState<'es' | 'fr' | 'de'>('es')
  const [trResult, setTrResult] = useState<{ text: string; coverage: number } | null>(null)
  // Writing tool
  const [draft, setDraft] = useState('')
  const [rewrite, setRewrite] = useState('')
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

  const doTranslate = () => {
    if (!trText.trim()) { pushToast({ title: 'Enter text to translate', kind: 'info' }); return }
    setTrResult(localTranslate(trText, trLang))
  }

  const doRewrite = (mode: 'improve' | 'shorten' | 'expand') => {
    if (!draft.trim()) { pushToast({ title: 'Enter a draft first', kind: 'info' }); return }
    setRewrite(localRewrite(draft, mode))
  }

  const langName = trLang === 'es' ? 'Spanish' : trLang === 'fr' ? 'French' : 'German'

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q.length < 2) return null
    const posts = state.posts.filter((p) => p.text.toLowerCase().includes(q)).slice(0, 5)
    const messages = state.messages.filter((m) => !m.deleted && m.text.toLowerCase().includes(q)).slice(0, 5)
    const users = state.users.filter((u) => u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)).slice(0, 5)
    const communities = state.communities.filter((c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)).slice(0, 5)
    return { posts, messages, users, communities, total: posts.length + messages.length + users.length + communities.length }
  }, [query, state])

  return (
    <div>
      <PageHeader title="AI Assistant" subtitle="Summaries, translations, writing help and smart search — powered locally, or by a model when you connect a key." />

      {/* Smart search */}
      <Card className="mb-5 p-4">
        <Label htmlFor="ai-search">Smart search</Label>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input id="ai-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search posts, messages, people and communities…" className="pl-9" />
        </div>
        {searchResults && (
          <div className="mt-4 space-y-4">
            {searchResults.total === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No results for “{query}”.</p>}
            {searchResults.posts.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Posts</p>
                {searchResults.posts.map((p) => (
                  <Link key={p.id} to="/" className="block rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-navy-800">
                    {p.text.slice(0, 120)}{p.text.length > 120 ? '…' : ''} <span className="text-xs text-slate-400">· {timeAgo(p.createdAt)}</span>
                  </Link>
                ))}
              </div>
            )}
            {searchResults.messages.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Messages</p>
                {searchResults.messages.map((m) => (
                  <button key={m.id} type="button" onClick={() => navigate('/chat')} className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-navy-800">
                    {m.text.slice(0, 120)}{m.text.length > 120 ? '…' : ''} <span className="text-xs text-slate-400">· {timeAgo(m.createdAt)}</span>
                  </button>
                ))}
              </div>
            )}
            {searchResults.users.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">People</p>
                {searchResults.users.map((u) => (
                  <Link key={u.id} to={`/profile/${u.username}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-navy-800">
                    <Avatar user={u} size={24} /> {u.displayName} <span className="text-xs text-slate-400">@{u.username}</span>
                  </Link>
                ))}
              </div>
            )}
            {searchResults.communities.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Communities</p>
                {searchResults.communities.map((c) => (
                  <Link key={c.id} to={`/communities/${c.id}`} className="block rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-navy-800">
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
            <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold"><Sparkles size={18} className="text-violet dark:text-cyanx" /> Model &amp; key</h2>
            <Label htmlFor="ai-model">Model</Label>
            <select id="ai-model" value={model} onChange={(e) => setModel(e.target.value)} className="mb-3 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800 dark:text-slate-100">
              {state.ai.models.map((m) => <option key={m} value={m}>{m}{m === state.ai.defaultModel ? ' (default)' : ''}</option>)}
            </select>
            <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">Model choices are managed in the admin portal; your key stays in this session only.</p>
            <Label htmlFor="ai-key">OpenRouter API key</Label>
            <Input id="ai-key" type={showKey ? 'text' : 'password'} value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder={aiKey ? 'Key saved for this session' : 'sk-or-…'} autoComplete="off" />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Your key is kept only in this browser session and never saved.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Btn onClick={() => { if (!keyInput.trim()) { pushToast({ title: 'Enter a key first', kind: 'info' }); return } setAiKey(keyInput.trim()); setKeyInput(''); pushToast({ title: 'Key saved for this session', kind: 'success' }) }}>Save key</Btn>
              <Btn variant="outline" onClick={() => { setAiKey(''); setKeyInput(''); pushToast({ title: 'Key cleared', kind: 'success' }) }} disabled={!aiKey}>Clear</Btn>
              <Btn variant="ghost" onClick={() => setShowKey((v) => !v)}>{showKey ? 'Hide' : 'Show'}</Btn>
              {aiKey && <Badge tone="green">Key set</Badge>}
            </div>
          </Card>

          {/* Summarise */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold"><FileText size={18} className="text-violet dark:text-cyanx" /> Summarise conversation</h2>
            <Label htmlFor="ai-sum-conv">Conversation</Label>
            <select id="ai-sum-conv" value={sumConvId} onChange={(e) => setSumConvId(e.target.value)} className="mb-3 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800 dark:text-slate-100">
              {state.conversations.map((c) => <option key={c.id} value={c.id}>{convName(c.id)}</option>)}
            </select>
            <Btn onClick={doSummarise}>Summarise</Btn>
            {summary && (
              <div className="mt-3 rounded-xl bg-slate-100 p-3 text-sm dark:bg-navy-800">
                <p>{summary}</p>
                <Btn variant="ghost" className="mt-2 px-2 py-1 text-xs" onClick={() => copyText(summary, pushToast, 'Summary copied')}><Copy size={14} /> Copy</Btn>
              </div>
            )}
          </Card>

          {/* Translate */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold"><Languages size={18} className="text-violet dark:text-cyanx" /> Translate</h2>
            <Label htmlFor="ai-tr-text">Text (English)</Label>
            <Textarea id="ai-tr-text" rows={3} value={trText} onChange={(e) => setTrText(e.target.value)} placeholder="Hello, thank you for the meeting…" />
            <div className="mt-3 flex gap-2">
              <select value={trLang} onChange={(e) => setTrLang(e.target.value as 'es' | 'fr' | 'de')} aria-label="Target language" className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800 dark:text-slate-100">
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
              </select>
              <Btn onClick={doTranslate}>Translate</Btn>
            </div>
            {trResult && (
              <div className="mt-3 rounded-xl bg-slate-100 p-3 text-sm dark:bg-navy-800">
                <p>{trResult.text}</p>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Translated with the built-in dictionary — connect a model for full translation. Dictionary coverage: {Math.round(trResult.coverage * 100)}%.</p>
                <Btn variant="ghost" className="mt-2 px-2 py-1 text-xs" onClick={() => copyText(trResult.text, pushToast, 'Translation copied')}><Copy size={14} /> Copy</Btn>
              </div>
            )}
          </Card>

          {/* Writing assistant */}
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold"><PenLine size={18} className="text-violet dark:text-cyanx" /> Writing assistant</h2>
            <Label htmlFor="ai-draft">Your draft</Label>
            <Textarea id="ai-draft" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a rough draft…" />
            <div className="mt-3 flex flex-wrap gap-2">
              <Btn variant="secondary" onClick={() => doRewrite('improve')}>Improve</Btn>
              <Btn variant="outline" onClick={() => doRewrite('shorten')}>Shorten</Btn>
              <Btn variant="outline" onClick={() => doRewrite('expand')}>Expand</Btn>
            </div>
            {rewrite && (
              <div className="mt-3 rounded-xl bg-slate-100 p-3 text-sm dark:bg-navy-800">
                <p>{rewrite}</p>
                <Btn variant="ghost" className="mt-2 px-2 py-1 text-xs" onClick={() => copyText(rewrite, pushToast, 'Text copied — paste it into your post')}><Copy size={14} /> Copy</Btn>
              </div>
            )}
          </Card>
        </div>

        {/* Assistant chat */}
        <Card className="flex min-h-[540px] flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-slate-200/80 px-4 py-3 dark:border-navy-700/60">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-violet/10 text-violet dark:text-cyanx"><Bot size={20} /></span>
            <div>
              <p className="font-display text-sm font-bold">MUSK Assistant</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{aiKey ? `Connected model: ${model}` : 'Local assistant — connect a key for full model answers'}</p>
            </div>
            <span className="ml-auto"><Badge tone={aiKey ? 'green' : 'slate'}>{aiKey ? 'Model' : 'Local assistant'}</Badge></span>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {chat.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${m.role === 'user' ? 'gradient-bg text-white' : 'bg-slate-100 dark:bg-navy-800'}`}>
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
          <form className="flex gap-2 border-t border-slate-200/80 p-3 dark:border-navy-700/60" onSubmit={(e) => { e.preventDefault(); void sendChat() }}>
            <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask the assistant…" aria-label="Message the assistant" />
            <Btn type="submit" disabled={sending || !input.trim()}><Send size={16} /> Send</Btn>
          </form>
        </Card>
      </div>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-400"><UserIcon size={12} /> Replies labelled “Local assistant” are generated on your device; model replies use the key you entered in this session.</p>
    </div>
  )
}
