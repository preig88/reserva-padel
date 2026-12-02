'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/cliente';
import { ahoraMadrid } from '@/lib/fechas';
import { supabaseCliente } from '@/lib/supabaseCliente';
import Auth, { NuevaContrasena } from './Auth';
import TabReservar from './TabReservar';
import TabMis from './TabMis';
import TabPerfil from './TabPerfil';
import TabAdmin from './TabAdmin';
import AvisoReserva from './AvisoReserva';

const PESTANAS = [
  ['reservar', 'Reservar'],
  ['mis', 'Mis reservas'],
  ['perfil', 'Perfil'],
];

export default function App() {
  const [estado, setEstado] = useState('cargando'); // cargando | fuera | recuperar | dentro | sinconfig
  const [pestana, setPestana] = useState('reservar');
  const [perfil, setPerfil] = useState(null);
  const [errorPerfil, setErrorPerfil] = useState('');
  const [instalar, setInstalar] = useState(null);
  const [mis, setMis] = useState(null);
  const [resumenMis, setResumenMis] = useState(null);
  const [errorMis, setErrorMis] = useState('');
  const [ahora, setAhora] = useState(null);

  // Sesión guardada en el móvil
  useEffect(() => {
    let sb;
    try {
      sb = supabaseCliente();
    } catch {
      setEstado('sinconfig');
      return;
    }
    sb.auth.getSession().then(({ data }) =>
      setEstado((p) => (p === 'recuperar' ? p : data.session ? 'dentro' : 'fuera')));
    const { data } = sb.auth.onAuthStateChange((evento, session) => {
      if (evento === 'PASSWORD_RECOVERY') setEstado('recuperar');
      else if (evento === 'SIGNED_OUT') { setEstado('fuera'); setPerfil(null); setMis(null); setResumenMis(null); setPestana('reservar'); }
      else if (evento === 'SIGNED_IN') setEstado((p) => (p === 'recuperar' ? p : 'dentro'));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Hora actual (Madrid), para el aviso de «reserva en las próximas 2 horas»
  useEffect(() => {
    const poner = () => setAhora(ahoraMadrid());
    poner();
    const id = setInterval(poner, 30000);
    return () => clearInterval(id);
  }, []);

  // Al abrir la app desaparece la bolita roja del icono y las notificaciones pendientes
  useEffect(() => {
    const limpiar = () => {
      try { Promise.resolve(navigator.clearAppBadge?.()).catch(() => {}); } catch {}
      navigator.serviceWorker?.getRegistration?.()
        .then((r) => r?.getNotifications?.())
        .then((lista) => lista?.forEach((n) => n.close()))
        .catch(() => {});
    };
    limpiar();
    const alVolver = () => document.visibilityState === 'visible' && limpiar();
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, []);

  // Tocar una notificación abre la app en «Mis reservas»
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const alMensaje = (e) => { if (e.data?.tipo === 'abrir-mis') setPestana('mis'); };
    navigator.serviceWorker.addEventListener('message', alMensaje);
    return () => navigator.serviceWorker.removeEventListener('message', alMensaje);
  }, []);
  useEffect(() => {
    if (estado !== 'dentro') return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('tab') === 'mis') {
        setPestana('mis');
        window.history.replaceState(window.history.state, '', url.pathname);
      }
    } catch {}
  }, [estado]);

  // App instalable
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    const antes = (e) => { e.preventDefault(); setInstalar(e); };
    const instalada = () => setInstalar(null);
    window.addEventListener('beforeinstallprompt', antes);
    window.addEventListener('appinstalled', instalada);
    return () => {
      window.removeEventListener('beforeinstallprompt', antes);
      window.removeEventListener('appinstalled', instalada);
    };
  }, []);

  const cargarPerfil = useCallback(async () => {
    try {
      setPerfil(await api('/api/perfil'));
      setErrorPerfil('');
    } catch (e) {
      setErrorPerfil(e.message);
    }
  }, []);

  // Mis reservas se carga nada más entrar (y se refresca al abrir la pestaña)
  const cargarMis = useCallback(async () => {
    try {
      const j = await api('/api/mis-reservas');
      setMis(j.reservas);
      setResumenMis(j.resumen);
      setErrorMis('');
    } catch (e) {
      setErrorMis(e.message);
    }
  }, []);

  useEffect(() => {
    if (estado === 'dentro' && (pestana === 'perfil' || pestana === 'admin' || !perfil)) cargarPerfil();
  }, [estado, pestana, perfil, cargarPerfil]);

  useEffect(() => {
    if (estado === 'dentro') cargarMis();
  }, [estado, pestana, cargarMis]);

  async function pedirInstalar() {
    if (!instalar) return;
    instalar.prompt();
    await instalar.userChoice.catch(() => {});
    setInstalar(null);
  }

  let cuerpo;
  if (estado === 'cargando') cuerpo = null;
  else if (estado === 'sinconfig') {
    cuerpo = <main className="contenido"><p className="aviso error">La web todavía no está configurada.</p></main>;
  } else if (estado === 'fuera') cuerpo = <Auth instalar={instalar} alInstalar={pedirInstalar} />;
  else if (estado === 'recuperar') cuerpo = <NuevaContrasena terminado={() => setEstado('dentro')} />;
  else if (!perfil) {
    cuerpo = (
      <main className="contenido">
        {errorPerfil && (
          <>
            <p className="aviso error">{errorPerfil}</p>
            <button className="boton claro" onClick={() => supabaseCliente().auth.signOut()}>Cerrar sesión</button>
          </>
        )}
      </main>
    );
  } else {
    cuerpo = (
      <>
        <nav className={`pestanas${perfil.esAdmin ? ' cuatro' : ''}`}>
          {(perfil.esAdmin ? [...PESTANAS, ['admin', 'Admin']] : PESTANAS).map(([id, texto]) => (
            <button
              key={id}
              className={`pestana${pestana === id ? ' activa' : ''}`}
              onClick={() => setPestana(id)}
            >
              {texto}
              {id === 'admin' && perfil.mensajesSinLeer > 0 && <span className="punto">{perfil.mensajesSinLeer}</span>}
            </button>
          ))}
        </nav>
        <AvisoReserva mis={mis} ahora={ahora} />
        <TabReservar perfil={perfil} activa={pestana === 'reservar'} alReservar={cargarMis} />
        {pestana === 'mis' && (
          <TabMis
            lista={mis}
            resumen={resumenMis}
            error={errorMis}
            recargar={cargarMis}
            quitar={(id) => setMis((l) => (l ? l.filter((r) => r.id !== id) : l))}
          />
        )}
        {pestana === 'admin' && perfil.esAdmin && (
          <TabAdmin sinLeer={perfil.mensajesSinLeer} alCambiar={cargarPerfil} />
        )}
        {pestana === 'perfil' && (
          <TabPerfil perfil={perfil} error={errorPerfil} instalar={instalar} alInstalar={pedirInstalar} />
        )}
      </>
    );
  }

  return (
    <div className="app">
      <header className="cabecera"><h1>Pádel Tikal III y IV</h1></header>
      {cuerpo}
    </div>
  );
}
