import { describe, expect, it } from 'vitest';
import { MISIONES, grietaHonda } from '../src/datos/misiones';
import { DRAGONES, ESPECIES } from '../src/datos/tropas';
import { ANCHO, Batalla, CUESTA, HUMO_MAX, LARGO, type Ejercito, type Suceso } from '../src/nucleo/batalla';
import { Juego } from '../src/nucleo/juego';
import { LADO, casilla, estadoInicial } from '../src/nucleo/mundo';
import { Terreno } from '../src/nucleo/terreno';
import type { Dragon, Especie } from '../src/nucleo/tipos';

const dragon = (especie: Especie, nivel = 1, id = 1): Dragon => ({ id, especie, nivel, fase: 'adulto', comidas: 0 });
const ej = (tropas: Ejercito['tropas'], dragones: Dragon[] = []): Ejercito => ({ tropas, dragones, niveles: {} });
function correr(b: Batalla, max = 7000): Suceso[] {
  const todo: Suceso[] = [];
  for (let i = 0; i < max && !b.fin; i++) todo.push(...b.paso());
  return todo;
}

describe('terreno', () => {
  it('rodea lo sólido y llega', () => {
    const t = new Terreno(10, 10);
    for (let y = 0; y < 9; y++) t.pon(5, y, 1);
    expect(t.recto(2.5, 2.5, 8.5, 2.5, 1)).toBe(false);
    const r = t.ruta(2.5, 2.5, 8.5, 2.5, 0);
    expect(r.at(-1)).toEqual([8.5, 2.5]);
    expect(r.some(([, y]) => y > 9)).toBe(true);
    for (const [x, y] of r) expect(t.valor(x, y)).toBe(0);
  });
  it('con murallas prefiere la puerta si no queda lejos', () => {
    const t = new Terreno(10, 10);
    for (let y = 0; y < 10; y++) t.pon(5, y, y === 4 ? 0 : 2);
    expect(t.ruta(2.5, 2.5, 8.5, 2.5, 5).every(([x, y]) => t.valor(x, y) === 0)).toBe(true);
    t.pon(5, 4, 2);
    expect(t.ruta(2.5, 2.5, 8.5, 2.5, 5).filter(([x, y]) => t.valor(x, y) === 2)).toHaveLength(1);
  });
  it('si el destino es sólido se queda al borde, y si está encerrado se acerca lo que puede', () => {
    const t = new Terreno(10, 10);
    for (let y = 4; y < 8; y++) for (let x = 4; x < 8; x++) t.pon(x, y, 1);
    const u = t.ruta(0.5, 5.5, 6, 6, 0).at(-1)!;
    expect(Math.hypot(u[0] - 6, u[1] - 6)).toBeLessThan(3.6);
  });
});

describe('batalla', () => {
  it('con la misma semilla siempre pasa lo mismo', () => {
    const uno = () => { const b = new Batalla('dunas-2', ej({ lancero: 6, arquera: 6, espadachina: 2 }, [dragon('hornalla')]), 99); b.auto = true; correr(b); return [b.t, b.resultado()]; };
    expect(uno()).toEqual(uno());
  });

  it('termina siempre, sin números rotos y sin salirse del campo', () => {
    for (const m of [...MISIONES, grietaHonda(0), grietaHonda(5)]) {
      const b = new Batalla(m.id, ej({ lancero: 5, espadachina: 3, arquera: 5, jinete: 2, curandera: 2, ollero: 2, maga: 2, golem: 1, cucharon: 1 }, [dragon('papalote', 3), dragon('candil', 2, 2)]), 4);
      b.auto = true;
      while (!b.fin) {
        b.paso();
        for (const f of b.figuras) {
          if (!(Number.isFinite(f.x) && Number.isFinite(f.y) && f.x >= 0 && f.x <= LARGO && Math.abs(f.y) <= ANCHO / 2 && f.vida >= 0 && f.vida <= f.max)) throw new Error(`${m.id}: ${f.tipo} en ${f.x},${f.y} con ${f.vida}`);
        }
      }
      expect(b.t).toBeLessThan(300);
    }
  });

  it('nadie termina parado dentro de una roca', () => {
    for (let s = 1; s < 12; s++) {
      const b = new Batalla('cumbre-2', ej({ lancero: 14, espadachina: 4 }), s);
      correr(b);
      for (const f of b.figuras) if (f.vida > 0) for (const e of b.estorbos) expect(Math.hypot(f.x - e.x, f.y - e.y)).toBeGreaterThan(0.2);
    }
  });

  it('la primera misión se gana con los cuatro lanceros del encargo', () => {
    for (let s = 1; s <= 20; s++) {
      const b = new Batalla('llano-1', ej({ lancero: 4 }), s);
      correr(b);
      expect(b.fin?.gana).toBe(true);
      expect(b.estrellas()).toBe(3);
    }
  });

  it('sin tropas suficientes se pierde y no hay estrellas', () => {
    const b = new Batalla('dunas-4', ej({ lancero: 2 }), 1);
    correr(b);
    expect(b.resultado()).toMatchObject({ gana: false, estrellas: 0, caidos: { lancero: 2 } });
  });

  it('retirarse salva a quienes siguen en pie', () => {
    const b = new Batalla('dunas-4', ej({ lancero: 8 }), 1);
    for (let i = 0; i < 40; i++) b.paso();
    b.rendirse();
    expect(b.resultado()).toMatchObject({ gana: false, caidos: {} });
  });

  it('obedece: mover y enfocar', () => {
    const b = new Batalla('llano-4', ej({ lancero: 4 }), 3);
    b.mover(2, 2.5);
    for (let i = 0; i < 60; i++) b.paso();
    const propios = b.figuras.filter((f) => f.clase === 'tropa');
    expect(propios.reduce((s, f) => s + f.y, 0) / propios.length).toBeGreaterThan(1);
    const blanco = b.figuras.find((f) => f.tipo === 'polvorin')!;
    b.enfocar(blanco);
    b.paso();
    expect(propios.filter((f) => f.vida > 0).every((f) => f.meta === blanco)).toBe(true);
  });

  it('cada soplo hace lo suyo y gasta humo', () => {
    for (const especie of ESPECIES) {
      const b = new Batalla('cumbre-1', ej({ lancero: 12 }, [dragon(especie, 2)]), 5);
      const d = b.dragones()[0];
      const vistos: Suceso[] = [];
      for (let i = 0; i < 90; i++) vistos.push(...b.paso());
      b.humo = HUMO_MAX;
      for (const f of b.figuras) if (f.bando === 0 && f.vida > 0) f.vida = Math.max(1, f.vida * 0.5);
      expect(b.puedeSoplar(d), especie).toBe(true);
      const vidaE = b.figuras.filter((f) => f.bando === 1).reduce((s, f) => s + f.vida, 0);
      const vidaP = b.figuras.filter((f) => f.bando === 0).reduce((s, f) => s + f.vida, 0);
      expect(b.soplar(d)).toBe(true);
      // cada Reseco que cae devuelve medio punto de humo
      expect(b.humo).toBeLessThanOrEqual(HUMO_MAX - CUESTA.soplo + b.figuras.filter((f) => f.bando === 1 && f.vida <= 0).length * 0.5);
      const { tipo, amigos } = DRAGONES[especie].soplo;
      if (tipo === 'cura' || tipo === 'molde') expect(b.figuras.filter((f) => f.bando === 0).reduce((s, f) => s + f.vida, 0)).toBeGreaterThan(vidaP);
      else if (tipo === 'corteza') expect(b.figuras.some((f) => f.bando === 0 && f.escudo > 0)).toBe(true);
      else expect(b.figuras.filter((f) => f.bando === 1).reduce((s, f) => s + f.vida, 0)).toBeLessThan(vidaE);
      if (amigos?.escudo) expect(b.figuras.some((f) => f.bando === 0 && f.escudo > 0)).toBe(true);
      if (amigos?.cura) expect(b.figuras.filter((f) => f.bando === 0).reduce((s, f) => s + f.vida, 0)).toBeGreaterThan(vidaP);
      if (tipo === 'hielo' || tipo === 'alud') expect(b.figuras.some((f) => f.hasta.hielo > b.t)).toBe(true);
    }
  });

  it('el ollazo y el ánimo gastan humo y fallan sin él', () => {
    const b = new Batalla('llano-2', ej({ lancero: 6 }), 5);
    b.humo = 7;
    expect(b.animar()).toBe(true);
    const e = b.figuras.find((f) => f.bando === 1)!;
    expect(b.ollazo(e.x, e.y)).toBe(true);
    expect(b.ollazo(e.x, e.y)).toBe(false);
    for (let i = 0; i < 16; i++) b.paso();
    expect(b.figuras.filter((f) => f.bando === 1).some((f) => f.vida < f.max)).toBe(true);
  });
});

it('las órdenes dadas a mano también se dibujan y se oyen', () => {
  const b = new Batalla('cumbre-1', ej({ lancero: 8 }, [dragon('hornalla', 2)]), 5);
  for (let i = 0; i < 90; i++) b.paso();
  b.humo = HUMO_MAX;
  expect(b.animar() && b.soplar(b.dragones()[0])).toBe(true);
  const vistos = b.paso().map((s) => s.q);
  expect(vistos).toContain('animo');
  expect(vistos).toContain('soplo');
  expect(b.paso().some((s) => s.q === 'soplo')).toBe(false);
});

describe('defensa de la aldea', () => {
  const aldea = (muros: 'nada' | 'cerrado') => {
    const j = new Juego(estadoInicial(0, 21), () => 0);
    j.e.piezas = j.e.piezas.filter((p) => !j.abierta(p.x, p.y) || p.t === 'centro');
    if (muros === 'cerrado') for (let i = 11; i <= 20; i++) for (const [x, y] of [[i, 11], [i, 20], [11, i], [20, i]]) if (!j.e.piezas.some((p) => p.x === x && p.y === y)) j.e.piezas.push({ id: j.e.siguiente++, t: 'muralla', x, y, n: 1 });
    return j;
  };

  it('sin defensa, los Resecos llegan a la Gran Tinaja', () => {
    const b = new Batalla('defensa', ej({}), 3, aldea('nada'));
    correr(b);
    expect(b.fin?.gana).toBe(false);
    expect(b.centro!.vida).toBe(0);
  });

  it('una muralla cerrada los demora pero la rompen', () => {
    const abierta = new Batalla('defensa', ej({}), 3, aldea('nada'));
    const cerrada = new Batalla('defensa', ej({}), 3, aldea('cerrado'));
    cerrada.grietas.splice(0, 9, ...abierta.grietas);
    correr(abierta);
    correr(cerrada);
    expect(cerrada.fin?.gana).toBe(false);
    expect(cerrada.t).toBeGreaterThan(abierta.t + 5);
    expect(cerrada.figuras.some((f) => f.clase === 'muralla' && f.vida === 0)).toBe(true);
  });

  it('las grietas se abren en suelo libre de la aldea y con tropa se gana', () => {
    for (let s = 1; s < 10; s++) {
      const j = new Juego(estadoInicial(0, s), () => 0);
      const b = new Batalla('defensa', ej({ lancero: 12, arquera: 4 }, [dragon('hornalla', 2)]), s, j);
      expect(b.grietas.length).toBeGreaterThan(0);
      for (const [x, y] of b.grietas) { expect(j.abierta(Math.floor(x), Math.floor(y))).toBe(true); expect(['nada', 'flores_a', 'flores_b']).toContain(j.pieza(j.ocupacion()[casilla(Math.floor(x), Math.floor(y))])?.t ?? 'nada'); }
      b.auto = true;
      correr(b);
      expect(b.fin?.gana, `semilla ${s}`).toBe(true);
      for (const f of b.figuras) expect(f.x >= 0 && f.y >= 0 && f.x <= LADO && f.y <= LADO).toBe(true);
    }
  });
});
