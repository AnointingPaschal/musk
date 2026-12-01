import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Eye, EyeOff, KeyRound, Lock, LogOut, Moon, Palette, ShieldAlert, ShieldCheck, Sun, Trash2, UserRound } from 'lucide-react'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import { Badge, Btn, Card, Input, Label, Modal, PageHeader, Toggle } from '../components/ui'
import type { NotificationPrefs } from '../lib/types'

const ACCENTS: { id: 'violet' | 'cyan' | 'rose'; label: string; swatch: string }[] = [
  { id: 'violet', label: 'Violet', swatch: '#7857FF' },
  { id: 'cyan', label: 'Cyan', swatch: '#36D6E7' },
  { id: 'rose', label: 'Rose', swatch: '#F43F5E' },
]

const NOTIF_LABELS: { key: keyof NotificationPrefs; label: string; hint: string }[] = [
  { key: 'likes', label: 'Likes', hint: 'When someone likes your post' },
  { key: 'follows', label: 'New followers', hint: 'When someone follows you' },
  { key: 'messages', label: 'Messages', hint: 'When you get a new message' },
  { key: 'mentions', label: 'Mentions', hint: 'When someone mentions you' },
  { key: 'announcements', label: 'Announcements', hint: 'News and updates from MUSK' },
  { key: 'live', label: 'Live rooms', hint: 'When a room you follow goes live' },
]

type Tab = 'appearance' | 'privacy' | 'security' | 'notifications' | 'blocked' | 'ai' | 'danger'

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'appearance', label: 'Appearance', icon: <Palette size={15} /> },
  { id: 'privacy', label: 'Privacy', icon: <Eye size={15} /> },
  { id: 'security', label: 'Security', icon: <ShieldCheck size={15} /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell size={15} /> },
  { id: 'blocked', label: 'Blocked', icon: <BanIcon /> },
  { id: 'ai', label: 'AI key', icon: <KeyRound size={15} /> },
  { id: 'danger', label: 'Danger zone', icon: <ShieldAlert size={15} /> },
]

function BanIcon() {
  return <span className="inline-flex h-[15px] w-[15px] items-center justify-center rounded-full border-2 border-current text-[9px] font-bold leading-none">/</span>
}

export default function SettingsPage() {
  const { state, me, setTheme, setAccent, updateProfile, changePassword, setTwoFactor, revokeSession, setNotifPref, unblockUser, aiKey, setAiKey, resetDemoData, deleteAccount, logout, pushToast } = useStore()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('appearance')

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

  if (!me) return null
  const blockedUsers = me.blocked.map((id) => state.users.find((u) => u.id === id)).filter((u): u is NonNullable<typeof u> => !!u)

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

  const handleDeleteAccount = () => {
    deleteAccount()
    pushToast({ title: 'Account deleted', kind: 'success' })
    navigate('/auth', { replace: true })
  }

  const section = (title: string, body: string, children: React.ReactNode) => (
    <Card className="p-5 sm:p-6">
      <h2 className="font-display text-base font-bold">{title}</h2>
      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{body}</p>
      <div className="mt-4 space-y-4">{children}</div>
    </Card>
  )

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Settings"
        subtitle="Your account, appearance and privacy — all in one place."
        action={<Btn variant="outline" onClick={() => { logout(); navigate('/auth', { replace: true }) }}><LogOut size={15} /> Sign out</Btn>}
      />

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Settings sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${tab === t.id ? 'gradient-bg text-white shadow-soft' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 dark:bg-navy-900 dark:text-slate-300 dark:border-navy-700 dark:hover:bg-navy-800'}`}
          >
            {t.icon} {t.label}
            {t.id === 'blocked' && blockedUsers.length > 0 && <Badge tone="rose" className="!px-1.5">{blockedUsers.length}</Badge>}
          </button>
        ))}
      </div>

      {tab === 'appearance' && section('Appearance', 'Choose how MUSK looks for you.', (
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
                  className={`flex items-center gap-2 rounded-2xl border-2 px-3 py-2 text-sm font-semibold ${state.settings.accent === a.id ? 'border-violet dark:border-cyanx bg-violet/5 dark:bg-cyan-500/5' : 'border-slate-200 dark:border-navy-700'}`}
                >
                  <span className="h-5 w-5 rounded-full" style={{ background: a.swatch }} aria-hidden="true" />
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </>
      ))}

      {tab === 'privacy' && section('Privacy', 'Control who can see you and reach you.', (
        <>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Public profile</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Anyone can view your profile and posts.</p>
            </div>
            <Toggle checked={me.privacy.profilePublic} onChange={(v) => updateProfile({ privacy: { ...me.privacy, profilePublic: v } })} label="Public profile" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Show online status</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Let people see when you are online.</p>
            </div>
            <Toggle checked={me.privacy.showOnline} onChange={(v) => updateProfile({ privacy: { ...me.privacy, showOnline: v } })} label="Show online status" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Who can message me</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Choose who can start a conversation with you.</p>
            </div>
            <select
              aria-label="Who can message me"
              value={me.privacy.allowMessages}
              onChange={(e) => updateProfile({ privacy: { ...me.privacy, allowMessages: e.target.value as typeof me.privacy.allowMessages } })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-600 dark:bg-navy-800"
            >
              <option value="everyone">Everyone</option>
              <option value="followers">Followers only</option>
              <option value="none">No one</option>
            </select>
          </div>
          <Btn variant="outline" onClick={() => navigate('/profile')}><UserRound size={15} /> View my profile</Btn>
        </>
      ))}

      {tab === 'security' && (
        <div className="space-y-4">
          {section('Change password', 'Pick a strong password you do not use anywhere else.', (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <Label htmlFor="current-pw">Current password</Label>
                <div className="relative">
                  <Input id="current-pw" type={showCurrent ? 'text' : 'password'} autoComplete="current-password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className="pr-11" />
                  <button type="button" aria-label={showCurrent ? 'Hide current password' : 'Show current password'} onClick={() => setShowCurrent((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700">{showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
              </div>
              <div>
                <Label htmlFor="new-pw">New password</Label>
                <div className="relative">
                  <Input id="new-pw" type={showNew ? 'text' : 'password'} autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className="pr-11" />
                  <button type="button" aria-label={showNew ? 'Hide new password' : 'Show new password'} onClick={() => setShowNew((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700">{showNew ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">At least 8 characters, with a number.</p>
              </div>
              <div>
                <Label htmlFor="confirm-pw">Confirm new password</Label>
                <Input id="confirm-pw" type="password" autoComplete="new-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
              </div>
              {pwError && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{pwError}</p>}
              <Btn type="submit" disabled={pwBusy}><Lock size={15} /> {pwBusy ? 'Updating…' : 'Update password'}</Btn>
            </form>
          ))}
          {section('Two-step verification', 'Add an extra check when signing in from a new device.', (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Two-step verification</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{state.settings.twoFactor ? 'On — new sign-ins will ask for a second check.' : 'Off'}</p>
              </div>
              <Toggle checked={state.settings.twoFactor} onChange={(v) => { setTwoFactor(v); pushToast({ title: v ? 'Two-step verification on' : 'Two-step verification off', kind: 'success' }) }} label="Two-step verification" />
            </div>
          ))}
          {section('Signed-in sessions', 'Devices currently signed in to your account.', (
            <>
              {state.sessions.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No sessions to show.</p>}
              {state.sessions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-100 p-3 dark:border-navy-700">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{s.device} {s.current && <Badge tone="green">This device</Badge>}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{s.location} · {s.ip} · {timeAgo(s.startedAt)}</p>
                  </div>
                  {!s.current && (
                    <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => { revokeSession(s.id); pushToast({ title: 'Session revoked', kind: 'success' }) }}>Revoke</Btn>
                  )}
                </div>
              ))}
            </>
          ))}
        </div>
      )}

      {tab === 'notifications' && section('Notifications', 'Choose what you want to hear about.', (
        <>
          {NOTIF_LABELS.map((n) => (
            <div key={n.key} className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{n.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{n.hint}</p>
              </div>
              <Toggle checked={state.settings.notifications[n.key]} onChange={(v) => setNotifPref(n.key, v)} label={n.label} />
            </div>
          ))}
        </>
      ))}

      {tab === 'blocked' && section('Blocked accounts', 'Blocked people cannot follow you, message you or see your posts.', (
        <>
          {blockedUsers.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">You have not blocked anyone.</p>}
          {blockedUsers.map((u) => (
            <div key={u.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3 dark:border-navy-700">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{u.displayName}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">@{u.username}</p>
              </div>
              <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => { unblockUser(u.id); pushToast({ title: `You unblocked @${u.username}`, kind: 'success' }) }}>Unblock</Btn>
            </div>
          ))}
        </>
      ))}

      {tab === 'ai' && section('AI key', 'Connect your own AI key to power the assistant and writing tools.', (
        <>
          <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
            Your key is kept only in this browser session, never saved.
          </p>
          {aiKey ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-3">
              <p className="text-sm"><span className="font-semibold">Key connected</span> <span className="font-mono text-xs text-slate-500">••••••••{aiKey.slice(-4)}</span></p>
              <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => { setAiKey(''); pushToast({ title: 'AI key removed', kind: 'success' }) }}>Remove key</Btn>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">No key connected yet.</p>
          )}
          <div>
            <Label htmlFor="ai-key">OpenRouter key</Label>
            <div className="relative">
              <Input id="ai-key" type={showKey ? 'text' : 'password'} autoComplete="off" placeholder="sk-or-v1-…" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} className="pr-11" />
              <button type="button" aria-label={showKey ? 'Hide key' : 'Show key'} onClick={() => setShowKey((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700">{showKey ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
          </div>
          <Btn onClick={saveAiKey}><KeyRound size={15} /> Save key for this session</Btn>
        </>
      ))}

      {tab === 'danger' && (
        <div className="space-y-4">
          {section('Reset demo data', 'Restore the starter content and accounts. Your own created account will be removed.', (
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
            <h2 className="font-display text-base font-bold text-rose-600 dark:text-rose-400">Delete account</h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Permanently delete your account, posts and messages. This cannot be undone.</p>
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
