import { app, avisar, intentar, suena } from '../app';
import type { Encargo } from '../datos/encargos';
import { FORTALEZAS } from '../datos/fortalezas';
import { DRAGONES, HEROES } from '../datos/tropas';
import type { Aldea } from '../escena/aldea';
import type { Asalto } from '../escena/asalto';
import type { Campo } from '../escena/campo';
import type { EscenaDuelo } from '../escena/duelo';
import type { Rival } from '../nucleo/rivales';
import { RECURSOS, type Costo, type Pieza } from '../nucleo/tipos';
import { corto } from '../nucleo/util';
import { BatallaUI } from './batalla';
import { DueloUI } from './duelo';
import { nombreDe } from './comun';
import { ICONO, boton, dib, h, hoy, latido, precio, retrato } from './dom';
import { esperanEnNidal, panelDragones } from './dragones';
import { abrirEntrada, type Entrada, type Paso } from './entrada';
import { panelMapa } from './mapa';
import { panelEncargos } from './metas';
import { abrirEn, panelConstruir, panelParcela, panelPieza } from './paneles';
import { panelTropas } from './tropas';
import { nube } from '../nube/nube';
import { barraVisita, panelAjustes, panelNombreUnico, panelVecinos, type Visita } from './social';
import { panelTienda } from './tienda';
import { Tutorial } from './tutorial';

export interface Panel {
  titulo: string;
  icono?: string;
  clase?: string;
  pieza?: number;
  cuerpo: () => (Node | false | null | undefined | (Node | false)[])[];
  alCerrar?: () => void;
}

/** Todo lo que no es el mundo: barras, paneles, avisos y diálogos. Es HTML encima del lienzo. */
export class Interfaz {
  readonly raiz = document.getElementById('interfaz')!;
  readonly batalla = new BatallaUI(this);
  readonly duelo = new DueloUI(this);
  private panel: Panel | null = null;
  private hoja: HTMLElement | null = null;
  private hud!: HTMLElement;
  private avisos = h('div', { class: 'avisos', role: 'status', 'aria-live': 'polite' });
  private barraModo = h('div', { class: 'modo oculta' });
  private dedo = false;
  private pendiente = false;
  private antes: Partial<Record<string, number>> = {};
  private dialogando = false;
  readonly tutorial = new Tutorial(this);
  private visita: Visita | null = null;
  private barraVisita: HTMLElement | null = null;
  private entrada: Entrada | null = null;
  /** la pone el arranque: guarda una partida nueva y la abre */
  empezarDeCero: () => void = () => {};

  constructor() {
    this.raiz.append(this.barraModo, this.avisos);
    this.armarHud();
    // no se rehace un panel con el dedo apoyado: se perdería el toque
    addEventListener('pointerdown', () => { this.dedo = true; }, true);
    for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { setTimeout(() => { this.dedo = false; if (this.pendiente) this.refrescar(); }, 60); }, true);
    this.raiz.addEventListener('focusout', () => { setTimeout(() => { if (this.pendiente) this.refrescar(); }, 60); });

    const a = app.avisos;
    a.en('aviso', ({ texto, tipo }) => this.aviso(texto, tipo));
    a.en('tocaPieza', (p) => { if (p?.t === 'nidal' && esperanEnNidal()) this.abrir(panelDragones(this, undefined, 'nidal')); else if (p) this.abrir(panelPieza(this, p.id)); else this.cerrar(); });
    a.en('tocaCampamento', () => this.prepararBatalla('campamento'));
    a.en('tocaHeroe', (id) => this.abrir(panelTropas(this, 'heroes', id)));
    a.en('tocaParcela', (i) => { const no = app.juego.porQueNoAmpliar(i); if (app.juego.parcelaVecina(i)) this.abrir(panelParcela(this, i)); else if (no) avisar(no); });
    a.en('tocaDragon', (d) => { if ((d.hambre ?? 0) <= app.juego.ahora() && !app.juego.porQueNoAlimentar(d)) { intentar(() => app.juego.alimentar(d.id)); suena('come'); } else this.abrir(panelDragones(this, d.id, app.juego.ocupado(d) ? 'nidal' : 'mios')); });
    a.en('colocando', (c) => {
      if (!c) { this.modo(null); return; }
      this.modo([h('p', null, h('strong', null, nombreDe(c.t)), h('small', { class: c.no ? 'falta' : '' }, c.no ?? (c.moviendo ? 'Arrástralo a su nuevo lugar' : 'Arrástralo hasta donde quieras'))), h('div', { class: 'acciones' }, boton('Cancelar', () => this.aldea.cancelar(), { clase: 'claro' }), boton(c.moviendo ? 'Dejar aquí' : 'Construir aquí', () => this.aldea.confirmar(), { clase: 'verde', no: c.no }))]);
    });
    a.en('pincel', (t) => { if (t) this.modo([h('p', null, h('strong', null, t === 'goma' ? 'Quitar' : nombreDe(t)), h('small', null, t === 'goma' ? 'Toca adornos, cercas o murallas' : 'Arrastra el dedo para ponerlo. Con dos dedos mueves el mapa')), h('div', { class: 'acciones' }, boton('Listo', () => this.aldea.cancelar(), { clase: 'verde' }))]); else this.modo(null); });

    nube.avisos.en('cambio', () => { this.pintarHud(); if (this.panel?.titulo === 'Vecinos' || this.panel?.titulo === 'Ajustes') this.refrescar(); });
    setInterval(() => { latido(this.raiz); this.pintarHud(); this.vigilar(); }, 500);
  }

  /** Escucha a la partida actual. Se llama de nuevo si se carga otra. */
  conectar(): void {
    const v = app.juego.avisos;
    v.en('cambio', () => { this.pintarHud(); this.refrescar(); });
    v.en('nivel', (n) => { this.aviso(`¡Nivel ${n}! Ganaste 5 brasas`, 'bien'); suena('nivel'); });
    v.en('encargo', (q) => { suena('encargo'); this.aviso(`Encargo cumplido: ${q.titulo}`, 'bien'); this.guiar(); });
    v.en('dragon', ({ que, d }) => {
      const n = DRAGONES[d.especie].nombre;
      if (que === 'nace') { suena('nace'); void this.dialogo([`¡Nació ${n}! ${DRAGONES[d.especie].texto}`, ...this.unaVez('nace', ['Tiene hambre. Toca la burbuja de comida para alimentarlo: cuando coma seis veces será adulto y podrá pelear.'])]); }
      if (que === 'crece') { suena('nace'); void this.dialogo([`¡${n} ya es adulto! En batalla puede usar «${DRAGONES[d.especie].soplo.nombre}». ${DRAGONES[d.especie].soplo.texto}`]); }
      if (que === 'sube') { suena('nivel'); this.aviso(`${n} subió a nivel ${d.nivel}`, 'bien'); }
    });
    v.en('termina', (p) => this.alTerminar(p));
    v.en('logro', (l) => { suena('logro'); this.aviso(`Logro: ${l.nombre}`, 'bien'); });
    v.en('tarea', (t) => { suena('encargo'); this.aviso(`Tarea lista: ${t.texto}`, 'bien'); });
    v.en('heroe', (id) => { suena('nace'); void this.alVolver(() => this.dialogo([HEROES[id].texto, `En batalla puede usar «${HEROES[id].poder.nombre}». ${HEROES[id].poder.texto}`, ...this.unaVez('heroe', ['Sube de nivel en el Salón de los Héroes. Y si cae, descansa un rato y vuelve.'])], id, HEROES[id].nombre)); });
    this.antes = {};
    this.pintarHud();
  }

  get aldea(): Aldea {
    return app.motor.scene.getScene('Aldea') as Aldea;
  }

  get campo(): Campo {
    return app.motor.scene.getScene('Campo') as Campo;
  }

  get duelos(): EscenaDuelo {
    return app.motor.scene.getScene('Duelo') as EscenaDuelo;
  }

  /** Está en otro lado: una batalla o un duelo. */
  get afuera(): boolean {
    return this.batalla.enCurso || this.duelo.enCurso;
  }

  get asalto(): Asalto {
    return app.motor.scene.getScene('Asalto') as Asalto;
  }

  /** Espera a estar en la aldea, sin pelea ni visita de por medio. */
  private async alVolver(fn: () => Promise<void>): Promise<void> {
    while (this.afuera || this.visita) await new Promise((r) => setTimeout(r, 400));
    await fn();
  }

  /** Lo que llega mientras se mira la aldea, con calma y sin nada entre manos: elegir un nombre, una sola vez, y cada tanto unos Resecos que acampan cerca. */
  private vigilar(): void {
    const j = app.juego, nombre = nube.faltaNombre && !j.e.cuenta['dicho:nombre'];
    const libre = (nombre || j?.tocaCampamento()) && !this.afuera && !this.visita && !this.panel && !this.dialogando && !this.tutorial.activo && !this.raiz.querySelector('.velo, .cortina, .inicio') && this.barraModo.classList.contains('oculta') && app.motor?.scene?.isActive('Aldea') && performance.now() - this.aldea.gestos.ultimo > 2500;
    this.calma = libre ? this.calma + 1 : 0;
    if (this.calma < (nombre ? 3 : 9)) return;
    this.calma = 0;
    if (nombre) { void this.dialogo(this.unaVez('nombre', ['Tu aldea puede tener un nombre propio. Elige uno: así te encuentran tus amigos.'])).then(() => this.abrir(panelNombreUnico(this))); return; }
    if (!j.acampar()) return;
    suena('grieta');
    this.aldea.irACampamento();
    const l = this.unaVez('campamento', ['¡Unos Resecos acamparon al lado! Se llevan parte de cada cosecha. Toca «Sacarlos».']);
    if (l.length) void this.dialogo(l);
    else this.aviso('Unos Resecos acamparon cerca de la aldea', 'mal');
  }

  // ------------------------------------------------------------ barras

  private armarHud(): void {
    const redondo = (id: string, icono: string, texto: string, fn: () => void) => h('button', { type: 'button', class: `medalla ${id}`, 'data-id': id, al: { click: () => { suena('toque'); fn(); } } }, h('span', { class: 'disco' }, dib(icono, id === 'construir' ? 44 : 34)), h('span', { class: 'rotulo' }, texto));
    this.hud = h('div', { class: 'hud' },
      h('header', { class: 'arriba' },
        h('div', { class: 'quien' }, h('button', { type: 'button', class: 'nivel-aldea', 'aria-label': 'Ajustes', al: { click: () => { suena('toque'); this.abrir(panelAjustes(this)); } } }, dib('i_estrella', 42), h('b', { id: 'h-nivel' }, '1')), h('div', { class: 'nombre' }, h('strong', { id: 'h-nombre' }), h('span', { class: 'barra xp' }, h('i', { id: 'h-xp' }))),
          h('span', { class: 'ficha-rec brasa', id: 'r-brasa' }, dib('i_brasa', 26), h('b')), h('button', { type: 'button', class: 'ajustes', 'aria-label': 'Ajustes', al: { click: () => { suena('toque'); this.abrir(panelAjustes(this)); } } }, dib('i_ajustes', 30))),
        h('div', { class: 'recursos' }, RECURSOS.map((r) => h('span', { class: 'ficha-rec', id: `r-${r}` }, dib(ICONO[r], 24, 28), h('b'))))),
      h('div', { class: 'costado izq' }, h('button', { type: 'button', class: 'encargo-actual oculta', id: 'h-encargo', al: { click: () => this.tocarEncargo() } })),
      h('div', { class: 'costado der', id: 'h-lado' }),
      h('nav', { class: 'muelle', 'aria-label': 'Menú' },
        redondo('encargos', 'i_estrella', 'Encargos', () => this.abrir(panelEncargos(this))),
        redondo('dragones', 'i_huevo', 'Dragones', () => this.abrir(panelDragones(this))),
        redondo('construir', 'i_construir', 'Construir', () => this.abrir(panelConstruir(this))),
        redondo('tienda', 'i_tienda', 'Tienda', () => this.abrir(panelTienda(this))),
        redondo('mapa', 'i_mapa', 'Mapa', () => this.abrir(panelMapa(this))),
        redondo('vecinos', 'i_poblacion', 'Vecinos', () => this.abrir(panelVecinos(this)))));
    this.raiz.prepend(this.hud);
  }

  private texto(id: string, t: string): void {
    const e = document.getElementById(id);
    if (e && e.textContent !== t) e.textContent = t;
  }

  pintarHud(): void {
    const j = app.juego;
    if (!j) return;
    this.texto('h-nivel', String(j.nivel));
    this.texto('h-nombre', nube.nombre);
    document.getElementById('h-xp')!.style.transform = `scaleX(${j.avanceNivel.toFixed(3)})`;
    const tope = j.guarda();
    for (const r of [...RECURSOS, 'brasa'] as const) {
      const n = r === 'brasa' ? j.e.brasa : j.e.rec[r], e = document.getElementById(`r-${r}`)!;
      if (this.antes[r] === n) continue;
      const sube = n > (this.antes[r] ?? n);
      this.antes[r] = n;
      e.querySelector('b')!.textContent = corto(n);
      e.classList.toggle('lleno', r !== 'brasa' && n >= tope);
      if (sube) { e.classList.remove('late'); void e.offsetWidth; e.classList.add('late'); }
    }
    document.getElementById('r-piedra')!.classList.toggle('oculta', j.tinaja < 2 && j.e.rec.piedra < 1);

    // el cartel solo acompaña el primer encargo, el del tutorial: después tapa la aldea, y para eso está el botón Encargos
    const q = j.encargosActivos().find((x) => x.id === 'cosecha'), b = document.getElementById('h-encargo')!;
    const firma = q ? `${q.id}:${j.avance(q)}` : '';
    if (b.dataset.firma !== firma) {
      b.dataset.firma = firma;
      b.classList.toggle('oculta', !q);
      if (q) { const listo = j.cumplido(q); b.classList.toggle('listo', listo); b.replaceChildren(dib('i_estrella', 26), h('span', null, h('strong', null, listo ? '¡Encargo cumplido!' : q.titulo), h('small', null, listo ? 'Toca para cobrar' : `${q.texto}${q.meta > 1 ? ` (${j.avance(q)}/${q.meta})` : ''}`))); }
    }
    this.globo('encargos', j.premiosListos());
    const pide = j.e.dragones.filter((d) => d.fase !== 'huevo' && !j.porQueNoAlimentar(d)).length + (j.nidos() && Object.values(j.e.huevos).some(Boolean) && !j.e.dragones.some((d) => d.fase === 'huevo') ? 1 : 0) + esperanEnNidal();
    this.globo('dragones', pide);
    this.globo('mapa', FORTALEZAS.filter((f) => j.fortalezaAbierta(f) && !j.e.asaltos[f.id]).length);
    this.globo('vecinos', nube.regalos.length + nube.pedidos.length);
    // la tienda llama la atención hasta que se gira por primera vez
    const giro = j.giroListo();
    this.globo('tienda', giro ? 1 : 0);
    this.hud.querySelector('.medalla.tienda')!.classList.toggle('llama', giro && !j.e.cuenta.ruleta);
    this.lado();
  }

  private globo(id: string, n: number): void {
    const m = this.hud.querySelector<HTMLElement>(`[data-id=${id}]`)!;
    let g = m.querySelector('.globo');
    if (!n) { g?.remove(); return; }
    if (!g) { g = h('span', { class: 'globo' }); m.append(g); }
    if (g.textContent !== String(n)) g.textContent = String(n);
  }

  /** Botones que aparecen solo cuando hacen falta. */
  private lado(): void {
    const j = app.juego, caja = document.getElementById('h-lado')!;
    const quiero: [string, string, string, () => void][] = [];
    if (j.regaloPendiente(hoy()) && j.e.encargos.length >= 3) quiero.push(['regalo', 'i_cofre', 'Regalo', () => this.regalo()]);
    if (j.e.campamento) quiero.push(['campamento', 'i_ataque', 'Sacarlos', () => { this.aldea.irACampamento(); this.prepararBatalla('campamento'); }]);
    if (!j.porQueNoDefender()) quiero.push(['grieta', 'i_defensa', 'Defender', () => this.prepararBatalla('defensa')]);
    if (esperanEnNidal()) quiero.push(['nidal', 'i_cria', 'Nidal', () => this.abrir(panelDragones(this, undefined, 'nidal'))]);
    if (j.boteListo()) quiero.push(['bote', 'i_cofre', 'Bote', () => { const p = j.hechos('embarcadero')[0]; this.aldea.irA(p.id); this.abrir(panelPieza(this, p.id)); }]);
    if (j.tiene('cuartel')) quiero.push(['tropas', 'i_ataque', `${j.cupoUsado()}/${j.cupo()}`, () => this.abrir(panelTropas(this, 'tropas'))]);
    if (Object.keys(j.e.heroes).length) quiero.push(['heroes', 'i_heroe', 'Héroes', () => this.abrir(panelTropas(this, 'heroes'))]);
    if (j.e.encargos.length) quiero.push(['duelo', 'castillo', 'Duelo', () => this.abrirDuelos()]);
    if (app.motor?.scene?.isActive('Aldea') && !this.visita && this.aldea.maduras() >= 3) quiero.push(['cosecha', 'i_comida', 'Cosechar', () => this.aldea.cosecharTodo()]);
    const firma = quiero.map(([id, , t]) => id + t).join('|');
    if (caja.dataset.firma === firma) return;
    caja.dataset.firma = firma;
    caja.replaceChildren(...quiero.map(([id, icono, t, fn]) => h('button', { type: 'button', class: `suelto ${id}`, al: { click: () => { suena('toque'); fn(); } } }, dib(icono, 32), h('span', null, t))));
  }

  mostrarHud(si: boolean): void {
    this.hud.classList.toggle('oculta', !si);
  }

  private modo(hijos: Node[] | null): void {
    this.barraModo.classList.toggle('oculta', !hijos);
    this.barraModo.replaceChildren(...(hijos ?? []));
    this.mostrarHud(!hijos);
    if (hijos) this.cerrar();
    this.margenes();
  }

  /** Dice a la cámara qué parte de la pantalla queda tapada. */
  margenes(): void {
    const s = app.motor?.scene;
    if (!s) return;
    if (this.duelo.enCurso) {
      if (s.isActive('Duelo')) { Object.assign(this.duelos.margen, this.duelo.margen()); }
      return;
    }
    if (this.batalla.enCurso) {
      const g = s.isActive('Aldea') ? this.aldea.gestos : s.isActive('Campo') ? this.campo.gestos : s.isActive('Asalto') ? this.asalto.gestos : null;
      if (g) Object.assign(g.margen, this.batalla.margen());
      return;
    }
    const g = s.isActive('Aldea') && this.aldea.gestos;
    if (!g) return;
    const k = 1 / app.motor.scale.zoom, hoja = this.hoja;
    g.margen = { arriba: 54 * k, abajo: (hoja ? 0 : 70) * k, der: (hoja?.offsetWidth ?? 0) * k };
  }

  // ------------------------------------------------------------ paneles

  abrir(p: Panel): void {
    this.panel?.alCerrar?.();
    this.panel = p;
    this.hoja?.remove();
    const cuerpo = h('div', { class: 'cuerpo' });
    this.hoja = h('section', { class: `hoja ${p.clase ?? ''}`, role: 'dialog', 'aria-label': p.titulo }, h('div', { class: 'greca' }), h('header', null, p.icono && dib(p.icono, 30), h('h2', null, p.titulo), h('button', { type: 'button', class: 'cerrar', 'aria-label': 'Cerrar', al: { click: () => { suena('cierra'); this.cerrar(); } } }, '×')), cuerpo);
    this.raiz.insertBefore(this.hoja, this.avisos);
    this.raiz.classList.add('con-hoja');
    this.pintarPanel();
    this.margenes();
    if (p.pieza !== undefined) { this.aldea.senalar(null); this.aldea.irA(p.pieza); }
  }

  cerrar(): void {
    if (!this.panel) return;
    this.panel.alCerrar?.();
    this.panel = null;
    const v = this.hoja!;
    this.hoja = null;
    this.raiz.classList.remove('con-hoja');
    v.classList.add('sale');
    setTimeout(() => v.remove(), 200);
    if (app.motor.scene.isActive('Aldea')) this.aldea.elegir(null);
    this.margenes();
  }

  get abierto(): Panel | null {
    return this.panel;
  }

  private pintarPanel(): void {
    if (!this.panel || !this.hoja) return;
    const c = this.hoja.querySelector<HTMLElement>('.cuerpo')!, y = c.scrollTop, columnas = [...c.querySelectorAll('.columna')].map((e) => e.scrollTop);
    const antes = this.hoja.querySelector(':scope > .pestanas'), tx = antes?.scrollLeft ?? 0, ty = antes?.scrollTop ?? 0;
    const nodos = this.panel.cuerpo().flat().filter((n): n is Node => n instanceof Node), p = nodos[0] instanceof HTMLElement && nodos[0].classList.contains('pestanas') ? nodos.shift() as HTMLElement : null;
    antes?.remove();
    this.hoja.classList.toggle('con-pestanas', Boolean(p));
    if (p) { c.before(p); p.scrollLeft = tx; p.scrollTop = ty; }
    c.replaceChildren(...nodos);
    c.scrollTop = y;
    c.querySelectorAll('.columna').forEach((e, i) => { e.scrollTop = columnas[i] ?? 0; });
  }

  /** Lleva el panel abierto al principio. */
  subir(): void {
    const c = this.hoja?.querySelector('.cuerpo');
    if (c) c.scrollTop = 0;
  }

  /** Rehace el panel abierto. Con `ya` no espera a que se levante el dedo. Mientras se escribe tampoco se rehace: se cerraría el teclado. */
  refrescar(ya = false): void {
    if (!this.panel) { this.pendiente = false; return; }
    const escribe = document.activeElement instanceof HTMLInputElement && document.activeElement.type !== 'checkbox' && this.hoja?.contains(document.activeElement);
    if ((this.dedo || escribe) && !ya) { this.pendiente = true; return; }
    this.pendiente = false;
    this.pintarPanel();
  }

  // ------------------------------------------------------------ avisos y diálogos

  aviso(texto: string, tipo?: 'bien' | 'mal'): void {
    if (this.esperan) { this.esperan.push([texto, tipo]); return; }
    if ([...this.avisos.children].some((e) => e.textContent === texto)) return;
    const e = h('p', { class: `aviso ${tipo ?? ''}` }, texto);
    this.avisos.append(e);
    while (this.avisos.children.length > 3) this.avisos.firstChild!.remove();
    setTimeout(() => { e.classList.add('sale'); setTimeout(() => e.remove(), 250); }, 2200 + texto.length * 28);
  }

  /** Devuelve los textos solo la primera vez que se piden. */
  unaVez(id: string, textos: string[]): string[] {
    const c = app.juego.e.cuenta;
    if (c[`dicho:${id}`]) return [];
    c[`dicho:${id}`] = 1;
    return textos;
  }

  /** Nana Greda habla. Se avanza tocando. */
  async dialogo(lineas: string[], quien = 'curandera', nombre = 'Nana Greda'): Promise<void> {
    if (!lineas.length) return;
    while (this.dialogando) await new Promise((r) => setTimeout(r, 200));
    this.dialogando = true;
    const texto = h('p'), caja = h('button', { type: 'button', class: 'dialogo' }, retrato(quien, 104), h('span', { class: 'globo-texto' }, h('strong', null, nombre), texto, h('small', null, 'Toca para seguir')));
    const velo = h('div', { class: 'velo bajo' }, caja);
    this.raiz.append(velo);
    for (const l of lineas) {
      texto.textContent = l;
      caja.classList.remove('entra');
      void caja.offsetWidth;
      caja.classList.add('entra');
      suena('habla');
      await new Promise<void>((r) => { const t = performance.now(); velo.onclick = () => { if (performance.now() - t > 250) r(); }; });
    }
    velo.remove();
    this.dialogando = false;
  }

  /** Ventana al centro con botones. Devuelve el número del botón elegido, o −1. */
  ventana(titulo: string, cuerpo: (Node | string)[], botones: { texto: string; clase?: string }[], clase = ''): Promise<number> {
    return new Promise((listo) => {
      const fin = (n: number) => { velo.remove(); listo(n); };
      const velo = h('div', { class: 'velo', al: { click: (e) => { if (e.target === velo) fin(-1); } } }, h('section', { class: `ventana ${clase}`, role: 'alertdialog', 'aria-label': titulo }, h('div', { class: 'greca' }), h('h2', null, titulo), cuerpo, h('div', { class: 'acciones' }, botones.map((b, i) => boton(b.texto, () => fin(i), { clase: b.clase })))));
      this.raiz.append(velo);
    });
  }

  private esperan: [string, ('bien' | 'mal')?][] | null = null;
  /** medios segundos que lleva sin pasar nada */
  private calma = 0;

  /** Guarda los avisos mientras se ve el resultado de una pelea, para que no lo tapen. */
  callar(si: boolean): void {
    const l = this.esperan ?? [];
    this.esperan = si ? l : null;
    if (!si) for (const [t, q] of l) this.aviso(t, q);
  }

  async premio(titulo: string, c: Costo, extra: Node[] = []): Promise<void> {
    await this.ventana(titulo, [h('div', { class: 'botin' }, precio(c, true, 40)), ...extra], [{ texto: 'Qué bien', clase: 'verde' }], 'premio');
  }

  // ------------------------------------------------------------ encargos y guía

  private tocarEncargo(): void {
    const j = app.juego, l = j.encargosActivos(), q = l.find((x) => j.cumplido(x)) ?? l[0];
    if (!q) return;
    suena('toque');
    if (j.cumplido(q)) this.cobrar(q.id);
    else this.ir(q);
  }

  cobrar(id: string): void {
    const j = app.juego, q = j.encargosActivos().find((x) => x.id === id);
    const c = intentar(() => j.cobrarEncargo(id));
    if (!c || !q) return;
    suena('moneda');
    const huevo = q.huevo ? h('div', { class: 'botin-huevo' }, dib(`${q.huevo}_huevo`, 110), h('p', null, `Un huevo de ${DRAGONES[q.huevo].nombre}. Ponlo en el horno.`)) : null;
    void this.premio(q.titulo, c, huevo ? [huevo] : []).then(() => this.guiar());
  }

  /** Lleva a donde se cumple un encargo. */
  ir(q: Encargo): void {
    const j = app.juego;
    this.cerrar();
    const { pieza, construir, abrir } = q.ir;
    if (abrir === 'mapa') { this.abrir(panelMapa(this, 'grietas')); return; }
    if (abrir === 'fortalezas') { this.abrir(panelMapa(this, 'fortalezas')); return; }
    if (abrir === 'tareas') { this.abrir(panelEncargos(this, 'hoy')); return; }
    if (abrir === 'dragones') { this.abrir(panelDragones(this, undefined, 'mios')); return; }
    if (abrir === 'nidal') { if (j.hay('nidal')) this.abrir(panelDragones(this, undefined, 'nidal')); else { abrirEn('nidal'); this.abrir(panelConstruir(this, 'nidal')); } return; }
    if (abrir === 'defensa') { if (!j.tiene('torre_vigia')) { abrirEn('torre_vigia'); this.abrir(panelConstruir(this, 'torre_vigia')); } else this.abrir(panelMapa(this)); return; }
    if (abrir === 'campamento') { if (j.e.campamento) { this.aldea.irACampamento(); this.prepararBatalla('campamento'); } else this.aviso('Ahora no hay nadie acampando cerca. Ya van a venir'); return; }
    if (abrir === 'ampliar') { const i = this.aldea.parcelaCercana(); if (i !== undefined) this.abrir(panelParcela(this, i)); return; }
    if (construir) {
      const p = j.e.piezas.find((x) => x.t === construir && !j.esObstaculo(x));
      const falta = q.cuenta.startsWith('hecho:') ? !p?.obra : !p;
      if (falta) { abrirEn(construir); this.abrir(panelConstruir(this, construir)); } else this.abrir(panelPieza(this, p!.id));
      return;
    }
    const p = pieza === '#obstaculo' ? this.aldea.obstaculoCercano() : j.e.piezas.find((x) => x.t === pieza);
    if (!p) return;
    if (pieza === 'huerta' || pieza === '#obstaculo') { this.aldea.irA(p.id); this.aldea.senalar(p.id); } else this.abrir(panelPieza(this, p.id));
  }

  /** Flecha sobre lo que toca hacer en los primeros encargos. */
  guiar(): void {
    const j = app.juego, q = j.encargosActivos()[0];
    this.aldea.senalar(null);
    if (this.tutorial.activo) return;
    if (q?.id === 'cosecha' && !j.cumplido(q)) { const p = j.e.piezas.find((x) => x.t === 'huerta'); if (p) this.aldea.senalar(p.id); }
  }

  private alTerminar(p: Pieza): void {
    if (p.t === 'horno' && p.n === 1) void this.dialogo(this.unaVez('horno', ['¿Sientes ese calor? Hacía años que nadie encendía un horno en la isla.', 'Cobra el encargo: entre las cenizas quedó algo para ti.']));
    if (p.t === 'cuartel' && p.n === 1) void this.dialogo(this.unaVez('cuartel', ['Bien pensado. Del otro lado del monte se oyen crujidos: son los Resecos.', 'Entrena algunos lanceros y abre el mapa cuando estén listos.']));
    if (p.t === 'centro' && p.n === 2) void this.dialogo(this.unaVez('tinaja2', ['¡Mira qué tinaja! Ahora se pueden construir cantera, molino, torres y mucho más.', 'Pero también nos ven desde más lejos. De vez en cuando se abrirá una grieta cerca de la aldea: ten a tu gente preparada.']));
    if (p.t === 'centro' && p.n === 3) void this.dialogo(this.unaVez('tinaja3', ['Nunca vi una tinaja tan grande. Con ella podemos hacer gólems y llamar a las magas.', 'La Cumbre Callada ya no parece tan lejos.', 'Ah, y otra cosa: con un nidal dos dragones pueden criar juntos. A veces sale un huevo que nadie vio antes.']));
    if (p.t === 'centro' && p.n === 4) void this.dialogo(this.unaVez('tinaja4', ['Desde la boca de esta tinaja se ve el mar por los cuatro costados.', 'Todo puede subir un nivel más. Y tus dragones también pueden crecer un poco más.']));
    if (p.t === 'centro' && p.n === 5) void this.dialogo(this.unaVez('tinaja5', ['Cinco cocciones y ninguna rajadura. Mi abuela no me lo creería.', 'Ya no hay tinaja más grande en ningún lado. Ahora es la isla la que tiene que crecer a tu alrededor.']));
    if (p.t === 'casa_heroes' && p.n === 1) void this.dialogo(this.unaVez('salon', ['Una mesa larga y un fuego siempre encendido. Los héroes no buscan mucho más que eso.']));
    if (p.t === 'nidal' && p.n === 1) void this.dialogo(this.unaVez('nidal', ['Deja que dos dragones adultos pasen un rato juntos en el nidal. Cada pareja tiene su propio huevo.', 'También pueden salir a volar solos. Siempre vuelven con algo en las patas.']));
  }

  /** Muestra la entrada, con las cuentas. Termina cuando se cierra. */
  async entrar(paso?: Paso): Promise<void> {
    this.cerrar();
    this.entrada = abrirEntrada(this, paso);
    await this.entrada.fin;
    this.entrada = null;
  }

  async bienvenida(): Promise<void> {
    const { cuenta } = app.juego.e, l = this.unaVez('inicio', ['¡Al fin llega alguien! Soy Nana Greda. Ven, te muestro cómo se vive aquí.']);
    // 1: el tutorial está a medias; si se cierra el juego, sigue la próxima vez
    if (l.length) { cuenta.guia = 1; await this.dialogo(l); }
    if (cuenta.crecio === 1) {
      cuenta.crecio = 2;
      await this.dialogo(['¡Mira cómo creció la isla! Ahora hay monte espeso, nieve, tierra seca y una bahía con islotes.', 'Tu aldea sigue igual, en el medio de todo. Aleja la vista con dos dedos para ver lo nuevo, y toca una parcela para ampliar.']);
    }
    this.guiar();
    if (cuenta.guia === 1) this.tutorial.empezar();
  }

  private async regalo(): Promise<void> {
    const j = app.juego, dia = hoy(), n = j.regaloPendiente(dia);
    if (!n) return;
    const si = await this.ventana('Regalo de hoy', [h('ol', { class: 'dias' }, Array.from({ length: 7 }, (_, i) => h('li', { class: i + 1 < n ? 'pasado' : i + 1 === n ? 'hoy' : '' }, h('small', null, `Día ${i + 1}`), precio(j.premioDia(i + 1), true, 18)))), h('p', { class: 'nota' }, 'Vuelve mañana para el siguiente. Si faltas un día, la cuenta empieza otra vez.')], [{ texto: 'Tomar', clase: 'verde' }], 'regalo');
    if (si !== 0) return;
    if (intentar(() => j.tomarRegalo(dia))) suena('cofre');
  }

  // ------------------------------------------------------------ visitas

  private async cortina(titulo: string, texto: string, cambio: () => Promise<void>): Promise<void> {
    const c = h('div', { class: 'cortina' }, h('strong', null, titulo), h('small', null, texto));
    this.raiz.append(c);
    await new Promise((r) => setTimeout(r, 260));
    await cambio();
    await new Promise((r) => setTimeout(r, 260));
    c.classList.add('sale');
    setTimeout(() => c.remove(), 320);
  }

  /** Vuelve a armar la escena de la aldea con otra partida. */
  mostrarAldea(datos: object = {}): Promise<void> {
    const e = app.motor.scene.getScene('Aldea');
    return new Promise((r) => { e.events.once('create', () => r()); app.motor.scene.start('Aldea', datos); });
  }

  async visitar(v: Visita): Promise<void> {
    this.cerrar();
    this.mostrarHud(false);
    this.visita = v;
    await this.cortina(v.titulo, v.uid ? 'De visita' : 'Pasa, la puerta está abierta', async () => { await this.mostrarAldea({ j: v.j, visita: true }); this.pintarVisita(); });
  }

  pintarVisita(): void {
    this.barraVisita?.remove();
    this.barraVisita = this.visita ? barraVisita(this, this.visita) : null;
    if (this.barraVisita) this.raiz.insertBefore(this.barraVisita, this.avisos);
  }

  async terminarVisita(): Promise<void> {
    if (!this.visita) return;
    this.visita = null;
    await this.cortina(nube.nombre, 'De vuelta en casa', async () => { this.pintarVisita(); await this.mostrarAldea(); });
    this.mostrarHud(true);
    this.pintarHud();
  }

  abrirDuelos(): void {
    this.abrir(panelMapa(this, 'duelo'));
  }

  prepararBatalla(id: string): void {
    this.batalla.preparar(id);
  }

  /** Desafío amistoso a otra aldea. */
  desafiar(r: Rival): void {
    this.batalla.preparar('desafio', r);
  }

  /** Botón atrás de Android. Devuelve false si no había nada que cerrar. */
  atras(): boolean {
    const velo = this.raiz.querySelector<HTMLElement>('.velo:not(.bajo)');
    if (velo) { velo.click(); return true; }
    if (this.raiz.querySelector('.velo.bajo')) { this.raiz.querySelector<HTMLElement>('.velo.bajo')!.click(); return true; }
    if (this.entrada) return this.entrada.atras();
    if (this.tutorial.atras()) return true;
    if (this.duelo.enCurso) { void this.duelo.salir(); return true; }
    if (this.batalla.enCurso) { void this.batalla.salir(); return true; }
    if (this.visita) { void this.terminarVisita(); return true; }
    if (!this.barraModo.classList.contains('oculta')) { this.aldea.cancelar(); return true; }
    if (this.panel) { this.cerrar(); return true; }
    return false;
  }
}

