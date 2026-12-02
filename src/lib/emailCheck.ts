// Silent email check on "Next": format, common typos, and whether the domain can receive mail (MX via DNS-over-HTTPS).
// Returns '' when the email looks fine, otherwise a short message for under the field.
const TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gmal.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.in': 'gmail.com',
  'yaho.com': 'yahoo.com', 'yahoo.co': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'hotmal.com': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'outlok.com': 'outlook.com', 'rediffmail.co': 'rediffmail.com',
}
const cache = new Map<string, boolean>()

async function domainTakesMail(domain: string): Promise<boolean> {
  if (cache.has(domain)) return cache.get(domain)!
  const ask = async (type: 'MX' | 'A') => {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(4000) })
    const j = await r.json() as { Status: number; Answer?: unknown[] }
    return j.Status === 0 && !!j.Answer?.length
  }
  try {
    const ok = (await ask('MX')) || (await ask('A'))
    cache.set(domain, ok); return ok
  } catch { return true } // DNS lookup failed (offline, blocked): don't stop the user
}

export async function checkEmail(raw: string): Promise<string> {
  const e = raw.trim().toLowerCase()
  if (!e) return 'Enter your email address'
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e) || /\.\./.test(e)) return 'This email address is not correct. Please check it.'
  const domain = e.split('@')[1]
  if (TYPOS[domain]) return `This email address is not correct. Did you mean ${e.split('@')[0]}@${TYPOS[domain]}?`
  if (!(await domainTakesMail(domain))) return 'This email address is not correct. Please check it.'
  return ''
}
