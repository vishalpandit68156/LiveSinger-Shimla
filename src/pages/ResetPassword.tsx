import { AlertCircle } from 'lucide-react'
import { NewPasswordForm } from '../components/Password'
import { useAuth } from '../lib/auth'
import { Link, navigate, paths } from '../lib/router'
import { Seo } from '../lib/seo'
import { landingHash } from '../lib/supabase'
import { LOGIN_MSG } from './Login'

// The reset email links here. Supabase checks the link (single use, expires after the
// "Email OTP expiration" time), logs the user in for this one step, and we ask for a new password.
const linkError = (() => {
  const h = new URLSearchParams(landingHash.replace(/^#/, ''))
  if (!h.get('error') && !h.get('error_code')) return ''
  return /expired/i.test(h.get('error_code') ?? '') || /expired|invalid/i.test(h.get('error_description') ?? '')
    ? 'This reset link has expired or was already used.' : 'This reset link is not valid.'
})()

export default function ResetPassword() {
  const { ready, email, logout } = useAuth()
  const done = async () => {
    await logout()
    try { sessionStorage.setItem(LOGIN_MSG, 'Password updated. Please log in with your new password.') } catch { /* ignore */ }
    navigate(paths.login, true)
  }
  return (
    <div className="wrap grid min-h-[70dvh] place-items-center py-10">
      <Seo title="Set a new password – LiveSinger Shimla" description="Reset your LiveSinger Shimla password." path={paths.reset} noindex />
      <div className="card w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-bold">Set a new password</h1>
        {!ready ? <p className="mt-4 muted">Checking your link…</p>
          : linkError || !email ? (
            <div className="mt-4">
              <p className="flex gap-2 rounded-2xl bg-amber-50 p-4 text-[15px] text-amber-900"><AlertCircle size={20} className="shrink-0" /> {linkError || 'Open the reset link from your email to set a new password.'} Please request a new link.</p>
              <Link to={paths.login} className="btn btn-dark mt-4 w-full">Go to login</Link>
            </div>
          ) : (
            <>
              <p className="mt-1 muted">For <b className="text-ink">{email}</b></p>
              <div className="mt-6"><NewPasswordForm email={email} button="Update password" onSaved={done} /></div>
            </>
          )}
      </div>
    </div>
  )
}
