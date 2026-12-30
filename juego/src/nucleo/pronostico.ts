import type { Plano } from '../datos/fortalezas';
import { Batalla, type Ejercito } from './batalla';
import { Juego } from './juego';
import type { Estado } from './tipos';

/** Todo lo que hace falta para pelear de mentira. Son solo datos, así que puede viajar a otro hilo. */
export interface Pedido {
  id: string;
  e: Ejercito;
  estado: Estado;
  veces: number;
  plano: (Omit<Plano, 'solido'> & { tapadas: Uint8Array }) | null;
}

export function pedido(id: string, e: Ejercito, estado: Estado, plano: Plano | null, veces: number): Pedido {
  if (!plano) return { id, e, estado, veces, plano: null };
  const { solido: _, ...datos } = plano, L = plano.lado, tapadas = new Uint8Array(L * L);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) if (plano.solido(x, y)) tapadas[y * L + x] = 1;
  return { id, e, estado, veces, plano: { ...datos, tapadas } };
}

/** Pelea varias veces con distinta suerte. Entrega cuánto se gana (de 0 a 1) al terminar cada pelea, y nada mientras sigue. */
export function* pelear(p: Pedido): Generator<number | null, void> {
  const j = new Juego(p.estado);
  let plano: Plano | null = null, gana = 0;
  if (p.plano) { const { tapadas, ...datos } = p.plano, L = datos.lado; plano = { ...datos, solido: (x, y) => x < 0 || y < 0 || x >= L || y >= L || tapadas[y * L + x] === 1 }; }
  for (let k = 1; k <= p.veces; k++) {
    const b = new Batalla(plano?.id ?? p.id, p.e, 1000 + k * 7919, j, plano);
    b.auto = true;
    for (let i = 1; !b.fin; i++) { b.paso(); if (i % 12 === 0) yield null; }
    gana += plano ? Math.min(1, b.estrellas() / 2.6) : b.fin.gana ? 1 : 0;
    yield gana / k;
  }
}
