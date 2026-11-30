import { ErrorApi, json, manejar, sesion } from '@/lib/servidor';

export const dynamic = 'force-dynamic';

// Últimos envíos por vecino (límite sencillo para evitar abusos; vale por instancia del servidor)
const envios = new Map();
const MAX_POR_HORA = 3;

const unaLinea = (s) => String(s).replace(/[\r\n]+/g, ' ').trim();

// Un vecino escribe un mensaje y le llega por correo al administrador (vía Resend)
export const POST = manejar(async (req) => {
  const { user, perfil } = await sesion(req);
  const b = await req.json().catch(() => ({}));
  const mensaje = String(b.mensaje ?? '').trim();
  if (mensaje.length < 3) throw new ErrorApi(400, 'Escribe tu mensaje.');
  if (mensaje.length > 1500) throw new ErrorApi(400, 'El mensaje es demasiado largo (máximo 1500 letras).');

  const clave = process.env.RESEND_API_KEY;
  const destino = process.env.CONTACTO_EMAIL;
  if (!clave || !destino) {
    throw new ErrorApi(503, 'Ahora mismo no se pueden enviar mensajes desde la app.', 'SIN_CORREO');
  }

  const ahora = Date.now();
  const recientes = (envios.get(user.id) || []).filter((t) => ahora - t < 3600000);
  if (recientes.length >= MAX_POR_HORA) {
    throw new ErrorApi(429, 'Has enviado varios mensajes seguidos. Inténtalo de nuevo dentro de un rato.');
  }

  const nombre = unaLinea(perfil.nombre);
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.CONTACTO_FROM || 'Pádel Tikal <onboarding@resend.dev>',
      to: [destino],
      reply_to: user.email, // al pulsar «Responder» le escribes al vecino
      subject: `Pádel Tikal: mensaje de ${nombre} (${perfil.calle}, nº ${perfil.numero})`,
      text:
        `De: ${nombre}\nEmail: ${user.email}\nCasa: calle ${perfil.calle}, nº ${perfil.numero}\n\n${mensaje}\n`,
    }),
  });
  if (!r.ok) {
    console.error('Resend', r.status, await r.text().catch(() => ''));
    throw new ErrorApi(502, 'No se pudo enviar el mensaje. Inténtalo de nuevo más tarde.');
  }

  recientes.push(ahora);
  envios.set(user.id, recientes);
  return json({ ok: true });
});
