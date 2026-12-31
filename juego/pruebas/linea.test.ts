import { describe, expect, it } from 'vitest';
import { MAPA_IDS, type EdificioId, type NivelRival, type UnidadId } from '../src/datos/duelo';
import { Duelo, type Bando, type Edificio, type Orden, type Unidad } from '../src/nucleo/duelo';
import { PartidaLinea, VERSION_D, limpia, type Canal } from '../src/nucleo/duelo_linea';
import { RivalSolo } from '../src/nucleo/duelo_rival';
import { azar } from '../src/nucleo/util';

/** Una red de mentira: cada mensaje tarda lo suyo, y se puede cortar. */
class Red {
  t = 0;
  corte = [false, false];
  private viajan: { t: number; a: Bando; fn: () => void }[] = [];
  private r = azar(5);
  readonly oyen: { llega?: (x: string) => void; cierra?: (g: Bando | -1) => void }[] = [{}, {}];
  enviados = 0;
  largo = 0;
  constructor(private readonly demora: number, private readonly vaiven: number, private readonly trampa: (x: string) => string = (x) => x) {}
  canal(yo: Bando): Canal {
    const red = this, otro: Bando = yo ? 0 : 1;
    const manda = (fn: () => void) => { this.viajan.push({ t: this.t + this.demora + this.r() * this.vaiven, a: otro, fn }); };
    return {
      get conectado() { return !red.corte[yo]; }, get otro() { return !red.corte[otro]; },
      escucha: (llega, cierra) => { this.oyen[yo] = { llega, cierra }; },
      envia: (_n, x) => { this.enviados++; this.largo += x.length; const y = this.trampa(x); manda(() => this.oyen[otro].llega?.(y)); },
      avisa: (g) => manda(() => this.oyen[otro].cierra?.(g)),
      cerrar: (g) => { if (g !== undefined) manda(() => this.oyen[otro].cierra?.(g)); },
    };
  }
  pasa(ms: number): void {
    this.t += ms;
    const ya = this.viajan.filter((v) => v.t <= this.t && !this.corte[v.a]);
    this.viajan = this.viajan.filter((v) => !ya.includes(v));
    for (const v of ya.sort((a, b) => a.t - b.t)) v.fn();
  }
}

/** Dos teléfonos jugando la misma partida, cada uno con su reloj. */
function dos(red: Red, semilla = 77, o: { manos?: [NivelRival | null, NivelRival | null]; tarde?: number; cuadro?: [number, number] } = {}) {
  const l = ([0, 1] as Bando[]).map((yo) => { const d = new Duelo(semilla), c = new PartidaLinea(d, yo, red.canal(yo)), n = (o.manos ?? ['dificil', 'normal'])[yo]; return { yo, d, c, mano: n && new RivalSolo(d, yo, n, (q) => c.manda(q)), cuadro: (o.cuadro ?? [16, 33])[yo], ultimo: 0, quietos: 0 }; });
  const corre = (seg: number, cada?: () => void) => {
    for (const fin = red.t + seg * 1000; red.t < fin;) {
      red.pasa(5);
      for (const q of l) {
        const van = red.t - q.ultimo;
        if (van < q.cuadro) continue;
        q.ultimo = red.t;
        if (red.t < (q.yo ? o.tarde ?? 0 : 0)) continue;
        q.c.pausa = false;
        const antes = q.d.n;
        q.c.avanza(van);
        if (q.d.n === antes && q.c.espera) q.quietos++;
        for (let i = antes; i < q.d.n; i++) q.mano?.paso();
      }
      cada?.();
      if (l.every((q) => q.d.fin)) break;
    }
  };
  return { l, corre };
}
/** Deja a los dos en el mismo paso para compararlos. */
function iguales(a: Duelo, b: Duelo, l: ReturnType<typeof dos>['l'], red: Red): void {
  for (let i = 0; i < 4000 && a.n !== b.n; i++) { red.pasa(5); const q = a.n < b.n ? l[0] : l[1]; q.c.avanza(5); }
  expect(a.n).toBe(b.n);
  expect(a.huella()).toBe(b.huella());
}

describe('el duelo entre dos teléfonos', () => {
  it.each([[40, 20], [180, 90], [450, 250]])('con %i ms de demora (y %i de vaivén) los dos ven la misma partida', (demora, vaiven) => {
    const red = new Red(demora, vaiven), { l, corre } = dos(red);
    corre(200);
    const [a, b] = l;
    expect(a.d.fin ?? b.d.fin).toBeNull();
    expect(a.d.n, 'avanza casi a tiempo real').toBeGreaterThan(demora > 400 ? 1500 : 1800);
    expect(a.d.edificios.length).toBeGreaterThan(8);
    iguales(a.d, b.d, l, red);
  });

  it('una partida entera termina igual en los dos', () => {
    const red = new Red(90, 60), { l, corre } = dos(red, 404, { manos: ['dificil', 'facil'], cuadro: [50, 50] });
    corre(2400);
    expect(l[0].d.fin).toEqual(l[1].d.fin);
    expect(l[0].d.fin?.gana).toBe(0);
    expect(l[0].d.aldeas).toEqual(l[1].d.aldeas);
  }, 20000);

  it('la demora se acomoda: baja con buena conexión y sube con una lenta', () => {
    const rapida = dos(new Red(30, 10), 5, { manos: [null, null], cuadro: [16, 16] });
    rapida.corre(60);
    expect(rapida.l[0].c.demora).toBe(2);
    const lenta = dos(new Red(700, 200), 5, { manos: [null, null], cuadro: [16, 16] });
    lenta.corre(60);
    expect(lenta.l[0].c.demora).toBeGreaterThan(3);
    expect(lenta.l[0].c.demora).toBeLessThan(8);
    const antes = lenta.l[0].quietos;
    lenta.corre(20);
    expect(lenta.l[0].quietos - antes, 'después casi no se traba').toBeLessThan(40);
  });

  it('gasta poco: unos pocos bytes por segundo', () => {
    const red = new Red(60, 30), { corre } = dos(red);
    corre(120);
    expect(red.enviados / 120).toBeLessThan(12);
    expect(red.largo / 120).toBeLessThan(700);
  });

  it('si el otro tarda en cargar, espera sin perder nada', () => {
    const red = new Red(60, 30), { l, corre } = dos(red, 9, { tarde: 25000 });
    corre(20);
    expect(l[0].d.n).toBeLessThan(8);
    expect(l[0].c.espera).toMatch(/entre la otra persona/);
    corre(30);
    expect(l[0].d.fin).toBeNull();
    expect(l[0].c.espera).toBeNull();
    iguales(l[0].d, l[1].d, l, red);
  });

  it('un corte corto se recupera; uno largo termina la partida para los dos', () => {
    const red = new Red(60, 30), { l, corre } = dos(red, 9);
    corre(30);
    red.corte[1] = true;
    corre(15);
    expect(l[0].c.espera).toMatch(/perdió la conexión/);
    expect(l[1].c.espera).toMatch(/Sin conexión/);
    red.corte[1] = false;
    corre(20);
    expect(l[0].c.espera).toBeNull();
    iguales(l[0].d, l[1].d, l, red);
    red.corte[1] = true;
    corre(60);
    expect(l[0].d.fin).toEqual({ gana: 0, por: 'abandono' });
    expect(l[1].d.fin).toEqual({ gana: 0, por: 'abandono' });
  });

  it('si nunca entra nadie, no gana nadie', () => {
    const red = new Red(60, 30), { l, corre } = dos(red, 9, { tarde: 1e9 });
    corre(130);
    expect(l[0].d.fin).toEqual({ gana: -1, por: 'abandono' });
  });

  it('si el otro se arrepiente justo cuando uno entra, nadie pierde', () => {
    const red = new Red(60, 30), { l, corre } = dos(red, 9, { tarde: 1e9 });
    corre(4);
    red.oyen[0].cierra?.(-1);
    expect(l[0].d.fin).toEqual({ gana: -1, por: 'abandono' });
  });

  it('rendirse termina en los dos, también si el otro no contesta', () => {
    const red = new Red(60, 30), { l, corre } = dos(red, 9, { manos: [null, null] });
    corre(10);
    l[1].c.manda({ o: 'rendirse' });
    corre(3);
    expect(l.map((q) => q.d.fin)).toEqual([{ gana: 0, por: 'rendicion' }, { gana: 0, por: 'rendicion' }]);
    const red2 = new Red(60, 30), m = dos(red2, 9, { tarde: 1e9 });
    m.corre(5);
    m.l[0].c.manda({ o: 'rendirse' });
    expect(m.l[0].d.fin).toEqual({ gana: 1, por: 'rendicion' });
  });

  it('si dejan de ver lo mismo, la partida se anula', () => {
    const red = new Red(60, 30), { l, corre } = dos(red, 9);
    corre(20);
    l[1].d.aldeas[1].rec.oro += 500;
    corre(15);
    expect(l.map((q) => q.d.fin)).toEqual([{ gana: -1, por: 'desfase' }, { gana: -1, por: 'desfase' }]);
  });

  it('un mensaje roto no la rompe', () => {
    let n = 0;
    const red = new Red(60, 30, (x) => { if (++n % 7) return x; const q = JSON.parse(x) as unknown[]; q.push({ o: 'crear', e: 'x', t: '__proto__' }, null, 5, { o: 'levantar', u: [1], t: 'castillo', x: 1e99, y: 0.5 }, { o: 'ir', u: Array(900).fill(1), x: 1, y: 1 }, { o: 'constructor' }); return JSON.stringify(q); });
    const { l, corre } = dos(red);
    for (const basura of ['', '{', '[]', '[1.5]', '["a"]', '[-4]', '[9999999]', 'null']) red.oyen[0].llega?.(basura);
    corre(60);
    expect(l[0].d.fin).toBeNull();
    iguales(l[0].d, l[1].d, l, red);
  });
});

describe('las órdenes antes de mandarlas', () => {
  it('solo pasan las que tienen sentido, y solo con lo suyo', () => {
    expect(limpia({ o: 'ir', u: [3], x: 4.5, y: 2, extra: 'x' })).toEqual({ o: 'ir', u: [3], x: 4.5, y: 2 });
    for (const mala of [null, 5, 'ir', {}, { o: 'ir', u: [], x: 1, y: 1 }, { o: 'ir', u: ['a'], x: 1, y: 1 }, { o: 'ir', u: [1], x: NaN, y: 1 }, { o: 'crear', e: 1, t: 'dragon' }, { o: 'levantar', u: [1], t: 'centro', x: 1, y: 1 }, { o: 'levantar', u: [1], t: 'casa', x: 1.5, y: 1 }, { o: 'oficio', u: [1], r: 'fama' }, { o: 'sacar', e: 1, i: -1 }, { o: 'trampa' }]) expect(limpia(mala), JSON.stringify(mala)).toBeNull();
  });

  it('no deja gastar dos veces lo mismo mientras la orden viaja', () => {
    const red = new Red(60, 0), { l, corre } = dos(red, 9, { manos: [null, null] });
    corre(5);
    const { c, d } = l[0], e = d.centro(0)!.id, comida = d.aldeas[0].rec.comida, crear: Orden = { o: 'crear', e, t: 'aldeano' };
    let van = 0;
    while (!c.manda(crear)) van++;
    expect(van).toBe(Math.min(5, Math.floor(comida / 50)));
    expect(d.aldeas[0].rec.comida, 'todavía no se cobró').toBe(comida);
    corre(3);
    expect(d.aldeas[0].rec.comida).toBe(comida - van * 50);
    expect(l[1].d.aldeas[0].rec.comida).toBe(comida - van * 50);
  });

  it('avisa si una orden que parecía posible ya no se pudo cumplir', () => {
    const red = new Red(60, 0), { l, corre } = dos(red, 9, { manos: [null, null] }), quejas: string[] = [];
    corre(5);
    const { c, d } = l[0], u = d.gente(0).map((q) => q.id), k = d.centro(0)!;
    c.alFallar = (no) => quejas.push(no);
    let lugar: [number, number] = [0, 0];
    for (let x = k.x0 - 6; x < k.x0 + 10; x++) for (let y = k.y0 - 6; y < k.y0 + 10; y++) if (d.cabe(0, 'casa', x, y)) lugar = [x, y];
    const casa: Orden = { o: 'levantar', u, t: 'casa', x: lugar[0], y: lugar[1] };
    expect(c.manda(casa)).toBeNull();
    expect(c.manda(casa)).toBeNull();
    corre(2);
    expect(quejas).toEqual(['Ahí no entra']);
  });
});

/**
 * Si esta prueba falla es porque cambiaron las reglas o los números del duelo. Está bien, pero hay que
 * subir VERSION_D y anotar acá la huella nueva: así nadie juega en línea con dos versiones distintas.
 */
it('la versión del duelo cambia cuando cambian las reglas', { timeout: 40000 }, () => {
  // un rato de cada mapa, para que entren también los barcos
  const huella = MAPA_IDS.map((id) => {
    const d = new Duelo(2026, id), l = ([0, 1] as Bando[]).map((j) => new RivalSolo(d, j, j ? 'normal' : 'dificil', (o) => d.ordenar(j, o)));
    for (let i = 0; i < 4200 && !d.fin; i++) { d.paso(); l[0].paso(); l[1].paso(); }
    return d.huella();
  });
  // y un asalto con dragones a una esquina amurallada, que en ese rato no llegan a aparecer solos
  const d = new Duelo(2026, 'pradera'), a = d as unknown as { poner(j: Bando, t: EdificioId, x: number, y: number): Edificio; afirmar(e: Edificio): void; nacer(j: Bando, t: UnidadId, x: number, y: number): Unidad; otear(): void }, c = d.centro(1)!, x = Math.floor(c.x) - 7, y = Math.floor(c.y) - 7;
  for (let i = 0; i < 10; i++) for (const [t, p, q] of [[i === 4 ? 'puerta_p' : 'muro', x + i, y], [i === 4 ? 'puerta_m' : 'empalizada', x, y + 1 + i]] as [EdificioId, number, number][]) { const e = a.poner(1, t, p, q); e.avance = 1; e.vida = e.max; a.afirmar(e); }
  const van = (['dragonfuego', 'dragonpiedra', 'lancero', 'arquera'] as UnidadId[]).map((t, i) => a.nacer(0, t, x - 4 - i, y - 3 + i).id);
  a.otear();
  d.ordenar(0, { o: 'marchar', u: van, x: c.x, y: c.y });
  for (let i = 0; i < 400; i++) d.paso();
  const suma = [...huella, d.huella()].reduce((a, b) => (Math.imul(a ^ b, 16777619) >>> 0), 7);
  expect({ version: VERSION_D, huella: suma }).toEqual({ version: 5, huella: 605700909 });
});
