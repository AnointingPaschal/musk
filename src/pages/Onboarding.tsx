import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Globe, Lock, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { Avatar, Btn, Card, Input, Label, Logo, Textarea, Toggle } from '../components/ui'

const AVATAR_COLORS = ['#142B4A', '#2864DC', '#64748B', '#1E3A5F', '#3B5B7A', '#0B1020']
const INTERESTS = ['Design', 'Photography', 'Startups', 'Music', 'AI', 'Writing', 'Sports', 'Tech']

const STEPS = ['Your profile', 'About you', 'Find your people', 'Privacy']

export default function OnboardingPage() {
  const { me, state, updateProfile, completeOnboarding, joinCommunity, pushToast } = useStore()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [displayName, setDisplayName] = useState(me?.displayName ?? '')
  const [avatarColor, setAvatarColor] = useState(me?.avatarColor ?? '#142B4A')
  const [bio, setBio] = useState(me?.bio ?? '')
  const [interests, setInterests] = useState<string[]>(me?.interests ?? [])
  const [profilePublic, setProfilePublic] = useState(me?.privacy.profilePublic ?? true)
  const [allowMessages, setAllowMessages] = useState(me?.privacy.allowMessages ?? 'everyone')

  if (!me) return <Navigate to="/login" replace />
  if (me.onboardingComplete) return <Navigate to="/home" replace />

  const finish = () => {
    completeOnboarding({
      displayName: displayName.trim() || me.displayName,
      avatarColor,
      bio: bio.trim(),
      interests,
      privacy: { ...me.privacy, profilePublic, allowMessages },
    })
    pushToast({ title: 'Welcome to MUSK', body: 'Your profile is set up — start exploring.', kind: 'success' })
    navigate('/home', { replace: true })
  }

  const skip = () => {
    completeOnboarding({})
    navigate('/home', { replace: true })
  }

  const toggleInterest = (interest: string) =>
    setInterests((prev) => (prev.includes(interest) ? prev.filter((x) => x !== interest) : [...prev, interest]))

  const previewUser = { ...me, displayName: displayName.trim() || me.displayName, avatarColor, bio }

  return (
    <div className="flex min-h-screen flex-col bg-mist dark:bg-navy-950">
      <header className="border-b border-border bg-white px-4 py-3 dark:border-navy-700 dark:bg-navy-950">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Link to="/" aria-label="MUSK home"><Logo /></Link>
          <button type="button" onClick={skip} className="text-sm font-semibold text-royal hover:underline">Skip setup</button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal">Welcome to MUSK</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">Set up your profile</h1>
        <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Four quick steps — you can skip any of them and change everything later in Settings.</p>

        {/* Stepper */}
        <ol className="mt-6 flex items-center gap-2" aria-label="Onboarding progress">
          {STEPS.map((label, i) => (
            <li key={label} className="flex flex-1 items-center gap-2">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i < step ? 'bg-royal text-white' : i === step ? 'bg-navy-900 text-white dark:bg-royal' : 'bg-slate-200 text-slate-500 dark:bg-navy-700 dark:text-slate-300'}`}>
                {i < step ? <Check size={14} /> : i + 1}
              </span>
              <span className={`hidden text-xs font-semibold sm:block ${i === step ? 'text-navy-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}>{label}</span>
              {i < STEPS.length - 1 && <span className="h-px flex-1 bg-border dark:bg-navy-700" aria-hidden="true" />}
            </li>
          ))}
        </ol>

        <Card className="mt-6 p-6 sm:p-8">
          {step === 0 && (
            <div>
              <h2 className="text-lg font-bold">Your profile</h2>
              <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">Pick a colour for your avatar and confirm how your name appears.</p>
              <div className="mt-5 flex items-center gap-4">
                <Avatar user={previewUser} size={64} />
                <div>
                  <p className="text-base font-bold">{previewUser.displayName}</p>
                  <p className="text-sm text-textgrey dark:text-slate-400">@{me.username}</p>
                </div>
              </div>
              <div className="mt-5">
                <Label>Avatar colour</Label>
                <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Avatar colour">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={avatarColor === c}
                      aria-label={`Avatar colour ${c}`}
                      onClick={() => setAvatarColor(c)}
                      className={`h-10 w-10 rounded-full border-2 transition-all ${avatarColor === c ? 'scale-110 border-royal ring-2 ring-royal/30' : 'border-transparent'}`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="mt-5">
                <Label htmlFor="ob-name">Display name</Label>
                <Input id="ob-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your name" />
              </div>
            </div>
          )}

          {step === 1 && (
            <div>
              <h2 className="text-lg font-bold">About you</h2>
              <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">A short bio helps people know who you are. You can leave it blank.</p>
              <div className="mt-5">
                <Label htmlFor="ob-bio">Bio</Label>
                <Textarea id="ob-bio" rows={4} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="e.g. Product designer · building things that connect people." maxLength={160} />
                <p className="mt-1 text-right text-xs text-slate-400">{bio.length}/160</p>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-lg font-bold">Find your people</h2>
              <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">Pick a few interests and join communities you like — joining here really joins them.</p>
              <div className="mt-5">
                <Label>Interests</Label>
                <div className="flex flex-wrap gap-2">
                  {INTERESTS.map((interest) => {
                    const active = interests.includes(interest)
                    return (
                      <button
                        key={interest}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleInterest(interest)}
                        className={`rounded-full border px-3.5 py-2 text-sm font-semibold ${active ? 'border-royal bg-lightblue text-royal dark:bg-navy-800' : 'border-border bg-white text-slate-600 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300'}`}
                      >
                        {interest}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="mt-6">
                <Label>Communities to follow</Label>
                <div className="mt-2 space-y-2">
                  {state.communities.map((c) => {
                    const joined = c.members.some((m) => m.userId === me.id)
                    return (
                      <div key={c.id} className="flex items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lightblue text-royal dark:bg-navy-800"><Users size={18} /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{c.name}</p>
                          <p className="truncate text-xs text-textgrey dark:text-slate-400">{c.category} · {c.members.length} members</p>
                        </div>
                        <Btn
                          variant={joined ? 'secondary' : 'outline'}
                          className="!py-1.5 text-xs"
                          onClick={() => {
                            if (!joined) {
                              joinCommunity(c.id)
                              pushToast({ title: `Joined ${c.name}`, kind: 'success' })
                            }
                          }}
                          disabled={joined}
                        >
                          {joined ? 'Joined' : 'Join'}
                        </Btn>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="text-lg font-bold">Privacy</h2>
              <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">Choose who can see your profile and message you. You can change this anytime in Settings → Privacy.</p>
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold"><Globe size={15} className="text-royal" /> Public profile</p>
                    <p className="text-xs text-textgrey dark:text-slate-400">Anyone can view your profile and posts. Off means only people you approve can follow you.</p>
                  </div>
                  <Toggle checked={profilePublic} onChange={setProfilePublic} label="Public profile" />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold"><Lock size={15} className="text-royal" /> Who can message me</p>
                    <p className="text-xs text-textgrey dark:text-slate-400">Choose who can start a conversation with you.</p>
                  </div>
                  <select
                    aria-label="Who can message me"
                    value={allowMessages}
                    onChange={(e) => setAllowMessages(e.target.value as typeof allowMessages)}
                    className="rounded-[10px] border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100"
                  >
                    <option value="everyone">Everyone</option>
                    <option value="followers">Followers only</option>
                    <option value="none">No one</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 flex items-center justify-between gap-3">
            <Btn variant="ghost" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
              <ArrowLeft size={16} /> Back
            </Btn>
            {step < STEPS.length - 1 ? (
              <Btn onClick={() => {
                if (step === 0) updateProfile({ displayName: displayName.trim() || me.displayName, avatarColor })
                if (step === 1) updateProfile({ bio: bio.trim(), interests })
                setStep((s) => s + 1)
              }}>
                Continue <ArrowRight size={16} />
              </Btn>
            ) : (
              <Btn onClick={finish}><Check size={16} /> Finish setup</Btn>
            )}
          </div>
        </Card>

        <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
          Step {step + 1} of {STEPS.length} · <button type="button" onClick={skip} className="font-semibold text-royal hover:underline">Skip setup</button> — you can finish this later from your profile.
        </p>
      </main>
    </div>
  )
}
