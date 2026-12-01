import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Accessibility, Bell, Download, Eye, EyeOff, KeyRound, Languages, Lock, LogOut, Moon, Palette, ShieldAlert, ShieldCheck, Smartphone, Sun, Trash2, UserRound } from 'lucide-react'
import { useStore } from '../lib/store'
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

type Section = 'overview' | 'appearance' | 'privacy' | 'security' | 'notifications' | 'devices' | 'blocked' | 'ai' | 'accessibility' | 'danger'

const SECTIONS: { id: Section; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <UserRound size={15} /> },
  { id: 'appearance', label: 'Appearance', icon: <Palette size={15} /> },
  { id: 'privacy', label: 'Privacy', icon: <Eye size={15} /> },
  { id: 'security', label: 'Security', icon: <ShieldCheck size={15} /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell size={15} /> },
  { id: 'devices', label: 'Devices', icon: <Smartphone size={15} /> },
  { id: 'blocked', label: 'Blocked', icon: <BanIcon /> },
  { id: 'ai', label: 'AI key', icon: <KeyRound size={15} /> },
  { id: 'accessibility', label: 'Accessibility', icon: <Accessibility size={15} /> },
  { id: 'danger', label: 'Danger zone', icon: <ShieldAlert size={15} /> },
]

function BanIcon() {
  return <span className="inline-flex h-[15px] w-[15px] items-center justify-center rounded-full border-2 border-current text-[9px] font-bold leading-none">/</span>
}

function sectionFromLocation(pathname: string, search: string): Section {
  const fromPath = pathname.replace(/^\/settings\/?/, '').split('/')[0]
  const ids = SECTIONS.map((s) => s.id)
  if (ids.includes(fromPath as Section)) return fromPath as Section
  const q = new URLSearchParams(search).get('section')
  if (q && ids.includes(q as Section)) return q as Section
  return 'overview'
}

export default function SettingsPage() {
  const { state, me, setTheme, setAccent, setLanguage, setTextSize, setTimezone, setQuietHours, toggleMutedCategory, updateProfile, changePassword, verifyEmail, setTwoFactor, revokeSession, setNotifPref, unblockUser, blockUser, aiKey, setAiKey, resetDemoData, deleteAccount, logout, exportMyData, pushToast } = useStore()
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
  // No store setting exists for login alerts yet — kept for this session only.
  const [loginAlerts, setLoginAlerts] = useState(true)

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

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Settings sections">
        {SECTIONS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={section === t.id}
            onClick={() => goSection(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${section === t.id ? 'bg-navy-900 text-white shadow-soft dark:bg-royal' : 'border border-border bg-white text-slate-600 hover:bg-mist dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300 dark:hover:bg-navy-800'}`}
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
              {row('Plan', state.plans.find((p) => p.id === state.myPlanId)?.name ?? 'Free', <Btn variant="outline" onClick={() => navigate('/settings?section=appearance')}>Change appearance</Btn>)}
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
            <p className="text-sm text-textgrey dark:text-slate-400">Passkeys are not enabled in this build. Password sign-in and two-step verification above are the available options.</p>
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
              {!s.current && (
                <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => { revokeSession(s.id); pushToast({ title: 'Session revoked', kind: 'success' }) }}>Revoke</Btn>
              )}
            </div>
          ))}
          <p className="text-xs text-textgrey dark:text-slate-400">If a device looks unfamiliar, revoke it and change your password in Security.</p>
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
