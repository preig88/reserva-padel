import { ahoraMadrid } from '@/lib/fechas';
import { json, manejar, sesion } from '@/lib/servidor';

export const dynamic = 'force-dynamic';

const minutos = (r) => Math.round((Date.parse(r.fin) - Date.parse(r.inicio)) / 60000);

// Reservas próximas de la casa del vecino y un pequeño resumen (total y horas ya jugadas)
export const GET = manejar(async (req) => {
  const { db, perfil } = await sesion(req);
  const ahora = new Date().toISOString();
  const casa = () => db.from('reservas');

  const [proximas, jugadas, total] = await Promise.all([
    casa()
      .select('id, inicio, fin')
      .eq('calle', perfil.calle)
      .eq('numero', perfil.numero)
      .gt('fin', ahora)
      .order('inicio'),
    // Horas jugadas: solo reservas que ya han terminado
    casa().select('inicio, fin').eq('calle', perfil.calle).eq('numero', perfil.numero).lte('fin', ahora),
    casa().select('id', { count: 'exact', head: true }).eq('calle', perfil.calle).eq('numero', perfil.numero),
  ]);
  for (const r of [proximas, jugadas, total]) if (r.error) throw r.error;

  return json({
    reservas: proximas.data.map((r) => {
      const { fecha, minutos: ini } = ahoraMadrid(Date.parse(r.inicio));
      return { id: r.id, fecha, ini, duracion: minutos(r) };
    }),
    resumen: {
      total: total.count ?? 0,
      minutosJugados: jugadas.data.reduce((t, r) => t + minutos(r), 0),
    },
  });
});
