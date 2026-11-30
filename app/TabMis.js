'use client';

import { useState } from 'react';
import { Horario, ConfirmarAnular } from './componentes';

// 900 -> «15», 930 -> «15,5», 0 -> «0» (horas, con coma decimal)
function horas(min) {
  const h = min / 60;
  return Number.isInteger(h) ? String(h) : h.toFixed(1).replace('.', ',');
}

// La lista se carga en App en cuanto inicias sesión, para que aparezca al instante
export default function TabMis({ lista, resumen, error, recargar, quitar }) {
  const [anular, setAnular] = useState(null);

  return (
    <main className="contenido">
      {resumen && (
        <div className="resumen-tarjeta">
          <div className="dato-resumen">
            <b>{resumen.total}</b>
            <span>{resumen.total === 1 ? 'reserva' : 'reservas'}</span>
          </div>
          <div className="dato-resumen">
            <b>{horas(resumen.minutosJugados)}</b>
            <span>{resumen.minutosJugados === 60 ? 'hora jugada' : 'horas jugadas'}</span>
          </div>
        </div>
      )}
      <h2 className="titulo-seccion" style={{ marginTop: 14 }}>Reservas de tu casa</h2>
      {error && <p className="aviso error">{error}</p>}
      {!lista && !error && <p className="vacio">Cargando…</p>}
      {lista && lista.length === 0 && <p className="vacio">Todavía no tienes reservas.</p>}

      {lista?.map((r) => (
        <div className="tarjeta reserva" key={r.id}>
          <Horario fecha={r.fecha} ini={r.ini} fin={r.ini + r.duracion} pequeno />
          <button className="boton rojo" onClick={() => setAnular(r)}>Anular reserva</button>
        </div>
      ))}

      {anular && (
        <ConfirmarAnular
          reserva={anular}
          cerrar={() => setAnular(null)}
          hecho={() => { quitar(anular.id); setAnular(null); recargar(); }}
        />
      )}
    </main>
  );
}
