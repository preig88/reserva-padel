import { ahoraMadrid } from '@/lib/fechas';
import { enviarPush, iguales, payloadRecordatorio } from '@/lib/push';
import { ErrorApi, json, manejar } from '@/lib/servidor';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

// La llama Supabase (pg_cron + pg_net) cada 5 minutos. Avisa de las reservas que empiezan en
// 2 horas o menos, una sola vez cada una, a todas las cuentas de la casa.
export const POST = manejar(async (req) => {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) throw new ErrorApi(503, 'Falta CRON_SECRET en el servidor.');
  if (!iguales(req.headers.get('x-cron-secret') || '', secreto)) throw new ErrorApi(401, 'No autorizado.');

  const db = supabase();
  // Reclama las reservas pendientes de avisar: la base de datos las marca a la vez que las
  // devuelve, así que cada reserva solo sale una vez aunque se solapen dos ejecuciones.
  const { data: reservas, error } = await db.rpc('reclamar_recordatorios');
  if (error) throw error;

  let enviados = 0;
  let dispositivos = 0;
  let reintentos = 0;
  for (const r of reservas) {
    const soltar = () => db.from('reservas').update({ aviso_enviado_en: null }).eq('id', r.id);
    try {
      const { data: perfiles, error: e1 } = await db.from('perfiles').select('id').eq('calle', r.calle).eq('numero', r.numero);
      if (e1) throw e1;
      const ids = perfiles.map((p) => p.id);
      if (!ids.length) continue;
      const { data: subs, error: e2 } = await db
        .from('push_suscripciones')
        .select('id, endpoint, p256dh, auth')
        .in('usuario_id', ids);
      if (e2) throw e2;
      if (!subs.length) continue;

      const ini = ahoraMadrid(Date.parse(r.inicio)).minutos;
      const duracion = Math.round((Date.parse(r.fin) - Date.parse(r.inicio)) / 60000);
      const payload = payloadRecordatorio(ini, duracion, r.id);
      const res = await Promise.all(subs.map((s) => enviarPush(s, payload)));

      const caducadas = subs.filter((_, i) => res[i].estado === 'caducada').map((s) => s.id);
      if (caducadas.length) await db.from('push_suscripciones').delete().in('id', caducadas);
      const ok = res.filter((x) => x.estado === 'ok').length;
      enviados += ok;
      dispositivos += subs.length;
      // Si no llegó a ningún dispositivo por un fallo pasajero, se vuelve a intentar en 5 minutos
      if (!ok && res.some((x) => x.estado === 'transitorio')) {
        await soltar();
        reintentos++;
      }
    } catch (e) {
      console.error('recordatorio', r.id, e?.message || e);
      await soltar();
      reintentos++;
    }
  }
  return json({ reservas: reservas.length, dispositivos, enviados, reintentos });
});
