import { ErrorApi, json, manejar, sesionAdmin } from '@/lib/servidor';

export const dynamic = 'force-dynamic';

const idValido = (id) => /^[0-9a-f-]{36}$/i.test(id);

// Marcar un mensaje como leído o sin leer
export const PATCH = manejar(async (req, { params }) => {
  const { db } = await sesionAdmin(req);
  const { id } = await params;
  if (!idValido(id)) throw new ErrorApi(400, 'Mensaje no válido');
  const b = await req.json().catch(() => ({}));
  const { error } = await db.from('mensajes').update({ leido: !!b.leido }).eq('id', id);
  if (error) throw error;
  return json({ ok: true });
});

// Borrar un mensaje
export const DELETE = manejar(async (req, { params }) => {
  const { db } = await sesionAdmin(req);
  const { id } = await params;
  if (!idValido(id)) throw new ErrorApi(400, 'Mensaje no válido');
  const { error } = await db.from('mensajes').delete().eq('id', id);
  if (error) throw error;
  return json({ ok: true });
});
