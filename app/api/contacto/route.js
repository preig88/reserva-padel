import { ErrorApi, json, manejar, sesion } from '@/lib/servidor';

export const dynamic = 'force-dynamic';

const MAX_POR_HORA = 3;

// Un vecino escribe un mensaje: se guarda y el administrador lo lee en la pestaña Admin
export const POST = manejar(async (req) => {
  const { db, user, perfil } = await sesion(req);
  const b = await req.json().catch(() => ({}));
  const mensaje = String(b.mensaje ?? '').trim();
  if (mensaje.length < 3) throw new ErrorApi(400, 'Escribe tu mensaje.');
  if (mensaje.length > 1500) throw new ErrorApi(400, 'El mensaje es demasiado largo (máximo 1500 letras).');

  // Límite sencillo para evitar abusos: 3 mensajes por hora y vecino
  const { count, error: eCuenta } = await db
    .from('mensajes')
    .select('id', { count: 'exact', head: true })
    .eq('usuario_id', user.id)
    .gt('creado_en', new Date(Date.now() - 3600000).toISOString());
  if (eCuenta) throw eCuenta;
  if (count >= MAX_POR_HORA) {
    throw new ErrorApi(429, 'Has enviado varios mensajes seguidos. Inténtalo de nuevo dentro de un rato.');
  }

  const { error } = await db.from('mensajes').insert({
    usuario_id: user.id,
    nombre: perfil.nombre,
    email: user.email,
    calle: perfil.calle,
    numero: perfil.numero,
    texto: mensaje,
  });
  if (error) throw error;
  return json({ ok: true }, 201);
});
