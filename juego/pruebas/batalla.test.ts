import { describe, expect, it } from 'vitest';
import { MISIONES, grietaHonda } from '../src/datos/misiones';
import { DRAGONES, ESPECIES } from '../src/datos/tropas';
import { Batalla, CUESTA, HUMO_MAX, type Ejercito, type Suceso } from '../src/nucleo/batalla';
import { Juego } from '../src/nucleo/juego';
import { LADO, casilla, estadoInicial } from '../src/nucleo/mundo';
import { recorridoDe } from '../src/nucleo/recorrido';
import { Terreno } from '../src/nucleo/terreno';
import type { Dragon, Especie } from '../src/nucleo/tipos';

const dragon = (especie: Especie, nivel = 1, id = 1): Dragon => ({ id, especie, nivel, fase: 'adulto', comidas: 0 });
const ej = (tropas: Ejercito['tropas'], dragones: Dragon[] = []): Ejercito => ({ tropas, dragones, niveles: {} });
function correr(b: Batalla, max = 7000): Suceso[] {
  const todo: Suceso[] = [];
  for (let i = 0; i < max && !b.fin; i++) todo.push(...b.paso());
  return todo;
}

/** Camina hasta el primer claro y sigue hasta que alguien pega, y un rato más. */
function alPelear(b: Batalla, extra = 20): void {
  const c = b.recorrido!.claros[1];
  b.mover(c.x, c.y);
  for (let i = 0; i < 600 && !b.paso().some((s) => s.q === 'dano'); i++);
  for (let i = 0; i < extra; i++) b.paso();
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

  // una prueba por región, para que corran repartidas y ninguna tarde demasiado
  it.each([0, 1, 2, 3, 4, 5])('termina siempre, sin números rotos y sin salirse del campo: región %i', (region) => {
    for (const m of [...MISIONES, grietaHonda(0), grietaHonda(5)].filter((q) => q.region === region)) {
      const b = new Batalla(m.id, ej({ lancero: 5, espadachina: 3, arquera: 5, jinete: 2, curandera: 2, ollero: 2, maga: 2, golem: 1, cucharon: 1 }, [dragon('papalote', 3), dragon('candil', 2, 2)]), 4);
      b.auto = true;
      const { lado } = b.recorrido!;
      while (!b.fin) {
        b.paso();
        for (const f of b.figuras) {
          if (!(Number.isFinite(f.x) && Number.isFinite(f.y) && f.x >= 0 && f.x <= lado && f.y >= 0 && f.y <= lado && f.vida >= 0 && f.vida <= f.max)) throw new Error(`${m.id}: ${f.tipo} en ${f.x},${f.y} con ${f.vida}`);
        }
      }
      expect(b.t).toBeLessThan(300);
    }
  });

  it('nadie termina parado dentro de una roca', () => {
    for (let s = 1; s < 12; s++) {
      const b = new Batalla('cumbre-2', ej({ lancero: 14, espadachina: 4 }), s);
      correr(b);
      for (const f of b.figuras) if (f.vida > 0) for (const e of b.recorrido!.estorbos) expect(Math.hypot(f.x - e.x, f.y - e.y)).toBeGreaterThan(0.2);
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
    const { x, y } = b.medio();
    expect(b.mover(x - 2, y + 0.5)).toBe(true);
    for (let i = 0; i < 60; i++) b.paso();
    const propios = b.figuras.filter((f) => f.clase === 'tropa');
    expect(b.medio().x).toBeLessThan(x - 1);
    // en el mar no hay dónde pararse
    expect(b.mover(1, 1)).toBe(false);
    const blanco = b.figuras.find((f) => f.tipo === 'polvorin')!;
    b.enfocar(blanco);
    b.paso();
    expect(propios.filter((f) => f.vida > 0).every((f) => f.meta === blanco)).toBe(true);
  });

  it('cada soplo hace lo suyo y gasta humo', () => {
    for (const especie of ESPECIES) {
      const b = new Batalla('cumbre-1', ej({ lancero: 12 }, [dragon(especie, 2)]), 5);
      const d = b.dragones()[0];
      alPelear(b);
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
    // hay que acercarse: las ollas no vuelan hasta la otra punta del bosque
    expect(b.ollazo(b.recorrido!.aldea.x, b.recorrido!.aldea.y)).toBe(false);
    alPelear(b, 0);
    b.humo = 4;
    const e = b.figuras.find((f) => f.bando === 1 && f.vida > 0 && !b.duerme(f))!;
    expect(b.ollazo(e.x, e.y)).toBe(true);
    expect(b.ollazo(e.x, e.y)).toBe(false);
    for (let i = 0; i < 16; i++) b.paso();
    expect(b.figuras.filter((f) => f.bando === 1).some((f) => f.vida < f.max)).toBe(true);
  });
});

it('las órdenes dadas a mano también se dibujan y se oyen', () => {
  const b = new Batalla('cumbre-1', ej({ lancero: 8 }, [dragon('hornalla', 2)]), 5);
  alPelear(b);
  b.humo = HUMO_MAX;
  expect(b.animar() && b.soplar(b.dragones()[0])).toBe(true);
  const vistos = b.paso().map((s) => s.q);
  expect(vistos).toContain('animo');
  expect(vistos).toContain('soplo');
  expect(b.paso().some((s) => s.q === 'soplo')).toBe(false);
});

describe('el camino hasta la aldea enemiga', () => {
  it('siempre se llega caminando, y también hasta la carreta perdida', () => {
    for (const m of [...MISIONES, ...Array.from({ length: 30 }, (_, i) => grietaHonda(i))]) {
      const q = recorridoDe(m), t = q.terreno(), e = q.entrada, a = q.aldea;
      for (const [x, y] of [[a.x, a.y], q.carreta]) {
        const u = t.ruta(e.x, e.y, x, y, 0).at(-1);
        expect(u && Math.hypot(u[0] - x, u[1] - y), m.id).toBeLessThan(0.8);
      }
      // es un viaje: hay bosque en el medio y no se va en línea recta
      expect(t.recto(e.x, e.y, a.x, a.y, 0), m.id).toBe(false);
      expect((q.cerca(a.x, a.y) - q.cerca(e.x, e.y)) / 2, m.id).toBeGreaterThan(Math.hypot(a.x - e.x, a.y - e.y) * 1.15);
      // nadie arranca metido en algo sólido, y todos los guardias tienen por dónde salir
      const b = new Batalla(m.id, ej({ lancero: 30, arquera: 30 }), 1);
      for (const f of b.figuras) if (f.c.vel > 0) expect(b.terreno.valor(f.x, f.y), `${m.id}: ${f.tipo}`).toBe(0);
      expect(recorridoDe(m)).toBe(q);
    }
  });

  it('los guardias esperan en su lugar hasta que alguien se acerca, y se despiertan de a grupos', () => {
    const b = new Batalla('dunas-3', ej({ espadachina: 14, arquera: 14 }), 4), quietas = b.figuras.filter((f) => f.bando === 1).map((f) => [f, f.x, f.y] as const);
    for (let i = 0; i < 90; i++) b.paso();
    for (const [f, x, y] of quietas) expect(Math.hypot(f.x - x, f.y - y), f.tipo).toBeLessThan(0.3);
    expect(quietas.every(([f]) => b.duerme(f) || f.medio)).toBe(true);
    const visto = correr(b).filter((s) => s.q === 'despierta');
    expect(visto.map((s) => s.grupo)).toEqual([1, 2, 3]);
    expect(visto.map((s) => s.ultimo)).toEqual([false, false, true]);
    // sin que nadie diera una orden, la gente siguió camino y ganó
    expect(b.fin?.gana).toBe(true);
  });

  it('los refuerzos salen de las chozas, y si no quedan chozas no viene nadie', () => {
    const m = MISIONES.find((q) => q.refuerzos?.length)!, corre = (sin: boolean) => {
      const b = new Batalla(m.id, ej({ espadachina: 12, arquera: 14 }), 4);
      for (const f of b.figuras) if (f.bando === 1) f.vida = f.max = f.medio ? (sin ? 0 : 1e6) : 1;
      b.auto = true;
      let n = 0;
      for (let i = 0; i < 2400 && !b.fin; i++) n += b.paso().filter((s) => s.q === 'llega').length;
      return n;
    };
    expect(corre(false)).toBe(m.refuerzos!.reduce((s, [, , n]) => s + n, 0));
    expect(corre(true)).toBe(0);
  });

  it('desviarse hasta la carreta perdida mejora el premio', () => {
    const premio = (desvio: boolean) => {
      const j = new Juego(estadoInicial(0, 3), () => 0), b = new Batalla('llano-1', ej({ lancero: 10 }), 6);
      j.e.tropas = { lancero: 10 };
      if (desvio) { b.mover(...b.recorrido!.carreta); for (let i = 0; i < 400 && !b.hallado; i++) b.paso(); }
      const pasos = correr(b);
      expect(b.fin?.gana).toBe(true);
      expect(Boolean(b.resultado().hallado)).toBe(desvio);
      expect(pasos.length).toBeGreaterThan(0);
      const antes = j.e.rec.oro;
      j.terminarBatalla(b.resultado());
      return j.e.rec.oro - antes;
    };
    expect(premio(true)).toBeGreaterThan(premio(false) * 1.15);
  });
});

describe('defensa de la aldea', () => {
  const aldea = (muros: 'nada' | 'cerrado') => {
    const j = new Juego(estadoInicial(0, 21), () => 0);
    j.e.piezas = j.e.piezas.filter((p) => !j.abierta(p.x, p.y) || p.t === 'centro');
    if (muros === 'cerrado') for (let i = 19; i <= 28; i++) for (const [x, y] of [[i, 19], [i, 28], [19, i], [28, i]]) if (!j.e.piezas.some((p) => p.x === x && p.y === y)) j.e.piezas.push({ id: j.e.siguiente++, t: 'muralla', x, y, n: 1 });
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
