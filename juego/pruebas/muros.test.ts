import { describe, expect, it } from 'vitest';
import { CUPO_MAX, EDIFICIOS_D, MUROS, RECURSOS_D, TRAMOS_MAX, UNIDADES, UNIDAD_IDS, type EdificioId, type UnidadId } from '../src/datos/duelo';
import { Duelo, PASO_D, type Bando, type Edificio, type SucesoD, type Unidad } from '../src/nucleo/duelo';
import { LADO_D } from '../src/nucleo/duelo_mapa';
import { limpia } from '../src/nucleo/duelo_linea';

type Adentro = { nacer(j: Bando, t: UnidadId, x: number, y: number): Unidad; poner(j: Bando, t: EdificioId, x: number, y: number): Edificio; afirmar(e: Edificio): void; otear(): void; despeja(c: number): void };
const adentro = (d: Duelo) => d as unknown as Adentro;
const pasos = (d: Duelo, seg: number, basta?: () => boolean): SucesoD[] => { const l: SucesoD[] = []; for (let i = 0; i < seg / PASO_D && !d.fin && !basta?.(); i++) l.push(...d.paso()); return l; };
const nace = (d: Duelo, j: Bando, t: UnidadId, x: number, y: number) => adentro(d).nacer(j, t, x, y);
const listo = (d: Duelo, j: Bando, t: EdificioId, x: number, y: number) => { const e = adentro(d).poner(j, t, x, y); e.avance = 1; e.vida = e.max; if (!e.firme) adentro(d).afirmar(e); adentro(d).otear(); return e; };
const rico = (d: Duelo, j: Bando, n = 9000) => { for (const r of RECURSOS_D) d.aldeas[j].rec[r] = n; };
const lejos = (a: { x: number; y: number }, x: number, y: number) => Math.hypot(a.x - x, a.y - y);

/** Una pradera pelada: sin árboles ni piedras en el medio, para que nada estorbe. */
function campo(): Duelo {
  const d = new Duelo(5, 'pradera');
  for (const n of [...d.nodos]) if (n.x > 14 && n.x < LADO_D - 15 && n.y > 14 && n.y < LADO_D - 15) { d.nodos.splice(d.nodos.indexOf(n), 1); adentro(d).despeja(n.c); }
  d.vista.de[0].fill(1);
  d.vista.de[1].fill(1);
  return d;
}
const M = Math.floor(LADO_D / 2);
/** Un cerco cuadrado de `r` casillas para cada lado del medio. Devuelve sus tramos. */
const cerco = (d: Duelo, j: Bando, t: EdificioId, r = 4, puerta?: EdificioId): Edificio[] => {
  const l: Edificio[] = [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r) l.push(listo(d, j, puerta && x === r && y === 0 ? puerta : t, M + x, M + y));
  return l;
};

describe('el límite de gente', () => {
  it('es de cien, y con lugar de sobra se llega', () => {
    expect(CUPO_MAX).toBe(100);
    const d = campo(), c = d.centro(0)!;
    for (let i = 0; i < 30; i++) listo(d, 0, 'casa', 15 + (i % 10) * 3, 16 + Math.floor(i / 10) * 3);
    expect(d.cupo(0)).toBe(100);
    rico(d, 0, 90000);
    for (let i = 0; i < 100 && d.gente(0).length < 100; i++) { d.ordenar(0, { o: 'crear', e: c.id, t: 'aldeano' }); pasos(d, UNIDADES.aldeano.seg); }
    expect(d.gente(0).reduce((n, u) => n + u.d.cupo, 0)).toBe(100);
    pasos(d, 40);
    expect(d.gente(0).reduce((n, u) => n + u.d.cupo, 0)).toBe(100);
  });
});

describe('trazar un muro', () => {
  it('va derecho o en ele, sin repetir casillas y con un tope', () => {
    const d = campo();
    expect(d.recorre(20, 20, 24, 20)).toEqual([[20, 20], [21, 20], [22, 20], [23, 20], [24, 20]]);
    expect(d.recorre(20, 20, 18, 23)).toEqual([[20, 20], [20, 21], [20, 22], [20, 23], [19, 23], [18, 23]]);
    expect(d.recorre(20, 20, 20, 20)).toEqual([[20, 20]]);
    expect(d.recorre(0, 0, LADO_D - 1, LADO_D - 1)).toHaveLength(TRAMOS_MAX);
    const l = d.recorre(10, 30, 28, 17).map(String);
    expect(new Set(l).size).toBe(l.length);
  });

  it('los aldeanos levantan todos los tramos, pagando uno por uno, y recién ahí cierra el paso', () => {
    const d = campo(), l = [0, 1, 2].map((i) => nace(d, 0, 'aldeano', M + i, M - 4));
    rico(d, 0, 500);
    expect(d.ordenar(0, { o: 'muralla', u: l.map((u) => u.id), t: 'empalizada', x: M - 5, y: M, a: M + 5, b: M + 3 })).toBeNull();
    const mios = () => d.edificios.filter((e) => e.t === 'empalizada');
    expect(mios()).toHaveLength(14);
    expect(d.aldeas[0].rec.madera).toBe(500 - 14 * EDIFICIOS_D.empalizada.costo.madera!);
    expect(mios().every((e) => !d.solido[e.y0 * LADO_D + e.x0]), 'los cimientos no frenan a nadie').toBe(true);
    pasos(d, 60, () => mios().every((e) => e.avance >= 1));
    expect(mios().filter((e) => e.avance < 1)).toEqual([]);
    expect(mios().every((e) => d.solido[e.y0 * LADO_D + e.x0])).toBe(true);
  });

  it('saltea lo que estorba y pone hasta donde alcanza', () => {
    const d = campo(), u = nace(d, 0, 'aldeano', M, M - 3);
    listo(d, 0, 'casa', M - 1, M);
    rico(d, 0, 0);
    d.aldeas[0].rec.piedra = 5 * EDIFICIOS_D.muro.costo.piedra! + 3;
    expect(d.tramos(0, 'muro', M - 5, M, M + 5, M)).toHaveLength(9);
    expect(d.alcanzaPara(0, 'muro')).toBe(5);
    expect(d.ordenar(0, { o: 'muralla', u: [u.id], t: 'muro', x: M - 5, y: M, a: M + 5, b: M })).toBeNull();
    expect(d.edificios.filter((e) => e.t === 'muro')).toHaveLength(5);
    expect(d.aldeas[0].rec.piedra).toBe(3);
    expect(d.ordenar(0, { o: 'muralla', u: [u.id], t: 'puerta_m', x: M - 5, y: M + 5, a: M + 5, b: M + 5 })).toBe('Eso no es un muro');
  });

  it('la piedra reemplaza a la madera y la puerta al muro, nunca al revés', () => {
    const d = campo(), m = listo(d, 0, 'empalizada', M, M), p = listo(d, 0, 'muro', M + 1, M), q = listo(d, 0, 'puerta_m', M + 2, M), r = listo(d, 1, 'empalizada', M + 3, M);
    const va = (t: EdificioId, e: Edificio) => d.cabe(0, t, e.x0, e.y0);
    expect(MUROS.map((t) => va(t, m))).toEqual([false, true, true, true]);
    expect(MUROS.map((t) => va(t, p))).toEqual([false, false, false, true]);
    expect(MUROS.map((t) => va(t, q))).toEqual([false, false, false, true]);
    expect(MUROS.map((t) => va(t, r)), 'el muro del rival no se toca').toEqual([false, false, false, false]);
    expect(d.cabe(0, 'casa', M, M)).toBe(false);
  });

  it('al cambiar un tramo por otro el paso no se abre en ningún momento', () => {
    const d = campo(), u = nace(d, 0, 'aldeano', M, M - 2);
    listo(d, 0, 'empalizada', M, M);
    rico(d, 0, 500);
    const c = M * LADO_D + M;
    expect(d.ordenar(0, { o: 'levantar', u: [u.id], t: 'puerta_m', x: M, y: M })).toBeNull();
    for (let i = 0; i < 20 / PASO_D; i++) { d.paso(); expect(d.suelo[1][c]).toBe(1); }
    expect(d.edificios.filter((e) => e.x0 === M && e.y0 === M).map((e) => [e.t, e.avance])).toEqual([['puerta_m', 1]]);
    expect(d.suelo[0][c], 'los propios pasan').toBe(0);
  });
});

describe('un cerco', () => {
  it('deja pasar por la puerta a los propios y a los otros no', () => {
    const d = campo();
    cerco(d, 0, 'muro', 4, 'puerta_p');
    const mio = nace(d, 0, 'lancero', M + 0.5, M + 0.5), otro = nace(d, 1, 'lancero', M + 9.5, M + 0.5);
    d.ordenar(0, { o: 'ir', u: [mio.id], x: M + 14.5, y: M + 0.5 });
    d.ordenar(1, { o: 'ir', u: [otro.id], x: M + 0.5, y: M + 0.5 });
    otro.d = { ...otro.d, dano: 0 }; mio.d = { ...mio.d, dano: 0 };
    pasos(d, 25);
    expect(lejos(mio, M + 14.5, M + 0.5), 'el propio sale').toBeLessThan(1.5);
    expect(Math.max(Math.abs(otro.x - M - 0.5), Math.abs(otro.y - M - 0.5)), 'el otro se queda afuera').toBeGreaterThan(4.4);
    d.ordenar(0, { o: 'ir', u: [mio.id], x: M + 0.5, y: M + 0.5 });
    pasos(d, 25);
    expect(lejos(mio, M + 0.5, M + 0.5), 'y vuelve a entrar').toBeLessThan(1.5);
  });

  it.each(['lancero', 'golem', 'jinete'] as UnidadId[])('%s: si lo mandan a pelear adentro, rompe un tramo y entra', (t) => {
    const d = campo(), l = cerco(d, 0, 'empalizada'), casa = listo(d, 0, 'casa', M, M), van = [0, 1, 2, 3].map((i) => nace(d, 1, t, M + 9.5, M + i));
    expect(d.ordenar(1, { o: 'atacar', u: van.map((u) => u.id), a: casa.id })).toBeNull();
    pasos(d, 160, () => casa.vida <= 0);
    expect(casa.vida).toBeLessThanOrEqual(0);
    const caidos = l.filter((e) => e.vida <= 0).length;
    expect(caidos).toBeGreaterThan(0);
    expect(caidos, 'solo lo que hace falta').toBeLessThanOrEqual(4);
  });

  it('marchar a un lugar cerrado también abre paso', () => {
    const d = campo(), van = [0, 1, 2, 3, 4].map((i) => nace(d, 1, 'espadachina', M + 9.5, M + i));
    cerco(d, 0, 'empalizada');
    expect(d.ordenar(1, { o: 'marchar', u: van.map((u) => u.id), x: M + 0.5, y: M + 0.5 })).toBeNull();
    pasos(d, 120, () => van.every((u) => lejos(u, M + 0.5, M + 0.5) < 3));
    expect(van.filter((u) => lejos(u, M + 0.5, M + 0.5) >= 3).map((u) => [u.x, u.y, u.tarea.h])).toEqual([]);
  });

  it('las arqueras tiran por encima sin romper nada', () => {
    const d = campo(), l = cerco(d, 0, 'muro'), blanco = nace(d, 0, 'aldeano', M + 2.5, M + 0.5), a = nace(d, 1, 'arquera', M + 8.5, M + 0.5);
    d.ordenar(1, { o: 'atacar', u: [a.id], a: blanco.id });
    pasos(d, 20);
    expect(blanco.vida).toBeLessThan(blanco.max);
    expect(l.every((e) => e.vida === e.max)).toBe(true);
  });

  it('la madera aguanta poco y la piedra mucho; el cucharón y el dragón de piedra las rompen', () => {
    const tarda = (t: UnidadId, m: EdificioId) => { const d = campo(), e = listo(d, 0, m, M, M), u = nace(d, 1, t, M + 2.5, M + 0.5); d.ordenar(1, { o: 'atacar', u: [u.id], a: e.id }); let i = 0; while (e.vida > 0 && i < 9000) { d.paso(); i++; } return i * PASO_D; };
    const madera = tarda('lancero', 'empalizada'), piedra = tarda('lancero', 'muro');
    expect(madera).toBeGreaterThan(8);
    expect(piedra).toBeGreaterThan(madera * 4);
    for (const t of ['cucharon', 'dragonpiedra', 'golem'] as UnidadId[]) expect(tarda(t, 'muro'), t).toBeLessThan(piedra / 2.5);
  });

  it('quien queda encerrado sin puerta avisa, y con una puerta vuelve a trabajar', () => {
    const d = campo(), c = d.centro(0)!, x0 = c.x0 - 3, y0 = c.y0 - 3, x1 = c.x0 + c.d.lado + 2, y1 = c.y0 + c.d.lado + 2;
    for (const n of [...d.nodos]) if (n.x >= x0 - 1 && n.x <= x1 + 1 && n.y >= y0 - 1 && n.y <= y1 + 1) { d.nodos.splice(d.nodos.indexOf(n), 1); adentro(d).despeja(n.c); }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || y === y0 || x === x1 || y === y1) listo(d, 0, 'empalizada', x, y);
    for (const u of [...d.gente(0)]) { u.x = u.ax = c.x0 - 1.5; u.y = u.ay = c.y0 + 0.5; }
    const l = d.gente(0).filter((u) => u.t === 'aldeano');
    expect(d.ordenar(0, { o: 'oficio', u: l.map((u) => u.id), r: 'madera' })).toBe('Está cerrado: falta una puerta');
    rico(d, 0, 500);
    expect(d.ordenar(0, { o: 'levantar', u: [l[0].id], t: 'puerta_m', x: x1, y: c.y0 })).toBeNull();
    pasos(d, 40);
    expect(d.ordenar(0, { o: 'oficio', u: l.map((u) => u.id), r: 'madera' })).toBeNull();
    const antes = d.aldeas[0].rec.madera;
    pasos(d, 90);
    expect(d.aldeas[0].rec.madera).toBeGreaterThan(antes);
  });
});

describe('los dragones', () => {
  const DRAGONES = UNIDAD_IDS.filter((t) => UNIDADES[t].vuela);
  it('salen del horno, que pide la Gran Tinaja mejorada, y son lo más caro de la aldea', () => {
    expect(DRAGONES).toEqual(['dragonfuego', 'dragonpiedra']);
    const cuesta = (t: UnidadId) => RECURSOS_D.reduce((n, r) => n + (UNIDADES[t].costo[r] ?? 0), 0);
    for (const t of DRAGONES) { expect(UNIDADES[t].de).toBe('horno'); for (const q of UNIDAD_IDS) if (!UNIDADES[q].vuela) expect(cuesta(t), `${t} y ${q}`).toBeGreaterThan(cuesta(q) * 2); }
    const d = campo(), u = d.gente(0).find((q) => q.t === 'aldeano')!;
    rico(d, 0);
    const x = M - 8, y = M - 8;
    expect(d.ordenar(0, { o: 'levantar', u: [u.id], t: 'horno', x, y })).toBe('Primero mejora la Gran Tinaja');
    d.aldeas[0].mejora = true;
    expect(d.ordenar(0, { o: 'levantar', u: [u.id], t: 'horno', x, y })).toBeNull();
    pasos(d, 90);
    const h = d.edificios.find((e) => e.t === 'horno')!;
    expect(h.avance).toBe(1);
    for (let i = 0; i < 4; i++) listo(d, 0, 'casa', 20 + i * 3, M + 3);
    expect(d.ordenar(0, { o: 'crear', e: h.id, t: 'dragonfuego' })).toBeNull();
    pasos(d, UNIDADES.dragonfuego.seg + 1);
    expect(d.gente(0).filter((q) => q.t === 'dragonfuego')).toHaveLength(1);
  });

  it.each(['islas', 'rio', 'pradera'] as const)('%s: vuelan derecho por encima de muros, monte y agua', (id) => {
    const d = new Duelo(77, id), c = d.centro(0)!, e = d.centro(1)!, u = nace(d, 0, 'dragonfuego', c.x + 3, c.y + 3);
    u.d = { ...u.d, dano: 0 };
    d.ordenar(0, { o: 'ir', u: [u.id], x: e.x - 9, y: e.y - 9 });
    const recto = lejos(u, e.x - 9, e.y - 9) / UNIDADES.dragonfuego.vel;
    pasos(d, recto * 1.25 + 2);
    expect(lejos(u, e.x - 9, e.y - 9)).toBeLessThan(0.6);
  });

  it('a un dragón le llegan las flechas y otro dragón; las lanzas, las ollas y los puños no', () => {
    for (const t of UNIDAD_IDS) {
      if (!UNIDADES[t].dano || UNIDADES[t].mar) continue;
      const d = campo(), g = nace(d, 0, 'dragonpiedra', M + 0.5, M + 0.5), u = nace(d, 1, t, M + 2.5, M + 0.5), da = UNIDADES[t].tiro === 'flecha' || UNIDADES[t].vuela;
      g.d = { ...g.d, dano: 0 };
      const no = d.ordenar(1, { o: 'atacar', u: [u.id], a: g.id });
      expect(no, t).toBe(da ? null : 'A un dragón solo le llegan las flechas y otro dragón');
      pasos(d, 8);
      expect(g.vida < g.max, t).toBe(Boolean(da));
    }
  });

  it('las torres y la Gran Tinaja se defienden de los dragones', () => {
    const d = campo(), t = listo(d, 0, 'torre', M, M), g = nace(d, 1, 'dragonfuego', M + 3.5, M + 0.5);
    d.ordenar(1, { o: 'atacar', u: [g.id], a: t.id });
    pasos(d, 6);
    expect(g.vida).toBeLessThan(g.max);
    expect(t.vida).toBeLessThan(t.max);
  });

  it('dos bandos con lo mismo gastado: las arqueras le ganan al dragón y el dragón a los lanceros', () => {
    const gana = (t: UnidadId, n: number) => {
      const d = campo(), g = nace(d, 0, 'dragonfuego', M - 5, M), l = Array.from({ length: n }, (_, i) => nace(d, 1, t, M + 4 + (i % 3), M - 2 + Math.floor(i / 3)));
      d.ordenar(0, { o: 'marchar', u: [g.id], x: M + 5, y: M }); d.ordenar(1, { o: 'marchar', u: l.map((u) => u.id), x: M - 5, y: M });
      pasos(d, 90, () => g.vida <= 0 || l.every((u) => u.vida <= 0));
      return g.vida > 0;
    };
    expect(gana('arquera', 9)).toBe(false);
    expect(gana('lancero', 9)).toBe(true);
  });

  it('no suben a la barcaza ni se quedan apilados', () => {
    const d = campo(), l = Array.from({ length: 6 }, () => nace(d, 0, 'dragonfuego', M + 0.5, M + 0.5));
    d.ordenar(0, { o: 'ir', u: l.map((u) => u.id), x: M + 6, y: M + 6 });
    pasos(d, 20);
    for (const a of l) for (const b of l) if (a !== b) expect(lejos(a, b.x, b.y)).toBeGreaterThan(0.6);
  });
});

describe('las órdenes nuevas por la red', () => {
  it('pasan limpias y entran las de cien soldados', () => {
    const u = Array.from({ length: 100 }, (_, i) => 1000 + i), o = { o: 'muralla', u: [5], t: 'empalizada', x: 3, y: 4, a: 9, b: 4 };
    expect(limpia(o)).toEqual(o);
    expect(limpia({ ...o, t: 'casa' })).toBeNull();
    expect(limpia({ ...o, a: 'x' })).toBeNull();
    expect(limpia({ o: 'ir', u, x: 3, y: 4 })).toEqual({ o: 'ir', u, x: 3, y: 4 });
    expect(limpia({ o: 'ir', u: [...u, 1], x: 3, y: 4 })).toBeNull();
  });
});
