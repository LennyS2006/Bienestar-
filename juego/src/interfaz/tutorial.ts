import { app, suena } from '../app';
import { h, retrato } from './dom';
import type { Interfaz } from './interfaz';
import { abrirEn } from './paneles';

/** Un recuadro del escenario, en partes de 0 a 1 de su ancho y de su alto. */
export interface Recuadro { x: number; y: number; w: number; h: number }

interface Paso {
  texto: () => string;
  /** lo que se ilumina; null si ahora no está a la vista */
  blanco: () => Recuadro | null;
  /** con `listo` hay que hacerlo de verdad; sin él, un toque en cualquier lado sigue */
  listo?: () => boolean;
  /** deja usar toda la pantalla, por ejemplo para arrastrar un edificio */
  libre?: () => boolean;
}

/** Las primeras veces: se ilumina un lugar por vez, con una frase corta. Lo que está oscuro no se puede tocar. */
export class Tutorial {
  private capa: HTMLElement | null = null;
  private pasos: Paso[] = [];
  private paso = 0;
  private reloj = 0;
  private juego = app.juego;
  private firma = '';
  /** cuándo empezó a verse este paso, y desde cuándo no aparece lo que señala */
  private desde = 0;
  private perdido = 0;
  private repaso = false;

  constructor(private readonly ui: Interfaz) {}

  get activo(): boolean { return this.capa !== null; }

  /** Con `repaso` solo muestra dónde está cada cosa, sin pedir que se haga nada. */
  empezar(repaso = false): void {
    this.quitar();
    this.juego = app.juego;
    this.repaso = repaso;
    this.pasos = repaso ? this.recorrido() : this.primeros();
    this.paso = 0;
    this.firma = '';
    this.perdido = 0;
    if (repaso) { const p = this.huerta(); if (p) this.ui.aldea.irA(p.id); }
    const tapa = () => h('div', { class: 'tapa', al: { click: () => this.toque() } });
    this.capa = h('div', { class: 'tuto oculta' }, tapa(), tapa(), tapa(), tapa(), tapa(),
      h('i', { class: 'luz' }), h('img', { class: 'dedo', src: app.motor.textures.getBase64('flecha_guia'), alt: '' }),
      h('div', { class: 'cartel', role: 'status' }, retrato('curandera', 62), h('div', null, h('p'), h('footer', null, h('small'), h('button', { type: 'button', class: 'salta', al: { click: () => { suena('toque'); this.terminar(); } } }, 'Saltar')))));
    this.ui.raiz.append(this.capa);
    this.ui.aldea.senalar(null);
    this.reloj = window.setInterval(() => this.mirar(), 90);
  }

  /** El botón «atrás» de Android. Devuelve si había algo para seguir. */
  atras(): boolean {
    if (!this.capa || this.capa.classList.contains('oculta') || this.pasos[this.paso].listo) return false;
    this.toque();
    return true;
  }

  private quitar(): void {
    clearInterval(this.reloj);
    this.capa?.remove();
    this.capa = null;
    this.ui.raiz.classList.remove('con-tuto');
  }

  private terminar(): void {
    this.quitar();
    if (!this.repaso) this.juego.e.cuenta.guia = 2;
    this.ui.guiar();
  }

  private toque(): void {
    if (this.pasos[this.paso].listo || performance.now() - this.desde < 350) return;
    this.sigue();
    this.mirar();
  }

  private sigue(): void {
    suena(this.pasos[this.paso].listo ? 'listo' : 'toque');
    this.paso++;
    this.perdido = 0;
    if (this.paso >= this.pasos.length) this.terminar();
  }

  private mirar(): void {
    const capa = this.capa, ui = this.ui;
    if (!capa) return;
    // se cargó otra partida
    if (app.juego !== this.juego) { this.quitar(); return; }
    if (this.pasos[this.paso].listo?.()) { this.sigue(); if (!this.capa) return; }
    const p = this.pasos[this.paso];
    const tapado = ui.afuera || !app.motor.scene.isActive('Aldea') || Boolean(ui.raiz.querySelector('.velo, .cortina'));
    const b = tapado ? null : p.blanco();
    capa.classList.toggle('oculta', !b);
    ui.raiz.classList.toggle('con-tuto', Boolean(b));
    if (!b) {
      this.firma = '';
      // algo que solo se muestra y no aparece no puede frenar lo demás
      if (tapado || p.listo) this.perdido = 0;
      else if (!this.perdido) this.perdido = performance.now();
      else if (performance.now() - this.perdido > 1200) this.sigue();
      return;
    }
    this.perdido = 0;
    const libre = p.libre?.() ?? false, texto = p.texto();
    const firma = [this.paso, texto, libre, ...[b.x, b.y, b.w, b.h].map((n) => n.toFixed(3))].join('|');
    if (firma === this.firma) return;
    const nuevo = !this.firma.startsWith(`${this.paso}|${texto}|`);
    this.firma = firma;
    this.poner(capa, b, texto, Boolean(p.listo), libre, nuevo);
  }

  private poner(capa: HTMLElement, b: Recuadro, texto: string, hacer: boolean, libre: boolean, nuevo: boolean): void {
    const pc = (n: number) => `${(n * 100).toFixed(2)}%`;
    const [arriba, abajo, izq, der, medio, luz, dedo, cartel] = [...capa.children] as HTMLElement[];
    const caja = (e: HTMLElement, x: number, y: number, w: number, a: number) => { Object.assign(e.style, { left: pc(x), top: pc(y), width: pc(Math.max(0, w)), height: pc(Math.max(0, a)) }); };
    capa.classList.toggle('libre', libre);
    caja(arriba, 0, 0, 1, b.y);
    caja(abajo, 0, b.y + b.h, 1, 1 - b.y - b.h);
    caja(izq, 0, b.y, b.x, b.h);
    caja(der, b.x + b.w, b.y, 1 - b.x - b.w, b.h);
    caja(medio, b.x, b.y, b.w, b.h);
    caja(luz, b.x, b.y, b.w, b.h);
    medio.classList.toggle('oculta', hacer);
    // la flecha va encima si hay lugar; si no, debajo
    const cx = b.x + b.w / 2, encima = b.y > 0.2;
    dedo.classList.toggle('sube', !encima);
    Object.assign(dedo.style, { left: pc(cx), top: pc(encima ? b.y : b.y + b.h) });
    const aDerecha = cx < 0.5;
    Object.assign(cartel.style, { left: aDerecha ? pc(b.x + b.w + 0.04) : 'auto', right: aDerecha ? 'auto' : pc(1 - b.x + 0.04), maxWidth: `min(300px, ${pc((aDerecha ? 1 - b.x - b.w : b.x) - 0.05)})`, top: pc(libre ? b.y - 0.2 : Math.min(0.82, Math.max(0.2, b.y + b.h / 2))) });
    if (!nuevo) return;
    this.desde = performance.now();
    cartel.querySelector('p')!.textContent = texto;
    cartel.querySelector('small')!.textContent = `${this.paso + 1}/${this.pasos.length}${hacer ? '' : ' · toca para seguir'}`;
    cartel.querySelector('button')!.classList.toggle('oculta', this.paso === this.pasos.length - 1);
    cartel.classList.remove('entra');
    void cartel.offsetWidth;
    cartel.classList.add('entra');
    suena('habla');
  }

  // ------------------------------------------------------------ qué se señala

  private huerta() { return this.juego.e.piezas.find((p) => p.t === 'huerta'); }

  /** Dónde está un elemento, aunque el escenario esté girado o agrandado. */
  private elemento(sel: string): Recuadro | null {
    const e = this.ui.raiz.querySelector<HTMLElement>(sel);
    if (!e) return null;
    const r = e.getBoundingClientRect(), R = this.ui.raiz.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return null;
    const girado = (this.ui.raiz.offsetWidth > this.ui.raiz.offsetHeight) !== (R.width > R.height);
    const q = girado ? { x: (r.top - R.top) / R.height, y: (R.right - r.right) / R.width, w: r.height / R.height, h: r.width / R.width } : { x: (r.left - R.left) / R.width, y: (r.top - R.top) / R.height, w: r.width / R.width, h: r.height / R.height };
    // un poco de aire alrededor
    const x = Math.max(0, q.x - 0.006), y = Math.max(0, q.y - 0.012);
    return { x, y, w: Math.min(1, q.x + q.w + 0.006) - x, h: Math.min(1, q.y + q.h + 0.012) - y };
  }

  private deHuerta(): Recuadro | null { const p = this.huerta(); return p ? this.ui.aldea.enPantalla(p.id) : null; }

  private lugares(): Paso[] {
    return [
      { texto: () => 'Mapa: pelea y gana premios', blanco: () => this.elemento('[data-id=mapa]') },
      { texto: () => 'Tienda: un dragón gratis cada semana', blanco: () => this.elemento('[data-id=tienda]') },
      { texto: () => 'Dragones: críalos y pelean contigo', blanco: () => this.elemento('[data-id=dragones]') },
      { texto: () => 'Duelo: tu aldea contra otra', blanco: () => this.elemento('.suelto.duelo') },
      { texto: () => 'Encargos: ¿no sabes qué hacer? Mira aquí', blanco: () => this.elemento('[data-id=encargos]') },
    ];
  }

  private recorrido(): Paso[] {
    return [
      { texto: () => 'Toca tus cultivos para cosechar', blanco: () => this.deHuerta() },
      { texto: () => 'Construir: casas, granjas y defensas', blanco: () => this.elemento('[data-id=construir]') },
      ...this.lugares(),
    ];
  }

  private primeros(): Paso[] {
    const j = this.juego, cobrado = () => j.e.encargos.includes('cosecha');
    const colocando = () => Boolean(this.ui.raiz.querySelector('.modo:not(.oculta)'));
    const mal = () => Boolean(this.ui.raiz.querySelector('.modo .boton.apagado'));
    const panel = () => this.ui.abierto?.titulo === 'Construir';
    return [
      { texto: () => 'Toca la huerta para cosechar', blanco: () => this.deHuerta(), listo: () => cobrado() || (j.e.cuenta['cosecha:comida'] ?? 0) > 0 },
      { texto: () => '¡Bien! Cobra tu premio', blanco: () => this.elemento('#h-encargo'), listo: cobrado },
      {
        texto: () => (colocando() ? (mal() ? 'Arrástrala a un lugar verde' : 'Ponla donde quieras') : panel() ? 'Elige la choza' : 'Ahora toca Construir'),
        blanco: () => {
          if (colocando()) return this.elemento('.modo .acciones .boton:last-child');
          if (panel()) return this.elemento('.hoja:not(.sale) .tarjeta[data-id=choza]');
          abrirEn('choza');
          return this.elemento('[data-id=construir]');
        },
        listo: () => j.e.piezas.filter((p) => p.t === 'choza').length > 1,
        libre: colocando,
      },
      ...this.lugares(),
    ];
  }
}
