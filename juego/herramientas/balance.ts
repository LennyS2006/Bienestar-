/**
 * Mide el balance de las batallas sin abrir el juego: npm run balance [veces] [llano|dunas|cumbre|salina|carbon|crater|honda|defensa|campamento|fuerte]
 * Cada misión se pelea muchas veces con el ejército que se suele tener en esa etapa.
 */
import { FORTALEZAS, planoDe, type Plano } from '../src/datos/fortalezas';
import { MISIONES } from '../src/datos/misiones';
import { TROPAS } from '../src/datos/tropas';
import { Batalla, type Ejercito } from '../src/nucleo/batalla';
import { Juego } from '../src/nucleo/juego';
import { estadoInicial } from '../src/nucleo/mundo';
import type { Dragon, Especie, HeroeId, TropaId } from '../src/nucleo/tipos';

const dragon = (especie: Especie, nivel = 1, id = 1): Dragon => ({ id, especie, nivel, fase: 'adulto', comidas: 0 });
const ej = (tropas: Partial<Record<TropaId, number>>, nivel = 1, dragones: Dragon[] = [], heroes: [HeroeId, number][] = []): Ejercito => ({
  tropas, dragones, niveles: Object.fromEntries(Object.keys(tropas).map((t) => [t, nivel])), heroes: heroes.map(([id, n]) => ({ id, nivel: n })),
});
const cupo = (e: Ejercito) => (Object.entries(e.tropas) as [TropaId, number][]).reduce((s, [t, n]) => s + TROPAS[t].cupo * n, 0);

const maximo = ej({ golem: 3, espadachina: 5, arquera: 12, curandera: 3, maga: 3 }, 5, [dragon('hornalla', 5), dragon('cerroverde', 5, 2)]);
/** Lo que se suele tener con la Gran Tinaja en 3, 4 y 5. */
const tres = ej({ golem: 3, espadachina: 5, arquera: 12, curandera: 3, maga: 3 }, 5, [dragon('hornalla', 5), dragon('cerroverde', 5, 2)], [['cantaro', 6]]);
const cuatro = ej({ golem: 3, espadachina: 7, arquera: 13, curandera: 3, maga: 3 }, 6, [dragon('obsidiana', 5), dragon('morrena', 4, 2)], [['cantaro', 9]]);
const cinco = ej({ golem: 5, espadachina: 8, arquera: 14, curandera: 4, maga: 4, ollero: 2 }, 7, [dragon('obsidiana', 7), dragon('estelaria', 6, 2), dragon('vaporina', 6, 3)], [['cantaro', 13], ['brisa', 12]]);
const casos: [string, Ejercito][] = [
  ['llano-1', ej({ lancero: 4 })],
  ['llano-2', ej({ lancero: 4 })], ['llano-2', ej({ lancero: 7 })], ['llano-2', ej({ lancero: 10 })],
  ['llano-3', ej({ lancero: 8 })], ['llano-3', ej({ lancero: 11 })], ['llano-3', ej({ lancero: 10 }, 1, [dragon('hornalla')])],
  ['llano-4', ej({ lancero: 10 })], ['llano-4', ej({ lancero: 14 })], ['llano-4', ej({ lancero: 13 }, 1, [dragon('hornalla')])],
  ['dunas-1', ej({ lancero: 14 }, 1, [dragon('hornalla')])], ['dunas-1', ej({ lancero: 8, arquera: 8, espadachina: 3 }, 1, [dragon('hornalla')])],
  ['dunas-2', ej({ lancero: 20 }, 1, [dragon('hornalla')])], ['dunas-2', ej({ espadachina: 6, arquera: 8, curandera: 1 }, 1, [dragon('hornalla')])],
  ['dunas-3', ej({ espadachina: 6, arquera: 8, curandera: 1 }, 1, [dragon('nenufaria')])], ['dunas-3', ej({ espadachina: 7, arquera: 9, curandera: 2 }, 2, [dragon('hornalla', 2)])],
  ['dunas-4', ej({ espadachina: 6, arquera: 9, jinete: 2, curandera: 1 }, 1, [dragon('cerroverde', 1)])], ['dunas-4', ej({ espadachina: 7, arquera: 10, curandera: 2 }, 2, [dragon('hornalla', 2)])],
  ['cumbre-1', ej({ espadachina: 7, arquera: 10, curandera: 2 }, 2, [dragon('hornalla', 2)])], ['cumbre-1', ej({ espadachina: 8, arquera: 12, curandera: 3, ollero: 3 }, 3, [dragon('hornalla', 3)])],
  ['cumbre-2', ej({ espadachina: 8, arquera: 14, curandera: 3, ollero: 5 }, 2, [dragon('hornalla', 3)])], ['cumbre-2', ej({ golem: 2, espadachina: 6, arquera: 12, curandera: 3, maga: 2 }, 3, [dragon('hornalla', 3)])],
  ['cumbre-3', ej({ golem: 2, espadachina: 6, arquera: 12, curandera: 3, maga: 2 }, 2, [dragon('hornalla', 3)])], ['cumbre-3', ej({ golem: 3, espadachina: 5, arquera: 12, curandera: 3, maga: 2 }, 3, [dragon('hornalla', 3), dragon('nenufaria', 2, 2)])],
  ['cumbre-4', ej({ golem: 3, espadachina: 5, arquera: 12, curandera: 3, maga: 2 }, 3, [dragon('hornalla', 3)])], ['cumbre-4', ej({ golem: 3, espadachina: 5, arquera: 12, curandera: 3, maga: 3 }, 4, [dragon('hornalla', 4), dragon('cerroverde', 3, 2)])],
  ['salina-1', maximo], ['salina-1', tres], ['salina-2', tres], ['salina-3', tres], ['salina-4', tres], ['salina-4', cuatro],
  ['carbon-1', tres], ['carbon-1', cuatro], ['carbon-2', cuatro], ['carbon-3', cuatro], ['carbon-4', cuatro],
  ['crater-1', cuatro], ['crater-1', cinco], ['crater-2', cinco], ['crater-3', cinco], ['crater-4', cinco],
  ['honda-1', maximo], ['honda-2', maximo], ['honda-3', maximo], ['honda-5', maximo], ['honda-8', maximo], ['honda-12', maximo], ['honda-12', tres], ['honda-18', cinco],
];

/** Una aldea armada para probar la defensa: anillo de muralla con entradas y torres. */
function aldea(tinaja: number, defensas: number): Juego {
  const j = new Juego(estadoInicial(0, 77), () => 0);
  j.e.piezas = j.e.piezas.filter((p) => !j.abierta(p.x, p.y) || p.t === 'centro');
  j.e.piezas.find((p) => p.t === 'centro')!.n = tinaja;
  j.e.defensas = defensas;
  const pon = (t: string, x: number, y: number) => j.e.piezas.push({ id: j.e.siguiente++, t, x, y, n: Math.min(tinaja, 2), desde: 0 });
  for (const [x, y] of [[20, 20], [27, 27], [20, 27], [27, 20]].slice(0, tinaja === 2 ? 2 : 4)) pon('torre_vigia', x, y);
  if (tinaja === 3) { pon('torre_ollas', 26, 23); pon('torre_ollas', 20, 23); }
  if (tinaja >= 2) for (let i = 18; i <= 29; i++) { if (i !== 23 && i !== 24) { pon('muralla', i, 18); pon('muralla', i, 29); } }
  return j;
}
const defensas: [number, number, Ejercito][] = [
  [2, 0, ej({ lancero: 6 })], [2, 0, ej({ lancero: 10, arquera: 4 }, 1, [dragon('hornalla')])],
  [2, 1, ej({ espadachina: 5, arquera: 8 }, 1, [dragon('hornalla')])], [2, 3, ej({ espadachina: 7, arquera: 10, curandera: 2 }, 2, [dragon('hornalla', 2)])],
  [3, 5, ej({ espadachina: 8, arquera: 12, curandera: 3, ollero: 3 }, 3, [dragon('hornalla', 3)])], [3, 8, ej({ golem: 3, espadachina: 5, arquera: 12, curandera: 3, maga: 3 }, 4, [dragon('hornalla', 4)])],
  [3, 11, maximo], [3, 16, maximo],
];

/** Un campamento al lado de una aldea que ya ganó `grado` misiones. */
function acampada(grado: number, semilla: number): Juego {
  const j = new Juego(estadoInicial(0, semilla), () => 1e6);
  for (const m of MISIONES.slice(0, grado)) j.e.estrellas[m.id] = 2;
  j.e.piezas = j.e.piezas.filter((p) => !(p.x >= 26 && p.x < 29 && p.y >= 24 && p.y < 27));
  j.e.piezas.push({ id: j.e.siguiente++, t: 'cuartel', x: 26, y: 24, n: 1, desde: 0 });
  const k = new Juego(j.e, () => 1e6);
  k.acampar();
  return k;
}
const campamentos: [number, Ejercito][] = [
  [1, ej({ lancero: 4 })], [2, ej({ lancero: 7 })], [3, ej({ lancero: 10 })], [4, ej({ lancero: 12 }, 1, [dragon('hornalla')])],
  [6, ej({ espadachina: 5, arquera: 6, curandera: 1 })], [8, ej({ espadachina: 6, arquera: 8, curandera: 2 }, 2, [dragon('hornalla', 2)])],
  [10, ej({ espadachina: 7, arquera: 10, curandera: 2 }, 2, [dragon('hornalla', 2)])], [12, ej({ golem: 2, espadachina: 5, arquera: 10, curandera: 2 }, 3, [dragon('hornalla', 3)])],
  [14, tres], [16, tres], [18, cuatro], [20, cuatro], [22, cuatro], [24, cinco],
];

const asaltos: [string, Ejercito][] = [
  ['fuerte-1', ej({ lancero: 10 })], ['fuerte-1', ej({ lancero: 14, arquera: 4 }, 1, [dragon('hornalla')])],
  ['fuerte-2', ej({ lancero: 14 }, 1, [dragon('hornalla')])], ['fuerte-2', ej({ espadachina: 5, arquera: 9, curandera: 1 }, 1, [dragon('hornalla', 2)], [['yesca', 2]])],
  ['fuerte-3', ej({ espadachina: 6, arquera: 9, curandera: 2 }, 2, [dragon('hornalla', 2)], [['yesca', 3]])],
  ['fuerte-4', ej({ espadachina: 7, arquera: 10, curandera: 2 }, 2, [dragon('hornalla', 3)], [['yesca', 4]])], ['fuerte-4', ej({ espadachina: 5, arquera: 8, jinete: 3, curandera: 1 }, 3, [dragon('cerroverde', 3)], [['yesca', 5]])],
  ['fuerte-5', ej({ espadachina: 8, arquera: 12, curandera: 3, ollero: 3 }, 3, [dragon('hornalla', 4)], [['yesca', 6]])],
  ['fuerte-6', ej({ golem: 3, espadachina: 5, arquera: 12, curandera: 3, cucharon: 1 }, 4, [dragon('hornalla', 4), dragon('cerroverde', 3, 2)], [['cantaro', 5]])],
  ['fuerte-7', tres], ['fuerte-8', tres], ['fuerte-8', cuatro], ['fuerte-9', cuatro], ['fuerte-10', cuatro], ['fuerte-11', cuatro], ['fuerte-11', cinco], ['fuerte-12', cinco],
];
const pide = process.argv[3];
const VECES = Number(process.argv[2] ?? 40);
console.log('misión     gana  tiempo(marca)  bajas%  estrellas  cupo  ejército');
const pruebas: { id: string; e: Ejercito; j?: Juego | ((s: number) => Juego); n?: string; p?: Plano }[] = [
  ...casos.map(([id, e]) => ({ id, e })),
  ...asaltos.map(([id, e]) => ({ id, e, p: planoDe(FORTALEZAS.find((f) => f.id === id)!) })),
  ...defensas.map(([t, d, e]) => ({ id: 'defensa', e, j: aldea(t, d), n: `(${d})` })),
  ...campamentos.map(([g, e]) => ({ id: 'campamento', e, j: (s: number) => acampada(g, s), n: `(${g})` })),
].filter((q) => !pide || q.id.startsWith(pide));
for (const { id, e, j, n: extra, p } of pruebas) {
  {
    let gana = 0, t = 0, bajas = 0, est = 0, toma = 0;
    for (let s = 1; s <= VECES; s++) {
      const b = new Batalla(id, e, s * 7919, typeof j === 'function' ? j(s * 613) : j, p);
      b.auto = true;
      while (!b.fin) b.paso();
      const r = b.resultado();
      if (r.gana) gana++;
      t += b.t;
      bajas += (Object.entries(r.caidos) as [TropaId, number][]).reduce((q, [k, n]) => q + TROPAS[k].cupo * n, 0) / cupo(e);
      est += r.estrellas;
      toma += r.toma ?? 0;
    }
    const marca = MISIONES.find((m) => m.id === id)?.marca ?? 100;
    const nombre = Object.entries(e.tropas).map(([k, n]) => `${n} ${k}`).join(', ') + ` nv${Object.values(e.niveles)[0]}` + [...e.dragones.map((d) => ` +${d.especie}${d.nivel}`), ...(e.heroes ?? []).map((h) => ` *${h.id}${h.nivel}`)].join('') + (p ? `  (toma ${Math.round((toma / VECES) * 100)}%)` : '');
    console.log((id + (extra ?? '')).padEnd(11), `${Math.round((gana / VECES) * 100)}%`.padStart(5), `${(t / VECES).toFixed(0)} s (${marca})`.padStart(13), `${Math.round((bajas / VECES) * 100)}%`.padStart(8), (est / VECES).toFixed(1).padStart(9), String(cupo(e)).padStart(6), ' ', nombre);
  }
}
