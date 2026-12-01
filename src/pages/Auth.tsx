import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Check, Eye, EyeOff, Fingerprint, KeyRound, LogIn, Mail, MailCheck, ShieldCheck, Sparkles, UserPlus } from 'lucide-react'
import { useStore } from '../lib/store'
import { isValidEmail, passwordStrength } from '../lib/utils'
import { Btn, Card, Input, Label, Logo } from '../components/ui'

type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'verify'

function modeFromPath(pathname: string): Mode {
  if (pathname === '/register') return 'register'
  if (pathname === '/forgot-password') return 'forgot'
  return 'login'
}

export default function AuthPage() {
  const { me, state, login, register, requestPasswordReset, resetPassword, verifyEmail, pushToast } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState<Mode>(() => modeFromPath(location.pathname))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [verifyCode, setVerifyCode] = useState('')
  const [enteredCode, setEnteredCode] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [enteredResetCode, setEnteredResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle')
  const [passkeyMsg, setPasskeyMsg] = useState('')
  const [passkeyBusy, setPasskeyBusy] = useState(false)

  // The page renders correctly at /auth, /login, /register and
  // /forgot-password: the path picks the starting form.
  useEffect(() => {
    setMode(modeFromPath(location.pathname))
    setError('')
  }, [location.pathname])

  useEffect(() => {
    if (me) {
      // Do not redirect while registering/verifying — the new account goes
      // to onboarding after verification instead.
      if (mode === 'verify' || mode === 'register') return
      navigate(me.onboardingComplete ? '/' : '/onboarding', { replace: true })
    }
  }, [me, mode, navigate])

  const strength = useMemo(() => passwordStrength(password), [password])
  const usernameValid = username.trim().length >= 3 && username.trim().length <= 20 && /^[a-zA-Z0-9_]+$/.test(username.trim())
  const passwordValid = password.length >= 8 && /\d/.test(password)

  // Live username availability, debounced ~300ms against the store's users.
  const usernameTaken = useMemo(
    () => usernameValid && state.users.some((u) => u.username === username.trim().toLowerCase()),
    [username, usernameValid, state.users],
  )
  useEffect(() => {
    if (!usernameValid) { setUsernameStatus('idle'); return }
    setUsernameStatus('checking')
    const t = window.setTimeout(() => setUsernameStatus(usernameTaken ? 'taken' : 'available'), 300)
    return () => window.clearTimeout(t)
  }, [username, usernameValid, usernameTaken])

  // Passkeys: real WebAuthn attempt only when the browser/device supports it.
  // No credential material is ever stored — this is a sign-in attempt, not a
  // registration, and the demo build has no server to verify a passkey.
  const passkeySupported = typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined' && window.isSecureContext
  const handlePasskeyLogin = async () => {
    setPasskeyMsg('')
    if (!passkeySupported) {
      setPasskeyMsg('Passkeys are not supported on this browser/device. Sign in with your password instead.')
      return
    }
    setPasskeyBusy(true)
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32))
      const cred = await navigator.credentials.get({
        publicKey: { challenge, rpId: window.location.hostname, userVerification: 'preferred', timeout: 60000 },
      })
      if (cred) {
        setPasskeyMsg('A passkey was presented, but this demo build has no server to verify it, so passkey sign-in cannot be completed here. Please sign in with your password instead.')
      } else {
        setPasskeyMsg('No passkey was presented.')
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : 'Error'
      setPasskeyMsg(
        name === 'NotAllowedError'
          ? 'No passkey was found on this device, or the request was cancelled. Please sign in with your password instead.'
          : `Passkey sign-in failed (${name}). Please sign in with your password instead.`,
      )
    } finally {
      setPasskeyBusy(false)
    }
  }

  const fillDemo = (which: 'user' | 'admin') => {
    if (which === 'user') {
      setEmail('demo@musk.app')
      setPassword('Demo1234!')
    } else {
      setEmail('admin@musk.app')
      setPassword('Admin1234!')
    }
    setError('')
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!isValidEmail(email)) return setError('Enter a valid email address.')
    if (!password) return setError('Enter your password.')
    setBusy(true)
    const res = await login(email, password)
    setBusy(false)
    if (!res.ok) return setError(res.error ?? 'Could not sign you in. Check your details and try again.')
    pushToast({ title: 'Welcome back', body: 'You are signed in.', kind: 'success' })
    navigate('/', { replace: true })
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (displayName.trim().length < 2) return setError('Enter your display name.')
    if (!usernameValid) return setError('Username must be 3–20 characters, letters, numbers and underscores only.')
    if (usernameTaken) return setError('That username is taken. Choose a different one.')
    if (!isValidEmail(email)) return setError('Enter a valid email address.')
    if (!passwordValid) return setError('Password must be at least 8 characters and include a number.')
    setBusy(true)
    const res = await register(displayName.trim(), username.trim(), email, password)
    setBusy(false)
    if (!res.ok) return setError(res.error ?? 'Could not create your account. Try a different username or email.')
    if (res.verifyCode) {
      setVerifyCode(res.verifyCode)
      setMode('verify')
      pushToast({ title: 'Account created', body: 'Enter the verification code to finish setting up.', kind: 'success' })
    } else {
      navigate('/', { replace: true })
    }
  }

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!enteredCode.trim()) return setError('Enter the verification code.')
    const ok = verifyEmail(email, enteredCode.trim())
    if (!ok) return setError('That code does not match. Check the code and try again.')
    pushToast({ title: 'Email verified', body: 'Welcome to MUSK — let us set up your profile.', kind: 'success' })
    navigate('/onboarding', { replace: true })
  }

  const handleForgot = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!isValidEmail(email)) return setError('Enter a valid email address.')
    const code = requestPasswordReset(email)
    if (!code) return setError('No account uses that email address.')
    setResetCode(code)
    setMode('reset')
    pushToast({ title: 'Reset code sent', body: 'Use the code below to choose a new password.', kind: 'success' })
  }

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!enteredResetCode.trim()) return setError('Enter the reset code.')
    if (newPassword.length < 8 || !/\d/.test(newPassword)) return setError('New password must be at least 8 characters and include a number.')
    setBusy(true)
    const res = await resetPassword(email, enteredResetCode.trim(), newPassword)
    setBusy(false)
    if (!res.ok) return setError(res.error ?? 'Could not reset your password. Check the code and try again.')
    pushToast({ title: 'Password updated', body: 'Sign in with your new password.', kind: 'success' })
    setMode('login')
    setPassword('')
    setNewPassword('')
  }

  const switchMode = (m: Mode) => {
    setMode(m)
    setError('')
  }

  const strengthColor = strength.score <= 1 ? 'bg-rose-500' : strength.score <= 3 ? 'bg-amber-500' : 'bg-emerald-500'
  const errorBox = error ? <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{error}</p> : null
  const demoBox = (
    <div className="mt-6 rounded-2xl border border-dashed border-royal/40 bg-lightblue p-4 dark:border-royal dark:bg-navy-800">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-royal dark:text-blue-300"><Sparkles size={14} /> Demo accounts</p>
      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        demo@musk.app / Demo1234! (user) · admin@musk.app / Admin1234! (admin)
      </p>
      <div className="mt-3 flex gap-2">
        <Btn type="button" variant="outline" className="flex-1 !py-2 text-xs" onClick={() => fillDemo('user')}>Fill user demo</Btn>
        <Btn type="button" variant="outline" className="flex-1 !py-2 text-xs" onClick={() => fillDemo('admin')}>Fill admin demo</Btn>
      </div>
    </div>
  )
  const codeBox = (code: string, label: string) => (
    <div className="mt-4 rounded-2xl border border-dashed border-royal/40 bg-lightblue p-4 dark:border-royal dark:bg-navy-800">
      <p className="text-xs font-bold uppercase tracking-wide text-royal dark:text-blue-300">{label}</p>
      <p className="mt-1 font-mono text-2xl font-bold tracking-[0.3em] text-navy-900 dark:text-white">{code}</p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Demo build: the code is shown here. In a live product it would arrive by email.</p>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-mist text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      {/* Brand panel — desktop */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-navy-900 p-10 text-white lg:flex" aria-hidden="true">
        <div className="relative">
          <Logo />
        </div>
        <div className="relative max-w-md">
          <p className="text-4xl font-extrabold leading-tight tracking-tight">
            Everything connects here.
          </p>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            Chat, call, share moments, build communities and grow your world — all in one place, with the people who matter.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {['Messages', 'Calls', 'Moments', 'Communities', 'Live rooms'].map((t) => (
              <span key={t} className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold">{t}</span>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-slate-400">Messages · Calls · Moments · Communities · Workspaces</p>
      </div>

      {/* Form panel */}
      <div className="flex w-full flex-1 items-center justify-center overflow-y-auto px-4 py-10 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>

          {mode === 'login' && (
            <Card className="p-6 sm:p-8">
              <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">Welcome back</h1>
              <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Sign in to continue to MUSK.</p>
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <Label htmlFor="login-email">Email</Label>
                  <Input id="login-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="login-password">Password</Label>
                  <div className="relative">
                    <Input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-11" />
                    <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-700">
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                {errorBox}
                <Btn type="submit" disabled={busy} className="w-full">
                  <LogIn size={16} /> {busy ? 'Signing in…' : 'Sign in'}
                </Btn>
              </form>
              <div className="my-4 flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-border dark:bg-navy-700" />
                <span className="text-xs text-slate-400">or</span>
                <span className="h-px flex-1 bg-border dark:bg-navy-700" />
              </div>
              <Btn type="button" variant="outline" disabled={passkeyBusy} className="w-full" onClick={handlePasskeyLogin}>
                <Fingerprint size={16} /> {passkeyBusy ? 'Waiting for your device…' : 'Use a passkey'}
              </Btn>
              {passkeyMsg && <p role="status" className="mt-2 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">{passkeyMsg}</p>}
              <div className="mt-4 flex items-center justify-between text-sm">
                <button type="button" onClick={() => switchMode('forgot')} className="font-semibold text-royal hover:underline">Forgot password?</button>
                <button type="button" onClick={() => switchMode('register')} className="font-semibold text-royal hover:underline">Create account</button>
              </div>
              {demoBox}
            </Card>
          )}

          {mode === 'register' && (
            <Card className="p-6 sm:p-8">
              <h1 className="text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">Create your account</h1>
              <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Join MUSK and start connecting.</p>
              <form onSubmit={handleRegister} className="mt-6 space-y-4">
                <div>
                  <Label htmlFor="reg-name">Display name</Label>
                  <Input id="reg-name" placeholder="Ada Lovelace" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="reg-username">Username</Label>
                  <Input id="reg-username" placeholder="ada" value={username} onChange={(e) => setUsername(e.target.value)} />
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">3–20 characters, letters, numbers and underscores.</p>
                  {username && !usernameValid && <p role="alert" className="mt-1 text-xs font-medium text-rose-600">Username must be 3–20 characters, letters, numbers and underscores only.</p>}
                  {usernameValid && usernameStatus === 'checking' && <p role="status" className="mt-1 text-xs text-slate-500 dark:text-slate-400">Checking availability…</p>}
                  {usernameValid && usernameStatus === 'available' && <p role="status" className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-600"><Check size={13} /> Username is available</p>}
                  {usernameValid && usernameStatus === 'taken' && <p role="alert" className="mt-1 text-xs font-medium text-rose-600">That username is taken — choose a different one.</p>}
                </div>
                <div>
                  <Label htmlFor="reg-email">Email</Label>
                  <Input id="reg-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="reg-password">Password</Label>
                  <Input id="reg-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 8 characters, with a number" value={password} onChange={(e) => setPassword(e.target.value)} />
                  {password && (
                    <div className="mt-2">
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-navy-700" aria-hidden="true">
                        <div className={`h-full rounded-full transition-all ${strengthColor}`} style={{ width: `${(strength.score / 5) * 100}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400" aria-live="polite">Password strength: <span className="font-semibold text-slate-700 dark:text-slate-200">{strength.label}</span></p>
                    </div>
                  )}
                </div>
                {errorBox}
                <Btn type="submit" disabled={busy} className="w-full">
                  <UserPlus size={16} /> {busy ? 'Creating account…' : 'Create account'}
                </Btn>
              </form>
              <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
                Already have an account?{' '}
                <button type="button" onClick={() => switchMode('login')} className="font-semibold text-royal hover:underline">Sign in</button>
              </p>
            </Card>
          )}

          {mode === 'verify' && (
            <Card className="p-6 sm:p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lightblue text-royal dark:bg-navy-800"><MailCheck size={24} /></div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">Verify your email</h1>
              <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Enter the code for <span className="font-semibold text-slate-700 dark:text-slate-200">{email}</span>.</p>
              {verifyCode && codeBox(verifyCode, 'Demo notice — your verification code')}
              <form onSubmit={handleVerify} className="mt-5 space-y-4">
                <div>
                  <Label htmlFor="verify-code">Verification code</Label>
                  <Input id="verify-code" inputMode="numeric" autoComplete="one-time-code" placeholder="Enter the 6-digit code" value={enteredCode} onChange={(e) => setEnteredCode(e.target.value)} />
                </div>
                {errorBox}
                <Btn type="submit" className="w-full"><ShieldCheck size={16} /> Verify &amp; continue</Btn>
              </form>
              <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
                <button type="button" onClick={() => switchMode('login')} className="font-semibold text-royal hover:underline">Back to sign in</button>
              </p>
            </Card>
          )}

          {mode === 'forgot' && (
            <Card className="p-6 sm:p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lightblue text-royal dark:bg-navy-800"><KeyRound size={24} /></div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">Forgot your password?</h1>
              <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Enter your email and we will give you a code to reset it.</p>
              <form onSubmit={handleForgot} className="mt-6 space-y-4">
                <div>
                  <Label htmlFor="forgot-email">Email</Label>
                  <Input id="forgot-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                {errorBox}
                <Btn type="submit" className="w-full"><Mail size={16} /> Send reset code</Btn>
              </form>
              <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
                Remembered it?{' '}
                <button type="button" onClick={() => switchMode('login')} className="font-semibold text-royal hover:underline">Sign in</button>
              </p>
            </Card>
          )}

          {mode === 'reset' && (
            <Card className="p-6 sm:p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lightblue text-royal dark:bg-navy-800"><KeyRound size={24} /></div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">Choose a new password</h1>
              <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Resetting the password for <span className="font-semibold text-slate-700 dark:text-slate-200">{email}</span>.</p>
              {resetCode && codeBox(resetCode, 'Demo notice — your reset code')}
              <form onSubmit={handleReset} className="mt-5 space-y-4">
                <div>
                  <Label htmlFor="reset-code">Reset code</Label>
                  <Input id="reset-code" inputMode="numeric" autoComplete="one-time-code" placeholder="Enter the code" value={enteredResetCode} onChange={(e) => setEnteredResetCode(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="reset-password">New password</Label>
                  <Input id="reset-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 8 characters, with a number" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </div>
                {errorBox}
                <Btn type="submit" disabled={busy} className="w-full"><ShieldCheck size={16} /> {busy ? 'Resetting…' : 'Reset password'}</Btn>
              </form>
              <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
                <button type="button" onClick={() => switchMode('login')} className="font-semibold text-royal hover:underline">Back to sign in</button>
              </p>
            </Card>
          )}

          <div className="mt-6 space-y-2 text-center text-xs text-slate-500 dark:text-slate-400">
            <p className="font-semibold text-slate-600 dark:text-slate-300">Your sessions stay signed in on this device until you sign out.</p>
            <p>Keep your password private, use a different password for every service, and turn on two-step verification in Settings → Security once you are signed in.</p>
            <p>Everything connects here.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
