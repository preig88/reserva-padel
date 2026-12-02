import { endpointPermitido } from '@/lib/push';
import { ErrorApi, json, manejar, sesion } from '@/lib/servidor';

export const dynamic = 'force-dynamic';

const MAX_DISPOSITIVOS = 10;

// Un dispositivo activa los recordatorios
export const POST = manejar(async (req) => {
  const { db, user } = await sesion(req);
  const b = await req.json().catch(() => ({}));
  const endpoint = String(b.endpoint ?? '');
  const p256dh = String(b.keys?.p256dh ?? '');
  const auth = String(b.keys?.auth ?? '');
  if (!endpoint || endpoint.length > 800 || !endpointPermitido(endpoint)) {
    throw new ErrorApi(400, 'Este dispositivo no admite recordatorios.');
  }
  if (!p256dh || !auth || p256dh.length > 200 || auth.length > 100) {
    throw new ErrorApi(400, 'Datos de suscripción no válidos.');
  }

  // Si el dispositivo ya estaba (p. ej. otra cuenta en el mismo móvil), pasa a esta cuenta
  const { error } = await db
    .from('push_suscripciones')
    .upsert({ usuario_id: user.id, endpoint, p256dh, auth }, { onConflict: 'endpoint' });
  if (error) throw error;

  // Como mucho 10 dispositivos por cuenta: se borran los más antiguos
  const { data: todos, error: e2 } = await db
    .from('push_suscripciones')
    .select('id')
    .eq('usuario_id', user.id)
    .order('creada_en', { ascending: false });
  if (e2) throw e2;
  const sobran = todos.slice(MAX_DISPOSITIVOS).map((x) => x.id);
  if (sobran.length) await db.from('push_suscripciones').delete().in('id', sobran);

  return json({ ok: true }, 201);
});

// Un dispositivo desactiva los recordatorios (solo puede quitar los suyos)
export const DELETE = manejar(async (req) => {
  const { db, user } = await sesion(req);
  const b = await req.json().catch(() => ({}));
  const endpoint = String(b.endpoint ?? '');
  if (!endpoint) throw new ErrorApi(400, 'Falta el dispositivo.');
  const { error } = await db.from('push_suscripciones').delete().eq('usuario_id', user.id).eq('endpoint', endpoint);
  if (error) throw error;
  return json({ ok: true });
});
