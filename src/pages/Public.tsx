import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bot, Briefcase, Building2, Check, ChevronDown, Code2, Globe, HelpCircle, LifeBuoy,
  Lock, Mail, MessageCircle, Radio, Search, ShieldCheck, Sparkles, Users, Video,
} from 'lucide-react'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, PageHeader, Textarea } from '../components/ui'
import { PublicFooter, PublicNav } from './Landing'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'

export type PublicPageKind = 'about' | 'features' | 'pricing' | 'contact' | 'privacy' | 'terms' | 'status' | 'support'

function PublicShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white dark:bg-navy-950">
      <PublicNav />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <PageHeader title={title} subtitle={subtitle} />
        {children}
      </main>
      <PublicFooter />
    </div>
  )
}

/* ---------- About ---------- */

const VALUES = [
  { name: 'Professional', body: 'Calm, reliable and built for real work — not noise.' },
  { name: 'Intelligent', body: 'AI that helps you catch up, draft and decide — with your own data.' },
  { name: 'Reliable', body: 'Your conversations and communities are always there, on any device.' },
  { name: 'Minimal', body: 'A clean interface that gets out of the way of the conversation.' },
  { name: 'Innovative', body: 'Live rooms, broadcast channels and bots — built for what comes next.' },
  { name: 'International', body: 'A global network, with language and timezone support built in.' },
  { name: 'Trustworthy', body: 'Honest privacy controls, real moderation and your data exportable anytime.' },
]

function AboutPage() {
  return (
    <PublicShell title="About MUSK" subtitle="A global communication network — everything connects here.">
      <Card className="p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal">Our vision</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900 dark:text-white">One place for every conversation that matters.</h2>
        <p className="mt-3 max-w-3xl text-base text-textgrey dark:text-slate-400">
          MUSK started from a simple frustration: messaging in one app, communities in another, live
          events somewhere else, and work scattered across half a dozen tools. We believe people should
          not have to choose between their friends, their community and their work — or juggle five apps
          to keep up with all three.
        </p>
        <p className="mt-3 max-w-3xl text-base text-textgrey dark:text-slate-400">
          So we built one network where it all connects: direct messages and group chats, public and
          private communities, live audio and video rooms, team workspaces, an AI assistant, and
          business tools — designed to be professional, calm and easy to trust.
        </p>
      </Card>
      <h3 className="mb-4 mt-10 text-lg font-bold">What we stand for</h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {VALUES.map((v) => (
          <Card key={v.name} className="p-5">
            <h4 className="text-base font-semibold">{v.name}</h4>
            <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{v.body}</p>
          </Card>
        ))}
      </div>
      <Card className="mt-10 bg-navy-900 p-6 text-white sm:p-8 dark:bg-navy-900">
        <h3 className="text-lg font-bold">Built for people, communities and businesses</h3>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">Whether you are catching up with friends, running a community of thousands, hosting a live show or growing a business, MUSK is the same network — your people, your conversations and your work, connected.</p>
        <Link to="/register" className="mt-5 inline-block"><Btn>Join MUSK free</Btn></Link>
      </Card>
    </PublicShell>
  )
}

/* ---------- Features ---------- */

const FEATURE_GROUPS: { module: string; icon: React.ReactNode; items: { name: string; body: string }[] }[] = [
  {
    module: 'Messaging', icon: <MessageCircle size={20} />,
    items: [
      { name: 'Direct messages', body: 'Private one-to-one conversations with anyone on MUSK.' },
      { name: 'Group chats', body: 'Groups with invite links, join approval and pinned messages.' },
      { name: 'Voice notes & files', body: 'Send voice messages, images and files in any conversation.' },
      { name: 'Replies & reactions', body: 'Reply to a specific message and react with emoji.' },
      { name: 'Mute, pin & archive', body: 'Organise your inbox the way you think.' },
    ],
  },
  {
    module: 'Social', icon: <Users size={20} />,
    items: [
      { name: 'Feed', body: 'Posts, likes, reposts, polls and comments from people you follow.' },
      { name: 'Moments', body: 'Short updates that disappear after 24 hours.' },
      { name: 'Articles', body: 'Long-form writing with tags, covers and reading analytics.' },
      { name: 'Lists & collections', body: 'Curate people into lists and save posts into collections.' },
      { name: 'Broadcast channels', body: 'One-way announcements with subscribers.' },
    ],
  },
  {
    module: 'Communities', icon: <Globe size={20} />,
    items: [
      { name: 'Public & private communities', body: 'Open communities or invite-only spaces with rules.' },
      { name: 'Channels', body: 'Text, announcement, media, voice, video, events and resource channels.' },
      { name: 'Moderation', body: 'Roles, slow mode, bans, mutes and join questions.' },
      { name: 'Events', body: 'Schedule community events with RSVPs and guest lists.' },
    ],
  },
  {
    module: 'Live', icon: <Radio size={20} />,
    items: [
      { name: 'Audio & video rooms', body: 'Live rooms with speakers and audience.' },
      { name: 'Raised hands', body: 'Audience members raise a hand to join the stage.' },
      { name: 'Live chat', body: 'Real-time chat alongside every room.' },
      { name: 'Scheduled rooms', body: 'Plan a session in advance and let people set reminders.' },
    ],
  },
  {
    module: 'Collaboration', icon: <Briefcase size={20} />,
    items: [
      { name: 'Teams', body: 'Shared teams with members and roles.' },
      { name: 'Projects & tasks', body: 'Projects with tasks in to-do, doing and done.' },
      { name: 'Shared files', body: 'Files attached to a team, with uploader and date.' },
      { name: 'Project notes', body: 'Notes that live next to the work.' },
    ],
  },
  {
    module: 'AI', icon: <Bot size={20} />,
    items: [
      { name: 'Thread summaries', body: 'Catch up on long conversations in seconds.' },
      { name: 'Draft replies', body: 'AI-drafted replies in your tone.' },
      { name: 'Smart search', body: 'Ask what was decided and get the answer with context.' },
    ],
  },
  {
    module: 'Business', icon: <Building2 size={20} />,
    items: [
      { name: 'Business profiles', body: 'Verified profiles with category, hours and location.' },
      { name: 'Catalogues', body: 'Products with prices, right on your profile.' },
      { name: 'Announcements', body: 'Post updates your followers actually see.' },
      { name: 'Support tickets', body: 'Structured customer support with replies and status.' },
    ],
  },
  {
    module: 'Developers', icon: <Code2 size={20} />,
    items: [
      { name: 'API & apps', body: 'Register apps with scoped access and client credentials.' },
      { name: 'API keys', body: 'Create and revoke keys from the developer console.' },
      { name: 'Webhooks', body: 'Receive events for posts, messages and more.' },
      { name: 'Bots', body: 'Install bots in communities to welcome members and answer FAQs.' },
    ],
  },
  {
    module: 'Security & privacy', icon: <ShieldCheck size={20} />,
    items: [
      { name: 'Two-factor authentication', body: 'A second layer on sign-in.' },
      { name: 'Session management', body: 'See every signed-in device and revoke any of them.' },
      { name: 'Blocking & reporting', body: 'Block people and report abuse for review.' },
      { name: 'Data export & deletion', body: 'Export your data or delete your account at any time.' },
    ],
  },
]

function FeaturesPage() {
  return (
    <PublicShell title="Features" subtitle="Everything MUSK can do — grouped by module.">
      <div className="space-y-10">
        {FEATURE_GROUPS.map((g) => (
          <section key={g.module}>
            <h2 className="flex items-center gap-2 text-lg font-bold"><span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800">{g.icon}</span>{g.module}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((f) => (
                <Card key={f.name} className="p-5">
                  <h3 className="text-sm font-semibold">{f.name}</h3>
                  <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{f.body}</p>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
    </PublicShell>
  )
}

/* ---------- Pricing ---------- */

function PricingPage() {
  const { state, me, selectPlan, pushToast } = useStore()
  return (
    <PublicShell title="Pricing" subtitle="Start free. Upgrade when you need more. Prices in USD, cancel anytime.">
      <div className="grid gap-4 md:grid-cols-3">
        {state.plans.map((p) => {
          const current = state.myPlanId === p.id
          const isPro = p.name.toLowerCase() === 'pro'
          return (
            <Card key={p.id} className={isPro ? 'border-2 border-navy-900 p-6 dark:border-royal' : 'p-6'}>
              {isPro && <Badge tone="violet" className="mb-3">Most popular</Badge>}
              <h3 className="text-lg font-bold">{p.name}</h3>
              <p className="mt-2 text-3xl font-extrabold">${p.priceMonthly}<span className="text-sm font-normal text-textgrey dark:text-slate-400"> / month</span></p>
              <ul className="mt-5 space-y-2.5">
                {p.features.map((f) => <li key={f} className="flex items-start gap-2 text-sm"><Check size={16} className="mt-0.5 shrink-0 text-success" />{f}</li>)}
              </ul>
              <Btn
                className="mt-6 w-full"
                variant={current ? 'secondary' : 'primary'}
                disabled={current || !me}
                onClick={() => { selectPlan(p.id); pushToast({ title: `You are on ${p.name}`, body: p.priceMonthly === 0 ? 'Free forever.' : `Billed $${p.priceMonthly}/month in demo mode — no payment taken.`, kind: 'success' }) }}
              >
                {current ? 'Current plan' : `Choose ${p.name}`}
              </Btn>
              {!me && <p className="mt-2 text-center text-xs text-textgrey"><Link to="/login" className="font-semibold text-royal">Sign in</Link> to choose a plan.</p>}
            </Card>
          )
        })}
      </div>
      <Card className="mt-8 p-6">
        <h3 className="text-base font-semibold">How billing works</h3>
        <p className="mt-2 text-sm text-textgrey dark:text-slate-400">Plans are billed monthly in USD. You can switch or cancel at any time from Settings — your messages, communities and data stay yours either way. In this demo build, choosing a plan updates your account immediately and no payment is taken.</p>
      </Card>
    </PublicShell>
  )
}

/* ---------- Contact ---------- */

function ContactPage() {
  const { submitContact, pushToast } = useStore()
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sent, setSent] = useState(false)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (form.name.trim().length < 2) errs.name = 'Please enter your name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email address.'
    if (!form.subject) errs.subject = 'Choose a subject.'
    if (form.message.trim().length < 10) errs.message = 'Please write at least 10 characters so we can help.'
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    submitContact(form.name.trim(), form.email.trim(), form.subject, form.message.trim())
    pushToast({ title: 'Message sent', body: 'Thanks — the MUSK team will reply within one business day.', kind: 'success' })
    setSent(true)
    setForm({ name: '', email: '', subject: '', message: '' })
  }
  return (
    <PublicShell title="Contact us" subtitle="Questions, feedback or partnership enquiries — we read every message.">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <h3 className="text-base font-semibold">Other ways to reach us</h3>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-center gap-2.5"><Mail size={16} className="text-royal" /> hello@musk.app</li>
            <li className="flex items-center gap-2.5"><LifeBuoy size={16} className="text-royal" /> <Link to="/support" className="text-royal">Support centre</Link></li>
            <li className="flex items-center gap-2.5"><ShieldCheck size={16} className="text-royal" /> <Link to="/status" className="text-royal">Service status</Link></li>
          </ul>
          <p className="mt-4 text-sm text-textgrey dark:text-slate-400">We reply within one business day, Monday to Friday.</p>
        </Card>
        <Card className="p-6 lg:col-span-2">
          {sent ? (
            <div className="py-8 text-center">
              <p className="text-lg font-bold">Message received</p>
              <p className="mt-2 text-sm text-textgrey dark:text-slate-400">Thanks for writing to us. We will reply to your email within one business day.</p>
              <Btn variant="secondary" className="mt-5" onClick={() => setSent(false)}>Send another message</Btn>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="c-name">Your name</Label>
                  <Input id="c-name" value={form.name} onChange={set('name')} placeholder="Ada Lovelace" />
                  {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
                </div>
                <div>
                  <Label htmlFor="c-email">Email</Label>
                  <Input id="c-email" type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" />
                  {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
                </div>
              </div>
              <div className="mt-4">
                <Label htmlFor="c-subject">Subject</Label>
                <select id="c-subject" value={form.subject} onChange={set('subject')} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
                  <option value="">Choose a subject…</option>
                  <option value="General question">General question</option>
                  <option value="Feedback">Feedback</option>
                  <option value="Partnership">Partnership</option>
                  <option value="Press">Press</option>
                  <option value="Report abuse">Report abuse</option>
                </select>
                {errors.subject && <p className="mt-1 text-xs text-rose-600">{errors.subject}</p>}
              </div>
              <div className="mt-4">
                <Label htmlFor="c-message">Message</Label>
                <Textarea id="c-message" rows={6} value={form.message} onChange={set('message')} placeholder="How can we help?" />
                {errors.message && <p className="mt-1 text-xs text-rose-600">{errors.message}</p>}
              </div>
              <Btn type="submit" className="mt-5">Send message</Btn>
            </form>
          )}
        </Card>
      </div>
    </PublicShell>
  )
}

/* ---------- Privacy & Terms ---------- */

function LegalDoc({ title, updated, sections }: { title: string; updated: string; sections: { h: string; body: string[] }[] }) {
  return (
    <PublicShell title={title} subtitle={`Last updated: ${updated} · Version 1.0`}>
      <Card className="p-6 sm:p-8">
        <div className="space-y-8">
          {sections.map((s) => (
            <section key={s.h}>
              <h2 className="text-base font-bold">{s.h}</h2>
              {s.body.map((p, i) => <p key={i} className="mt-2 text-sm leading-relaxed text-textgrey dark:text-slate-400">{p}</p>)}
            </section>
          ))}
        </div>
      </Card>
    </PublicShell>
  )
}

const PRIVACY_SECTIONS = [
  { h: '1. What we collect', body: ['We collect the information you give us directly: your name, email, username, profile details, and the content you post or send. We also collect basic usage information — such as when you sign in and which features you use — so we can keep the service running and improve it.', 'In this demo build, all data is stored locally in your browser. No data leaves your device to a MUSK server, because there is no production server yet.'] },
  { h: '2. How we use it', body: ['We use your information to operate MUSK: to show your profile to people you connect with, deliver your messages, run communities and live rooms, and provide support. We do not sell your personal data, and we do not use your private messages for advertising.', 'AI features run only when you choose to use them, and only on the content you ask about.'] },
  { h: '3. Who can see what', body: ['Your public profile, posts and articles are visible to other MUSK users. Your private messages and workspaces are visible only to their members. Search never surfaces private messages or workspaces to people who are not members.', 'You control who can message you, mention you and see your online status from Settings → Privacy.'] },
  { h: '4. Cookies and local storage', body: ['MUSK stores your account data and preferences in your browser’s local storage so you stay signed in and your settings persist. There are no third-party advertising cookies in this build.'] },
  { h: '5. Your rights', body: ['You can export all of your data from Settings, update or delete your profile at any time, and delete your account entirely. Deleting your account removes your profile and your personal data from this installation.', 'If you have questions about your data, contact us at hello@musk.app or through the Contact page.'] },
]

const TERMS_SECTIONS = [
  { h: '1. The service', body: ['MUSK is a communication network that provides messaging, communities, live rooms, workspaces, AI tools and business features. The service is provided “as is” in this demo build, and features may change as the product develops.'] },
  { h: '2. Your account', body: ['You are responsible for keeping your password safe and for everything done under your account. You must be at least 13 years old (or the age of digital consent in your country) to use MUSK. One person, one account — do not share or sell accounts.'] },
  { h: '3. Acceptable use', body: ['Do not use MUSK to harass, threaten or impersonate others; to share illegal content; to spam, scam or phish; or to interfere with the service. Community owners may set additional rules for their own communities, and breaking them can lead to removal from that community.'] },
  { h: '4. Content you post', body: ['You keep ownership of the content you post. By posting, you give MUSK a licence to display it to the people you chose to share it with. You are responsible for making sure you have the right to share what you post.'] },
  { h: '5. Moderation and enforcement', body: ['We may remove content or suspend accounts that break these terms, following reports from users and review by our team. If your account is suspended you can appeal through the Support centre.'] },
  { h: '6. Plans and payment', body: ['The Free plan is free forever. Paid plans are billed monthly and can be cancelled at any time from Settings; you keep access until the end of the billing period. In this demo build, choosing a plan takes no payment.'] },
  { h: '7. Changes to these terms', body: ['We may update these terms when the product changes. We will note the new version and date here, and significant changes will be announced in the app. Continuing to use MUSK after a change means you accept the updated terms.'] },
]

/* ---------- Status ---------- */

function StatusPage() {
  const { state } = useStore()
  const services = [
    { name: 'Messaging', detail: `${state.conversations.length} conversations · ${state.messages.length} messages stored`, ok: true },
    { name: 'Feed & social', detail: `${state.posts.length} posts · ${state.articles.filter((a) => a.status === 'published').length} published articles`, ok: true },
    { name: 'Communities', detail: `${state.communities.length} communities · ${state.liveRooms.filter((r) => r.live).length} live rooms`, ok: true },
    { name: 'Live rooms', detail: `${state.liveRooms.length} rooms total`, ok: true },
    { name: 'Workspaces', detail: `${state.teams.length} teams · ${state.projects.length} projects`, ok: true },
    { name: 'Business', detail: `${state.businesses.length} business profiles`, ok: true },
    { name: 'Developer API', detail: `${state.devApps.length} registered apps · ${state.webhooks.length} webhooks`, ok: true },
  ]
  return (
    <PublicShell title="Service status" subtitle="Honest, local status for this MUSK installation.">
      <Card className="mb-6 flex flex-wrap items-center gap-3 bg-success/5 p-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-success/10 text-success"><Check size={20} /></span>
        <div>
          <p className="font-bold text-success">All systems operational</p>
          <p className="text-sm text-textgrey dark:text-slate-400">Demo mode — all data is stored locally in your browser. There is no remote server to go down, so every service above reflects your local installation.</p>
        </div>
        <Badge tone="green" className="ml-auto">Demo mode — local data</Badge>
      </Card>
      <div className="space-y-3">
        {services.map((s) => (
          <Card key={s.name} className="flex flex-wrap items-center gap-3 p-4">
            <span className="h-2.5 w-2.5 rounded-full bg-success" aria-label="Operational" />
            <span className="font-semibold">{s.name}</span>
            <span className="ml-auto text-sm text-textgrey dark:text-slate-400">{s.detail}</span>
            <Badge tone="green">Operational</Badge>
          </Card>
        ))}
      </div>
      <p className="mt-6 text-sm text-textgrey dark:text-slate-400">Counts are live from this installation: {state.users.length} users, {state.posts.length} posts, {state.communities.length} communities, {state.events.length} events. In production, this page would show real uptime and incident history.</p>
    </PublicShell>
  )
}

/* ---------- Support ---------- */

const SUPPORT_FAQS = [
  { q: 'How do I reset my password?', a: 'On the sign-in page, tap “Forgot password”. We will show you a reset code (in demo mode, on screen). Enter the code and choose a new password.' },
  { q: 'How do I change my plan?', a: 'Open Pricing from the footer or the app, pick a plan and tap “Choose”. In demo mode no payment is taken.' },
  { q: 'How do I report someone or a post?', a: 'Open the post or profile, tap Report and choose a reason. Our team reviews reports and acts on them.' },
  { q: 'How do I create a community?', a: 'From Communities, tap “New community”, give it a name, description and category, and you are the owner.' },
  { q: 'How do I export my data?', a: 'Go to Settings → Data & privacy → Export my data. You will get a JSON file with your account, posts, messages and settings.' },
  { q: 'How do I delete my account?', a: 'Go to Settings → Data & privacy → Delete account. This permanently removes your profile from this installation.' },
  { q: 'Why can’t I see a workspace in search?', a: 'Search only shows private messages and workspaces to their members. If you are not a member, they never appear in your results.' },
  { q: 'How do live rooms work?', a: 'Hosts start an audio or video room; the audience can listen, chat, and raise a hand to speak. Rooms can also be scheduled in advance.' },
]

function SupportPage() {
  const { createTicket, pushToast, me, state } = useStore()
  const [faqQuery, setFaqQuery] = useState('')
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('General')
  const [body, setBody] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const filtered = useMemo(() => {
    const q = faqQuery.trim().toLowerCase()
    if (!q) return SUPPORT_FAQS
    return SUPPORT_FAQS.filter((f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q))
  }, [faqQuery])
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const myTickets = state.tickets.filter((t) => t.userId === me?.id)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (subject.trim().length < 4) errs.subject = 'Give your ticket a short subject (at least 4 characters).'
    if (body.trim().length < 10) errs.body = 'Describe the issue in at least 10 characters.'
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    createTicket(subject.trim(), category, body.trim())
    pushToast({ title: 'Ticket submitted', body: 'Our support team will reply here and by email.', kind: 'success' })
    setSubject(''); setBody(''); setCategory('General')
  }
  return (
    <PublicShell title="Support centre" subtitle="Find an answer, or open a ticket with our team.">
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><HelpCircle size={18} className="text-royal" /> Frequently asked questions</h2>
          <div className="relative mb-4">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-textgrey" />
            <Input value={faqQuery} onChange={(e) => setFaqQuery(e.target.value)} placeholder="Search help articles…" className="pl-9" aria-label="Search help" />
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon={<HelpCircle size={24} />} title="No answers found" body={`Nothing matches "${faqQuery}". Try different words, or open a ticket below.`} />
          ) : (
            <div className="space-y-3">
              {filtered.map((f, i) => (
                <Card key={f.q} className="overflow-hidden">
                  <button type="button" className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left" onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i}>
                    <span className="text-sm font-semibold">{f.q}</span>
                    <ChevronDown size={16} className={openFaq === i ? 'shrink-0 rotate-180 text-royal' : 'shrink-0 text-textgrey'} />
                  </button>
                  {openFaq === i && <p className="border-t border-border px-4 py-3.5 text-sm text-textgrey dark:border-navy-700 dark:text-slate-400">{f.a}</p>}
                </Card>
              ))}
            </div>
          )}
        </div>
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><LifeBuoy size={18} className="text-royal" /> Open a support ticket</h2>
          <Card className="p-5">
            {!me && <p className="mb-4 rounded-[10px] bg-lightblue px-3.5 py-2.5 text-sm text-navy-900 dark:bg-navy-800 dark:text-slate-200">You are not signed in — tickets are filed to the demo account. <Link to="/login" className="font-semibold text-royal">Sign in</Link> to track your tickets.</p>}
            <form onSubmit={submit} noValidate>
              <Label htmlFor="t-subject">Subject</Label>
              <Input id="t-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. I cannot join a live room" />
              {errors.subject && <p className="mt-1 text-xs text-rose-600">{errors.subject}</p>}
              <div className="mt-4">
                <Label htmlFor="t-category">Category</Label>
                <select id="t-category" value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
                  {['General', 'Account', 'Billing', 'Messaging', 'Communities', 'Live rooms', 'Business', 'Bug report', 'Abuse report'].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="mt-4">
                <Label htmlFor="t-body">Describe the issue</Label>
                <Textarea id="t-body" rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What happened, and what did you expect?" />
                {errors.body && <p className="mt-1 text-xs text-rose-600">{errors.body}</p>}
              </div>
              <Btn type="submit" className="mt-5">Submit ticket</Btn>
            </form>
          </Card>
          {myTickets.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-3 text-sm font-bold">Your tickets</h3>
              <div className="space-y-3">
                {myTickets.map((t) => (
                  <Card key={t.id} className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{t.subject}</p>
                      <Badge tone={t.status === 'resolved' ? 'green' : t.status === 'in_progress' ? 'amber' : 'slate'}>{t.status.replace('_', ' ')}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-textgrey">{t.category} · {timeAgo(t.createdAt)} · {t.messages.length} {t.messages.length === 1 ? 'message' : 'messages'}</p>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </PublicShell>
  )
}

/* ---------- Router ---------- */

export default function PublicPage({ page }: { page: PublicPageKind }) {
  switch (page) {
    case 'about': return <AboutPage />
    case 'features': return <FeaturesPage />
    case 'pricing': return <PricingPage />
    case 'contact': return <ContactPage />
    case 'privacy': return <LegalDoc title="Privacy Policy" updated="December 1, 2026" sections={PRIVACY_SECTIONS} />
    case 'terms': return <LegalDoc title="Terms of Service" updated="December 1, 2026" sections={TERMS_SECTIONS} />
    case 'status': return <StatusPage />
    case 'support': return <SupportPage />
    default: return <AboutPage />
  }
}

// Re-exported so other pages can show the author of an article or event host.
export function AuthorLine({ userId, when }: { userId: string; when?: string }) {
  const { state } = useStore()
  const u = state.users.find((x) => x.id === userId)
  return (
    <span className="inline-flex items-center gap-2 text-sm text-textgrey dark:text-slate-400">
      <Avatar user={u} size={24} />
      {u?.displayName ?? 'Unknown'}
      {when && <span>· {timeAgo(when)}</span>}
    </span>
  )
}
