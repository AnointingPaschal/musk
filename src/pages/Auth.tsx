import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, LogIn, Mail, MailCheck, ShieldCheck, Sparkles, UserPlus } from 'lucide-react'
import { useStore } from '../lib/store'
import { isValidEmail, passwordStrength } from '../lib/utils'
import { Btn, Card, Input, Label, Logo } from '../components/ui'

type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'verify'


export default function AuthPage() {
  const { me, login, register, requestPasswordReset, resetPassword, verifyEmail, pushToast } = useStore()
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('login')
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

  useEffect(() => {
    if (me) navigate('/', { replace: true })
  }, [me, navigate])

  const strength = useMemo(() => passwordStrength(password), [password])
  const usernameValid = username.trim().length >= 3 && username.trim().length <= 20 && /^[a-zA-Z0-9_]+$/.test(username.trim())
  const passwordValid = password.length >= 8 && /\d/.test(password)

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
    pushToast({ title: 'Email verified', body: 'Welcome to MUSK.', kind: 'success' })
    navigate('/', { replace: true })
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

  return (
    <div className="flex min-h-screen bg-[#0B1020] text-slate-100">
      {/* Art panel — desktop */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden p-10 lg:flex" aria-hidden="true">
        <div className="absolute inset-0 bg-[#0B1020]" />
        <div className="absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-violet opacity-40 blur-3xl" />
        <div className="absolute -right-16 bottom-1/4 h-80 w-80 rounded-full bg-cyan-500 opacity-30 blur-3xl" />
        <div className="absolute left-1/3 top-1/2 h-56 w-56 rounded-full bg-rose-500 opacity-20 blur-3xl" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative max-w-md">
          <p className="font-display text-4xl font-extrabold leading-tight tracking-tight">
            Everything connects here.
          </p>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            Chat, call, share moments, build communities and grow your world — all in one place, with the people who matter.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {['Messages', 'Calls', 'Moments', 'Communities', 'Live rooms'].map((t) => (
              <span key={t} className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur">{t}</span>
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
            <Card className="p-6 sm:p-8 dark:!bg-navy-900">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Welcome back</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Sign in to continue to MUSK.</p>
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <Label htmlFor="login-email">Email</Label>
                  <Input id="login-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="login-password">Password</Label>
                  <div className="relative">
                    <Input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-11" />
                    <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700">
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
                <Btn type="submit" disabled={busy} className="w-full">
                  <LogIn size={16} /> {busy ? 'Signing in…' : 'Sign in'}
                </Btn>
              </form>
              <div className="mt-4 flex items-center justify-between text-sm">
                <button type="button" onClick={() => switchMode('forgot')} className="font-semibold text-violet hover:underline dark:text-cyanx">Forgot password?</button>
                <button type="button" onClick={() => switchMode('register')} className="font-semibold text-violet hover:underline dark:text-cyanx">Create account</button>
              </div>
              <div className="mt-6 rounded-2xl border border-dashed border-violet/40 bg-violet/5 p-4 dark:border-cyanx/30 dark:bg-cyan-500/5">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-violet dark:text-cyanx"><Sparkles size={14} /> Demo accounts</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  demo@musk.app / Demo1234! (user) · admin@musk.app / Admin1234! (admin)
                </p>
                <div className="mt-3 flex gap-2">
                  <Btn type="button" variant="outline" className="flex-1 !py-2 text-xs" onClick={() => fillDemo('user')}>Fill user demo</Btn>
                  <Btn type="button" variant="outline" className="flex-1 !py-2 text-xs" onClick={() => fillDemo('admin')}>Fill admin demo</Btn>
                </div>
              </div>
            </Card>
          )}

          {mode === 'register' && (
            <Card className="p-6 sm:p-8 dark:!bg-navy-900">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Create your account</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Join MUSK and start connecting.</p>
              <form onSubmit={handleRegister} className="mt-6 space-y-4">
                <div>
                  <Label htmlFor="reg-name">Display name</Label>
                  <Input id="reg-name" placeholder="Ada Lovelace" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="reg-username">Username</Label>
                  <Input id="reg-username" placeholder="ada" value={username} onChange={(e) => setUsername(e.target.value)} />
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">3–20 characters, letters, numbers and underscores.</p>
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
                {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
                <Btn type="submit" disabled={busy} className="w-full">
                  <UserPlus size={16} /> {busy ? 'Creating account…' : 'Create account'}
                </Btn>
              </form>
              <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
                Already have an account?{' '}
                <button type="button" onClick={() => switchMode('login')} className="font-semibold text-violet hover:underline dark:text-cyanx">Sign in</button>
              </p>
            </Card>
          )}

          {mode === 'verify' && (
            <Card className="p-6 sm:p-8 dark:!bg-navy-900">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet/10 text-violet dark:text-cyanx"><MailCheck size={24} /></div>
              <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Verify your email</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Enter the code for <span className="font-semibold text-slate-700 dark:text-slate-200">{email}</span>.</p>
              <div className="mt-4 rounded-2xl border border-dashed border-violet/40 bg-violet/5 p-4 dark:border-cyanx/30 dark:bg-cyan-500/5">
                <p className="text-xs font-bold uppercase tracking-wide text-violet dark:text-cyanx">Demo notice — your verification code</p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-[0.3em] text-slate-900 dark:text-white">{verifyCode}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">In a live product this code would arrive by email.</p>
              </div>
              <form onSubmit={handleVerify} className="mt-5 space-y-4">
                <div>
                  <Label htmlFor="verify-code">Verification code</Label>
                  <Input id="verify-code" inputMode="numeric" autoComplete="one-time-code" placeholder="Enter the 6-digit code" value={enteredCode} onChange={(e) => setEnteredCode(e.target.value)} />
                </div>
                {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
                <Btn type="submit" className="w-full"><ShieldCheck size={16} /> Verify &amp; continue</Btn>
              </form>
              <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
                <button type="button" onClick={() => switchMode('login')} className="font-semibold text-violet hover:underline dark:text-cyanx">Back to sign in</button>
              </p>
            </Card>
          )}

          {mode === 'forgot' && (
            <Card className="p-6 sm:p-8 dark:!bg-navy-900">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet/10 text-violet dark:text-cyanx"><KeyRound size={24} /></div>
              <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Forgot your password?</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Enter your email and we will give you a code to reset it.</p>
              <form onSubmit={handleForgot} className="mt-6 space-y-4">
                <div>
                  <Label htmlFor="forgot-email">Email</Label>
                  <Input id="forgot-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
                <Btn type="submit" className="w-full"><Mail size={16} /> Send reset code</Btn>
              </form>
              <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
                Remembered it?{' '}
                <button type="button" onClick={() => switchMode('login')} className="font-semibold text-violet hover:underline dark:text-cyanx">Sign in</button>
              </p>
            </Card>
          )}

          {mode === 'reset' && (
            <Card className="p-6 sm:p-8 dark:!bg-navy-900">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet/10 text-violet dark:text-cyanx"><KeyRound size={24} /></div>
              <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Choose a new password</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Resetting the password for <span className="font-semibold text-slate-700 dark:text-slate-200">{email}</span>.</p>
              <div className="mt-4 rounded-2xl border border-dashed border-violet/40 bg-violet/5 p-4 dark:border-cyanx/30 dark:bg-cyan-500/5">
                <p className="text-xs font-bold uppercase tracking-wide text-violet dark:text-cyanx">Demo notice — your reset code</p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-[0.3em] text-slate-900 dark:text-white">{resetCode}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">In a live product this code would arrive by email.</p>
              </div>
              <form onSubmit={handleReset} className="mt-5 space-y-4">
                <div>
                  <Label htmlFor="reset-code">Reset code</Label>
                  <Input id="reset-code" inputMode="numeric" autoComplete="one-time-code" placeholder="Enter the code" value={enteredResetCode} onChange={(e) => setEnteredResetCode(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="reset-password">New password</Label>
                  <Input id="reset-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 8 characters, with a number" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </div>
                {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
                <Btn type="submit" disabled={busy} className="w-full"><ShieldCheck size={16} /> {busy ? 'Resetting…' : 'Reset password'}</Btn>
              </form>
              <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
                <button type="button" onClick={() => switchMode('login')} className="font-semibold text-violet hover:underline dark:text-cyanx">Back to sign in</button>
              </p>
            </Card>
          )}

          <p className="mt-6 text-center text-xs text-slate-500">Everything connects here.</p>
        </div>
      </div>
    </div>
  )
}

