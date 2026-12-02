'use client';

import { useEffect, useState } from 'react';
import { hhmm } from '@/lib/fechas';

const CLAVE = 'padel-avisos-cerrados';

// Cartel de arriba: tienes una reserva que empieza en las próximas 2 horas.
// Funciona aunque no se hayan activado las notificaciones.
export default function AvisoReserva({ mis, ahora }) {
  const [cerrados, setCerrados] = useState([]);

  useEffect(() => {
    try { setCerrados(JSON.parse(localStorage.getItem(CLAVE) || '[]')); } catch {}
  }, []);

  if (!mis || !ahora) return null;
  const proxima = mis
    .filter((r) => r.fecha === ahora.fecha && r.ini > ahora.minutos && r.ini - ahora.minutos <= 120 && !cerrados.includes(r.id))
    .sort((a, b) => a.ini - b.ini)[0];
  if (!proxima) return null;

  function cerrar() {
    const nuevos = [...cerrados, proxima.id].slice(-50);
    setCerrados(nuevos);
    try { localStorage.setItem(CLAVE, JSON.stringify(nuevos)); } catch {}
  }

  return (
    <div className="aviso-reserva" role="status">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.7 20a2 2 0 0 1-3.4 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="aviso-reserva-texto">
        <b>Tienes la pista reservada hoy a las {hhmm(proxima.ini)} ({proxima.duracion} min)</b>
        <span>Si no puedes jugar, recuerda cancelar la reserva</span>
      </div>
      <button className="aviso-reserva-cerrar" onClick={cerrar} aria-label="Cerrar aviso">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
