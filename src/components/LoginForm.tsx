import { KeyRound, Mail, MailCheck } from 'lucide-react'
import { useState } from 'react'
import { friendlyAuthError, useAuth, useCooldown, validEmail } from '../lib/auth'
import { DEMO_ADMIN } from '../lib/session'
import { Link, paths } from '../lib/router'
import { PasswordInput } from './Password'
import { Field } from './ui'

type Mode = 'password' | 'code' | 'forgot'

/** One login for everyone (singers and admin): password, email code, or forgot password. */
export function LoginForm({ onDone }: { onDone?: () => void }) {
  const { demo, notConfigured, verify } = useAuth()
  const [mode, setMode] = useState<Mode>('password')
  const [email, setEmail] = useState('')
  const quick = (e: string) => verify(e, '123456').then(onDone)

  return (
    <div>
      {notConfigured && <p className="mb-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">Login is not set up yet. Please check back soon.</p>}
      {mode !== 'forgot' && (
        <div role="tablist" className="mb-5 grid grid-cols-2 rounded-2xl bg-soft p-1 text-[15px] font-semibold">
          {([['password', 'Password'], ['code', 'Email code']] as const).map(([m, label]) => (
            <button key={m} role="tab" type="button" aria-selected={mode === m} onClick={() => setMode(m)}
              className={`min-h-11 rounded-xl transition ${mode === m ? 'bg-white shadow-sm' : 'text-muted'}`}>{label}</button>
          ))}
        </div>
      )}
      {mode === 'password' && <PasswordLogin email={email} setEmail={setEmail} onForgot={() => setMode('forgot')} onDone={onDone} />}
      {mode === 'code' && <CodeLogin email={email} setEmail={setEmail} onDone={onDone} />}
      {mode === 'forgot' && <Forgot email={email} setEmail={setEmail} onBack={() => setMode('password')} />}

      {mode !== 'forgot' && <p className="mt-5 text-center text-sm muted">New singer? <Link to={paths.join} className="font-semibold text-green-dark">Create an account</Link></p>}

      {demo && mode !== 'forgot' && (
        <div className="mt-5 rounded-2xl border border-dashed border-line bg-soft p-4 text-sm">
          <p className="font-semibold">Preview shortcuts</p>
          <p className="mt-1 muted">No real emails are sent in the preview. Any 6 digit code works.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => quick(DEMO_ADMIN)} className="btn btn-outline btn-sm">Log in as admin</button>
            <button onClick={() => quick('aarav@example.com')} className="btn btn-outline btn-sm">Log in as a live singer</button>
          </div>
        </div>
      )}
    </div>
  )
}

type P = { email: string; setEmail: (v: string) => void }
const EmailField = ({ email, setEmail, err, clear }: P & { err?: string; clear: () => void }) => (
  <Field label="Email address" error={err}>
    <input type="email" name="email" value={email} onChange={(e) => { setEmail(e.target.value); clear() }} className="field" autoComplete="username" inputMode="email" placeholder="you@example.com" aria-invalid={!!err} />
  </Field>
)

function PasswordLogin({ email, setEmail, onForgot, onDone }: P & { onForgot: () => void; onDone?: () => void }) {
  const { loginWithPassword, notConfigured } = useAuth()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState<{ email?: string; pw?: string }>({})
  const [busy, setBusy] = useState(false)
  return (
    <form className="grid gap-4" noValidate onSubmit={async (e) => {
      e.preventDefault()
      if (!validEmail(email)) return setErr({ email: 'Enter a valid email address' })
      if (!pw) return setErr({ pw: 'Enter your password' })
      setBusy(true); setErr({})
      try { await loginWithPassword(email, pw); onDone?.() } catch (x) { setErr({ pw: friendlyAuthError(x) }) } finally { setBusy(false) }
    }}>
      <EmailField email={email} setEmail={setEmail} err={err.email} clear={() => setErr({})} />
      <Field label="Password" error={err.pw}>
        <PasswordInput value={pw} onChange={(v) => { setPw(v); setErr({}) }} autoComplete="current-password" invalid={!!err.pw} />
      </Field>
      <button type="button" onClick={onForgot} className="-mt-2 justify-self-end text-sm font-semibold text-green-dark">Forgot password?</button>
      <button disabled={busy || notConfigured} className="btn btn-dark w-full"><KeyRound size={18} /> {busy ? 'Please wait…' : 'Log in'}</button>
    </form>
  )
}

function CodeLogin({ email, setEmail, onDone }: P & { onDone?: () => void }) {
  const { sendCode, verify, demo, notConfigured } = useAuth()
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const cool = useCooldown()
  const go = async (fn: () => Promise<void>, after?: () => void) => {
    setBusy(true); setErr('')
    try { await fn(); after?.() } catch (e) { setErr(friendlyAuthError(e)) } finally { setBusy(false) }
  }
  const send = () => go(() => sendCode(email), () => { setSent(true); cool.start() })
  return (
    <form className="grid gap-4" noValidate onSubmit={(e) => {
      e.preventDefault()
      if (!sent) { if (!validEmail(email)) return setErr('Enter a valid email address'); send() }
      else { if (!/^\d{6,8}$/.test(code)) return setErr('Enter the code from the email'); go(() => verify(email, code), onDone) }
    }}>
      {!sent ? <EmailField email={email} setEmail={setEmail} err={err} clear={() => setErr('')} /> : (
        <Field label={`Enter the code sent to ${email}`} error={err} help={demo ? 'Demo mode: any 6 digits work.' : 'The code works once and expires soon. Check spam if you can’t see it.'}>
          <input value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 8)); setErr('') }} inputMode="numeric" autoComplete="one-time-code" className="field text-center text-2xl font-bold tracking-[0.5em]" placeholder="••••••" autoFocus aria-invalid={!!err} />
        </Field>
      )}
      <button disabled={busy || notConfigured} className="btn btn-dark w-full"><Mail size={18} /> {busy ? 'Please wait…' : sent ? 'Verify and log in' : 'Send login code'}</button>
      {sent && (
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" disabled={busy || cool.left > 0} onClick={send} className="btn btn-ghost btn-sm">{cool.left ? `Send a new code in ${cool.left}s` : 'Send a new code'}</button>
          <button type="button" onClick={() => { setSent(false); setCode(''); setErr('') }} className="btn btn-ghost btn-sm">Use a different email</button>
        </div>
      )}
    </form>
  )
}

function Forgot({ email, setEmail, onBack }: P & { onBack: () => void }) {
  const { sendReset, notConfigured } = useAuth()
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const cool = useCooldown()
  const send = async () => {
    if (!validEmail(email)) return setErr('Enter a valid email address')
    setBusy(true); setErr('')
    try { await sendReset(email); setSent(true); cool.start() } catch (x) { setErr(friendlyAuthError(x)) } finally { setBusy(false) }
  }
  return (
    <div>
      <h2 className="text-lg font-bold">Forgot password?</h2>
      {sent ? (
        <div className="mt-3 grid gap-4">
          <p className="flex gap-3 rounded-2xl bg-mint p-4 text-[15px]"><MailCheck className="shrink-0 text-green-dark" size={22} />
            <span>If <b>{email}</b> has an account, we have sent a link to reset the password. The link works once and expires in 1 hour. Check spam if you can’t see it.</span></p>
          {err && <p className="err">{err}</p>}
          <button type="button" disabled={busy || cool.left > 0} onClick={send} className="btn btn-ghost btn-sm justify-self-center">{cool.left ? `Send again in ${cool.left}s` : 'Send the link again'}</button>
        </div>
      ) : (
        <form className="mt-3 grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); send() }}>
          <p className="text-[15px] muted">Enter your registered email. We will send you a secure link to set a new password.</p>
          <EmailField email={email} setEmail={setEmail} err={err} clear={() => setErr('')} />
          <button disabled={busy || notConfigured} className="btn btn-dark w-full"><Mail size={18} /> {busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
      )}
      <button type="button" onClick={onBack} className="btn btn-ghost btn-sm mt-3 w-full">Back to login</button>
    </div>
  )
}
