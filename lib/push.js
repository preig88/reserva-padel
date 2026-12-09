import { createHash, timingSafeEqual } from 'node:crypto';
import webpush from 'web-push';
import { hhmm } from './fechas';
import { VAPID_PUBLIC } from './vapid';
import { ErrorApi } from './servidor';

// Servidores de notificaciones de cada navegador. Solo se aceptan estas direcciones: si no, un
// vecino podría hacer que el servidor llamase a cualquier dirección de internet.
const EXACTOS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];
const SUFIJOS = ['.notify.windows.com', '.push.apple.com', '.push.services.mozilla.com'];

export function endpointPermitido(endpoint) {
  let u;
  try { u = new URL(endpoint); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  // PUSH_HOSTS_EXTRA: solo para pruebas en local (lo controla quien administra el servidor)
  const extra = (process.env.PUSH_HOSTS_EXTRA || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (extra.includes(u.host)) return true;
  if (u.port && u.port !== '443') return false;
  const h = u.hostname.toLowerCase();
  return EXACTOS.includes(h) || SUFIJOS.some((s) => h.endsWith(s));
}

let preparado = false;
function preparar() {
  if (preparado) return;
  const privada = process.env.VAPID_PRIVATE_KEY;
  if (!privada) {
    throw new ErrorApi(503, 'Los recordatorios todavía no están activados en el servidor.', 'SIN_VAPID');
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://padeltikal.vercel.app', VAPID_PUBLIC, privada);
  preparado = true;
}

// Envía una notificación a un dispositivo.
// estado: 'ok' | 'caducada' (el dispositivo ya no existe: se borra) | 'rechazada' | 'transitorio' (reintentar)
export async function enviarPush(s, payload) {
  preparar();
  try {
    await webpush.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
      JSON.stringify(payload),
      { TTL: 3600, urgency: 'high' },
    );
    return { estado: 'ok' };
  } catch (e) {
    const c = e?.statusCode;
    if (c === 404 || c === 410) return { estado: 'caducada' };
    if (c && c >= 400 && c < 500 && c !== 429) return { estado: 'rechazada', codigo: c };
    return { estado: 'transitorio', codigo: c };
  }
}

// Texto del recordatorio de una reserva (ini en minutos desde las 0:00, hora de Madrid)
export const payloadRecordatorio = (ini, duracion, reservaId) => ({
  titulo: `Tienes la pista reservada hoy a las ${hhmm(ini)} (${duracion} min)`,
  cuerpo: 'Si no puedes jugar, recuerda cancelar la reserva',
  url: '/?tab=mis',
  tag: `reserva-${reservaId}`,
});

const huella = (s) => createHash('sha256').update(String(s)).digest();
export const iguales = (a, b) => timingSafeEqual(huella(a), huella(b));
