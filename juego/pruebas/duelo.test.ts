import { describe, expect, it } from 'vitest';
import { ALDEANOS_AL_EMPEZAR, CONSTRUIBLES, CUPO_MAX, DURACION, EDIFICIOS_D, MEJORA, NODOS, RECURSOS_D, UNIDAD_IDS, type EdificioId, type NivelRival, type UnidadId } from '../src/datos/duelo';
import { Duelo, PASO_D, type Bando, type Orden, type SucesoD } from '../src/nucleo/duelo';
import { CENTROS_D, LADO_D, MapaDuelo } from '../src/nucleo/duelo_mapa';
import { PartidaSola } from '../src/nucleo/duelo_partida';
import { RivalSolo } from '../src/nucleo/duelo_rival';
import { DUELOS_DIA, Juego } from '../src/nucleo/juego';
import { estadoInicial } from '../src/nucleo/mundo';
import { azar } from '../src/nucleo/util';

const pasos = (d: Duelo, seg: number): SucesoD[] => { const l: SucesoD[] = []; for (let i = 0; i < seg / PASO_D && !d.fin; i++) l.push(...d.paso()); return l; };
const aldeanos = (d: Duelo, j: Bando) => d.gente(j).filter((u) => u.t === 'aldeano');
const rico = (d: Duelo, j: Bando, n = 5000) => { for (const r of RECURSOS_D) d.aldeas[j].rec[r] = n; };
/** Un lugar donde entra un edificio, lo más cerca posible de la Gran Tinaja. */
function hueco(d: Duelo, j: Bando, t: EdificioId): [number, number] {
  const c = d.centro(j)!;
  for (let r = 3; r < 16; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && d.cabe(j, t, c.x0 + x, c.y0 + y)) return [c.x0 + x, c.y0 + y];
  throw new Error(`no entra ${t}`);
}
/** Dos máquinas jugando entre ellas. */
function pelea(semilla: number, a: NivelRival, b: NivelRival, tope = DURACION): Duelo {
  const d = new Duelo(semilla), l = [new RivalSolo(d, 0, a, (o) => d.ordenar(0, o)), new RivalSolo(d, 1, b, (o) => d.ordenar(1, o))];
  for (let i = 0; i < tope / PASO_D && !d.fin; i++) { d.paso(); l[0].paso(); l[1].paso(); }
  return d;
}
const juego = () => { const t = Date.UTC(2026, 11, 30, 12); return new Juego(estadoInicial(t, 7), () => t); };

describe('la isla del duelo', () => {
  it('es igual para los dos lados y se puede llegar de una aldea a la otra', () => {
    for (let s = 1; s <= 40; s++) {
      const m = new MapaDuelo(s * 7919), en = new Set(m.nodos.map((n) => `${n.t}:${n.x}:${n.y}:${n.queda}`));
      for (const n of m.nodos) expect(en.has(`${n.t}:${LADO_D - 1 - n.x}:${LADO_D - 1 - n.y}:${n.queda}`), `semilla ${s}`).toBe(true);
      const cerca = (t: string) => m.nodos.filter((n) => n.t === t && Math.hypot(n.x + 0.5 - CENTROS_D[0][0], n.y + 0.5 - CENTROS_D[0][1]) < 13).length;
      expect(cerca('frutal'), 'frutales').toBeGreaterThanOrEqual(8);
      expect(cerca('oro'), 'oro').toBeGreaterThanOrEqual(3);
      expect(cerca('piedra'), 'piedra').toBeGreaterThanOrEqual(3);
      expect(cerca('arbol'), 'árboles').toBeGreaterThanOrEqual(12);
      const d = new Duelo(s * 7919), u = aldeanos(d, 0)[0];
      d.ordenar(0, { o: 'ir', u: [u.id], x: CENTROS_D[1][0] - 4, y: CENTROS_D[1][1] - 4 });
      const [x, y] = u.via[u.via.length - 1];
      expect(Math.hypot(x - CENTROS_D[1][0], y - CENTROS_D[1][1]), 'llega al otro lado').toBeLessThan(7);
    }
  });

  it('cada aldea empieza con lo mismo', () => {
    const d = new Duelo(3);
    expect(d.aldeas[0].rec).toEqual(d.aldeas[1].rec);
    expect([0, 1].map((j) => aldeanos(d, j as Bando).length)).toEqual([ALDEANOS_AL_EMPEZAR, ALDEANOS_AL_EMPEZAR]);
    expect(d.puntos(0)).toBe(d.puntos(1));
  });
});

describe('los aldeanos hacen lo que se les manda', () => {
  it.each(RECURSOS_D)('juntan %s y lo llevan a la Gran Tinaja', (r) => {
    const d = new Duelo(11), antes = d.aldeas[0].rec[r];
    expect(d.ordenar(0, { o: 'oficio', u: aldeanos(d, 0).map((u) => u.id), r })).toBeNull();
    pasos(d, 60);
    expect(d.aldeas[0].rec[r]).toBeGreaterThan(antes + 40);
    for (const q of RECURSOS_D) if (q !== r) expect(d.aldeas[0].cuenta.junto[q]).toBe(0);
    expect(d.aldeas[1].rec).toEqual(new Duelo(11).aldeas[1].rec);
  });

  it('van al frutal que se les señala', () => {
    const d = new Duelo(11), [u] = aldeanos(d, 0), n = d.nodos.filter((q) => q.t === 'frutal').sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[2], queda = n.queda;
    d.ordenar(0, { o: 'juntar', u: [u.id], n: n.id });
    pasos(d, 25);
    expect(n.queda).toBeLessThan(queda);
  });

  it('construyen una casa, entra más gente y vuelven a lo que hacían', () => {
    const d = new Duelo(11), [u] = aldeanos(d, 0), [x, y] = hueco(d, 0, 'casa'), cupo = d.cupo(0), { madera } = d.aldeas[0].rec;
    d.ordenar(0, { o: 'oficio', u: [u.id], r: 'comida' });
    pasos(d, 5);
    expect(d.ordenar(0, { o: 'levantar', u: [u.id], t: 'casa', x, y })).toBeNull();
    expect(d.aldeas[0].rec.madera).toBe(madera - EDIFICIOS_D.casa.costo.madera!);
    expect(d.cupo(0), 'a medio hacer no cuenta').toBe(cupo);
    pasos(d, 40);
    expect(d.tiene(0, 'casa')).toBe(true);
    expect(d.cupo(0)).toBe(cupo + EDIFICIOS_D.casa.cupo!);
    expect(u.tarea.h).toBe('juntar');
  });

  it('entre varios terminan antes', () => {
    const tarda = (n: number) => { const d = new Duelo(11), [x, y] = hueco(d, 0, 'cuartel'); d.ordenar(0, { o: 'levantar', u: aldeanos(d, 0).slice(0, n).map((u) => u.id), t: 'cuartel', x, y }); while (!d.tiene(0, 'cuartel') && d.t < 200) d.paso(); return d.t; };
    expect(tarda(4)).toBeLessThan(tarda(1) * 0.62);
  });

  it('si no alcanza, no se construye ni se cobra', () => {
    const d = new Duelo(11), [u] = aldeanos(d, 0), [x, y] = hueco(d, 0, 'torre');
    expect(d.ordenar(0, { o: 'levantar', u: [u.id], t: 'torre', x, y })).toMatch(/Falta/);
    expect(d.aldeas[0].rec).toEqual(new Duelo(11).aldeas[0].rec);
    rico(d, 0);
    expect(d.ordenar(0, { o: 'levantar', u: [u.id], t: 'casa', x: d.centro(0)!.x0, y: d.centro(0)!.y0 }), 'encima de otra cosa').toBe('Ahí no entra');
  });
});

describe('la Gran Tinaja y el castillo', () => {
  it('la Gran Tinaja tiene una sola mejora, y es la que abre el castillo', () => {
    const d = new Duelo(5), [u] = aldeanos(d, 0);
    rico(d, 0);
    let [x, y] = hueco(d, 0, 'castillo');
    expect(d.ordenar(0, { o: 'levantar', u: [u.id], t: 'castillo', x, y })).toBe('Primero mejora la Gran Tinaja');
    expect(d.ordenar(0, { o: 'mejorar' })).toBeNull();
    expect(d.ordenar(0, { o: 'mejorar' })).toBe('Ya se está mejorando');
    const s = pasos(d, MEJORA.seg + 1);
    expect(s.filter((q) => q.s === 'mejora')).toHaveLength(1);
    expect(d.aldeas[0].mejora).toBe(true);
    expect(d.ordenar(0, { o: 'mejorar' })).toBe('La Gran Tinaja ya está mejorada');
    [x, y] = hueco(d, 0, 'castillo');
    expect(d.ordenar(0, { o: 'levantar', u: aldeanos(d, 0).map((q) => q.id), t: 'castillo', x, y })).toBeNull();
    pasos(d, 90);
    expect(d.tiene(0, 'castillo')).toBe(true);
    expect(CONSTRUIBLES).not.toContain('centro');
    expect(d.porQueNoLevantar(0, 'centro')).toBe('Hay una sola Gran Tinaja');
  });

  it('del castillo sale su gente, y nunca pasan del lugar que hay', () => {
    const d = new Duelo(5), [u] = aldeanos(d, 0);
    rico(d, 0, 9000);
    d.ordenar(0, { o: 'mejorar' });
    pasos(d, MEJORA.seg + 1);
    const [x, y] = hueco(d, 0, 'castillo');
    d.ordenar(0, { o: 'levantar', u: [u.id], t: 'castillo', x, y });
    pasos(d, 120);
    const c = d.edificios.find((e) => e.t === 'castillo')!;
    for (let i = 0; i < 60; i++) { for (const t of ['jinete', 'golem', 'cucharon'] as const) d.ordenar(0, { o: 'crear', e: c.id, t }); pasos(d, 6); expect(d.ocupa(0)).toBeLessThanOrEqual(d.cupo(0)); }
    expect(new Set(d.gente(0).map((q) => q.t)).size).toBeGreaterThan(1);
    expect(d.cupo(0)).toBeLessThanOrEqual(CUPO_MAX);
  });

  it('sacar a alguien de la fila devuelve lo que costó', () => {
    const d = new Duelo(5), c = d.centro(0)!, antes = { ...d.aldeas[0].rec };
    d.ordenar(0, { o: 'crear', e: c.id, t: 'aldeano' });
    expect(d.aldeas[0].rec.comida).toBeLessThan(antes.comida);
    d.ordenar(0, { o: 'sacar', e: c.id, i: 0 });
    expect(d.aldeas[0].rec).toEqual(antes);
  });
});

describe('cómo termina', () => {
  it('gana quien derriba la Gran Tinaja', () => {
    const d = new Duelo(9), c = d.centro(1)!;
    c.vida = 30;
    const l = Array.from({ length: 4 }, (_, i) => (d as unknown as { nacer(j: Bando, t: string, x: number, y: number): { id: number } }).nacer(0, 'lancero', c.x - 4, c.y - 2 + i));
    d.ordenar(0, { o: 'atacar', u: l.map((u) => u.id), a: c.id });
    const s = pasos(d, 30);
    expect(d.fin).toEqual({ gana: 0, por: 'centro' });
    expect(s.filter((q) => q.s === 'fin')).toHaveLength(1);
    expect(d.ordenar(1, { o: 'mejorar' })).toBe('El duelo ya terminó');
  });

  it('rendirse avisa aunque ya no haya más pasos', () => {
    const d = new Duelo(9), c = new PartidaSola(d, 1, 'facil');
    c.pausa = false;
    c.avanza(300);
    expect(c.manda({ o: 'rendirse' })).toBeNull();
    expect(d.fin).toEqual({ gana: 0, por: 'rendicion' });
    expect(c.avanza(100).map((s) => s.s)).toContain('fin');
    expect(c.avanza(100)).toEqual([]);
  });

  it('si se acaba el tiempo gana la aldea que más vale, y si valen igual es empate', () => {
    const d = new Duelo(9);
    d.n = DURACION / PASO_D - 2;
    pasos(d, 1);
    expect(d.fin).toEqual({ gana: -1, por: 'tiempo' });
    const q = new Duelo(9), [x, y] = hueco(q, 1, 'casa');
    q.ordenar(1, { o: 'levantar', u: aldeanos(q, 1).map((u) => u.id), t: 'casa', x, y });
    pasos(q, 40);
    q.n = DURACION / PASO_D - 2;
    pasos(q, 1);
    expect(q.fin).toEqual({ gana: 1, por: 'tiempo' });
  });
});

describe('sirve para jugar entre dos teléfonos', () => {
  it('con la misma semilla y las mismas órdenes da siempre lo mismo', () => {
    // una partida entera de dos máquinas, y la repetición solo con las órdenes que dieron
    const d = new Duelo(2026), actas: [number, Bando, Orden][] = [], l = ([0, 1] as Bando[]).map((j) => new RivalSolo(d, j, 'dificil', (o) => { actas.push([d.n, j, JSON.parse(JSON.stringify(o)) as Orden]); return d.ordenar(j, o); }));
    const huellas: number[] = [];
    for (let i = 0; i < 3600 && !d.fin; i++) { d.paso(); l[0].paso(); l[1].paso(); if (i % 50 === 0) huellas.push(d.huella()); }
    const q = new Duelo(2026), otra: number[] = [];
    let k = 0;
    for (let i = 0; i < 3600 && !q.fin; i++) { q.paso(); while (actas[k]?.[0] === q.n) { q.ordenar(actas[k][1], actas[k][2]); k++; } if (i % 50 === 0) otra.push(q.huella()); }
    expect(actas.length).toBeGreaterThan(100);
    expect(otra).toEqual(huellas);
    expect(new Set(huellas).size).toBeGreaterThan(huellas.length * 0.9);
    expect(new Duelo(2027).huella()).not.toBe(new Duelo(2026).huella());
  });

  it('nadie maneja lo ajeno, y las órdenes sin sentido no rompen nada', () => {
    const d = new Duelo(31), r = azar(99), id = () => Math.floor(r() * 420), n = () => (r() - 0.2) * 70, de = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)];
    const suya = aldeanos(d, 1)[0], tarea = suya.tarea;
    expect(d.ordenar(0, { o: 'ir', u: [suya.id], x: 5, y: 5 })).toBe('No hay nadie para mandar');
    expect(suya.tarea).toBe(tarea);
    expect(d.ordenar(0, { o: 'crear', e: d.centro(1)!.id, t: 'aldeano' })).toBe('Todavía no se puede');
    rico(d, 0, 90000); rico(d, 1, 90000);
    for (let i = 0; i < 4000 && !d.fin; i++) {
      const j = (i % 2) as Bando, u = [...d.gente(j).filter(() => r() < 0.4).map((q) => q.id), id()];
      const o = de<Orden>([{ o: 'ir', u, x: n(), y: n() }, { o: 'marchar', u, x: n(), y: n() }, { o: 'atacar', u, a: id() }, { o: 'juntar', u, n: id() }, { o: 'oficio', u, r: de(RECURSOS_D) }, { o: 'levantar', u, t: de(CONSTRUIBLES), x: Math.floor(n()), y: Math.floor(n()) }, { o: 'ayudar', u, e: id() }, { o: 'parar', u }, { o: 'crear', e: de(d.edificios).id, t: de(UNIDAD_IDS) }, { o: 'mejorar' }, { o: 'sacar', e: id(), i: 0 }, { o: 'punto', e: de(d.edificios).id, x: n(), y: n(), n: id() }, { o: 'derribar', e: r() < 0.02 ? id() : -1 }]);
      d.ordenar(j, o);
      d.paso();
      for (const q of d.unidades) if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) throw new Error(`se perdió un ${q.t} después de ${JSON.stringify(o)}`);
    }
    for (const j of [0, 1] as Bando[]) for (const c of RECURSOS_D) expect(d.aldeas[j].rec[c]).toBeGreaterThanOrEqual(0);
    expect(d.edificios.length).toBeGreaterThan(4);
  });

  it('cada paso es liviano, también con la isla llena', () => {
    const d = pelea(77, 'dificil', 'dificil', 300), t = performance.now(), de = d.n;
    const l = [new RivalSolo(d, 0, 'dificil', (o) => d.ordenar(0, o)), new RivalSolo(d, 1, 'dificil', (o) => d.ordenar(1, o))];
    while (d.n < de + 600 && !d.fin) { d.paso(); l[0].paso(); l[1].paso(); }
    expect(d.unidades.length + d.edificios.length).toBeGreaterThan(20);
    expect((performance.now() - t) / Math.max(1, d.n - de), 'milésimas por paso').toBeLessThan(8);
  });
});

describe('la máquina', () => {
  it('juega una partida entera: junta, construye, mejora una vez y levanta su castillo', () => {
    const d = pelea(404, 'dificil', 'facil');
    expect(d.fin?.gana).toBe(0);
    expect(d.aldeas[0].cuenta.obras).toBeGreaterThan(6);
    expect(d.aldeas[0].mejora).toBe(true);
    expect(d.t).toBeGreaterThan(200);
  });

  it('la más tranquila no ataca al principio', () => {
    const d = new Duelo(12), r = new RivalSolo(d, 1, 'facil', (o) => d.ordenar(1, o));
    let golpes = 0;
    for (let i = 0; i < 240 / PASO_D; i++) { for (const s of d.paso()) if (s.s === 'golpe' && s.u.j === 1) golpes++; r.paso(); }
    expect(golpes).toBe(0);
    expect(aldeanos(d, 1).length).toBeGreaterThan(ALDEANOS_AL_EMPEZAR);
  });
});

describe('los premios para la aldea', () => {
  const HOY = '2026-12-30';
  it('quien gana se lleva recursos, brasas y laureles; más cuanto más difícil', () => {
    const j = juego(), antes = { ...j.e.rec }, { laureles } = j.e, promete = j.premioDuelo('normal', HOY);
    const g = j.terminarDuelo({ gana: true, nivel: 'normal', seg: 400 }, HOY);
    expect(j.e.rec.oro).toBeGreaterThan(antes.oro);
    expect(j.e.rec.madera).toBeGreaterThan(antes.madera);
    expect(j.e.laureles).toBe(laureles + promete.laureles);
    expect(g.laureles).toBe(promete.laureles);
    const oro = (n: NivelRival | 'linea') => juego().premioDuelo(n, HOY).premio.oro!;
    expect(oro('facil')).toBeLessThan(oro('normal'));
    expect(oro('normal')).toBeLessThan(oro('dificil'));
    expect(oro('linea')).toBeGreaterThanOrEqual(oro('dificil'));
    expect(j.medida('duelo')).toBe(1);
  });

  it('después de tres premios enteros en el día se gana menos, y al otro día vuelven', () => {
    const j = juego(), entero = j.premioDuelo('facil', HOY).premio.oro!;
    for (let i = 0; i < DUELOS_DIA; i++) { expect(j.duelosConPremio(HOY)).toBe(DUELOS_DIA - i); j.terminarDuelo({ gana: true, nivel: 'facil', seg: 300 }, HOY); }
    expect(j.duelosConPremio(HOY)).toBe(0);
    expect(j.premioDuelo('facil', HOY).premio.oro!).toBeLessThan(entero * 0.6);
    expect(j.duelosConPremio('2026-12-31')).toBe(DUELOS_DIA);
  });

  it('perder después de jugar en serio deja algo; rendirse enseguida, no', () => {
    const j = juego(), antes = { ...j.e.rec };
    j.terminarDuelo({ gana: false, nivel: 'normal', seg: 20 }, HOY);
    expect(j.e.rec).toEqual(antes);
    j.terminarDuelo({ gana: false, nivel: 'normal', seg: 400 }, HOY);
    expect(j.e.rec.oro).toBeGreaterThan(antes.oro);
    expect(j.duelosConPremio(HOY)).toBe(DUELOS_DIA);
    expect(j.medida('duelo')).toBe(0);
  });

  it('si la otra persona se va apenas empieza, el premio es chico y no gasta los de verdad', () => {
    const j = juego(), entero = j.premioDuelo('linea', HOY);
    const g = j.terminarDuelo({ gana: true, nivel: 'linea', seg: 30 }, HOY);
    expect(g.premio.oro!).toBeLessThan(entero.premio.oro! * 0.6);
    expect(g.premio.brasa).toBeUndefined();
    expect([j.duelosConPremio(HOY), j.medida('duelo')]).toEqual([DUELOS_DIA, 0]);
    expect(j.premioDuelo('linea', HOY).premio.brasa).toBe(entero.premio.brasa);
    j.terminarDuelo({ gana: true, nivel: 'linea', seg: 300 }, HOY);
    expect([j.duelosConPremio(HOY), j.medida('duelo'), j.medida('duelo:linea')]).toEqual([DUELOS_DIA - 1, 1, 1]);
  });
});

it('hay de todo para juntar en la isla', () => {
  expect(new Set(Object.values(NODOS).map((n) => n.r))).toEqual(new Set(RECURSOS_D));
});

describe('cuando cae la Gran Tinaja', () => {
  /** Una aldea llena de gente trabajando, y un ejército encima de su Gran Tinaja a punto de caer. */
  const alBorde = (j: Bando, vida: number, golpe: UnidadId, espera: number): Duelo => {
    const d = new Duelo(77 + espera), m = d as unknown as { nacer(j: Bando, t: UnidadId, x: number, y: number): { id: number } }, c = d.centro(j)!, otro: Bando = j ? 0 : 1, suyo = d.centro(otro)!, k = otro ? -5 : 5;
    // los soldados existen desde antes que los aldeanos: así a ellos les toca moverse después de que cae
    const l = Array.from({ length: 10 }, (_, i) => m.nacer(otro, golpe, suyo.x + k + (i % 3), suyo.y + k).id);
    for (let i = 0; i < 16; i++) m.nacer(j, 'aldeano', c.x - 4 + (i % 8), c.y + (i < 8 ? -3.5 : 3.5));
    RECURSOS_D.forEach((r, i) => d.ordenar(j, { o: 'oficio', u: aldeanos(d, j).filter((_, k) => k % 4 === i).map((u) => u.id), r }));
    pasos(d, espera);
    l.forEach((id, i) => { const u = d.unidad(id)!; u.x = c.x - 3 + i * 0.6; u.y = c.y - 3.2; });
    c.vida = vida;
    d.ordenar(otro, { o: 'atacar', u: l, a: c.id });
    return d;
  };

  it('la partida termina aunque haya aldeanos yendo a dejar cosas ahí', () => {
    for (const j of [0, 1] as Bando[]) for (const golpe of ['lancero', 'arquera', 'cucharon'] as UnidadId[]) for (let espera = 6; espera < 22; espera++) {
      const d = alBorde(j, 90, golpe, espera), l = pasos(d, 40), como = `${j} ${golpe} ${espera}`;
      expect(d.fin, como).toEqual({ gana: j ? 0 : 1, por: 'centro' });
      expect(l.map((s) => s.s).filter((s) => s === 'fin' || s === 'derrumbe'), como).toEqual(['fin', 'derrumbe']);
      // después de terminar, los botones siguen ahí un momento: nada de lo que se toque puede romperse
      for (const t of CONSTRUIBLES) d.porQueNoLevantar(j, t);
      expect(d.porQueNoMejorar(j), como).toBeTruthy();
      for (let i = 0; i < 5; i++) expect(d.paso(), como).toEqual([]);
    }
  });
});
