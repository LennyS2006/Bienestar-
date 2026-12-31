import { ADORNOS, EDIFICIOS, TERRENOS } from '../datos/edificios';
import type { Plano, Puesta } from '../datos/fortalezas';
import { CUANTOS, nombreAldea } from '../datos/nombres';
import { Juego, xpPara } from './juego';
import { CENTRO, LADO, MITAD, TODAS, casilla, enMapa, estadoInicial } from './mundo';
import type { NombreAldea, Pieza, TropaId } from './tipos';
import { azar, entre } from './util';

/** Con quién se puede hacer un desafío: la aldea de otra persona, o una inventada si no hay red. */
export interface Rival { clave: string; nombre: NombreAldea; /** su nombre único, si eligió uno */ titulo?: string; nivel: number; j: Juego }

/** Gente que cuida cada aldea según el nivel de su Gran Tinaja. */
const GUARDIA: [TropaId, number][][] = [
  [['lancero', 3]],
  [['lancero', 4], ['arquera', 3]],
  [['espadachina', 5], ['arquera', 5], ['curandera', 1]],
  [['espadachina', 6], ['arquera', 6], ['jinete', 3], ['curandera', 2]],
  [['golem', 2], ['espadachina', 6], ['arquera', 7], ['maga', 3], ['curandera', 2]],
];

/**
 * Lo que hace falta para asaltar una aldea. Lo que está sobre el agua no cuenta: no se puede llegar.
 * Los adornos y los árboles no cierran el paso, para que nadie pueda armar una aldea imposible.
 */
export function planoDeAldea(r: Rival): Plano {
  const { j } = r, piezas: Puesta[] = [], solidas = new Uint8Array(LADO * LADO);
  for (const p of j.e.piezas) {
    const [w, h] = j.tam(p), ed = EDIFICIOS[p.t];
    if (ed && !ed.agua && p.obra !== 'nueva') piezas.push({ t: p.t, x: p.x, y: p.y, w, h, n: p.n });
  }
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (j.suelo(x, y).startsWith('agua')) solidas[casilla(x, y)] = 1;
  const n = entre(j.tinaja, 1, 5);
  return { id: `desafio:${r.clave}`, nombre: r.titulo ?? nombreAldea(r.nombre), region: 0, lado: LADO, nivel: 1 + (n - 1) * 1.3, piezas, solido: (x, y) => solidas[casilla(x, y)] === 1, guardias: GUARDIA[n - 1], tiempo: 180 };
}

const ADENTRO = ['mina', 'granero', 'horno', 'casa_heroes', 'santuario', 'observatorio', 'nidal', 'fragua'];
const AFUERA = ['casona', 'huerta', 'aserradero', 'cantera', 'cuartel', 'taller', 'tiro', 'corral', 'mercado', 'casa', 'molino', 'cocina', 'curanderia', 'choza', 'barro_fresco'];
/** lado de los anillos de muralla con cada nivel de Tinaja */
const ANILLOS = [[], [8], [14], [16, 8], [20, 10]];

/** Inventa una aldea entera. La misma semilla da siempre la misma. */
export function aldeaInventada(semilla: number, tinaja: number): Juego {
  const e = estadoInicial(0, semilla), r = azar(semilla * 31 + 7), suelo = [...e.suelo], T = entre(Math.round(tinaja), 1, 5);
  const piezas: Pieza[] = [], ocupada = new Uint8Array(LADO * LADO), via = new Uint8Array(LADO * LADO);
  let id = 1;
  const firme = (x: number, y: number) => enMapa(x, y) && !'hi'.includes(suelo[casilla(x, y)]);
  const pinta = (t: string, x: number, y: number) => { if (firme(x, y)) suelo[casilla(x, y)] = TERRENOS[t].letra; };
  const nivel = () => entre(T - Math.floor(r() * 2), 1, T);
  const cabe = (x: number, y: number, w: number, h: number, aire: number) => {
    for (let b = y - aire; b < y + h + aire; b++) for (let a = x - aire; a < x + w + aire; a++) {
      const dentro = a >= x && b >= y && a < x + w && b < y + h;
      if (dentro ? !firme(a, b) || via[casilla(a, b)] : !enMapa(a, b)) return false;
      if (ocupada[casilla(a, b)]) return false;
    }
    return true;
  };
  const pon = (t: string, x: number, y: number, n = 1) => {
    const [w, h] = (EDIFICIOS[t] ?? ADORNOS[t]).casillas;
    piezas.push({ id: id++, t, x, y, n: Math.min(n, EDIFICIOS[t]?.nivelMax ?? 5), desde: 0 });
    for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) ocupada[casilla(a, b)] = 1;
  };

  // la plaza, y un camino hacia cada lado, corrido al azar
  const zona = 8 + T, corre = [0, 1, 2, 3].map(() => MITAD - 2 + Math.floor(r() * 4)), P0 = MITAD - 3, P1 = MITAD + 2;
  for (let y = P0; y <= P1; y++) for (let x = P0; x <= P1; x++) pinta('losa', x, y);
  pon('centro', CENTRO.x, CENTRO.y, T);
  for (let k = 1; k <= zona; k++) for (const [x, y] of [[corre[0], P0 - k + 1], [corre[1], P1 + k - 1], [P0 - k + 1, corre[2]], [P1 + k - 1, corre[3]]]) if (enMapa(x, y) && firme(x, y)) { if (!ocupada[casilla(x, y)]) { pinta('camino', x, y); via[casilla(x, y)] = 1; } }

  // murallas con sus puertas, y torres en las esquinas
  let muros = EDIFICIOS.muralla.maximo[T - 1], vigias = EDIFICIOS.torre_vigia.maximo[T - 1];
  for (const lado of ANILLOS[T - 1]) {
    const a = MITAD - lado / 2, b = a + lado - 1;
    for (let i = a; i <= b; i++) for (const [x, y] of [[i, a], [i, b], [a, i], [b, i]] as const) {
      const c = casilla(x, y), esquina = (x === a || x === b) && (y === a || y === b);
      if (!firme(x, y) || ocupada[c] || via[c]) continue;
      if (esquina && vigias > 0) { pon('torre_vigia', x, y, nivel()); vigias--; }
      else if (muros > 0) { pon('muralla', x, y, nivel()); muros--; }
    }
  }
  const borde = ANILLOS[T - 1][0] ? ANILLOS[T - 1][0] / 2 : 4;
  const busca = (t: string, min: number, max: number, aire = 1) => {
    const [w, h] = (EDIFICIOS[t] ?? ADORNOS[t]).casillas;
    let mejor: [number, number] | null = null, valor = Infinity;
    for (let k = 0; k < 90; k++) {
      const x = Math.floor(MITAD + (r() - 0.5) * 2 * max - w / 2), y = Math.floor(MITAD + (r() - 0.5) * 2 * max - h / 2);
      const d = Math.max(Math.abs(x + w / 2 - MITAD), Math.abs(y + h / 2 - MITAD));
      if (d < min || d > max || !cabe(x, y, w, h, aire)) continue;
      const v = d + r() * 3;
      if (v < valor) { valor = v; mejor = [x, y]; }
    }
    if (mejor) pon(t, mejor[0], mejor[1], nivel());
    return mejor !== null;
  };
  const cuantos = (t: string) => Math.ceil(EDIFICIOS[t].maximo[T - 1] * (0.55 + 0.45 * r()));
  for (const t of ['torre_cristal', 'torre_ollas']) for (let i = 0; i < EDIFICIOS[t].maximo[T - 1]; i++) busca(t, 3, borde + 2);
  for (const t of ADENTRO) for (let i = 0, n = cuantos(t); i < n; i++) if (!busca(t, 3, Math.max(5, borde))) busca(t, 4, zona + 1);
  for (; vigias > 0; vigias--) busca('torre_vigia', borde - 1, borde + 3);
  for (const t of AFUERA) for (let i = 0, n = cuantos(t); i < n; i++) busca(t, 4, zona + 1);

  // adornos: faroles por los caminos y verde donde quede lugar
  for (let k = 0; k < 10 + T * 5; k++) busca(['farol', 'macetas', 'banco', 'estandarte', 'barril', 'arbusto', 'jacaranda', 'ceibo', 'naranjo', 'cipres'][Math.floor(r() * 10)], 3, zona + 1, 0);
  for (let k = 0; k < 24; k++) busca(['flores_a', 'flores_b'][k % 2], 3, zona + 1, 0);
  for (const p of e.piezas) {
    if (['centro', 'huerta', 'choza', 'farol', 'ruina'].includes(p.t) || Math.max(Math.abs(p.x + 0.5 - MITAD), Math.abs(p.y + 0.5 - MITAD)) < zona - 1 || !cabe(p.x, p.y, 1, 1, 0)) continue;
    // el monte de afuera, más ralo para que se pueda bajar gente
    if (r() < 0.5) { piezas.push({ id: id++, t: p.t, x: p.x, y: p.y, n: 1 }); ocupada[casilla(p.x, p.y)] = 1; }
  }
  Object.assign(e, { piezas, siguiente: id, suelo: suelo.join(''), parcelas: TODAS, nombre: [Math.floor(r() * CUANTOS[0]), Math.floor(r() * CUANTOS[1])] });
  return new Juego(e, () => 0);
}

/** Tres aldeas de lejos para desafiar hoy: una más tranquila, una pareja y una que cuesta. */
export function rivalesDelDia(yo: Juego, dia: string): Rival[] {
  let base = 7;
  for (const c of dia) base = (base * 31 + c.charCodeAt(0)) >>> 0;
  return [-1, 0, 1].map((d, i) => {
    const semilla = (base + yo.e.semilla + i * 7919) >>> 0, tinaja = entre(yo.tinaja + d, 1, 5), nivel = Math.max(1, yo.nivel + d * 4 + (semilla % 3) - 1), j = aldeaInventada(semilla, tinaja);
    j.e.xp = xpPara(nivel);
    return { clave: `lejos-${i}`, nombre: j.e.nombre, nivel, j };
  });
}
