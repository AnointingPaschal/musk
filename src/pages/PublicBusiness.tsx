import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Check, Megaphone, MessageSquare, ShieldCheck, Tag, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Btn, Card, Input, Label, Textarea } from '../components/ui'
import { PublicFooter, PublicNav } from './Landing'

/* Public business showcase — /business when logged out.
   When logged in, /business shows the business dashboard instead
   (branched in App.tsx, like the home route). */

const SHOWCASE = [
  { icon: <Building2 size={20} />, name: 'Verified business profiles', body: 'A profile with your category, hours, location and website — with a verified badge once reviewed.' },
  { icon: <Tag size={20} />, name: 'Catalogues', body: 'List products and services with prices, right on your profile, so customers see what you offer.' },
  { icon: <Megaphone size={20} />, name: 'Announcements', body: 'Post updates your followers actually see — and broadcast only to people who opted in.' },
  { icon: <MessageSquare size={20} />, name: 'Customer inbox', body: 'Answer customers in one place, with saved replies your whole team can reuse.' },
  { icon: <Users size={20} />, name: 'Support team', body: 'Add team members who help answer customers for your business.' },
  { icon: <ShieldCheck size={20} />, name: 'Verification', body: 'Request verification and show customers your business is real.' },
]

export default function PublicBusinessPage() {
  const { state, me, selectPlan, submitContact, pushToast } = useStore()
  const [form, setForm] = useState({ name: '', email: '', subject: 'Business enquiry', message: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sent, setSent] = useState(false)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (form.name.trim().length < 2) errs.name = 'Please enter your name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email address.'
    if (form.message.trim().length < 10) errs.message = 'Please write at least 10 characters so we can help.'
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    submitContact(form.name.trim(), form.email.trim(), form.subject, form.message.trim())
    pushToast({ title: 'Message sent', body: 'Thanks — the MUSK team will reply within one business day.', kind: 'success' })
    setSent(true)
    setForm({ name: '', email: '', subject: 'Business enquiry', message: '' })
  }

  const businessPlan = state.plans.find((p) => p.id === 'plan-business')

  return (
    <div className="min-h-screen bg-white dark:bg-navy-950">
      <PublicNav />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal">MUSK for Business</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl dark:text-white">Grow your business where your customers already talk.</h1>
          <p className="mt-3 text-base text-textgrey dark:text-slate-400">
            A verified profile, a catalogue, announcements and a customer inbox — in the same network your customers use every day. {state.businesses.length} businesses are already on MUSK.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {me ? (
              <Link to="/business"><Btn>Open my business dashboard</Btn></Link>
            ) : (
              <Link to="/register"><Btn>Create a business profile — free</Btn></Link>
            )}
            <Link to="/pricing"><Btn variant="outline">See Business pricing</Btn></Link>
          </div>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SHOWCASE.map((s) => (
            <Card key={s.name} className="p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800">{s.icon}</span>
              <h2 className="mt-3 text-base font-semibold">{s.name}</h2>
              <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{s.body}</p>
            </Card>
          ))}
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-bold">Business plan</h2>
            <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Business tools live on the Business plan — everything in Pro, plus the full business toolkit.</p>
            {businessPlan && (
              <>
                <p className="mt-4 text-3xl font-extrabold">${businessPlan.priceMonthly}<span className="text-sm font-normal text-textgrey dark:text-slate-400"> / month</span></p>
                <ul className="mt-4 space-y-2.5">
                  {businessPlan.features.map((f) => <li key={f} className="flex items-start gap-2 text-sm"><Check size={16} className="mt-0.5 shrink-0 text-success" />{f}</li>)}
                  {businessPlan.entitlements.map((f) => <li key={f} className="flex items-start gap-2 text-sm"><Check size={16} className="mt-0.5 shrink-0 text-success" />{f}</li>)}
                </ul>
                {me ? (
                  <Btn className="mt-6 w-full" disabled={state.myPlanId === 'plan-business'} onClick={() => selectPlan('plan-business')}>
                    {state.myPlanId === 'plan-business' ? 'You are on Business' : 'Choose Business'}
                  </Btn>
                ) : (
                  <Link to="/register" className="mt-6 block"><Btn className="w-full">Choose Business</Btn></Link>
                )}
                <p className="mt-2 text-center text-xs text-textgrey">Demo billing — no real payment is taken. <Badge tone="slate">No card details needed</Badge></p>
              </>
            )}
          </Card>

          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-bold">Talk to us about your business</h2>
            <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Partnerships, verification questions, or help getting set up — write to us and we reply within one business day.</p>
            {sent ? (
              <div className="py-8 text-center">
                <p className="text-lg font-bold">Message received</p>
                <p className="mt-2 text-sm text-textgrey dark:text-slate-400">Thanks for writing to us. We will reply to your email within one business day.</p>
                <Btn variant="secondary" className="mt-5" onClick={() => setSent(false)}>Send another message</Btn>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="pb-name">Your name</Label>
                    <Input id="pb-name" value={form.name} onChange={set('name')} placeholder="Ada Lovelace" />
                    {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
                  </div>
                  <div>
                    <Label htmlFor="pb-email">Email</Label>
                    <Input id="pb-email" type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" />
                    {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
                  </div>
                </div>
                <div>
                  <Label htmlFor="pb-message">Message</Label>
                  <Textarea id="pb-message" rows={5} value={form.message} onChange={set('message')} placeholder="Tell us about your business and what you need." />
                  {errors.message && <p className="mt-1 text-xs text-rose-600">{errors.message}</p>}
                </div>
                <Btn type="submit">Send message</Btn>
              </form>
            )}
          </Card>
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}
