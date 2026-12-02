import { ArrowRight, BadgeCheck, Camera, Check, KeyRound, Mail } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NewPasswordForm } from '../components/Password'
import { AppBar, Chips, Field } from '../components/ui'
import { PERFORMER_TYPES } from '../data/catalog'
import type { PerformerType } from '../data/types'
import { friendlyAuthError, useAuth, useCooldown, validEmail } from '../lib/auth'
import { repo } from '../lib/repo'
import { Link, navigate, paths } from '../lib/router'
import { Seo } from '../lib/seo'

const CITIES = ['Shimla', 'Kufri', 'Mashobra', 'Solan', 'Chail', 'Narkanda', 'Chandigarh', 'Other']
export const igHandle = (v: string) => v.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '')

export default function Join() {
  const { ready, email } = useAuth()
  const [checking, setChecking] = useState(true)
  const [step, setStep] = useState<'details' | 'password'>('details')
  useEffect(() => {
    if (!ready) return
    if (!email) { setChecking(false); return }
    if (step === 'password') return
    repo.mine().then((m) => { if (m) navigate(paths.dashboard, true); else setChecking(false) }).catch(() => setChecking(false))
  }, [ready, email, step])

  const seo = <Seo title="Join as a Singer – Get Gigs in Shimla | LiveSinger Shimla" description="Singers and bands in Shimla: create a free profile, get bookings from hotels, weddings and events, and get paid on time." path={paths.join} />
  if (!ready || (email && checking && step === 'details')) return <div className="min-h-dvh bg-soft">{seo}<AppBar title="Create your account" back="/" /><p className="py-24 text-center muted">Loading…</p></div>
  // 1. details + verify email (code)  2. set password  3. dashboard
  return <>{seo}{step === 'password' && email ? <PasswordStep email={email} /> : <RegisterForm onNext={() => { setStep('password'); window.scrollTo(0, 0) }} />}</>
}

function Steps({ at }: { at: 1 | 2 }) {
  return (
    <ol className="flex items-center gap-2 text-sm font-semibold">
      {['Your details', 'Set password'].map((t, i) => (
        <li key={t} className={`flex items-center gap-2 ${i + 1 <= at ? 'text-green-dark' : 'text-muted'}`}>
          {i > 0 && <span className="h-px w-6 bg-line" />}
          <span className={`grid size-6 place-items-center rounded-full text-xs ${i + 1 < at ? 'bg-green text-white' : i + 1 === at ? 'bg-mint' : 'bg-soft'}`}>{i + 1 < at ? <Check size={14} /> : i + 1}</span>{t}
        </li>
      ))}
    </ol>
  )
}

function PasswordStep({ email }: { email: string }) {
  const { hasPassword } = useAuth()
  const go = () => { try { sessionStorage.setItem('lss_welcome', '1'); sessionStorage.setItem('lss_pw_nudge', '1') } catch { /* ignore */ } navigate(paths.dashboard, true) }
  useEffect(() => { if (hasPassword) go() }, [hasPassword])
  return (
    <div className="min-h-dvh bg-soft">
      <AppBar title="Create your account" back="/" />
      <div className="wrap max-w-xl py-5">
        <Steps at={2} />
        <h2 className="mt-4 text-2xl font-bold">Create your password</h2>
        <p className="mt-1 text-[15px] muted">Your profile is saved and sent for review. Set a password to log in to your dashboard.</p>
        <div className="card mt-5 p-5">
          <div className="mb-5 rounded-2xl bg-soft p-4 text-[15px]">
            <span className="block text-sm muted">Your username</span>
            <b className="break-all">{email}</b>
          </div>
          <NewPasswordForm email={email} button="Save password and open dashboard" onSaved={go} />
        </div>
      </div>
    </div>
  )
}

function EmailVerify({ value, onChange, error, setError }: { value: string; onChange: (v: string) => void; error?: string; setError: (e: string) => void }) {
  const { email: loginEmail, sendCode, verify, demo } = useAuth()
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const cool = useCooldown()
  const verified = !!loginEmail && loginEmail.toLowerCase() === value.trim().toLowerCase()
  const run = async (fn: () => Promise<void>, after?: () => void) => {
    setBusy(true); setError('')
    try { await fn(); after?.() } catch (e) { setError(friendlyAuthError(e)) } finally { setBusy(false) }
  }
  const send = () => {
    if (!validEmail(value)) return setError('Enter a valid email address, like name@gmail.com')
    run(() => sendCode(value), () => { setSent(true); setCode(''); cool.start() })
  }

  if (verified) return (
    <div>
      <span className="label">Email</span>
      <div className="flex min-h-[52px] items-center gap-2 rounded-[14px] border-[1.5px] border-green/40 bg-mint px-4 text-[15px]">
        <span className="min-w-0 flex-1 truncate font-medium">{loginEmail}</span>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-green-dark"><BadgeCheck size={18} /> Verified</span>
      </div>
      <span className="help">This email is your username for logging in.</span>
    </div>
  )
  return (
    <div className="grid gap-3">
      <Field label="Email" error={!sent ? error : undefined} help="We send a code to check it is yours. It becomes your login username.">
        <div className="flex gap-2">
          <input type="email" value={value} onChange={(e) => { onChange(e.target.value); setSent(false); setError('') }} readOnly={sent} className={`field ${sent ? 'bg-soft text-muted' : ''}`} autoComplete="email" inputMode="email" placeholder="you@example.com" aria-invalid={!sent && !!error} />
          {!sent && <button type="button" disabled={busy} onClick={send} className="btn btn-dark shrink-0 !px-4"><Mail size={17} /> {busy ? '…' : 'Verify'}</button>}
        </div>
      </Field>
      {sent && (
        <div className="rounded-2xl border border-line bg-soft p-4">
          <Field label={`Enter the code sent to ${value.trim()}`} error={error} help={demo ? 'Demo mode: any 6 digits work.' : 'Check spam if you can’t see it. The code expires soon and works once.'}>
            <div className="flex gap-2">
              <input value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 8)); setError('') }} inputMode="numeric" autoComplete="one-time-code" className="field text-center text-xl font-bold tracking-[0.4em]" placeholder="••••••" autoFocus aria-invalid={!!error} />
              <button type="button" disabled={busy} onClick={() => { if (!/^\d{6,8}$/.test(code)) return setError('Enter the code from the email'); run(() => verify(value, code)) }} className="btn btn-primary shrink-0 !px-4">{busy ? '…' : 'Confirm'}</button>
            </div>
          </Field>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={busy || cool.left > 0} onClick={send} className="btn btn-ghost btn-sm">{cool.left ? `New code in ${cool.left}s` : 'Send a new code'}</button>
            <button type="button" onClick={() => { setSent(false); setError('') }} className="btn btn-ghost btn-sm">Change email</button>
          </div>
        </div>
      )}
    </div>
  )
}

function StageNameField({ value, onChange, error, setError }: { value: string; onChange: (v: string) => void; error?: string; setError: (e: string) => void }) {
  const [ok, setOk] = useState(false)
  const seq = useRef(0)
  useEffect(() => {
    setOk(false)
    const n = value.trim()
    if (n.length < 2) return
    const my = ++seq.current
    const t = setTimeout(() => {
      repo.stageNameAvailable(n).then((free) => {
        if (my !== seq.current) return
        if (free) setOk(true); else setError('This stage name is already taken. Please choose another.')
      }).catch(() => { /* checked again on Next */ })
    }, 450)
    return () => clearTimeout(t)
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Field label="Stage name" error={error} help={ok ? '✓ This stage name is available' : 'Shown to clients. Must be unique on the website.'}>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="field" placeholder="e.g. Aarav Live" maxLength={60} aria-invalid={!!error} />
    </Field>
  )
}

function RegisterForm({ onNext }: { onNext: () => void }) {
  const { email: loginEmail } = useAuth()
  const [f, setF] = useState({ email: loginEmail ?? '', fullName: '', stageName: '', phone: '', whatsappSame: true, whatsapp: '', instagram: '', performerType: 'Solo singer' as PerformerType, city: 'Shimla', agree: false })
  const [photo, setPhoto] = useState<File | null>(null)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((o) => ({ ...o, [k]: v })); setErrs((o) => ({ ...o, [k]: '' })) }
  const setErr = (k: string) => (m: string) => setErrs((o) => ({ ...o, [k]: m }))
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 10)
  const verified = !!loginEmail && loginEmail.toLowerCase() === f.email.trim().toLowerCase()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const x: Record<string, string> = {}
    const stage = f.stageName.trim().replace(/\s+/g, ' ')
    if (f.fullName.trim().length < 2) x.fullName = 'Enter your full name'
    if (stage.length < 2) x.stageName = 'Choose a stage name (at least 2 letters)'
    else if (errs.stageName) x.stageName = errs.stageName
    if (!validEmail(f.email)) x.email = 'Enter a valid email address, like name@gmail.com'
    else if (!verified) x.email = 'Tap Verify and enter the code from your email to continue'
    if (!/^[6-9]\d{9}$/.test(f.phone)) x.phone = 'Enter a valid 10 digit mobile number'
    if (!f.whatsappSame && !/^[6-9]\d{9}$/.test(f.whatsapp)) x.whatsapp = 'Enter a valid WhatsApp number'
    if (!/^[A-Za-z0-9._]{1,30}$/.test(igHandle(f.instagram))) x.instagram = 'Paste your Instagram profile link or @username'
    if (!f.agree) x.agree = 'Please accept to continue'
    setErrs(x)
    const jump = () => setTimeout(() => document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 0)
    if (Object.keys(x).length) return jump()
    setBusy(true)
    try {
      if (!(await repo.stageNameAvailable(stage))) { setErrs({ stageName: 'This stage name is already taken. Please choose another.' }); return jump() }
      await repo.register({ ...f, stageName: stage, email: loginEmail!, instagram: igHandle(f.instagram), photo })
      onNext()
    } catch (er) {
      const m = (er as Error).message
      if (/stage name/i.test(m)) { setErrs({ stageName: m }); jump() } else setErrs({ form: m })
    } finally { setBusy(false) }
  }
  const preview = photo ? URL.createObjectURL(photo) : ''

  return (
    <div className="min-h-dvh bg-soft pb-28">
      <AppBar title="Create your account" back="/" />
      <form onSubmit={submit} className="wrap max-w-xl py-5" noValidate>
        <Steps at={1} />
        <h2 className="mt-4 text-2xl font-bold">Tell us who you are</h2>
        <p className="mt-1 text-[15px] muted">Free to join. Verify your email, fill in your details, then set a password. Already registered? <Link to={paths.login} className="font-semibold text-green-dark">Log in</Link></p>

        <div className="card mt-5 grid gap-5 p-5">
          <Field label="Full name" error={errs.fullName} help="As on your ID. Only our team sees this.">
            <input value={f.fullName} onChange={(e) => set('fullName', e.target.value)} className="field" autoComplete="name" aria-invalid={!!errs.fullName} />
          </Field>
          <EmailVerify value={f.email} onChange={(v) => set('email', v)} error={errs.email} setError={setErr('email')} />
        </div>

        <fieldset disabled={!verified} className={`transition ${verified ? '' : 'opacity-55'}`}>
          {!verified && <p className="mt-4 flex items-center gap-2 text-sm font-medium muted"><KeyRound size={16} /> Verify your email to fill in the rest.</p>}
          <div className="card mt-4 grid gap-5 p-5">
            <label className="flex cursor-pointer items-center gap-4">
              <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-dashed border-line bg-soft">
                {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <Camera className="text-muted" />}
              </span>
              <span><b className="block text-[15px]">Profile photo <span className="font-normal muted">(optional)</span></b><span className="text-sm text-green-dark">{photo ? 'Change photo' : 'Add a photo'}</span><span className="block text-xs muted">Profiles with a photo get more bookings</span></span>
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            </label>
            <StageNameField value={f.stageName} onChange={(v) => set('stageName', v)} error={errs.stageName} setError={setErr('stageName')} />
            <div><span className="label">You perform as</span><Chips options={PERFORMER_TYPES} value={[f.performerType]} onChange={(v) => set('performerType', v[0])} multi={false} /></div>
          </div>

          <div className="card mt-4 grid gap-5 p-5">
            <Field label="Mobile number" error={errs.phone} help="Private. Used by our team only, never shown to clients.">
              <div className="flex"><span className="grid place-items-center rounded-l-[14px] border-[1.5px] border-r-0 border-line bg-soft px-3 text-[15px] font-medium">+91</span>
                <input value={f.phone} onChange={(e) => set('phone', digits(e.target.value))} inputMode="numeric" autoComplete="tel-national" className="field !rounded-l-none" aria-invalid={!!errs.phone} /></div>
            </Field>
            <label className="-mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
              <input type="checkbox" checked={f.whatsappSame} onChange={(e) => set('whatsappSame', e.target.checked)} className="size-5 accent-[#17a34a]" /> Same number on WhatsApp
            </label>
            {!f.whatsappSame && <Field label="WhatsApp number" error={errs.whatsapp}><input value={f.whatsapp} onChange={(e) => set('whatsapp', digits(e.target.value))} inputMode="numeric" className="field" aria-invalid={!!errs.whatsapp} /></Field>}
            <Field label="Instagram profile" error={errs.instagram} help="Paste your profile link or type your @username">
              <input value={f.instagram} onChange={(e) => set('instagram', e.target.value)} className="field" placeholder="instagram.com/yourname" autoCapitalize="off" autoCorrect="off" aria-invalid={!!errs.instagram} />
            </Field>
            <Field label="Based in"><select value={f.city} onChange={(e) => set('city', e.target.value)} className="field">{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          </div>

          <label className={`card mt-4 flex cursor-pointer gap-3 p-5 text-[15px] ${errs.agree ? '!border-red-300' : ''}`} aria-invalid={!!errs.agree}>
            <input type="checkbox" checked={f.agree} onChange={(e) => set('agree', e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#17a34a]" />
            <span>I agree that clients I meet through LiveSinger Shimla will book me only through the platform, and I will not share my direct contact with them. <span className="muted">You will receive the full artist contract after approval.</span>{errs.agree && <span className="err">{errs.agree}</span>}</span>
          </label>
        </fieldset>
        {errs.form && <p className="err mt-3">{errs.form}</p>}

        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="wrap max-w-xl py-3"><button disabled={busy} className="btn btn-primary w-full">{busy ? 'Saving your details…' : <>Next <ArrowRight size={18} /></>}</button></div>
        </div>
      </form>
    </div>
  )
}
