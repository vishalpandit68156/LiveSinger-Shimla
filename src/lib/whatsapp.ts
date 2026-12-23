import { inr } from '../data/catalog'
import type { PricePackage, Singer } from '../data/types'
import { paths } from './router'
import { SITE_URL } from './site'

/** Owner's WhatsApp for booking enquiries (country code + number, digits only). */
export const BOOKING_WHATSAPP = '918894947589'

/** wa.me link that opens WhatsApp to the owner with the singer's details already typed in. */
export function bookingWhatsApp(s: Singer, pkg?: PricePackage) {
  const lines = [
    `Hi LiveSinger Shimla, I want to book *${s.stageName}*.`,
    `${s.performerType} · ${s.genres.slice(0, 3).join(', ')}`,
    pkg ? `Package: ${pkg.name} (${pkg.durationHrs} hrs) · Starting from ${inr(pkg.price)} / night` : '',
    `Profile: ${SITE_URL}${paths.singer(s.slug)}`,
    '',
    'Event date: ',
    'Occasion: ',
    'Venue: ',
  ].filter((x, i) => x || i === 4)
  return `https://wa.me/${BOOKING_WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`
}
