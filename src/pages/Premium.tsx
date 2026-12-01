import { Link } from 'react-router-dom'
import { BadgeCheck, Check, Crown, Sparkles, Zap } from 'lucide-react'
import { useStore } from '../lib/store'
import { PLAN_AI_CREDITS } from '../lib/store'
import { Badge, Btn, Card } from '../components/ui'
import { PublicFooter, PublicNav } from './Landing'

/* Premium detail page — /premium. Premium is the Pro plan ($9/mo):
   longer posts, AI credits and a verification request, on top of Free. */

export default function PremiumPage() {
  const { state, me, selectPlan, pushToast } = useStore()
  const pro = state.plans.find((p) => p.id === 'plan-pro')
  const current = state.myPlanId === 'plan-pro'
  const aiCredits = PLAN_AI_CREDITS['plan-pro'] ?? 100

  return (
    <div className="min-h-screen bg-white dark:bg-navy-950">
      <PublicNav />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-lightblue px-3 py-1 text-xs font-bold uppercase tracking-wide text-royal dark:bg-navy-800">
            <Crown size={14} /> MUSK Premium
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl dark:text-white">
            Premium is Pro — more room to create, and AI that keeps up.
          </h1>
          <p className="mt-3 text-base text-textgrey dark:text-slate-400">
            {pro ? `$${pro.priceMonthly}/month` : '$9/month'}, cancel anytime. Everything in Free, plus longer posts, {aiCredits} AI credits a month, and the ability to request verification.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {me ? (
              <Btn disabled={current} onClick={() => { if (pro) selectPlan(pro.id) }}>
                {current ? 'You are on Premium' : 'Upgrade to Premium'}
              </Btn>
            ) : (
              <Link to="/register"><Btn>Get Premium — create an account</Btn></Link>
            )}
            <Link to="/pricing"><Btn variant="outline">Compare all plans</Btn></Link>
          </div>
          <p className="mt-3 text-xs text-textgrey dark:text-slate-400">Demo billing — no real payment is taken. No card details are ever asked for.</p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          <Card className="p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800"><Zap size={20} /></span>
            <h2 className="mt-3 text-base font-bold">Longer posts</h2>
            <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Write more in a single post — long-form thoughts, announcements and updates without splitting them across threads.</p>
          </Card>
          <Card className="p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800"><Sparkles size={20} /></span>
            <h2 className="mt-3 text-base font-bold">AI credits — {aiCredits} / month</h2>
            <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Use the AI assistant for thread summaries, draft replies and smart search. Your usage is shown in Settings → Billing, and credits reset each month.</p>
          </Card>
          <Card className="p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800"><BadgeCheck size={20} /></span>
            <h2 className="mt-3 text-base font-bold">Verification request</h2>
            <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Premium members can request the verified badge for their profile. Requests are reviewed by the MUSK team — a request is not a guarantee.</p>
          </Card>
        </div>

        <h2 className="mt-12 text-lg font-bold">What Premium includes</h2>
        <Card className="mt-4 p-6">
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {(pro?.features ?? []).concat(pro?.entitlements ?? []).filter((v, i, a) => a.indexOf(v) === i).map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm"><Check size={16} className="mt-0.5 shrink-0 text-success" />{f}</li>
            ))}
          </ul>
          {current && (
            <p className="mt-5 rounded-xl bg-lightblue px-3.5 py-2.5 text-sm text-navy-900 dark:bg-navy-800 dark:text-slate-200">
              You are on Premium. Manage it in <Link to="/settings/billing" className="font-semibold text-royal hover:underline">Settings → Billing</Link> — switch plans, cancel, or review your billing history.
            </p>
          )}
        </Card>

        <h2 className="mt-12 text-lg font-bold">Compare plans</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {state.plans.map((p) => {
            const isCurrent = state.myPlanId === p.id
            const isPro = p.id === 'plan-pro'
            return (
              <Card key={p.id} className={isPro ? 'border-2 border-navy-900 p-6 dark:border-royal' : 'p-6'}>
                {isPro && <Badge tone="violet" className="mb-3">Premium</Badge>}
                <h3 className="text-lg font-bold">{p.name}</h3>
                <p className="mt-2 text-3xl font-extrabold">${p.priceMonthly}<span className="text-sm font-normal text-textgrey dark:text-slate-400"> / month</span></p>
                <ul className="mt-5 space-y-2.5">
                  {p.features.map((f) => <li key={f} className="flex items-start gap-2 text-sm"><Check size={16} className="mt-0.5 shrink-0 text-success" />{f}</li>)}
                  {p.entitlements.map((f) => <li key={f} className="flex items-start gap-2 text-sm"><Check size={16} className="mt-0.5 shrink-0 text-success" />{f}</li>)}
                </ul>
                {me ? (
                  <Btn
                    className="mt-6 w-full"
                    variant={isCurrent ? 'secondary' : 'primary'}
                    disabled={isCurrent}
                    onClick={() => { selectPlan(p.id); pushToast({ title: `You are on ${p.name}`, body: p.priceMonthly === 0 ? 'Free forever.' : `Billed $${p.priceMonthly}/month in demo mode — no payment taken.`, kind: 'success' }) }}
                  >
                    {isCurrent ? 'Current plan' : `Choose ${p.name}`}
                  </Btn>
                ) : (
                  <Link to="/register" className="mt-6 block"><Btn className="w-full">Choose {p.name}</Btn></Link>
                )}
              </Card>
            )
          })}
        </div>
        <p className="mt-6 text-center text-sm text-textgrey dark:text-slate-400">
          Questions about Premium? <Link to="/support" className="font-semibold text-royal hover:underline">Visit the Support centre</Link> or <Link to="/contact" className="font-semibold text-royal hover:underline">contact us</Link>.
        </p>
      </main>
      <PublicFooter />
    </div>
  )
}
