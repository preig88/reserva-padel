import { MAX_MINUTOS_SEMANA, ahoraMadrid, lunesDe, madridAUtc, sumarDias } from '@/lib/fechas';
import { json, manejar, sesion } from '@/lib/servidor';

export const dynamic = 'force-dynamic';

const minutos = (r) => Math.round((Date.parse(r.fin) - Date.parse(r.inicio)) / 60000);

// Reservas próximas de la casa del vecino y un pequeño resumen (esta semana y total)
export const GET = manejar(async (req) => {
  const { db, perfil } = await sesion(req);
  const lunes = lunesDe(ahoraMadrid().fecha);
  const [proximas, semana, total] = await Promise.all([
    db
      .from('reservas')
      .select('id, inicio, fin')
      .eq('calle', perfil.calle)
      .eq('numero', perfil.numero)
      .gt('fin', new Date().toISOString())
      .order('inicio'),
    db
      .from('reservas')
      .select('inicio, fin')
      .eq('calle', perfil.calle)
      .eq('numero', perfil.numero)
      .gte('inicio', madridAUtc(lunes, 0).toISOString())
      .lt('inicio', madridAUtc(sumarDias(lunes, 7), 0).toISOString()),
    db
      .from('reservas')
      .select('id', { count: 'exact', head: true })
      .eq('calle', perfil.calle)
      .eq('numero', perfil.numero),
  ]);
  for (const r of [proximas, semana, total]) if (r.error) throw r.error;

  return json({
    reservas: proximas.data.map((r) => {
      const { fecha, minutos: ini } = ahoraMadrid(Date.parse(r.inicio));
      return { id: r.id, fecha, ini, duracion: minutos(r) };
    }),
    resumen: {
      usadosSemana: semana.data.reduce((t, r) => t + minutos(r), 0),
      maximoSemana: MAX_MINUTOS_SEMANA,
      total: total.count ?? 0,
    },
  });
});
