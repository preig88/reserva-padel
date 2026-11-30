'use client';

import { useEffect, useRef, useState } from 'react';
import { hhmm } from '@/lib/fechas';
import { api } from '@/lib/cliente';
import { textoFecha, urlApp } from '@/lib/formato';

// Ventanas abiertas (la última es la de arriba) y control del botón «atrás» del móvil.
// Al abrir una ventana se añade una entrada al historial: si se pulsa «atrás», se cierra la
// ventana en lugar de salir de la app. Si se cierra con un botón, se quita esa entrada.
const pila = [];
let entrada = false;

function alAtras() {
  window.removeEventListener('popstate', alAtras);
  if (!entrada) return;
  entrada = false;
  pila[pila.length - 1]?.cerrar();
}

// Ventana que sube desde abajo
export function Hoja({ children, cerrar }) {
  const cerrarRef = useRef(cerrar);
  cerrarRef.current = cerrar;

  useEffect(() => {
    const ventana = { cerrar: () => cerrarRef.current() };
    pila.push(ventana);
    if (!entrada) {
      window.history.pushState({ hoja: true }, '');
      entrada = true;
      window.addEventListener('popstate', alAtras);
    }
    return () => {
      pila.splice(pila.indexOf(ventana), 1);
      // Si se cambia de una ventana a otra, no se toca el historial
      setTimeout(() => {
        if (pila.length === 0 && entrada) {
          entrada = false;
          window.removeEventListener('popstate', alAtras);
          window.history.back();
        }
      }, 0);
    };
  }, []);

  return (
    <div className="fondo-oscuro" onClick={cerrar}>
      <div className="hoja" role="dialog" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

// Día y horas bien grandes (lo más importante de una reserva)
export function Horario({ fecha, ini, fin, pequeno }) {
  return (
    <div className={`horario${pequeno ? ' pequeno' : ''}`}>
      <div className="h-fecha">{textoFecha(fecha)}</div>
      <div className="h-horas">{hhmm(ini)}–{hhmm(fin)}</div>
    </div>
  );
}

// Icono «Compartir» de iPhone (cuadrado con flecha hacia arriba)
const IconoCompartir = () => (
  <svg className="icono-compartir" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// Instalar la app: botón automático si el navegador lo permite; si no, instrucciones cortas
export function InstalarApp({ instalar, alInstalar }) {
  const [modo, setModo] = useState(null); // 'instalada' | 'ios' | 'otro'
  const [enSafari, setEnSafari] = useState(true);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    const ua = navigator.userAgent;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setModo(standalone ? 'instalada' : ios ? 'ios' : 'otro');
    // Safari de verdad: sin Chrome/Firefox/Edge ni navegadores internos de otras apps
    setEnSafari(/Safari/.test(ua) && !/(CriOS|FxiOS|EdgiOS|OPiOS|GSA|FBAN|FBAV|Instagram|Line|Twitter|TikTok|Snapchat|MicroMessenger)/i.test(ua));
  }, []);

  async function copiar() {
    const url = urlApp();
    try {
      await navigator.clipboard.writeText(url);
      setAviso('Enlace copiado. Abre Safari y pégalo en la barra de direcciones.');
    } catch {
      setAviso(`Copia este enlace y ábrelo en Safari: ${url}`);
    }
  }

  return (
    <div className="tarjeta">
      {modo === 'instalada' && <p className="ayuda sin-margen">La app ya está instalada en este dispositivo.</p>}
      {modo !== 'instalada' && instalar && (
        <button className="boton" onClick={alInstalar}>Instalar app</button>
      )}
      {modo === 'ios' && !instalar && (
        <>
          {!enSafari && (
            <div className="caja-aviso">
              <b>Primero ábrela en Safari.</b>
              <span>En iPhone solo se puede instalar desde Safari.</span>
              <button className="boton" onClick={copiar}>Copiar enlace</button>
              {aviso ? <span className="ok">{aviso}</span> : <span>Pégalo en Safari y vuelve aquí.</span>}
            </div>
          )}
          <ol className="pasos">
            <li>Pulsa <b>Compartir</b> <IconoCompartir /></li>
            <li>Desliza hacia arriba y pulsa <b>Añadir a pantalla de inicio</b></li>
            <li>Pulsa <b>Añadir</b></li>
          </ol>
        </>
      )}
      {modo === 'otro' && !instalar && (
        <p className="ayuda sin-margen">
          Abre el menú del navegador (⋮ o ⋯) y elige <b>Instalar aplicación</b> o{' '}
          <b>Añadir a pantalla de inicio</b>.
        </p>
      )}
    </div>
  );
}

// Confirmación para anular una reserva (se usa en «Mis reservas» y en «Reservar»)
export function ConfirmarAnular({ reserva, cerrar, hecho }) {
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function anular() {
    setError('');
    setEnviando(true);
    try {
      await api(`/api/reservas/${reserva.id}`, { method: 'DELETE' });
      hecho();
    } catch (e) {
      if (e.status === 404) return hecho(); // ya no existía
      setError(e.message);
      setEnviando(false);
    }
  }

  return (
    <Hoja cerrar={cerrar}>
      <h2>¿Anular esta reserva?</h2>
      <Horario fecha={reserva.fecha} ini={reserva.ini} fin={reserva.ini + reserva.duracion} />
      <p className="resumen">La hora quedará libre para otros vecinos.</p>
      {error && <p className="fila-error">{error}</p>}
      <button className="boton rojo" onClick={anular} disabled={enviando}>
        {enviando ? 'Anulando…' : 'Sí, anular reserva'}
      </button>
      <button className="boton claro" onClick={cerrar}>No, mantenerla</button>
    </Hoja>
  );
}
