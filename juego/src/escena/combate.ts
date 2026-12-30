import Phaser from 'phaser';
import { vibra } from '../android';
import { app, suena } from '../app';
import type { TipoSoplo } from '../datos/tropas';
import { PASO, type Aviso, type Batalla, type Figura, type Suceso, type Tiro } from '../nucleo/batalla';
import { entre } from '../nucleo/util';
import { DIBUJOS, hoja, ponCuadro, type Accion } from './hojas';
import { NE, SO, rumbo } from './iso';

/** Cómo se ve en pantalla un punto de la batalla. */
export interface Proyeccion {
  punto(x: number, y: number): { sx: number; sy: number; prof: number };
  /** algo fijo (muralla, torre) se vino abajo */
  alCaer?(f: Figura): void;
  /** algo fijo recibió un golpe */
  alGolpe?(f: Figura): void;
  /** a qué altura termina algo fijo, para poner su barra y para saber de dónde salen sus tiros */
  alto?(f: Figura): number;
  /** encontraron la carreta perdida */
  alHallar?(): void;
}

interface Cuerpo {
  f: Figura;
  s: Phaser.GameObjects.Image;
  piso: Phaser.GameObjects.Image;
  fila: number;
  col: number;
  t: number;
  destello: number;
  alto: number;
  talla: number;
  cae: number;
  /** segundos que le faltan para tocar el suelo al bajar al campo */
  baja: number;
  tinte: number;
  cuenta: Cifra | null;
  /** segundos que le quedan del salto de sorpresa */
  salta: number;
}
interface Cifra { t: Phaser.GameObjects.BitmapText; v: number; n: number; de: number }
interface Vuelo { t: Tiro; s: Phaser.GameObjects.Image; desde: number; humo: number }

const COLOR_SOPLO: Record<TipoSoplo, number> = {
  fuego: 0xff8a2a, cura: 0x7fe08a, viento: 0xe8f4ff, corteza: 0xc79a62, hielo: 0x9adcff, destello: 0xfff0a0,
  vapor: 0xd8f0ff, estrellas: 0xffe98a, alud: 0xbfe6ff, vidrio: 0xa07cff, molde: 0xffc79a,
};
/** cuánto más grandes se dibujan los jefes */
const TALLA: Record<string, number> = { rey_reseco: 1.35, tenaza: 1.25, carbonero: 1.45, grieta_madre: 1.3 };
/** lo que mide una casilla en la pantalla, a lo ancho */
export const RADIO = 128 * Math.SQRT1_2;
const BAJADA = 0.26;
const FIESTA = [0xe0412f, 0xe8a82e, 0x1f8a83, 0xfbf1de, 0x7fc8ff];

type Chorro = Phaser.GameObjects.Particles.ParticleEmitter;

/** Dibuja una batalla: mueve los cuerpos, lanza los tiros y enciende los efectos. No decide nada. */
export class Combate {
  velocidad = 1;
  pausa = true;
  /** esperando que toquen dónde cae la olla */
  apuntando = false;
  alTerminar: ((gana: boolean) => void) | null = null;
  alOleada: ((n: number, de: number) => void) | null = null;
  /** alguien usó su poder */
  alPoder: ((f: Figura) => void) | null = null;
  /** un jefe anuncia un golpe, o cae */
  alJefe: ((f: Figura, que: 'avisa' | 'cae') => void) | null = null;
  /** un grupo se dio cuenta de que llegó gente; `ultimo` si es el de su aldea */
  alDespertar: ((ultimo: boolean) => void) | null = null;
  alHallar: (() => void) | null = null;
  private acum = 0;
  private cuerpos = new Map<number, Cuerpo>();
  private vuelos: Vuelo[] = [];
  private barras: Phaser.GameObjects.Graphics;
  private suelo: Phaser.GameObjects.Graphics;
  private rayos: Phaser.GameObjects.Graphics;
  private relampagos: { p: [number, number][]; v: number }[] = [];
  private caidas = new Map<Aviso, Phaser.GameObjects.Image>();
  private cifras: Cifra[] = [];
  private polvo: Chorro;
  private fuego: Chorro;
  private tiestos: Chorro;
  private astillas: Chorro;
  private brillo: Chorro;
  private nube: Chorro;
  private papel: Chorro;
  private grietas: Phaser.GameObjects.Image[] = [];
  private final = -1;
  private ultimoGolpe = 0;
  private latido = 0;
  /** segundos que quedan de cámara lenta */
  private lento = 0;
  private roto = false;
  private readonly menos: number;

  constructor(private readonly e: Phaser.Scene, readonly b: Batalla, readonly p: Proyeccion) {
    if (!e.cache.bitmapFont.exists('cifras')) throw new Error('Falta la fuente de cifras');
    this.menos = app.ajustes.liviano ? 0.5 : 1;
    this.suelo = e.add.graphics().setDepth(-856);
    this.barras = e.add.graphics().setDepth(700);
    this.rayos = e.add.graphics().setDepth(722).setBlendMode('ADD');
    const base = { emitting: false, lifespan: { min: 280, max: 640 }, scale: { start: 0.6, end: 0 } };
    const cae = { ...base, lifespan: { min: 380, max: 760 }, speed: { min: 90, max: 280 }, angle: { min: 200, max: 340 }, rotate: { min: 0, max: 360 }, scale: { start: 0.8, end: 0.25 }, gravityY: 700 };
    this.polvo = e.add.particles(0, 0, 'punto', { ...base, speed: { min: 20, max: 120 }, angle: { min: 180, max: 360 }, alpha: { start: 0.6, end: 0 }, tint: 0xd8b48a, gravityY: 40 }).setDepth(650);
    this.fuego = e.add.particles(0, 0, 'punto', { ...base, speed: { min: 30, max: 190 }, angle: { min: 190, max: 350 }, scale: { start: 0.95, end: 0 }, tint: [0xffd060, 0xff8a2a, 0xe0401c], blendMode: 'ADD', gravityY: -80 }).setDepth(720);
    this.tiestos = e.add.particles(0, 0, 'tiesto', { ...cae, tint: [0xa84a27, 0x7a3118, 0xd98a5a] }).setDepth(715);
    this.astillas = e.add.particles(0, 0, 'tiesto', { ...cae, alpha: { start: 1, end: 0.3 } }).setDepth(716);
    this.brillo = e.add.particles(0, 0, 'punto', { ...base, speed: { min: 20, max: 160 }, lifespan: { min: 400, max: 900 }, scale: { start: 0.4, end: 0 }, blendMode: 'ADD', gravityY: -40 }).setDepth(730);
    this.nube = e.add.particles(0, 0, 'bocanada', { emitting: false, lifespan: { min: 800, max: 1500 }, speed: { min: 14, max: 60 }, angle: { min: 200, max: 340 }, scale: { start: 0.35, end: 1.15 }, alpha: { start: 0.75, end: 0 }, rotate: { min: -40, max: 40 }, gravityY: -22 }).setDepth(717);
    this.papel = e.add.particles(0, 0, 'tiesto', { emitting: false, lifespan: { min: 1100, max: 2000 }, speed: { min: 160, max: 420 }, angle: { min: 235, max: 305 }, rotate: { start: 0, end: 720 }, scale: { start: 0.6, end: 0.4 }, alpha: { start: 1, end: 0, ease: 'Quint.easeIn' }, tint: FIESTA, gravityY: 420 }).setDepth(735);
    for (const [x, y] of b.grietas) {
      const q = p.punto(x, y);
      this.grietas.push(e.add.image(q.sx, q.sy, 'grieta').setDepth(-870).setScale(0));
    }
    for (const f of b.figuras) this.alta(f);
  }

  async preparar(): Promise<void> {
    await Promise.all(this.b.tipos().flatMap((id) => (['camina', 'ataca', 'vuelo'] as Accion[]).filter((a) => DIBUJOS[id]?.anim?.[a] && !(a === 'camina' && id.endsWith('_adulto'))).map((a) => hoja(this.e.game, id, a))));
    if (this.roto) return;
    this.dibujar(1);
    this.grietas.forEach((g, i) => this.e.tweens.add({ targets: g, scale: 1, delay: 350 + i * 250, duration: 500, ease: 'Back.easeOut', onStart: () => { this.polvo.explode(24, g.x, g.y); this.temblor(260, 0.003); suena('grieta'); } }));
  }

  private alta(f: Figura, sorpresa = false): Cuerpo | null {
    if (f.c.vel <= 0) return null;
    const q = this.p.punto(f.x, f.y), talla = (TALLA[f.tipo] ?? 1) * f.talla;
    const c: Cuerpo = {
      f, fila: f.bando ? SO : NE, col: 0, t: Math.random(), destello: 0, cae: -1, baja: 0, tinte: 0xffffff, cuenta: null, talla, salta: 0,
      alto: (DIBUJOS[f.tipo].ancla[1] - 6) * talla * (f.c.vuela && f.clase === 'dragon' ? 1.2 : 1),
      piso: this.e.add.image(q.sx, q.sy, 'anillo').setScale(f.c.radio * 0.86 * (f.c.jefe ? 1.35 : 1)).setTint(f.bando ? 0xe0412f : f.clase === 'heroe' ? 0xffc93a : 0x35c9b5).setAlpha(f.clase === 'heroe' ? 0.95 : 0.6).setDepth(-860),
      s: this.e.add.image(q.sx, q.sy, 'mundo', 'barril').setScale(talla).setDepth(q.prof),
    };
    this.cuerpos.set(f.id, c);
    if (sorpresa) { c.s.setAlpha(0); this.e.tweens.add({ targets: c.s, alpha: 1, duration: 220 }); this.polvo.explode(8, q.sx, q.sy); }
    return c;
  }

  // ------------------------------------------------------------ órdenes de quien juega

  tocar(x: number, y: number): void {
    if (this.pausa || this.b.fin) return;
    if (this.apuntando) {
      this.apuntando = false;
      if (!this.b.ollazo(x, y)) suena('no');
      return;
    }
    // a lo cuadrado se le mide hasta el borde, no hasta el centro
    const lejos = (f: Figura) => (f.medio ? Math.hypot(Math.max(0, Math.abs(f.x - x) - f.medio[0]), Math.max(0, Math.abs(f.y - y) - f.medio[1])) + 0.45 : Math.hypot(f.x - x, f.y - y) - f.c.radio);
    const cerca = this.b.figuras.filter((f) => f.bando === 1 && f.vida > 0).map((f) => ({ f, d: lejos(f) })).sort((a, b) => a.d - b.d)[0];
    const q = this.p.punto(x, y);
    if (cerca && cerca.d < 0.95) {
      this.b.enfocar(cerca.f);
      const c = this.p.punto(cerca.f.x, cerca.f.y);
      this.aro(c.sx, c.sy, (cerca.f.medio?.[0] ?? 0.6) * 1.6, 0xff5a3c);
      suena('foco');
    } else if (this.b.mover(x, y)) {
      this.aro(q.sx, q.sy, 1.1, 0x35c9b5);
      suena('marcha');
    } else {
      this.aro(q.sx, q.sy, 0.7, 0xd8301c, 260);
      suena('no');
    }
  }

  private aro(x: number, y: number, radio: number, color: number, dura = 420): void {
    const a = this.e.add.image(x, y, 'anillo').setTint(color).setScale(radio * 0.25).setDepth(-850);
    this.e.tweens.add({ targets: a, scale: radio * 0.72, alpha: 0, duration: dura, ease: 'Cubic.easeOut', onComplete: () => a.destroy() });
  }

  private temblor(ms: number, fuerza: number): void { this.e.cameras.main.shake(ms, fuerza); }

  /** Cosas que caen del cielo repartidas en un círculo. */
  private lluvia(textura: string, tinte: number, n: number, x: number, y: number, R: number, talla: number, llega: (x: number, y: number) => void): void {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + Math.random(), r = Math.sqrt((i + 0.5) / n) * R, X = x + Math.cos(a) * r, Y = y + (Math.sin(a) * r) / 2;
      const s = this.e.add.image(X - 90, Y - 430, textura).setTint(tinte).setScale(talla * (0.7 + Math.random() * 0.6)).setDepth(718).setBlendMode('ADD').setAlpha(0);
      this.e.tweens.add({ targets: s, x: X, y: Y - 8, alpha: { from: 0.4, to: 1 }, angle: 200, delay: i * 34, duration: 260, ease: 'Quad.easeIn', onComplete: () => { s.destroy(); if (!this.roto) llega(X, Y); } });
    }
  }

  // ------------------------------------------------------------ avance

  actualizar(dt: number): void {
    if (this.lento > 0) this.lento -= dt / 1000;
    if (!this.pausa) {
      this.acum += (dt / 1000) * this.velocidad * (this.lento > 0 ? 0.28 : 1);
      let vueltas = 0;
      while (this.acum >= PASO && vueltas++ < 8) {
        this.acum -= PASO;
        for (const s of this.b.paso()) this.suceso(s);
      }
      if (this.acum > PASO) this.acum = 0;
    }
    this.dibujar(this.pausa ? 1 : this.acum / PASO, dt);
    if (this.final > 0 && (this.final -= dt) <= 0) this.alTerminar?.(this.b.fin!.gana);
  }

  private dibujar(k: number, dt = 0): void {
    const g = this.barras.clear(), ahora = this.e.time.now / 1000, t0 = this.b.t;
    const seg = dt / 1000, chispea = (this.latido += seg) > 0.22;
    if (chispea) this.latido = 0;
    for (const [id, c] of this.cuerpos) {
      const { f, s } = c;
      if (c.cae >= 0) {
        c.cae += seg;
        const q = Math.min(1, c.cae / (f.c.jefe ? 1.3 : 0.55));
        s.setAlpha(1 - q * q).setScale(c.talla, Math.max(0.15, 1 - q * 0.75) * c.talla);
        c.piso.setAlpha(0.6 * (1 - q));
        if (q >= 1) { s.destroy(); c.piso.destroy(); this.cuerpos.delete(id); }
        continue;
      }
      const x = f.ax + (f.x - f.ax) * k, y = f.ay + (f.y - f.ay) * k;
      const q = this.p.punto(x, y), h = this.p.punto(x + f.mx, y + f.my);
      c.fila = rumbo(h.sx - q.sx, h.sy - q.sy, c.fila);
      const quieto = f.hasta.hielo > t0 || f.hasta.mareo > t0;
      if (!quieto && !this.pausa) c.t += seg * (f.hasta.animo > t0 ? 1.3 : 1) * this.velocidad;
      const vuela = f.c.vuela ?? false;
      let a: Accion = vuela && DIBUJOS[f.tipo].anim?.vuelo ? 'vuelo' : 'camina', col = 0;
      if (f.gesto >= 0) { a = 'ataca'; col = entre(Math.floor((f.gesto + k * PASO) * 10), 0, 5); }
      else if (vuela) col = Math.floor(c.t * (f.clase === 'dragon' ? 8 : 12)) % 6;
      else if (f.estado === 'anda') {
        col = Math.floor(c.t * (6 + (f.orden?.marcha ? 2.6 : f.c.vel) * 2.6)) % 6;
        // los pesados levantan polvo al pisar
        if (col !== c.col && col % 3 === 0 && f.c.radio >= 0.42) this.polvo.emitParticleAt(q.sx + (Math.random() - 0.5) * 30, q.sy, f.c.jefe ? 4 : 1);
      }
      c.col = col;
      ponCuadro(s, f.tipo, a, c.fila, col);
      let alza = 0;
      if (c.baja > 0) { c.baja -= seg; alza = (Math.max(0, c.baja) / BAJADA) ** 2 * 240; if (c.baja <= 0) { this.polvo.explode(9, q.sx, q.sy); this.aro(q.sx, q.sy, f.c.radio * 3, 0xffffff, 260); } }
      else if (this.final > 0 && this.b.fin?.gana && !f.bando && !vuela) alza = Math.abs(Math.sin(ahora * 7 + id)) * 16;
      if (c.salta > 0) { c.salta -= seg; alza += Math.sin(entre(1 - c.salta / 0.36, 0, 1) * Math.PI) * 30; }
      s.setPosition(q.sx, q.sy - alza).setDepth(q.prof + (vuela ? 0.6 : 0));
      c.piso.setPosition(q.sx, q.sy);
      const t = f.hasta.hielo > t0 ? 0x86ccff : f.hasta.ciego > t0 ? 0xfff0a0 : f.hasta.lento > t0 ? 0xcaa6ff : 0xffffff;
      if (c.destello > 0) { c.destello -= seg; if (c.destello <= 0) { s.setTintMode(Phaser.TintModes.MULTIPLY).setTint(t); c.tinte = t; } }
      else if (t !== c.tinte) { s.setTint(t); c.tinte = t; }
      if (chispea && f.hasta.animo > t0 && Math.random() < 0.6 * this.menos) { this.brillo.setParticleTint(0xffb84a); this.brillo.emitParticleAt(q.sx + (Math.random() - 0.5) * 34, q.sy - c.alto * 0.4 * Math.random(), 1); }
      const arriba = q.sy - alza - c.alto;
      if (f.hasta.mareo > t0) for (let i = 0; i < 3; i++) { const w = ahora * 5 + i * 2.1; g.fillStyle(0xffe98a, 1).fillCircle(q.sx + Math.cos(w) * 22, arriba - 2 + Math.sin(w) * 8, 5); }
      const jefe = f.c.jefe ?? false, grande = f.clase === 'dragon' || f.clase === 'heroe' || jefe;
      if (f.vida < f.max || grande || f.escudo > 0 || f.capa > 0) this.barra(g, q.sx, arriba - 12, jefe ? 130 : grande ? 76 : 44, f, grande ? 10 : 7);
    }
    for (const f of this.b.figuras) {
      if (f.c.vel > 0 || f.vida <= 0 || f.vida >= f.max) continue;
      const q = this.p.punto(f.x, f.y), centro = f.clase === 'centro', ancho = centro ? 190 : f.clase === 'muralla' ? 46 : f.medio ? 40 + f.medio[0] * 60 : 80;
      this.barra(g, q.sx, q.sy - this.altura(f) - 14, ancho, f, centro ? 16 : 8);
    }
    this.avisos(k, seg);
    this.volar(k, seg);
    this.tronar(seg);
    for (const n of this.cifras) if (n.v > 0) { n.v -= seg; n.t.y -= seg * 70; n.t.setAlpha(entre(n.v * 3, 0, 1)); if (n.v <= 0) n.t.setVisible(false); }
  }

  /** Lo alto que es algo fijo. */
  private altura(f: Figura): number {
    return this.p.alto?.(f) ?? (f.clase === 'centro' ? 236 : f.clase === 'torre' ? 140 : 70);
  }

  private barra(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, f: Figura, h: number): void {
    const k = entre(f.vida / f.max, 0, 1);
    if (f.clase === 'heroe') g.fillStyle(0xffc93a, 1).fillRect(x - w / 2 - 5, y - 5, w + 10, h + 10);
    g.fillStyle(0x2b1a14, f.clase === 'heroe' ? 1 : 0.8).fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4);
    g.fillStyle(f.bando ? 0xe0412f : k > 0.4 ? 0x57c26a : 0xe8a82e, 1).fillRect(x - w / 2, y, w * k, h);
    if (f.escudo > 0) g.fillStyle(0xf4e6c8, 0.95).fillRect(x - w / 2, y - 6, w * entre(f.escudo / 220, 0.1, 1), 4);
    if (f.capa > 0) g.fillStyle(0x9ae6ff, 0.95).fillRect(x - w / 2, y - 6, w * entre(f.capa / (f.c.capa! * (f.max / f.c.vida)), 0.08, 1), 5);
  }

  /** Lo que se dibuja en el suelo: a quién atacan todos y dónde va a caer un golpe. */
  private avisos(k: number, seg: number): void {
    const s = this.suelo.clear(), late = 0.5 + 0.5 * Math.sin(this.e.time.now / 80), foco = this.b.foco;
    if (foco && foco.vida > 0) {
      const q = this.p.punto(foco.ax + (foco.x - foco.ax) * k, foco.ay + (foco.y - foco.ay) * k), W = ((foco.medio ? foco.medio[0] * 1.35 : foco.c.radio * 1.5) + 0.08 * late) * RADIO * 2;
      s.lineStyle(6, 0xff5a3c, 0.9).strokeEllipse(q.sx, q.sy, W, W / 2, 40);
    }
    for (const a of this.b.golpes) {
      if (a.t < 0) continue;
      const q = this.p.punto(a.x, a.y), n = entre((a.t + k * PASO) / a.dura, 0, 1), W = a.radio * RADIO * 2;
      s.fillStyle(0xd8301c, 0.2 + 0.12 * late).fillEllipse(q.sx, q.sy, W, W / 2, 44);
      s.fillStyle(0xff6a2a, 0.42).fillEllipse(q.sx, q.sy, W * n, (W * n) / 2, 44);
      s.lineStyle(6, 0xffe0b0, 0.85).strokeEllipse(q.sx, q.sy, W, W / 2, 44);
      if (!a.fuego || n < 0.6) continue;
      let c = this.caidas.get(a);
      const grieta = a.de.tipo === 'grieta_madre', v = (n - 0.6) / 0.4;
      if (!c) { c = grieta ? this.e.add.image(q.sx, q.sy, 'grieta').setDepth(-855) : this.e.add.image(q.sx, q.sy, 'punto').setTint(0xffa040).setBlendMode('ADD').setDepth(719); this.caidas.set(a, c); }
      if (grieta) c.setScale(v * a.radio * 0.6).setAlpha(v);
      else { c.setPosition(q.sx + 150 * (1 - v), q.sy - 640 * (1 - v)).setScale(1.5); this.fuego.emitParticleAt(c.x, c.y, 1); }
    }
    for (const [a, c] of this.caidas) {
      if (this.b.golpes.includes(a)) continue;
      if (c.texture.key === 'grieta' && c.alpha > 0.02) c.setAlpha(c.alpha - seg * 1.6);
      else { c.destroy(); this.caidas.delete(a); }
    }
  }

  private lanzar(t: Tiro): void {
    const icono = t.clase === 'flecha' ? 'i_flecha' : t.clase === 'olla' ? 'i_olla' : null;
    let s: Phaser.GameObjects.Image;
    if (icono) s = this.e.add.image(0, 0, 'iconos', icono).setScale(t.clase === 'flecha' ? 0.42 : t.de ? 0.42 : 0.85);
    else if (t.clase === 'sal') s = this.e.add.image(0, 0, 'tiesto').setTint(0xffffff).setScale(1.1);
    else s = this.e.add.image(0, 0, 'punto').setTint(t.clase === 'humo' ? 0xb98cff : 0xffa030).setScale(t.clase === 'humo' ? 0.75 : 0.95).setBlendMode(t.clase === 'fuego' ? 'ADD' : 'NORMAL');
    const c = t.de && this.cuerpos.get(t.de.id);
    this.vuelos.push({ t, s: s.setDepth(710).setVisible(false), desde: c ? c.alto * 0.62 : t.de ? this.altura(t.de) * 0.86 : 0, humo: 0 });
  }

  private volar(k: number, seg: number): void {
    for (const v of [...this.vuelos]) {
      const { t, s } = v;
      if (t.t >= t.dura) { s.destroy(); this.vuelos.splice(this.vuelos.indexOf(v), 1); continue; }
      const real = t.t + (this.pausa ? 0 : k * PASO);
      if (real < 0) continue;      // todavía no sale: las flechas de una lluvia van de a una
      const avance = entre(real / t.dura, 0, 1), a = this.p.punto(t.x0, t.y0), b = this.p.punto(t.x, t.y);
      const arco = t.clase === 'olla' ? 120 : t.clase === 'flecha' ? 26 : 12;
      const en = (n: number): [number, number] => (t.de
        ? [a.sx + (b.sx - a.sx) * n, a.sy + (b.sy - a.sy) * n - v.desde * (1 - n) - 26 * n - Math.sin(n * Math.PI) * arco]
        : [b.sx, b.sy - 760 * (1 - n) ** 1.4]);
      const [x, y] = en(avance);
      if (t.clase === 'flecha') { const [x1, y1] = en(avance + 0.03); s.setRotation(Math.atan2(y1 - y, x1 - x) + Math.PI / 4); }
      else if (t.clase === 'olla' || t.clase === 'sal') s.rotation += seg * 7 * this.velocidad;
      s.setPosition(x, y).setVisible(true);
      v.humo -= seg;
      if (v.humo <= 0 && t.clase !== 'flecha') {
        v.humo = 0.04 / this.menos;
        if (t.clase === 'fuego') this.fuego.emitParticleAt(x, y, 1);
        else if (t.clase === 'humo') this.polvo.emitParticleAt(x, y, 1);
        else if (t.clase === 'sal') { this.brillo.setParticleTint(0xffffff); this.brillo.emitParticleAt(x, y, 1); }
      }
    }
  }

  /** Líneas quebradas que saltan de uno a otro. */
  private tronar(seg: number): void {
    const g = this.rayos.clear();
    for (const r of [...this.relampagos]) {
      r.v -= seg * 4.6;
      if (r.v <= 0) { this.relampagos.splice(this.relampagos.indexOf(r), 1); continue; }
      for (const [ancho, color, alfa] of [[20, 0x7a5cff, 0.3], [9, 0xb8a4ff, 0.7], [4, 0xffffff, 1]] as const) {
        g.lineStyle(ancho * (0.5 + r.v * 0.5), color, alfa * r.v).beginPath().moveTo(r.p[0][0], r.p[0][1]);
        for (const [x, y] of r.p) g.lineTo(x, y);
        g.strokePath();
      }
    }
  }

  /** Número que sube. Los golpes seguidos a la misma figura se suman en uno solo. */
  private numero(q: Cuerpo, n: number, color: number): void {
    let c = q.cuenta;
    if (c && c.de === q.f.id && c.v > 0.42 && c.t.tintTopLeft === color) c.n += n;
    else {
      c = this.cifras.find((e) => e.v <= 0) ?? null;
      if (!c) {
        if (this.cifras.length >= 26) return;
        c = { t: this.e.add.bitmapText(0, 0, 'cifras', '').setOrigin(0.5).setDepth(800), v: 0, n: 0, de: 0 };
        this.cifras.push(c);
      }
      c.v = 0.8;
      c.n = n;
      c.de = q.f.id;
      c.t.setPosition(q.s.x + (Math.random() - 0.5) * 26, q.s.y - q.alto * 0.85).setTint(color).setAlpha(1).setVisible(true);
      q.cuenta = c;
    }
    c.t.setText(String(Math.round(c.n))).setScale(entre(0.55 + c.n / 260, 0.55, 1.05));
  }

  /** Un grupo se dio cuenta de que llegó gente: pegan un salto y asoma una señal. */
  private sorpresa(grupo: number): void {
    let x = 0, y = 0, n = 0;
    for (const c of this.cuerpos.values()) if (c.f.grupo === grupo && c.f.vida > 0) { c.salta = 0.36 + Math.random() * 0.12; const q = this.p.punto(c.f.x, c.f.y); x += q.sx; y += q.sy - c.alto; n++; }
    if (!n) return;
    const s = this.e.add.image(x / n, y / n - 40, 'burbujas', 'i_ataque').setOrigin(0.5, 0.92).setDepth(790).setScale(0);
    this.e.tweens.add({ targets: s, scale: 1.05, duration: 260, ease: 'Back.easeOut', hold: 700, yoyo: true, onComplete: () => s.destroy() });
    suena('foco');
  }

  // ------------------------------------------------------------ lo que pasa

  private suceso(s: Suceso): void {
    switch (s.q) {
      case 'llega': this.alta(s.f, true); break;
      case 'baja': { const c = this.alta(s.f); if (c) c.baja = BAJADA; suena('baja'); break; }
      case 'tiro': this.lanzar(s.t); if (s.t.clase === 'flecha') suena('flecha'); else suena('lanza'); break;
      case 'dano': this.dano(s.f, s.n); break;
      case 'cura': {
        const c = this.cuerpos.get(s.f.id);
        if (c) { this.brillo.setParticleTint(0x9af0a0); this.brillo.explode(6, c.s.x, c.s.y - c.alto * 0.5); this.numero(c, s.n, 0x9af0a0); }
        break;
      }
      case 'cae': this.cae(s.f); break;
      case 'despierta': this.sorpresa(s.grupo); this.alDespertar?.(s.ultimo); break;
      case 'hallazgo': this.p.alHallar?.(); this.alHallar?.(); break;
      case 'quiebra': {
        const c = this.cuerpos.get(s.f.id);
        if (c) { this.astillas.setParticleTint(0xb8f0ff); this.astillas.explode(16, c.s.x, c.s.y - c.alto * 0.5); this.brillo.setParticleTint(0xffffff); this.brillo.explode(8, c.s.x, c.s.y - c.alto * 0.5); }
        suena('quiebra');
        break;
      }
      case 'estalla': this.estalla(s); break;
      case 'soplo': this.soplo(s); break;
      case 'poder': this.poder(s); break;
      case 'avisa':
        if (s.a.t === 0) { this.alJefe?.(s.a.de, 'avisa'); suena('aviso'); }
        break;
      case 'golpazo': {
        const { a } = s, q = this.p.punto(a.x, a.y), R = a.radio * RADIO, n = Math.round((8 + a.radio * 7) * this.menos);
        for (let i = 0; i < n; i++) { const w = (i / n) * 6.28; (a.fuego ? this.fuego : this.polvo).explode(2, q.sx + Math.cos(w) * R * 0.8, q.sy + Math.sin(w) * R * 0.4); }
        this.tiestos.explode(a.fuego ? 8 : 18, q.sx, q.sy - 6);
        if (a.fuego) this.fuego.explode(14, q.sx, q.sy - 10);
        this.aro(q.sx, q.sy, a.radio * 1.25, a.fuego ? 0xff9a4a : 0xffe6c0, 380);
        this.temblor(a.radio > 2 ? 320 : 150, a.radio > 2 ? 0.009 : 0.004);
        if (app.ajustes.vibrar && a.radio > 2) vibra(true);
        suena('golpazo');
        break;
      }
      case 'rayo': this.rayo(s.de, s.puntos); break;
      case 'animo':
        for (const c of this.cuerpos.values()) if (c.f.bando === 0 && c.cae < 0) { this.brillo.setParticleTint(0xffc64a); this.brillo.explode(5, c.s.x, c.s.y - c.alto * 0.4); }
        suena('animo');
        break;
      case 'oleada': this.alOleada?.(s.n, s.de); break;
      case 'fin':
        this.final = s.gana ? 2100 : 1300;
        suena(s.gana ? 'victoria' : 'derrota');
        if (s.gana) for (const c of [...this.cuerpos.values()].filter((q) => !q.f.bando && q.cae < 0).slice(0, 12)) this.papel.explode(Math.round(8 * this.menos), c.s.x, c.s.y - c.alto * 0.7);
        break;
    }
  }

  private dano(f: Figura, n: number): void {
    const c = this.cuerpos.get(f.id);
    if (c) {
      if (c.destello <= 0) {
        c.s.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        this.brillo.setParticleTint(f.bando ? 0xffd890 : 0xff9a7a);
        this.brillo.emitParticleAt(c.s.x + (Math.random() - 0.5) * 18, c.s.y - c.alto * 0.5, 2);
      }
      c.destello = 0.07;
      this.numero(c, n, f.bando ? 0xffffff : 0xffb0a0);
    } else this.p.alGolpe?.(f);
    if (this.b.t - this.ultimoGolpe > 0.09) { this.ultimoGolpe = this.b.t; suena('golpe'); }
  }

  private cae(f: Figura): void {
    const c = this.cuerpos.get(f.id);
    if (!c) { this.p.alCaer?.(f); suena('derrumbe'); if (f.clase === 'centro') { this.lento = 0.9; this.temblor(520, 0.01); } return; }
    c.cae = 0;
    if (c.destello > 0) c.s.setTintMode(Phaser.TintModes.MULTIPLY);
    c.s.setTint(f.bando ? 0xbfa98f : 0xffffff);
    this.polvo.explode(f.clase === 'dragon' || f.c.jefe ? 30 : 10, c.s.x, c.s.y - 10);
    if (!f.bando) { suena('pierde'); return; }
    // los Resecos son de barro mal cocido: se hacen tiestos
    this.tiestos.explode(Math.round((f.c.jefe ? 40 : 4 + f.c.radio * 14) * this.menos), c.s.x, c.s.y - c.alto * 0.4);
    suena('cae');
    if (!f.c.jefe) return;
    this.lento = 1.1;
    this.alJefe?.(f, 'cae');
    this.e.cameras.main.flash(300, 255, 236, 200);
    this.temblor(700, 0.008);
    for (let i = 0; i < 7; i++) this.e.time.delayedCall(i * 130, () => {
      if (this.roto) return;
      const x = c.s.active ? c.s.x : 0, y = c.s.active ? c.s.y : 0;
      if (!x && !y) return;
      const a = Math.random() * 6.28;
      this.fuego.explode(12, x + Math.cos(a) * 60, y - c.alto * Math.random());
      this.tiestos.explode(7, x + Math.cos(a) * 40, y - c.alto * 0.5);
      suena('estalla');
    });
    if (app.ajustes.vibrar) vibra(true);
  }

  private estalla(s: Extract<Suceso, { q: 'estalla' }>): void {
    const q = this.p.punto(s.x, s.y);
    if (s.clase === 'olla') { this.tiestos.explode(14, q.sx, q.sy - 8); this.fuego.explode(16, q.sx, q.sy - 10); this.aro(q.sx, q.sy, s.radio, 0xffc27a, 300); this.temblor(110, 0.0028); suena('estalla'); }
    else if (s.clase === 'fuego') { this.fuego.explode(16, q.sx, q.sy - 16); suena('fuego'); }
    else if (s.clase === 'humo') { this.brillo.setParticleTint(0xb98cff); this.brillo.explode(16, q.sx, q.sy - 20); suena('humo'); }
    else if (s.clase === 'sal') { this.astillas.setParticleTint(0xffffff); this.astillas.explode(8, q.sx, q.sy - 14); suena('quiebra'); }
    else { this.polvo.explode(10, q.sx, q.sy); suena('embiste'); }
  }

  private rayo(de: Figura, puntos: [number, number][]): void {
    const alto = this.cuerpos.get(de.id)?.alto ?? this.altura(de);
    const l = puntos.map(([x, y], i) => { const q = this.p.punto(x, y); return [q.sx, q.sy - (i ? 34 : alto * 0.9)] as [number, number]; });
    const p: [number, number][] = [l[0]];
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]], n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 34));
      for (let k = 1; k < n; k++) p.push([a[0] + ((b[0] - a[0]) * k) / n + (Math.random() - 0.5) * 30, a[1] + ((b[1] - a[1]) * k) / n + (Math.random() - 0.5) * 30]);
      p.push(b);
      this.brillo.setParticleTint(0xc8b4ff);
      this.brillo.explode(7, b[0], b[1]);
    }
    this.relampagos.push({ p, v: 1 });
    suena('rayo');
  }

  /** Reparte bocanadas de un efecto por un círculo del suelo. */
  private reparte(e: Chorro, cuantas: number, puntos: number, x: number, y: number, R: number): void {
    for (let i = 0; i < puntos; i++) { const a = i * 2.4, r = Math.sqrt(i / puntos) * R; e.explode(Math.max(1, Math.round(cuantas * this.menos)), x + Math.cos(a) * r, y + (Math.sin(a) * r) / 2 - 12); }
  }

  private soplo(s: Extract<Suceso, { q: 'soplo' }>): void {
    const q = this.p.punto(s.x, s.y), color = COLOR_SOPLO[s.tipo], R = s.radio * RADIO, x = q.sx, y = q.sy, camara = this.e.cameras.main;
    this.aro(x, y, s.radio * 1.15, color, 700);
    this.aro(x, y, s.radio * 0.7, color, 480);
    this.brillo.setParticleTint(color);
    this.astillas.setParticleTint(color);
    this.nube.setParticleTint(color);
    switch (s.tipo) {
      case 'fuego': this.reparte(this.fuego, 11, 9, x, y, R); this.temblor(220, 0.004); break;
      case 'corteza': this.reparte(this.tiestos, 5, 9, x, y, R); break;
      case 'destello': this.reparte(this.brillo, 11, 9, x, y, R); camara.flash(220, 255, 244, 190); break;
      case 'vapor': this.reparte(this.nube, 3, 12, x, y, R); this.reparte(this.brillo, 5, 8, x, y, R); break;
      case 'estrellas': this.lluvia('destello', color, Math.round(20 * this.menos), x, y, R, 0.55, (a, b) => { this.brillo.setParticleTint(color); this.brillo.explode(6, a, b - 8); }); camara.flash(180, 255, 244, 190); break;
      case 'alud': this.lluvia('punto', 0xffffff, Math.round(24 * this.menos), x, y, R, 1.1, (a, b) => { this.astillas.setParticleTint(0xffffff); this.astillas.explode(4, a, b); }); this.temblor(520, 0.004); break;
      case 'vidrio': this.reparte(this.fuego, 9, 10, x, y, R); this.reparte(this.astillas, 4, 10, x, y, R); this.reparte(this.brillo, 5, 8, x, y, R); this.temblor(320, 0.006); break;
      case 'molde': this.reparte(this.brillo, 9, 14, x, y, R); this.reparte(this.tiestos, 2, 8, x, y, R); this.aro(x, y, s.radio * 1.5, 0xffe6c0, 1000); break;
      default: this.reparte(this.brillo, 11, 9, x, y, R);
    }
    if (s.f.clase === 'dragon') this.alPoder?.(s.f);
    if (app.ajustes.vibrar) vibra(true);
    suena(`soplo_${s.tipo}`);
  }

  private poder(s: Extract<Suceso, { q: 'poder' }>): void {
    const q = this.p.punto(s.x, s.y), R = s.radio * RADIO, x = q.sx, y = q.sy;
    this.alPoder?.(s.f);
    if (s.tipo === 'llamarada') { this.reparte(this.fuego, 13, 12, x, y, R); this.tiestos.explode(10, x, y - 10); this.aro(x, y, s.radio * 1.3, 0xffa040, 620); this.temblor(320, 0.006); }
    else if (s.tipo === 'muralla') { for (const [k, ms] of [[1.2, 820], [0.8, 560], [0.4, 360]]) this.aro(x, y, s.radio * k, 0xe0a070, ms); this.reparte(this.tiestos, 3, 14, x, y, R); this.reparte(this.polvo, 4, 14, x, y, R); this.temblor(240, 0.005); }
    else if (s.tipo === 'abrazo') { this.brillo.setParticleTint(0x9af0a0); this.reparte(this.brillo, 8, 16, x, y, R); this.brillo.setParticleTint(0xffc79a); this.reparte(this.brillo, 5, 10, x, y, R * 0.7); this.aro(x, y, s.radio * 1.2, 0x9af0a0, 900); }
    else { this.brillo.setParticleTint(0xbfe8ff); this.brillo.explode(16, x, y - 40); this.aro(x, y, 2, 0xbfe8ff, 500); }
    if (app.ajustes.vibrar) vibra(true);
    suena(`poder_${s.tipo}`);
  }

  destruir(): void {
    this.roto = true;
    for (const c of this.cuerpos.values()) { c.s.destroy(); c.piso.destroy(); }
    for (const v of this.vuelos) v.s.destroy();
    for (const c of this.cifras) c.t.destroy();
    for (const c of this.caidas.values()) c.destroy();
    for (const g of this.grietas) this.e.tweens.add({ targets: g, scale: 0, duration: 400, onComplete: () => g.destroy() });
    for (const o of [this.barras, this.suelo, this.rayos, this.polvo, this.fuego, this.tiestos, this.astillas, this.brillo, this.nube, this.papel]) o.destroy();
    this.cuerpos.clear();
    this.caidas.clear();
    this.vuelos = [];
  }
}
