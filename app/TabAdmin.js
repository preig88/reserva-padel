'use client';

import { useCallback, useEffect, useState } from 'react';
import { CALLES, MAX_CUENTAS_CASA } from '@/lib/casas';
import { api } from '@/lib/cliente';
import { Hoja } from './componentes';

export default function TabAdmin() {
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
    <main className="contenido">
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
    </main>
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
