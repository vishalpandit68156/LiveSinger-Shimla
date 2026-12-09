import { PublicShell } from './components/Layout'
import { LANDINGS } from './data/catalog'
import { usePublic } from './lib/data'
import { match, usePath } from './lib/router'
import { AdminBookings, AdminFeedback, AdminGate, AdminOverview, AdminSingerDetail, AdminSingers } from './pages/admin/Admin'
import { BlogIndex, BlogPost } from './pages/Blog'
import About from './pages/About'
import Book from './pages/Book'
import Dashboard from './pages/dashboard/Dashboard'
import EditSection from './pages/dashboard/EditSection'
import Home from './pages/Home'
import Join from './pages/Join'
import Login from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import { PasswordNudge } from './components/Password'
import SingerPage from './pages/SingerPage'
import Singers, { LandingPage } from './pages/Singers'
import { HowItWorks, NotFound } from './pages/Static'
import { Header } from './components/Layout'

export default function App() {
  return <><Page /><PasswordNudge /></>
}

function Page() {
  const r = match(usePath())
  const { singers, ready } = usePublic()
  const find = (slug: string) => singers.find((s) => s.slug === slug)
  const wait = <p className="py-24 text-center muted">Loading…</p>

  switch (r.name) {
    case 'home': return <PublicShell><Home /></PublicShell>
    case 'singers': return <PublicShell><Singers /></PublicShell>
    case 'how': return <PublicShell><HowItWorks /></PublicShell>
    case 'about': return <PublicShell><About /></PublicShell>
    case 'blog': return <PublicShell><BlogIndex /></PublicShell>
    case 'post': return <PublicShell><BlogPost slug={r.slug} /></PublicShell>
    case 'landing': { const l = LANDINGS.find((x) => x.slug === r.slug); return <PublicShell>{l ? <LandingPage l={l} /> : <NotFound />}</PublicShell> }
    case 'singer': { const s = find(r.slug); return <><Header /><main>{s ? <SingerPage s={s} /> : ready ? <NotFound /> : wait}</main></> }
    case 'book': { const s = find(r.slug); if (s && !s.packages.length) return <><Header /><main><SingerPage s={s} /></main></>; return s ? <Book s={s} pkg={r.pkg} /> : <><Header />{ready ? <NotFound /> : wait}</> }
    case 'login': return <PublicShell><Login /></PublicShell>
    case 'reset': return <PublicShell><ResetPassword /></PublicShell>
    case 'join': return <Join />
    case 'dashboard': return <Dashboard tab={r.tab} />
    case 'dash-edit': return <EditSection section={r.section} />
    case 'admin': return <AdminGate><AdminOverview /></AdminGate>
    case 'admin-singers': return <AdminGate><AdminSingers /></AdminGate>
    case 'admin-singer': return <AdminGate><AdminSingerDetail id={r.id} /></AdminGate>
    case 'admin-bookings': return <AdminGate><AdminBookings /></AdminGate>
    case 'admin-feedback': return <AdminGate><AdminFeedback /></AdminGate>
    default: return <PublicShell><NotFound /></PublicShell>
  }
}
