import { describe, expect, it } from 'vitest';
import { ADORNOS, EDIFICIOS, OBSTACULOS } from '../src/datos/edificios';
import { Batalla, type Ejercito } from '../src/nucleo/batalla';
import { Juego } from '../src/nucleo/juego';
import { LADO, TODAS, casilla, estadoInicial } from '../src/nucleo/mundo';
import { pedido, pelear } from '../src/nucleo/pronostico';
import { aldeaInventada, planoDeAldea, rivalesDelDia, type Rival } from '../src/nucleo/rivales';
import type { Pieza } from '../src/nucleo/tipos';
import { desempacar, empacar } from '../src/nube/aldea_publica';

const rival = (j: Juego, clave = 'x'): Rival => ({ clave, nombre: [0, 0], nivel: 9, j });
const huecos = (b: Batalla) => { let n = 0; for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (b.puedeBajar(x + 0.5, y + 0.5)) n++; return n; };
/** a qué distancia del centro llega alguien que baja en la primera casilla libre */
const llega = (b: Batalla) => {
  const c = b.nucleo;
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (b.puedeBajar(x + 0.5, y + 0.5)) { const u = b.terreno.ruta(x + 0.5, y + 0.5, c.x, c.y, 6).at(-1); if (u) return Math.hypot(u[0] - c.x, u[1] - c.y); }
  return Infinity;
};
const mapas = [1, 2, 3, 4, 5].flatMap((t) => [3, 41, 977, 20261230].map((s) => [t, s] as const));

describe('aldeas inventadas', () => {
  it.each(mapas)('Tinaja %i, semilla %i: bien armada, con lugar para bajar y camino hasta el centro', (t, s) => {
    const j = aldeaInventada(s, t), visto = new Set<number>(), cuantas = new Map<string, number>();
    expect(j.tinaja).toBe(t);
    for (const p of j.e.piezas) {
      expect(p.t in EDIFICIOS || p.t in ADORNOS || p.t in OBSTACULOS, p.t).toBe(true);
      const [w, h] = j.tam(p);
      cuantas.set(p.t, (cuantas.get(p.t) ?? 0) + 1);
      expect(p.x >= 0 && p.y >= 0 && p.x + w <= LADO && p.y + h <= LADO, `${p.t} ${p.x},${p.y}`).toBe(true);
      for (let y = p.y; y < p.y + h; y++) for (let x = p.x; x < p.x + w; x++) { expect(visto.has(casilla(x, y)), `${p.t} encima de algo en ${x},${y}`).toBe(false); visto.add(casilla(x, y)); if (EDIFICIOS[p.t] && !EDIFICIOS[p.t].agua) expect(j.suelo(x, y).startsWith('agua'), `${p.t} en el agua`).toBe(false); }
    }
    // no tiene nada que una persona no pudiera construir
    for (const [q, n] of cuantas) if (EDIFICIOS[q]) expect(n, q).toBeLessThanOrEqual(EDIFICIOS[q].maximo[t - 1]);
    if (t > 1) expect(cuantas.get('muralla') ?? 0).toBeGreaterThan(8);
    const p = planoDeAldea(rival(j)), b = new Batalla(p.id, { tropas: { lancero: 1 }, dragones: [], niveles: {} }, 1, undefined, p);
    expect(huecos(b)).toBeGreaterThan(80);
    expect(llega(b)).toBeLessThan(3.6);
  });

  it('la misma semilla da siempre la misma, y viaja a la nube como cualquiera', () => {
    const a = aldeaInventada(55, 3), b = aldeaInventada(55, 3), c = aldeaInventada(56, 3), forma = (j: Juego) => j.e.piezas.map((p) => [p.t, p.x, p.y, p.n].join()).sort();
    expect(forma(a)).toEqual(forma(b));
    expect(forma(a)).not.toEqual(forma(c));
    expect(forma(desempacar(empacar(a), a.e.nombre)!)).toEqual(forma(a));
  });

  it('un ejército parejo gana seguido, y la pelea siempre termina', () => {
    const e: Ejercito[] = [
      { tropas: { lancero: 8, arquera: 4 }, dragones: [], niveles: {} },
      { tropas: { lancero: 8, espadachina: 5, arquera: 8, curandera: 2 }, dragones: [], niveles: { lancero: 2, espadachina: 2, arquera: 2 } },
    ];
    let gana = 0, veces = 0;
    for (const t of [1, 2]) for (const s of [3, 41]) {
      const p = planoDeAldea(rival(aldeaInventada(s, t))), b = new Batalla(p.id, e[t - 1], s, undefined, p);
      b.auto = true;
      for (let i = 0; i < 8000 && !b.fin; i++) b.paso();
      expect(b.fin, `Tinaja ${t}, semilla ${s}`).not.toBeNull();
      veces++;
      if (b.fin!.gana) gana++;
    }
    expect(gana).toBeGreaterThanOrEqual(veces - 1);
  });
});

describe('rivales del día', () => {
  const yo = new Juego(estadoInicial(0, 9), () => 0);

  it('son tres, iguales todo el día y otros mañana', () => {
    const l = rivalesDelDia(yo, '2026-12-30'), forma = (r: Rival) => r.j.e.piezas.map((p) => [p.t, p.x, p.y].join()).sort().join();
    expect(l).toHaveLength(3);
    expect(new Set(l.map((r) => r.clave)).size).toBe(3);
    expect(l.map(forma)).toEqual(rivalesDelDia(yo, '2026-12-30').map(forma));
    expect(l.map(forma)).not.toEqual(rivalesDelDia(yo, '2026-12-31').map(forma));
    for (const r of l) expect(Math.abs(r.j.tinaja - yo.tinaja)).toBeLessThanOrEqual(1);
  });
});

describe('pronóstico', () => {
  it('peleando en otro hilo sale lo mismo que peleando aquí', () => {
    const yo = new Juego(estadoInicial(0, 9), () => 0), e: Ejercito = { tropas: { lancero: 5, arquera: 3 }, dragones: [], niveles: {} };
    for (const id of ['llano-2', 'desafio'] as const) {
      const plano = id === 'desafio' ? planoDeAldea(rival(aldeaInventada(41, 1))) : null;
      // el viaje entre hilos copia los datos: aquí se hace lo mismo
      const partes = [...pelear(structuredClone(pedido(plano?.id ?? id, e, yo.e, plano, 2)))].filter((n) => n !== null);
      const b = new Batalla(plano?.id ?? id, e, 1000 + 7919, yo, plano);
      b.auto = true;
      while (!b.fin) b.paso();
      expect(partes).toHaveLength(2);
      expect(partes[0]).toBe(plano ? Math.min(1, b.estrellas() / 2.6) : b.fin.gana ? 1 : 0);
      for (const n of partes) expect(n >= 0 && n <= 1).toBe(true);
    }
  });
});

describe('aldeas armadas a propósito para que nadie entre', () => {
  const llena = (arma: (pon: (t: string, x: number, y: number) => void) => void) => {
    const e = estadoInicial(0, 5), piezas: Pieza[] = [{ id: 1, t: 'centro', x: 14, y: 14, n: 1, desde: 0 }];
    let id = 2;
    arma((t, x, y) => piezas.push({ id: id++, t, x, y, n: 1, desde: 0 }));
    return planoDeAldea(rival(new Juego({ ...e, piezas, suelo: 'a'.repeat(LADO * LADO), parcelas: TODAS }, () => 0)));
  };
  const libre = (x: number, y: number) => x < 14 || x > 17 || y < 14 || y > 17;

  it('los adornos y los árboles no cierran el paso', () => {
    const p = llena((pon) => { for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (libre(x, y)) pon((x + y) % 2 ? 'roble' : 'estatua', x, y); });
    const b = new Batalla(p.id, { tropas: { lancero: 2 }, dragones: [], niveles: {} }, 1, undefined, p);
    expect(huecos(b)).toBeGreaterThan(400);
    expect(llega(b)).toBeLessThan(3.6);
  });

  it('con construcciones por todas partes todavía se puede bajar en los huecos', () => {
    const p = llena((pon) => { for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (libre(x, y) && (x % 3 || y % 3)) pon('choza', x, y); });
    const b = new Batalla(p.id, { tropas: { lancero: 2 }, dragones: [], niveles: {} }, 1, undefined, p);
    expect(huecos(b)).toBeGreaterThan(40);
  });
});
