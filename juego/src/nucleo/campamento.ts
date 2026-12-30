import { MISIONES } from '../datos/misiones';
import { RESECOS } from '../datos/tropas';
import type { Juego } from './juego';
import { LADO, casilla, enMapa } from './mundo';
import { Terreno } from './terreno';
import type { Campamento, Costo, ResecoId } from './tipos';
import { azar, entre } from './util';

/** Hasta dónde llega el claro de un campamento, en casillas desde el medio. */
export const CLARO = 4.1;
/** parte de cada cosecha que se llevan mientras siguen ahí */
export const ROBO = 0.2;
/** minutos que tarda en venir el próximo después de sacar al primero, al segundo… Más adelante, entre tres y cinco horas. */
export const ESPERAS = [12, 45, 120];
/** lo que no se arranca para hacer lugar: eso lo tiene que encontrar quien juega */
const VALE = new Set(['ruina', 'veta_oro', 'veta_cristal']);
const LLANAS = new Set(['flores_a', 'flores_b']);

export interface Banda { nivel: number; guardias: [ResecoId, number][]; casas: string[]; premio: Costo; xp: number }

/** Los pocos que se instalan cerca: parecidos a los de las últimas misiones ganadas. `grado` es cuántas van. */
export function bandaDe(grado: number, semilla: number): Banda {
  const r = azar(semilla), vistas = MISIONES.slice(0, entre(grado, 1, MISIONES.length)).filter((m) => !m.enemigos.some(([t]) => RESECOS[t].jefe));
  const m = vistas[Math.max(0, vistas.length - 1 - Math.floor(r() * Math.min(3, vistas.length)))];
  const junto = new Map<ResecoId, number>();
  for (const [t, n] of [...m.enemigos, ...(m.refuerzos ?? []).map(([, t, n]) => [t, n] as [ResecoId, number])]) junto.set(t, (junto.get(t) ?? 0) + n);
  const total = [...junto.values()].reduce((a, b) => a + b, 0), van = entre(Math.round(2 + total * 0.36), 3, 15);
  return {
    nivel: Math.round((m.nivel + Math.max(0, grado - MISIONES.length) * 0.25) * 10) / 10,
    guardias: [...junto].map(([t, n]) => [t, Math.max(1, Math.round((n * van) / total))]),
    casas: grado < 4 ? ['r_choza'] : grado < 12 ? ['r_choza', 'r_choza'] : grado < 18 ? ['r_choza', 'r_almacen', 'r_choza'] : ['r_choza', 'r_torre', 'r_almacen'],
    premio: { ...Object.fromEntries(Object.entries(m.premio).filter(([q]) => q !== 'brasa').map(([q, n]) => [q, Math.round((n * 0.55) / 5) * 5])), brasa: grado < 8 ? 2 : grado < 16 ? 3 : 4 },
    xp: Math.round(m.xp * 0.45),
  };
}

export const enClaro = (c: { x: number; y: number }, x: number, y: number): boolean => Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) < CLARO;

/** El medio de la plaza. */
export function plaza(j: Juego): { x: number; y: number } {
  const c = j.e.piezas.find((p) => p.t === 'centro')!, [w, h] = j.tam(c);
  return { x: c.x + w / 2, y: c.y + h / 2 };
}

/** Dónde va cada tienda: del lado que no mira a la aldea, sin encimarse. */
export function tiendas(c: { x: number; y: number }, casas: string[], de: { x: number; y: number }): { t: string; x: number; y: number }[] {
  const rumbo = Math.atan2(c.y - de.y, c.x - de.x), l: { t: string; x: number; y: number }[] = [];
  const giros = [[0], [-0.75, 0.75], [-1.05, 0, 1.05]][Math.min(3, casas.length) - 1];
  casas.slice(0, 3).forEach((t, i) => {
    const qx = c.x + Math.cos(rumbo + giros[i]) * 2.6, qy = c.y + Math.sin(rumbo + giros[i]) * 2.6;
    let mejor: { t: string; x: number; y: number } | null = null, valor = Infinity;
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) {
      const d = Math.hypot(a, b), x = c.x + a, y = c.y + b, v = Math.hypot(x - qx, y - qy);
      if (d < 1.9 || d > 3.01 || v >= valor || l.some((o) => Math.abs(o.x - x) < 2 && Math.abs(o.y - y) < 2)) continue;
      valor = v;
      mejor = { t, x, y };
    }
    if (mejor) l.push(mejor);
  });
  return l;
}

export interface Lugar { x: number; y: number; senda: number[]; quita: number[] }

/** Un lugar llano y cerca, en tierra que todavía no es de la aldea, al que se pueda llegar caminando. */
export function buscarClaro(j: Juego, r: () => number): Lugar | null {
  const g = j.ocupacion(), p = plaza(j), t = new Terreno(LADO, LADO), mias: [number, number][] = [];
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
    const q = g[casilla(x, y)] ? j.pieza(g[casilla(x, y)]) : undefined, mia = j.abierta(x, y);
    if (mia) mias.push([x + 0.5, y + 0.5]);
    // en lo de la aldea no se toca nada; afuera, los árboles que molesten se sacan
    t.celdas[casilla(x, y)] = j.suelo(x, y).startsWith('agua') ? 1 : !q || LLANAS.has(q.t) || (q.t === 'muralla' && !q.obra) ? 0 : mia || VALE.has(q.t) ? 1 : 2;
  }
  // primero en la tierra de nadie; si ya no queda, en un rincón vacío de la aldea
  for (const afuera of [true, false]) {
    const l: { x: number; y: number; v: number }[] = [];
    for (let y = 5; y <= LADO - 5; y++) for (let x = 5; x <= LADO - 5; x++) {
      if (Math.hypot(x - p.x, y - p.y) < 9.5) continue;
      let cabe = true;
      for (let b = -5; b < 5 && cabe; b++) for (let a = -5; a < 5 && cabe; a++) {
        if (!enClaro({ x, y }, x + a, y + b)) continue;
        cabe = enMapa(x + a, y + b) && t.celdas[casilla(x + a, y + b)] !== 1 && j.abierta(x + a, y + b) !== afuera && (afuera || !g[casilla(x + a, y + b)]);
      }
      if (!cabe) continue;
      const lejos = afuera ? mias.reduce((m, [a, b]) => Math.min(m, Math.hypot(a - x, b - y)), 99) : 0;
      if (lejos < 9) l.push({ x, y, v: r() });
    }
    l.sort((a, b) => a.v - b.v);
    for (const { x, y } of l.slice(0, 10)) {
      const u = t.ruta(x + 0.5, y + 0.5, p.x, p.y, 3), fin = u.at(-1);
      if (!fin || !j.abierta(Math.floor(fin[0]), Math.floor(fin[1]))) continue;
      const senda = new Set<number>(), quita = new Set<number>();
      for (const [a, b] of u) for (const [m, n] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const X = Math.floor(a) + m, Y = Math.floor(b) + n;
        if (enMapa(X, Y) && !j.abierta(X, Y) && t.celdas[casilla(X, Y)] !== 1 && !enClaro({ x, y }, X, Y)) senda.add(casilla(X, Y));
      }
      for (let b = -5; b < 5; b++) for (let a = -5; a < 5; a++) if (enClaro({ x, y }, x + a, y + b) && g[casilla(x + a, y + b)]) quita.add(g[casilla(x + a, y + b)]);
      for (const c of senda) if (g[c]) quita.add(g[c]);
      return { x, y, senda: [...senda], quita: [...quita] };
    }
  }
  return null;
}

/** Deja un campamento guardado en condiciones de usarse, o null. */
export function sanearCampamento(c: Campamento | null | undefined): Campamento | null {
  const n = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (!c || typeof c !== 'object' || ![c.x, c.y, c.grado, c.semilla].every(n) || c.x < 5 || c.y < 5 || c.x > LADO - 5 || c.y > LADO - 5) return null;
  return { x: Math.round(c.x), y: Math.round(c.y), grado: Math.max(1, Math.floor(c.grado)), semilla: c.semilla >>> 0, desde: n(c.desde) ? c.desde : 0, senda: Array.isArray(c.senda) ? c.senda.filter((q) => Number.isInteger(q) && q >= 0 && q < LADO * LADO) : [] };
}
