import Phaser from 'phaser';
import { app, suena } from '../app';
import { EDIFICIOS } from '../datos/edificios';
import { OBRAS } from '../datos/fortalezas';
import { REGIONES } from '../datos/misiones';
import type { Batalla, Figura } from '../nucleo/batalla';
import type { Juego } from '../nucleo/juego';
import { azar } from '../nucleo/util';
import { Aire } from './aire';
import { Cielo, type Fuente } from './cielo';
import { Combate } from './combate';
import { fuenteCifras } from './fabricar';
import { Gestos } from './gestos';
import { DIBUJOS, ponPieza } from './hojas';
import { Isla, dibujoDe } from './isla';
import { aCasillaX, aCasillaY, aPantallaX, aPantallaY } from './iso';
import { Piso } from './piso';
import { Vivo } from './vivo';

interface Obra extends Fuente { f: Figura; vivo: Vivo | null; x: number; golpe: number; humo: number; color: number }
/** A quién se está por bajar. */
export interface Chapa { t: string; dragon?: number }

/** hora del día en cada región: las brasas lucen de noche */
const HORA = [0.3, 0.63, 0.3, 0.3, 0.7, 0.735];

/** Asalto a una fortaleza de los Resecos, o desafío a otra aldea. La gente baja donde se toca. */
export class Asalto extends Phaser.Scene {
  b!: Batalla;
  combate!: Combate;
  gestos!: Gestos;
  margen = { arriba: 0, abajo: 0 };
  /** se cumple cuando las animaciones ya están cargadas */
  lista!: Promise<void>;
  /** alguien bajó, o no se pudo */
  alBajar: ((bien: boolean) => void) | null = null;
  private aldea: Juego | null = null;
  private avisaLista!: () => void;
  private elegido: Chapa | null = null;
  private obras = new Map<number, Obra>();
  private quietos: { img: Phaser.GameObjects.Image; dibujo: string; vivo: Vivo | null }[] = [];
  private piso!: Piso;
  private aire: Aire | null = null;
  private cielo!: Cielo;
  private zona!: Phaser.GameObjects.Graphics;
  private zonaVieja = '';
  private nube!: Phaser.GameObjects.Particles.ParticleEmitter;
  private monedas!: Phaser.GameObjects.Particles.ParticleEmitter;
  private llamas!: Phaser.GameObjects.Particles.ParticleEmitter;
  private chorro = -1;
  private quejas = 0;
  private toque = 0;

  constructor() {
    super('Asalto');
  }

  init(d: { b: Batalla; aldea?: Juego }) {
    this.b = d.b;
    this.aldea = d.aldea ?? null;
    this.obras = new Map();
    this.quietos = [];
    this.elegido = null;
    this.zonaVieja = '';
    this.chorro = -1;
    this.aire = null;
    this.alBajar = null;
    this.lista = new Promise<void>((r) => { this.avisaLista = r; });
  }

  create() {
    fuenteCifras(this);
    app.avisos.emitir('ambiente', {});
    const p = this.b.plano!, L = p.lado, liviano = app.ajustes.liviano;
    this.zona = this.add.graphics().setDepth(-857);
    this.nube = this.add.particles(0, 0, 'bocanada', { emitting: false, lifespan: { min: 700, max: 1700 }, speed: { min: 20, max: 110 }, angle: { min: 190, max: 350 }, scale: { start: 0.4, end: 1.5 }, alpha: { start: 0.8, end: 0 }, rotate: { min: -40, max: 40 }, tint: 0xe6cfb0, gravityY: -14 }).setDepth(640);
    this.monedas = this.add.particles(0, 0, 'iconos', { frame: 'i_moneda', emitting: false, lifespan: { min: 700, max: 1200 }, speed: { min: 180, max: 420 }, angle: { min: 230, max: 310 }, rotate: { start: 0, end: 360 }, scale: { start: 0.42, end: 0.26 }, alpha: { start: 1, end: 0, ease: 'Quint.easeIn' }, gravityY: 780 }).setDepth(736);
    this.llamas = this.add.particles(0, 0, 'punto', { emitting: false, lifespan: { min: 380, max: 760 }, speedY: { min: -90, max: -40 }, speedX: { min: -14, max: 14 }, scale: { start: 0.62, end: 0 }, tint: [0xffd060, 0xff8a2a, 0xe0401c], blendMode: 'ADD' }).setDepth(601);
    if (this.aldea) this.armarAldea(this.aldea, liviano);
    else this.armarFuerte(liviano);
    this.cielo = this.aldea ? new Cielo(this, { cielo: app.ajustes.cielo, clima: false, liviano }) : new Cielo(this, { cielo: false, clima: false, liviano, hora: HORA[p.region] });
    this.cielo.minimo = 0.52;
    this.combate = new Combate(this, this.b, {
      punto: (x, y) => ({ sx: aPantallaX(x, y), sy: aPantallaY(x, y), prof: x - y }),
      alCaer: (f) => this.derrumbar(f),
      alGolpe: (f) => { const o = this.obras.get(f.id); if (o && o.golpe <= 0) o.golpe = 0.1; },
      alto: (f) => { const o = this.obras.get(f.id); return o ? DIBUJOS[o.dibujo].ancla[1] * 0.9 : 70; },
    });

    const m = L / 2, C = 1.5;
    this.gestos = new Gestos(this, { x0: aPantallaX(-C, m), x1: aPantallaX(L + C, m) + (L / 2) * 64, y0: aPantallaY(0, L) * 0.86, y1: aPantallaY(L, 0) * 0.86 });
    this.gestos.espera = 190;
    this.gestos.margen = this.margen;
    this.gestos.alTocar = (x, y) => { this.toque = this.time.now; if (this.combate.apuntando || !this.elegido) this.combate.tocar(aCasillaX(x, y), aCasillaY(x, y)); else this.bajar(x, y); };
    this.gestos.alMantener = () => { if (!this.elegido || this.combate.apuntando) return false; this.chorro = 0; return true; };
    this.medir();
    this.scale.on('resize', this.medir, this);
    const n = this.b.nucleo;
    this.gestos.irA(aPantallaX(n.x, n.y), aPantallaY(n.x, n.y) - 40, this.gestos.zoomMin * 1.9, 0);
    this.events.once('shutdown', () => { this.scale.off('resize', this.medir, this); this.combate.destruir(); this.piso.destruir(); this.cielo.destruir(); this.aire?.destruir(); });
    void this.combate.preparar().then(() => this.avisaLista());
  }

  /** El acercamiento más lejano deja ver todo el lugar. */
  private medir() {
    const L = this.b.plano!.lado, W = this.scale.width, H = this.scale.height - this.margen.arriba - this.margen.abajo;
    this.gestos.zoomMin = Phaser.Math.Clamp(Math.min(W / (L * 128 * 0.8), H / (L * 64 * 0.86)), 0.16, 1);
    this.gestos.zoomMax = Math.max(1.5, this.gestos.zoomMin * 4);
  }

  /** Aleja la cámara para mirar por dónde conviene entrar. */
  mostrarTodo(dura = 1100) {
    const L = this.b.plano!.lado, W = this.scale.width, z = W > this.scale.height ? this.gestos.zoomMin * 1.15 : this.gestos.zoomMin * 1.3;
    this.gestos.irA(aPantallaX(L / 2, L / 2), aPantallaY(L / 2, L / 2), z, dura);
  }

  elegir(q: Chapa | null) {
    this.elegido = q;
    if (q) this.combate.apuntando = false;
  }

  get eligiendo(): Chapa | null { return this.elegido; }

  // ------------------------------------------------------------ el lugar

  private armarFuerte(liviano: boolean) {
    const p = this.b.plano!, L = p.lado, reg = REGIONES[p.region], n = p.id.length * 5 + p.region * 11 + L;
    this.cameras.main.setBackgroundColor(reg.fondo);
    // la tierra pisada alrededor de cada construcción
    const pisada = new Set<string>();
    for (const q of p.piezas) for (let y = q.y - 1; y <= q.y + q.h; y++) for (let x = q.x - 1; x <= q.x + q.w; x++) pisada.add(`${x},${y}`);
    const base = reg.id === 'crater' ? 'seco' : 'tierra';
    const tipo = (x: number, y: number) => {
      if (pisada.has(`${x},${y}`)) return base;
      const m = Math.sin(x * 0.42 + n) + Math.cos(y * 0.47 - x * 0.18 + n * 0.3) + Math.sin((x + y) * 0.21 + n * 1.7) * 0.6;
      return m > 1.2 ? reg.mezcla : reg.suelo;
    };
    this.piso = new Piso(this, { x0: -16, y0: -16, w: L + 32, h: L + 32, mar: false, tipo, niebla: () => 0 }, { velo: 0.45, liviano, texturas: reg.texturas, brasa: reg.id === 'crater' ? 1 : reg.id === 'carbon' ? 0.4 : 0 });
    this.aire = new Aire(this, p.region, liviano);
    for (const f of this.b.figuras) if (f.pieza !== undefined) this.poner(f, this.dibujoObra(f), reg.tinte);
    // monte cerrado alrededor: por ahí no se entra
    const r = azar(n * 37), puestos: [number, number][] = [];
    for (let i = 0; i < 1500 && puestos.length < (liviano ? 80 : 150); i++) {
      const x = -9 + r() * (L + 18), y = -9 + r() * (L + 18);
      const fuera = Math.max(-x, x - L, -y, y - L);
      if (fuera < 0.5 || fuera > 9 || puestos.some(([a, b]) => Math.hypot(a - x, b - y) < 1.25)) continue;
      puestos.push([x, y]);
      const t = reg.estorbos[Math.floor(r() * reg.estorbos.length)], img = this.add.image(aPantallaX(x, y), aPantallaY(x, y), 'mundo', t).setDepth(x - y);
      ponPieza(img, t);
      this.quietos.push({ img: img.setScale(0.85 + r() * 0.4), dibujo: t, vivo: null });
    }
  }

  private armarAldea(j: Juego, liviano: boolean) {
    this.cameras.main.setBackgroundColor(0x3a8bc9);
    const isla = new Isla(this, j, true, liviano);
    this.piso = isla.piso;
    this.quietos.push(...isla.ribera.map((q) => ({ ...q, vivo: null })));
    const puesta = new Map(this.b.figuras.filter((f) => f.pieza !== undefined).map((f) => { const q = this.b.plano!.piezas[f.pieza!]; return [`${q.x},${q.y}`, f]; }));
    for (const p of j.e.piezas) {
      if (p.obra === 'nueva') continue;
      const f = EDIFICIOS[p.t] && puesta.get(`${p.x},${p.y}`), d = dibujoDe(j, p);
      if (f) { this.poner(f, d, 0xffffff); continue; }
      const [w, h] = j.tam(p), x = p.x + w / 2, y = p.y + h / 2, img = this.add.image(aPantallaX(x, y), aPantallaY(x, y), 'mundo', d).setDepth(x - y);
      ponPieza(img, d);
      this.quietos.push({ img, dibujo: d, vivo: Vivo.de(this, img, d) });
    }
  }

  /** La empalizada se dibuja según qué tiene al lado. */
  private dibujoObra(f: Figura): string {
    if (OBRAS[f.tipo]?.clase !== 'muralla') return f.tipo;
    const l = this.b.plano!.piezas, q = l[f.pieza!], hay = (dx: number, dy: number) => l.some((o) => o.t === q.t && o.x === q.x + dx && o.y === q.y + dy);
    const ex = hay(1, 0) || hay(-1, 0), ey = hay(0, 1) || hay(0, -1);
    return ex && !ey ? 'r_muro_x' : ey && !ex ? 'r_muro_y' : 'r_muro_torre';
  }

  private poner(f: Figura, dibujo: string, color: number) {
    const x = aPantallaX(f.x, f.y), img = this.add.image(x, aPantallaY(f.x, f.y), 'mundo', 'barril').setDepth(f.x - f.y);
    ponPieza(img, dibujo);
    img.setTint(color);
    this.obras.set(f.id, { f, img, dibujo, vivo: Vivo.de(this, img, dibujo), x, golpe: 0, humo: Math.random(), color });
  }

  private derrumbar(f: Figura) {
    const o = this.obras.get(f.id);
    if (!o) return;
    this.obras.delete(f.id);
    const { img } = o, y = img.y, ancho = (f.medio?.[0] ?? 0.5) * 2, lado = DIBUJOS.r_escombro?.casillas[0] ?? 2;
    o.vivo?.destruir();
    img.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xd8c0a8);
    this.tweens.add({ targets: img, scaleY: 0.15, scaleX: 1.12, y: y + 12, alpha: 0, duration: 260, ease: 'Quad.easeIn', onComplete: () => img.destroy() });
    if (this.textures.exists('fuerte')) {
      const r = this.add.image(o.x, y, 'fuerte', 'r_escombro').setDepth(-846);
      ponPieza(r, 'r_escombro');
      r.setFlipX(f.id % 2 === 0).setAlpha(0).setScale((ancho / lado) * (f.clase === 'muralla' ? 0.9 : 1.02));
      this.tweens.add({ targets: r, alpha: 1, delay: 140, duration: 200 });
    }
    const n = f.clase === 'muralla' ? 3 : 6 + Math.round(ancho * 4);
    for (let i = 0; i < n; i++) this.nube.emitParticleAt(o.x + (Math.random() - 0.5) * ancho * 80, y - Math.random() * ancho * 26, 1);
    const paga = OBRAS[f.tipo]?.botin ?? (['granero', 'mina', 'mercado', 'centro'].includes(f.tipo) ? 2 : 0);
    if (paga >= 2) { this.monedas.explode(app.ajustes.liviano ? 8 : 16, o.x, y - 40); suena('moneda'); }
    if (f.clase !== 'muralla') this.cameras.main.shake(180, 0.003 + ancho * 0.0008);
    this.zonaVieja = '';
  }

  // ------------------------------------------------------------ bajar gente

  private bajar(wx: number, wy: number) {
    const q = this.elegido;
    if (!q || this.b.fin || this.combate.pausa) return;
    const f = this.b.desplegar(q.t, aCasillaX(wx, wy), aCasillaY(wx, wy), q.dragon);
    if (f || this.time.now - this.quejas > 700) {
      if (!f) this.quejas = this.time.now;
      this.alBajar?.(f !== null);
    }
  }

  /** Marca dónde no se puede bajar. */
  private pintarZona() {
    const ver = this.elegido !== null && !this.b.fin, firma = ver ? `si${this.obras.size}` : 'no';
    if (firma === this.zonaVieja) return;
    this.zonaVieja = firma;
    const g = this.zona.clear();
    if (!ver) return;
    const L = this.b.plano!.lado, v = this.b.vedado, en = (x: number, y: number) => x >= 0 && y >= 0 && x < L && y < L && v[y * L + x] === 1;
    const P = (x: number, y: number) => new Phaser.Math.Vector2(aPantallaX(x, y), aPantallaY(x, y));
    g.fillStyle(0xe0412f, 0.17);
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      if (!en(x, y)) continue;
      let x1 = x;
      while (en(x1 + 1, y)) x1++;
      g.fillPoints([P(x, y), P(x1 + 1, y), P(x1 + 1, y + 1), P(x, y + 1)], true);
      x = x1;
    }
    g.lineStyle(5, 0xff7a5a, 0.75);
    const raya = (a: Phaser.Math.Vector2, b: Phaser.Math.Vector2) => g.lineBetween(a.x, a.y, b.x, b.y);
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      if (!en(x, y)) continue;
      if (!en(x, y - 1)) raya(P(x, y), P(x + 1, y));
      if (!en(x, y + 1)) raya(P(x, y + 1), P(x + 1, y + 1));
      if (!en(x - 1, y)) raya(P(x, y), P(x, y + 1));
      if (!en(x + 1, y)) raya(P(x + 1, y), P(x + 1, y + 1));
    }
    // hasta dónde llega el campo
    g.lineStyle(5, 0xfff4d8, 0.6).strokePoints([P(0, 0), P(L, 0), P(L, L), P(0, L)], true, true);
  }

  // ------------------------------------------------------------ cada cuadro

  update(t: number, dt: number) {
    dt = Math.min(dt, 120);
    if (this.chorro >= 0) {
      const p = this.input.activePointer;
      this.toque = t;
      if (!p.isDown || !this.elegido) this.chorro = -1;
      else if ((this.chorro -= dt) <= 0) { this.chorro = 130; this.bajar(this.gestos.mundoX(p.x), this.gestos.mundoY(p.y)); }
    }
    this.combate.actualizar(dt);
    if (this.b.auto && this.b.empezo && !this.combate.pausa && t - this.toque > 3500) this.acompanar(t);
    this.pintarZona();
    const s = dt / 1000, T = t / 1000;
    for (const o of this.obras.values()) {
      if (o.golpe > 0) {
        o.golpe -= s;
        const si = o.golpe > 0.045;
        o.img.setTintMode(si ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY).setTint(si ? 0xffffff : o.color).setX(o.x + (o.golpe > 0 ? (Math.random() - 0.5) * 7 : 0));
      }
      o.vivo?.actualizar(T, dt);
      const k = o.f.vida / o.f.max;
      if (k < 0.5 && (o.humo -= s) <= 0) {
        o.humo = 0.3 + Math.random() * 0.4;
        const alto = DIBUJOS[o.dibujo].ancla[1], w = (o.f.medio?.[0] ?? 0.5) * 50;
        this.nube.emitParticleAt(o.x + (Math.random() - 0.5) * w, o.img.y - alto * 0.55, 1);
        if (k < 0.28 && o.f.clase !== 'muralla') this.llamas.explode(3, o.x + (Math.random() - 0.5) * w, o.img.y - alto * 0.35);
      }
    }
    for (const q of this.quietos) q.vivo?.actualizar(T, dt);
    this.gestos.actualizar(dt);
    this.aire?.actualizar();
    this.cielo.actualizar(dt, this.fuentes());
    this.piso.actualizar(dt);
  }

  private *fuentes(): Iterable<Fuente> {
    yield* this.obras.values();
    yield* this.quietos;
  }

  /** En automático la cámara va sola hacia donde pelean. */
  private acompanar(t: number) {
    this.toque = t - 2300;
    let x = 0, y = 0, n = 0;
    for (const f of this.b.figuras) if (!f.bando && f.vida > 0 && f.c.vel > 0) { x += f.x; y += f.y; n++; }
    if (n) this.gestos.irA(aPantallaX(x / n, y / n), aPantallaY(x / n, y / n) - 30, Math.max(this.gestos.zoom, this.gestos.zoomMin * 1.7), 1300);
  }
}
