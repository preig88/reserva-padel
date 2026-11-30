import { json, manejar, sesionAdmin } from '@/lib/servidor';

export const dynamic = 'force-dynamic';

// Mensajes de los vecinos, los más nuevos primero (solo administrador)
export const GET = manejar(async (req) => {
  const { db } = await sesionAdmin(req);
  const { data, error } = await db
    .from('mensajes')
    .select('id, nombre, email, calle, numero, texto, leido, creado_en')
    .order('creado_en', { ascending: false })
    .limit(200);
  if (error) throw error;
  return json({ mensajes: data, sinLeer: data.filter((m) => !m.leido).length });
});
