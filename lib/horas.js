// Estado de cada hora de inicio de la cuadrícula.
//
// Una reserva ocupa [ini, fin): por ejemplo 10:00 a 90 min = de 10:00 a 11:30, así que están
// reservadas 10:00, 10:30 y 11:00, y 11:30 queda libre.
// Según la duración elegida arriba, una hora de inicio también «choca» si la partida
// [inicio, inicio + duración) se solaparía con una reserva (con 60 min, 9:30 iría de 9:30 a
// 10:30 y pisaría la reserva de las 10:00).
//
// tipo: 'reservada' | 'solapa' | 'pasada' | 'libre'
export function estadoHora({ inicio, duracion, reservas, pasada }) {
  const dentro = reservas.find((r) => inicio >= r.ini && inicio < r.fin);
  if (dentro) return { tipo: 'reservada', reserva: dentro };
  const choca = reservas.find((r) => inicio < r.fin && inicio + duracion > r.ini);
  if (choca) return { tipo: 'solapa', reserva: choca };
  return { tipo: pasada ? 'pasada' : 'libre' };
}
