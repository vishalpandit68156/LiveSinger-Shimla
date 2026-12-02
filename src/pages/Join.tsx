import { ArrowRight, Camera, Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PasswordInput } from '../components/Password'
import { AppBar, Chips, Field } from '../components/ui'
import { PERFORMER_TYPES } from '../data/catalog'
import type { PerformerType } from '../data/types'
import { friendlyAuthError, MIN_PASSWORD, passwordProblem, useAuth } from '../lib/auth'
import { checkEmail } from '../lib/emailCheck'
import { repo } from '../lib/repo'
import { Link, navigate, paths } from '../lib/router'
import { Seo } from '../lib/seo'

const CITIES = ['Shimla', 'Kufri', 'Mashobra', 'Solan', 'Chail', 'Narkanda', 'Chandigarh', 'Other']
export const igHandle = (v: string) => v.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '')
const TAKEN = 'This stage name is already taken. Please choose another.'

/** Scrolls to the first field with an error and focuses it. */
const jumpToError = () => setTimeout(() => {
  const el = document.querySelector<HTMLElement>('[aria-invalid="true"]')
  el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.focus({ preventScroll: true })
}, 0)

// Signup: 1) email + password  2) profile details (only stage name required)  3) dashboard.
export default function Join() {
  const { ready, email } = useAuth()
  const [checking, setChecking] = useState(true)
  useEffect(() => {
    if (!ready) return
    if (!email) { setChecking(false); return }
    setChecking(true)
    repo.mine().then((m) => { if (m) navigate(paths.dashboard, true); else setChecking(false) }).catch(() => setChecking(false))
  }, [ready, email])

  const seo = <Seo title="Join as a Singer – Get Gigs in Shimla | LiveSinger Shimla" description="Singers and bands in Shimla: create a free profile, get bookings from hotels, weddings and events, and get paid on time." path={paths.join} />
  if (!ready || (email && checking)) return <div className="min-h-dvh bg-soft">{seo}<AppBar title="Create your account" back="/" /><p className="py-24 text-center muted">Loading…</p></div>
  return <>{seo}{email ? <ProfileStep email={email} /> : <AccountStep />}</>
}

function Steps({ at }: { at: 1 | 2 }) {
  return (
    <ol className="flex items-center gap-2 text-sm font-semibold">
      {['Account', 'Your profile'].map((t, i) => (
        <li key={t} className={`flex items-center gap-2 ${i + 1 <= at ? 'text-green-dark' : 'text-muted'}`}>
          {i > 0 && <span className="h-px w-6 bg-line" />}
          <span className={`grid size-6 place-items-center rounded-full text-xs ${i + 1 < at ? 'bg-green text-white' : i + 1 === at ? 'bg-mint' : 'bg-soft'}`}>{i + 1 < at ? <Check size={14} /> : i + 1}</span>{t}
        </li>
      ))}
    </ol>
  )
}

function BottomBar({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="wrap max-w-xl py-3"><button disabled={busy} className="btn btn-primary w-full">{busy ? busyLabel : <>{label} <ArrowRight size={18} /></>}</button></div>
    </div>
  )
}

/* ───────── Step 1: email + password ───────── */
function AccountStep() {
  const { signUp } = useAuth()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [errs, setErrs] = useState<{ email?: string; pw?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setErrs({})
    try {
      const x: typeof errs = {}
      const em = await checkEmail(email)
      if (em) x.email = em
      const p = passwordProblem(pw, pw2); if (p) x.pw = p
      if (x.email || x.pw) { setErrs(x); return jumpToError() }
      await signUp(email, pw)
      try { sessionStorage.setItem('lss_pw_nudge', '1') } catch { /* ignore */ }
      window.scrollTo(0, 0) // Join now shows step 2 (logged in)
    } catch (er) {
      const m = friendlyAuthError(er)
      if (/already exists/i.test(m)) { setErrs({ email: m }); jumpToError() } else setErrs({ form: m })
    } finally { setBusy(false) }
  }

  return (
    <div className="min-h-dvh bg-soft pb-28">
      <AppBar title="Create your account" back="/" />
      <form onSubmit={submit} className="wrap max-w-xl py-5" noValidate>
        <Steps at={1} />
        <h2 className="mt-4 text-2xl font-bold">Create your account</h2>
        <p className="mt-1 text-[15px] muted">Free to join. Already registered? <Link to={paths.login} className="font-semibold text-green-dark">Log in</Link></p>
        <div className="card mt-5 grid gap-5 p-5">
          <Field label="Email" error={errs.email} help="You will use this email to log in.">
            <input type="email" name="email" value={email} onChange={(e) => { setEmail(e.target.value); setErrs({}) }} className="field" autoComplete="username" inputMode="email" placeholder="you@example.com" autoFocus aria-invalid={!!errs.email} />
          </Field>
          <Field label="Password" help={`At least ${MIN_PASSWORD} characters, with letters and a number`}>
            <PasswordInput value={pw} onChange={(v) => { setPw(v); setErrs({}) }} autoComplete="new-password" />
          </Field>
          <Field label="Confirm password" error={errs.pw}>
            <PasswordInput value={pw2} onChange={(v) => { setPw2(v); setErrs({}) }} autoComplete="new-password" invalid={!!errs.pw} />
          </Field>
        </div>
        {errs.form && <p className="err mt-3">{errs.form}</p>}
        <BottomBar busy={busy} label="Next" busyLabel="Please wait…" />
      </form>
    </div>
  )
}

/* ───────── Step 2: profile (only stage name required) ───────── */
function StageNameField({ value, onChange, error, setError }: { value: string; onChange: (v: string) => void; error?: string; setError: (e: string) => void }) {
  const [ok, setOk] = useState(false)
  const seq = useRef(0)
  useEffect(() => {
    const n = value.trim()
    const my = ++seq.current
    if (n.length < 2) return
    const t = setTimeout(() => {
      repo.stageNameAvailable(n).then((free) => {
        if (my !== seq.current) return
        if (free) setOk(true); else setError(TAKEN)
      }).catch(() => { /* checked again on Next */ })
    }, 450)
    return () => clearTimeout(t)
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Field label="Stage name" error={error} help={ok && value.trim().length >= 2 ? '✓ This stage name is available' : 'The name clients see. Must be unique on the website.'}>
      <input value={value} onChange={(e) => { setOk(false); onChange(e.target.value) }} className="field" placeholder="e.g. Aarav Live" maxLength={60} aria-invalid={!!error} />
    </Field>
  )
}

function ProfileStep({ email }: { email: string }) {
  const [f, setF] = useState({ fullName: '', stageName: '', phone: '', whatsappSame: true, whatsapp: '', instagram: '', youtube: '', bio: '', experienceYears: '', performerType: 'Solo singer' as PerformerType, city: 'Shimla' })
  const [photo, setPhoto] = useState<File | null>(null)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((o) => ({ ...o, [k]: v })); setErrs((o) => ({ ...o, [k]: '', form: '' })) }
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 10)
  const preview = photo ? URL.createObjectURL(photo) : ''

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const x: Record<string, string> = {}
    const stage = f.stageName.trim().replace(/\s+/g, ' ')
    if (stage.length < 2) x.stageName = 'Choose a stage name (at least 2 letters)'
    else if (errs.stageName) x.stageName = errs.stageName
    if (f.phone && !/^[6-9]\d{9}$/.test(f.phone)) x.phone = 'Enter a valid 10 digit mobile number, or leave it empty'
    if (!f.whatsappSame && f.whatsapp && !/^[6-9]\d{9}$/.test(f.whatsapp)) x.whatsapp = 'Enter a valid WhatsApp number, or leave it empty'
    if (f.instagram.trim() && !/^[A-Za-z0-9._]{1,30}$/.test(igHandle(f.instagram))) x.instagram = 'Paste your Instagram profile link or @username'
    if (f.youtube.trim() && !/^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(f.youtube.trim())) x.youtube = 'Paste a YouTube link, or leave it empty'
    if (/([0-9][ -]?){10}|whats ?app|wa\.me/i.test(f.bio)) x.bio = 'Please remove phone numbers or WhatsApp from “About you”. Clients book through the platform.'
    setErrs(x)
    if (Object.keys(x).length) return jumpToError()
    setBusy(true)
    try {
      if (!(await repo.stageNameAvailable(stage))) { setErrs({ stageName: TAKEN }); return jumpToError() }
      const wa = f.whatsappSame ? f.phone : f.whatsapp
      await repo.register({ fullName: f.fullName.trim() || stage, stageName: stage, phone: f.phone, whatsappSame: f.whatsappSame, whatsapp: wa, instagram: igHandle(f.instagram), performerType: f.performerType, city: f.city, photo, email })
      const extra = { ...(f.youtube.trim() ? { youtube: f.youtube.trim() } : {}), ...(f.bio.trim() ? { bio: f.bio.trim() } : {}), ...(Number(f.experienceYears) ? { experienceYears: Number(f.experienceYears) } : {}) }
      if (Object.keys(extra).length) await repo.updateMine(extra).catch(() => { /* can be added later in the dashboard */ })
      try { sessionStorage.setItem('lss_welcome', '1') } catch { /* ignore */ }
      navigate(paths.dashboard, true)
    } catch (er) {
      const m = (er as Error).message
      if (/stage name/i.test(m)) { setErrs({ stageName: m }); jumpToError() } else setErrs({ form: m })
    } finally { setBusy(false) }
  }

  return (
    <div className="min-h-dvh bg-soft pb-28">
      <AppBar title="Your profile" back="/" />
      <form onSubmit={submit} className="wrap max-w-xl py-5" noValidate>
        <Steps at={2} />
        <h2 className="mt-4 text-2xl font-bold">Tell us about you</h2>
        <p className="mt-1 text-[15px] muted">Only the stage name is needed now. You can fill the rest later from your dashboard.</p>

        <div className="card mt-5 grid gap-5 p-5">
          <label className="flex cursor-pointer items-center gap-4">
            <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-dashed border-line bg-soft">
              {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <Camera className="text-muted" />}
            </span>
            <span><b className="block text-[15px]">Profile photo <span className="font-normal muted">(optional)</span></b><span className="text-sm text-green-dark">{photo ? 'Change photo' : 'Add a photo'}</span><span className="block text-xs muted">Profiles with a photo get more bookings</span></span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
          <StageNameField value={f.stageName} onChange={(v) => set('stageName', v)} error={errs.stageName} setError={(m) => setErrs((o) => ({ ...o, stageName: m }))} />
          <Field label="Full name" optional help="As on your ID. Only our team sees this.">
            <input value={f.fullName} onChange={(e) => set('fullName', e.target.value)} className="field" autoComplete="name" />
          </Field>
          <div>
            <span className="label">Email</span>
            <div className="flex min-h-[52px] items-center rounded-[14px] border-[1.5px] border-line bg-soft px-4 text-[15px] text-muted"><span className="truncate">{email}</span></div>
          </div>
          <div><span className="label">You perform as</span><Chips options={PERFORMER_TYPES} value={[f.performerType]} onChange={(v) => set('performerType', v[0])} multi={false} /></div>
        </div>

        <div className="card mt-4 grid gap-5 p-5">
          <Field label="Mobile number" optional error={errs.phone} help="Private. Used by our team only, never shown to clients.">
            <div className="flex"><span className="grid place-items-center rounded-l-[14px] border-[1.5px] border-r-0 border-line bg-soft px-3 text-[15px] font-medium">+91</span>
              <input value={f.phone} onChange={(e) => set('phone', digits(e.target.value))} inputMode="numeric" autoComplete="tel-national" className="field !rounded-l-none" aria-invalid={!!errs.phone} /></div>
          </Field>
          <label className="-mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
            <input type="checkbox" checked={f.whatsappSame} onChange={(e) => set('whatsappSame', e.target.checked)} className="size-5 accent-[#17a34a]" /> Same number on WhatsApp
          </label>
          {!f.whatsappSame && <Field label="WhatsApp number" optional error={errs.whatsapp}><input value={f.whatsapp} onChange={(e) => set('whatsapp', digits(e.target.value))} inputMode="numeric" className="field" aria-invalid={!!errs.whatsapp} /></Field>}
          <Field label="Instagram" optional error={errs.instagram} help="Profile link or @username">
            <input value={f.instagram} onChange={(e) => set('instagram', e.target.value)} className="field" placeholder="instagram.com/yourname" autoCapitalize="off" autoCorrect="off" aria-invalid={!!errs.instagram} />
          </Field>
          <Field label="YouTube" optional error={errs.youtube} help="Your channel or a performance video">
            <input value={f.youtube} onChange={(e) => set('youtube', e.target.value)} className="field" placeholder="youtube.com/@yourchannel" inputMode="url" autoCapitalize="off" autoCorrect="off" aria-invalid={!!errs.youtube} />
          </Field>
        </div>

        <div className="card mt-4 grid gap-5 p-5">
          <Field label="About you" optional error={errs.bio} help={`${f.bio.length}/600 · Your music training or education, where you have performed, your style`}>
            <textarea value={f.bio} onChange={(e) => set('bio', e.target.value)} maxLength={600} className="field !min-h-32" aria-invalid={!!errs.bio} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Years performing" optional><input value={f.experienceYears} onChange={(e) => set('experienceYears', e.target.value.replace(/\D/g, '').slice(0, 2))} inputMode="numeric" className="field" /></Field>
            <Field label="Based in"><select value={f.city} onChange={(e) => set('city', e.target.value)} className="field">{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          </div>
        </div>

        <p className="mt-4 px-1 text-sm muted">By continuing you agree that clients you meet through LiveSinger Shimla book you only through the platform. You will get the full artist contract after approval.</p>
        {errs.form && <p className="err mt-3">{errs.form}</p>}
        <BottomBar busy={busy} label="Next" busyLabel="Creating your profile…" />
      </form>
    </div>
  )
}
