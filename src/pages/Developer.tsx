import { useMemo, useState } from 'react'
import { BookOpen, Check, Copy, KeyRound, ShieldAlert, Webhook } from 'lucide-react'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import { Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Stat, Textarea, Toggle } from '../components/ui'

/* Developer Centre — /developer (wired by the coordinator; this page is the
   content only). No secrets are ever shown here except a freshly generated
   API key, once, at creation. The endpoint list below mirrors the real
   routes in worker/src/index.ts — keep the two in sync. */

export const WORKER_ENDPOINTS: { method: string; path: string; auth: string; notes: string }[] = [
  { method: 'GET', path: '/health', auth: 'Public', notes: 'Version + status.' },
  { method: 'GET', path: '/api/docs', auth: 'Public', notes: 'Machine-readable route list (this table).' },
  { method: 'GET', path: '/api/feed', auth: 'Public', notes: 'Paginated feed. ?page&limit (max 100).' },
  { method: 'GET', path: '/api/conversations', auth: 'Bearer', notes: 'Caller\'s conversations.' },
  { method: 'POST', path: '/api/messages', auth: 'Bearer', notes: 'Send a message. text 1–5000 chars.' },
  { method: 'GET', path: '/api/posts', auth: 'Public', notes: 'Paginated posts.' },
  { method: 'POST', path: '/api/posts', auth: 'Bearer', notes: 'Create a post. text 1–5000 chars.' },
  { method: 'GET', path: '/api/communities', auth: 'Public', notes: 'Paginated communities.' },
  { method: 'POST', path: '/api/communities', auth: 'Bearer', notes: 'Create a community. name 1–100 chars.' },
  { method: 'GET', path: '/api/live', auth: 'Public', notes: 'Paginated live rooms.' },
  { method: 'GET', path: '/api/notifications', auth: 'Bearer', notes: 'Caller\'s notifications.' },
  { method: 'GET', path: '/api/articles', auth: 'Public', notes: 'Paginated articles.' },
  { method: 'POST', path: '/api/articles', auth: 'Bearer', notes: 'Create an article. title 1–200, body 1–50000 chars.' },
  { method: 'GET', path: '/api/events', auth: 'Public', notes: 'Paginated events.' },
  { method: 'POST', path: '/api/events', auth: 'Bearer', notes: 'Create an event. startAt/endAt must be ISO dates.' },
  { method: 'GET', path: '/api/channels', auth: 'Public', notes: 'Paginated broadcast channels.' },
  { method: 'POST', path: '/api/channels', auth: 'Bearer', notes: 'Create a broadcast channel. type public|private.' },
  { method: 'GET', path: '/api/developer/apps', auth: 'Bearer', notes: 'Caller\'s developer apps.' },
  { method: 'POST', path: '/api/developer/apps', auth: 'Bearer', notes: 'Register an app. redirectUris + scopes required.' },
  { method: 'POST', path: '/api/developer/apps/:id/suspend', auth: 'Bearer', notes: 'Suspend one of the caller\'s apps.' },
  { method: 'GET', path: '/api/tickets', auth: 'Bearer', notes: 'Caller\'s support tickets.' },
  { method: 'POST', path: '/api/tickets', auth: 'Bearer', notes: 'Open a ticket. subject 1–200, body 1–5000 chars.' },
  { method: 'POST', path: '/api/tickets/:id/replies', auth: 'Bearer', notes: 'Reply to a ticket. text 1–5000 chars.' },
  { method: 'GET', path: '/api/media', auth: 'Bearer', notes: 'Caller\'s media files (metadata only).' },
  { method: 'POST', path: '/api/media', auth: 'Bearer', notes: 'Record media metadata only — no real R2 upload in the Worker stub.' },
  { method: 'GET', path: '/api/admin/overview', auth: 'Admin', notes: 'Admin aggregate counts.' },
  { method: 'GET', path: '/api/admin/users', auth: 'Admin', notes: 'Paginated user list (sample shape until DB wiring).' },
  { method: 'GET', path: '/api/admin/reports', auth: 'Admin', notes: 'Paginated reports (sample shape until DB wiring).' },
  { method: 'POST', path: '/api/admin/announcements', auth: 'Admin', notes: 'Publish an announcement. title 1–200 chars.' },
  { method: 'GET', path: '/api/admin/audit-log', auth: 'Admin', notes: 'Paginated audit log.' },
]

const SCOPES = [
  { scope: 'read:profile', desc: 'Read the caller\'s profile.' },
  { scope: 'read:posts', desc: 'Read public posts and articles.' },
  { scope: 'write:posts', desc: 'Create posts on the caller\'s behalf.' },
  { scope: 'read:messages', desc: 'Read the caller\'s conversations.' },
  { scope: 'write:messages', desc: 'Send messages on the caller\'s behalf.' },
  { scope: 'read:events', desc: 'Read events and RSVPs.' },
  { scope: 'webhooks:manage', desc: 'Create and manage webhooks.' },
]

const WEBHOOK_EVENTS = ['post.created', 'message.created', 'user.created', 'ticket.created', 'article.published', 'event.created', 'webhook.test']

export default function DeveloperPage() {
  const { state, me, pushToast, adminAction, registerDevApp, suspendDevApp, generateApiKey, revokeApiKey, createWebhook, toggleWebhook, deleteWebhook } = useStore()
  const [tab, setTab] = useState<'overview' | 'apps' | 'keys' | 'webhooks' | 'docs'>('overview')
  const [appName, setAppName] = useState('')
  const [appDesc, setAppDesc] = useState('')
  const [appRedirect, setAppRedirect] = useState('')
  const [appScopes, setAppScopes] = useState<string[]>(['read:profile', 'read:posts'])
  const [keyName, setKeyName] = useState('')
  const [onceKey, setOnceKey] = useState<string | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<string | null>(null)
  const [whUrl, setWhUrl] = useState('')
  const [whApp, setWhApp] = useState('')
  const [whEvents, setWhEvents] = useState<string[]>(['post.created'])
  const [sandbox, setSandbox] = useState(true)

  if (!state.featureFlags.developer) {
    return <EmptyState icon={<ShieldAlert size={26} />} title="Developer Centre is unavailable" body="The developer feature is currently disabled by an admin." />
  }

  const myApps = state.devApps.filter((a) => a.ownerId === me?.id)
  const myWebhooks = state.webhooks.filter((w) => !w.appId || myApps.some((a) => a.id === w.appId))
  const deliveries = myWebhooks.flatMap((w) => w.deliveries.map((d) => ({ ...d, url: w.url })))
  const usage = useMemo(() => ({
    posts: state.posts.filter((p) => p.authorId === me?.id).length,
    articles: state.articles.filter((a) => a.authorId === me?.id).length,
    messages: state.messages.filter((m) => m.senderId === me?.id).length,
    events: state.events.filter((e) => e.hostId === me?.id).length,
  }), [state, me])

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6">
      <PageHeader title="Developer Centre" subtitle="Build on MUSK — apps, OAuth, API keys, webhooks and docs. Rate limit: 100 requests per minute per IP (429 with Retry-After)." />
      <div className="mb-5 flex flex-wrap gap-2">
        {(['overview', 'apps', 'keys', 'webhooks', 'docs'] as const).map((t) => (
          <Btn key={t} variant={tab === t ? 'primary' : 'secondary'} onClick={() => setTab(t)}>{t === 'overview' ? 'Overview' : t === 'apps' ? 'My apps' : t === 'keys' ? 'API keys' : t === 'webhooks' ? 'Webhooks' : 'API docs'}</Btn>
        ))}
      </div>

      {tab === 'overview' && (
        <div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="My apps" value={myApps.length} sub={`${myApps.filter((a) => a.status === 'active').length} active`} />
            <Stat label="API keys" value={state.apiKeys.filter((k) => !k.revoked).length} sub="Active keys in this demo store" />
            <Stat label="Webhooks" value={myWebhooks.length} sub={`${deliveries.filter((d) => d.status === 'delivered').length} deliveries succeeded`} />
            <Stat label="My API usage (store counts)" value={usage.posts + usage.articles + usage.messages} sub={`${usage.posts} posts · ${usage.articles} articles · ${usage.messages} messages`} />
          </div>
          <Card className="mt-5 space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <div><p className="font-semibold">Sandbox mode</p><p className="text-xs text-textgrey">Sandbox apps call the demo API only — no production data, no real charges, no live webhooks. Turn it off only when your app is ready for review.</p></div>
              <Toggle checked={sandbox} onChange={setSandbox} label="Sandbox mode" />
            </div>
            <p className="text-sm text-textgrey"><strong>App review:</strong> apps start as active in this demo store. In production an app must pass review before it can request scopes beyond read:profile / read:posts — a suspended app (status in the list below) cannot call the API.</p>
            <p className="text-sm text-textgrey"><strong>OAuth:</strong> authorization-code flow. Register an app to get a client ID, add your redirect URI, request scopes, and exchange the code server-side. Client secrets are never shown in browser code — the store issues a client ID only; a production secret is issued server-side and shown once.</p>
          </Card>
          <Card className="mt-5 p-4">
            <h2 className="mb-2 text-base font-bold">Permissions (scopes)</h2>
            {SCOPES.map((s) => <p key={s.scope} className="border-b border-border py-2 text-sm last:border-0 dark:border-navy-700"><code className="font-mono font-semibold text-royal">{s.scope}</code> — {s.desc}</p>)}
          </Card>
        </div>
      )}

      {tab === 'apps' && (
        <div>
          <Card className="space-y-3 p-4">
            <h2 className="text-base font-bold">Register an app</h2>
            <Input value={appName} onChange={(e) => setAppName(e.target.value)} placeholder="App name" />
            <Textarea rows={2} value={appDesc} onChange={(e) => setAppDesc(e.target.value)} placeholder="What does this app do?" />
            <Input value={appRedirect} onChange={(e) => setAppRedirect(e.target.value)} placeholder="Redirect URI, e.g. https://example.com/auth/callback" />
            <div>
              <Label>Scopes</Label>
              <div className="flex flex-wrap gap-2">
                {SCOPES.map((s) => (
                  <button key={s.scope} type="button" onClick={() => setAppScopes((prev) => prev.includes(s.scope) ? prev.filter((x) => x !== s.scope) : [...prev, s.scope])} className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${appScopes.includes(s.scope) ? 'border-royal bg-lightblue text-royal dark:bg-navy-800' : 'border-border text-textgrey'}`}>{s.scope}</button>
                ))}
              </div>
            </div>
            <Btn onClick={() => {
              if (!appName.trim() || !appRedirect.trim() || appScopes.length === 0) { pushToast({ title: 'App name, redirect URI and at least one scope are required', kind: 'error' }); return }
              const r = registerDevApp(appName.trim(), appDesc.trim(), [appRedirect.trim()], appScopes); pushToast({ title: `App registered — client ID ${r.clientId}`, kind: 'success' }); setAppName(''); setAppDesc(''); setAppRedirect('')
            }}>Register app</Btn>
          </Card>
          <div className="mt-4 space-y-3">
            {myApps.map((a) => (
              <Card key={a.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="flex-1 font-semibold">{a.name}</p>
                  <Badge tone={a.status === 'active' ? 'green' : 'rose'}>{a.status}</Badge>
                </div>
                <p className="mt-1 text-sm text-textgrey">{a.description}</p>
                <p className="mt-1 break-all font-mono text-xs text-textgrey">client_id: {a.clientId}</p>
                <p className="mt-1 text-xs text-textgrey">Scopes: {a.scopes.join(', ')} · Redirect: {a.redirectUris.join(', ')} · Created {timeAgo(a.createdAt)}</p>
                {a.status === 'active' && <Btn variant="danger" className="mt-3" onClick={() => { suspendDevApp(a.id); pushToast({ title: 'App suspended', kind: 'success' }) }}>Suspend app</Btn>}
              </Card>
            ))}
            {myApps.length === 0 && <EmptyState icon={<BookOpen size={26} />} title="No apps yet" body="Register your first app above to get a client ID." />}
          </div>
        </div>
      )}

      {tab === 'keys' && (
        <div>
          <Card className="flex flex-wrap gap-2 p-4">
            <Input value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="Key name, e.g. My server" className="flex-1" />
            <Btn onClick={() => {
              if (!keyName.trim()) { pushToast({ title: 'Enter a name for the key', kind: 'error' }); return }
              const plain = generateApiKey(keyName.trim()); adminAction('generate_api_key', keyName.trim()); setOnceKey(plain); setKeyName(''); pushToast({ title: 'API key generated — copy it now', kind: 'success' })
            }}><KeyRound size={16} /> Generate key</Btn>
          </Card>
          <p className="mt-2 text-xs text-textgrey">Keys are scoped tokens: they authenticate server-to-server calls. A key is shown once, at creation, and stored only as a hash. Never put a key in frontend code, a public repo or a URL.</p>
          {onceKey && (
            <Card className="mt-4 border-amber-500/50 bg-amber-50 p-4 dark:bg-amber-950/40">
              <p className="font-semibold text-amber-800 dark:text-amber-200">Copy it now — it won&apos;t be shown again.</p>
              <p className="mt-2 break-all rounded-lg bg-navy-950 p-3 font-mono text-sm text-white">{onceKey}</p>
              <div className="mt-3 flex gap-2">
                <Btn variant="secondary" onClick={() => { navigator.clipboard?.writeText(onceKey); pushToast({ title: 'Key copied', kind: 'success' }) }}><Copy size={14} /> Copy</Btn>
                <Btn variant="ghost" onClick={() => setOnceKey(null)}>Dismiss</Btn>
              </div>
            </Card>
          )}
          <div className="mt-4 space-y-3">
            {state.apiKeys.map((k) => (
              <Card key={k.id} className="flex flex-wrap items-center gap-3 p-4">
                <KeyRound size={18} className="text-textgrey" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{k.name} <span className="font-mono text-sm text-textgrey">{k.prefix}…</span></p>
                  <p className="text-xs text-textgrey">Created {timeAgo(k.createdAt)}{k.lastUsedAt ? ` · Last used ${timeAgo(k.lastUsedAt)}` : ' · Never used'}</p>
                </div>
                <Badge tone={k.revoked ? 'rose' : 'green'}>{k.revoked ? 'Revoked' : 'Active'}</Badge>
                {!k.revoked && <Btn variant="danger" onClick={() => setRevokeTarget(k.id)}>Revoke</Btn>}
              </Card>
            ))}
            {state.apiKeys.length === 0 && <EmptyState icon={<KeyRound size={26} />} title="No API keys" body="Generate your first key above." />}
          </div>
          <Modal open={!!revokeTarget} onClose={() => setRevokeTarget(null)} title="Revoke this API key?">
            <p className="text-sm text-textgrey">Anything using this key will stop working immediately. This cannot be undone.</p>
            <div className="mt-5 flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => setRevokeTarget(null)}>Cancel</Btn>
              <Btn variant="danger" onClick={() => { if (!revokeTarget) return; revokeApiKey(revokeTarget); pushToast({ title: 'API key revoked', kind: 'success' }); setRevokeTarget(null) }}>Revoke key</Btn>
            </div>
          </Modal>
        </div>
      )}

      {tab === 'webhooks' && (
        <div>
          <Card className="space-y-3 p-4">
            <h2 className="text-base font-bold">Create a webhook</h2>
            <Input value={whUrl} onChange={(e) => setWhUrl(e.target.value)} placeholder="Webhook URL, e.g. https://example.com/webhooks/musk" />
            <select value={whApp} aria-label="App for webhook" onChange={(e) => setWhApp(e.target.value)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
              <option value="">No app (personal webhook)</option>
              {myApps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <div className="flex flex-wrap gap-2">
              {WEBHOOK_EVENTS.map((ev) => (
                <button key={ev} type="button" onClick={() => setWhEvents((prev) => prev.includes(ev) ? prev.filter((x) => x !== ev) : [...prev, ev])} className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${whEvents.includes(ev) ? 'border-royal bg-lightblue text-royal dark:bg-navy-800' : 'border-border text-textgrey'}`}>{ev}</button>
              ))}
            </div>
            <Btn onClick={() => {
              if (!whUrl.trim() || whEvents.length === 0) { pushToast({ title: 'Enter a URL and pick at least one event', kind: 'error' }); return }
              createWebhook(whApp || '', whUrl.trim(), whEvents); pushToast({ title: 'Webhook created', kind: 'success' }); setWhUrl('')
            }}>Create webhook</Btn>
          </Card>
          <div className="mt-4 space-y-3">
            {myWebhooks.map((w) => (
              <Card key={w.id} className="p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Webhook size={18} className="text-textgrey" />
                  <p className="min-w-0 flex-1 break-all font-semibold">{w.url}</p>
                  <Badge tone={w.active ? 'green' : 'slate'}>{w.active ? 'Active' : 'Paused'}</Badge>
                  <Btn variant="outline" onClick={() => { toggleWebhook(w.id); pushToast({ title: w.active ? 'Webhook paused' : 'Webhook resumed', kind: 'success' }) }}>{w.active ? 'Pause' : 'Resume'}</Btn>
                  <Btn variant="danger" onClick={() => { deleteWebhook(w.id); pushToast({ title: 'Webhook deleted', kind: 'success' }) }}>Delete</Btn>
                </div>
                <p className="mt-1 text-xs text-textgrey">{w.events.join(', ')}</p>
              </Card>
            ))}
            {myWebhooks.length === 0 && <EmptyState icon={<Webhook size={26} />} title="No webhooks" body="Create your first webhook above." />}
          </div>
          <h2 className="mb-2 mt-6 text-base font-bold">Delivery log</h2>
          <Card className="p-4">
            {deliveries.length === 0 && <p className="text-sm text-textgrey">No deliveries yet. Deliveries are recorded on each webhook when an event fires.</p>}
            {deliveries.slice(0, 20).map((d) => (
              <p key={d.id} className="flex flex-wrap gap-2 border-b border-border py-2 text-sm last:border-0 dark:border-navy-700"><Badge tone={d.status === 'delivered' ? 'green' : 'rose'}>{d.status}</Badge><span className="font-mono">{d.event}</span><span className="text-textgrey">{d.url} · {timeAgo(d.createdAt)}</span></p>
            ))}
          </Card>
        </div>
      )}

      {tab === 'docs' && (
        <div>
          <p className="mb-3 text-sm text-textgrey">Every endpoint below is a real route in <code className="font-mono">worker/src/index.ts</code>. List endpoints accept <code className="font-mono">?page&amp;limit</code> (max limit 100) and return <code className="font-mono">{`{ ok: true, data, page, limit }`}</code>. Errors return <code className="font-mono">{`{ ok: false, error }`}</code> with 400 / 401 / 403 / 404 / 429. Auth is <code className="font-mono">Authorization: Bearer &lt;token&gt;</code>. Also available as JSON at <code className="font-mono">GET /api/docs</code>.</p>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead><tr className="border-b border-border text-xs uppercase tracking-wide text-textgrey dark:border-navy-700"><th className="px-4 py-3">Method</th><th className="px-4 py-3">Path</th><th className="px-4 py-3">Auth</th><th className="px-4 py-3">Notes</th></tr></thead>
              <tbody>
                {WORKER_ENDPOINTS.map((r) => (
                  <tr key={`${r.method} ${r.path}`} className="border-b border-border last:border-0 dark:border-navy-700">
                    <td className="px-4 py-2.5 font-mono font-semibold text-royal">{r.method}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{r.path}</td>
                    <td className="px-4 py-2.5"><Badge tone={r.auth === 'Public' ? 'slate' : r.auth === 'Admin' ? 'rose' : 'slate'}>{r.auth}</Badge></td>
                    <td className="px-4 py-2.5 text-textgrey">{r.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card className="mt-4 p-4">
            <h2 className="mb-2 text-base font-bold">Example</h2>
            <pre className="overflow-x-auto rounded-lg bg-navy-950 p-3 text-xs text-white">{`curl https://<your-worker>/api/articles?page=1&limit=20
curl -H "Authorization: Bearer <token>" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Hello","body":"World"}' \\
  https://<your-worker>/api/articles`}</pre>
            <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-success"><Check size={16} /> No secrets in this example — replace &lt;token&gt; with your own key.</p>
          </Card>
        </div>
      )}
    </div>
  )
}
