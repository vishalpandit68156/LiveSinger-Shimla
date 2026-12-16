export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string) || 'https://livesingershimla.com').replace(/\/$/, '')
export const SITE_NAME = 'LiveSinger Shimla'
export const SITE_EMAIL = 'hello@livesingershimla.com'
export const KEYWORDS = ['live singer Shimla', 'singer in Shimla', 'top singer Shimla', 'best live singer in Shimla', 'live music Shimla', 'live show Shimla', 'wedding singer Shimla', 'Sufi singer Shimla', 'Bollywood singer Shimla', 'Pahari singer Shimla', 'band in Shimla', 'hotel live music Shimla', 'book singer Shimla', 'book singer for party Shimla', 'party singer Shimla', 'ghazal singer Shimla', 'Punjabi singer Shimla', 'acoustic singer Shimla']
/** Contact WhatsApp number, 10 digits without +91. The banner button shows only when this is set. */
export const SITE_WHATSAPP = ((import.meta.env.VITE_WHATSAPP as string) || '').replace(/\D/g, '').slice(-10)
export const whatsappLink = (text = 'Hi, I want to book a live singer in Shimla.') => `https://wa.me/91${SITE_WHATSAPP}?text=${encodeURIComponent(text)}`
