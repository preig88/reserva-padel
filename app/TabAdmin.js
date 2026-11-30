'use client';

import { useCallback, useEffect, useState } from 'react';
import { CALLES, MAX_CUENTAS_CASA } from '@/lib/casas';
import { api } from '@/lib/cliente';
import { Hoja } from './componentes';

function Vecinos() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [borrar, setBorrar] = useState(null);

  const cargar = useCallback(async () => {
    try {
      setDatos(await api('/api/admin/vecinos'));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  return (
    <>
      {error && <p className="aviso error">{error}</p>}
      {!datos && !error && <p className="vacio">Cargando…</p>}

      {datos && (
        <>
          <div className="tarjeta total-registros">
            <b>{datos.total}</b>
            <span>{datos.total === 1 ? 'vecino registrado' : 'vecinos registrados'} en total</span>
            <span className="desglose">
              {CALLES.map((calle) => `${calle}: ${datos.casas.filter((c) => c.calle === calle).reduce((n, c) => n + c.vecinos.length, 0)}`).join(' · ')}
            </span>
          </div>
          {datos.casas.length === 0 && <p className="vacio">Todavía no hay nadie registrado.</p>}

          {/* Primero Jumilla y después San Javier, cada una por orden de número */}
          {CALLES.map((calle) => {
            const casas = datos.casas.filter((c) => c.calle === calle).sort((a, b) => a.numero - b.numero);
            if (casas.length === 0) return null;
            const personas = casas.reduce((n, c) => n + c.vecinos.length, 0);
            return (
              <section key={calle}>
                <h2 className="titulo-calle">
                  Calle {calle}
                  <span>{personas} {personas === 1 ? 'vecino' : 'vecinos'} · {casas.length} {casas.length === 1 ? 'casa' : 'casas'}</span>
                </h2>
                {casas.map((c) => (
                  <div className="tarjeta casa" key={`${c.calle}-${c.numero}`}>
                    <div className="casa-titulo">
                      Nº {c.numero}
                      <span className="casa-cuenta">{c.vecinos.length}/{MAX_CUENTAS_CASA}</span>
                    </div>
                    {c.vecinos.map((v) => (
                      <div className="vecino" key={v.id}>
                        <div className="vecino-datos">
                          <b>{v.nombre}</b>
                          <span>{v.email}</span>
                        </div>
                        <button className="boton rojo pequeno" onClick={() => setBorrar({ ...v, calle: c.calle, numero: c.numero })}>
                          Eliminar perfil
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </section>
            );
          })}
        </>
      )}

      {borrar && (
        <ConfirmarBorrar
          vecino={borrar}
          cerrar={() => setBorrar(null)}
          hecho={() => { setBorrar(null); cargar(); }}
        />
      )}
    </>
  );
}

function ConfirmarBorrar({ vecino, cerrar, hecho }) {
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function eliminar() {
    setError('');
    setEnviando(true);
    try {
      await api(`/api/admin/vecinos/${vecino.id}`, { method: 'DELETE' });
      hecho();
    } catch (e) {
      if (e.status === 404) return hecho();
      setError(e.message);
      setEnviando(false);
    }
  }

  return (
    <Hoja cerrar={cerrar}>
      <h2>¿Eliminar este perfil?</h2>
      <p className="quien">{vecino.nombre}</p>
      <p className="resumen">{vecino.email}</p>
      <p className="resumen">Calle {vecino.calle}, nº {vecino.numero}</p>
      <p className="resumen">Se borrarán su cuenta y sus reservas futuras. No se puede deshacer.</p>
      {error && <p className="fila-error">{error}</p>}
      <button className="boton rojo" onClick={eliminar} disabled={enviando}>
        {enviando ? 'Eliminando…' : 'Sí, eliminar perfil'}
      </button>
      <button className="boton claro" onClick={cerrar}>No, volver</button>
    </Hoja>
  );
}

// ---- Mensajes de los vecinos ----

const cuando = (iso) =>
  new Date(iso).toLocaleString('es-ES', {
    timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });

function Mensajes({ alCambiar }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  const [borrar, setBorrar] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const j = await api('/api/admin/mensajes');
      setLista(j.mensajes);
      setError('');
    } catch (e) {
      setError(
        /table|relation|schema cache/i.test(e.message)
          ? 'Falta crear la tabla de mensajes en Supabase (archivo supabase/mensajes.sql).'
          : e.message,
      );
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function marcar(m, leido) {
    setLista((l) => l.map((x) => (x.id === m.id ? { ...x, leido } : x)));
    try {
      await api(`/api/admin/mensajes/${m.id}`, { method: 'PATCH', body: JSON.stringify({ leido }) });
    } catch (e) {
      setError(e.message);
    }
    alCambiar();
  }

  return (
    <>
      {error && <p className="aviso error">{error}</p>}
      {!lista && !error && <p className="vacio">Cargando…</p>}
      {lista && lista.length === 0 && <p className="vacio">No hay mensajes.</p>}

      {lista?.map((m) => (
        <div className={`tarjeta mensaje${m.leido ? '' : ' nuevo'}`} key={m.id}>
          <div className="mensaje-cabecera">
            <b>{m.nombre}</b>
            <span>{cuando(m.creado_en)}</span>
          </div>
          <div className="mensaje-casa">Calle {m.calle}, nº {m.numero} · {m.email}</div>
          <p className="mensaje-texto">{m.texto}</p>
          <div className="mensaje-acciones">
            <a
              className="boton claro pequeno"
              href={`mailto:${m.email}?subject=${encodeURIComponent('Pádel Tikal: respuesta a tu mensaje')}`}
            >
              Responder
            </a>
            <button className="boton claro pequeno" onClick={() => marcar(m, !m.leido)}>
              {m.leido ? 'Marcar sin leer' : 'Marcar como leído'}
            </button>
            <button className="boton rojo-borde pequeno" onClick={() => setBorrar(m)}>Borrar</button>
          </div>
        </div>
      ))}

      {borrar && (
        <Hoja cerrar={() => setBorrar(null)}>
          <h2>¿Borrar este mensaje?</h2>
          <p className="resumen">De {borrar.nombre}, calle {borrar.calle}, nº {borrar.numero}. No se puede deshacer.</p>
          <button
            className="boton rojo"
            onClick={async () => {
              const m = borrar;
              setBorrar(null);
              setLista((l) => l.filter((x) => x.id !== m.id));
              try { await api(`/api/admin/mensajes/${m.id}`, { method: 'DELETE' }); } catch (e) { setError(e.message); }
              alCambiar();
            }}
          >
            Sí, borrar
          </button>
          <button className="boton claro" onClick={() => setBorrar(null)}>No, volver</button>
        </Hoja>
      )}
    </>
  );
}

// ---- Pestaña Admin: Vecinos | Mensajes ----

export default function TabAdmin({ sinLeer, alCambiar }) {
  // Si hay mensajes nuevos, se abre directamente en Mensajes
  const [vista, setVista] = useState(sinLeer > 0 ? 'mensajes' : 'vecinos');

  return (
    <main className="contenido">
      <div className="segmento">
        <button className={vista === 'vecinos' ? 'sel' : ''} onClick={() => setVista('vecinos')}>Vecinos</button>
        <button className={vista === 'mensajes' ? 'sel' : ''} onClick={() => setVista('mensajes')}>
          Mensajes{sinLeer > 0 && <span className="punto">{sinLeer}</span>}
        </button>
      </div>
      {vista === 'vecinos' ? <Vecinos /> : <Mensajes alCambiar={alCambiar} />}
    </main>
  );
}
