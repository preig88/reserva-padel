import { enviarPush } from '@/lib/push';
import { ErrorApi, json, manejar, sesion } from '@/lib/servidor';

export const dynamic = 'force-dynamic';

const ultimas = new Map(); // límite sencillo: una prueba cada 20 s por cuenta

// Envía una notificación de prueba a los dispositivos de tu cuenta
export const POST = manejar(async (req) => {
  const { db, user } = await sesion(req);
  const antes = ultimas.get(user.id) || 0;
  if (Date.now() - antes < 20000) throw new ErrorApi(429, 'Espera unos segundos antes de otra prueba.');
  ultimas.set(user.id, Date.now());

  const { data: subs, error } = await db
    .from('push_suscripciones')
    .select('id, endpoint, p256dh, auth')
    .eq('usuario_id', user.id);
  if (error) throw error;
  if (!subs.length) throw new ErrorApi(404, 'Este dispositivo no tiene los recordatorios activados.');

  const payload = {
    titulo: 'Prueba de recordatorio',
    cuerpo: 'Si ves esto, los recordatorios funcionan',
    url: '/?tab=mis',
    tag: 'prueba',
  };
  const res = await Promise.all(subs.map((s) => enviarPush(s, payload)));
  const caducadas = subs.filter((_, i) => res[i].estado === 'caducada').map((s) => s.id);
  if (caducadas.length) await db.from('push_suscripciones').delete().in('id', caducadas);
  const enviados = res.filter((r) => r.estado === 'ok').length;
  if (!enviados) throw new ErrorApi(502, 'No se pudo enviar la prueba. Desactiva y vuelve a activar los recordatorios.');
  return json({ ok: true, enviados });
});
