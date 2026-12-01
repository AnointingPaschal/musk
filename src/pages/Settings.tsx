import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Accessibility, Ban, Bell, Check, CreditCard, Download, Eye, EyeOff, Fingerprint, KeyRound, Languages, Lock, LogOut, Moon, Palette, ShieldAlert, ShieldCheck, Smartphone, Sun, Trash2, UserRound, Wallet } from 'lucide-react'
import { useStore, PLAN_AI_CREDITS } from '../lib/store'
import { API_BASE_URL } from '../lib/api'
import { useUiStore } from '../lib/uiStore'
import { getPushSubscription, isPushConfigured, isPushSupported, subscribePush, unsubscribePush } from '../lib/push'
import { downloadText, timeAgo } from '../lib/utils'
import { NAV_LABELS, type NavLabelKey } from '../lib/i18n'
import { Badge, Btn, Card, Input, Label, Modal, PageHeader, Toggle } from '../components/ui'
import type { NotificationPrefs } from '../lib/types'

const ACCENTS: { id: 'navy' | 'royal' | 'slate'; label: string; swatch: string }[] = [
  { id: 'navy', label: 'Navy', swatch: '#142B4A' },
  { id: 'royal', label: 'Royal', swatch: '#2864DC' },
  { id: 'slate', label: 'Slate', swatch: '#64748B' },
]

const NOTIF_LABELS: { key: keyof NotificationPrefs; label: string; hint: string }[] = [
  { key: 'likes', label: 'Likes', hint: 'When someone likes your post' },
  { key: 'follows', label: 'New followers', hint: 'When someone follows you' },
  { key: 'messages', label: 'Messages', hint: 'When you get a new message' },
  { key: 'mentions', label: 'Mentions', hint: 'When someone mentions you' },
  { key: 'announcements', label: 'Announcements', hint: 'News and updates from MUSK' },
  { key: 'live', label: 'Live rooms', hint: 'When a room you follow goes live' },
]

const MUTE_CATEGORIES = ['likes', 'follows', 'messages', 'mentions', 'announcements', 'live', 'business', 'system']

const TIMEZONES = ['Africa/Lagos', 'UTC', 'Europe/London', 'Europe/Paris', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Australia/Sydney']

type Section = 'overview' | 'appearance' | 'privacy' | 'security' | 'notifications' | 'devices' | 'blocked' | 'ai' | 'accessibility' | 'danger' | 'billing'

const SECTIONS: { id: Section; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <UserRound size={15} /> },
  { id: 'appearance', label: 'Appearance', icon: <Palette size={15} /> },
  { id: 'privacy', label: 'Privacy', icon: <Eye size={15} /> },
  { id: 'security', label: 'Security', icon: <ShieldCheck size={15} /> },
  { id: 'billing', label: 'Billing', icon: <Wallet size={15} /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell size={15} /> },
  { id: 'devices', label: 'Devices', icon: <Smartphone size={15} /> },
  { id: 'blocked', label: 'Blocked', icon: <Ban size={15} /> },
  { id: 'ai', label: 'AI key', icon: <KeyRound size={15} /> },
  { id: 'accessibility', label: 'Accessibility', icon: <Accessibility size={15} /> },
  { id: 'danger', label: 'Danger zone', icon: <ShieldAlert size={15} /> },
]

function sectionFromLocation(pathname: string, search: string): Section {
  const fromPath = pathname.replace(/^\/settings\/?/, '').split('/')[0]
  const ids = SECTIONS.map((s) => s.id)
  if (ids.includes(fromPath as Section)) return fromPath as Section
  const q = new URLSearchParams(search).get('section')
  if (q && ids.includes(q as Section)) return q as Section
  return 'overview'
}

export default function SettingsPage() {
  const { state, me, setTheme, setAccent, setLanguage, setTextSize, setTimezone, setQuietHours, toggleMutedCategory, updateProfile, changePassword, verifyEmail, setTwoFactor, revokeSession, setNotifPref, unblockUser, blockUser, aiKey, setAiKey, resetDemoData, deleteAccount, logout, exportMyData, pushToast, selectPlan, cancelPlan } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [section, setSection] = useState<Section>(() => sectionFromLocation(location.pathname, location.search))

  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)

  const [keyInput, setKeyInput] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [verifyInput, setVerifyInput] = useState('')
  const [verifyMsg, setVerifyMsg] = useState('')
  const [blockPick, setBlockPick] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [passkeyMsg, setPasskeyMsg] = useState('')
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  // No store setting exists for login alerts yet — kept for this session only.
  const [loginAlerts, setLoginAlerts] = useState(true)

  // Live-API connection (Worker at VITE_API_URL) — see src/lib/uiStore.ts.
  const apiStatus = useUiStore((s) => s.apiStatus)
  const probeApiStatus = useUiStore((s) => s.probeApiStatus)
  const [retestBusy, setRetestBusy] = useState(false)
  const handleRetest = async () => {
    setRetestBusy(true)
    const next = await probeApiStatus(true)
    setRetestBusy(false)
    pushToast({
      title: next === 'live' ? 'API reachable' : next === 'offline' ? 'API unreachable' : 'Demo mode — no Worker URL configured',
      body: next === 'live' ? 'Live data is being used where the Worker serves it.' : next === 'offline' ? 'Showing demo data until the Worker answers again.' : undefined,
      kind: next === 'live' ? 'success' : next === 'offline' ? 'error' : 'info',
    })
  }

  // Web Push subscription state — checked when the Notifications
  // section opens, and after every enable/disable tap.
  type PushState = 'checking' | 'supported' | 'unsupported' | 'not-configured' | 'subscribed' | 'failed'
  const [pushState, setPushState] = useState<PushState>('checking')
  const [pushMsg, setPushMsg] = useState('')
  const [pushBusy, setPushBusy] = useState(false)
  const refreshPush = async () => {
    setPushState('checking')
    if (!isPushSupported()) {
      setPushState('unsupported')
      setPushMsg('Push notifications are not supported in this browser.')
      return
    }
    if (!isPushConfigured()) {
      setPushState('not-configured')
      setPushMsg('Push not configured — VAPID public key is not set.')
      return
    }
    const sub = await getPushSubscription()
    setPushState(sub ? 'subscribed' : 'supported')
    setPushMsg(sub ? 'This device is subscribed to push notifications.' : 'Push is available — enable it to get notified on this device.')
  }
  useEffect(() => {
    if (section === 'notifications') void refreshPush()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section])
  const handleEnablePush = async () => {
    setPushBusy(true)
    const res = await subscribePush()
    setPushBusy(false)
    if (res.ok) {
      setPushState('subscribed')
      setPushMsg('This device is subscribed to push notifications.')
      pushToast({ title: 'Push notifications enabled', kind: 'success' })
    } else {
      setPushState('failed')
      setPushMsg(res.error ?? 'Push subscription failed.')
      pushToast({ title: 'Push could not be enabled', body: res.error, kind: 'error' })
    }
  }
  const handleDisablePush = async () => {
    setPushBusy(true)
    await unsubscribePush()
    setPushBusy(false)
    setPushState('supported')
    setPushMsg('Push notifications are off on this device.')
    pushToast({ title: 'Push notifications disabled', kind: 'success' })
  }

  useEffect(() => {
    setSection(sectionFromLocation(location.pathname, location.search))
  }, [location.pathname, location.search])

  // Large text applies to the whole app while it is selected.
  useEffect(() => {
    document.documentElement.style.fontSize = state.textSize === 'large' ? '112.5%' : ''
    return () => { document.documentElement.style.fontSize = '' }
  }, [state.textSize])

  const blockedUsers = useMemo(
    () => (me ? me.blocked.map((id) => state.users.find((u) => u.id === id)).filter((u): u is NonNullable<typeof u> => !!u) : []),
    [me, state.users],
  )
  const navPreview = useMemo(() => {
    const keys: NavLabelKey[] = ['home', 'chat', 'workspace', 'business', 'ai', 'settings']
    return keys.map((k) => ({ key: k, label: NAV_LABELS[state.language][k] }))
  }, [state.language])

  if (!me) return null

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwError('')
    if (!currentPw || !newPw) return setPwError('Fill in both your current and new password.')
    if (newPw.length < 8 || !/\d/.test(newPw)) return setPwError('New password must be at least 8 characters and include a number.')
    if (newPw !== confirmPw) return setPwError('New passwords do not match.')
    if (newPw === currentPw) return setPwError('Choose a password different from your current one.')
    setPwBusy(true)
    const res = await changePassword(currentPw, newPw)
    setPwBusy(false)
    if (!res.ok) return setPwError(res.error ?? 'Could not change your password. Check your current password.')
    pushToast({ title: 'Password changed', body: 'Use your new password next time you sign in.', kind: 'success' })
    setCurrentPw('')
    setNewPw('')
    setConfirmPw('')
  }

  const saveAiKey = () => {
    const key = keyInput.trim()
    if (!key) return pushToast({ title: 'Paste your key first', kind: 'error' })
    setAiKey(key)
    setKeyInput('')
    pushToast({ title: 'AI key saved for this session', body: 'It is kept only in this browser session and never saved.', kind: 'success' })
  }

  const handleExport = () => {
    downloadText(`musk-data-${me.username}.json`, exportMyData())
    pushToast({ title: 'Your data is downloading', body: 'A JSON file with your profile, posts, messages and articles.', kind: 'success' })
  }

  const handleVerify = () => {
    if (!verifyInput.trim()) return setVerifyMsg('Enter the 6-digit code sent when you registered.')
    const ok = verifyEmail(me.email, verifyInput.trim())
    setVerifyMsg(ok ? 'Email verified — thank you.' : 'That code does not match. The code is issued when you register; there is no resend in this build yet.')
    if (ok) pushToast({ title: 'Email verified', kind: 'success' })
  }

  // Passkey registration: a real WebAuthn creation attempt when supported.
  // No credential material is stored anywhere by MUSK — the passkey stays
  // in the device's own secure store, and this demo build does not verify
  // passkeys on sign-in yet, so the result is reported honestly.
  const passkeySupported = typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined' && window.isSecureContext
  const handleRegisterPasskey = async () => {
    setPasskeyMsg('')
    if (!passkeySupported) {
      setPasskeyMsg('Passkeys are not supported on this browser/device. Password sign-in and two-step verification above are the available options.')
      return
    }
    setPasskeyBusy(true)
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32))
      const userId = crypto.getRandomValues(new Uint8Array(16))
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'MUSK', id: window.location.hostname },
          user: { id: userId, name: me.email, displayName: me.displayName },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { userVerification: 'preferred' },
          timeout: 60000,
          attestation: 'none',
        },
      })
      if (cred) {
        setPasskeyMsg('Passkey created on this device. No credential data was stored by MUSK — the passkey lives in your device’s secure store. Note: this demo build does not verify passkeys on sign-in yet, so password sign-in is still how you sign in.')
        pushToast({ title: 'Passkey created', kind: 'success' })
      } else {
        setPasskeyMsg('No passkey was created.')
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : 'Error'
      const detail = err instanceof Error && err.message ? `: ${err.message}` : ''
      setPasskeyMsg(
        name === 'NotAllowedError'
          ? 'Passkey creation was cancelled, or this device refused the request. No passkey was created.'
          : `Passkey creation failed (${name}${detail}). No passkey was created.`,
      )
    } finally {
      setPasskeyBusy(false)
    }
  }

  const handleDeleteAccount = () => {
    deleteAccount()
    pushToast({ title: 'Account deleted', kind: 'success' })
    navigate('/auth', { replace: true })
  }

  const goSection = (id: Section) => {
    setSection(id)
    navigate(`/settings${id === 'overview' ? '' : `/${id}`}`, { replace: true })
  }

  const card = (title: string, body: string, children: React.ReactNode) => (
    <Card className="p-5 sm:p-6">
      <h2 className="text-base font-bold">{title}</h2>
      <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">{body}</p>
      <div className="mt-4 space-y-4">{children}</div>
    </Card>
  )

  const row = (title: string, hint: string, control: React.ReactNode) => (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-textgrey dark:text-slate-400">{hint}</p>
      </div>
      {control}
    </div>
  )

  const selectCls = 'rounded-[10px] border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100'

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Settings"
        subtitle="Your account, appearance and privacy — all in one place."
        action={<Btn variant="outline" onClick={() => { logout(); navigate('/auth', { replace: true }) }}><LogOut size={15} /> Sign out</Btn>}
      />

      {/* Horizontally scrollable so no tab label is ever cut off at desktop
          or mobile widths; each tab keeps its full label on one line. */}
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Settings sections">
        {SECTIONS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={section === t.id}
            onClick={() => goSection(t.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${section === t.id ? 'bg-navy-900 text-white shadow-soft dark:bg-royal' : 'border border-border bg-white text-slate-600 hover:bg-mist dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300 dark:hover:bg-navy-800'}`}
          >
            {t.icon} {t.label}
            {t.id === 'blocked' && blockedUsers.length > 0 && <Badge tone="rose" className="!px-1.5">{blockedUsers.length}</Badge>}
          </button>
        ))}
      </div>

      {section === 'overview' && (
        <div className="space-y-4">
          {card('Your account', 'A quick look at your profile and plan.', (
            <>
              {row('Signed in as', `${me.displayName} (@${me.username}) · ${me.email}`, <Btn variant="outline" onClick={() => navigate('/profile')}>View profile</Btn>)}
              {row('Plan', state.plans.find((p) => p.id === state.myPlanId)?.name ?? 'Free', <Btn variant="outline" onClick={() => goSection('billing')}>Manage plan</Btn>)}
              {row('Email verification', me.verified ? 'Your email is verified.' : 'Your email is not verified yet.', <Btn variant="outline" onClick={() => goSection('security')}>{me.verified ? 'Details' : 'Verify email'}</Btn>)}
              {row('Two-step verification', state.settings.twoFactor ? 'On' : 'Off', <Btn variant="outline" onClick={() => goSection('security')}>Manage</Btn>)}
              {row('Devices signed in', `${state.sessions.length} session${state.sessions.length === 1 ? '' : 's'}`, <Btn variant="outline" onClick={() => goSection('devices')}>Review devices</Btn>)}
            </>
          ))}
          {card('Your data', 'Take a copy of your data, or start over with the demo content.', (
            <>
              {row('Export my data', 'Download your profile, posts, messages and articles as JSON.', <Btn variant="outline" onClick={handleExport}><Download size={15} /> Export</Btn>)}
              {row('Reset demo data', 'Restore the starter content and accounts.', <Btn variant="outline" onClick={() => goSection('danger')}>Reset…</Btn>)}
            </>
          ))}
          {card('Connection', 'Where this app gets its data — the live Worker API or local demo data.', (
            <>
              {row('Worker URL', API_BASE_URL || 'Not configured — set VITE_API_URL to use the live API.', <Btn variant="outline" onClick={handleRetest} disabled={retestBusy}>{retestBusy ? 'Testing…' : 'Retest'}</Btn>)}
              <p className="text-sm">
                Status:{' '}
                <span className="font-semibold">
                  {apiStatus === 'live' && 'Live — the Worker answered.'}
                  {apiStatus === 'offline' && 'Offline — API unreachable, showing demo data.'}
                  {apiStatus === 'demo' && 'Demo — no Worker URL configured, demo data is the default.'}
                  {apiStatus === 'unknown' && 'Checking…'}
                </span>
              </p>
              <p className="text-xs text-textgrey dark:text-slate-400">
                {apiStatus === 'offline'
                  ? 'The app keeps working on demo data while the API is unreachable. Retest to try the Worker again.'
                  : apiStatus === 'live'
                    ? 'Reads that the Worker serves come from live data; anything it does not serve yet still uses demo data.'
                    : 'Demo accounts work fully offline.'}
              </p>
            </>
          ))}
        </div>
      )}

      {section === 'appearance' && card('Appearance', 'Choose how MUSK looks for you.', (
        <>
          <div>
            <Label>Theme</Label>
            <div className="flex gap-2" role="radiogroup" aria-label="Theme">
              <Btn variant={state.settings.theme === 'dark' ? 'primary' : 'outline'} onClick={() => setTheme('dark')} aria-pressed={state.settings.theme === 'dark'}>
                <Moon size={15} /> Dark
              </Btn>
              <Btn variant={state.settings.theme === 'light' ? 'primary' : 'outline'} onClick={() => setTheme('light')} aria-pressed={state.settings.theme === 'light'}>
                <Sun size={15} /> Light
              </Btn>
            </div>
            <p className="mt-1.5 text-xs text-textgrey dark:text-slate-400">Dark uses a deep navy background; light is white with navy text.</p>
          </div>
          <div>
            <Label>Accent colour</Label>
            <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Accent colour">
              {ACCENTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={state.settings.accent === a.id}
                  onClick={() => { setAccent(a.id); pushToast({ title: `${a.label} accent selected`, kind: 'success' }) }}
                  className={`flex items-center gap-2 rounded-2xl border-2 px-3 py-2 text-sm font-semibold ${state.settings.accent === a.id ? 'border-royal bg-lightblue dark:bg-navy-800' : 'border-border dark:border-navy-700'}`}
                >
                  <span className="h-5 w-5 rounded-full" style={{ background: a.swatch }} aria-hidden="true" />
                  {a.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label htmlFor="text-size">Text size</Label>
            <select id="text-size" value={state.textSize} onChange={(e) => { setTextSize(e.target.value as 'normal' | 'large'); pushToast({ title: e.target.value === 'large' ? 'Large text on' : 'Normal text on', kind: 'success' }) }} className={selectCls} aria-label="Text size">
              <option value="normal">Normal</option>
              <option value="large">Large</option>
            </select>
            <p className="mt-1.5 text-xs text-textgrey dark:text-slate-400">Large text increases the app font size right away. It also helps screen readers and low-vision readers.</p>
          </div>
          <div>
            <Label htmlFor="language">Language</Label>
            <select id="language" value={state.language} onChange={(e) => { setLanguage(e.target.value as 'en' | 'es' | 'fr'); pushToast({ title: 'Language updated', kind: 'success' }) }} className={selectCls} aria-label="Language">
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
            </select>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-textgrey dark:text-slate-400"><Languages size={13} /> Navigation labels translate with your choice — for example: {navPreview.map((n) => n.label).join(' · ')}.</p>
            <p className="mt-1 text-xs text-textgrey dark:text-slate-400">Note: the sidebar itself is owned by the app shell and does not re-read the language yet, so some labels stay in English until that is wired up. This picker and the preview above already follow your choice.</p>
          </div>
          <div>
            <Label htmlFor="timezone">Timezone</Label>
            <select id="timezone" value={state.timezone} onChange={(e) => { setTimezone(e.target.value); pushToast({ title: 'Timezone updated', kind: 'success' }) }} className={selectCls} aria-label="Timezone">
              {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
            <p className="mt-1.5 text-xs text-textgrey dark:text-slate-400">Used for event times and meeting summaries.</p>
          </div>
        </>
      ))}

      {section === 'privacy' && card('Privacy', 'Control who can see you and reach you.', (
        <>
          {row('Public profile', 'Anyone can view your profile and posts.', <Toggle checked={me.privacy.profilePublic} onChange={(v) => updateProfile({ privacy: { ...me.privacy, profilePublic: v } })} label="Public profile" />)}
          {row('Show online status', 'Let people see when you are online.', <Toggle checked={me.privacy.showOnline} onChange={(v) => updateProfile({ privacy: { ...me.privacy, showOnline: v } })} label="Show online status" />)}
          {row('Show activity', 'Let people see your recent activity.', <Toggle checked={me.privacy.showActivity} onChange={(v) => updateProfile({ privacy: { ...me.privacy, showActivity: v } })} label="Show activity" />)}
          {row('Discoverable', 'Let people find you in search and suggestions.', <Toggle checked={me.privacy.discoverable} onChange={(v) => updateProfile({ privacy: { ...me.privacy, discoverable: v } })} label="Discoverable" />)}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Who can message me</p>
              <p className="text-xs text-textgrey dark:text-slate-400">Choose who can start a conversation with you.</p>
            </div>
            <select aria-label="Who can message me" value={me.privacy.allowMessages} onChange={(e) => updateProfile({ privacy: { ...me.privacy, allowMessages: e.target.value as typeof me.privacy.allowMessages } })} className={selectCls}>
              <option value="everyone">Everyone</option>
              <option value="followers">Followers only</option>
              <option value="none">No one</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Who can mention me</p>
              <p className="text-xs text-textgrey dark:text-slate-400">Choose who can mention you in posts and comments.</p>
            </div>
            <select aria-label="Who can mention me" value={me.privacy.allowMentions} onChange={(e) => updateProfile({ privacy: { ...me.privacy, allowMentions: e.target.value as typeof me.privacy.allowMentions } })} className={selectCls}>
              <option value="everyone">Everyone</option>
              <option value="followers">Followers only</option>
              <option value="none">No one</option>
            </select>
          </div>
          <Btn variant="outline" onClick={() => navigate('/profile')}><UserRound size={15} /> View my profile</Btn>
        </>
      ))}

      {section === 'security' && (
        <div className="space-y-4">
          {card('Change password', 'Pick a strong password you do not use anywhere else.', (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <Label htmlFor="current-pw">Current password</Label>
                <div className="relative">
                  <Input id="current-pw" type={showCurrent ? 'text' : 'password'} autoComplete="current-password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className="pr-11" />
                  <button type="button" aria-label={showCurrent ? 'Hide current password' : 'Show current password'} onClick={() => setShowCurrent((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-700">{showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
              </div>
              <div>
                <Label htmlFor="new-pw">New password</Label>
                <div className="relative">
                  <Input id="new-pw" type={showNew ? 'text' : 'password'} autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className="pr-11" />
                  <button type="button" aria-label={showNew ? 'Hide new password' : 'Show new password'} onClick={() => setShowNew((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-700">{showNew ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
                <p className="mt-1 text-xs text-textgrey dark:text-slate-400">At least 8 characters, with a number.</p>
              </div>
              <div>
                <Label htmlFor="confirm-pw">Confirm new password</Label>
                <Input id="confirm-pw" type="password" autoComplete="new-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
              </div>
              {pwError && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{pwError}</p>}
              <Btn type="submit" disabled={pwBusy}><Lock size={15} /> {pwBusy ? 'Updating…' : 'Update password'}</Btn>
            </form>
          ))}
          {card('Email verification', 'Confirm the email address on your account.', (
            <>
              {me.verified ? (
                <p className="flex items-center gap-2 text-sm font-semibold text-success"><ShieldCheck size={16} /> {me.email} is verified.</p>
              ) : (
                <>
                  <p className="text-sm text-textgrey dark:text-slate-400">{me.email} is not verified yet. Enter the 6-digit code issued when you registered.</p>
                  <div className="flex gap-2">
                    <Input aria-label="Verification code" inputMode="numeric" placeholder="6-digit code" value={verifyInput} onChange={(e) => setVerifyInput(e.target.value)} />
                    <Btn onClick={handleVerify}>Verify</Btn>
                  </div>
                  {verifyMsg && <p role="status" className="text-sm text-textgrey dark:text-slate-400">{verifyMsg}</p>}
                </>
              )}
            </>
          ))}
          {card('Two-step verification', 'Add an extra check when signing in from a new device.', (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Two-step verification</p>
                <p className="text-xs text-textgrey dark:text-slate-400">{state.settings.twoFactor ? 'On — new sign-ins will ask for a second check.' : 'Off'}</p>
              </div>
              <Toggle checked={state.settings.twoFactor} onChange={(v) => { setTwoFactor(v); pushToast({ title: v ? 'Two-step verification on' : 'Two-step verification off', kind: 'success' }) }} label="Two-step verification" />
            </div>
          ))}
          {card('Passkeys', 'Sign in with your device instead of a password.', (
            <>
              <p className="text-sm text-textgrey dark:text-slate-400">
                Create a passkey on this device using your fingerprint, face or device PIN. The passkey stays in your device’s secure store — MUSK never stores any credential material.
              </p>
              <Btn disabled={passkeyBusy} onClick={handleRegisterPasskey}><Fingerprint size={15} /> {passkeyBusy ? 'Waiting for your device…' : 'Create a passkey'}</Btn>
              {passkeyMsg && <p role="status" className="text-sm text-textgrey dark:text-slate-400">{passkeyMsg}</p>}
              {!passkeySupported && <p className="text-xs text-textgrey dark:text-slate-400">Passkeys are not supported on this browser/device.</p>}
              <p className="text-xs text-textgrey dark:text-slate-400">Note: this demo build does not verify passkeys on sign-in yet — password sign-in is still how you sign in. The button above reports the real result of the device request, and never pretends a passkey was created when it was not.</p>
            </>
          ))}
          {card('Login alerts', 'Get told when a new device signs in to your account.', (
            <>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Alert me about new sign-ins</p>
                  <p className="text-xs text-textgrey dark:text-slate-400">A notification is shown when a sign-in happens from a device we have not seen before.</p>
                </div>
                <Toggle checked={loginAlerts} onChange={(v) => { setLoginAlerts(v); pushToast({ title: v ? 'Login alerts on' : 'Login alerts off', kind: 'success' }) }} label="Login alerts" />
              </div>
              <p className="text-xs text-textgrey dark:text-slate-400">Note: this switch is kept for this session only — there is no saved login-alerts setting in the store yet. Suspicious sign-ins: if you see a device or location you do not recognise in Devices, revoke it right away and change your password.</p>
            </>
          ))}
        </div>
      )}

      {section === 'billing' && (
        <div className="space-y-4">
          {(() => {
            const currentPlan = state.plans.find((p) => p.id === state.myPlanId) ?? state.plans[0]
            const aiAllowance = PLAN_AI_CREDITS[currentPlan?.id ?? 'plan-free'] ?? 0
            const myInvoices = state.invoices.filter((i) => i.userId === me.id)
            const isPaid = (currentPlan?.priceMonthly ?? 0) > 0
            return (
              <>
                {card('Your plan', 'Your subscription, from the same plan records the Pricing page and the admin Billing page use.', (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="flex items-center gap-2 text-base font-bold"><CreditCard size={18} className="text-royal" /> {currentPlan?.name ?? 'Free'}</p>
                        <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">
                          {currentPlan?.priceMonthly === 0 ? 'Free forever' : `$${currentPlan?.priceMonthly}/month, cancel anytime`}
                        </p>
                      </div>
                      <Badge tone={isPaid ? 'green' : 'slate'}>{isPaid ? 'Paid plan' : 'Free plan'}</Badge>
                    </div>
                    {(currentPlan?.entitlements?.length ?? 0) > 0 && (
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-textgrey dark:text-slate-400">Your entitlements</p>
                        <ul className="mt-2 space-y-1.5">
                          {currentPlan!.entitlements.map((e) => (
                            <li key={e} className="flex items-start gap-2 text-sm"><Check size={15} className="mt-0.5 shrink-0 text-success" />{e}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="rounded-xl border border-border p-3 dark:border-navy-700">
                      <p className="text-sm font-semibold">AI usage credits</p>
                      <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">
                        {aiAllowance === 0
                          ? 'Your Free plan includes no AI credits — upgrade to Pro for 100 credits a month.'
                          : `${state.aiCreditsUsed} of ${aiAllowance} credits used this month · ${Math.max(0, aiAllowance - state.aiCreditsUsed)} remaining.`}
                      </p>
                      {aiAllowance > 0 && (
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-navy-700" aria-hidden="true">
                          <div className="h-full rounded-full bg-royal" style={{ width: `${Math.min(100, (state.aiCreditsUsed / aiAllowance) * 100)}%` }} />
                        </div>
                      )}
                    </div>
                    <p className="rounded-xl bg-lightblue px-3 py-2 text-xs text-navy-900 dark:bg-navy-800 dark:text-slate-200">
                      Demo billing — no real payment is taken. No card details are ever asked for or stored.
                    </p>
                  </>
                ))}
                {card('Change plan', 'Upgrade or downgrade — the change applies immediately and updates your entitlements.', (
                  <>
                    <div className="space-y-3">
                      {state.plans.map((p) => {
                        const isCurrent = p.id === state.myPlanId
                        return (
                          <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold">{p.name} {isCurrent && <Badge tone="green">Current plan</Badge>}</p>
                              <p className="text-xs text-textgrey dark:text-slate-400">${p.priceMonthly}/month · {p.features.join(' · ')}</p>
                            </div>
                            <Btn
                              variant={isCurrent ? 'secondary' : 'outline'}
                              disabled={isCurrent}
                              className="!py-1.5 text-xs"
                              onClick={() => { selectPlan(p.id); setConfirmCancel(false) }}
                            >
                              {isCurrent ? 'Current plan' : `Switch to ${p.name}`}
                            </Btn>
                          </div>
                        )
                      })}
                    </div>
                    <Btn variant="outline" onClick={() => navigate('/pricing')}>Compare plans on the Pricing page</Btn>
                    <Btn variant="outline" onClick={() => navigate('/premium')}>About Premium (Pro)</Btn>
                  </>
                ))}
                {isPaid && card('Cancel plan', 'Cancelling returns you to the Free plan. Your messages, communities and data stay yours.', (
                  <>
                    {!confirmCancel ? (
                      <Btn variant="danger" onClick={() => setConfirmCancel(true)}>Cancel my plan</Btn>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold">Cancel {currentPlan?.name} and return to Free?</p>
                        <Btn variant="danger" onClick={() => { cancelPlan(); setConfirmCancel(false) }}>Yes, cancel my plan</Btn>
                        <Btn variant="ghost" onClick={() => setConfirmCancel(false)}>Keep my plan</Btn>
                      </div>
                    )}
                  </>
                ))}
                {card('Billing history', 'Invoices from the store — the same records shown in Admin → Billing.', (
                  <>
                    {myInvoices.length === 0 ? (
                      <p className="text-sm text-textgrey dark:text-slate-400">No invoices yet. Choosing a paid plan writes a paid invoice here.</p>
                    ) : (
                      <div className="space-y-2">
                        {myInvoices.map((inv) => {
                          const plan = state.plans.find((p) => p.id === inv.planId)
                          return (
                            <div key={inv.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                              <span className="flex-1 text-sm">{plan?.name ?? inv.planId} · ${inv.amount.toFixed(2)} · {timeAgo(inv.createdAt)}</span>
                              <Badge tone={inv.status === 'paid' ? 'green' : inv.status === 'failed' ? 'rose' : 'slate'}>{inv.status}</Badge>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </>
                ))}
              </>
            )
          })()}
        </div>
      )}

      {section === 'notifications' && (
        <div className="space-y-4">
          {card('Notifications', 'Choose what you want to hear about.', (
            <>
              {NOTIF_LABELS.map((n) => row(n.label, n.hint, <Toggle checked={state.settings.notifications[n.key]} onChange={(v) => setNotifPref(n.key, v)} label={n.label} />))}
              <Btn variant="outline" onClick={() => navigate('/notifications')}>View all notifications</Btn>
            </>
          ))}
          {card('Quiet hours', 'Pause notifications during hours you choose.', (
            <>
              {row('Quiet hours', 'When on, notifications stay silent between the hours below.', <Toggle checked={state.quietHours.enabled} onChange={(v) => setQuietHours({ enabled: v })} label="Quiet hours" />)}
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <Label htmlFor="qh-start">From</Label>
                  <Input id="qh-start" type="time" value={state.quietHours.start} onChange={(e) => setQuietHours({ start: e.target.value })} className="w-auto" />
                </div>
                <div>
                  <Label htmlFor="qh-end">To</Label>
                  <Input id="qh-end" type="time" value={state.quietHours.end} onChange={(e) => setQuietHours({ end: e.target.value })} className="w-auto" />
                </div>
              </div>
            </>
          ))}
          {card('Muted categories', 'Mute a whole category of notifications. Tap again to unmute.', (
            <>
              <div className="flex flex-wrap gap-2">
                {MUTE_CATEGORIES.map((cat) => {
                  const muted = state.mutedCategories.includes(cat)
                  return (
                    <button key={cat} type="button" aria-pressed={muted} onClick={() => toggleMutedCategory(cat)} className={`rounded-full border px-3 py-1.5 text-sm font-semibold capitalize ${muted ? 'border-royal bg-lightblue text-royal dark:bg-navy-800' : 'border-border bg-white text-slate-600 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300'}`}>
                      {cat} {muted ? '· muted' : ''}
                    </button>
                  )
                })}
              </div>
              {state.mutedCategories.length > 0 && <p className="text-xs text-textgrey dark:text-slate-400">Muted now: {state.mutedCategories.join(', ')}</p>}
            </>
          ))}
          {card('Push notifications', 'Get notified on this device even when MUSK is closed.', (
            <>
              <p className="text-sm text-textgrey dark:text-slate-400">
                {pushState === 'checking' ? 'Checking push support…' : pushMsg}
              </p>
              {pushState === 'subscribed' ? (
                <Btn variant="outline" onClick={handleDisablePush} disabled={pushBusy}>{pushBusy ? 'Disabling…' : 'Disable push'}</Btn>
              ) : (
                <Btn onClick={handleEnablePush} disabled={pushBusy || pushState === 'checking' || pushState === 'unsupported' || pushState === 'not-configured'}>
                  {pushBusy ? 'Enabling…' : 'Enable push'}
                </Btn>
              )}
              {pushState === 'not-configured' && (
                <p className="text-xs text-textgrey dark:text-slate-400">Push is not configured yet — the app needs a VAPID public key (VITE_VAPID_PUBLIC_KEY) before this device can subscribe.</p>
              )}
              {pushState === 'unsupported' && (
                <p className="text-xs text-textgrey dark:text-slate-400">This browser does not support Web Push. In-app notifications above still work.</p>
              )}
              {pushState === 'failed' && (
                <p className="text-xs text-textgrey dark:text-slate-400">The last attempt failed — see the message above for the reason, then try again.</p>
              )}
            </>
          ))}
        </div>
      )}

      {section === 'devices' && card('Signed-in sessions', 'Devices currently signed in to your account. Revoke any you do not recognise.', (
        <>
          {state.sessions.length === 0 && <p className="text-sm text-textgrey dark:text-slate-400">No sessions to show.</p>}
          {state.sessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{s.device} {s.current && <Badge tone="green">This device</Badge>}</p>
                <p className="text-xs text-textgrey dark:text-slate-400">{s.location} · {s.ip} · {timeAgo(s.startedAt)}</p>
              </div>
              <Btn
                variant="outline"
                className="!py-1.5 text-xs"
                disabled={s.current}
                title={s.current ? 'You cannot revoke the session you are using — sign out instead.' : `Revoke the session on ${s.device}`}
                onClick={() => { revokeSession(s.id); pushToast({ title: 'Session revoked', kind: 'success' }) }}
              >
                {s.current ? 'This device — cannot revoke' : 'Revoke'}
              </Btn>
            </div>
          ))}
          <p className="text-xs text-textgrey dark:text-slate-400">Your current session cannot revoke itself — use “Sign out” at the top of Settings to end it. If a device looks unfamiliar, revoke it and change your password in Security.</p>
        </>
      ))}

      {section === 'blocked' && card('Blocked & muted accounts', 'Blocked people cannot follow you, message you or see your posts.', (
        <>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select aria-label="Choose someone to block" value={blockPick} onChange={(e) => setBlockPick(e.target.value)} className={`${selectCls} flex-1`}>
              <option value="">Choose someone to block…</option>
              {state.users.filter((u) => u.id !== me.id && !me.blocked.includes(u.id)).map((u) => (
                <option key={u.id} value={u.id}>{u.displayName} (@{u.username})</option>
              ))}
            </select>
            <Btn variant="danger" disabled={!blockPick} onClick={() => { blockUser(blockPick); setBlockPick(''); pushToast({ title: 'User blocked', kind: 'success' }) }}>Block</Btn>
          </div>
          {blockedUsers.length === 0 && <p className="text-sm text-textgrey dark:text-slate-400">You have not blocked anyone.</p>}
          {blockedUsers.map((u) => (
            <div key={u.id} className="flex items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{u.displayName}</p>
                <p className="text-xs text-textgrey dark:text-slate-400">@{u.username}</p>
              </div>
              <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => { unblockUser(u.id); pushToast({ title: `You unblocked @${u.username}`, kind: 'success' }) }}>Unblock</Btn>
            </div>
          ))}
          {state.mutedCategories.length > 0 && <p className="text-sm text-textgrey dark:text-slate-400">Muted notification categories: {state.mutedCategories.join(', ')} — manage them in Notifications.</p>}
        </>
      ))}

      {section === 'ai' && card('AI key', 'Connect your own AI key to power the assistant and writing tools.', (
        <>
          <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
            Your key is kept only in this browser session, never saved.
          </p>
          {aiKey ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success/30 bg-success/5 p-3">
              <p className="text-sm"><span className="font-semibold">Key connected</span> <span className="font-mono text-xs text-slate-500">••••••••{aiKey.slice(-4)}</span></p>
              <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => { setAiKey(''); pushToast({ title: 'AI key removed', kind: 'success' }) }}>Remove key</Btn>
            </div>
          ) : (
            <p className="text-sm text-textgrey dark:text-slate-400">No key connected yet.</p>
          )}
          <div>
            <Label htmlFor="ai-key">OpenRouter key</Label>
            <div className="relative">
              <Input id="ai-key" type={showKey ? 'text' : 'password'} autoComplete="off" placeholder="sk-or-v1-…" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} className="pr-11" />
              <button type="button" aria-label={showKey ? 'Hide key' : 'Show key'} onClick={() => setShowKey((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-700">{showKey ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
          </div>
          <Btn onClick={saveAiKey}><KeyRound size={15} /> Save key for this session</Btn>
          <p className="text-xs text-textgrey dark:text-slate-400">Models are managed in the admin portal. Current default model: <span className="font-semibold text-slate-700 dark:text-slate-200">{state.ai.defaultModel}</span></p>
        </>
      ))}

      {section === 'accessibility' && card('Accessibility', 'MUSK is built to be usable by everyone, including with a keyboard or a screen reader.', (
        <>
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <p><span className="font-semibold text-slate-900 dark:text-white">Keyboard navigation.</span> Every button, link and form field can be reached with Tab, and activated with Enter or Space. Dialogs trap focus until you close them, and Escape closes them.</p>
            <p><span className="font-semibold text-slate-900 dark:text-white">Screen readers.</span> Buttons, switches and form fields carry text labels, and errors are announced with live regions. Images have text descriptions where they carry meaning.</p>
            <p><span className="font-semibold text-slate-900 dark:text-white">Contrast.</span> Body text uses navy on white (light theme) and light grey on deep navy (dark theme), meeting standard contrast. The royal-blue accent is used for links and actions, never for small body text alone.</p>
            <p><span className="font-semibold text-slate-900 dark:text-white">Reduced motion.</span> If your device asks for reduced motion, animations and transitions are shortened to almost nothing automatically.</p>
            <p><span className="font-semibold text-slate-900 dark:text-white">Text size.</span> Choose Large in Appearance to increase the app font size. Your browser zoom also works.</p>
          </div>
          <div>
            <Label htmlFor="a11y-text-size">Text size</Label>
            <select id="a11y-text-size" value={state.textSize} onChange={(e) => setTextSize(e.target.value as 'normal' | 'large')} className={selectCls} aria-label="Text size">
              <option value="normal">Normal</option>
              <option value="large">Large</option>
            </select>
          </div>
        </>
      ))}

      {section === 'danger' && (
        <div className="space-y-4">
          {card('Export my data', 'Download a copy of your data before you make any big change.', (
            <Btn variant="outline" onClick={handleExport}><Download size={15} /> Download my data (JSON)</Btn>
          ))}
          {card('Reset demo data', 'Restore the starter content and accounts. Your own created account will be removed.', (
            <>
              {!confirmReset ? (
                <Btn variant="outline" onClick={() => setConfirmReset(true)}>Reset demo data</Btn>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">Are you sure? This cannot be undone.</p>
                  <Btn variant="danger" onClick={() => { resetDemoData(); pushToast({ title: 'Demo data restored', kind: 'success' }); navigate('/', { replace: true }) }}>Yes, reset everything</Btn>
                  <Btn variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Btn>
                </div>
              )}
            </>
          ))}
          <Card className="border-rose-300 p-5 sm:p-6 dark:border-rose-900">
            <h2 className="text-base font-bold text-rose-600 dark:text-rose-400">Delete account</h2>
            <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">Permanently delete your account, posts and messages. This cannot be undone.</p>
            <Btn variant="danger" className="mt-4" onClick={() => { setDeleteConfirm(''); setDeleteOpen(true) }}><Trash2 size={15} /> Delete my account</Btn>
          </Card>
        </div>
      )}

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete your account?">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          This permanently deletes your account, posts and messages. To confirm, type <span className="font-mono font-bold">DELETE</span> below.
        </p>
        <div className="mt-4">
          <Label htmlFor="delete-confirm">Type DELETE to confirm</Label>
          <Input id="delete-confirm" placeholder="DELETE" value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setDeleteOpen(false)}>Cancel</Btn>
          <Btn variant="danger" disabled={deleteConfirm.trim() !== 'DELETE'} onClick={handleDeleteAccount}><Trash2 size={15} /> Delete account</Btn>
        </div>
      </Modal>
    </div>
  )
}
