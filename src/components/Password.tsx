import { Eye, EyeOff, KeyRound, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { friendlyAuthError, MIN_PASSWORD, passwordProblem, useAuth } from '../lib/auth'
import { usePath } from '../lib/router'
import { Field } from './ui'

export function PasswordInput({ value, onChange, autoComplete, invalid, autoFocus, id }: { value: string; onChange: (v: string) => void; autoComplete: 'current-password' | 'new-password'; invalid?: boolean; autoFocus?: boolean; id?: string }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} className="field !pr-12" autoComplete={autoComplete} autoFocus={autoFocus} aria-invalid={invalid} />
      <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-1 grid w-11 place-items-center text-muted" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
    </div>
  )
}

/** New + confirm password, saved through Supabase Auth. Used on signup, the reset page and the popup. */
export function NewPasswordForm({ onSaved, button = 'Save password', email }: { onSaved: () => void; button?: string; email?: string | null }) {
  const { setPassword } = useAuth()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form className="grid gap-4" noValidate onSubmit={async (e) => {
      e.preventDefault()
      const p = passwordProblem(pw, pw2); if (p) return setErr(p)
      setBusy(true); setErr('')
      try { await setPassword(pw); onSaved() } catch (x) { setErr(friendlyAuthError(x)) } finally { setBusy(false) }
    }}>
      {/* lets password managers save the login under the right username */}
      {email && <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />}
      <Field label="New password" help={`At least ${MIN_PASSWORD} characters, with letters and a number`}>
        <PasswordInput value={pw} onChange={(v) => { setPw(v); setErr('') }} autoComplete="new-password" autoFocus />
      </Field>
      <Field label="Confirm password" error={err}>
        <PasswordInput value={pw2} onChange={(v) => { setPw2(v); setErr('') }} autoComplete="new-password" invalid={!!err} />
      </Field>
      <button disabled={busy} className="btn btn-primary w-full"><KeyRound size={18} /> {busy ? 'Saving…' : button}</button>
    </form>
  )
}

/** Centre popup: "Set a password". Opened by the nudge below or from the dashboard. */
export function SetPasswordModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { email } = useAuth()
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div data-modal className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="setpw-title" className="sheet-in card relative w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-2 top-2 grid size-11 place-items-center rounded-full hover:bg-soft" aria-label="Close"><X size={20} /></button>
        <span className="grid size-12 place-items-center rounded-full bg-mint text-green-dark"><KeyRound size={22} /></span>
        <h2 id="setpw-title" className="mt-3 text-xl font-bold">Set a new password</h2>
        <p className="mt-1 text-sm muted">Next time, log in with <b className="text-ink">{email}</b> and this password. Email code login keeps working too.</p>
        <div className="mt-5"><NewPasswordForm email={email} onSaved={onSaved} /></div>
      </div>
    </div>
  )
}

const NUDGE = 'lss_pw_nudge'
/** After an email-code login, accounts with no password see the popup once per login. */
export function PasswordNudge() {
  const { ready, email, hasPassword } = useAuth()
  const path = usePath()
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState('')
  const onDash = path.startsWith('/dashboard') || path.startsWith('/admin')
  useEffect(() => {
    if (!ready || !email || hasPassword || !onDash) return
    let seen = false
    try { seen = sessionStorage.getItem(NUDGE) === '1' } catch { /* ignore */ }
    if (!seen) setOpen(true)
  }, [ready, email, hasPassword, onDash])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 6000); return () => clearTimeout(t) }, [toast])
  const done = (msg: string) => { try { sessionStorage.setItem(NUDGE, '1') } catch { /* ignore */ } setOpen(false); setToast(msg) }
  return (
    <>
      {open && <SetPasswordModal onClose={() => done('No problem. You can set a password later from Profile → Password. Email code login still works.')} onSaved={() => done('Password saved. You can now log in with your email and password.')} />}
      {toast && <div role="status" className="sheet-in fixed inset-x-3 bottom-24 z-[60] mx-auto max-w-sm rounded-2xl bg-ink px-4 py-3 text-center text-sm text-white shadow-xl lg:bottom-6">{toast}</div>}
    </>
  )
}
