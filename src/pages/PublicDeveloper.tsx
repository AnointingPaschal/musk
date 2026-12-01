import { Link } from 'react-router-dom'
import { Bot, Check, Code2, KeyRound, Webhook } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Btn, Card } from '../components/ui'
import { PublicFooter, PublicNav } from './Landing'
import { WORKER_ENDPOINTS } from './Developer'

/* Public developer showcase — /developers when logged out.
   When logged in, /developers shows the Developer Centre instead
   (branched in App.tsx, like the home route). */

const SHOWCASE = [
  { icon: <Code2 size={20} />, name: 'REST API', body: 'Read and write posts, messages, communities, articles and events over a documented REST API.' },
  { icon: <KeyRound size={20} />, name: 'OAuth apps & API keys', body: 'Register apps with scoped access and client IDs, and create API keys that are shown once and stored as hashes.' },
  { icon: <Webhook size={20} />, name: 'Webhooks', body: 'Get notified when posts are created, messages arrive, tickets open and more — with a delivery log.' },
  { icon: <Bot size={20} />, name: 'Bots', body: 'Install bots in communities to welcome members, answer FAQs and automate the boring parts.' },
]

export default function PublicDeveloperPage() {
  const { state, me } = useStore()
  const preview = WORKER_ENDPOINTS.slice(0, 8)

  return (
    <div className="min-h-screen bg-white dark:bg-navy-950">
      <PublicNav />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal">MUSK for Developers</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl dark:text-white">Build on MUSK.</h1>
          <p className="mt-3 text-base text-textgrey dark:text-slate-400">
            A documented API, OAuth apps, API keys, webhooks and bots — with sandbox mode so you can build without touching production data. Rate limit: 100 requests per minute per IP.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {me ? (
              <Link to="/developers"><Btn>Open Developer Centre</Btn></Link>
            ) : (
              <Link to="/register"><Btn>Start building — create an account</Btn></Link>
            )}
            <a href="#api-preview"><Btn variant="outline">Preview the API docs</Btn></a>
          </div>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SHOWCASE.map((s) => (
            <Card key={s.name} className="p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800">{s.icon}</span>
              <h2 className="mt-3 text-base font-semibold">{s.name}</h2>
              <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{s.body}</p>
            </Card>
          ))}
        </div>

        <h2 id="api-preview" className="mt-12 scroll-mt-24 text-lg font-bold">API docs preview</h2>
        <p className="mt-1 text-sm text-textgrey dark:text-slate-400">
          A first look at the API — {WORKER_ENDPOINTS.length} endpoints in total. Sign in to open the full Developer Centre with apps, keys, webhooks and the complete docs.
        </p>
        <Card className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="border-b border-border text-xs uppercase tracking-wide text-textgrey dark:border-navy-700"><th className="px-4 py-3">Method</th><th className="px-4 py-3">Path</th><th className="px-4 py-3">Auth</th><th className="px-4 py-3">Notes</th></tr></thead>
            <tbody>
              {preview.map((r) => (
                <tr key={`${r.method} ${r.path}`} className="border-b border-border last:border-0 dark:border-navy-700">
                  <td className="px-4 py-2.5 font-mono font-semibold text-royal">{r.method}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{r.path}</td>
                  <td className="px-4 py-2.5"><Badge tone={r.auth === 'Public' ? 'slate' : 'slate'}>{r.auth}</Badge></td>
                  <td className="px-4 py-2.5 text-textgrey">{r.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card className="mt-4 p-4">
          <h3 className="text-base font-bold">Example</h3>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-navy-950 p-3 text-xs text-white">{`curl https://<your-worker>/api/articles?page=1&limit=20
curl -H "Authorization: Bearer <token>" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Hello","body":"World"}' \\
  https://<your-worker>/api/articles`}</pre>
          <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-success"><Check size={16} /> No secrets in this example — replace &lt;token&gt; with your own key.</p>
        </Card>
        <p className="mt-6 text-center text-sm text-textgrey dark:text-slate-400">
          {state.devApps.length} apps registered · {state.webhooks.length} webhooks live in this installation.{' '}
          {me ? <Link to="/developers" className="font-semibold text-royal hover:underline">Open the Developer Centre →</Link> : <Link to="/login" className="font-semibold text-royal hover:underline">Sign in to open the Developer Centre →</Link>}
        </p>
      </main>
      <PublicFooter />
    </div>
  )
}
