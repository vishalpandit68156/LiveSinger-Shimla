import type { User } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { DEMO_ADMIN, demoSession } from './session'
import { configured, demoAllowed, sb } from './supabase'

type Auth = {
  ready: boolean; email: string | null; isAdmin: boolean
  /** false until the user has saved a password (OTP-only accounts). Drives the "Set password" popup. */
  hasPassword: boolean
  /** demo = preview login (no emails). notConfigured = production build without Supabase keys. */
  demo: boolean; notConfigured: boolean
  /** Email code. create=false only logs in existing accounts. */
  sendCode(email: string, create?: boolean): Promise<void>
  verify(email: string, code: string): Promise<void>
  loginWithPassword(email: string, password: string): Promise<void>
  /** New account with email + password, logged in straight away (Supabase "Confirm email" must be off). */
  signUp(email: string, password: string): Promise<void>
  setPassword(password: string): Promise<void>
  sendReset(email: string): Promise<void>
  logout(): Promise<void>
}
const Ctx = createContext<Auth>(null!)
export const useAuth = () => useContext(Ctx)

// The dashboard shows a "profile X% complete" toast and the set-password popup once per login.
const resetWelcome = () => { try { sessionStorage.removeItem('lss_completion_toast'); sessionStorage.removeItem('lss_pw_nudge') } catch { /* ignore */ } }
const NOT_SET_UP = 'Login is not set up yet. Please try again later.'
export const MIN_PASSWORD = 8
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(e.trim())
/** Returns an error message, or '' when the password is fine. */
export function passwordProblem(pw: string, confirm: string) {
  if (pw.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters`
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Use letters and at least one number'
  if (pw !== confirm) return 'Both passwords must match'
  return ''
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [email, setEmail] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [hasPassword, setHasPassword] = useState(false)

  useEffect(() => {
    if (!sb) {
      const s = demoAllowed ? demoSession.get() : null
      setEmail(s?.email ?? null); setIsAdmin(s?.email === DEMO_ADMIN); setHasPassword(!!s?.hasPassword); setReady(true); return
    }
    let alive = true
    const apply = async (u: User | null) => {
      let admin = false
      if (u) { const { data, error } = await sb!.rpc('is_admin'); admin = !error && !!data }
      if (!alive) return
      setEmail(u?.email ?? null); setIsAdmin(admin); setHasPassword(!!u?.user_metadata?.has_password); setReady(true)
    }
    sb.auth.getSession().then(({ data }) => apply(data.session?.user ?? null))
    // Supabase calls inside onAuthStateChange can deadlock, so run them after the callback returns.
    const { data } = sb.auth.onAuthStateChange((_e, s) => { setTimeout(() => apply(s?.user ?? null), 0) })
    return () => { alive = false; data.subscription.unsubscribe() }
  }, [])

  const demoLogin = (e: string, pw = false) => {
    const em = e.toLowerCase(); resetWelcome()
    demoSession.set({ email: em, hasPassword: pw }); setEmail(em); setIsAdmin(em === DEMO_ADMIN); setHasPassword(pw)
  }

  const value: Auth = {
    ready, email, isAdmin, hasPassword, demo: demoAllowed, notConfigured: !configured && !demoAllowed,
    async sendCode(e, create = true) {
      if (!sb) { if (demoAllowed) return; throw new Error(NOT_SET_UP) }
      const { error } = await sb.auth.signInWithOtp({ email: e.trim().toLowerCase(), options: { shouldCreateUser: create, emailRedirectTo: `${window.location.origin}/login` } })
      if (error) throw error
    },
    async verify(e, code) {
      if (!sb) {
        if (!demoAllowed) throw new Error(NOT_SET_UP)
        if (!/^\d{6}$/.test(code)) throw new Error('Enter the 6 digit code')
        const prev = demoSession.get()
        return demoLogin(e, prev?.email === e.toLowerCase() ? !!prev.hasPassword : false)
      }
      const { error } = await sb.auth.verifyOtp({ email: e.trim().toLowerCase(), token: code, type: 'email' })
      if (error) throw error
      resetWelcome()
    },
    async loginWithPassword(e, pw) {
      if (!sb) { if (!demoAllowed) throw new Error(NOT_SET_UP); if (pw.length < MIN_PASSWORD) throw new Error('Invalid login credentials'); return demoLogin(e, true) }
      const { error } = await sb.auth.signInWithPassword({ email: e.trim().toLowerCase(), password: pw })
      if (error) throw error
      resetWelcome()
    },
    async signUp(e, pw) {
      if (!sb) { if (!demoAllowed) throw new Error(NOT_SET_UP); return demoLogin(e, true) }
      const { data, error } = await sb.auth.signUp({ email: e.trim().toLowerCase(), password: pw, options: { data: { has_password: true } } })
      if (error) throw error
      // Existing email: Supabase hides it and returns a user with no identities.
      if (data.user && !data.user.identities?.length) throw new Error('User already registered')
      if (!data.session) throw new Error('ACCOUNT_NEEDS_CONFIRM')
      resetWelcome()
    },
    async setPassword(pw) {
      if (!sb) { if (!demoAllowed) throw new Error(NOT_SET_UP); const s = demoSession.get(); if (s) demoSession.set({ ...s, hasPassword: true }); setHasPassword(true); return }
      // Supabase Auth hashes the password (bcrypt); it is never stored by us.
      const { error } = await sb.auth.updateUser({ password: pw, data: { has_password: true } })
      if (error) throw error
      setHasPassword(true)
    },
    async sendReset(e) {
      if (!sb) { if (demoAllowed) return; throw new Error(NOT_SET_UP) }
      const { error } = await sb.auth.resetPasswordForEmail(e.trim().toLowerCase(), { redirectTo: `${window.location.origin}/reset-password` })
      if (error) throw error
    },
    async logout() {
      resetWelcome()
      if (sb) await sb.auth.signOut()
      else demoSession.set(null)
      setEmail(null); setIsAdmin(false); setHasPassword(false)
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Turns Supabase Auth errors into plain messages. */
export function friendlyAuthError(e: unknown) {
  const m = (e as { message?: string })?.message ?? String(e)
  if (/already registered|already exists/i.test(m)) return 'An account with this email already exists. Please log in.'
  if (m === 'ACCOUNT_NEEDS_CONFIRM') return 'Account created. Please check your email to confirm it, then log in.'
  if (/invalid login credentials/i.test(m)) return 'Email or password is wrong. Try again, or log in with an email code.'
  if (/email not confirmed/i.test(m)) return 'Please verify your email first. Log in with an email code.'
  if (/rate limit|security purposes|only request this after/i.test(m)) return 'Too many requests. Please wait a minute and try again.'
  if (/signups not allowed|user not found/i.test(m)) return 'No account found for this email. Create an account first.'
  if (/same.*password|different from the old/i.test(m)) return 'New password must be different from your old password.'
  if (/password.*(weak|short|characters|pwned|leaked)/i.test(m)) return 'This password is too weak. Use at least 8 characters with letters and numbers.'
  if (/sending|smtp|email address .*invalid/i.test(m)) return 'We could not send the email right now. Please try again in a few minutes.'
  if (/token|otp|expired|invalid/i.test(m)) return 'That code is wrong or has expired. Request a new one.'
  return m
}

/** Simple cooldown for "send again" buttons (Supabase also limits to one email per 60s). */
export function useCooldown(seconds = 60) {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (!left) return
    const t = setTimeout(() => setLeft((x) => x - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return { left, start: () => setLeft(seconds) }
}
