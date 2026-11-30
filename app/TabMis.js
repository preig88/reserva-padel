'use client';

import { useState } from 'react';
import { textoDuracion } from '@/lib/fechas';
import { Horario, ConfirmarAnular } from './componentes';

// La lista se carga en App en cuanto inicias sesión, para que aparezca al instante
export default function TabMis({ lista, resumen, error, recargar, quitar }) {
  const [anular, setAnular] = useState(null);

  return (
    <main className="contenido">
      {resumen && (
        <p className="resumen-mis">
          Esta semana: {textoDuracion(resumen.usadosSemana)} de {textoDuracion(resumen.maximoSemana)} ·
          Total: {resumen.total} {resumen.total === 1 ? 'reserva' : 'reservas'}
        </p>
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
