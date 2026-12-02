'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/cliente';
import { entorno } from '@/lib/entorno';
import { VAPID_PUBLIC } from '@/lib/vapid';

// La clave pública viene en base64 «url-safe»; el navegador la quiere en bytes
function aBytes(base64) {
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4);
  const bin = atob((base64 + relleno).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...bin].map((c) => c.charCodeAt(0)));
}

// El service worker puede no estar listo (p. ej. justo tras instalar): no esperar para siempre
const registro = () =>
  Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, no) => setTimeout(() => no(new Error('sin service worker')), 5000)),
  ]);

export default function Recordatorios() {
  const [estado, setEstado] = useState('cargando'); // cargando | activo | inactivo | denegado | ios-sin-instalar | no-soportado
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const comprobar = useCallback(async () => {
    const { ios, standalone } = entorno();
    if (ios && !standalone) return setEstado('ios-sin-instalar');
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      return setEstado('no-soportado');
    }
    if (Notification.permission === 'denied') return setEstado('denegado');
    try {
      const reg = await registro();
      const sub = await reg.pushManager.getSubscription();
      if (sub && Notification.permission === 'granted') {
        setEstado('activo');
        // Por si el servidor lo había perdido: se vuelve a registrar sin avisar
        api('/api/push/suscribir', { method: 'POST', body: JSON.stringify(sub.toJSON()) }).catch(() => {});
      } else {
        setEstado('inactivo');
      }
    } catch {
      setEstado('inactivo');
    }
  }, []);

  useEffect(() => { comprobar(); }, [comprobar]);

  async function activar() {
    setError('');
    setAviso('');
    setTrabajando(true);
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') {
        setEstado(permiso === 'denied' ? 'denegado' : 'inactivo');
        return;
      }
      const reg = await registro();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(VAPID_PUBLIC) });
      }
      await api('/api/push/suscribir', { method: 'POST', body: JSON.stringify(sub.toJSON()) });
      setEstado('activo');
      setAviso('¡Listo! Te avisaremos 2 horas antes de cada reserva de tu casa.');
    } catch (e) {
      setError(e.status ? e.message : 'No se han podido activar los recordatorios en este dispositivo. Inténtalo de nuevo.');
    } finally {
      setTrabajando(false);
    }
  }

  async function desactivar() {
    setError('');
    setAviso('');
    setTrabajando(true);
    try {
      const reg = await registro();
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api('/api/push/suscribir', { method: 'DELETE', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
        await sub.unsubscribe();
      }
      setEstado('inactivo');
    } catch {
      setError('No se pudieron desactivar. Inténtalo de nuevo.');
    } finally {
      setTrabajando(false);
    }
  }

  async function probar() {
    setError('');
    setAviso('');
    setTrabajando(true);
    try {
      await api('/api/push/probar', { method: 'POST' });
      setAviso('Prueba enviada: te llegará una notificación en unos segundos.');
    } catch (e) {
      setError(e.message);
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <div className="tarjeta">
      {estado === 'cargando' && <p className="ayuda sin-margen">Comprobando…</p>}

      {estado === 'inactivo' && (
        <>
          <p className="ayuda sin-margen">Te avisamos 2 horas antes de cada reserva de tu casa.</p>
          <button className="boton" style={{ marginTop: 14 }} onClick={activar} disabled={trabajando}>
            {trabajando ? 'Activando…' : 'Activar recordatorios'}
          </button>
        </>
      )}

      {estado === 'activo' && (
        <>
          <p className="recordatorios-ok">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M5 13l4 4L19 7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Recordatorios activados
          </p>
          <p className="ayuda">Te avisamos 2 horas antes de cada reserva de tu casa.</p>
          <div className="enlaces-fila">
            <button className="enlace" onClick={probar} disabled={trabajando}>Enviar una prueba</button>
            <button className="enlace" onClick={desactivar} disabled={trabajando}>Desactivar</button>
          </div>
        </>
      )}

      {estado === 'denegado' && (
        <p className="ayuda sin-margen">
          Las notificaciones están bloqueadas para esta app. Para activarlas, permítelas en los ajustes del
          navegador o del móvil y vuelve aquí.
        </p>
      )}

      {estado === 'ios-sin-instalar' && (
        <>
          <p className="ayuda sin-margen">
            <b>En iPhone, primero hay que añadir la app a la pantalla de inicio:</b>
          </p>
          <ol className="pasos" style={{ marginTop: 10 }}>
            <li>Pulsa <b>Compartir</b> en Safari.</li>
            <li>Elige <b>Añadir a pantalla de inicio</b>.</li>
            <li>Abre la app desde su icono y vuelve a esta pantalla para activar los recordatorios.</li>
          </ol>
        </>
      )}

      {estado === 'no-soportado' && (
        <p className="ayuda sin-margen">
          Este navegador no permite recordatorios. Prueba con Chrome o instala la app en tu móvil.
        </p>
      )}

      {error && <p className="fila-error">{error}</p>}
      {aviso && <p className="fila-ok">{aviso}</p>}
    </div>
  );
}
