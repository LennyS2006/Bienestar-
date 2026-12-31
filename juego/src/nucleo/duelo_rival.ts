import { CUPO_MAX, EDIFICIOS_D, MEJORA, NODOS, RECURSOS_D, UNIDADES, esTropa, type CostoD, type EdificioId, type NivelRival, type RecursoD, type TecnicaId, type UnidadId } from '../datos/duelo';
import { PASO_D, type Bando, type Duelo, type Edificio, type Orden, type Unidad } from './duelo';
import { CENTROS_D, LADO_D } from './duelo_mapa';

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
  /** cuántos soldados junta como mucho antes de la mejora, y cuántos quiere tener antes de ponerse a ahorrar */
  guardia: number; minimo: number;
  /** cuántos barcos de cada clase quiere tener, si hay agua */
  barcas: number; balsas: number; galeras: number;
  /** cuánta caballería */
  jinetes: number;
  /** hasta qué nivel estudia en la fragua */
  estudia: number;
  /** cuántos segundos se acuerda de un soldado que vio */
  memoria: number;
  /** cuántos dragones quiere tener, y desde cuándo piensa en el horno */
  dragones: number; horno: number;
  /** con qué levanta el muro del frente (1 madera, 2 piedra; 0 no hace) y desde cuándo */
  muro: 0 | 1 | 2; cerca: number;
}

export const MANERAS: Record<NivelRival, Manera> = {
  facil: { piensa: 2.6, aldeanos: 11, arma: 190, sale: 5, suma: 2, paz: 380, mejora: 400, torres: 0, distraido: 6, huertas: 3, cuida: 0, guardia: 6, minimo: 2, barcas: 1, balsas: 1, galeras: 0, jinetes: 2, estudia: 0, memoria: 30, dragones: 0, horno: 0, muro: 0, cerca: 0 },
  normal: { piensa: 1.2, aldeanos: 18, arma: 130, sale: 8, suma: 3, paz: 300, mejora: 220, torres: 1, distraido: 1.5, huertas: 5, cuida: 0.9, guardia: 9, minimo: 4, barcas: 3, balsas: 1, galeras: 1, jinetes: 3, estudia: 2, memoria: 90, dragones: 1, horno: 760, muro: 1, cerca: 520 },
  dificil: { piensa: 0.6, aldeanos: 24, arma: 100, sale: 13, suma: 4, paz: 320, mejora: 210, torres: 2, distraido: 0, huertas: 7, cuida: 1.1, guardia: 16, minimo: 6, barcas: 4, balsas: 2, galeras: 2, jinetes: 5, estudia: 3, memoria: 150, dragones: 3, horno: 600, muro: 2, cerca: 460 },
};

interface Lugar { x: number; y: number }
/** Lo que se acuerda de un soldado del otro. */
interface Recuerdo extends Lugar { t: UnidadId; cuando: number; fuerza: number }

/** Un rival que juega solo. Da las mismas órdenes que cualquiera y solo sabe lo que descubrió su gente: no hace trampa. */
export class RivalSolo {
  private falta = 1;
  private salidas = 0;
  private atacando = false;
  private libreDesde = new Map<number, number>();
  private apuro = -99;
  private readonly visto = new Map<number, Recuerdo>();
  /** hay que cruzar el agua para llegar a la otra aldea */
  private readonly cruza: boolean;
  private readonly suya: number;
  private embarco = -99;
  private asomo = 0;
  private vueltas = 0;
  private sinMuelle = -99;
  /** los tramos del muro del frente que van a ser puertas; vacío cuando ya no falta ninguna */
  private puertas: [number, number][] = [];
  private cercado = false;

  constructor(private readonly d: Duelo, readonly j: Bando, readonly nivel: NivelRival, private readonly manda: (o: Orden) => string | null) {
    const { region } = d.mapa, en = (q: number) => region[CENTROS_D[q][1] * LADO_D + CENTROS_D[q][0]];
    this.suya = en(j ? 0 : 1);
    this.cruza = en(j) !== this.suya;
  }

  /** Se llama una vez por paso. */
  paso(): void {
    if (this.d.fin || (this.falta -= PASO_D) > 0) return;
    this.falta = MANERAS[this.nivel].piensa;
    this.pensar();
  }

  private pensar(): void {
    const { d, j } = this, m = MANERAS[this.nivel], yo = d.aldeas[j], gente = d.gente(j), aldeanos = gente.filter((u) => u.t === 'aldeano'), tropa = gente.filter((u) => esTropa(u.t)), soldados = tropa.filter((u) => !u.d.mar);
    const mios = d.edificios.filter((e) => e.j === j), hechos = (t: EdificioId) => mios.filter((e) => e.t === t && e.avance >= 1), hay = (t: EdificioId) => mios.filter((e) => e.t === t).length;
    const centro = d.centro(j);
    if (!centro) return;
    /** lo que está guardando para algo grande: no se gasta en lo demás */
    const guarda: CostoD = {};
    const puede = (c: CostoD) => (Object.entries(c) as [RecursoD, number][]).every(([r, n]) => yo.rec[r] - (guarda[r] ?? 0) >= n);

    this.recordar(m.memoria);
    if (this.perdido(gente.length, centro)) { this.manda({ o: 'rendirse' }); return; }
    this.defender(aldeanos, soldados, centro);
    this.espiar(gente, centro);
    const ellos = this.recordada(), nuestra = this.fuerza(soldados), apuro = this.nivel !== 'facil' && ellos > 120 && ellos > nuestra * 1.3;

    // aldeanos nuevos, siempre que haya lugar
    const esperan = centro.cola.filter((q) => q.t === 'aldeano').length;
    if (aldeanos.length + esperan < m.aldeanos && esperan < 2 && d.ocupa(j) < d.cupo(j) && puede(UNIDADES.aldeano.costo)) this.manda({ o: 'crear', e: centro.id, t: 'aldeano' });

    // la mejora, que se hace una sola vez, y después el castillo
    const mejorando = centro.cola.some((q) => q.t === 'mejora');
    if (!yo.mejora && !mejorando && d.t > m.mejora && aldeanos.length >= Math.min(10, m.aldeanos - 2) && hechos('cuartel').length && !apuro && (soldados.length >= m.minimo || d.t > m.mejora * 2)) {
      if (d.porQueNoMejorar(j)) Object.assign(guarda, MEJORA.costo); else this.manda({ o: 'mejorar' });
    }
    // con agua de por medio, las barcazas van antes que nada: sin ellas no hay pelea
    const van = (t: UnidadId) => gente.filter((u) => u.t === t).length + mios.reduce((n, e) => n + e.cola.filter((q) => q.t === t).length, 0);
    const pide = (e: Edificio, t: UnidadId) => puede(UNIDADES[t].costo) && d.ocupa(j) + UNIDADES[t].cupo <= d.cupo(j) && !this.manda({ o: 'crear', e: e.id, t });
    const [muelle] = hechos('muelle'), faltanBalsas = this.cruza && d.t > m.arma ? Math.max(0, m.balsas - van('balsa')) : 0;
    if (muelle && faltanBalsas && muelle.cola.length < 2 && !pide(muelle, 'balsa')) guarda.madera = (guarda.madera ?? 0) + UNIDADES.balsa.costo.madera!;
    if (yo.mejora && !hay('castillo') && !apuro) { if (!puede(EDIFICIOS_D.castillo.costo) || !this.levantar('castillo', aldeanos, 4)) Object.assign(guarda, EDIFICIOS_D.castillo.costo); }
    if (hechos('mercado').length) this.comerciar(guarda);

    const obras = mios.filter((e) => e.avance < 1);
    for (const e of obras) if (!aldeanos.some((u) => u.tarea.h === 'obra' && u.tarea.e === e.id)) { const u = this.cercano(aldeanos, e.x, e.y); if (u) this.manda({ o: 'ayudar', u: [u.id], e: e.id }); }

    if (obras.filter((e) => !e.d.muro).length < 2 + (this.nivel === 'dificil' ? 1 : 0)) this.construirAlgo(aldeanos, soldados.length, obras, guarda, puede, apuro);

    if (hechos('castillo').length && !apuro) this.cercar(aldeanos, puede);

    this.repartir(aldeanos, gente.filter((u) => u.t === 'barca'), guarda, hay('castillo') > 0);

    // los demás barcos: pesca primero
    for (const e of hechos('muelle')) {
      if (e.cola.length > 1 || faltanBalsas) continue;
      if (van('barca') < m.barcas && d.nodos.some((n) => NODOS[n.t].mar && d.conoce(j, n) && d.regionDe(n) === d.regionDe(e))) { pide(e, 'barca'); continue; }
      const flota = [...this.visto.values()].filter((q) => UNIDADES[q.t].mar).length;
      if (d.t > m.arma * 2 && van('galera') < (this.cruza || flota ? m.galeras + (flota > 1 && this.nivel === 'dificil' ? 1 : 0) : 0)) pide(e, 'galera');
    }

    // los dragones son caros: cuando ya tiene con qué defenderse, va guardando para el próximo
    for (const e of hechos('horno')) {
      if (e.cola.length || van('dragonfuego') + van('dragonpiedra') >= m.dragones || d.ocupa(j) + 10 > CUPO_MAX) continue;
      const t: UnidadId = van('dragonfuego') > van('dragonpiedra') && yo.rec.piedra >= UNIDADES.dragonpiedra.costo.piedra! ? 'dragonpiedra' : 'dragonfuego', { costo } = UNIDADES[t];
      if (!pide(e, t) && !apuro && soldados.length >= m.guardia) for (const r of RECURSOS_D) if (costo[r]) guarda[r] = (guarda[r] ?? 0) + costo[r]!;
    }

    // soldados: un poco de todo, y más de lo que le gana a lo que tiene el otro
    const enFila = mios.reduce((n, e) => n + e.cola.filter((q) => q.t in UNIDADES && esTropa(q.t as UnidadId)).length, 0);
    // los soldados le dejan lugar a la flota
    const sitio = d.ocupa(j) + faltanBalsas + (this.cruza ? Math.max(0, m.galeras - van('galera')) * 2 : 0) < CUPO_MAX - 1;
    if (d.t > m.arma && sitio && (yo.mejora || apuro || soldados.length + enFila < m.guardia)) for (const e of mios) {
      if (e.avance < 1 || !['cuartel', 'tiro', 'castillo', 'caballeriza'].includes(e.t) || e.cola.length > (this.nivel === 'facil' ? 0 : 1)) continue;
      const t = this.aQuien(e, gente, van);
      if (t) pide(e, t);
    }
    for (const e of hechos('fragua')) if (!e.cola.length && soldados.length > 5) this.estudiar(e, tropa, puede);

    if (this.cruza) this.cruzar(gente, soldados, centro); else this.salir(soldados, centro);
    const barcos = tropa.filter((u) => u.d.mar && u.tarea.h === 'nada' && !u.foco);
    if (barcos.length && d.t > m.paz) { const p = this.puertoRival(barcos[0]); if (p) this.manda({ o: 'marchar', u: barcos.map((u) => u.id), ...p }); }
  }

  /** Levanta lo primero de la lista que haga falta. Si no le alcanza, va guardando para eso. */
  private construirAlgo(aldeanos: Unidad[], soldados: number, obras: Edificio[], guarda: CostoD, puede: (c: CostoD) => boolean, apuro: boolean): void {
    const { d, j } = this, m = MANERAS[this.nivel], { mejora } = d.aldeas[j], mios = d.edificios.filter((e) => e.j === j), hay = (t: EdificioId) => mios.filter((e) => e.t === t).length, centro = d.centro(j)!;
    const n = aldeanos.length, lugar = d.cupo(j), piden = mios.reduce((s, e) => s + e.cola.length, 0), libres = aldeanos.filter((u) => u.tarea.h === 'nada').length;
    const frutas = d.nodos.some((q) => q.t === 'frutal' && d.conoce(j, q) && d.hasta(q.x, q.y, centro) < 11), huertas = Math.min(m.huertas, Math.ceil(n * 0.34)) + (d.t > 500 ? libres : 0), facil = this.nivel === 'facil';
    const falta = (t: EdificioId, desde: number, min: number, cuantos = 1) => hay(t) < cuantos && d.t > desde && n >= min;
    const lista: [boolean, EdificioId, number][] = [
      [lugar < CUPO_MAX && !obras.some((e) => e.t === 'casa') && d.ocupa(j) + piden + 2 >= lugar, 'casa', 1],
      [falta('cuartel', m.arma * 0.6, 7), 'cuartel', 2],
      [d.hayAgua && (this.cruza || m.barcas > 1 || d.t > 300) && d.t - this.sinMuelle > 6 && falta('muelle', this.cruza ? m.arma * 0.9 : m.arma * 1.1, 7), 'muelle', 2],
      [!frutas && hay('huerta') < huertas, 'huerta', 1],
      [falta('tiro', m.arma * 1.3, 9), 'tiro', 2],
      [falta('caballeriza', facil ? 480 : m.arma * 2.6, 10), 'caballeriza', 2],
      [m.estudia > 0 && soldados > 4 && falta('fragua', m.arma * 2.4, 10), 'fragua', 2],
      [falta('mercado', facil ? 660 : 420, 10), 'mercado', 2],
      [m.dragones > 0 && mejora && hay('castillo') > 0 && !apuro && falta('horno', m.horno, 12), 'horno', 4],
      [mejora && hay('castillo') > 0 && falta('torre', 0, 6, m.torres), 'torre', 1],
      [this.nivel === 'dificil' && mejora && hay('castillo') > 0 && falta('cuartel', 0, 10, 2), 'cuartel', 2],
    ];
    if (hay('deposito') < 3 + d.t / 420 && n >= 8 && this.deposito(aldeanos)) return;
    for (const [hace, t, manos] of lista) {
      if (!hace) continue;
      const { costo } = EDIFICIOS_D[t];
      if (!puede(costo)) { if (!apuro) for (const r of RECURSOS_D) if (costo[r]) guarda[r] = (guarda[r] ?? 0) + costo[r]!; return; }
      if (t === 'muelle' ? this.muelle(aldeanos) : this.levantar(t, aldeanos, manos)) return;
    }
  }

  /** Salir a pelear, o volver si quedaron pocos. Con el tiempo se anima más: un duelo no puede quedar trabado. */
  private salir(soldados: Unidad[], centro: Edificio): void {
    const { d } = this, m = MANERAS[this.nivel], cuida = this.cuidado(), listos = soldados.filter((u) => u.tarea.h === 'nada' && !u.foco), pide = Math.min(m.sale + m.suma * this.salidas, 34), otro = d.centro(this.j ? 0 : 1);
    if (this.atacando) {
      if (soldados.length < Math.max(3, pide * 0.3) || (cuida && this.fuerza(soldados) < this.defensa() * cuida * 0.45 && (otro?.vida ?? 0) > 900)) { this.atacando = false; if (soldados.length && this.nivel !== 'facil') this.manda({ o: 'ir', u: soldados.map((u) => u.id), ...this.frente(centro) }); } else if (listos.length) { const b = this.objetivo(listos[0]); this.manda({ o: 'marchar', u: listos.map((u) => u.id), x: b.x, y: b.y }); }
    // también sale si ya no le entra más gente: esperar no lo va a hacer más fuerte
    } else if (d.t > m.paz && (soldados.length >= pide || (soldados.length >= m.sale && d.ocupa(this.j) >= d.cupo(this.j) - 3 && d.t > m.paz * 1.6)) && (d.ocupa(this.j) >= CUPO_MAX - 3 || this.fuerza(soldados) >= this.defensa() * cuida)) {
      this.atacando = true;
      this.salidas++;
      const b = this.objetivo(soldados[0]);
      this.manda({ o: 'marchar', u: soldados.map((u) => u.id), x: b.x, y: b.y });
    } else this.esperar(listos, centro);
  }

  /** Los que esperan se juntan adelante de la aldea. */
  private esperar(listos: Unidad[], centro: Edificio): void {
    const f = this.frente(centro), lejos = listos.filter((u) => (u.x - f.x) * (u.x - f.x) + (u.y - f.y) * (u.y - f.y) > 30);
    if (lejos.length) this.manda({ o: 'marchar', u: lejos.map((u) => u.id), ...f });
  }

  /** Con agua de por medio: junta a los soldados, los sube a las barcazas y los deja en la otra isla. */
  private cruzar(gente: Unidad[], todos: Unidad[], centro: Edificio): void {
    // los dragones no necesitan barco: van por su cuenta, de a dos o con quienes ya desembarcaron
    const soldados = todos.filter((u) => !u.d.vuela), vuelan = todos.filter((u) => u.d.vuela && u.tarea.h === 'nada' && !u.foco);
    if (vuelan.length && this.d.t > MANERAS[this.nivel].paz && (vuelan.length > 1 || soldados.some((u) => u.reg === this.suya))) { const b = this.objetivo(vuelan[0]); this.manda({ o: 'marchar', u: vuelan.map((u) => u.id), x: b.x, y: b.y }); }
    const { d } = this, m = MANERAS[this.nivel], alla = soldados.filter((u) => u.reg === this.suya), aca = soldados.filter((u) => u.reg !== this.suya), balsas = gente.filter((u) => u.t === 'balsa');
    const pelean = alla.filter((u) => u.tarea.h === 'nada' && !u.foco);
    if (pelean.length) { const b = this.objetivo(pelean[0]); this.manda({ o: 'marchar', u: pelean.map((u) => u.id), x: b.x, y: b.y }); }
    for (const b of balsas) {
      if (!b.dentro.length || b.tarea.h === 'bajar') continue;
      if (d.t - this.embarco > 24 || !aca.some((u) => u.tarea.h === 'subir' && u.tarea.b === b.id)) { const p = this.playa(b); if (p) this.manda({ o: 'bajar', b: b.id, ...p }); }
    }
    const listos = aca.filter((u) => u.tarea.h === 'nada' && !u.foco), libres = balsas.filter((b) => !b.dentro.length && b.tarea.h === 'nada'), pide = Math.min(m.sale + m.suma * this.salidas, m.balsas * 11);
    if (libres.length && d.t > m.paz && (listos.length >= pide || (alla.length > 2 && listos.length > 3)) && this.fuerza(soldados) >= this.defensa() * this.cuidado()) {
      this.embarco = d.t;
      this.salidas++;
      // la infantería y las arqueras primero, que ocupan menos
      const van = [...listos].sort((a, b) => a.d.cupo - b.d.cupo || a.id - b.id);
      for (const b of libres) {
        let lugar = d.lugarEn(b);
        const u: number[] = [];
        while (van.length && van[0].d.cupo <= lugar) { lugar -= van[0].d.cupo; u.push(van.shift()!.id); }
        if (u.length) this.manda({ o: 'subir', u, b: b.id });
      }
    } else this.esperar(listos, centro);
  }

  /** Dónde conviene desembarcar: cerca de la otra aldea, pero lejos de lo que ya sabe que dispara. */
  private playa(b: Unidad): Lugar | null {
    const { d } = this, c = this.otra(), tiran = d.edificios.filter((e) => e.j !== this.j && e.visto && e.d.dispara);
    let mejor: Lugar | null = null, v = Infinity;
    for (const [t] of d.mapa.orillas) {
      if (d.mapa.region[t] !== this.suya) continue;
      const x = (t % LADO_D) + 0.5, y = Math.floor(t / LADO_D) + 0.5;
      const q = d.hasta(x, y, c) + d.hasta(x, y, b) * 0.25 + tiran.reduce((s, e) => s + Math.max(0, e.d.dispara!.alcance + 2 - d.hasta(x, y, e)) * 4, 0);
      if (q < v) { v = q; mejor = { x, y }; }
    }
    return mejor;
  }

  /** Adónde mandar los barcos de guerra: al muelle del otro, o a rondar su costa. */
  private puertoRival(b: Unidad): Lugar | null {
    const { d } = this, m = d.edificios.find((e) => e.j !== this.j && e.visto && e.t === 'muelle' && d.regionDe(e) === b.reg);
    return m ?? (this.cruza ? this.playa(b) : null);
  }

  private cuidado(): number { return MANERAS[this.nivel].cuida * Math.max(0, Math.min(1, (840 - this.d.t) / 260)); }

  /** Cuánto pesa un grupo en una pelea: lo que aguanta por lo que pega. */
  private fuerza(l: Unidad[]): number {
    let n = 0;
    for (const u of l) if (esTropa(u.t)) n += Math.sqrt((u.vida * (1 + (u.d.coraza ?? 0) * 0.06) * this.d.danoDe(u.j, u.t) * (u.d.area ? 1.3 : 1) * (u.d.alcance > 3 ? 1.35 : 1) * (u.d.vuela ? 1.5 : 1)) / u.d.cadencia);
    return n;
  }

  // ------------------------------------------------------------ lo que sabe del otro

  /** Anota a los soldados que tiene a la vista, y se olvida de los que vio hace mucho. */
  private recordar(memoria: number): void {
    const { d, j, visto } = this;
    for (const u of d.unidades) if (u.j !== j && esTropa(u.t) && d.mira(j, u)) visto.set(u.id, { t: u.t, x: u.x, y: u.y, cuando: d.t, fuerza: this.fuerza([u]) });
    for (const [id, q] of visto) if (d.t - q.cuando > memoria || !d.unidad(id)) visto.delete(id);
  }
  private recordada(cerca?: Lugar): number {
    let n = 0;
    for (const q of this.visto.values()) if (!UNIDADES[q.t].mar && (!cerca || (q.x - cerca.x) * (q.x - cerca.x) + (q.y - cerca.y) * (q.y - cerca.y) < 260)) n += q.fuerza;
    return n;
  }
  /** La otra Gran Tinaja, o el lugar donde tiene que estar: justo del otro lado del mapa. */
  private otra(): Unidad | Edificio {
    const { d, j } = this, c = d.centro(j ? 0 : 1);
    if (c?.visto) return c;
    const [x, y] = CENTROS_D[j ? 0 : 1];
    return { k: 'u', x, y, d: UNIDADES.aldeano } as Unidad;
  }

  /** Lo que hay que vencer para entrar en la otra aldea: la gente que vio ahí, la que supone que no vio, y lo que dispara solo. */
  private defensa(): number {
    const { d, j } = this, c = this.otra();
    let n = Math.max(this.recordada(c), Math.min(450, (d.t - 150) * 0.85)) + 60;
    for (const e of d.edificios) if (e.j !== j && e.visto && e.d.dispara && e.avance >= 1) n += e.t === 'torre' ? 45 : e.t === 'castillo' ? 150 : d.aldeas[e.j].mejora ? 50 : 0;
    return n;
  }

  /** El explorador primero recorre todo; después, cada tanto se asoma a ver qué prepara el otro. */
  private espiar(gente: Unidad[], centro: Edificio): void {
    const { d } = this, e = gente.find((u) => u.t === 'explorador');
    if (!e || e.tarea.h !== 'nada') return;
    if (!this.manda({ o: 'explorar', u: [e.id] }) || this.nivel === 'facil' || this.cruza) return;
    if (d.t - this.asomo < 80) { if (d.hasta(e.x, e.y, centro) > 9) this.manda({ o: 'ir', u: [e.id], ...this.frente(centro) }); return; }
    this.asomo = d.t;
    const [a, b] = [[0, -11], [-11, 0], [-8, -8], [8, -9], [-9, 8]][this.vueltas++ % 5], s = this.j ? -1 : 1, c = this.otra();
    this.manda({ o: 'ir', u: [e.id], x: c.x + a * s, y: c.y + b * s });
  }

  private frente(c: Edificio): Lugar {
    const s = this.j ? -1 : 1;
    return { x: c.x + s * 4.5, y: c.y + s * 4.5 };
  }

  /** Qué conviene romper de lo que ya vio: lo que esté más a mano, con preferencia por la Gran Tinaja. */
  private objetivo(u: Unidad): Lugar {
    const c = this.otra();
    if (this.nivel === 'facil') return c;
    let mejor: Lugar = c, v = this.d.hasta(u.x, u.y, c) - 9;
    for (const e of this.d.edificios) if (e.j !== this.j && e.visto && !e.d.dispara && !e.d.agua && !e.d.muro && e.avance >= 1 && this.d.regionDe(e) === u.reg) { const q = this.d.hasta(u.x, u.y, e) + (e.t === 'huerta' ? 3 : 0); if (q < v) { v = q; mejor = e; } }
    return mejor;
  }

  // ------------------------------------------------------------ la aldea

  private aQuien(e: Edificio, gente: Unidad[], van: (t: UnidadId) => number): UnidadId | null {
    const { d, j } = this, { mejora } = d.aldeas[j], m = MANERAS[this.nivel], hay = (t: UnidadId) => gente.filter((u) => u.t === t).length, contra = (...l: UnidadId[]) => [...this.visto.values()].filter((q) => l.includes(q.t)).length;
    // a los dragones solo les llegan las flechas
    const dragones = contra('dragonfuego', 'dragonpiedra');
    if (e.t === 'cuartel' && dragones && this.nivel !== 'facil' && hay('arquera') < dragones * 6) return null;
    if (e.t === 'cuartel') return mejora && contra('jinete', 'caballero') < 3 && hay('lancero') >= 2 ? 'espadachina' : 'lancero';
    if (e.t === 'tiro') return hay('arquera') <= hay('lancero') + hay('espadachina') + 2 + dragones * 7 ? 'arquera' : null;
    if (e.t === 'caballeriza') {
      if (!van('explorador') && this.nivel !== 'facil' && !this.cruza) return 'explorador';
      return van('jinete') + van('caballero') < m.jinetes + (contra('arquera') > 4 ? 2 : 0) ? (mejora && van('caballero') <= van('jinete') ? 'caballero' : 'jinete') : null;
    }
    if (hay('cucharon') < 2 && hay('espadachina') + hay('lancero') + hay('golem') > 3) return 'cucharon';
    return van('golem') < 3 ? 'golem' : van('cucharon') < 3 ? 'cucharon' : 'golem';
  }

  /** Qué estudiar: lo que le sirve a más gente de la que tiene. */
  private estudiar(e: Edificio, tropa: Unidad[], puede: (c: CostoD) => boolean): void {
    const { d, j } = this, { tec } = d.aldeas[j], lejos = tropa.filter((u) => u.d.tiro === 'flecha').length, monta = tropa.filter((u) => u.d.monta).length, tope = MANERAS[this.nivel].estudia;
    const l: [TecnicaId, number][] = [['corazas', tropa.length * 1.1], ['filo', tropa.length - lejos], ['puntas', lejos + 2], ['herraduras', monta], ['herramientas', d.t < 600 ? 7 : 4]];
    l.sort((a, b) => b[1] / (1 + tec[b[0]]) - a[1] / (1 + tec[a[0]]));
    for (const [t, n] of l) {
      const q = d.siguienteDe(j, t);
      if (n > 1 && q && tec[t] < tope && puede(q.costo) && !this.manda({ o: 'investigar', e: e.id, t })) return;
    }
  }

  /** En el mercado: vende lo que le sobra para conseguir lo que le falta. */
  private comerciar(guarda: CostoD): void {
    const { d, j } = this, { rec } = d.aldeas[j];
    const falta = RECURSOS_D.filter((r) => rec[r] < Math.max(guarda[r] ?? 0, r === 'oro' ? 90 : r === 'comida' ? 60 : 0)).sort((a, b) => rec[a] - (guarda[a] ?? 0) - rec[b] + (guarda[b] ?? 0))[0];
    if (!falta) return;
    const sobra = RECURSOS_D.filter((r) => r !== falta && rec[r] - (guarda[r] ?? 0) > 260).sort((a, b) => rec[b] - (guarda[b] ?? 0) - rec[a] + (guarda[a] ?? 0))[0];
    if (sobra && d.cambio(j, sobra, falta) >= 38) this.manda({ o: 'cambiar', de: sobra, a: falta });
  }

  /** Casi sin gente y con el otro encima: se rinde, para no estirar una partida que ya está decidida. */
  private perdido(gente: number, centro: Edificio): boolean {
    const { d, j } = this;
    if (gente > 4 || d.t < 200) return false;
    const suyos = d.unidades.filter((u) => u.j !== j && esTropa(u.t) && d.mira(j, u));
    return suyos.length > 5 && suyos.some((u) => d.hasta(u.x, u.y, centro) < 14) && this.fuerza(d.gente(j)) < 60;
  }

  /** Alguien entró a la aldea: todos a defender. Si no alcanza, ayudan los aldeanos que estén cerca. */
  private defender(aldeanos: Unidad[], soldados: Unidad[], centro: Edificio): void {
    const { d, j } = this, vienen = d.unidades.filter((u) => u.j !== j && d.hasta(u.x, u.y, centro) < 11 && d.mira(j, u) && (!u.d.civil || (u.t === 'aldeano' && d.hasta(u.x, u.y, centro) < 6)));
    if (!vienen.length || d.t - this.apuro < 2.5) return;
    this.apuro = d.t;
    const q = vienen.find((u) => !u.d.mar) ?? vienen[0], cerca = soldados.filter((u) => u.tarea.h !== 'marchar' || d.hasta(u.x, u.y, centro) < 14).filter((u) => !u.foco && u.tarea.h !== 'subir' && u.reg === d.regionDe(centro) && (!q.d.mar || u.d.alcance > 3));
    if (cerca.length) this.manda({ o: 'marchar', u: cerca.map((u) => u.id), x: q.x, y: q.y });
    if (this.nivel === 'facil' || q.d.mar || soldados.length >= vienen.length || vienen.length > 2) return;
    const manos = aldeanos.filter((u) => d.hasta(u.x, u.y, centro) < 6 && u.tarea.h !== 'atacar').slice(0, 5);
    if (manos.length > 2) this.manda({ o: 'atacar', u: manos.map((u) => u.id), a: q.id });
  }

  /** Reparte a los aldeanos libres según lo que más falta. */
  private repartir(aldeanos: Unidad[], barcas: Unidad[], guarda: CostoD, castillo: boolean): void {
    const { d, j } = this, m = MANERAS[this.nivel], yo = d.aldeas[j], van: Record<RecursoD, number> = { comida: barcas.length, madera: 0, piedra: 0, oro: 0 };
    for (const u of barcas) if (u.tarea.h === 'nada') this.manda({ o: 'oficio', u: [u.id], r: 'comida' });
    for (const u of aldeanos) if (u.tarea.h === 'juntar') van[u.tarea.r]++;
    const n = aldeanos.length, tarde = d.t > m.mejora * 0.75;
    const quiere: Record<RecursoD, number> = {
      comida: n * (tarde ? 0.4 : 0.52), madera: n * (tarde ? 0.28 : 0.4), oro: tarde ? n * 0.24 : n > 7 ? n * 0.12 : 0, piedra: yo.mejora && (!castillo || yo.rec.piedra < 120) ? Math.max(2, n * 0.17) : tarde && yo.rec.piedra < 100 ? 1 : 0,
    };
    // más gente a lo que escasea, contando lo que está guardando, y menos a lo que sobra
    const meta: Record<RecursoD, number> = { comida: 220, madera: 170, oro: 130, piedra: 90 };
    for (const r of RECURSOS_D) quiere[r] *= Math.max(0.3, Math.min(1.7, 1.7 - ((yo.rec[r] - (guarda[r] ?? 0)) / meta[r]) * 0.8));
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

  /** El muro del frente: dos tramos que hacen esquina del lado por donde viene el otro, con una puerta en cada uno. Los costados quedan abiertos. */
  private cercar(aldeanos: Unidad[], puede: (c: CostoD) => boolean): void {
    const { d, j } = this, m = MANERAS[this.nivel], c = d.centro(j)!, s = j ? -1 : 1, muro: EdificioId = m.muro === 2 ? 'muro' : 'empalizada', puerta: EdificioId = m.muro === 2 ? 'puerta_p' : 'puerta_m';
    if (!m.muro || d.t < m.cerca) return;
    const manos = () => { const l: number[] = []; for (let i = 0; i < 3; i++) { const u = this.cercano(aldeanos.filter((q) => !l.includes(q.id)), c.x + s * 9, c.y + s * 9); if (u) l.push(u.id); } return l; };
    if (!this.cercado) {
      const R = 12, a = Math.floor(c.x) + s * R, b = Math.floor(c.y) + s * R, x1 = Math.floor(c.x) - s * 2, y1 = Math.floor(c.y) - s * 2, n = 2 * (R + 3), { costo } = EDIFICIOS_D[muro];
      if (Math.min(a, b, x1, y1) < 1 || Math.max(a, b, x1, y1) > LADO_D - 2) { this.cercado = true; return; }
      if (!puede(Object.fromEntries(RECURSOS_D.filter((r) => costo[r]).map((r) => [r, costo[r]! * n])))) return;
      this.cercado = true;
      this.manda({ o: 'muralla', u: manos(), t: muro, x: a, y: y1, a, b });
      this.manda({ o: 'muralla', u: manos(), t: muro, x: a - s, y: b, a: x1, b });
      this.puertas = [[a, Math.floor(c.y) + s * 5], [Math.floor(c.x) + s * 5, b]];
      return;
    }
    if (!this.puertas.length || !puede(EDIFICIOS_D[puerta].costo)) return;
    // la puerta va en el tramo ya terminado que quede más cerca de donde la pensó
    const [x, y] = this.puertas[0], tramos = d.edificios.filter((e) => e.j === j && e.d.muro && !e.d.paso && (e.x0 === x || e.y0 === y)).sort((p, q) => d.hasta(x + 0.5, y + 0.5, p) - d.hasta(x + 0.5, y + 0.5, q));
    if (!tramos.length) { this.puertas.shift(); return; }
    if (tramos[0].avance >= 1 && !this.manda({ o: 'levantar', u: manos().slice(0, 1), t: puerta, x: tramos[0].x0, y: tramos[0].y0 })) this.puertas.shift();
  }

  /** Busca un lugar para un edificio, dejando un pasillo alrededor, y manda a construirlo. */
  private levantar(t: EdificioId, aldeanos: Unidad[], manos: number, cerca?: Lugar): boolean {
    const { d, j } = this, c = cerca ?? d.centro(j), n = EDIFICIOS_D[t].lado, s = j ? -1 : 1, aire = t === 'deposito' ? 0 : 1;
    if (!c) return false;
    // los cuarteles van adelante; las casas y las huertas, atrás
    const ideal = cerca ? 0 : ['cuartel', 'tiro', 'caballeriza', 'castillo', 'torre'].includes(t) ? 1 : -1;
    const puertas = d.edificios.filter((e) => e.j === j && e.d.paso);
    let mejor: [number, number] | null = null, v = Infinity;
    const R = cerca ? 5 : 11;
    for (let y = Math.floor(c.y) - R; y <= c.y + R; y++) for (let x = Math.floor(c.x) - R; x <= c.x + R; x++) {
      if (x < 1 || y < 1 || x + n > LADO_D - 1 || y + n > LADO_D - 1 || !d.cabe(j, t, x, y)) continue;
      const u = x + n / 2, w = y + n / 2, dx = u - c.x, dy = w - c.y, lejos = Math.sqrt(dx * dx + dy * dy), min = cerca ? 1 : t === 'huerta' ? 4 : 5;
      // adelante de una puerta no se construye
      if (lejos < min || puertas.some((e) => Math.abs(e.x - u) < n / 2 + 1.6 && Math.abs(e.y - w) < n / 2 + 1.6)) continue;
      const q = lejos * (cerca ? 1 : 0.9) - ideal * s * (dx + dy) * 0.34 + (this.apretado(x, y, n, aire) ? 6 : 0) + (d.mapa.aSenda(u, w) < n / 2 + 0.4 ? 2.5 : 0);
      if (q < v) { v = q; mejor = [x, y]; }
    }
    return mejor !== null && this.construir(t, aldeanos, manos, ...mejor);
  }

  /** El muelle: en la orilla más cercana de las que ya vio, y si se puede cerca de los peces. */
  private muelle(aldeanos: Unidad[]): boolean {
    const { d, j } = this, c = d.centro(j)!, peces = d.nodos.filter((n) => NODOS[n.t].mar && d.conoce(j, n)), n = EDIFICIOS_D.muelle.lado;
    const l: [number, number, number][] = [];
    for (const [t, m] of d.mapa.orillas) {
      if (d.mapa.region[t] !== d.regionDe(c)) continue;
      const mx = m % LADO_D, my = Math.floor(m / LADO_D), lejos = d.hasta(mx, my, c);
      if (lejos < 26) for (const [a, b] of [[0, 0], [1 - n, 0], [0, 1 - n], [1 - n, 1 - n]]) l.push([lejos + peces.reduce((k, p) => Math.min(k, d.hasta(mx, my, p)), 12) * 0.6, mx + a, my + b]);
    }
    l.sort((a, b) => a[0] - b[0]);
    let pruebas = 0;
    for (const [, x, y] of l) if (d.cabe(j, 'muelle', x, y)) { if (this.construir('muelle', aldeanos, 2, x, y)) return true; if (++pruebas > 7) break; }
    this.sinMuelle = d.t;
    return false;
  }

  private construir(t: EdificioId, aldeanos: Unidad[], manos: number, x: number, y: number): boolean {
    const n = EDIFICIOS_D[t].lado, l: number[] = [];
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
      const u = l[0], cerca = d.edificios.filter((e) => e.j === j && e.d.recibe === 'aldeano').reduce((m, e) => Math.min(m, d.hasta(u.x, u.y, e)), 99);
      if (cerca > 5.5) return this.levantar('deposito', l, 1, { x: u.x, y: u.y });
    }
    return false;
  }
}
