import { describe, expect, it } from 'vitest';
import { ALDEANOS_AL_EMPEZAR, CONSTRUIBLES, CUPO_MAX, EDIFICIOS_D, MAPAS_D, MAPA_IDS, MEJORA, MERCADO, NODOS, RECURSOS_D, TECNICAS, TECNICA_IDS, UNIDADES, UNIDAD_IDS, type EdificioId, type MapaId, type NivelRival, type UnidadId } from '../src/datos/duelo';
import { Duelo, PASO_D, type Bando, type Edificio, type Orden, type SucesoD, type Unidad } from '../src/nucleo/duelo';
import { CENTROS_D, LADO_D, MapaDuelo, mapaDe, semillaPara } from '../src/nucleo/duelo_mapa';
import { PartidaSola } from '../src/nucleo/duelo_partida';
import { RivalSolo } from '../src/nucleo/duelo_rival';
import { DUELOS_DIA, Juego } from '../src/nucleo/juego';
import { estadoInicial } from '../src/nucleo/mundo';
import { azar } from '../src/nucleo/util';

const pasos = (d: Duelo, seg: number): SucesoD[] => { const l: SucesoD[] = []; for (let i = 0; i < seg / PASO_D && !d.fin; i++) l.push(...d.paso()); return l; };
const aldeanos = (d: Duelo, j: Bando) => d.gente(j).filter((u) => u.t === 'aldeano');
const rico = (d: Duelo, j: Bando, n = 5000) => { for (const r of RECURSOS_D) d.aldeas[j].rec[r] = n; };
/** Atajos para armar una situación sin jugar hasta llegar a ella. */
type Adentro = { nacer(j: Bando, t: UnidadId, x: number, y: number): Unidad; poner(j: Bando, t: EdificioId, x: number, y: number): Edificio; otear(): void };
const adentro = (d: Duelo) => d as unknown as Adentro;
const nace = (d: Duelo, j: Bando, t: UnidadId, x: number, y: number) => adentro(d).nacer(j, t, x, y);
const listo = (d: Duelo, j: Bando, t: EdificioId, x: number, y: number) => { const e = adentro(d).poner(j, t, x, y); e.avance = 1; e.vida = e.max; adentro(d).otear(); return e; };
/** Todo el mapa descubierto para una aldea. */
const descubierto = (d: Duelo, j: Bando) => { d.vista.de[j].fill(1); return d; };
const lejosDe = (a: { x: number; y: number }, x: number, y: number) => Math.hypot(a.x - x, a.y - y);
/** Un lugar donde entra un edificio, lo más cerca posible de la Gran Tinaja. */
function hueco(d: Duelo, j: Bando, t: EdificioId): [number, number] {
  const c = d.centro(j)!;
  for (let r = 3; r < 16; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && d.cabe(j, t, c.x0 + x, c.y0 + y)) return [c.x0 + x, c.y0 + y];
  throw new Error(`no entra ${t}`);
}
/** Dos máquinas jugando entre ellas. */
function pelea(semilla: number, a: NivelRival, b: NivelRival, tope = 2400, mapa?: MapaId): Duelo {
  const d = new Duelo(semilla, mapa), l = [new RivalSolo(d, 0, a, (o) => d.ordenar(0, o)), new RivalSolo(d, 1, b, (o) => d.ordenar(1, o))];
  for (let i = 0; i < tope / PASO_D && !d.fin; i++) { d.paso(); l[0].paso(); l[1].paso(); }
  return d;
}
const juego = () => { const t = Date.UTC(2026, 11, 30, 12); return new Juego(estadoInicial(t, 7), () => t); };

describe('los mapas del duelo', () => {
  it.each(MAPA_IDS)('%s: es igual para los dos lados y tiene de todo cerca de cada aldea', (id) => {
    for (let s = 1; s <= 24; s++) {
      const m = new MapaDuelo(s * 7919, id), en = new Set(m.nodos.map((n) => `${n.t}:${n.x}:${n.y}:${n.queda}`)), como = `${id} ${s}`;
      for (const n of m.nodos) expect(en.has(`${n.t}:${LADO_D - 1 - n.x}:${LADO_D - 1 - n.y}:${n.queda}`), como).toBe(true);
      for (let c = 0; c < m.agua.length; c++) if (m.agua[c] !== m.agua[m.agua.length - 1 - c]) throw new Error(`el agua no es pareja: ${como}`);
      const cerca = (t: string) => m.nodos.filter((n) => n.t === t && Math.hypot(n.x + 0.5 - CENTROS_D[0][0], n.y + 0.5 - CENTROS_D[0][1]) < 13).length;
      expect(cerca('frutal'), `frutales ${como}`).toBeGreaterThanOrEqual(8);
      expect(cerca('oro'), `oro ${como}`).toBeGreaterThanOrEqual(3);
      expect(cerca('piedra'), `piedra ${como}`).toBeGreaterThanOrEqual(3);
      expect(cerca('arbol'), `árboles ${como}`).toBeGreaterThanOrEqual(12);
      expect(m.agua.some((v) => v), como).toBe(MAPAS_D[id].agua);
      expect(m.nodos.some((n) => n.t === 'cardumen'), como).toBe(MAPAS_D[id].agua);
      for (const n of m.nodos) expect(Boolean(m.agua[n.y * LADO_D + n.x]), `${n.t} ${como}`).toBe(n.t === 'cardumen');
    }
  });

  it.each(MAPA_IDS)('%s: se llega a la otra aldea, y donde no, hay costa para un muelle', (id) => {
    for (let s = 1; s <= 12; s++) {
      const d = descubierto(new Duelo(s * 7919, id), 0), u = aldeanos(d, 0)[0], [x1, y1] = CENTROS_D[1], c = d.centro(0)!;
      d.ordenar(0, { o: 'ir', u: [u.id], x: x1 - 4, y: y1 - 4 });
      const [x, y] = u.via[u.via.length - 1], llega = Math.hypot(x - x1, y - y1) < 7;
      expect(llega, `${id} ${s}`).toBe(id !== 'islas');
      if (!d.hayAgua) continue;
      let muelles = 0;
      for (let b = 0; b < LADO_D - 1; b++) for (let a = 0; a < LADO_D - 1; a++) if (d.cabe(0, 'muelle', a, b) && d.hasta(a + 1, b + 1, c) < 26) muelles++;
      expect(muelles, `muelles ${id} ${s}`).toBeGreaterThan(10);
    }
  });

  it('salen todos al azar, con agua más o menos la mitad de las veces, y se puede pedir uno', () => {
    const l = Array.from({ length: 600 }, (_, i) => mapaDe(i * 104729 + 17)), agua = l.filter((m) => MAPAS_D[m].agua).length;
    expect(new Set(l)).toEqual(new Set(MAPA_IDS));
    expect(agua).toBeGreaterThan(220);
    expect(agua).toBeLessThan(380);
    for (const id of MAPA_IDS) expect(new Duelo(semillaPara((m) => m === id, 1234567)).mapa.id).toBe(id);
  });

  it('cada aldea empieza con lo mismo: cuatro aldeanos y un explorador a caballo', () => {
    const d = new Duelo(3);
    expect(d.aldeas[0].rec).toEqual(d.aldeas[1].rec);
    for (const j of [0, 1] as Bando[]) {
      expect(aldeanos(d, j).length).toBe(ALDEANOS_AL_EMPEZAR);
      expect(d.gente(j).filter((u) => u.t === 'explorador').length).toBe(1);
    }
    expect(d.vista.cuantas[0]).toBe(d.vista.cuantas[1]);
  });
});

describe('el mapa por descubrir', () => {
  it('al empezar solo se conoce la aldea propia, y no se construye a ciegas', () => {
    const d = new Duelo(8, 'pradera'), [x, y] = CENTROS_D[0], [a, b] = CENTROS_D[1];
    expect(d.sabe(0, x + 3, y + 3)).toBe(2);
    expect(d.sabe(0, a, b)).toBe(0);
    expect(d.conoce(0, d.centro(1)!)).toBe(false);
    expect(d.vista.cuantas[0]).toBeLessThan(LADO_D * LADO_D * 0.2);
    rico(d, 0);
    expect(d.ordenar(0, { o: 'levantar', u: aldeanos(d, 0).map((u) => u.id), t: 'casa', x: 40, y: 30 })).toBe('Ahí no entra');
  });

  it('el explorador lo va descubriendo solo y encuentra al rival', () => {
    const d = new Duelo(8, 'pradera'), u = d.gente(0).find((q) => q.t === 'explorador')!, antes = d.vista.cuantas[0];
    expect(u.d.dano, 'pega poco').toBeLessThan(UNIDADES.lancero.dano);
    expect(d.ordenar(0, { o: 'explorar', u: [u.id] })).toBeNull();
    const l = pasos(d, 200);
    expect(d.vista.cuantas[0]).toBeGreaterThan(antes * 3);
    expect(l.some((s) => s.s === 'encuentra' && s.j === 0)).toBe(true);
    expect(d.conoce(0, d.centro(1)!)).toBe(true);
    expect(d.ordenar(0, { o: 'explorar', u: aldeanos(d, 0).map((q) => q.id) })).toBe('Para eso está el explorador');
  });

  it('lo descubierto no se olvida, pero a la gente solo se la ve mientras alguien mira', () => {
    const d = new Duelo(8, 'pradera'), u = d.gente(0).find((q) => q.t === 'explorador')!, r = nace(d, 1, 'lancero', 30, 30);
    u.x = 28; u.y = 28;
    pasos(d, 0.6);
    expect(d.mira(0, r)).toBe(true);
    d.ordenar(0, { o: 'ir', u: [u.id], x: 14, y: 20 });
    pasos(d, 14);
    expect(d.mira(0, r)).toBe(false);
    expect(d.sabe(0, 30, 30)).toBe(1);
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

  it('no hay límite de tiempo', () => {
    const d = new Duelo(9);
    d.n = 90 * 60 / PASO_D;
    pasos(d, 5);
    expect(d.fin).toBeNull();
  });
});

describe('los soldados obedecen', () => {
  /** Un cuartel propio con una torre enemiga pegada. */
  const conTorre = () => {
    const d = descubierto(new Duelo(6, 'pradera'), 0), q = listo(d, 0, 'cuartel', 29, 24), torre = listo(d, 1, 'torre', 34, 25);
    rico(d, 0);
    return { d, q, torre };
  };

  const llega = (torre: Edificio, u: Unidad) => lejosDe(u, torre.x, torre.y) < torre.d.dispara!.alcance;

  it('el que sale del cuartel no se va solo a la torre de al lado: se aparta de sus flechas', () => {
    const { d, q, torre } = conTorre();
    expect(lejosDe(q, torre.x, torre.y)).toBeLessThan(torre.d.dispara!.alcance);
    expect(d.ordenar(0, { o: 'crear', e: q.id, t: 'lancero' })).toBeNull();
    const l = pasos(d, 40), u = d.gente(0).find((g) => g.t === 'lancero')!;
    expect(u).toBeDefined();
    expect(l.some((s) => s.s === 'golpe' && s.a === torre)).toBe(false);
    expect(torre.vida).toBe(torre.max);
    expect(llega(torre, u)).toBe(false);
    expect(u.vida, 'casi no lo tocan').toBeGreaterThan(u.max * 0.7);
    expect(lejosDe(u, q.x, q.y), 'se queda cerca del cuartel').toBeLessThan(9);
  });

  it('con una bandera puesta va a la bandera, y adonde lo mandaron se queda', () => {
    const { d, q, torre } = conTorre();
    d.ordenar(0, { o: 'crear', e: q.id, t: 'lancero' });
    expect(d.ordenar(0, { o: 'punto', e: q.id, x: 31.5, y: 28.5 })).toBeNull();
    let u: Unidad | undefined;
    for (let i = 0; i < 40 && !u; i++) { pasos(d, 1); u = d.gente(0).find((g) => g.t === 'lancero'); }
    u!.vida = u!.max = 5000;
    pasos(d, 9);
    expect(lejosDe(u!, 31.5, 28.5)).toBeLessThan(1);
    d.ordenar(0, { o: 'ir', u: [u!.id], x: 31.5, y: 24.5 });
    pasos(d, 12);
    expect(llega(torre, u!)).toBe(true);
    expect(lejosDe(u!, 31.5, 24.5)).toBeLessThan(1.5);
  });

  it('si levantan una torre al lado de quien nadie mandó, se aparta', () => {
    const d = descubierto(new Duelo(6, 'pradera'), 0), u = nace(d, 0, 'arquera', 30.5, 24.5);
    pasos(d, 1);
    const torre = listo(d, 1, 'torre', 34, 25);
    expect(llega(torre, u)).toBe(true);
    pasos(d, 9);
    expect(llega(torre, u)).toBe(false);
    expect(u.vida).toBeGreaterThan(u.max * 0.5);
  });

  it('va adonde lo mandan aunque le estén tirando, y pega solo si se lo piden', () => {
    const { d, torre } = conTorre(), u = nace(d, 0, 'lancero', 32, 27);
    u.vida = u.max = 5000;
    expect(d.ordenar(0, { o: 'ir', u: [u.id], x: 24, y: 34 })).toBeNull();
    const l = pasos(d, 9);
    expect(l.some((s) => s.s === 'golpe')).toBe(false);
    expect(lejosDe(u, 24, 34)).toBeLessThan(1);
    d.ordenar(0, { o: 'atacar', u: [u.id], a: torre.id });
    const m = pasos(d, 9);
    expect(m.some((s) => s.s === 'golpe' && s.a === torre)).toBe(true);
    // y si le dicen que vuelva, vuelve
    d.ordenar(0, { o: 'ir', u: [u.id], x: 24, y: 34 });
    pasos(d, 12);
    expect(lejosDe(u, 24, 34)).toBeLessThan(1);
    pasos(d, 4);
    expect(lejosDe(u, 24, 34), 'y se queda ahí').toBeLessThan(1);
  });

  it('no persiguen a un aldeano hasta abajo de su torre, pero sí lejos de ella', () => {
    const { d } = conTorre(), u = nace(d, 0, 'lancero', 30, 30);
    u.vida = u.max = 5000;
    d.ordenar(0, { o: 'ir', u: [u.id], x: 30, y: 30 });
    nace(d, 1, 'aldeano', 33.2, 27.4);
    const quieto = pasos(d, 6);
    expect(quieto.some((s) => s.s === 'golpe')).toBe(false);
    expect(lejosDe(u, 30, 30)).toBeLessThan(0.6);
    const lejos = new Duelo(6, 'pradera'), v = nace(lejos, 0, 'lancero', 30, 30);
    nace(lejos, 1, 'aldeano', 33.2, 27.4);
    expect(pasos(lejos, 6).some((s) => s.s === 'golpe' && s.u === v)).toBe(true);
  });

  it('cuidan su lugar: si se acerca un enemigo pelean sin que se lo digan', () => {
    const d = new Duelo(6, 'pradera'), u = nace(d, 0, 'espadachina', 24, 34), r = nace(d, 1, 'lancero', 27, 34);
    pasos(d, 12);
    expect(r.vida).toBeLessThan(r.max);
    expect(u.vida).toBeGreaterThan(0);
  });
});

describe('el mercado', () => {
  it('cambia cualquier recurso por otro, y los precios se mueven', () => {
    const d = new Duelo(4);
    rico(d, 0, 1000);
    expect(d.ordenar(0, { o: 'cambiar', de: 'madera', a: 'oro' })).toBe('Primero construye un mercado');
    listo(d, 0, 'mercado', ...hueco(d, 0, 'mercado'));
    for (const de of RECURSOS_D) for (const a of RECURSOS_D) {
      if (de === a) { expect(d.ordenar(0, { o: 'cambiar', de, a })).toBe('Elige dos cosas distintas'); continue; }
      const antes = { ...d.aldeas[0].rec }, n = d.cambio(0, de, a);
      expect(n).toBeGreaterThan(20);
      expect(d.ordenar(0, { o: 'cambiar', de, a })).toBeNull();
      expect(d.aldeas[0].rec).toEqual({ ...antes, [de]: antes[de] - MERCADO.lote, [a]: antes[a] + n });
    }
    // vender siempre lo mismo rinde cada vez menos, y con el tiempo se acomoda
    rico(d, 0, 5000);
    const primero = d.cambio(0, 'madera', 'oro');
    for (let i = 0; i < 12; i++) d.ordenar(0, { o: 'cambiar', de: 'madera', a: 'oro' });
    const barato = d.cambio(0, 'madera', 'oro');
    expect(barato).toBeLessThan(primero * 0.6);
    pasos(d, 200);
    expect(d.cambio(0, 'madera', 'oro')).toBeGreaterThan(barato);
    expect(d.aldeas[1].precio, 'cada aldea tiene sus precios').toEqual(new Duelo(4).aldeas[1].precio);
    d.aldeas[0].rec.madera = MERCADO.lote - 1;
    expect(d.ordenar(0, { o: 'cambiar', de: 'madera', a: 'oro' })).toBe('Falta madera');
  });
});

describe('la caballeriza y la fragua', () => {
  it('de la caballeriza salen exploradores y jinetes, y caballeros con la Tinaja mejorada', () => {
    const d = new Duelo(4);
    rico(d, 0);
    const e = listo(d, 0, 'caballeriza', ...hueco(d, 0, 'caballeriza'));
    expect(d.ordenar(0, { o: 'crear', e: e.id, t: 'explorador' })).toBeNull();
    expect(d.ordenar(0, { o: 'crear', e: e.id, t: 'jinete' })).toBeNull();
    expect(d.ordenar(0, { o: 'crear', e: e.id, t: 'caballero' })).toBe('Primero mejora la Gran Tinaja');
    d.aldeas[0].mejora = true;
    expect(d.ordenar(0, { o: 'crear', e: e.id, t: 'caballero' })).toBeNull();
    pasos(d, 50);
    expect(d.gente(0).map((u) => u.t)).toEqual(expect.arrayContaining(['explorador', 'jinete', 'caballero']));
  });

  it('estudiar cuesta recursos y mejora a toda la tropa, también a la que ya estaba', () => {
    const d = new Duelo(4), viejo = nace(d, 0, 'lancero', 22, 22), base = viejo.max, dano = d.danoDe(0, 'lancero');
    rico(d, 0, 9000);
    const e = listo(d, 0, 'fragua', ...hueco(d, 0, 'fragua')), oro = d.aldeas[0].rec.oro;
    expect(d.ordenar(0, { o: 'investigar', e: e.id, t: 'filo' })).toBeNull();
    expect(d.aldeas[0].rec.oro).toBe(oro - TECNICAS.filo.niveles[0].costo.oro!);
    expect(d.ordenar(0, { o: 'investigar', e: e.id, t: 'filo' })).toBe('Ya se está haciendo');
    expect(d.ordenar(0, { o: 'investigar', e: e.id, t: 'corazas' })).toBeNull();
    const l = pasos(d, TECNICAS.filo.niveles[0].seg + TECNICAS.corazas.niveles[0].seg + 1);
    expect(l.filter((s) => s.s === 'tecnica').length).toBe(2);
    expect(d.danoDe(0, 'lancero')).toBeCloseTo(dano * 1.15);
    expect(viejo.max).toBeGreaterThan(base);
    expect(viejo.vida).toBe(viejo.max);
    expect(nace(d, 0, 'lancero', 23, 23).max).toBe(viejo.max);
    expect(nace(d, 1, 'lancero', 40, 40).max, 'la otra aldea no mejora').toBe(base);
    expect(d.ordenar(0, { o: 'investigar', e: e.id, t: 'filo' })).toBe('Primero mejora la Gran Tinaja');
    d.aldeas[0].mejora = true;
    for (const t of TECNICA_IDS) for (let i = d.aldeas[0].tec[t]; i < TECNICAS[t].niveles.length; i++) { expect(d.ordenar(0, { o: 'investigar', e: e.id, t }), `${t} ${i}`).toBeNull(); pasos(d, TECNICAS[t].niveles[i].seg + 0.5); }
    for (const t of TECNICA_IDS) expect(d.ordenar(0, { o: 'investigar', e: e.id, t })).toBe('Ya está al máximo');
  });
});

describe('los barcos', () => {
  /** Un muelle propio terminado, lo más cerca posible de la aldea. */
  const conMuelle = (id: MapaId, s = 5) => {
    const d = descubierto(new Duelo(s * 7919, id), 0), c = d.centro(0)!, l: [number, number, number][] = [];
    for (let y = 0; y < LADO_D - 1; y++) for (let x = 0; x < LADO_D - 1; x++) if (d.cabe(0, 'muelle', x, y)) l.push([d.hasta(x + 1, y + 1, c), x, y]);
    const [, x, y] = l.sort((a, b) => a[0] - b[0])[0];
    rico(d, 0);
    return { d, e: listo(d, 0, 'muelle', x, y), c };
  };

  it('el muelle va en la orilla, y solo donde hay agua', () => {
    const seco = descubierto(new Duelo(5, 'pradera'), 0);
    rico(seco, 0);
    expect(seco.porQueNoLevantar(0, 'muelle')).toBe('En este mapa no hay agua');
    const { d, e } = conMuelle('lago');
    expect(d.mapa.agua[e.y0 * LADO_D + e.x0]).toBe(1);
    const [x, y] = CENTROS_D[0];
    expect(d.cabe(0, 'muelle', x + 4, y + 4)).toBe(false);
    expect(d.cabe(0, 'casa', e.x0, e.y0)).toBe(false);
  });

  it.each(['isla', 'lago', 'rio', 'islas'] as MapaId[])('%s: las barcas salen a pescar solas y traen la comida al muelle', (id) => {
    const { d, e } = conMuelle(id), { comida } = d.aldeas[0].cuenta.junto;
    for (let i = 0; i < 2; i++) expect(d.ordenar(0, { o: 'crear', e: e.id, t: 'barca' })).toBeNull();
    pasos(d, 110);
    const l = d.gente(0).filter((u) => u.t === 'barca');
    expect(l.length).toBe(2);
    for (const u of l) expect(d.mapa.agua[Math.floor(u.y) * LADO_D + Math.floor(u.x)], 'siempre en el agua').toBe(1);
    expect(d.aldeas[0].cuenta.junto.comida - comida).toBeGreaterThanOrEqual(30);
  });

  it.each(['isla', 'lago', 'rio', 'islas'] as MapaId[])('%s: la barcaza carga gente y la deja del otro lado', (id) => {
    const { d, e, c } = conMuelle(id);
    d.ordenar(0, { o: 'crear', e: e.id, t: 'balsa' });
    pasos(d, 16);
    const b = d.gente(0).find((u) => u.t === 'balsa')!, gente = Array.from({ length: 4 }, (_, i) => nace(d, 0, 'lancero', c.x + 3.5, c.y - 1.5 + i)), ids = gente.map((u) => u.id), cupo = d.ocupa(0);
    expect(d.ordenar(0, { o: 'subir', u: ids, b: b.id })).toBeNull();
    const sube = pasos(d, 40);
    expect(sube.filter((s) => s.s === 'sube').length).toBe(4);
    expect(b.dentro.length).toBe(4);
    expect(d.ocupa(0), 'embarcados también ocupan lugar').toBe(cupo);
    for (const u of ids) expect(d.unidad(u)).toBeUndefined();
    const [x, y] = CENTROS_D[1], k = d.centro(1)!;
    expect(d.ordenar(0, { o: 'bajar', b: b.id, x: x - 6, y: y - 6 })).toBeNull();
    // hasta que bajan todos: después les tira la aldea rival, que está al lado
    const baja: SucesoD[] = [];
    for (let i = 0; i < 90 && b.dentro.length; i++) baja.push(...pasos(d, 1));
    expect(baja.filter((s) => s.s === 'baja').length).toBe(4);
    for (const u of gente) { expect(d.unidad(u.id)).toBe(u); expect(u.reg).toBe(d.regionDe(k)); }
    expect(d.ordenar(0, { o: 'bajar', b: b.id, x: x - 6, y: y - 6 })).toBe('La barcaza está vacía');
  });

  it('el barco de guerra tira dos flechas cada vez', () => {
    const { d, e } = conMuelle('lago');
    d.ordenar(0, { o: 'crear', e: e.id, t: 'galera' });
    pasos(d, 20);
    const g = d.gente(0).find((u) => u.t === 'galera')!, [tx, ty] = d.libre(0, g.x, g.y, d.regionDe(d.centro(0)!)), r = nace(d, 1, 'golem', tx, ty);
    pasos(d, 0.5);
    d.ordenar(0, { o: 'atacar', u: [g.id], a: r.id });
    const tiros = pasos(d, 12).filter((s) => s.s === 'tiro' && s.t.de === g.id);
    expect(tiros.length).toBeGreaterThanOrEqual(4);
    expect(tiros.length % 2).toBe(0);
    expect(r.vida).toBeLessThan(r.max);
  });

  it('si se hunde una barcaza cargada, se pierde la gente que llevaba', () => {
    const { d, e, c } = conMuelle('isla');
    d.ordenar(0, { o: 'crear', e: e.id, t: 'balsa' });
    pasos(d, 16);
    const b = d.gente(0).find((u) => u.t === 'balsa')!, gente = [0, 1, 2].map((i) => nace(d, 0, 'arquera', c.x + 3.5, c.y - 1 + i));
    d.ordenar(0, { o: 'subir', u: gente.map((u) => u.id), b: b.id });
    pasos(d, 40);
    expect(b.dentro.length).toBe(3);
    const antes = d.ocupa(0), g = nace(d, 1, 'galera', b.x, b.y);
    b.vida = 2;
    d.ordenar(1, { o: 'atacar', u: [g.id], a: b.id });
    pasos(d, 8);
    expect(d.unidad(b.id)).toBeUndefined();
    expect(d.ocupa(0)).toBe(antes - 4);
    expect(d.aldeas[0].cuenta.caidos).toBe(4);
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
    const d = descubierto(descubierto(new Duelo(31, 'isla'), 0), 1), r = azar(99), id = () => Math.floor(r() * 700), n = () => (r() - 0.2) * 70, de = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)];
    const suya = aldeanos(d, 1)[0], tarea = suya.tarea;
    expect(d.ordenar(0, { o: 'ir', u: [suya.id], x: 5, y: 5 })).toBe('No hay nadie para mandar');
    expect(suya.tarea).toBe(tarea);
    expect(d.ordenar(0, { o: 'crear', e: d.centro(1)!.id, t: 'aldeano' })).toBe('Todavía no se puede');
    rico(d, 0, 90000); rico(d, 1, 90000);
    for (let i = 0; i < 4000 && !d.fin; i++) {
      const j = (i % 2) as Bando, u = [...d.gente(j).filter(() => r() < 0.4).map((q) => q.id), id()];
      const o = de<Orden>([{ o: 'ir', u, x: n(), y: n() }, { o: 'marchar', u, x: n(), y: n() }, { o: 'atacar', u, a: id() }, { o: 'juntar', u, n: id() }, { o: 'oficio', u, r: de(RECURSOS_D) }, { o: 'levantar', u, t: de(CONSTRUIBLES), x: Math.floor(n()), y: Math.floor(n()) }, { o: 'ayudar', u, e: id() }, { o: 'parar', u }, { o: 'crear', e: de(d.edificios).id, t: de(UNIDAD_IDS) }, { o: 'mejorar' }, { o: 'sacar', e: id(), i: 0 }, { o: 'punto', e: de(d.edificios).id, x: n(), y: n(), n: id() }, { o: 'derribar', e: r() < 0.02 ? id() : -1 }, { o: 'explorar', u }, { o: 'subir', u, b: id() }, { o: 'bajar', b: id(), x: n(), y: n() }, { o: 'investigar', e: de(d.edificios).id, t: de(TECNICA_IDS) }, { o: 'cambiar', de: de(RECURSOS_D), a: de(RECURSOS_D) }]);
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
    const d = pelea(404, 'dificil', 'facil', 2400, 'pradera');
    expect(d.fin?.gana).toBe(0);
    expect(d.aldeas[0].cuenta.obras).toBeGreaterThan(6);
    expect(d.aldeas[0].mejora).toBe(true);
    expect(d.t).toBeGreaterThan(200);
  });

  it.each(MAPA_IDS)('%s: sabe ganar una partida, también cruzando el agua', (id) => {
    const d = pelea(909, 'normal', 'facil', 1800, id);
    expect(d.fin?.gana, `${d.fin?.por} a los ${Math.round(d.t)} s`).toBe(0);
  });

  it('la más tranquila no ataca al principio', () => {
    const d = new Duelo(12, 'pradera'), r = new RivalSolo(d, 1, 'facil', (o) => d.ordenar(1, o));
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
    const g = j.terminarDuelo({ gana: true, nivel: 'normal', seg: 400, por: 'centro' }, HOY);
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
    for (let i = 0; i < DUELOS_DIA; i++) { expect(j.duelosConPremio(HOY)).toBe(DUELOS_DIA - i); j.terminarDuelo({ gana: true, nivel: 'facil', seg: 300, por: 'centro' }, HOY); }
    expect(j.duelosConPremio(HOY)).toBe(0);
    expect(j.premioDuelo('facil', HOY).premio.oro!).toBeLessThan(entero * 0.6);
    expect(j.duelosConPremio('2026-12-31')).toBe(DUELOS_DIA);
  });

  it('a quien le ganan peleando se lleva una parte; quien se rinde o se va, nada', () => {
    const j = juego(), antes = { ...j.e.rec }, entero = j.premioDuelo('normal', HOY).premio.oro!;
    for (const por of ['rendicion', 'abandono', 'desfase'] as const) expect(j.terminarDuelo({ gana: false, nivel: 'normal', seg: 900, por }, HOY).premio).toEqual({});
    expect(j.e.rec).toEqual(antes);
    for (const por of ['centro', 'gente'] as const) {
      const g = juego().terminarDuelo({ gana: false, nivel: 'normal', seg: 400, por }, HOY);
      expect(g.premio.oro!).toBeGreaterThan(entero * 0.2);
      expect(g.premio.oro!).toBeLessThan(entero * 0.4);
      expect(g.premio.brasa).toBeUndefined();
    }
    j.terminarDuelo({ gana: false, nivel: 'normal', seg: 400, por: 'centro' }, HOY);
    expect(j.e.rec.oro).toBeGreaterThan(antes.oro);
    expect(j.duelosConPremio(HOY)).toBe(DUELOS_DIA);
    expect(j.medida('duelo')).toBe(0);
  });

  it('si la otra persona se va apenas empieza, el premio es chico y no gasta los de verdad', () => {
    const j = juego(), entero = j.premioDuelo('linea', HOY);
    const g = j.terminarDuelo({ gana: true, nivel: 'linea', seg: 30, por: 'abandono' }, HOY);
    expect(g.premio.oro!).toBeLessThan(entero.premio.oro! * 0.6);
    expect(g.premio.brasa).toBeUndefined();
    expect([j.duelosConPremio(HOY), j.medida('duelo')]).toEqual([DUELOS_DIA, 0]);
    expect(j.premioDuelo('linea', HOY).premio.brasa).toBe(entero.premio.brasa);
    j.terminarDuelo({ gana: true, nivel: 'linea', seg: 300, por: 'rendicion' }, HOY);
    expect([j.duelosConPremio(HOY), j.medida('duelo'), j.medida('duelo:linea')]).toEqual([DUELOS_DIA - 1, 1, 1]);
  });
});

it('hay de todo para juntar', () => {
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

describe('los grupos', () => {
  it('dos que van al mismo punto desde lados opuestos no se traban', () => {
    const d = new Duelo(5, 'pradera'), c = d.centro(0)!, [x, y] = d.libre(0, c.x + 5, c.y + 5, d.regionDe(c));
    const l = [-0.25, 0.25].map((k) => nace(d, 0, 'espadachina', x + k, y));
    for (const u of l) { u.tarea = { h: 'ir', x, y: y + 4 }; u.via = [[x, y], [x, y + 4]]; u.iv = 0; }
    pasos(d, 6);
    for (const u of l) expect(lejosDe(u, x, y + 4)).toBeLessThan(0.8);
  });

  it('si el lugar ya está ocupado por los suyos, se quedan al lado', () => {
    const d = new Duelo(5, 'pradera'), quieto = nace(d, 0, 'golem', 0.5, 0.5), u = nace(d, 0, 'golem', 3.5, 0.5);
    u.tarea = { h: 'ir', x: 0.5, y: 0.5 }; u.via = [[0.5, 0.5]]; u.iv = 0;
    pasos(d, 6);
    expect(u.tarea.h).toBe('nada');
    expect(lejosDe(u, quieto.x, quieto.y)).toBeLessThan(1);
  });

  it('una obra no deja encerrado a nadie: salen por encima y la terminan de afuera', () => {
    const d = descubierto(new Duelo(5, 'pradera'), 0), [u, v] = aldeanos(d, 0), n = EDIFICIOS_D.casa.lado, c = d.centro(0)!;
    // un patio de dos casillas con casas alrededor, y la última que lo cierra la levanta quien está adentro
    const alrededor = (x: number, y: number) => [[x - n, y - 1], [x - n, y + 1], [x, y - n], [x + 2, y - 1], [x + 2, y + 1]];
    let q: [number, number] | null = null;
    for (let y = c.y0 - 14; y < c.y0 + 16 && !q; y++) for (let x = c.x0 - 14; x < c.x0 + 16 && !q; x++) if (x > n && y > n && [...alrededor(x, y), [x, y + 1]].every(([a, b]) => d.cabe(0, 'casa', a, b))) q = [x, y];
    const [x, y] = q!;
    for (const [a, b] of alrededor(x, y)) listo(d, 0, 'casa', a, b);
    [u, v].forEach((w, i) => { w.x = w.ax = x + 0.5 + i; w.y = w.ay = y + 0.5; w.via = []; w.tarea = { h: 'nada' }; w.cx = w.x; w.cy = w.y; });
    rico(d, 0);
    const antes = d.edificios.length;
    expect(d.ordenar(0, { o: 'levantar', u: [u.id], t: 'casa', x, y: y + 1 })).toBeNull();
    pasos(d, 40);
    expect(d.edificios.length).toBe(antes + 1);
    expect(d.edificios[antes].avance, 'la obra se termina').toBe(1);
    for (const w of [u, v]) expect(lejosDe(w, x + 1, y + 0.5), 'nadie queda en el patio').toBeGreaterThan(1.1);
  });

  it('nadie nace en un hueco sin salida', () => {
    const d = new Duelo(5, 'pradera'), c = d.centro(0)!, reg = d.regionDe(c);
    for (const suelo of d.suelo) {
      suelo.fill(1);
      // un hueco pegado a la Gran Tinaja, y el resto de la tierra del otro lado
      suelo[(c.y0 + 1) * LADO_D + c.x0 - 1] = 0;
      for (let y = c.y0 - 4; y < c.y0 + 8; y++) for (let x = c.x0 + c.d.lado; x < c.x0 + c.d.lado + 8; x++) suelo[y * LADO_D + x] = 0;
    }
    (d as unknown as { revuelto: boolean }).revuelto = true;
    expect(d.libre(0, c.x0 - 0.5, c.y0 + 1.5, reg)[0]).toBeGreaterThan(c.x0 + c.d.lado);
  });

  it.each(MAPA_IDS)('%s: todos llegan adonde los mandan', (id) => {
    const n = azar(MAPA_IDS.indexOf(id) + 1), tipos: UnidadId[] = ['lancero', 'arquera', 'espadachina', 'caballero', 'jinete', 'golem'];
    for (let s = 1; s <= 24; s++) {
      const d = descubierto(new Duelo(s * 7919, id), 0), c = d.centro(0)!, reg = d.regionDe(c), [ex, ey] = CENTROS_D[1];
      const l = Array.from({ length: 16 }, (_, i) => { const [x, y] = d.libre(0, c.x + 1 + n() * 6, c.y + 1 + n() * 6, reg); return nace(d, 0, tipos[Math.floor(n() * (i % 2 ? 6 : 3))], x, y); });
      for (let o = 0; o < 4; o++) {
        let x = 0, y = 0;
        do [x, y] = d.libre(0, n() * LADO_D, n() * LADO_D, reg); while (Math.hypot(x - ex, y - ey) < 16);
        const van = l.filter(() => n() < 0.6);
        d.ordenar(0, { o: 'ir', u: van.map((u) => u.id), x, y });
        for (let i = 0; i < 75 / PASO_D && van.some((u) => u.tarea.h === 'ir'); i++) d.paso();
        expect(van.filter((u) => u.tarea.h === 'ir' && u.vida > 0).map((u) => `${u.t} en ${u.x.toFixed(2)},${u.y.toFixed(2)}`), `${id} ${s} orden ${o}`).toEqual([]);
      }
    }
  });
});

describe('quien ya está parado al lado', () => {
  /** Las casillas pegadas a un cuadrado, y de cada una el medio y las cuatro puntas. */
  const puntas = (x0: number, y0: number, n: number): [number, number][] => {
    const l: [number, number][] = [];
    for (let y = y0 - 1; y <= y0 + n; y++) for (let x = x0 - 1; x <= x0 + n; x++) if (x < x0 || y < y0 || x >= x0 + n || y >= y0 + n) for (const [a, b] of [[0.5, 0.5], [0.03, 0.03], [0.97, 0.03], [0.03, 0.97], [0.97, 0.97]]) l.push([x + a, y + b]);
    return l;
  };
  const libre = (d: Duelo, u: Unidad, [x, y]: [number, number]) => { const [a, b] = d.libre(u.j, x, y, u.reg); return a === x && b === y; };
  const para = (u: Unidad, [x, y]: [number, number]) => { u.x = u.ax = u.cx = x; u.y = u.ay = u.cy = y; };

  it('construye desde cualquier punta de la casilla', () => {
    const n = EDIFICIOS_D.casa.lado, [x0, y0] = hueco(new Duelo(11), 0, 'casa'), mal: string[] = [];
    let vistas = 0;
    for (const p of puntas(x0, y0, n)) {
      const d = new Duelo(11), [u] = aldeanos(d, 0);
      if (!libre(d, u, p)) continue;
      para(u, p); vistas++;
      expect(d.ordenar(0, { o: 'levantar', u: [u.id], t: 'casa', x: x0, y: y0 })).toBeNull();
      pasos(d, EDIFICIOS_D.casa.seg + 10);
      if (!d.tiene(0, 'casa')) mal.push(p.join());
    }
    expect(vistas).toBeGreaterThan(30);
    expect(mal).toEqual([]);
  });

  it('junta desde cualquier punta de la casilla', () => {
    const base = new Duelo(11), c = base.centro(0)!, mal: string[] = [];
    let vistas = 0;
    for (const n of base.nodos.filter((q) => NODOS[q.t].r === 'comida' && !NODOS[q.t].mar && lejosDe(c, q.x, q.y) < 13)) for (const p of puntas(Math.floor(n.x), Math.floor(n.y), 1)) {
      const d = descubierto(new Duelo(11), 0), [u] = aldeanos(d, 0);
      if (!libre(d, u, p)) continue;
      para(u, p); vistas++;
      expect(d.ordenar(0, { o: 'juntar', u: [u.id], n: n.id })).toBeNull();
      pasos(d, 6);
      if (!u.carga) mal.push(p.join());
    }
    expect(vistas).toBeGreaterThan(30);
    expect(mal).toEqual([]);
  });

  it('si lo empujan contra un rincón, da la vuelta', () => {
    const d = new Duelo(11), [u] = aldeanos(d, 0), n = EDIFICIOS_D.casa.lado, c = d.centro(0)!;
    // tres casas que cierran la punta de una casilla, y del otro lado el lugar adonde va
    const casas = (x: number, y: number) => [[x + 1, y + 1 - n], [x + 1 - n, y + 1], [x + 1, y + 1]];
    let q: [number, number] | null = null;
    for (let y = c.y0 - 12; y < c.y0 + 14 && !q; y++) for (let x = c.x0 - 12; x < c.x0 + 14 && !q; x++) if (x > n && y > n && casas(x, y).every(([a, b]) => d.cabe(0, 'casa', a, b)) && libre(d, u, [x + 0.5, y + 0.5]) && libre(d, u, [x + n + 1.5, y + n + 1.5])) q = [x, y];
    const [x, y] = q!, k = n + 1.5;
    for (const [a, b] of casas(x, y)) listo(d, 0, 'casa', a, b);
    para(u, [x + 0.97, y + 0.97]);
    u.tarea = { h: 'ir', x: x + k, y: y + k }; u.via = [[x + k, y + k]]; u.iv = 0;
    pasos(d, 20);
    expect(lejosDe(u, x + k, y + k)).toBeLessThan(0.3);
  });

  it.each(['lancero', 'jinete'] as UnidadId[])('%s: le pega a un edificio desde cualquier punta de la casilla', (t) => {
    const n = EDIFICIOS_D.casa.lado, [x0, y0] = hueco(new Duelo(11), 0, 'casa'), mal: string[] = [];
    let vistas = 0;
    for (const p of puntas(x0, y0, n)) {
      const d = descubierto(new Duelo(11), 0), e = listo(d, 1, 'casa', x0, y0), u = nace(d, 0, t, x0 - 3, y0 - 3);
      if (!libre(d, u, p)) continue;
      para(u, p); vistas++;
      expect(d.ordenar(0, { o: 'atacar', u: [u.id], a: e.id })).toBeNull();
      pasos(d, 6);
      if (e.vida >= e.max) mal.push(p.join());
    }
    expect(vistas).toBeGreaterThan(30);
    expect(mal).toEqual([]);
  });
});
