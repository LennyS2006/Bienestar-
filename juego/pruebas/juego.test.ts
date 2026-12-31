import { readFileSync, readdirSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ADORNOS, EDIFICIOS, OBSTACULOS, TERRENOS } from '../src/datos/edificios';
import { ENCARGOS } from '../src/datos/encargos';
import { MISIONES, REGIONES } from '../src/datos/misiones';
import { CUANTOS, nombreAldea } from '../src/datos/nombres';
import recursos from '../src/datos/recursos.json';
import { DRAGONES, ESPECIES, HEROES, RESECOS, RULETA, TROPAS } from '../src/datos/tropas';
import { COMIDAS_CRIA, Juego, SEMANA, sanear, xpPara } from '../src/nucleo/juego';
import { CORRE, FILAS, LADO, PARCELAS, TODAS, casilla, estadoInicial, parcelaDe } from '../src/nucleo/mundo';
import { Impedimento, RECURSOS, type Pieza, type Recurso } from '../src/nucleo/tipos';
import { azar, corto, duracion } from '../src/nucleo/util';

const T0 = Date.UTC(2026, 11, 30, 12);
let t = T0;
let j: Juego;
const rico = () => { for (const r of RECURSOS) j.e.rec[r] = 1e6; j.e.brasa = 1e5; };
const pasa = (seg: number) => { t += seg * 1000; j.revisar(); };

/** Primer hueco donde cabe algo. */
function hueco(tipo: string): [number, number] {
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (!j.estorba(tipo, x, y)) return [x, y];
  throw new Error(`no hay hueco para ${tipo}`);
}
function pon(tipo: string): Pieza {
  const [x, y] = hueco(tipo);
  const p = j.construir(tipo, x, y);
  if (p.fin) { t = p.fin; j.revisar(); }
  return p;
}
function subirTinaja(n: number) {
  const c = j.e.piezas.find((p) => p.t === 'centro')!;
  while (c.n < n) { rico(); j.mejorar(c.id); t = c.fin!; j.revisar(); }
}

beforeEach(() => { t = T0; j = new Juego(estadoInicial(T0, 12345), () => t); });

describe('mundo inicial', () => {
  it('es igual con la misma semilla y distinto con otra', () => {
    expect(estadoInicial(T0, 7)).toEqual(estadoInicial(T0, 7));
    expect(estadoInicial(T0, 7).piezas).not.toEqual(estadoInicial(T0, 8).piezas);
  });

  it('no encima piezas ni las pone en el agua, con muchas semillas', () => {
    for (let s = 1; s <= 200; s++) {
      const g = new Juego(estadoInicial(T0, s), () => T0);
      const visto = new Set<number>();
      for (const p of g.e.piezas) {
        const [w, h] = g.tam(p);
        for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
          const c = casilla(p.x + a, p.y + b);
          expect(p.x + a).toBeLessThan(LADO);
          expect(p.y + b).toBeLessThan(LADO);
          expect(visto.has(c), `semilla ${s}: ${p.t} encima de algo en ${p.x},${p.y}`).toBe(false);
          visto.add(c);
          expect(g.suelo(p.x + a, p.y + b).startsWith('agua')).toBe(false);
        }
      }
    }
  });

  it('deja sitio para los primeros edificios y hay agua cerca para el embarcadero', () => {
    for (let s = 1; s <= 60; s++) {
      j = new Juego(estadoInicial(T0, s), () => t);
      rico();
      j.e.albaniles = 99;
      // todo lo que permite la primera Gran Tinaja cabe sin despejar ni ampliar
      for (const tipo of ['horno', 'aserradero', 'cuartel', 'mina', 'huerta', 'granero', 'cocina', 'casa', 'choza', 'choza', 'choza', 'barro_fresco', 'barro_fresco']) {
        const [x, y] = hueco(tipo);
        j.e.piezas.push({ id: j.e.siguiente++, t: tipo, x, y, n: 1, desde: t });
        (j as unknown as { grilla: null }).grilla = null;
      }
      let agua = 0;
      for (let y = 24; y < 40; y++) for (let x = 32; x < 40; x++) if (j.suelo(x, y).startsWith('agua')) agua++;
      expect(agua).toBeGreaterThan(20);
    }
  });
});

describe('datos', () => {
  it('todo lo que se coloca tiene dibujo y nombre', () => {
    const piezas = recursos.piezas as Record<string, { nombre: string }>;
    const especial: Record<string, string> = { centro: 'centro_1', muralla: 'muralla_torre', cerca: 'cerca_x' };
    for (const id of [...Object.keys(EDIFICIOS), ...Object.keys(ADORNOS), ...Object.keys(OBSTACULOS)]) expect(piezas[especial[id] ?? id]?.nombre, id).toBeTruthy();
    for (const id of Object.keys(TERRENOS)) expect(piezas[id], id).toBeTruthy();
    for (const id of [...Object.keys(TROPAS), ...Object.keys(RESECOS)]) expect(piezas[id], id).toBeTruthy();
    for (const id of Object.keys(DRAGONES)) for (const f of ['huevo', 'cria', 'adulto']) expect(piezas[`${id}_${f}`]).toBeTruthy();
  });

  it('todo lo que se mueve tiene sus animaciones, y las hojas están en su carpeta', () => {
    const piezas = recursos.piezas as unknown as Record<string, { anim?: Record<string, unknown> }>, hojas = new Set(readdirSync('public/recursos/anim'));
    const tiene = (id: string, ...cuales: string[]) => { for (const a of cuales) { expect(piezas[id]?.anim?.[a], `${id} ${a}`).toBeTruthy(); expect(hojas.has(`${id}_${a}.webp`), `${id}_${a}.webp`).toBe(true); } };
    for (const id of [...Object.keys(TROPAS), ...Object.keys(HEROES)]) tiene(id, 'camina', 'ataca');
    for (const id of Object.keys(RESECOS)) tiene(id, 'camina', 'ataca');
    for (const id of Object.keys(DRAGONES)) { tiene(`${id}_adulto`, 'camina', 'vuelo', 'ataca'); tiene(`${id}_cria`, 'camina', 'vuelo'); }
    for (const id of ['aldeano', 'aldeana', 'gallina', 'cerdito', 'llama', 'armadillo', 'gato', 'carpincho', 'pato', 'velero']) tiene(id, 'camina');
  });

  it('los encargos y las misiones apuntan a cosas que existen', () => {
    for (const q of ENCARGOS) if (q.ir.construir) expect(EDIFICIOS[q.ir.construir] ?? ADORNOS[q.ir.construir], q.id).toBeTruthy();
    expect(new Set(ENCARGOS.map((q) => q.id)).size).toBe(ENCARGOS.length);
    expect(MISIONES).toHaveLength(24);
    expect(REGIONES.map((_, r) => MISIONES.filter((m) => m.region === r).length)).toEqual([4, 4, 4, 4, 4, 4]);
  });

  it('arma nombres con el género correcto', () => {
    expect(nombreAldea([0, 0])).toBe('Ceibo Rojo');
    expect(nombreAldea([1, 0])).toBe('Tinaja Roja');
    for (let a = 0; a < CUANTOS[0]; a++) for (let b = 0; b < CUANTOS[1]; b++) expect(nombreAldea([a, b])).toMatch(/^\S+ \S+$/);
  });

  it('cada tropa tiene un edificio que la entrena', () => {
    const todas = Object.values(EDIFICIOS).flatMap((e) => e.entrena ?? []);
    expect([...todas].sort()).toEqual(Object.keys(TROPAS).sort());
  });
});

describe('construir', () => {
  it('cobra, tarda y termina', () => {
    const antes = { ...j.e.rec };
    const [x, y] = hueco('choza');
    const p = j.construir('choza', x, y);
    expect(j.e.rec.madera).toBe(antes.madera - 30);
    expect(p.obra).toBe('nueva');
    expect(j.hechos('choza')).toHaveLength(1);
    pasa(4);
    expect(p.obra).toBe('nueva');
    pasa(1);
    expect(p.obra).toBeUndefined();
    expect(j.e.cuenta['hecho:choza']).toBe(1);
    expect(j.e.xp).toBeGreaterThan(0);
  });

  it('no deja construir encima, en el agua, fuera de la aldea ni sin recursos', () => {
    rico();
    expect(() => j.construir('choza', 23, 23)).toThrow('Ahí ya hay algo');
    expect(() => j.construir('choza', 10, 20)).toThrow('Esa parcela todavía no es tuya');
    expect(() => j.construir('choza', 39, 39)).toThrow(Impedimento);
    expect(() => j.construir('choza', -1, 0)).toThrow('Eso queda fuera de la isla');
    for (const r of RECURSOS) j.e.rec[r] = 0;
    const [x, y] = hueco('choza');
    expect(() => j.construir('choza', x, y)).toThrow('Te falta madera (30) y barro (20)');
  });

  it('respeta los albañiles, los vecinos y los máximos', () => {
    rico();
    j.construir('aserradero', ...hueco('aserradero'));
    j.construir('cuartel', ...hueco('cuartel'));
    expect(j.porQueNo('choza')).toBe('Todos los albañiles están ocupados');
    pasa(3600);
    expect(j.porQueNo('cuartel')).toMatch(/Ya tienes todos/);
    expect(j.porQueNo('cantera')).toBe('Se desbloquea con la Gran Tinaja en nivel 2');
    // 7 vecinos: huerta 2, aserradero 2, cuartel 2 → queda 1
    expect(j.vecinos() - j.ocupados()).toBe(1);
    expect(j.porQueNo('mina')).toBe('Faltan vecinos: construye una choza o una casa');
  });

  it('un edificio en mejora sigue dando vecinos', () => {
    rico();
    subirTinaja(2);
    const choza = j.e.piezas.find((p) => p.t === 'choza')!;
    const antes = j.vecinos();
    rico();
    j.mejorar(choza.id);
    expect(j.vecinos()).toBe(antes);
    pasa(3600);
    expect(choza.n).toBe(2);
    expect(j.vecinos()).toBeGreaterThan(antes);
  });

  it('nada sube por encima de la Gran Tinaja', () => {
    rico();
    const choza = j.e.piezas.find((p) => p.t === 'choza')!;
    expect(j.porQueNoMejorar(choza)).toBe('Necesita la Gran Tinaja en nivel 2');
  });

  it('mueve edificios pero no árboles, y quita solo adornos', () => {
    rico();
    const huerta = j.e.piezas.find((p) => p.t === 'huerta')!;
    const x0 = huerta.x;
    j.mover(huerta.id, huerta.x + 1, huerta.y + 1);
    expect(huerta.x).toBe(x0 + 1);
    const arbol = j.e.piezas.find((p) => j.esObstaculo(p) && j.abierta(p.x, p.y))!;
    expect(() => j.mover(arbol.id, 0, 0)).toThrow(Impedimento);
    expect(() => j.quitar(huerta.id)).toThrow(Impedimento);
    const farol = pon('farol');
    const n = j.e.piezas.length;
    j.quitar(farol.id);
    expect(j.e.piezas).toHaveLength(n - 1);
  });

  it('despejar da recursos y libera el lugar; lo plantado no es un obstáculo', () => {
    const arbol = j.e.piezas.find((p) => p.t === 'roble' && j.abierta(p.x, p.y))!;
    const antes = j.e.rec.madera;
    j.despejar(arbol.id);
    pasa(5);
    expect(j.e.rec.madera).toBe(antes + 14);
    expect(j.piezaEn(arbol.x, arbol.y)).toBeUndefined();
    rico();
    const plantado = pon('roble');
    expect(j.esObstaculo(plantado)).toBe(false);
    expect(() => j.despejar(plantado.id)).toThrow(Impedimento);
  });
});

describe('economía', () => {
  it('la producción se acumula con el tiempo y para en el tope', () => {
    const h = j.e.piezas.find((p) => p.t === 'huerta')!;
    expect(j.acumulado(h)).toBe(70);
    j.cosechar(h.id);
    expect(j.e.rec.comida).toBe(100);
    pasa(60);
    expect(j.acumulado(h)).toBe(14);
    pasa(86400 * 30);
    expect(j.acumulado(h)).toBe(70);
  });

  it('lo que no cabe en el almacén se queda en el edificio', () => {
    const h = j.e.piezas.find((p) => p.t === 'huerta')!;
    j.e.rec.comida = 480;
    expect(j.cosechar(h.id)).toBe(20);
    expect(j.acumulado(h)).toBeGreaterThanOrEqual(49);
    expect(() => j.cosechar(h.id)).toThrow(/No te cabe más comida/);
  });

  it('el encanto sube el oro de las casas', () => {
    rico();
    const choza = j.e.piezas.find((p) => p.t === 'choza')!;
    const antes = j.tasa(choza);
    for (let i = 0; i < 5; i++) pon('estatua');
    expect(j.tasa(choza)).toBeGreaterThan(antes * 1.4);
  });

  it('si se atrasa el reloj no se rompe nada', () => {
    const h = j.e.piezas.find((p) => p.t === 'huerta')!;
    t -= 86400000;
    expect(j.acumulado(h)).toBe(0);
    j.revisar();
  });

  it('el mercado cambia recursos con pérdida, nunca con ganancia', () => {
    rico();
    subirTinaja(3);
    pon('casona'); pon('casona');
    const m = pon('mercado');
    rico();
    j.mejorar(m.id); t = m.fin!; j.revisar();
    rico();
    j.mejorar(m.id); t = m.fin!; j.revisar();
    for (const a of RECURSOS) for (const b of RECURSOS) if (a !== b) expect(j.cambioMercado(b, a, j.cambioMercado(a, b, 1000))).toBeLessThan(1000);
  });

  it('el regalo diario crece con la racha y vuelve a empezar si se corta', () => {
    expect(j.regaloPendiente('2026-12-30')).toBe(1);
    j.tomarRegalo('2026-12-30');
    expect(j.regaloPendiente('2026-12-30')).toBe(0);
    expect(j.regaloPendiente('2026-12-31')).toBe(2);
    j.tomarRegalo('2026-12-31');
    expect(j.regaloPendiente('2027-01-01')).toBe(3);
    expect(j.regaloPendiente('2027-01-02')).toBe(1);
    for (let d = 1; d <= 5; d++) j.tomarRegalo(`2027-01-0${d}`);
    expect(j.e.racha).toBe(0);
    expect(j.regaloPendiente('2027-01-06')).toBe(1);
  });
});

describe('partidas de la isla chica', () => {
  const vieja = () => JSON.parse(readFileSync(new URL('./datos/partida_v1.json', import.meta.url), 'utf8'));

  it('pasan a la isla grande sin perder ni mover nada de lugar', () => {
    const antes = vieja(), e = sanear(vieja())!, g = new Juego(e, () => t);
    expect([antes.version, e.version]).toEqual([1, 2]);
    // cada pieza sigue ahí, sobre el mismo suelo, con el mismo nivel y la misma obra
    for (const p of antes.piezas) {
      const q = g.pieza(p.id)!;
      expect(q).toEqual({ ...p, x: p.x + CORRE, y: p.y + CORRE });
      const [w, h] = g.tam(q);
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) expect(e.suelo[casilla(q.x + a, q.y + b)]).toBe(antes.suelo[(p.y + b) * 32 + p.x + a]);
    }
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      expect(e.suelo[casilla(x + CORRE, y + CORRE)]).toBe(antes.suelo[y * 32 + x]);
      expect(g.abierta(x + CORRE, y + CORRE)).toBe(((antes.parcelas >> (Math.floor(y / 8) * 4 + Math.floor(x / 8))) & 1) === 1);
    }
    for (const k of ['rec', 'tropas', 'estrellas', 'brasa', 'xp', 'nombre', 'semilla'] as const) expect(e[k]).toEqual(antes[k]);
  });

  it('la tierra nueva no pisa nada, y se sigue jugando', () => {
    const e = sanear(vieja())!, g = new Juego(e, () => t), ids = new Set(e.piezas.map((p) => p.id));
    expect(ids.size).toBe(e.piezas.length);
    expect(Math.max(...ids)).toBeLessThan(e.siguiente);
    const usadas = new Set<number>();
    for (const p of e.piezas) {
      const [w, h] = g.tam(p);
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const c = casilla(p.x + a, p.y + b); expect(usadas.has(c), `${p.t} ${p.x},${p.y}`).toBe(false); usadas.add(c); }
    }
    expect(e.piezas.filter((p) => p.x < CORRE || p.y < CORRE).length).toBeGreaterThan(60);
    expect(e.cuenta.crecio).toBe(1);
    // guardar y volver a abrir ya no cambia nada
    expect(sanear(JSON.parse(JSON.stringify(e)))).toEqual(e);
    for (const r of RECURSOS) e.rec[r] = 90000;
    g.ampliar(parcelaDe(8, 16));
    expect(g.abierta(8, 16)).toBe(true);
  });

  it('una partida rota no se convierte en otra cosa', () => {
    expect(sanear({ ...vieja(), suelo: 'aaa' })).toBeNull();
    expect(sanear({ ...vieja(), version: 3 })).toBeNull();
    expect(sanear({ ...vieja(), piezas: [] })).toBeNull();
    const rara = sanear({ ...vieja(), piezas: [...vieja().piezas, { id: 'x', t: 'roble', x: 'a', y: 3, n: 1 }, { id: 9001, t: 'roble', x: 40, y: 3, n: 1 }] })!;
    expect(rara.piezas.some((p) => typeof p.x !== 'number' || p.id === 9001)).toBe(false);
  });
});

describe('parcelas y suelo', () => {
  it('abre solo parcelas vecinas y sube el precio', () => {
    rico();
    expect(j.porQueNoAmpliar(0)).toBe('Primero abre una parcela vecina');
    const antes = j.costoParcela().costo.oro!;
    // en cada tierra aparece algo distinto, y se queda quien la abre
    const i = parcelaDe(8, 16), [rec] = Object.keys(j.hallazgo(i)) as Recurso[];
    j.e.rec[rec] = 0;
    j.ampliar(i);
    expect(j.abierta(8, 16)).toBe(true);
    expect(j.e.rec[rec]).toBeGreaterThan(0);
    expect(j.costoParcela().costo.oro!).toBeGreaterThan(antes);
  });

  it('se pueden abrir todas, y ninguna es puro mar', () => {
    subirTinaja(4);
    for (let v = 0; v < PARCELAS - 4; v++) { rico(); j.ampliar([...Array(PARCELAS).keys()].find((i) => j.parcelaVecina(i))!); }
    expect(j.e.parcelas).toBe(TODAS);
    for (let i = 0; i < PARCELAS; i++) {
      let tierra = 0;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (!j.suelo((i % FILAS) * 8 + x, Math.floor(i / FILAS) * 8 + y).startsWith('agua')) tierra++;
      expect(tierra, `parcela ${i}`).toBeGreaterThan(7);
    }
    rico();
    pon('embarcadero');
    expect(j.boteListo()).toBe(true);
    expect(() => j.abrirBote()).toThrow(/almacenes llenos/);
    expect(j.boteListo()).toBe(true);
    for (const r of RECURSOS) j.e.rec[r] = 0;
    const c = j.abrirBote();
    expect(Object.keys(c).length).toBeGreaterThan(1);
    expect(j.boteListo()).toBe(false);
  });

  it('pinta el suelo', () => {
    j.pintar('camino', 17, 17);
    expect(j.suelo(17, 17)).toBe('camino');
    expect(j.e.suelo).toHaveLength(LADO * LADO);
    expect(() => j.pintar('camino', 0, 0)).toThrow(Impedimento);
  });
});

describe('tropas', () => {
  it('se entrenan en fila y ocupan lugar', () => {
    rico();
    const c = pon('cuartel');
    rico();
    for (let i = 0; i < 10; i++) j.entrenar(c.id, 'lancero');
    expect(j.porQueNoEntrenar(c, 'lancero')).toBe('No hay lugar para más tropas: mejora el cuartel o la cocina');
    pasa(8);
    expect(j.e.tropas.lancero).toBe(1);
    pasa(72);
    expect(j.e.tropas.lancero).toBe(10);
    expect(c.cola).toBeUndefined();
    expect(j.e.cuenta['entrena:lancero']).toBe(10);
  });

  it('la fragua sube el nivel hasta donde permite', () => {
    subirTinaja(2);
    rico();
    pon('casa');
    const f = pon('fragua');
    rico();
    j.mejorarTropa('lancero');
    j.mejorarTropa('lancero');
    expect(j.nivelTropa('lancero')).toBe(3);
    expect(j.porQueNoFragua('lancero')).toBe('Mejora la fragua a nivel 2');
    expect(f.n).toBe(1);
  });
});

describe('dragones', () => {
  it('huevo → cría → adulto → nivel 5, y hasta 7 con la Gran Tinaja al máximo', () => {
    rico();
    pon('horno');
    j.e.huevos.hornalla = 2;
    const d = j.incubar('hornalla');
    expect(j.porQueNoIncubar('hornalla')).toBe('El horno está ocupado');
    pasa(DRAGONES.hornalla.incuba);
    expect(d.fase).toBe('cria');
    for (let i = 0; i < COMIDAS_CRIA; i++) { rico(); t = Math.max(t, d.hambre!); j.alimentar(d.id); }
    expect(d.fase).toBe('adulto');
    expect(j.dragonesListos()).toHaveLength(1);
    for (let i = 0; i < 20; i++) { rico(); t = Math.max(t, d.hambre!); j.alimentar(d.id); }
    expect(d.nivel).toBe(5);
    expect(j.porQueNoAlimentar(d)).toBe('Para crecer más necesita la Gran Tinaja en nivel 4');
    subirTinaja(5);
    for (let i = 0; i < 20; i++) { rico(); t = Math.max(t, d.hambre!); if (!j.porQueNoAlimentar(d)) j.alimentar(d.id); }
    expect(d.nivel).toBe(7);
    expect(j.porQueNoAlimentar(d)).toBe('Ya no puede crecer más');
  });
});

describe('ruleta de la tienda', () => {
  it('se gira apenas se empieza, y después una vez por semana', () => {
    expect(j.giroListo()).toBe(true);
    const r = j.girar();
    expect(RULETA[r.casillero]).toBe(r.especie);
    expect(j.e.dragones).toEqual([r.d]);
    expect(r.d).toMatchObject({ especie: r.especie, fase: 'cria', nivel: 1 });
    expect(j.giroListo()).toBe(false);
    expect(j.proximoGiro()).toBe(T0 + SEMANA);
    expect(() => j.girar()).toThrow(Impedimento);
    t = T0 + SEMANA - 1000;
    expect(() => j.girar()).toThrow('una vez por semana');
    t = T0 + SEMANA;
    expect(j.girar().d).not.toBeNull();
    expect(j.e.dragones).toHaveLength(2);
    expect(new Set(j.e.dragones.map((d) => d.id)).size).toBe(2);
  });

  it('el dragón que toca se cría como cualquiera, sin horno', () => {
    const d = j.girar().d!;
    for (let i = 0; i < COMIDAS_CRIA; i++) { rico(); t = Math.max(t, d.hambre!); j.alimentar(d.id); }
    expect(d.fase).toBe('adulto');
    expect(j.dragonesListos()).toEqual([d]);
  });

  it('cerrar el juego en medio del giro no cambia lo que toca', () => {
    const antes = structuredClone(j.e), r = j.girar();
    t += 5000;
    expect(new Juego(antes, () => t).girar().especie).toBe(r.especie);
  });

  it('si no hay lugar en la aldea queda el huevo', () => {
    for (let i = 0; j.e.dragones.length < j.lugarDragones(); i++) j.e.dragones.push({ id: 90000 + i, especie: 'hornalla', fase: 'adulto', comidas: 0, nivel: 1 });
    const n = j.e.dragones.length, r = j.girar();
    expect(r.d).toBeNull();
    expect(j.e.dragones).toHaveLength(n);
    expect(j.e.huevos[r.especie]).toBe(1);
  });

  it('todos los casilleros tienen la misma suerte y no hay dos iguales juntos', () => {
    const veces = RULETA.map(() => 0), N = 12000;
    for (let i = 0; i < N; i++) { const q = new Juego({ ...j.e, semilla: 1000 + i * 7919, dragones: [], cuenta: { ruleta: i % 5 }, ruleta: 0 }, () => t); veces[q.girar().casillero]++; }
    for (const v of veces) expect(Math.abs(v / N - 1 / RULETA.length)).toBeLessThan(0.012);
    RULETA.forEach((e, i) => expect(e).not.toBe(RULETA[(i + 1) % RULETA.length]));
    expect(new Set(RULETA)).toEqual(new Set(ESPECIES.filter((e) => !DRAGONES[e].mezcla)));
  });

  it('en semanas seguidas van tocando especies distintas', () => {
    const l = new Set<string>();
    for (let i = 0; i < 20; i++) { l.add(j.girar().especie); j.e.dragones = []; t += SEMANA; }
    expect(l.size).toBeGreaterThan(3);
  });

  it('con el reloj cambiado nunca se espera más de una semana', () => {
    t = T0 + 400 * 86400000;
    j.girar();
    t = T0;
    expect(j.giroListo()).toBe(false);
    expect(j.proximoGiro()).toBe(T0 + SEMANA);
    t = T0 + SEMANA;
    expect(j.giroListo()).toBe(true);
  });

  it('por brasas se compran recursos, si caben en el almacén', () => {
    for (const r of RECURSOS) {
      j.e.rec[r] = 0; j.e.brasa = 100;
      const n = j.oferta(r), p = j.precioOferta();
      expect(j.comprar(r)).toEqual({ [r]: n });
      expect([j.e.rec[r], j.e.brasa]).toEqual([n, 100 - p]);
      j.e.rec[r] = j.guarda() - n + 1;
      expect(() => j.comprar(r)).toThrow('No te cabe');
      expect(j.e.brasa).toBe(100 - p);
    }
    j.e.rec.oro = 0; j.e.brasa = j.precioOferta() - 1;
    expect(() => j.comprar('oro')).toThrow(Impedimento);
    expect(j.e.rec.oro).toBe(0);
  });

  it('una partida de antes de la ruleta puede girar enseguida', () => {
    const e = JSON.parse(JSON.stringify(j.e));
    delete e.ruleta;
    const s = sanear(e)!;
    expect(s.ruleta).toBe(0);
    expect(new Juego(s, () => t).giroListo()).toBe(true);
  });
});

describe('batallas y premios', () => {
  it('la primera victoria da todo; repetir da menos y sin huevos', () => {
    j.e.estrellas = { 'llano-1': 1, 'llano-2': 1, 'llano-3': 1 };
    j.e.tropas.lancero = 5;
    const r = { mision: 'llano-4', gana: true, estrellas: 2, caidos: { lancero: 2 }, dragones: [] };
    const a = j.terminarBatalla(r);
    expect(a.primera).toBe(true);
    expect(a.huevo).toBe('nenufaria');
    expect(a.premio.oro).toBe(220);
    expect(j.e.tropas.lancero).toBe(3);
    const b = j.terminarBatalla({ ...r, caidos: {} });
    expect(b.huevo).toBeUndefined();
    expect(b.premio.brasa).toBeUndefined();
    expect(b.premio.oro!).toBeLessThan(a.premio.oro!);
    expect(j.e.estrellas['llano-4']).toBe(2);
  });

  it('las misiones se abren en orden', () => {
    expect(j.disponible('llano-1')).toBe(true);
    expect(j.disponible('llano-2')).toBe(false);
    expect(j.disponible('honda-1')).toBe(false);
    for (const m of MISIONES) { expect(j.disponible(m.id)).toBe(true); j.e.estrellas[m.id] = 1; }
    expect(j.disponible('honda-1')).toBe(true);
  });

  it('perder una defensa quita un poco y nunca edificios', () => {
    const n = j.e.piezas.length;
    j.e.rec.oro = 100;
    j.terminarBatalla({ mision: 'defensa', gana: false, estrellas: 0, caidos: {}, dragones: [] });
    expect(j.e.rec.oro).toBe(92);
    expect(j.e.piezas).toHaveLength(n);
    expect(j.e.proximaGrieta).toBeGreaterThan(t);
  });
});

describe('encargos', () => {
  it('muestra tres a la vez, avisa y paga', () => {
    const avisados: string[] = [];
    j.avisos.en('encargo', (q) => avisados.push(q.id));
    expect(j.encargosActivos().map((q) => q.id)).toEqual(['cosecha', 'choza', 'barro']);
    expect(() => j.cobrarEncargo('cosecha')).toThrow(Impedimento);
    j.cosechar(j.e.piezas.find((p) => p.t === 'huerta')!.id);
    expect(avisados).toEqual(['cosecha']);
    const antes = j.e.rec.madera;
    j.cobrarEncargo('cosecha');
    expect(j.e.rec.madera).toBe(antes + 40);
    expect(j.encargosActivos().map((q) => q.id)).toEqual(['choza', 'barro', 'horno']);
  });
});

describe('guardado', () => {
  it('sanea lo que se carga y rechaza lo que no sirve', () => {
    expect(sanear(null)).toBeNull();
    expect(sanear({ version: 1 })).toBeNull();
    expect(sanear({ ...estadoInicial(T0, 3), version: 99 })).toBeNull();
    const e = JSON.parse(JSON.stringify(j.e));
    expect(sanear(structuredClone(e))).toEqual(e);
    e.rec.oro = 'mucho';
    e.brasa = -5;
    e.piezas.push({ id: 9999, t: 'castillo_ajeno', x: 1, y: 1, n: 1 });
    delete e.tropas;
    const s = sanear(e)!;
    expect(s.rec.oro).toBe(0);
    expect(s.brasa).toBe(0);
    expect(s.piezas.some((p) => p.t === 'castillo_ajeno')).toBe(false);
    expect(s.tropas).toEqual({});
  });
});

describe('utilidades', () => {
  it('escribe números y tiempos cortos', () => {
    expect(corto(9999)).toBe('9999');
    expect(corto(12500)).toBe('12,5 k');
    expect(corto(20000)).toBe('20 k');
    expect(duracion(45)).toBe('45 s');
    expect(duracion(90)).toBe('1 min 30 s');
    expect(duracion(3725)).toBe('1 h 2 min');
    expect(duracion(7200)).toBe('2 h');
    expect(duracion(86400)).toBe('1 d');
    expect(duracion(7 * 86400 - 60)).toBe('6 d 23 h');
  });
  it('el azar es parejo y repetible', () => {
    const a = azar(5), b = azar(5);
    let s = 0;
    for (let i = 0; i < 5000; i++) { const v = a(); expect(v).toBe(b()); s += v; }
    expect(s / 5000).toBeCloseTo(0.5, 1);
  });
  it('los niveles piden cada vez más experiencia', () => {
    for (let n = 1; n < 40; n++) expect(xpPara(n + 1) - xpPara(n)).toBeGreaterThan(n > 1 ? xpPara(n) - xpPara(n - 1) : 0);
  });
});
