// Browser client for /api/whatsapp (WhatsApp Cloud API; the server holds the token).
import { callApi } from './serverApi';

export const whatsappHealth = () => callApi('whatsapp', 'health');
// Sends a real WhatsApp text. The server only allows the live demo number from Settings.
export const sendWhatsAppText = (phone, text) => callApi('whatsapp', 'send', { method: 'POST', body: { phone, text } });

// Same normalisation as the server: digits with country code
const digits = (phone) => {
  const d = String(phone || '').replace(/\D/g, '');
  return /^\d{10}$/.test(d) ? `91${d}` : d;
};
// Should this patient's reminder go out for real? (live messages on, and it's the live demo number)
export const isLiveWhatsApp = (settings, patient) => {
  const live = settings?.liveCalls;
  return !!(live?.enabled && live.phone && patient?.phone && digits(live.phone) === digits(patient.phone));
};
