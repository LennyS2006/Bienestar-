import { describe, expect, it } from 'vitest';
import { Batalla, type Ejercito } from '../src/nucleo/batalla';
import { CLARO, ESPERAS, bandaDe, buscarClaro, enClaro, plaza, tiendas } from '../src/nucleo/campamento';
import { Juego, sanear } from '../src/nucleo/juego';
import { LADO, PARCELAS, TODAS, casilla, estadoInicial, parcelaDe, sumaParcela } from '../src/nucleo/mundo';
import { azar } from '../src/nucleo/util';

const HORA = 3600000;
/** Una aldea que ya ganó sus primeras misiones, con `mas` parcelas compradas al azar. */
function aldea(semilla: number, mas = 0, misiones = ['llano-1']): { j: Juego; reloj: { t: number } } {
  const reloj = { t: Date.UTC(2026, 11, 30, 12) }, j = new Juego(estadoInicial(reloj.t, semilla), () => reloj.t), r = azar(semilla + 1);
  for (const m of misiones) j.e.estrellas[m] = 2;
  const vecinas = () => [...Array(PARCELAS).keys()].filter((i) => j.parcelaVecina(i));
  for (let k = 0; k < mas; k++) { const l = vecinas(); if (l.length) j.e.parcelas = sumaParcela(j.e.parcelas, l[Math.floor(r() * l.length)]); }
  j.e.piezas = j.e.piezas.filter((p) => !(p.x >= 26 && p.x < 29 && p.y >= 24 && p.y < 27));
  j.e.piezas.push({ id: j.e.siguiente++, t: 'cuartel', x: 26, y: 24, n: 1, desde: 0 });
  return { j: new Juego(j.e, () => reloj.t), reloj };
}
const ej = (tropas: Ejercito['tropas']): Ejercito => ({ tropas, dragones: [], niveles: {} });

describe('campamentos', () => {
  it.each([0, 4, 12])('con %i parcelas compradas encuentra dónde instalarse, cerca y sin tapar nada', (mas) => {
    for (let s = 1; s <= 14; s++) {
      const { j } = aldea(s * 977, mas), antes = j.e.piezas.length, c = j.acampar()!, p = plaza(j);
      expect(c, `semilla ${s}`).toBeTruthy();
      expect(Math.hypot(c.x - p.x, c.y - p.y)).toBeGreaterThan(9.4);
      expect(antes - j.e.piezas.length, 'árboles arrancados').toBeLessThan(45);
      let cerca = 99;
      for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
        if (j.abierta(x, y)) cerca = Math.min(cerca, Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y));
        if (!enClaro(c, x, y)) continue;
        expect(j.suelo(x, y).startsWith('agua')).toBe(false);
        expect(j.piezaEn(x, y)).toBeUndefined();
        expect(j.abierta(x, y)).toBe(false);
      }
      expect(cerca).toBeLessThan(9);
      for (const q of c.senda) expect(j.ocupacion()[q]).toBe(0);
    }
  });

  it('no se lleva ruinas ni vetas, y con la isla entera comprada busca un rincón vacío', () => {
    for (let s = 1; s <= 8; s++) {
      const { j } = aldea(s * 131, 10), valen = () => j.e.piezas.filter((p) => p.t === 'ruina' || p.t.startsWith('veta')).length, n = valen();
      expect(j.acampar()).toBeTruthy();
      expect(valen()).toBe(n);
      const { j: k } = aldea(s * 131);
      k.e.parcelas = TODAS;
      const l = buscarClaro(k, azar(s));
      if (l) expect(l.quita).toEqual([]);
      const c = k.acampar();
      if (c) expect(k.estorba('choza', c.x, c.y)).toContain('acampando');
    }
  });

  it('las tiendas entran en el claro y no se enciman, vengan de donde vengan', () => {
    for (let a = 0; a < 6.28; a += 0.13) for (const casas of [['r_choza'], ['r_choza', 'r_choza'], ['r_choza', 'r_torre', 'r_almacen']]) {
      const l = tiendas({ x: 20, y: 20 }, casas, { x: 20 + Math.cos(a) * 12, y: 20 + Math.sin(a) * 12 }), vistas = new Set<number>();
      expect(l).toHaveLength(casas.length);
      for (const q of l) for (const [m, n] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
        expect(enClaro({ x: 20, y: 20 }, q.x + m, q.y + n)).toBe(true);
        expect(vistas.has(casilla(q.x + m, q.y + n))).toBe(false);
        vistas.add(casilla(q.x + m, q.y + n));
      }
      expect(vistas.has(casilla(20, 20)), 'la fogata queda libre').toBe(false);
    }
  });

  it('la banda crece con lo que ya se ganó, y siempre es chica', () => {
    const cuantos = (g: number) => bandaDe(g, 5).guardias.reduce((s, [, n]) => s + n, 0);
    expect(cuantos(1)).toBe(3);
    for (let g = 1; g < 40; g++) {
      const b = bandaDe(g, g * 31);
      expect(cuantos(g)).toBeLessThanOrEqual(18);
      expect(b.nivel).toBeGreaterThanOrEqual(1);
      expect(b.premio.oro ?? b.premio.piedra ?? b.premio.comida).toBeGreaterThan(0);
      expect(b.xp).toBeGreaterThan(0);
    }
  });

  it('viene después de la primera misión, cobra su parte y cierra la parcela', () => {
    const { j, reloj } = aldea(42);
    j.e.estrellas = {};
    expect(j.acampar()).toBeNull();
    j.e.estrellas['llano-1'] = 1;
    const huerta = j.e.piezas.find((p) => p.t === 'huerta')!, llena = () => { huerta.desde = reloj.t - 9 * HORA; return j.acumulado(huerta); };
    j.e.rec.comida = 0;
    const entera = llena();
    expect(j.cosechar(huerta.id)).toBe(entera);
    const c = j.acampar()!;
    expect(j.acampar()).toBeNull();
    j.e.rec.comida = 0;
    llena();
    expect(j.cosechar(huerta.id)).toBe(Math.round(entera * 0.8));
    j.e.rec.oro = 1e6;
    j.e.piezas.find((p) => p.t === 'centro')!.n = 5;
    const suya = parcelaDe(c.x, c.y);
    expect(j.acampan(suya)).toBe(true);
    if (j.parcelaVecina(suya)) expect(() => j.ampliar(suya)).toThrow('acampando');
  });

  it('al sacarlos dejan su botín, y tardan en volver', () => {
    const { j, reloj } = aldea(7);
    const c = j.acampar()!, oro = j.e.rec.oro, b = bandaDe(c.grado, c.semilla);
    j.e.tropas = { lancero: 6 };
    const perdida = j.terminarCampamento({ mision: 'campamento', gana: false, estrellas: 0, caidos: { lancero: 2 }, dragones: [] });
    expect(perdida.premio).toEqual({});
    expect(j.e.tropas.lancero).toBe(4);
    expect(j.e.campamento).toBe(c);
    const g = j.terminarCampamento({ mision: 'campamento', gana: true, estrellas: 1, caidos: {}, dragones: [] });
    expect(g).toMatchObject({ primera: true, xp: b.xp });
    expect(j.e.rec.oro).toBe(oro + (b.premio.oro ?? 0));
    expect(j.e.campamento).toBeNull();
    expect(j.medida('campamento')).toBe(1);
    expect(j.acampar()).toBeNull();
    reloj.t += ESPERAS[0] * 60000 + 1;
    expect(j.acampar()).toBeTruthy();
  });

  it('se guarda con la partida, y una partida vieja empieza sin campamento', () => {
    const { j } = aldea(9), c = j.acampar()!;
    const e = sanear(JSON.parse(JSON.stringify(j.e)))!;
    expect(e.campamento).toEqual(c);
    const viejo = JSON.parse(JSON.stringify(j.e));
    delete viejo.campamento;
    delete viejo.proximoCampamento;
    expect(sanear(viejo)).toMatchObject({ campamento: null, proximoCampamento: 0 });
    expect(sanear({ ...JSON.parse(JSON.stringify(j.e)), campamento: { x: 'a' } })!.campamento).toBeNull();
  });
});

describe('pelea en un campamento', () => {
  it.each([[0, 1], [6, 2], [12, 3]])('con %i parcelas compradas la gente sale de la plaza y llega caminando', (mas, s) => {
    for (let k = 0; k < 4; k++) {
      const { j } = aldea(s * 601 + k * 53, mas), c = j.acampar()!, b = new Batalla('campamento', ej({ lancero: 12 }), 3, j), p = plaza(j);
      expect(b.viaja && !b.mision && !b.centro).toBe(true);
      expect(b.chozas()).toBeGreaterThan(0);
      for (const f of b.gente()) expect(Math.hypot(f.x - p.x, f.y - p.y)).toBeLessThan(7);
      for (const f of b.figuras) if (f.bando && f.c.vel) { expect(Math.hypot(f.x - c.x - 0.5, f.y - c.y - 0.5)).toBeLessThan(CLARO); expect(b.terreno.valor(f.x, f.y)).toBe(0); }
      b.auto = true;
      for (let i = 0; i < 3000 && !b.fin; i++) b.paso();
      expect(b.fin?.gana, `semilla ${s} ${k}`).toBe(true);
      expect(b.t).toBeLessThan(60);
    }
  });

  it('nadie se mueve hasta que se da la orden, y los guardias tampoco', () => {
    const { j } = aldea(2024), c = j.acampar()!, b = new Batalla('campamento', ej({ lancero: 6 }), 3, j), de = b.medio();
    for (let i = 0; i < 300; i++) b.paso();
    expect(Math.hypot(b.medio().x - de.x, b.medio().y - de.y)).toBeLessThan(0.6);
    expect(b.figuras.filter((f) => f.bando && f.c.vel).every((f) => b.duerme(f))).toBe(true);
    expect(b.porDonde().length).toBeGreaterThan(4);
    expect(b.mover(c.x + 0.5, c.y + 0.5)).toBe(true);
    const visto: string[] = [];
    for (let i = 0; i < 400 && !visto.includes('despierta'); i++) visto.push(...b.paso().map((q) => q.q));
    expect(visto).toContain('despierta');
  });

  it('quien cura no deja parada a la gente aunque vea primero a un guardia', () => {
    // con estas dos semillas se quedaban todos esperando en la plaza
    for (const s of [2452, 22068]) {
      const { j } = aldea(s, 0, ['llano-1', 'llano-2', 'llano-3', 'llano-4', 'dunas-1', 'dunas-2', 'dunas-3']);
      j.acampar();
      const b = new Batalla('campamento', ej({ espadachina: 5, arquera: 12, curandera: 3 }), s, j);
      b.auto = true;
      for (let i = 0; i < 2400 && !b.fin; i++) b.paso();
      expect(b.fin, `semilla ${s}`).toBeTruthy();
    }
  });

  it('si la plaza está encerrada, salen de donde haya camino', () => {
    const { j } = aldea(88), c = j.acampar()!, p = plaza(j);
    // un cerco de casas alrededor de la tinaja
    for (let k = -4; k < 4; k++) for (const [x, y] of [[p.x + k, p.y - 4], [p.x + k, p.y + 3], [p.x - 4, p.y + k], [p.x + 3, p.y + k]]) if (!j.piezaEn(x, y)) { j.e.piezas.push({ id: j.e.siguiente++, t: 'choza', x, y, n: 1, desde: 0 }); }
    const k = new Juego(j.e, j.ahora), b = new Batalla('campamento', ej({ lancero: 12 }), 3, k);
    b.auto = true;
    for (let i = 0; i < 3000 && !b.fin; i++) b.paso();
    expect(b.fin?.gana).toBe(true);
    expect(c).toBeTruthy();
  });
});
