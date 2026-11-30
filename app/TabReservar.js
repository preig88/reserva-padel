'use client';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import {
  APERTURA, ULTIMO_INICIO, DURACIONES, MAX_DIAS_ADELANTE, ahoraMadrid, finReserva, hhmm, sumarDias,
} from '@/lib/fechas';
import { MESES, SEMANA, textoFecha, trozos } from '@/lib/formato';
import { api } from '@/lib/cliente';
import { estadoHora } from '@/lib/horas';
import { Hoja, Horario, ConfirmarAnular } from './componentes';

// Horas de inicio posibles: 8:00, 8:30 ... 21:30
const INICIOS = [];
for (let m = APERTURA; m <= ULTIMO_INICIO; m += 30) INICIOS.push(m);

export default function TabReservar({ perfil, activa, alReservar }) {
  const [ahora, setAhora] = useState(null);
  const [fecha, setFecha] = useState(null);
  const [duracion, setDuracion] = useState(90);
  const [reservas, setReservas] = useState([]);
  const [errorCarga, setErrorCarga] = useState('');
  const [hoja, setHoja] = useState(null); // info | anular | reservar | ok
  const tira = useRef(null);

  // Hora actual (se refresca cada minuto)
  useEffect(() => {
    const poner = () => setAhora(ahoraMadrid());
    poner();
    const id = setInterval(poner, 60000);
    return () => clearInterval(id);
  }, []);

  const hoy = ahora?.fecha;
  // Día elegido: hoy al empezar, y si la app sigue abierta pasada la medianoche, pasa a hoy
  useEffect(() => {
    if (hoy && (!fecha || fecha < hoy)) setFecha(hoy);
  }, [hoy, fecha]);

  // Día que se está viendo: si llega tarde la respuesta de otro día, se ignora
  const fechaRef = useRef(null);
  fechaRef.current = fecha;

  const cargar = useCallback(async () => {
    if (!fecha) return;
    const pedida = fecha;
    try {
      const j = await api(`/api/reservas?fecha=${pedida}`);
      if (fechaRef.current !== pedida) return;
      setReservas(j.reservas);
      setErrorCarga('');
    } catch (e) {
      setErrorCarga(e.message || 'No se pueden cargar las reservas. Inténtalo de nuevo en un momento.');
    }
  }, [fecha]);

  useEffect(() => {
    setReservas([]);
    cargar();
    const id = setInterval(cargar, 30000);
    const alVolver = () => document.visibilityState === 'visible' && cargar();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [cargar]);

  // Al volver a esta pestaña, refrescar (por si se ha anulado algo)
  useEffect(() => { if (activa) cargar(); }, [activa, cargar]);

  // Colocar el día de hoy al principio de la tira
  const primeraVez = useRef(true);
  useEffect(() => {
    if (!fecha || !tira.current || !primeraVez.current) return;
    const el = tira.current.querySelector('[data-sel="1"]');
    if (el) {
      tira.current.scrollLeft = el.offsetLeft - 15;
      primeraVez.current = false;
    }
  }, [fecha]);

  if (!hoy || !fecha) return null;

  // Hoy y las dos semanas siguientes
  const dias = [];
  for (let i = 0; i <= MAX_DIAS_ADELANTE; i++) dias.push(sumarDias(hoy, i));

  function estado(inicio) {
    const pasada = fecha < hoy || (fecha === hoy && inicio <= ahora.minutos);
    return estadoHora({ inicio, duracion, reservas, pasada });
  }

  function pulsar(inicio) {
    const { tipo, reserva } = estado(inicio);
    setHoja(reserva ? { tipo: 'info', motivo: tipo, reserva, duracion } : { tipo: 'reservar', inicio });
  }

  // Una reserva ya terminada no se puede anular
  const terminada = (r) => fecha < hoy || (fecha === hoy && r.fin <= ahora.minutos);

  return (
    <main className="contenido" hidden={!activa}>
      <div className="dias" ref={tira}>
        {dias.map((f, i) => {
          const t = trozos(f);
          const cambioMes = i > 0 && trozos(dias[i - 1]).m !== t.m;
          const sel = f === fecha;
          return (
            <Fragment key={f}>
              {cambioMes && <span className="separador-mes" aria-hidden="true" />}
              <button
                data-sel={sel ? '1' : '0'}
                className={`dia${sel ? ' sel' : ''}`}
                onClick={() => setFecha(f)}
                aria-label={textoFecha(f)}
                aria-pressed={sel}
              >
                <span className="sem">{SEMANA[t.dia]}</span>
                <span className="num">{t.d}</span>
                <span className="mes">{MESES[t.m]}</span>
              </button>
            </Fragment>
          );
        })}
      </div>

      <div className="duraciones">
        {DURACIONES.map((d) => (
          <button
            key={d}
            className={`duracion${d === duracion ? ' sel' : ''}`}
            onClick={() => setDuracion(d)}
          >
            {d} min
          </button>
        ))}
      </div>

      <div className="horas">
        {INICIOS.map((inicio) => {
          const { tipo } = estado(inicio);
          // reservada: tachada en rojizo · solapa: tachada en gris (con esta duración chocaría)
          const clase = tipo === 'reservada' ? 'hora ocupada' : tipo === 'solapa' ? 'hora solapa' : 'hora';
          return (
            <button key={inicio} className={clase} disabled={tipo === 'pasada'} onClick={() => pulsar(inicio)}>
              {hhmm(inicio)}
            </button>
          );
        })}
      </div>

      {errorCarga && <p className="aviso error">{errorCarga}</p>}
      <p className="aviso">
        <b className="leyenda-roja">Tachada en rojo:</b> reservada (púlsala para ver qué casa).{' '}
        <b>Tachada en gris:</b> con la duración elegida chocaría con una reserva.{' '}
        <b>Gris claro:</b> ya ha pasado.
      </p>

      {hoja?.tipo === 'info' && (
        <Hoja cerrar={() => setHoja(null)}>
          {hoja.motivo === 'solapa' ? (
            <>
              <h2>No cabe con {hoja.duracion} min</h2>
              <p className="resumen">Esa hora chocaría con esta reserva. Prueba con una duración menor.</p>
            </>
          ) : (
            <h2 className="reservada">Hora reservada</h2>
          )}
          <Horario fecha={fecha} ini={hoja.reserva.ini} fin={hoja.reserva.fin} />
          <p className="quien">Calle {hoja.reserva.calle}, nº {hoja.reserva.numero}</p>
          {hoja.reserva.propia && <p className="resumen">Es de tu casa.</p>}
          {hoja.reserva.propia && hoja.reserva.id && !terminada(hoja.reserva) && (
            <button className="boton rojo" onClick={() => setHoja({ tipo: 'anular', reserva: hoja.reserva })}>
              Anular reserva
            </button>
          )}
          <button className="boton claro" onClick={() => setHoja(null)}>Cerrar</button>
        </Hoja>
      )}

      {hoja?.tipo === 'anular' && (
        <ConfirmarAnular
          reserva={{
            id: hoja.reserva.id,
            fecha,
            ini: hoja.reserva.ini,
            duracion: hoja.reserva.fin - hoja.reserva.ini,
          }}
          cerrar={() => setHoja(null)}
          hecho={() => {
            // las horas vuelven a quedar libres al momento, y se refresca todo
            setReservas((l) => l.filter((x) => x.id !== hoja.reserva.id));
            setHoja(null);
            cargar();
            alReservar?.();
          }}
        />
      )}

      {hoja?.tipo === 'reservar' && (
        <Confirmar
          perfil={perfil}
          fecha={fecha}
          inicio={hoja.inicio}
          duracion={duracion}
          cerrar={() => setHoja(null)}
          hecho={() => { setHoja({ tipo: 'ok', inicio: hoja.inicio }); cargar(); alReservar?.(); }}
          conflicto={cargar}
        />
      )}

      {hoja?.tipo === 'ok' && (
        <Hoja cerrar={() => setHoja(null)}>
          <h2 className="confirmada">¡Reserva confirmada!</h2>
          <Horario fecha={fecha} ini={hoja.inicio} fin={finReserva(hoja.inicio, duracion)} />
          <p className="resumen">Puedes verla o anularla en «Mis reservas».</p>
          <button className="boton" onClick={() => setHoja(null)}>Cerrar</button>
        </Hoja>
      )}
    </main>
  );
}

function Confirmar({ perfil, fecha, inicio, duracion, cerrar, hecho, conflicto }) {
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function reservar() {
    setError('');
    setEnviando(true);
    try {
      await api('/api/reservas', {
        method: 'POST',
        body: JSON.stringify({ fecha, ini: inicio, duracion }),
      });
      hecho();
    } catch (e) {
      setError(e.message);
      if (e.status === 409) conflicto();
      setEnviando(false);
    }
  }

  return (
    <Hoja cerrar={cerrar}>
      <h2>Reservar pista</h2>
      <Horario fecha={fecha} ini={inicio} fin={finReserva(inicio, duracion)} />
      <p className="resumen">Se reserva para tu casa: calle {perfil.calle}, nº {perfil.numero}.</p>
      <div className="aviso-cancelar">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>Si no puedes asistir, no olvides cancelar tu reserva</span>
      </div>
      {error && <p className="fila-error">{error}</p>}
      <button className="boton verde" onClick={reservar} disabled={enviando}>
        {enviando ? 'Reservando…' : 'Confirmar reserva'}
      </button>
      <button className="boton claro" onClick={cerrar}>Cancelar</button>
    </Hoja>
  );
}
