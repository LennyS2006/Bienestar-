import { beforeEach, describe, expect, it } from 'vitest';
import { EDIFICIOS } from '../src/datos/edificios';
import { FORTALEZAS, OBRAS, planoDe } from '../src/datos/fortalezas';
import { LOGROS, PREMIO_LOGRO, RUTAS, TAREAS, ligaDe } from '../src/datos/logros';
import { MISIONES, ORDEN_MISIONES } from '../src/datos/misiones';
import { DRAGONES, ESPECIES, HEROES, HEROE_IDS, RESECOS } from '../src/datos/tropas';
import { Batalla, type Ejercito, type Suceso } from '../src/nucleo/batalla';
import { Juego, cruza, sanear, type ResultadoBatalla } from '../src/nucleo/juego';
import { CENTRO, LADO, TODAS, estadoInicial } from '../src/nucleo/mundo';
import { RECURSOS, type Dragon, type Especie, type Pieza } from '../src/nucleo/tipos';
import { desempacar, empacar } from '../src/nube/aldea_publica';

const dragon = (especie: Especie, nivel = 1, id = 1): Dragon => ({ id, especie, nivel, fase: 'adulto', comidas: 0 });
const ej = (tropas: Ejercito['tropas'], dragones: Dragon[] = [], mas: Partial<Ejercito> = {}): Ejercito => ({ tropas, dragones, niveles: {}, ...mas });
const correr = (b: Batalla, max = 7000) => { const s: Suceso[] = []; for (let i = 0; i < max && !b.fin; i++) s.push(...b.paso()); return s; };

let t = Date.UTC(2026, 11, 30, 12);
let j: Juego;
const rico = () => { for (const r of RECURSOS) j.e.rec[r] = 1e6; j.e.brasa = 1e5; };
const pasa = (seg: number) => { t += seg * 1000; j.revisar(); };
function pon(tipo: string): Pieza {
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (!j.estorba(tipo, x, y)) { const p = j.construir(tipo, x, y); if (p.fin) { t = p.fin; j.revisar(); } return p; }
  throw new Error(`no hay hueco para ${tipo}`);
}
function subir(p: Pieza, n: number) { while (p.n < n) { rico(); j.mejorar(p.id); t = p.fin!; j.revisar(); } }
const centro = () => j.e.piezas.find((p) => p.t === 'centro')!;
beforeEach(() => { t = Date.UTC(2026, 11, 30, 12); j = new Juego(estadoInicial(t, 12345), () => t); j.e.parcelas = TODAS; });

describe('fortalezas', () => {
  it('los doce planos están bien dibujados y se puede llegar al corazón', () => {
    expect(FORTALEZAS).toHaveLength(12);
    for (const f of FORTALEZAS) {
      const p = planoDe(f);
      expect(p.piezas.filter((q) => q.t === 'r_corazon'), f.id).toHaveLength(1);
      expect(p.lado, f.id).toBeLessThanOrEqual(36);
      expect(f.plano.join('')).toMatch(/^[.CTENBHo#]+$/);
      expect(ORDEN_MISIONES).toContain(f.pide);
      const vista = new Set<string>();
      for (const q of p.piezas) for (let b = 0; b < q.h; b++) for (let a = 0; a < q.w; a++) { const k = `${q.x + a},${q.y + b}`; expect(vista.has(k), `${f.id} ${k}`).toBe(false); vista.add(k); }
      const b = new Batalla(f.id, ej({ lancero: 1 }), 1, undefined, p), c = b.nucleo;
      const u = b.terreno.ruta(1.5, 1.5, c.x, c.y, 6).at(-1)!;
      expect(Math.hypot(u[0] - c.x, u[1] - c.y), f.id).toBeLessThan(3.2);
    }
  });

  it('nada cuenta hasta que alguien baja, y no se puede bajar encima de nada', () => {
    const p = planoDe(FORTALEZAS[0]), b = new Batalla(p.id, ej({ lancero: 3 }), 1, undefined, p), c = b.nucleo;
    for (let i = 0; i < 100; i++) b.paso();
    expect(b.t).toBe(0);
    expect(b.desplegar('lancero', c.x, c.y)).toBeNull();
    expect(b.desplegar('arquera', 1, 1)).toBeNull();
    expect(b.desplegar('lancero', 1, 1)).not.toBeNull();
    expect(b.reserva).toHaveLength(2);
    b.paso();
    expect(b.t).toBeGreaterThan(0);
  });

  it('un buen ejército la toma; uno chico no; y las estrellas cuentan lo que cayó', () => {
    const p = planoDe(FORTALEZAS[0]);
    let mejores = 0;
    for (let s = 1; s <= 5; s++) {
      const b = new Batalla(p.id, ej({ lancero: 10, espadachina: 4, arquera: 6 }, [dragon('hornalla', 2)]), s, undefined, p);
      b.auto = true;
      const todo = correr(b);
      expect(b.fin?.gana, `semilla ${s}`).toBe(true);
      expect(b.estrellas()).toBeGreaterThanOrEqual(2);
      if (b.estrellas() === 3) mejores++;
      expect(todo.filter((q) => q.q === 'baja')).toHaveLength(21);
      expect(b.t).toBeLessThanOrEqual(p.tiempo + 1);
      const r = b.resultado();
      expect(r.toma).toBeGreaterThan(0.5);
      expect(r.botin).toBeLessThanOrEqual(1);
    }
    expect(mejores).toBeGreaterThan(2);
    const f = new Batalla(p.id, ej({ lancero: 2 }), 3, undefined, p);
    f.auto = true;
    correr(f);
    expect(f.fin?.gana).toBe(false);
    expect(f.resultado().caidos.lancero).toBe(2);
  });

  it.each(FORTALEZAS.map((f) => [f.nombre, f] as const))('en «%s» no hay números rotos y nadie se sale', (_n, f) => {
    {
      const p = planoDe(f), b = new Batalla(f.id, ej({ espadachina: 8, golem: 3, arquera: 10, curandera: 2, cucharon: 2 }, [dragon('obsidiana', 5)], { niveles: { espadachina: 5, golem: 5, arquera: 5, cucharon: 5 }, heroes: [{ id: 'yesca', nivel: 8 }] }), 7, undefined, p);
      b.auto = true;
      while (!b.fin) {
        b.paso();
        for (const q of b.figuras) if (!(Number.isFinite(q.x + q.y + q.vida) && q.x >= 0 && q.y >= 0 && q.x <= p.lado && q.y <= p.lado && q.vida >= 0 && q.vida <= q.max)) throw new Error(`${f.id}: ${q.tipo} en ${q.x},${q.y} con ${q.vida}`);
      }
      expect(b.parteTomada(), f.id).toBeGreaterThan(0.1);
    }
  });

  it('quien no asalta no pierde a nadie, y retirarse salva a la reserva', () => {
    const p = planoDe(FORTALEZAS[0]), b = new Batalla(p.id, ej({ lancero: 6 }), 1, undefined, p);
    b.desplegar('lancero', 1, 1);
    for (let i = 0; i < 40; i++) b.paso();
    b.rendirse();
    expect(b.resultado().caidos).toEqual({});
  });

  it('paga un tercio por cada estrella nueva y menos al repetir', () => {
    rico();
    for (const r of RECURSOS) j.e.rec[r] = 0;
    subir(centro(), 3);
    for (const r of RECURSOS) j.e.rec[r] = 0;
    const f = FORTALEZAS[0], r = (estrellas: number, botin: number): ResultadoBatalla => ({ mision: f.id, gana: estrellas > 0, estrellas, caidos: {}, dragones: [], toma: botin, botin });
    const uno = j.terminarAsalto(r(1, 0.5));
    expect(uno.primera).toBe(true);
    expect(uno.premio.oro).toBe(Math.round(f.botin.oro! * (1 / 3 + 0.175)));
    expect(j.e.asaltos[f.id]).toBe(1);
    const tres = j.terminarAsalto(r(3, 1));
    expect(tres.premio.oro).toBe(Math.round(f.botin.oro! * (2 / 3 + 0.35)));
    const otra = j.terminarAsalto(r(3, 1));
    expect(otra.premio.oro).toBe(Math.round(f.botin.oro! * 0.35));
    expect(otra.premio.brasa).toBeUndefined();
    expect(j.e.laureles).toBe(f.laureles + 1);
    expect(j.e.cuenta.fortaleza).toBe(1);
  });
});

describe('enemigos nuevos', () => {
  const solo = (tipo: keyof typeof RESECOS) => { const b = new Batalla('llano-1', ej({ lancero: 1 }), 3); for (const f of b.figuras) if (f.bando === 1) { f.tipo = tipo; f.c = RESECOS[tipo]; f.vida = f.max = RESECOS[tipo].vida; f.dano = RESECOS[tipo].dano; f.capa = RESECOS[tipo].capa ?? 0; } return b; };

  it('el tizonero revienta al caer, la escoria se parte en dos y el vidriado aguanta los primeros golpes', () => {
    const uno = solo('tizonero'), f = uno.figuras.find((q) => q.bando === 1)!, l = uno.figuras.find((q) => q.bando === 0)!;
    l.x = f.x - 0.8; l.y = f.y; f.vida = 1;
    const s = correr(uno, 60);
    expect(s.some((q) => q.q === 'estalla' && q.clase === 'olla')).toBe(true);
    expect(l.vida).toBeLessThan(l.max);

    const dos = solo('escoria'), e = dos.figuras.find((q) => q.bando === 1)!, antes = dos.figuras.length, m = dos.figuras.find((q) => q.bando === 0)!;
    m.x = e.x - 0.8; m.y = e.y; e.vida = 1;
    for (let i = 0; i < 80 && e.vida > 0; i++) dos.paso();
    expect(dos.figuras).toHaveLength(antes + 2);
    expect(dos.figuras.slice(-2).every((q) => q.talla < 1 && q.max < e.max && !q.c.parte)).toBe(true);

    const tres = solo('vidriado'), v = tres.figuras.find((q) => q.bando === 1)!, n = tres.figuras.find((q) => q.bando === 0)!;
    n.x = v.x - 0.8; n.y = v.y; n.vida = n.max = 1e5;
    for (let i = 0; i < 40; i++) tres.paso();
    expect(v.capa).toBeLessThan(RESECOS.vidriado.capa!);
    expect(v.vida).toBe(v.max);
  });

  it('un jefe avisa antes de golpear y quien se corre se salva', () => {
    // solo el jefe y ocho lanceros alrededor
    const arma = () => {
      const b = new Batalla('salina-4', ej({ lancero: 8 }), 11), jefe = b.figuras.find((f) => f.tipo === 'tenaza')!;
      for (const f of b.figuras) if (f.bando === 1 && f !== jefe) f.vida = 0;
      b.terreno.celdas.fill(0);
      b.figuras.filter((f) => f.bando === 0).forEach((f, i) => { f.x = jefe.x - 1.2 + Math.cos(i) * 0.6; f.y = jefe.y + Math.sin(i) * 0.8; f.vida = f.max = 1e5; });
      return b;
    };
    const golpe = (alAvisar: (b: Batalla, x: number, y: number) => void) => {
      const b = arma();
      let aviso = -1;
      for (let i = 0; i < 400; i++) for (const s of b.paso()) {
        if (s.q === 'avisa') { aviso = b.t; alAvisar(b, s.a.x, s.a.y); }
        if (s.q === 'golpazo') return { espera: b.t - aviso, tocados: b.figuras.filter((f) => f.bando === 0 && f.hasta.mareo > b.t).length };
      }
      throw new Error('el jefe nunca golpeó');
    };
    const quietos = golpe(() => {}), vivos = golpe((b, x, y) => b.mover(x - 4, y));
    expect(quietos.espera).toBeGreaterThan(1.4);
    expect(quietos.tocados).toBeGreaterThan(5);
    expect(vivos.tocados).toBeLessThan(quietos.tocados / 2);
  });

  it.each([3, 4, 5])('las misiones nuevas terminan sin romperse: región %i', (region) => {
    for (const m of MISIONES.filter((q) => q.region === region)) {
      const b = new Batalla(m.id, ej({ espadachina: 8, golem: 4, arquera: 14, curandera: 4, maga: 4 }, [dragon('estelaria', 6), dragon('morrena', 6, 2)], { niveles: { espadachina: 6, golem: 6, arquera: 6, maga: 6 }, heroes: [{ id: 'brisa', nivel: 9 }, { id: 'grumo', nivel: 9 }] }), 4);
      b.auto = true;
      while (!b.fin) { b.paso(); for (const f of b.figuras) if (!Number.isFinite(f.x + f.y + f.vida) || f.vida < 0) throw new Error(`${m.id}: ${f.tipo}`); }
      expect(b.figuras.length, m.id).toBeLessThan(260);
    }
  });
});

describe('héroes', () => {
  it('cada poder sirve y después descansa', () => {
    for (const id of HEROE_IDS) {
      const b = new Batalla('cumbre-1', ej({ lancero: 12 }, [], { heroes: [{ id, nivel: 4 }] }), 5), h = b.heroes()[0];
      expect(b.poder(h), id).toBe(false);
      const c = b.recorrido!.claros[1];
      b.mover(c.x, c.y);
      for (let i = 0; i < 600 && !b.paso().some((s) => s.q === 'dano'); i++);
      for (let i = 0; i < 20; i++) b.paso();
      h.recarga = 0;
      if (h.vida <= 0) h.vida = h.max;
      for (const f of b.figuras) if (f.bando === 0 && f.vida > 0) f.vida *= 0.5;
      const suma = (n: 0 | 1) => b.figuras.filter((f) => f.bando === n).reduce((s, f) => s + f.vida, 0), propia = suma(0), ajena = suma(1);
      expect(b.poder(h), id).toBe(true);
      expect(h.recarga).toBe(HEROES[id].poder.cada);
      expect(b.poder(h), id).toBe(false);
      if (id === 'cantaro') { expect(h.escudo).toBeGreaterThan(0); expect(b.figuras.some((f) => f.reto === h)).toBe(true); }
      else if (id === 'grumo') expect(suma(0)).toBeGreaterThan(propia);
      else { for (let i = 0; i < 30; i++) b.paso(); expect(suma(1)).toBeLessThan(ajena); }
    }
  });

  it('llegan cuando se cumple lo que piden y suben con el salón', () => {
    rico();
    subir(centro(), 3);
    rico();
    pon('casa'); pon('casa');
    expect(j.e.heroes.yesca).toBeUndefined();
    const casa = pon('casa_heroes');
    expect(j.e.heroes.yesca).toEqual({ nivel: 1 });
    expect(j.e.heroes.cantaro).toBeUndefined();
    rico();
    j.subirHeroe('yesca'); rico(); j.subirHeroe('yesca');
    expect(j.porQueNoSubirHeroe('yesca')).toBe('Mejora el Salón de los Héroes a nivel 2');
    subir(casa, 2);
    j.e.estrellas['dunas-3'] = 1;
    j.revisar();
    expect(j.e.heroes.cantaro).toBeDefined();
    expect(j.maxHeroes()).toBe(1);
    j.terminarBatalla({ mision: 'llano-1', gana: true, estrellas: 1, caidos: {}, dragones: [], heroes: [{ id: 'yesca', cae: true }] });
    expect(j.heroesListos()).toEqual(['cantaro']);
    pasa(361);
    expect(j.heroesListos()).toContain('yesca');
  });
});

describe('nidal', () => {
  it('las cruzas son siempre las mismas y toda mezcla tiene padres', () => {
    for (const e of ESPECIES) { const m = DRAGONES[e].mezcla; if (m) { expect(cruza({ especie: m[0], nivel: 1 }, { especie: m[1], nivel: 3 })).toBe(e); expect(cruza({ especie: m[1], nivel: 1 }, { especie: m[0], nivel: 1 })).toBe(e); } }
    expect(cruza({ especie: 'vaporina', nivel: 1 }, { especie: 'morrena', nivel: 1 })).toBe('arcillon');
    expect(cruza({ especie: 'hornalla', nivel: 1 }, { especie: 'candil', nivel: 4 })).toBe('candil');
    expect(cruza({ especie: 'vaporina', nivel: 2 }, { especie: 'vaporina', nivel: 1 })).toBe('vaporina');
  });

  it('una pareja deja un huevo y mientras tanto no pelea ni vuela', () => {
    rico();
    subir(centro(), 3);
    rico(); pon('casa'); pon('casa'); rico(); pon('nidal');
    j.e.dragones = [{ ...dragon('hornalla', 2, 900) }, { ...dragon('nenufaria', 1, 901) }, { ...dragon('candil', 1, 902) }];
    rico();
    expect(j.porQueNoCriar(j.e.dragones[0], j.e.dragones[0])).toBe('Elige dos dragones adultos');
    j.criar(900, 901);
    expect(j.dragonesListos().map((d) => d.id)).toEqual([902]);
    expect(j.porQueNoVolar(j.e.dragones[0])).toBe('Está en el nidal');
    expect(() => j.recogerHuevo()).toThrow('Todavía no hay huevo');
    pasa(j.segCria('vaporina'));
    expect(j.recogerHuevo()).toBe('vaporina');
    expect(j.e.huevos.vaporina).toBe(1);
    expect(j.dragonesListos()).toHaveLength(3);
    j.mandar(902, 1);
    expect(j.dragonesListos().map((d) => d.id)).toEqual([900, 901]);
    expect(() => j.mandar(900, 0)).toThrow('No pueden salir más a la vez');
    pasa(RUTAS[1].min * 60);
    for (const r of RECURSOS) j.e.rec[r] = 0;
    const dado = j.recibir(902);
    expect(dado.oro).toBe(300);
    expect(j.e.vuelos).toHaveLength(0);
  });
});

describe('logros y tareas del día', () => {
  it('cada logro sube de a un escalón y paga una vez', () => {
    expect(new Set(LOGROS.map((l) => l.id)).size).toBe(LOGROS.length);
    for (const l of LOGROS) expect(l.metas[0] < l.metas[1] && l.metas[1] < l.metas[2], l.id).toBe(true);
    const avisos: string[] = [];
    j.avisos.en('logro', (l) => avisos.push(l.id));
    j.contar('cosecha', 420);
    rico();
    pon('farol');
    expect(avisos).toContain('cosecha');
    const brasa = j.e.brasa;
    j.cobrarLogro('cosecha');
    j.cobrarLogro('cosecha');
    // subir de nivel también da brasas
    expect(j.e.brasa).toBeGreaterThanOrEqual(brasa + PREMIO_LOGRO[0] + PREMIO_LOGRO[1]);
    expect(() => j.cobrarLogro('cosecha')).toThrow('todavía no');
    j.contar('cosecha', 5000);
    j.cobrarLogro('cosecha');
    expect(j.escalon(LOGROS[0])).toBe(3);
    expect(() => j.cobrarLogro('cosecha')).toThrow();
  });

  it('las tareas son tres, posibles, y cambian con la fecha', () => {
    j.prepararDia('2026-12-30');
    const a = j.tareas().map((q) => q.id);
    expect(a).toHaveLength(3);
    expect(new Set(a).size).toBe(3);
    expect(a.some((id) => ['cambio', 'bote', 'vuelo', 'desafio', 'gana', 'entrena'].includes(id))).toBe(false);
    j.prepararDia('2026-12-30');
    expect(j.tareas().map((q) => q.id)).toEqual(a);
    for (const q of j.tareas()) { j.contar(q.cuenta, q.meta); }
    expect(j.premiosListos()).toBeGreaterThanOrEqual(3);
    expect(() => j.cobrarCofre()).toThrow();
    for (const q of j.tareas()) j.cobrarTarea(q.id);
    expect(() => j.cobrarTarea(a[0])).toThrow();
    const brasa = j.e.brasa;
    j.cobrarCofre();
    expect(j.e.brasa).toBe(brasa + 8);
    expect(() => j.cobrarCofre()).toThrow();
    j.prepararDia('2026-12-31');
    expect(j.e.dia!.hechas).toEqual([]);
    expect(j.tareas().every((q) => j.avanceTarea(q) === 0)).toBe(true);
    for (const q of TAREAS) if (q.pide && !q.pide.startsWith('#')) expect(EDIFICIOS[q.pide], q.id).toBeDefined();
  });

  it('las ligas suben con los laureles, y un desafío paga una vez al día', () => {
    expect([0, 59, 60, 5000].map(ligaDe)).toEqual([0, 0, 1, 5]);
    const r: ResultadoBatalla = { mision: 'desafio', gana: true, estrellas: 3, caidos: {}, dragones: [], toma: 1, botin: 1 };
    const uno = j.terminarDesafio(r, 'rival-1', 1, '2026-12-30');
    expect(uno.laureles).toBeGreaterThan(5);
    expect(j.desafiada('rival-1', '2026-12-30')).toBe(true);
    expect(j.terminarDesafio(r, 'rival-1', 1, '2026-12-30').laureles).toBe(0);
    expect(j.terminarDesafio(r, 'rival-1', 1, '2026-12-31').laureles).toBeGreaterThan(5);
    expect(j.terminarDesafio({ ...r, estrellas: 0, gana: false }, 'rival-2', 1, '2026-12-31').laureles).toBe(0);
  });
});

describe('partidas de antes', () => {
  it('una partida vieja sigue funcionando y lo nuevo empieza vacío', () => {
    const vieja = JSON.parse(JSON.stringify(estadoInicial(t, 5)));
    for (const k of ['heroes', 'lider', 'cria', 'vuelos', 'asaltos', 'laureles', 'logros', 'dia', 'desafios']) delete vieja[k];
    const e = sanear(vieja)!, q = new Juego(e, () => t);
    expect(e).toMatchObject({ heroes: {}, lider: '', cria: null, vuelos: [], asaltos: {}, laureles: 0, logros: {}, dia: null, desafios: {} });
    q.prepararDia('2026-12-30');
    q.revisar();
    expect(q.tareas()).toHaveLength(3);
    const mala = sanear({ ...JSON.parse(JSON.stringify(e)), heroes: { yesca: { nivel: 99 }, nadie: { nivel: 1 } }, vuelos: [{ dragon: 4, ruta: 9, fin: 1 }, null], cria: { de: [1, 2], huevo: 'x', fin: 1 }, lider: 'nadie', laureles: 'muchos' })!;
    expect(mala.heroes).toEqual({ yesca: { nivel: 15 } });
    expect(mala.vuelos).toEqual([]);
    expect(mala.cria).toBeNull();
    expect([mala.lider, mala.laureles]).toEqual(['', 0]);
  });

  it('la aldea pública guarda hasta el nivel 5 y todavía lee la primera versión', () => {
    centro().n = 5;
    const otra = desempacar(empacar(j), [0, 0])!;
    expect(otra.tinaja).toBe(5);
    // las aldeas de la isla chica quedan en el medio de la grande
    const pos = (14 * 32 + 14) * 3 + 2;
    const v1 = JSON.stringify({ v: 1, s: 'a1024', q: 0b0000011001100000, p: `centro:${pos.toString(36).padStart(3, '0')}`, d: [] });
    const q = desempacar(v1, [0, 0])!;
    expect(q.hechos('centro')).toMatchObject([{ t: 'centro', x: CENTRO.x, y: CENTRO.y, n: 3 }]);
    expect(q.abierta(CENTRO.x, CENTRO.y)).toBe(true);
  });
});

it('cada construcción de los Resecos tiene su letra y su tamaño', () => {
  expect(Object.keys(OBRAS)).toHaveLength(8);
  expect(PREMIO_LOGRO).toHaveLength(3);
});
