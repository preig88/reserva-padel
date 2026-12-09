'use client';

import { useState } from 'react';
import { api } from '@/lib/cliente';
import { urlApp } from '@/lib/formato';
import { supabaseCliente } from '@/lib/supabaseCliente';
import { Hoja, InstalarApp } from './componentes';
import Recordatorios from './Recordatorios';

export default function TabPerfil({ perfil, error, instalar, alInstalar }) {
  const [confirmar, setConfirmar] = useState(false);
  const [contacto, setContacto] = useState(false);
  const [avisoCompartir, setAvisoCompartir] = useState('');

  // Abre el menú de compartir del móvil (WhatsApp, etc.); si no existe, copia el enlace
  async function compartir() {
    setAvisoCompartir('');
    const url = urlApp();
    const texto =
      'Reserva la pista de pádel de Tikal III y IV desde esta app. ' +
      'Para crear tu cuenta necesitarás la contraseña de la urbanización. ' +
      'Si tienes iPhone, ábrelo en Safari para poder instalarla.';
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Pádel Tikal III y IV', text: texto, url });
        return;
      } catch (e) {
        if (e?.name === 'AbortError') return; // el usuario cerró el menú
      }
    }
    try {
      await navigator.clipboard.writeText(`${texto} ${url}`);
      setAvisoCompartir('Enlace copiado. Pégalo en WhatsApp o donde quieras.');
    } catch {
      setAvisoCompartir(`Copia este enlace: ${url}`);
    }
  }

  // Al cerrar sesión, este móvil deja de recibir los recordatorios de esta cuenta
  async function salir() {
    try {
      const reg = await navigator.serviceWorker?.getRegistration?.();
      const sub = await reg?.pushManager?.getSubscription();
      if (sub) {
        await api('/api/push/suscribir', { method: 'DELETE', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }
    } catch {}
    supabaseCliente().auth.signOut();
  }

  return (
    <main className="contenido">
      {error && <p className="aviso error">{error}</p>}

      {perfil && (
        <>
          <div className="tarjeta">
            <Dato etiqueta="Nombre" valor={perfil.nombre} />
            <Dato etiqueta="Email" valor={perfil.email} />
            <Dato etiqueta="Calle" valor={perfil.calle} />
            <Dato etiqueta="Número" valor={perfil.numero} />
          </div>
        </>
      )}

      <h2 className="titulo-seccion">Recordatorios</h2>
      <Recordatorios />

      <h2 className="titulo-seccion">Instalar la app</h2>
      <InstalarApp instalar={instalar} alInstalar={alInstalar} />

      <h2 className="titulo-seccion">Compartir la app</h2>
      <div className="tarjeta">
        <p className="ayuda sin-margen">Envía el enlace a tus vecinos para que se registren.</p>
        <button className="boton" style={{ marginTop: 14 }} onClick={compartir}>Compartir la app</button>
        {avisoCompartir && <p className="fila-ok">{avisoCompartir}</p>}
      </div>

      <button className="boton claro grande" onClick={salir}>Cerrar sesión</button>
      <button className="boton rojo-borde" onClick={() => setConfirmar(true)}>Eliminar perfil</button>

      <button className="enlace-pequeno" onClick={() => setContacto(true)}>
        ¿Algo no va bien? Escríbenos
      </button>

      {confirmar && <ConfirmarEliminar cerrar={() => setConfirmar(false)} />}
      {contacto && <Contactar cerrar={() => setContacto(false)} />}
    </main>
  );
}

const Dato = ({ etiqueta, valor }) => (
  <div className="dato">
    <span>{etiqueta}</span>
    <b>{valor}</b>
  </div>
);

function ConfirmarEliminar({ cerrar }) {
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function eliminar() {
    setError('');
    setEnviando(true);
    try {
      await api('/api/perfil', { method: 'DELETE' });
      await supabaseCliente().auth.signOut().catch(() => {});
    } catch (e) {
      setError(e.message);
      setEnviando(false);
    }
  }

  return (
    <Hoja cerrar={cerrar}>
      <h2>¿Eliminar tu perfil?</h2>
      <p className="resumen">
        Se borrarán tu cuenta y tus reservas futuras. Esta acción no se puede deshacer.
      </p>
      {error && <p className="fila-error">{error}</p>}
      <button className="boton rojo" onClick={eliminar} disabled={enviando}>
        {enviando ? 'Eliminando…' : 'Sí, eliminar mi perfil'}
      </button>
      <button className="boton claro" onClick={cerrar}>No, volver</button>
    </Hoja>
  );
}

function Contactar({ cerrar }) {
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function enviar() {
    if (texto.trim().length < 3) return setError('Escribe tu mensaje.');
    setError('');
    setEnviando(true);
    try {
      await api('/api/contacto', { method: 'POST', body: JSON.stringify({ mensaje: texto }) });
      setEnviado(true);
    } catch (e) {
      setError(e.message);
      setEnviando(false);
    }
  }

  if (enviado) {
    return (
      <Hoja cerrar={cerrar}>
        <h2 className="confirmada">¡Mensaje enviado!</h2>
        <p className="resumen">Gracias. Lo leeremos y, si hace falta, te responderemos al email de tu cuenta.</p>
        <button className="boton" onClick={cerrar}>Cerrar</button>
      </Hoja>
    );
  }

  return (
    <Hoja cerrar={cerrar}>
      <h2>¿Algo no va bien?</h2>
      <p className="resumen">Cuéntanos qué ha pasado y te lo miramos. Te responderemos a tu email.</p>
      <textarea
        value={texto}
        maxLength={1500}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Escribe aquí tu mensaje"
        autoFocus
      />
      {error && <p className="fila-error">{error}</p>}
      <button className="boton" onClick={enviar} disabled={enviando}>
        {enviando ? 'Enviando…' : 'Enviar mensaje'}
      </button>
      <button className="boton claro" onClick={cerrar}>Cancelar</button>
    </Hoja>
  );
}
