/**
 * Mide el balance de las batallas sin abrir el juego: npm run balance [veces] [llano|dunas|cumbre|honda|defensa]
 * Cada misión se pelea muchas veces con el ejército que se suele tener en esa etapa.
 */
import { MISIONES } from '../src/datos/misiones';
import { TROPAS } from '../src/datos/tropas';
import { Batalla, type Ejercito } from '../src/nucleo/batalla';
import { Juego } from '../src/nucleo/juego';
import { estadoInicial } from '../src/nucleo/mundo';
import type { Dragon, Especie, TropaId } from '../src/nucleo/tipos';

const dragon = (especie: Especie, nivel = 1, id = 1): Dragon => ({ id, especie, nivel, fase: 'adulto', comidas: 0 });
const ej = (tropas: Partial<Record<TropaId, number>>, nivel = 1, dragones: Dragon[] = []): Ejercito => ({
  tropas, dragones, niveles: Object.fromEntries(Object.keys(tropas).map((t) => [t, nivel])),
});
const cupo = (e: Ejercito) => (Object.entries(e.tropas) as [TropaId, number][]).reduce((s, [t, n]) => s + TROPAS[t].cupo * n, 0);

const maximo = ej({ golem: 3, espadachina: 5, arquera: 12, curandera: 3, maga: 3 }, 5, [dragon('hornalla', 5), dragon('cerroverde', 5, 2)]);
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
  ['honda-1', maximo], ['honda-2', maximo], ['honda-3', maximo], ['honda-5', maximo], ['honda-8', maximo], ['honda-12', maximo],
];

/** Una aldea armada para probar la defensa: anillo de muralla con entradas y torres. */
function aldea(tinaja: number, defensas: number): Juego {
  const j = new Juego(estadoInicial(0, 77), () => 0);
  j.e.piezas = j.e.piezas.filter((p) => !j.abierta(p.x, p.y) || p.t === 'centro');
  j.e.piezas.find((p) => p.t === 'centro')!.n = tinaja;
  j.e.defensas = defensas;
  const pon = (t: string, x: number, y: number) => j.e.piezas.push({ id: j.e.siguiente++, t, x, y, n: Math.min(tinaja, 2), desde: 0 });
  for (const [x, y] of [[12, 12], [19, 19], [12, 19], [19, 12]].slice(0, tinaja === 2 ? 2 : 4)) pon('torre_vigia', x, y);
  if (tinaja === 3) { pon('torre_ollas', 18, 15); pon('torre_ollas', 12, 15); }
  if (tinaja >= 2) for (let i = 10; i <= 21; i++) { if (i !== 15 && i !== 16) { pon('muralla', i, 10); pon('muralla', i, 21); } }
  return j;
}
const defensas: [number, number, Ejercito][] = [
  [2, 0, ej({ lancero: 6 })], [2, 0, ej({ lancero: 10, arquera: 4 }, 1, [dragon('hornalla')])],
  [2, 1, ej({ espadachina: 5, arquera: 8 }, 1, [dragon('hornalla')])], [2, 3, ej({ espadachina: 7, arquera: 10, curandera: 2 }, 2, [dragon('hornalla', 2)])],
  [3, 5, ej({ espadachina: 8, arquera: 12, curandera: 3, ollero: 3 }, 3, [dragon('hornalla', 3)])], [3, 8, ej({ golem: 3, espadachina: 5, arquera: 12, curandera: 3, maga: 3 }, 4, [dragon('hornalla', 4)])],
  [3, 11, maximo], [3, 16, maximo],
];

const pide = process.argv[3];
const VECES = Number(process.argv[2] ?? 40);
console.log('misión     gana  tiempo(marca)  bajas%  estrellas  cupo  ejército');
const pruebas: { id: string; e: Ejercito; j?: Juego; n?: string }[] = [
  ...casos.map(([id, e]) => ({ id, e })),
  ...defensas.map(([t, d, e]) => ({ id: 'defensa', e, j: aldea(t, d), n: `(${d})` })),
].filter((q) => !pide || q.id.startsWith(pide));
for (const { id, e, j, n: extra } of pruebas) {
  {
    let gana = 0, t = 0, bajas = 0, est = 0;
    for (let s = 1; s <= VECES; s++) {
      const b = new Batalla(id, e, s * 7919, j);
      b.auto = true;
      while (!b.fin) b.paso();
      const r = b.resultado();
      if (r.gana) gana++;
      t += b.t;
      bajas += (Object.entries(r.caidos) as [TropaId, number][]).reduce((q, [k, n]) => q + TROPAS[k].cupo * n, 0) / cupo(e);
      est += r.estrellas;
    }
    const marca = MISIONES.find((m) => m.id === id)?.marca ?? 90;
    const nombre = Object.entries(e.tropas).map(([k, n]) => `${n} ${k}`).join(', ') + ` nv${Object.values(e.niveles)[0]}` + e.dragones.map((d) => ` +${d.especie}${d.nivel}`).join('');
    console.log((id + (extra ?? '')).padEnd(11), `${Math.round((gana / VECES) * 100)}%`.padStart(5), `${(t / VECES).toFixed(0)} s (${marca})`.padStart(13), `${Math.round((bajas / VECES) * 100)}%`.padStart(8), (est / VECES).toFixed(1).padStart(9), String(cupo(e)).padStart(6), ' ', nombre);
  }
}
