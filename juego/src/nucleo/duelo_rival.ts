import { CUPO_MAX, EDIFICIOS_D, MEJORA, UNIDADES, type CostoD, type EdificioId, type NivelRival, type RecursoD, type UnidadId } from '../datos/duelo';
import { PASO_D, type Bando, type Duelo, type Edificio, type Orden, type Unidad } from './duelo';
import { LADO_D } from './duelo_mapa';

interface Manera {
  /** cada cuántos segundos piensa */
  piensa: number;
  /** cuántos aldeanos quiere tener */
  aldeanos: number;
  /** desde cuándo arma gente para pelear */
  arma: number;
  /** con cuántos soldados sale la primera vez, y cuántos más pide cada vez */
  sale: number; suma: number;
  /** no ataca antes de este momento */
  paz: number;
  /** cuándo empieza a pensar en mejorar la Gran Tinaja */
  mejora: number;
  torres: number;
  /** los aldeanos esperan un rato antes de buscar trabajo */
  distraido: number;
  huertas: number;
  /** cuánta ventaja quiere tener sobre quien defiende antes de salir */
  cuida: number;
  /** cuántos soldados junta como mucho antes de la mejora */
  guardia: number;
}

export const MANERAS: Record<NivelRival, Manera> = {
  facil: { piensa: 2.6, aldeanos: 11, arma: 190, sale: 5, suma: 2, paz: 380, mejora: 400, torres: 0, distraido: 6, huertas: 3, cuida: 0, guardia: 6 },
  normal: { piensa: 1.2, aldeanos: 18, arma: 130, sale: 8, suma: 3, paz: 300, mejora: 220, torres: 1, distraido: 1.5, huertas: 5, cuida: 0.9, guardia: 9 },
  dificil: { piensa: 0.6, aldeanos: 22, arma: 100, sale: 9, suma: 4, paz: 270, mejora: 215, torres: 2, distraido: 0, huertas: 7, cuida: 0.95, guardia: 14 },
};

/** Un rival que juega solo. Ve lo mismo que cualquiera y da las mismas órdenes: no hace trampa. */
export class RivalSolo {
  private falta = 1;
  private salidas = 0;
  private atacando = false;
  private libreDesde = new Map<number, number>();
  private apuro = -99;

  constructor(private readonly d: Duelo, readonly j: Bando, readonly nivel: NivelRival, private readonly manda: (o: Orden) => string | null) {}

  /** Se llama una vez por paso. */
  paso(): void {
    if (this.d.fin || (this.falta -= PASO_D) > 0) return;
    this.falta = MANERAS[this.nivel].piensa;
    this.pensar();
  }

  private pensar(): void {
    const { d, j } = this, m = MANERAS[this.nivel], yo = d.aldeas[j], gente = d.gente(j), aldeanos = gente.filter((u) => u.t === 'aldeano'), soldados = gente.filter((u) => u.t !== 'aldeano');
    const mios = d.edificios.filter((e) => e.j === j), hechos = (t: EdificioId) => mios.filter((e) => e.t === t && e.avance >= 1), hay = (t: EdificioId) => mios.filter((e) => e.t === t).length;
    const centro = d.centro(j), otro = d.centro(j ? 0 : 1);
    if (!centro || !otro) return;
    /** lo que está guardando para algo grande: no se gasta en lo demás */
    const guarda: CostoD = {};
    const puede = (c: CostoD) => (Object.entries(c) as [RecursoD, number][]).every(([r, n]) => yo.rec[r] - (guarda[r] ?? 0) >= n);

    if (this.perdido(gente.length, centro)) { this.manda({ o: 'rendirse' }); return; }
    this.defender(aldeanos, soldados, centro);
    const ellos = this.fuerza(d.unidades.filter((u) => u.j !== j)), nuestra = this.fuerza(soldados), apuro = this.nivel !== 'facil' && ellos > 120 && ellos > nuestra * 1.3;

    // aldeanos nuevos, siempre que haya lugar
    const esperan = centro.cola.filter((q) => q.t === 'aldeano').length;
    if (aldeanos.length + esperan < m.aldeanos && esperan < 2 && d.ocupa(j) < d.cupo(j) && puede(UNIDADES.aldeano.costo)) this.manda({ o: 'crear', e: centro.id, t: 'aldeano' });

    // la mejora, que se hace una sola vez, y después el castillo
    const mejorando = centro.cola.some((q) => q.t === 'mejora');
    if (!yo.mejora && !mejorando && d.t > m.mejora && aldeanos.length >= Math.min(10, m.aldeanos - 2) && hechos('cuartel').length && !apuro) {
      if (d.porQueNoMejorar(j)) Object.assign(guarda, MEJORA.costo); else this.manda({ o: 'mejorar' });
    }
    if (yo.mejora && !hay('castillo') && !apuro) { if (!puede(EDIFICIOS_D.castillo.costo) || !this.levantar('castillo', aldeanos, 4)) Object.assign(guarda, EDIFICIOS_D.castillo.costo); }

    const obras = mios.filter((e) => e.avance < 1);
    for (const e of obras) if (!aldeanos.some((u) => u.tarea.h === 'obra' && u.tarea.e === e.id)) { const u = this.cercano(aldeanos, e.x, e.y); if (u) this.manda({ o: 'ayudar', u: [u.id], e: e.id }); }

    if (obras.length < 2 + (this.nivel === 'dificil' ? 1 : 0)) {
      const lugar = d.cupo(j), casas = obras.filter((e) => e.t === 'casa').length, piden = mios.reduce((s, e) => s + e.cola.length, 0);
      const frutas = d.nodos.some((n) => n.t === 'frutal' && d.hasta(n.x, n.y, centro) < 11), quieren = Math.min(m.huertas, Math.ceil(aldeanos.length * 0.34));
      if (lugar < CUPO_MAX && !casas && d.ocupa(j) + piden + 2 >= lugar && puede(EDIFICIOS_D.casa.costo)) this.levantar('casa', aldeanos, 1);
      else if (hay('cuartel') < 1 && d.t > m.arma * 0.6 && aldeanos.length >= 7 && puede(EDIFICIOS_D.cuartel.costo)) this.levantar('cuartel', aldeanos, 2);
      else if (!frutas && hay('huerta') < quieren && puede(EDIFICIOS_D.huerta.costo)) this.levantar('huerta', aldeanos, 1);
      else if (hay('cuartel') && hay('tiro') < 1 && d.t > m.arma * 1.3 && aldeanos.length >= 9 && puede(EDIFICIOS_D.tiro.costo)) this.levantar('tiro', aldeanos, 2);
      else if (hay('deposito') < 3 && aldeanos.length >= 8 && this.deposito(aldeanos)) { /* ya salió la orden */ } else if (yo.mejora && hay('castillo') && hay('torre') < m.torres && puede(EDIFICIOS_D.torre.costo)) this.levantar('torre', aldeanos, 1);
      else if (this.nivel === 'dificil' && yo.mejora && hay('castillo') && hay('cuartel') < 2 && puede(EDIFICIOS_D.cuartel.costo)) this.levantar('cuartel', aldeanos, 2);
    }

    this.repartir(aldeanos, guarda, hay('castillo') > 0);

    // soldados: un poco de todo, y más de lo que le gana a lo que tiene el otro
    const enFila = mios.reduce((n, e) => n + e.cola.filter((q) => q.t !== 'aldeano' && q.t !== 'mejora').length, 0);
    if (d.t > m.arma && (yo.mejora || apuro || soldados.length + enFila < m.guardia)) for (const e of mios) {
      if (e.avance < 1 || !['cuartel', 'tiro', 'castillo'].includes(e.t) || e.cola.length > (this.nivel === 'facil' ? 0 : 1)) continue;
      const t = this.aQuien(e, soldados);
      if (t && puede(UNIDADES[t].costo) && d.ocupa(j) + UNIDADES[t].cupo <= d.cupo(j)) this.manda({ o: 'crear', e: e.id, t });
    }

    // salir a pelear, o volver si quedaron pocos
    // con el tiempo se anima más: un duelo no puede quedar trabado
    const cuida = m.cuida * Math.max(0, Math.min(1, (780 - d.t) / 240)), listos = soldados.filter((u) => u.tarea.h === 'nada' && !u.foco), pide = Math.min(m.sale + m.suma * this.salidas, 24);
    if (this.atacando) {
      if (soldados.length < Math.max(3, pide * 0.3) || (cuida && this.fuerza(soldados) < this.defensa(otro) * cuida * 0.45 && otro.vida > 900)) { this.atacando = false; if (soldados.length && this.nivel !== 'facil') this.manda({ o: 'ir', u: soldados.map((u) => u.id), ...this.frente(centro) }); } else if (listos.length) { const b = this.objetivo(otro, listos[0]); this.manda({ o: 'marchar', u: listos.map((u) => u.id), x: b.x, y: b.y }); }
    } else if (d.t > m.paz && soldados.length >= pide && (d.ocupa(j) >= CUPO_MAX - 3 || this.fuerza(soldados) >= this.defensa(otro) * cuida)) {
      this.atacando = true;
      this.salidas++;
      const b = this.objetivo(otro, soldados[0]);
      this.manda({ o: 'marchar', u: soldados.map((u) => u.id), x: b.x, y: b.y });
    } else {
      // los que esperan se juntan adelante de la aldea
      const f = this.frente(centro), lejos = listos.filter((u) => (u.x - f.x) * (u.x - f.x) + (u.y - f.y) * (u.y - f.y) > 30);
      if (lejos.length) this.manda({ o: 'marchar', u: lejos.map((u) => u.id), ...f });
    }
  }

  /** Cuánto pesa un grupo en una pelea: lo que aguanta por lo que pega. */
  private fuerza(l: Unidad[]): number {
    let n = 0;
    for (const u of l) if (u.t !== 'aldeano') n += Math.sqrt((u.vida * (1 + (u.d.coraza ?? 0) * 0.06) * u.d.dano * (u.d.area ? 1.3 : 1) * (u.d.alcance > 3 ? 1.35 : 1)) / u.d.cadencia);
    return n;
  }

  /** Lo que hay que vencer para entrar en la otra aldea: su gente y lo que dispara solo. */
  private defensa(c: Edificio): number {
    const { d } = this;
    let n = this.fuerza(d.unidades.filter((u) => u.j === c.j && d.hasta(u.x, u.y, c) < 16));
    for (const e of d.edificios) if (e.j === c.j && e.d.dispara && e.avance >= 1) n += e.t === 'torre' ? 45 : e.t === 'castillo' ? 150 : d.aldeas[c.j].mejora ? 110 : 60;
    return n;
  }

  private frente(c: Edificio): { x: number; y: number } {
    const s = this.j ? -1 : 1;
    return { x: c.x + s * 4.5, y: c.y + s * 4.5 };
  }

  /** Qué conviene romper: lo que esté más a mano, con preferencia por la Gran Tinaja. */
  private objetivo(centro: Edificio, u: Unidad): { x: number; y: number } {
    if (this.nivel === 'facil') return centro;
    let mejor: Edificio = centro, v = this.d.hasta(u.x, u.y, centro) - 9;
    for (const e of this.d.edificios) if (e.j !== this.j && !e.d.dispara && e.avance >= 1) { const q = this.d.hasta(u.x, u.y, e) + (e.t === 'huerta' ? 3 : 0); if (q < v) { v = q; mejor = e; } }
    return mejor;
  }

  private aQuien(e: Edificio, soldados: Unidad[]): UnidadId | null {
    const { d, j } = this, hay = (t: UnidadId) => soldados.filter((u) => u.t === t).length, contra = (t: UnidadId) => d.unidades.filter((u) => u.j !== j && u.t === t).length;
    if (e.t === 'cuartel') return d.aldeas[j].mejora && contra('jinete') < 3 && hay('lancero') >= 2 ? 'espadachina' : 'lancero';
    if (e.t === 'tiro') return hay('arquera') <= hay('lancero') + hay('espadachina') + 2 ? 'arquera' : null;
    if (hay('cucharon') < 2 && hay('espadachina') + hay('lancero') + hay('golem') > 3) return 'cucharon';
    return contra('arquera') > 4 && hay('jinete') < 5 ? 'jinete' : hay('golem') < 3 ? 'golem' : 'jinete';
  }

  /** Casi sin gente y con el otro encima: se rinde, para no estirar una partida que ya está decidida. */
  private perdido(gente: number, centro: Edificio): boolean {
    const { d, j } = this;
    if (gente > 4 || d.t < 200) return false;
    const suyos = d.unidades.filter((u) => u.j !== j && u.t !== 'aldeano');
    return suyos.length > 5 && suyos.some((u) => d.hasta(u.x, u.y, centro) < 14) && this.fuerza(d.gente(j)) < 60;
  }

  /** Alguien entró a la aldea: todos a defender. Si no alcanza, ayudan los aldeanos que estén cerca. */
  private defender(aldeanos: Unidad[], soldados: Unidad[], centro: Edificio): void {
    const { d, j } = this, vienen = d.unidades.filter((u) => u.j !== j && d.hasta(u.x, u.y, centro) < 11 && (u.t !== 'aldeano' || d.hasta(u.x, u.y, centro) < 6));
    if (!vienen.length || d.t - this.apuro < 2.5) return;
    this.apuro = d.t;
    const q = vienen[0], cerca = soldados.filter((u) => u.tarea.h !== 'marchar' || d.hasta(u.x, u.y, centro) < 14).filter((u) => !u.foco);
    if (cerca.length) this.manda({ o: 'marchar', u: cerca.map((u) => u.id), x: q.x, y: q.y });
    if (this.nivel === 'facil' || soldados.length >= vienen.length || vienen.length > 2) return;
    const manos = aldeanos.filter((u) => d.hasta(u.x, u.y, centro) < 6 && u.tarea.h !== 'atacar').slice(0, 5);
    if (manos.length > 2) this.manda({ o: 'atacar', u: manos.map((u) => u.id), a: q.id });
  }

  /** Reparte a los aldeanos libres según lo que más falta. */
  private repartir(aldeanos: Unidad[], guarda: CostoD, castillo: boolean): void {
    const { d, j } = this, m = MANERAS[this.nivel], yo = d.aldeas[j], van: Record<RecursoD, number> = { comida: 0, madera: 0, piedra: 0, oro: 0 };
    for (const u of aldeanos) if (u.tarea.h === 'juntar') van[u.tarea.r]++;
    const n = aldeanos.length, tarde = d.t > m.mejora * 0.75;
    const quiere: Record<RecursoD, number> = {
      comida: n * (tarde ? 0.4 : 0.52), madera: n * (tarde ? 0.28 : 0.4), oro: tarde ? n * 0.22 : n > 7 ? 1 : 0, piedra: tarde && (!castillo || yo.rec.piedra < 120) ? Math.max(1, n * 0.16) : 0,
    };
    // si guarda para algo, manda más gente a lo que falta
    for (const r of Object.keys(guarda) as RecursoD[]) if (yo.rec[r] < (guarda[r] ?? 0)) quiere[r] += n * 0.16; else quiere[r] *= 0.75;
    for (const r of ['comida', 'madera', 'oro', 'piedra'] as RecursoD[]) if (yo.rec[r] > 700) quiere[r] *= 0.35;
    const orden = () => (Object.keys(quiere) as RecursoD[]).sort((a, b) => quiere[b] - van[b] - quiere[a] + van[a]);
    for (const u of aldeanos) {
      if (u.tarea.h !== 'nada') { this.libreDesde.delete(u.id); continue; }
      if (!this.libreDesde.has(u.id)) this.libreDesde.set(u.id, d.t);
      if (d.t - this.libreDesde.get(u.id)! < m.distraido) continue;
      for (const r of orden()) if (!this.manda({ o: 'oficio', u: [u.id], r })) { van[r]++; break; }
    }
    // y cada tanto cambia a alguien de oficio
    const [falta] = orden(), sobra = orden().reverse().find((r) => van[r] > 1 && van[r] - quiere[r] > 1.2);
    if (sobra && quiere[falta] - van[falta] > 0.9) { const u = aldeanos.find((q) => q.tarea.h === 'juntar' && q.tarea.r === sobra && q.carga < 3 && q.tarea.f !== 'lleva'); if (u) this.manda({ o: 'oficio', u: [u.id], r: falta }); }
  }

  private cercano(l: Unidad[], x: number, y: number): Unidad | undefined {
    const libres = l.filter((u) => u.tarea.h !== 'obra' && u.tarea.h !== 'atacar');
    return libres.sort((a, b) => (a.tarea.h === 'nada' ? 0 : 6) + this.d.hasta(x, y, a) - (b.tarea.h === 'nada' ? 0 : 6) - this.d.hasta(x, y, b) || a.id - b.id)[0];
  }

  /** Busca un lugar para un edificio, dejando un pasillo alrededor, y manda a construirlo. */
  private levantar(t: EdificioId, aldeanos: Unidad[], manos: number, cerca?: { x: number; y: number }): boolean {
    const { d, j } = this, c = cerca ?? d.centro(j), n = EDIFICIOS_D[t].lado, s = j ? -1 : 1, aire = t === 'deposito' ? 0 : 1;
    if (!c) return false;
    // los cuarteles van adelante; las casas y las huertas, atrás
    const ideal = cerca ? 0 : ['cuartel', 'tiro', 'castillo', 'torre'].includes(t) ? 1 : -1;
    let mejor: [number, number] | null = null, v = Infinity;
    const R = cerca ? 5 : 11;
    for (let y = Math.floor(c.y) - R; y <= c.y + R; y++) for (let x = Math.floor(c.x) - R; x <= c.x + R; x++) {
      if (x < 1 || y < 1 || x + n > LADO_D - 1 || y + n > LADO_D - 1 || !d.cabe(j, t, x, y)) continue;
      const u = x + n / 2, w = y + n / 2, dx = u - c.x, dy = w - c.y, lejos = Math.sqrt(dx * dx + dy * dy), min = cerca ? 1 : t === 'huerta' ? 4 : 5;
      if (lejos < min) continue;
      const q = lejos * (cerca ? 1 : 0.9) - ideal * s * (dx + dy) * 0.34 + (this.apretado(x, y, n, aire) ? 6 : 0) + (d.mapa.aSenda(u, w) < n / 2 + 0.4 ? 2.5 : 0);
      if (q < v) { v = q; mejor = [x, y]; }
    }
    if (!mejor) return false;
    const [x, y] = mejor, l: number[] = [];
    for (let i = 0; i < manos; i++) { const u = this.cercano(aldeanos.filter((q) => !l.includes(q.id)), x + n / 2, y + n / 2); if (u) l.push(u.id); }
    return l.length > 0 && !this.manda({ o: 'levantar', u: l, t, x, y });
  }

  private apretado(x0: number, y0: number, n: number, aire: number): boolean {
    for (let y = y0 - aire; y < y0 + n + aire; y++) for (let x = x0 - aire; x < x0 + n + aire; x++) if (x >= 0 && y >= 0 && x < LADO_D && y < LADO_D && this.d.solido[y * LADO_D + x] && this.d.dueno[y * LADO_D + x]) return true;
    return false;
  }

  /** Si la gente camina mucho para dejar lo que junta, pone un depósito a mitad de camino. */
  private deposito(aldeanos: Unidad[]): boolean {
    const { d, j } = this;
    if (d.faltaPara(j, EDIFICIOS_D.deposito.costo)) return false;
    for (const t of ['arbol', 'oro', 'piedra'] as const) {
      const l = aldeanos.filter((u) => u.tarea.h === 'juntar' && u.tarea.f === 'junta' && d.nodo(u.tarea.n)?.t === t);
      if (l.length < 2) continue;
      const u = l[0], cerca = d.edificios.filter((e) => e.j === j && e.d.recibe).reduce((m, e) => Math.min(m, d.hasta(u.x, u.y, e)), 99);
      if (cerca > 5.5) return this.levantar('deposito', l, 1, { x: u.x, y: u.y });
    }
    return false;
  }
}
