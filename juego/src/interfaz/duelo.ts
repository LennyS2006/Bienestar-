import { app, suena } from '../app';
import { COLA_MAX, CONSTRUIBLES, EDIFICIOS_D, MAPAS_D, MEJORA, MERCADO, MUROS, RECURSOS_D, TECNICAS, TECNICA_IDS, UNIDADES, UNIDAD_IDS, esTecnica, esTropa, type CostoD, type EdificioId, type MapaId, type NivelRival, type RecursoD, type TecnicaId } from '../datos/duelo';
import { LIGAS, ligaDe } from '../datos/logros';
import type { EscenaDuelo } from '../escena/duelo';
import { laminaDe, soltarHojas } from '../escena/hojas';
import { DRAGONES_D, del, desvestir, vestir } from '../escena/tinte';
import { Duelo, type Bando, type Edificio, type SucesoD, type Unidad } from '../nucleo/duelo';
import { PartidaLinea } from '../nucleo/duelo_linea';
import { semillaPara } from '../nucleo/duelo_mapa';
import { PartidaSola, type Conductor } from '../nucleo/duelo_partida';
import { DUELOS_DIA, type NivelDuelo } from '../nucleo/juego';
import { nube } from '../nube/nube';
import type { Sala } from '../nube/sala';
import { laureles } from './comun';
import { boton, dib, h, hoy, precio, retrato } from './dom';
import type { Interfaz } from './interfaz';
import { PlanitoD } from './planito';

/** Con quién se juega. */
export interface Contrario { nombre: string; retrato: string; nivel: NivelDuelo }
/** Las tres maneras de jugar de la máquina. */
export const CONTRARIOS: Record<NivelRival, Contrario & { texto: string; fama: string }> = {
  facil: { nombre: 'Tilo, el aprendiz', retrato: 'aldeano', nivel: 'facil', fama: 'Tranquilo', texto: 'Se distrae mirando pájaros. Bueno para aprender.' },
  normal: { nombre: 'Doña Cántara', retrato: 'aldeana', nivel: 'normal', fama: 'Parejo', texto: 'Ordenada y paciente. Junta mucho y después sale con todo.' },
  dificil: { nombre: 'Capitana Ceniza', retrato: 'espadachina', nivel: 'dificil', fama: 'Bravo', texto: 'No pierde un segundo. Ataca donde duele y vuelve por más.' },
};

const ICONO_D: Record<RecursoD, string> = { comida: 'i_comida', madera: 'i_madera', piedra: 'i_piedra', oro: 'i_moneda' };
const NOMBRE_D: Record<RecursoD, string> = { comida: 'Frutas', madera: 'Madera', piedra: 'Piedra', oro: 'Oro' };
const HACE: Record<RecursoD, string> = { comida: 'Recoge frutas', madera: 'Tala en el monte', piedra: 'Pica piedra', oro: 'Saca oro' };
const EL: Record<RecursoD, string> = { comida: 'la comida', madera: 'la madera', piedra: 'la piedra', oro: 'el oro' };
/** Lo que suma cada nivel de la fragua, en dos palabras. */
const SUBE: Record<TecnicaId, string> = { filo: '+15 % daño', puntas: '+15 % flechas', corazas: '+15 % vida', herraduras: '+10 % montados', herramientas: '+12 % juntar' };
const reloj = (seg: number) => `${Math.floor(seg / 60)}:${String(Math.floor(seg) % 60).padStart(2, '0')}`;
const caraDe = (u: Unidad) => (u.t === 'aldeano' ? (u.id % 2 ? 'aldeano' : 'aldeana') : retratoDe(u.t));
const retratoDe = (t: string) => DRAGONES_D[t]?.especie ?? t;
const cortoDe = (t: keyof typeof UNIDADES) => UNIDADES[t].corto ?? UNIDADES[t].nombre;

/** Qué mapa se quiere: cualquiera, con agua, sin agua o uno en especial. */
export type Terreno = 'azar' | 'agua' | 'seco' | MapaId;
export const semillaDe = (t: Terreno, desde = Date.now() >>> 0): number => (t === 'azar' ? desde : semillaPara((m) => (t === 'agua' || t === 'seco' ? MAPAS_D[m].agua === (t === 'agua') : m === t), desde));

function haciendo(u: Unidad): string {
  const k = u.tarea;
  if (u.d.lugar && u.dentro.length && k.h !== 'bajar') return 'Toca la tierra para bajar';
  if (k.h === 'juntar') return k.f === 'lleva' ? (u.t === 'barca' ? 'Lleva la pesca' : 'Lleva su carga') : u.t === 'barca' ? 'Pesca' : HACE[k.r];
  return { nada: esTropa(u.t) ? 'De guardia' : 'Sin hacer nada', ir: 'En camino', marchar: 'En marcha', atacar: 'Pelea', obra: 'Construye', huir: 'Se refugia', explorar: 'Explora', subir: 'Va a la barcaza', bajar: 'Lleva gente' }[k.h];
}

/** El dibujo de un edificio con el color propio, como se ve en la isla. */
function figurita(id: string, alto: number, ancho: number): HTMLElement {
  const n = del(id, 0), f = app.motor.textures.get(laminaDe(n)).get(n), k = Math.min(alto / f.cutHeight, ancho / f.cutWidth), w = Math.round(f.cutWidth * k), a = Math.round(f.cutHeight * k), c = h('canvas', { width: w * 2, height: a * 2, style: `width:${w}px;height:${a}px`, 'aria-hidden': 'true' }) as HTMLCanvasElement, g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, w * 2, a * 2);
  return c;
}

interface Orden_ { id: string; figura: Node; texto: string; costo?: CostoD; no?: () => string | null; fn: () => void; clase?: string; cuenta?: () => number | string;
  /** una línea chica debajo del nombre */
  sub?: string }
interface Paso { texto: string; listo: () => boolean; marca?: () => { x: number; y: number } | null; boton?: string }

/** Un duelo de aldeas: lo que se ve encima de la isla y las órdenes que se dan con los botones. */
export class DueloUI {
  enCurso = false;
  private c: Conductor | null = null;
  private con: Contrario = CONTRARIOS.facil;
  private barra: HTMLElement | null = null;
  private plano: PlanitoD | null = null;
  private tic = 0;
  private vuelta = 0;
  private firma = '';
  /** qué lista de cosas para construir está abierta */
  private menu: '' | 'todo' | 'muros' = '';
  private vivos: (() => void)[] = [];
  private pasos: Paso[] = [];
  private paso = 0;
  private pasoVisto = -1;
  private ultimoLibre = 0;
  private alarma = { t: -1e9, x: 0, y: 0 };
  private toqueEjercito = 0;
  private quedo = false;
  /** lo que se entrega en el mercado */
  private das: RecursoD | null = null;
  /** ya no queda nada por descubrir */
  private todoVisto = false;
  private avisado = false;

  constructor(private readonly ui: Interfaz) {}

  private get e(): EscenaDuelo { return this.ui.duelos; }

  /** Lo que tapan las barras. */
  margen(): { arriba: number; abajo: number } {
    const k = 1 / app.motor.scale.zoom;
    return { arriba: 44 * k, abajo: 84 * k };
  }

  /** Un duelo contra la máquina. */
  contraMaquina(nivel: NivelRival, terreno: Terreno = 'azar'): Promise<void> {
    const ganados = app.juego.medida('duelo'), yo: Bando = ganados && Math.random() < 0.5 ? 1 : 0, semilla = semillaDe(terreno);
    return this.empezar(CONTRARIOS[nivel], () => new PartidaSola(new Duelo(semilla), yo, nivel));
  }

  /** Un duelo contra otra persona, que ya entró a la misma sala. */
  async contraPersona(s: Sala): Promise<void> {
    await this.empezar({ nombre: await nube.nombreDe(s.otro), retrato: 'espadachina', nivel: 'linea' }, () => {
      const c = new PartidaLinea(new Duelo(s.semilla), s.yo, s.canal);
      c.alFallar = (no) => this.ui.aviso(no, 'mal');
      return c;
    });
    if (!(this.c instanceof PartidaLinea)) s.canal.cerrar();
  }

  async empezar(con: Contrario, hace: () => Conductor): Promise<void> {
    if (this.enCurso || this.ui.batalla.enCurso) return;
    this.enCurso = true;
    this.quedo = false;
    this.con = con;
    this.ui.cerrar();
    this.ui.mostrarHud(false);
    const lugar = h('small', { class: 'lugar' }), cortina = h('div', { class: 'cortina' }, h('strong', null, 'Duelo de aldeas'), h('small', null, `Contra ${con.nombre}`), lugar);
    this.ui.raiz.append(cortina);
    suena('musica:batalla');
    await new Promise((r) => setTimeout(r, 260));
    const s = app.motor.scene, { e } = this;
    try {
      soltarHojas(app.motor, []);
      const c = this.c = hace(), { nombre, texto } = MAPAS_D[c.d.mapa.id];
      lugar.replaceChildren(h('b', null, nombre), ` · ${texto}`);
      await vestir(app.motor, c.d.hayAgua);
      const creada = new Promise<void>((r) => e.events.once('create', () => r()));
      s.sleep('Aldea');
      e.margen = this.margen();
      s.start('Duelo', { c });
      // un momento para leer qué lugar tocó
      await Promise.all([creada, new Promise((r) => setTimeout(r, 900))]);
    } catch (err) {
      console.error(err);
      this.c?.cerrar?.();
      this.c = null;
      await this.volver();
      cortina.remove();
      this.ui.aviso('No se pudo cargar el duelo. Revisa la conexión y prueba otra vez.', 'mal');
      return;
    }
    this.armar();
    await new Promise((r) => setTimeout(r, 420));
    cortina.classList.add('sale');
    setTimeout(() => cortina.remove(), 320);
    e.alAvisar = (t) => this.ui.aviso(t);
    e.alElegir = () => { if (e.modo || !e.gente().some((u) => u.t === 'aldeano')) this.menu = ''; this.pintar(); };
    e.alSuceso = (q) => this.pasa(q);
    e.alTerminar = () => void this.terminar();
    e.marca = () => (e.modo ? null : this.pasos[this.paso]?.marca?.() ?? null);
    if (con.nivel !== 'linea') await this.ui.dialogo(this.ui.unaVez('duelo', ['Gana quien derribe la Gran Tinaja de la otra aldea. Hay que encontrarla: el mapa está sin descubrir.']));
    this.c.pausa = false;
    this.tic = window.setInterval(() => this.pintar(), 110);
    this.pintar();
  }

  // ------------------------------------------------------------ la barra

  private armar(): void {
    const c = this.c!, { d, yo } = c, sola = c instanceof PartidaSola ? c : null, doble = h('button', { type: 'button', class: 'interruptor', 'aria-pressed': 'false', al: { click: () => { sola!.velocidad = sola!.velocidad > 1 ? 1 : 2; suena('toque'); doble.classList.toggle('activo', sola!.velocidad > 1); doble.setAttribute('aria-pressed', String(sola!.velocidad > 1)); } } }, '×2');
    this.menu = '';
    this.firma = '';
    this.vuelta = this.ultimoLibre = this.paso = 0;
    this.pasoVisto = -1;
    this.alarma.t = -1e9;
    this.das = null;
    this.todoVisto = this.avisado = false;
    this.plano = new PlanitoD(d, yo, this.e.paisaje.plano, () => this.e.marco(), (x, y) => this.e.mirar(x, y, 160));
    this.pasos = app.juego.medida('duelo') || this.con.nivel === 'linea' ? [] : this.guia();
    const rapido = (id: string, icono: Node, texto: string, fn: () => void) => h('button', { type: 'button', class: 'd-rapido', 'data-id': id, 'aria-label': texto, al: { click: fn } }, icono, h('b', null, ''), h('span', null, texto));
    this.barra = h('div', { class: 'hud-batalla duelo' },
      h('header', null,
        h('div', { class: 'd-rec' }, RECURSOS_D.map((r) => h('span', { class: 'ficha-rec', 'data-r': r, title: NOMBRE_D[r] }, dib(ICONO_D[r], 21), h('b', null, '0'), h('span', { class: 'd-n', title: 'aldeanos en eso' }, '0'))), h('span', { class: 'ficha-rec', 'data-r': 'gente', title: 'Gente y lugar en las casas' }, dib('i_poblacion', 21), h('b', null, '0/0'))),
        h('div', { class: 'junto' }, h('p', { class: 'marcador' }, h('span', { title: this.con.nombre }, retrato(this.con.retrato, 26), h('b', { id: 'd-rival' }, '?')), h('span', null, dib('i_reloj', 20), h('b', { id: 'd-tiempo' }, '0:00'))),
          sola && doble, h('button', { type: 'button', class: 'interruptor', 'aria-label': 'Menú', al: { click: () => { suena('toque'); void this.salir(); } } }, sola ? '❚❚' : '☰'))),
      h('div', { class: 'd-lado' },
        rapido('ver', dib('i_ataque', 27), 'Ataque', () => { suena('toque'); this.e.mirar(this.alarma.x, this.alarma.y); }),
        rapido('libres', retrato('aldeano', 32), 'Libres', () => this.libre()),
        rapido('ejercito', dib('i_ataque', 27), 'Ejército', () => this.ejercito()),
        rapido('aldea', dib('i_poblacion', 27), 'Aldea', () => { const q = d.centro(yo); if (!q) return; suena('toque'); this.e.eligeEdificio(q.id); this.e.mirar(q.x, q.y); })),
      h('div', { class: 'd-guia oculta' }),
      h('footer', null, this.plano.nodo, h('div', { class: 'd-mando oculta' })));
    this.ui.raiz.append(this.barra);
    this.pintar();
  }

  /** Quienes están sin hacer nada: aldeanos, barcas de pesca y el explorador, mientras quede algo por descubrir. */
  private ociosos(): Unidad[] {
    const { d, yo } = this.c!;
    return d.unidades.filter((u) => u.j === yo && u.tarea.h === 'nada' && (u.t === 'aldeano' || u.t === 'barca' || (u.t === 'explorador' && !this.todoVisto)));
  }

  /** Elige al próximo que no está haciendo nada. */
  private libre(): void {
    const l = this.ociosos();
    if (!l.length) { this.ui.aviso('Todos están trabajando', 'bien'); suena('toque'); return; }
    const u = l.find((q) => q.id > this.ultimoLibre) ?? l[0];
    this.ultimoLibre = u.id;
    suena('toque');
    this.e.elige([u.id]);
    this.e.mirar(u.x, u.y);
  }

  /** Elige a toda la tropa; el segundo toque lleva la vista con ella. Los barcos de guerra van aparte, si hay de los dos. */
  private ejercito(): void {
    const { d, yo } = this.c!, todos = d.gente(yo).filter((u) => esTropa(u.t)), tierra = todos.filter((u) => !u.d.mar), l = tierra.length ? tierra : todos, ahora = performance.now();
    if (!l.length) { this.ui.aviso('Todavía no tienes soldados: levanta un cuartel'); suena('no'); return; }
    suena('toque');
    this.e.elige(l.map((u) => u.id));
    if (ahora - this.toqueEjercito < 900) { const u = l[Math.floor(l.length / 2)]; this.e.mirar(u.x, u.y); }
    this.toqueEjercito = ahora;
  }

  private costo(c: CostoD): HTMLElement {
    const { rec } = this.c!.d.aldeas[this.c!.yo], p = (Object.entries(c) as [RecursoD, number][]).map(([r, n]) => { const e = h('span', { class: 'cuanto' }, dib(ICONO_D[r], 14), h('b', null, String(n))); this.vivos.push(() => e.classList.toggle('falta', rec[r] < n)); return e; });
    return h('span', { class: 'd-costo' }, p);
  }

  private orden(o: Orden_): HTMLElement {
    const e = h('button', { type: 'button', class: `d-orden ${o.clase ?? ''}`, 'data-id': o.id, al: { click: () => { const no = o.no?.(); if (no) { this.ui.aviso(no, 'mal'); suena('no'); return; } o.fn(); this.pintar(); } } }, h('span', { class: 'figura' }, o.figura), h('span', { class: 'rotulo' }, o.texto), o.sub && h('span', { class: 'd-sub' }, o.sub), o.costo && this.costo(o.costo));
    if (o.no) this.vivos.push(() => e.classList.toggle('apagado', Boolean(o.no!())));
    if (o.cuenta) { const g = h('i', { class: 'd-cuantos' }); e.append(g); this.vivos.push(() => { const n = o.cuenta!(); g.textContent = n ? String(n) : ''; }); }
    return e;
  }

  /** Lo que cambia de forma en la barra de abajo. Mientras sea igual no se rehace, para no perder un toque. */
  private forma(): string {
    const { e } = this, d = this.c!.d, m = e.modo;
    if (m) return `${m.que}|${m.que === 'punto' ? m.e : m.t}`;
    const l = e.gente();
    if (l.length) return `g|${this.menu}|${l.length === 1 ? l[0].id : [...new Set(l.map((u) => u.t))].sort().join()}`;
    const q = e.elegido ? d.edificio(e.elegido) : undefined;
    return q ? `e|${q.id}|${q.avance >= 1}|${d.aldeas[q.j].mejora}|${q.cola.map((c) => c.t).join()}|${q.t === 'fragua' ? Object.values(d.aldeas[q.j].tec).join('') : q.t === 'mercado' ? this.das : ''}` : '';
  }

  private rehacer(): void {
    const caja = this.barra!.querySelector<HTMLElement>('.d-mando')!, { e } = this, { d } = this.c!, m = e.modo;
    this.vivos = [];
    const l = e.gente(), q = e.elegido ? d.edificio(e.elegido) : undefined;
    const pon = (quien: Node[], ordenes: HTMLElement[], clase = '') => { const fila = ordenes.find((o) => o.classList.contains('d-fila')); caja.className = `d-mando ${clase}`; caja.replaceChildren(h('div', { class: 'd-quien' }, quien), h('div', { class: 'd-ordenes' }, ordenes.filter((o) => o !== fila)), ...(fila ? [fila] : [])); this.barra!.classList.toggle('sin-plano', clase === 'menu'); this.hayMas(caja); };
    if (m?.que === 'poner') this.mandoPoner(pon, m.t);
    else if (m?.que === 'muro') this.mandoMuro(pon, m.t);
    else if (m?.que === 'punto') pon([h('div', null, h('strong', null, 'Punto de reunión'), h('small', null, 'Toca dónde van a esperar. Si tocas frutas o una mina, los aldeanos nuevos empiezan ahí.'))], [boton('Cancelar', () => { e.quitarModo(); this.pintar(); }, { clase: 'chico claro' })], 'ancho');
    else if (l.length) this.mandoGente(pon, l);
    else if (q) this.mandoEdificio(pon, q);
    else { caja.className = 'd-mando oculta'; this.barra!.classList.remove('sin-plano'); }
  }

  /** Si la fila no entra entera, una flecha avisa que hay más a la derecha y la corre. */
  private hayMas(caja: HTMLElement): void {
    const fila = caja.querySelector<HTMLElement>('.d-ordenes');
    if (!fila || fila.scrollWidth - fila.clientWidth < 12) return;
    const mas = h('button', { type: 'button', class: 'd-mas', 'aria-label': 'Ver más', al: { click: () => { suena('toque'); fila.scrollTo({ left: fila.scrollWidth, behavior: 'smooth' }); } } }, '›');
    fila.addEventListener('scroll', () => mas.classList.toggle('oculta', fila.scrollLeft + fila.clientWidth > fila.scrollWidth - 12), { passive: true });
    caja.append(mas);
  }

  private mandoPoner(pon: (q: Node[], o: HTMLElement[], c?: string) => void, t: EdificioId): void {
    const f = EDIFICIOS_D[t], { e } = this, nota = h('small');
    this.vivos.push(() => { const m = e.modo, no = m?.que === 'poner' ? m.no : null; nota.textContent = no ?? 'Arrástralo o toca dónde va'; nota.classList.toggle('falta', Boolean(no)); });
    pon([figurita(f.dibujo, 52, 66), h('div', null, h('strong', null, f.nombre), nota)], [
      boton('Cancelar', () => { e.quitarModo(); this.menu = f.muro ? 'muros' : 'todo'; this.pintar(); }, { clase: 'chico claro' }),
      boton('Construir aquí', () => { e.confirmar(e.gente().filter((u) => u.t === 'aldeano').map((u) => u.id)); this.menu = ''; this.pintar(); }, { clase: 'chico verde' }),
    ], 'ancho');
  }

  /** Trazar un muro con el dedo. Después de cada tramo se puede seguir con otro. */
  private mandoMuro(pon: (q: Node[], o: HTMLElement[], c?: string) => void, t: EdificioId): void {
    const f = EDIFICIOS_D[t], { e } = this, { d, yo } = this.c!, nota = h('small'), [r, n] = Object.entries(f.costo)[0] as [RecursoD, number], cuesta = h('b', null, '0'), costo = h('span', { class: 'cuanto' }, dib(ICONO_D[r], 16), cuesta);
    const listo = boton('Listo', () => { e.quitarModo(); this.menu = ''; suena('toque'); this.pintar(); }, { clase: 'chico claro' });
    const hace = boton('Construir', () => { const m = e.modo; if (m?.que !== 'muro' || !m.hay) { this.ui.aviso('Arrastra el dedo por donde va el muro'); suena('no'); return; } e.levantarMuro(e.gente().filter((u) => u.t === 'aldeano').map((u) => u.id)); this.pintar(); }, { clase: 'chico verde' });
    hace.append(costo);
    this.vivos.push(() => {
      const m = e.modo;
      if (m?.que !== 'muro') return;
      m.alcanza = d.alcanzaPara(yo, t);
      const van = Math.min(m.n, m.alcanza), falta = m.hay && van < m.n;
      nota.textContent = !m.hay ? 'Arrastra el dedo por donde va' : !m.n ? 'Ahí no entra' : falta ? `Alcanza para ${van} de ${m.n}` : `${m.n} ${m.n === 1 ? 'tramo' : 'tramos'}. Mueve las puntas`;
      nota.classList.toggle('falta', m.hay && (falta || !m.n));
      cuesta.textContent = String(m.n * n);
      costo.classList.toggle('falta', falta);
      costo.classList.toggle('oculta', !m.hay);
      hace.classList.toggle('apagado', !van);
    });
    pon([figurita(f.dibujo, 52, 60), h('div', null, h('strong', null, f.nombre), nota)], [listo, hace], 'ancho');
  }

  private mandoGente(pon: (q: Node[], o: HTMLElement[], c?: string) => void, l: Unidad[]): void {
    const { e } = this, { d, yo } = this.c!, ids = () => e.gente().map((u) => u.id), aldeanos = l.every((u) => u.t === 'aldeano'), barcos = l.every((u) => u.d.mar), mezcla = [...new Set(l.map((u) => u.t))];
    let quien: Node[];
    if (l.length === 1) {
      const u = l[0], que = h('small'), vida = h('i');
      this.vivos.push(() => { que.textContent = haciendo(u); vida.style.transform = `scaleX(${Math.max(0, u.vida / u.max).toFixed(3)})`; });
      quien = [retrato(caraDe(u), 46), h('div', null, h('strong', null, u.t === 'aldeano' && u.id % 2 === 0 ? 'Aldeana' : u.d.nombre), h('span', { class: 'barra' }, vida), que)];
    } else {
      const orden = UNIDAD_IDS.filter((t) => mezcla.includes(t));
      quien = orden.map((t) => { const n = h('b'); this.vivos.push(() => { n.textContent = `×${e.gente().filter((u) => u.t === t).length}`; }); return h('button', { type: 'button', class: 'd-chapa', title: `Elegir solo ${UNIDADES[t].plural.toLowerCase()}`, 'aria-label': `Solo ${UNIDADES[t].plural.toLowerCase()}`, al: { click: () => { suena('toque'); e.elige(e.gente().filter((u) => u.t === t).map((u) => u.id)); } } }, retrato(retratoDe(t), orden.length > 3 ? 32 : 40), n); });
    }
    if (aldeanos && this.menu) {
      const muros = this.menu === 'muros', volver = h('button', { type: 'button', class: 'd-atras', 'aria-label': 'Volver', al: { click: () => { this.menu = muros ? 'todo' : ''; suena('toque'); this.pintar(); } } }, '‹');
      const cuantos = (t: EdificioId) => d.edificios.reduce((n, q) => n + (q.j === yo && q.t === t ? 1 : 0), 0);
      const l = (muros ? MUROS : CONSTRUIBLES.filter((t) => !EDIFICIOS_D[t].muro && (!EDIFICIOS_D[t].agua || d.hayAgua))).map((t) => { const f = EDIFICIOS_D[t]; return this.orden({ id: `e-${t}`, figura: figurita(f.dibujo, 36, 52), texto: f.paso ? f.nombre : f.corto ?? f.nombre, costo: f.costo, no: () => d.porQueNoLevantar(yo, t), fn: () => { suena('toque'); e.ponerEdificio(t); }, cuenta: () => cuantos(t) }); });
      // al lado de la torre: lo que defiende va junto, y se ve sin correr la lista
      if (!muros) l.splice(l.findIndex((o) => o.dataset.id === 'e-castillo'), 0, this.orden({ id: 'muros', figura: figurita('muro_5p', 36, 52), texto: 'Muros', sub: 'y puertas', fn: () => { this.menu = 'muros'; suena('toque'); } }));
      pon([volver], l, 'menu');
      return;
    }
    if (aldeanos) {
      const junta = (r: RecursoD) => this.orden({ id: `r-${r}`, figura: dib(ICONO_D[r], 34), texto: NOMBRE_D[r], clase: 'redonda', fn: () => { if (e.manda({ o: 'oficio', u: ids(), r })) suena('cosecha'); }, cuenta: () => this.cuantosEn(r) });
      pon(quien, [...RECURSOS_D.map(junta), this.orden({ id: 'construir', figura: dib('i_construir', 34), texto: 'Construir', clase: 'redonda fuerte', fn: () => { this.menu = 'todo'; suena('toque'); } }), this.orden({ id: 'parar', figura: h('span', { class: 'd-signo' }, '■'), texto: 'Parar', clase: 'redonda', fn: () => { e.manda({ o: 'parar', u: ids() }); suena('toque'); } })]);
      return;
    }
    const explorador = this.orden({ id: 'explorar', figura: dib('i_mapa', 34), texto: 'Explorar', clase: 'redonda fuerte', fn: () => { if (e.manda({ o: 'explorar', u: ids() })) suena('marcha'); } });
    const volver = this.orden({ id: 'volver', figura: dib('i_defensa', 34), texto: 'Volver', clase: 'redonda', fn: () => this.volverACasa(ids()) });
    const parar = this.orden({ id: 'parar', figura: h('span', { class: 'd-signo' }, '■'), texto: 'Parar', clase: 'redonda', fn: () => { e.manda({ o: 'parar', u: ids() }); suena('toque'); } });
    const atacar = this.orden({ id: 'atacar', figura: dib('i_ataque', 34), texto: 'Atacar', clase: 'redonda fuerte', fn: () => this.alAtaque(e.gente()) });
    if (l.every((u) => u.t === 'explorador')) { pon(quien, [explorador, volver, parar]); return; }
    if (l.every((u) => u.t === 'barca')) {
      pon(quien, [this.orden({ id: 'pescar', figura: dib('i_comida', 34), texto: 'Pescar', clase: 'redonda fuerte', fn: () => { if (e.manda({ o: 'oficio', u: ids(), r: 'comida' })) suena('cosecha'); } }), explorador, volver, parar]);
      return;
    }
    if (barcos && l.every((u) => u.d.lugar)) {
      const [b] = l, lleva = () => b.d.lugar! - d.lugarEn(b);
      if (l.length === 1) quien = [quien[0], h('div', null, h('strong', null, b.d.nombre), (() => { const q = h('small'); this.vivos.push(() => { q.textContent = `Lleva ${lleva()} de ${b.d.lugar}`; }); return q; })(), (() => { const q = h('small'); this.vivos.push(() => { q.textContent = haciendo(b); }); return q; })())];
      pon(quien, [
        this.orden({ id: 'subir', figura: dib('i_ataque', 34), texto: 'Subir tropa', clase: 'redonda fuerte', no: () => (d.lugarEn(b) > 0 ? null : 'La barcaza está llena'), fn: () => this.subirTropa(b) }),
        this.orden({ id: 'bajar', figura: dib('i_poblacion', 34), texto: 'Bajar aquí', clase: 'redonda', no: () => (b.dentro.length ? null : 'La barcaza está vacía'), cuenta: () => b.dentro.length, fn: () => this.bajarAqui(b) }),
        explorador, parar,
      ]);
      return;
    }
    pon(quien, barcos ? [atacar, explorador, volver, parar] : [atacar, volver, parar]);
  }

  /** Va hacia la Gran Tinaja rival, o hacia lo que se conozca de su aldea. */
  private alAtaque(l: Unidad[]): void {
    const { d, yo } = this.c!, { e } = this, van = l.filter((u) => u.d.dano > 0 && esTropa(u.t)), suyos = d.edificios.filter((q) => q.j !== yo && q.visto), u = van[0];
    if (!u) return;
    if (!suyos.length) { this.ui.aviso('Primero hay que encontrar su aldea: manda al explorador'); suena('no'); return; }
    const q = suyos.find((a) => a.t === 'centro') ?? suyos.sort((a, b) => (a.x - u.x) ** 2 + (a.y - u.y) ** 2 - (b.x - u.x) ** 2 - (b.y - u.y) ** 2)[0];
    const tierra = van.filter((a) => !a.d.mar), reg = d.regionDe(q);
    if (tierra.length && !q.d.agua && tierra.every((a) => a.reg !== reg)) { this.ui.aviso('Su aldea está del otro lado del agua: hace falta una barcaza'); suena('no'); return; }
    const m = q.d.lado / 2 + 1, k = yo ? 1 : -1;
    if (e.manda({ o: 'marchar', u: van.map((a) => a.id), x: q.x + k * m, y: q.y + k * m })) { suena('animo'); this.ui.aviso(q.t === 'centro' ? '¡A su aldea!' : '¡Al ataque!'); }
  }

  /** Vuelven sin pararse a pelear: los barcos al muelle, los demás a la Gran Tinaja. */
  private volverACasa(u: number[]): void {
    const { d, yo } = this.c!, l = u.map((id) => d.unidad(id)).filter((q) => q !== undefined), c = d.centro(yo);
    const muelle = l.every((q) => q.d.mar) ? d.edificios.find((q) => q.j === yo && q.t === 'muelle') : undefined, k = yo ? -4 : 4, a = muelle ?? (c && { x: c.x + k, y: c.y + k });
    if (a && this.e.manda({ o: 'ir', u, x: a.x, y: a.y })) suena('marcha');
  }

  /** Llama a la barcaza a los soldados de tierra más cercanos, hasta que se llene. */
  private subirTropa(b: Unidad): void {
    const { d, yo } = this.c!, l = d.gente(yo).filter((u) => esTropa(u.t) && !u.d.mar).sort((p, q) => (p.x - b.x) ** 2 + (p.y - b.y) ** 2 - (q.x - b.x) ** 2 - (q.y - b.y) ** 2), [u] = l;
    if (!u) { this.ui.aviso('No hay soldados para subir'); suena('no'); return; }
    let lugar = d.lugarEn(b);
    const van = l.filter((q) => q.reg === u.reg && q.d.cupo <= lugar && ((lugar -= q.d.cupo), true));
    if (this.e.manda({ o: 'subir', u: van.map((q) => q.id), b: b.id })) { suena('marcha'); this.ui.aviso(`${van.length === 1 ? 'Sube uno' : `Suben ${van.length}`}. Después toca la tierra donde quieras bajar`); }
  }

  /** Baja a la gente en la orilla más cercana. */
  private bajarAqui(b: Unidad): void {
    const { mapa } = this.c!.d, L = mapa.lado;
    let mejor = -1, m = Infinity;
    for (const [t] of mapa.orillas) { const q = (t % L + 0.5 - b.x) ** 2 + (Math.floor(t / L) + 0.5 - b.y) ** 2; if (q < m) { m = q; mejor = t; } }
    if (mejor >= 0 && this.e.manda({ o: 'bajar', b: b.id, x: (mejor % L) + 0.5, y: Math.floor(mejor / L) + 0.5 })) suena('marcha');
  }

  private mandoEdificio(pon: (q: Node[], o: HTMLElement[], c?: string) => void, q: Edificio): void {
    const { e } = this, { d, yo } = this.c!, vida = h('i'), nota = h('small'), entrena = UNIDAD_IDS.filter((t) => UNIDADES[t].de === q.t), tinaja = q.t === 'centro', mejorada = d.aldeas[yo].mejora;
    this.vivos.push(() => {
      vida.style.transform = `scaleX(${Math.max(0, q.avance < 1 ? q.avance : q.vida / q.max).toFixed(3)})`;
      const u = q.granjero ? d.unidad(q.granjero) : undefined;
      nota.textContent = q.avance < 1 ? `En obra: ${Math.floor(q.avance * 100)} %` : q.t === 'huerta' ? (u ? 'Hay alguien trabajando' : 'Falta un aldeano') : `${Math.ceil(q.vida)} de ${q.max}`;
    });
    const dibujo = tinaja && mejorada ? MEJORA.dibujo : q.d.dibujo, ordenes: HTMLElement[] = [];
    if (q.d.muro) {
      if (!q.d.paso && q.avance >= 1) for (const t of MUROS.filter((k) => EDIFICIOS_D[k].paso && EDIFICIOS_D[k].muro! >= q.d.muro!)) { const f = EDIFICIOS_D[t]; ordenes.push(this.orden({ id: `e-${t}`, figura: figurita(f.dibujo, 38, 40), texto: f.nombre, costo: f.costo, clase: 'fuerte', no: () => d.porQueNoLevantar(yo, t), fn: () => this.ponerPuerta(q, t) })); }
      ordenes.push(this.orden({ id: 'quitar', figura: h('span', { class: 'd-signo' }, '×'), texto: 'Quitar', clase: 'redonda', fn: () => { if (e.manda({ o: 'derribar', e: q.id })) { suena('quita'); e.elige([]); } } }));
    }
    if (q.avance >= 1) {
      for (const t of entrena) { const f = UNIDADES[t]; ordenes.push(this.orden({ id: `u-${t}`, figura: retrato(t === 'aldeano' ? 'aldeana' : retratoDe(t), 38), texto: cortoDe(t), costo: f.costo, no: () => d.porQueNoCrear(yo, q, t), fn: () => { if (e.manda({ o: 'crear', e: q.id, t })) suena('toque'); } })); }
      if (q.t === 'fragua') for (const t of TECNICA_IDS) {
        const f = TECNICAS[t], sigue = d.siguienteDe(yo, t), n = d.aldeas[yo].tec[t];
        ordenes.push(this.orden({ id: `t-${t}`, figura: dib(f.icono, 25), texto: f.nombre, sub: sigue ? SUBE[t] : 'Al máximo', costo: sigue?.costo, clase: `tecnica ${n ? 'hecha' : ''}`, no: () => d.porQueNoInvestigar(yo, q, t), fn: () => { if (e.manda({ o: 'investigar', e: q.id, t })) suena('construye'); }, cuenta: () => '★'.repeat(d.aldeas[yo].tec[t]) }));
      }
      if (q.t === 'mercado') ordenes.push(this.puesto());
      if (tinaja && !mejorada) ordenes.push(this.orden({ id: 'mejorar', figura: figurita(MEJORA.dibujo, 38, 54), texto: 'Mejorar', costo: MEJORA.costo, clase: 'fuerte', no: () => d.porQueNoMejorar(yo), fn: () => void this.preguntarMejora() }));
      if (entrena.length) ordenes.push(this.orden({ id: 'punto', figura: figurita('estandarte', 36, 34), texto: 'Reunión', fn: () => { e.modo = { que: 'punto', e: q.id }; suena('toque'); } }));
      if (q.cola.length) {
        const fila = h('div', { class: 'd-fila' }, q.cola.map((c, i) => { const avanza = h('i'); if (!i) this.vivos.push(() => { const k = q.cola[0]; if (k) avanza.style.transform = `scaleX(${(1 - k.falta / k.de).toFixed(3)})`; }); return h('button', { type: 'button', 'aria-label': 'Quitar de la fila', al: { click: () => { if (e.manda({ o: 'sacar', e: q.id, i })) suena('quita'); this.pintar(); } } }, c.t === 'mejora' ? figurita(MEJORA.dibujo, 26, 30) : esTecnica(c.t) ? dib(TECNICAS[c.t].icono, 26) : retrato(c.t === 'aldeano' ? 'aldeana' : retratoDe(c.t), 28), i ? null : h('span', { class: 'barra' }, avanza)); }), h('small', null, q.cola.length >= COLA_MAX ? 'Fila llena' : 'Toca para quitar'));
        ordenes.push(fila);
      }
    }
    pon([figurita(dibujo, 52, q.d.muro ? 50 : 64), h('div', null, h('strong', null, q.d.nombre), h('span', { class: 'barra' }, vida), nota)], ordenes.length ? ordenes : [h('p', { class: 'd-texto' }, q.avance < 1 ? 'Elige aldeanos y tócalo para que ayuden a levantarlo.' : q.d.texto)]);
  }

  /** Cambia un tramo de muro por una puerta: va el aldeano que esté más a mano, primero los que no hacen nada. */
  private ponerPuerta(q: Edificio, t: EdificioId): void {
    const { d, yo } = this.c!, lejos = (u: Unidad) => Math.hypot(u.x - q.x, u.y - q.y) + (u.tarea.h === 'nada' ? 0 : u.tarea.h === 'obra' ? 4 : 9), l = d.gente(yo).filter((u) => u.t === 'aldeano').sort((a, b) => lejos(a) - lejos(b)).slice(0, 2);
    if (!l.length) { this.ui.aviso('Hace falta un aldeano'); suena('no'); return; }
    if (this.e.manda({ o: 'levantar', u: l.map((u) => u.id), t, x: q.x0, y: q.y0 })) suena('construye');
  }

  /** El mercado: arriba se elige qué dar, abajo se toca lo que se quiere recibir. */
  private puesto(): HTMLElement {
    const { d, yo } = this.c!, { rec } = d.aldeas[yo], das = this.das ??= [...RECURSOS_D].sort((a, b) => rec[b] - rec[a])[0];
    const da = RECURSOS_D.map((r) => { const b = h('button', { type: 'button', class: r === das ? 'activa' : '', 'aria-pressed': String(r === das), 'aria-label': `Dar ${MERCADO.lote} de ${r}`, al: { click: () => { this.das = r; suena('toque'); this.pintar(); } } }, dib(ICONO_D[r], 22), h('b', null, String(MERCADO.lote))); this.vivos.push(() => b.classList.toggle('falta', rec[r] < MERCADO.lote)); return b; });
    const recibe = RECURSOS_D.map((r) => {
      const n = h('b'), b = h('button', { type: 'button', class: 'recibe', disabled: r === das, 'aria-label': `Recibir ${r}`, al: { click: () => { if (this.e.manda({ o: 'cambiar', de: das, a: r })) this.pintar(); } } }, dib(ICONO_D[r], 22), n);
      this.vivos.push(() => { n.textContent = r === das ? '—' : `+${d.cambio(yo, das, r)}`; b.classList.toggle('apagado', Boolean(d.porQueNoCambiar(yo, das, r))); });
      return b;
    });
    return h('div', { class: 'd-puesto' }, h('span', null, 'Das'), h('div', null, da), h('span', null, 'Recibes'), h('div', null, recibe));
  }

  /** La mejora es una sola: se explica antes de gastar. */
  private async preguntarMejora(): Promise<void> {
    const c = this.c!, sola = c instanceof PartidaSola;
    if (sola) c.pausa = true;
    const n = await this.ui.ventana('Mejorar la Gran Tinaja', [figurita(MEJORA.dibujo, 96, 130), h('p', null, MEJORA.texto)], [{ texto: `Mejorar (${MEJORA.costo.comida} de comida y ${MEJORA.costo.oro} de oro)`, clase: 'verde' }, { texto: 'Ahora no', clase: 'claro' }]);
    if (sola) c.pausa = false;
    if (n === 0 && this.c === c && this.e.manda({ o: 'mejorar' })) suena('construye');
  }

  private cuantosEn(r: RecursoD): number {
    const { d, yo } = this.c!;
    let n = 0;
    for (const u of d.unidades) if (u.j === yo && u.tarea.h === 'juntar' && u.tarea.r === r) n++;
    return n;
  }

  private pintar(): void {
    const c = this.c, b = this.barra;
    if (!c || !b) return;
    const { d, yo } = c, pon = (e: Element | null, t: string) => { if (e && e.textContent !== t) e.textContent = t; };
    for (const r of RECURSOS_D) { const q = b.querySelector(`[data-r=${r}]`)!, n = this.cuantosEn(r); pon(q.querySelector('b'), String(Math.floor(d.aldeas[yo].rec[r]))); pon(q.querySelector('.d-n'), String(n)); q.classList.toggle('nadie', !n); }
    const ocupa = d.ocupa(yo), cupo = d.cupo(yo), gente = b.querySelector('[data-r=gente]')!;
    pon(gente.querySelector('b'), `${ocupa}/${cupo}`);
    gente.classList.toggle('lleno', ocupa >= cupo);
    pon(document.getElementById('d-tiempo'), c.espera ? '…' : reloj(d.t));
    // la vida de su Gran Tinaja se sabe recién cuando alguien la encontró
    const suyo = d.centro(yo ? 0 : 1);
    pon(document.getElementById('d-rival'), !suyo ? '0 %' : suyo.visto ? `${Math.max(1, Math.ceil((suyo.vida / suyo.max) * 100))} %` : '?');
    const libres = this.ociosos().length;
    let tropa = 0;
    for (const u of d.unidades) if (u.j === yo && esTropa(u.t)) tropa++;
    const rapido = (id: string, n: number | null, si = true) => { const e = b.querySelector<HTMLElement>(`.d-rapido[data-id=${id}]`)!; if (n !== null) { pon(e.querySelector('b'), n ? String(n) : ''); e.classList.toggle('vacio', !n); } e.classList.toggle('oculta', !si); };
    rapido('libres', libres);
    rapido('ejercito', tropa);
    rapido('ver', null, performance.now() - this.alarma.t < 9000);
    const f = this.forma();
    if (f !== this.firma) { this.firma = f; this.rehacer(); }
    for (const v of this.vivos) v();
    if (this.vuelta++ % 3 === 0) this.plano?.pintar();
    this.guiar();
    b.classList.toggle('esperando', Boolean(c.espera));
    if (c.espera) b.dataset.espera = c.espera;
  }

  private pasa(q: SucesoD): void {
    const c = this.c;
    if (!c) return;
    const { yo } = c;
    switch (q.s) {
      case 'alarma': if (q.j === yo) { this.alarma = { t: performance.now(), x: q.x, y: q.y }; this.plano?.alarma(q.x, q.y); this.ui.aviso('¡Te están atacando!', 'mal'); suena('aviso'); } break;
      case 'sin': {
        if (q.j !== yo) break;
        const que = q.mar ? (q.donde ? 'Falta un muelle para dejar la pesca' : 'No quedan peces a la vista') : q.cerrado ? 'Están encerrados: falta una puerta en el muro' : q.donde ? 'Falta un depósito de ese lado del agua' : q.r === 'comida' ? 'Se acabaron las frutas cerca: construye una huerta' : `Se acabó ${EL[q.r]} cerca: hay aldeanos sin trabajo`;
        this.ui.aviso(que);
        break;
      }
      case 'encuentra':
        if (q.j !== yo) break;
        if (q.e.t === 'centro') { this.ui.aviso(`¡Encontraste la aldea de ${this.con.nombre}!`, 'bien'); suena('logro'); } else if (!this.avisado) this.ui.aviso(`Se ve algo del rival: ${q.e.d.nombre.toLowerCase()}`);
        this.avisado = true;
        break;
      case 'explorado': if (q.j === yo) { this.todoVisto = true; this.ui.aviso('Ya descubrió todo lo que alcanza a ver', 'bien'); } break;
      case 'lejos': if (q.j === yo) this.ui.aviso('No pueden llegar hasta ahí'); break;
      case 'tecnica': if (q.j === yo) this.ui.aviso(`${TECNICAS[q.t].nombre} ${'★'.repeat(q.n)}: ${TECNICAS[q.t].texto.toLowerCase()}`, 'bien'); break;
      case 'lleno': if (q.j === yo) this.ui.aviso('No entra más gente: construye una casa', 'mal'); break;
      case 'hecho': if (q.e.j === yo && q.e.t === 'castillo') this.ui.aviso('¡El castillo está listo!', 'bien'); else if (q.e.j !== yo && q.e.t === 'castillo' && q.e.visto) this.ui.aviso(`${this.con.nombre} terminó su castillo`, 'mal'); else if (q.e.j === yo && q.e.t === 'horno') this.ui.aviso('¡El horno está listo! Tócalo para llamar un dragón', 'bien'); break;
      case 'mejora': this.ui.aviso(q.j === yo ? '¡Gran Tinaja mejorada! Ya puedes levantar el castillo y el horno' : `${this.con.nombre} mejoró su Gran Tinaja`, q.j === yo ? 'bien' : undefined); break;
      default: break;
    }
  }

  // ------------------------------------------------------------ la guía del primer duelo

  /** Los pasos se vuelven a armar en cada vuelta: el botón que se ilumina depende de lo que ya hay. */
  private guia(): Paso[] {
    const { d, yo } = this.c!, e = this.e, mios = () => d.gente(yo), en = (r: RecursoD) => this.cuantosEn(r) > 0, tiene = (t: EdificioId) => d.edificios.some((q) => q.j === yo && q.t === t), centro = () => d.centro(yo) ?? null;
    const elegido = () => e.gente().some((u) => u.t === 'aldeano'), aldeano = () => mios().find((u) => u.t === 'aldeano' && u.tarea.h === 'nada') ?? mios().find((u) => u.t === 'aldeano') ?? null;
    const cerca = (t: string) => { const c = centro(); let m: { x: number; y: number } | null = null, v = Infinity; if (c) for (const n of d.nodos) if (n.t === t && d.conoce(yo, n)) { const q = (n.x - c.x) ** 2 + (n.y - c.y) ** 2 + (e.seMira(n.x, n.y) ? 0 : 1e4); if (q < v) { v = q; m = n; } } return m; };
    const conGente = (q: () => { x: number; y: number } | null) => () => (elegido() ? q() : aldeano());
    const jinete = () => mios().find((u) => u.t === 'explorador') ?? null;
    const juntados = (r: RecursoD) => d.aldeas[yo].cuenta.junto[r] > 0;
    return [
      { texto: 'Toca a uno de tus aldeanos', listo: () => elegido() || en('comida'), marca: aldeano },
      { texto: 'Ahora toca los frutales: va a recoger frutas', listo: () => en('comida') || juntados('comida'), marca: conGente(() => cerca('frutal')), boton: 'r-comida' },
      { texto: 'Manda a otro por madera: elígelo y toca un árbol', listo: () => en('madera') || juntados('madera'), marca: conGente(() => cerca('arbol')), boton: 'r-madera' },
      { texto: 'Elige al explorador y toca Explorar', listo: () => mios().some((u) => u.tarea.h === 'explorar') || !jinete(), marca: () => (e.gente().some((u) => u.t === 'explorador') ? null : jinete()), boton: 'explorar' },
      { texto: 'Toca la Gran Tinaja y llama a más aldeanos', listo: () => (centro()?.cola.length ?? 0) > 0 || mios().length > 5, marca: centro, boton: 'u-aldeano' },
      { texto: 'Hace falta lugar: elige un aldeano, toca Construir y pon una casa', listo: () => tiene('casa'), marca: () => (elegido() ? null : aldeano()), boton: this.menu ? 'e-casa' : 'construir' },
      { texto: 'Levanta un cuartel y entrena lanceros', listo: () => mios().some((u) => u.t === 'lancero') || d.edificios.some((q) => q.j === yo && q.t === 'cuartel' && q.cola.length > 0), marca: () => d.edificios.find((q) => q.j === yo && q.t === 'cuartel') ?? (elegido() ? null : aldeano()), boton: tiene('cuartel') ? 'u-lancero' : 'e-cuartel' },
      { texto: 'Mejora la Gran Tinaja: es una sola vez', listo: () => d.aldeas[yo].mejora || Boolean(centro()?.cola.some((q) => q.t === 'mejora')), marca: () => (d.edificio(e.elegido)?.t === 'centro' ? null : centro()), boton: 'mejorar' },
      { texto: 'Encuentra la Gran Tinaja del rival y derríbala', listo: () => Boolean(d.centro(yo ? 0 : 1)?.visto) },
    ];
  }

  private guiar(): void {
    const caja = this.barra!.querySelector<HTMLElement>('.d-guia')!, antes = this.paso;
    if (this.pasos.length) this.pasos = this.guia();
    while (this.pasos[this.paso]?.listo()) this.paso++;
    const p = this.pasos[this.paso];
    if (antes !== this.paso && antes < this.pasos.length) suena('listo');
    caja.classList.toggle('oculta', !p);
    for (const e of this.barra!.querySelectorAll('.d-orden.guia')) if ((e as HTMLElement).dataset.id !== p?.boton) e.classList.remove('guia');
    if (!p) return;
    const id = p.boton === 'construir' || p.boton === 'e-casa' ? (this.menu ? 'e-casa' : 'construir') : p.boton === 'e-cuartel' && !this.menu ? 'construir' : p.boton;
    if (id) this.barra!.querySelector(`.d-orden[data-id="${id}"]`)?.classList.add('guia');
    for (const e of this.barra!.querySelectorAll('.d-orden.guia')) if ((e as HTMLElement).dataset.id !== id) e.classList.remove('guia');
    if (this.pasoVisto === this.paso) return;
    this.pasoVisto = this.paso;
    caja.replaceChildren(h('b', null, `${this.paso + 1}/${this.pasos.length}`), h('span', null, p.texto), h('button', { type: 'button', 'aria-label': 'Quitar la guía', al: { click: () => { this.pasos = []; suena('cierra'); this.pintar(); } } }, '×'));
    caja.classList.remove('nueva');
    void caja.offsetWidth;
    caja.classList.add('nueva');
  }

  // ------------------------------------------------------------ salir y terminar

  /** Pausa, o el menú si se juega con otra persona. */
  async salir(): Promise<void> {
    const c = this.c;
    if (!c || c.d.fin || this.ui.raiz.querySelector('.velo, .cortina')) return;
    const sola = c instanceof PartidaSola;
    if (sola) c.pausa = true;
    const n = await this.ui.ventana(sola ? 'Pausa' : 'Duelo en juego', [h('p', null, sola ? `Contra ${this.con.nombre}. Van ${reloj(c.d.t)}.` : 'La partida sigue mientras miras esto.')], [{ texto: 'Seguir', clase: 'verde' }, { texto: 'Rendirse (sin premio)', clase: 'claro' }]);
    if (this.c !== c) return;
    if (sola) c.pausa = false;
    if (n === 1) c.manda({ o: 'rendirse' });
  }

  private async terminar(): Promise<void> {
    const c = this.c, j = app.juego;
    if (!c || !c.d.fin || this.quedo) return;
    this.quedo = true;
    clearInterval(this.tic);
    // la sala no espera a que se cierre la ventana: puede quedar abierta mucho rato, o cerrarse la app ahí mismo
    setTimeout(() => c.cerrar?.(), 4000);
    const { d, yo } = c, f = c.d.fin, otro: Bando = yo ? 0 : 1, gana = f.gana === yo, empate = f.gana < 0, liga = ligaDe(j.e.laureles), r = this.con.nombre;
    this.ui.callar(true);
    const q = j.terminarDuelo({ gana, nivel: this.con.nivel, seg: d.t, por: f.por }, hoy()), quedan = j.duelosConPremio(hoy()), sube = ligaDe(j.e.laureles) > liga;
    this.barra?.remove();
    this.barra = null;
    const que = f.por === 'centro' ? (gana ? `Cayó la Gran Tinaja de ${r}.` : 'Cayó tu Gran Tinaja.') : f.por === 'gente' ? (gana ? `${r} se quedó sin gente.` : 'Te quedaste sin gente.') : f.por === 'rendicion' ? (gana ? `${r} se rindió.` : 'Te rendiste: así no hay premio.') : f.por === 'abandono' ? (gana ? `${r} se fue de la partida.` : empate ? `${r} no llegó a entrar.` : 'Se cortó tu conexión y la partida siguió sin ti.') : 'Los dos teléfonos dejaron de coincidir. No gana nadie.';
    const suma = (b: Bando) => RECURSOS_D.reduce((s, k) => s + d.aldeas[b].cuenta.junto[k], 0), fila = (t: string, a: number, b: number) => h('tr', null, h('td', { class: a >= b ? 'mejor' : '' }, String(Math.round(a))), h('th', { scope: 'row' }, t), h('td', { class: b >= a ? 'mejor' : '' }, String(Math.round(b))));
    const A = d.aldeas[yo].cuenta, B = d.aldeas[otro].cuenta, premio = Object.keys(q.premio).length > 0 || Boolean(q.laureles);
    const n = await this.ui.ventana(gana ? '¡Ganaste el duelo!' : empate ? 'Partida anulada' : `Ganó ${r}`, [
      h('div', { class: 'd-fin' }, h('div', null, h('p', null, que),
      premio ? h('div', { class: 'botin' }, Object.keys(q.premio).length > 0 && precio(q.premio, true, 30), q.laureles ? laureles(q.laureles, 30) : null) : '',
      sube ? h('p', { class: 'liga-nueva' }, dib('i_laurel', 30), `¡Subiste a la liga ${LIGAS[ligaDe(j.e.laureles)].nombre}!`) : '',
        !gana && premio ? h('p', { class: 'nota' }, 'Peleaste hasta el final: esta parte del premio es tuya.') : '',
        gana ? h('p', { class: 'nota' }, quedan ? `Hoy te ${quedan === 1 ? 'queda 1 duelo' : `quedan ${quedan} duelos`} con premio entero.` : `Ya ganaste los ${DUELOS_DIA} premios enteros de hoy. Mañana hay más.`) : ''),
      h('table', { class: 'd-tabla' }, h('thead', null, h('tr', null, h('th', null, 'Tú'), h('td', null, reloj(d.t)), h('th', null, 'Rival'))), h('tbody', null, fila('Recursos juntados', suma(yo), suma(otro)), fila('Gente entrenada', A.creados, B.creados), fila('Rivales vencidos', A.bajas, B.bajas), fila('Edificios levantados', A.obras, B.obras), fila('Edificios derribados', A.derribados, B.derribados)))),
    ], [{ texto: 'Volver a la aldea', clase: 'verde' }, { texto: 'Otro duelo', clase: 'claro' }], gana ? 'gana' : 'gana perdio');
    await this.volver();
    this.ui.callar(false);
    if (n === 1) this.ui.abrirDuelos();
  }

  private async volver(): Promise<void> {
    clearInterval(this.tic);
    this.barra?.remove();
    this.barra = null;
    this.c?.cerrar?.();
    this.c = null;
    suena('musica:nada');
    const cortina = h('div', { class: 'cortina' });
    this.ui.raiz.append(cortina);
    await new Promise((r) => setTimeout(r, 240));
    app.motor.scene.stop('Duelo');
    desvestir(app.motor);
    app.motor.scene.wake('Aldea');
    this.enCurso = false;
    this.ui.mostrarHud(true);
    this.ui.margenes();
    this.ui.pintarHud();
    suena('musica:aldea');
    cortina.classList.add('sale');
    setTimeout(() => cortina.remove(), 320);
  }
}
