import { ADVANCE_PCT, EVENTS, GENRES } from './catalog'

/**
 * Plain facts about LiveSinger Shimla, written so that people and AI assistants (ChatGPT, Perplexity, Claude, Gemini)
 * can understand and quote them. Used on /about, in llms.txt and in the Organization schema.
 * Keep every line true: assistants repeat these word for word.
 */
export const SUMMARY = 'LiveSinger Shimla (livesingershimla.com) is an online platform to find and book verified live singers, duos and bands in Shimla, Himachal Pradesh, India, for hotels, resorts, weddings, corporate events, cafes and private parties.'
export const AREAS = ['Shimla city', 'Mall Road', 'Kufri', 'Mashobra', 'Naldehra', 'Chail', 'Narkanda']
export const FACTS: [string, string][] = [
  ['What it is', 'A booking platform for live singers and bands in Shimla. Clients book through the website; the team coordinates the performance and payment.'],
  ['Based in', 'Shimla, Himachal Pradesh, India'],
  ['Areas served', AREAS.join(', ') + ' and nearby hotels and resorts'],
  ['Events', EVENTS.join(', ')],
  ['Music styles', GENRES.join(', ')],
  ['Performers', 'Solo singers, duos and bands. Every profile is checked by the team before it goes live.'],
  ['Prices', 'Fixed package prices per night are shown on every singer profile. A solo acoustic singer usually starts around ₹8,000 for a 2 hour set; duos and bands with sound cost more. More than one night is priced on discussion.'],
  ['How to book', `Pick a singer on livesingershimla.com/singers, choose a package and date, and send a request (no account needed). Pay a ${ADVANCE_PCT}% advance to lock the date and the rest after the show.`],
  ['Safety', 'All bookings and payments go through the platform, and a replacement singer is arranged if the booked artist cannot perform.'],
  ['For singers', 'Singers and bands in Shimla can create a free profile at livesingershimla.com/join to get bookings from hotels, weddings and events.'],
]
