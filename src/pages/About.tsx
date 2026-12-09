import { FAQ, LANDINGS } from '../data/catalog'
import { FACTS, SUMMARY } from '../data/facts'
import { Link, paths } from '../lib/router'
import { crumbsLd, faqLd, orgLd, Seo } from '../lib/seo'
import { SITE_EMAIL, SITE_NAME, SITE_URL } from '../lib/site'

export default function About() {
  const page = { '@context': 'https://schema.org', '@type': 'AboutPage', name: `About ${SITE_NAME}`, url: SITE_URL + paths.about, description: SUMMARY, about: { '@id': `${SITE_URL}/#org` } }
  return (
    <div className="wrap max-w-3xl py-8 sm:py-12">
      <Seo title={`About ${SITE_NAME} | Live Singer Booking Platform in Shimla`} description="LiveSinger Shimla is an online platform to book verified live singers and bands in Shimla for hotels, weddings, corporate events and parties. Facts, prices and how booking works." path={paths.about}
        jsonLd={[page, orgLd(), faqLd(FAQ), crumbsLd([['Home', '/'], ['About', paths.about]])]} />
      <nav className="text-sm muted" aria-label="Breadcrumb"><Link to="/" className="hover:text-ink">Home</Link> / <span className="text-ink">About</span></nav>
      <h1 className="mt-3 text-[clamp(28px,4vw,40px)] font-extrabold">About {SITE_NAME}</h1>
      <p className="mt-3 text-[17px]">{SUMMARY}</p>

      <h2 className="mt-10 text-2xl font-bold">Quick facts</h2>
      <dl className="mt-4 divide-y divide-line rounded-2xl border border-line">
        {FACTS.map(([k, v]) => <div key={k} className="grid gap-1 p-4 sm:grid-cols-[160px_1fr] sm:gap-4"><dt className="font-bold">{k}</dt><dd className="muted">{v}</dd></div>)}
      </dl>

      <h2 className="mt-10 text-2xl font-bold">What you can book</h2>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">{LANDINGS.map((l) => <li key={l.slug}><Link to={paths.landing(l.slug)} className="font-semibold text-green-dark hover:underline">{l.h1}</Link></li>)}</ul>

      <h2 className="mt-10 text-2xl font-bold">Frequently asked questions</h2>
      <div className="mt-4 grid gap-3">{FAQ.map((f) => <div key={f.q} className="card p-5"><h3 className="font-bold">{f.q}</h3><p className="mt-1 muted">{f.a}</p></div>)}</div>

      <p className="mt-8 muted">Contact: <a href={`mailto:${SITE_EMAIL}`} className="font-semibold text-green-dark">{SITE_EMAIL}</a></p>
      <Link to={paths.singers} className="btn btn-primary mt-6">Find a singer</Link>
    </div>
  )
}
