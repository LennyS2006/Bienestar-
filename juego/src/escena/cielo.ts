import Phaser from 'phaser';
import { DIBUJOS } from './hojas';
import { acerca } from './iso';

/** Un dibujo que puede alumbrar, humear o echar chispas. */
export interface Fuente { img: Phaser.GameObjects.Image; dibujo: string; apagada?: boolean }
export type Tiempo = 'despejado' | 'lluvia' | 'nieve' | 'viento';

/** color de la luz a lo largo del día: [momento, rojo, verde, azul] */
const HORAS: [number, number, number, number][] = [
  [0, 1, 0.94, 0.86], [0.06, 1, 1, 1], [0.56, 1, 1, 1], [0.66, 1, 0.82, 0.62], [0.72, 0.78, 0.56, 0.62], [0.78, 0.36, 0.38, 0.66], [0.90, 0.32, 0.38, 0.68], [0.95, 0.68, 0.60, 0.74], [1, 1, 0.94, 0.86],
];
/** lo que dura un día entero, en segundos */
const DIA = 720;
const LUZ = 0xffc878, LILA = 0xc49aff;
const R = 4;      // la luz se calcula en un lienzo con la cuarta parte de los píxeles
/** Un número entre 0 y 1 que siempre es el mismo para el mismo par. */
const suerte = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** momento del día: se conserva al cambiar de escena */
let momento = 0.08;

export const ponMomento = (m: number): void => { momento = m; };
export const horaDelDia = (): number => momento;

/**
 * Lo que hay entre la aldea y quien mira: luz del día y de la noche, faroles, humo, lluvia, nieve y viento.
 * Todo es adorno: no cambia ninguna regla.
 */
export class Cielo {
  /** 0 de día, 1 en plena noche */
  noche = 0;
  tiempo: Tiempo = 'despejado';
  private hasta = 90;
  /** qué tanto se nota el tiempo de ahora, de 0 a 1 */
  fuerza = 0;
  private luz: Phaser.Textures.DynamicTexture | null = null;
  private capa: Phaser.GameObjects.Image | null = null;
  private halos: Phaser.GameObjects.Image[] = [];
  private humo: Phaser.GameObjects.Particles.ParticleEmitter;
  private chispa: Phaser.GameObjects.Particles.ParticleEmitter;
  private gota: Phaser.GameObjects.Particles.ParticleEmitter;
  private polen: Phaser.GameObjects.Particles.ParticleEmitter;
  private gotas: Phaser.GameObjects.Image[] = [];
  private charcos: Phaser.GameObjects.Image[] = [];
  private copos: Phaser.GameObjects.Image[] = [];
  private hojas: Phaser.GameObjects.Image[] = [];
  private arco: Phaser.GameObjects.Image | null = null;
  private relojes = new Map<string, number>();
  private readonly clave: string;
  private static n = 0;
  alCambiar: ((t: Tiempo) => void) | null = null;
  /** luz mínima: de noche también hay que poder pelear */
  minimo = 0;

  /** `op` se vuelve a leer en cada cuadro: los ajustes se notan enseguida. Con el cielo quieto, `hora` es el momento del día. */
  constructor(private readonly e: Phaser.Scene, private readonly op: { cielo: boolean; liviano: boolean; clima: boolean; hora?: number }) {
    this.clave = `luz-${++Cielo.n}`;
    this.humo = e.add.particles(0, 0, 'bocanada', { emitting: false, lifespan: { min: 2200, max: 3400 }, speedY: { min: -34, max: -22 }, speedX: { min: 4, max: 16 }, scale: { start: 0.16, end: 0.62, ease: 'Quad.easeOut' }, alpha: { start: 0.62, end: 0, ease: 'Quad.easeIn' }, rotate: { min: -40, max: 40 }, accelerationX: 5 }).setDepth(500);
    this.chispa = e.add.particles(0, 0, 'punto', { emitting: false, lifespan: { min: 500, max: 1100 }, speedY: { min: -70, max: -30 }, speedX: { min: -16, max: 16 }, scale: { start: 0.16, end: 0 }, tint: [0xffd060, 0xff8a2a, 0xffb040], blendMode: 'ADD' }).setDepth(604);
    this.gota = e.add.particles(0, 0, 'punto', { emitting: false, lifespan: { min: 420, max: 680 }, speedY: { min: -120, max: -80 }, speedX: { min: -46, max: 46 }, gravityY: 420, scale: { start: 0.13, end: 0.05 }, alpha: { start: 0.95, end: 0.4 }, tint: [0xffffff, 0xc8f0ff] }).setDepth(499);
    this.polen = e.add.particles(0, 0, 'punto', { emitting: false, lifespan: { min: 2200, max: 4200 }, speedY: { min: -22, max: -8 }, speedX: { min: -10, max: 10 }, scale: { start: 0.10, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: [0xc49aff, 0xe8d0ff], blendMode: 'ADD' }).setDepth(604);
  }

  /** Lo que ve la cámara, en píxeles del mundo. */
  private vista() {
    const c = this.e.cameras.main, w = c.width / c.zoom, h = c.height / c.zoom;
    return { x: c.scrollX + c.width / 2 - w / 2, y: c.scrollY + c.height / 2 - h / 2, w, h, z: c.zoom, W: c.width, H: c.height };
  }

  ponTiempo(t: Tiempo, segundos: number): void {
    this.tiempo = t;
    this.hasta = segundos;
    this.alCambiar?.(t);
  }

  actualizar(dt: number, fuentes: Iterable<Fuente>): void {
    const s = dt / 1000, v = this.vista();
    if (this.op.cielo) momento = (momento + s / DIA) % 1;
    const m = this.op.cielo ? momento : this.op.hora ?? 0.3;
    let i = 0;
    while (i < HORAS.length - 2 && HORAS[i + 1][0] <= m) i++;
    const [a, r0, g0, b0] = HORAS[i], [b, r1, g1, b1] = HORAS[i + 1], q = Phaser.Math.Easing.Sine.InOut((m - a) / (b - a));
    const c = [r0 + (r1 - r0) * q, g0 + (g1 - g0) * q, b0 + (b1 - b0) * q];
    if (this.op.clima || this.fuerza > 0.02) { if (!this.op.clima) this.hasta = Math.min(this.hasta, 0); this.clima(s, v); }
    for (let k = 0; k < 3; k++) c[k] = Math.max(c[k], this.minimo);
    const gris = this.fuerza * (this.tiempo === 'lluvia' ? 1 : this.tiempo === 'nieve' ? 0.45 : 0);
    c[0] *= 1 - 0.30 * gris; c[1] *= 1 - 0.24 * gris; c[2] *= 1 - 0.14 * gris;
    const claro = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
    this.noche = Phaser.Math.Clamp((0.86 - claro) / 0.42, 0, 1);

    const cerca: Fuente[] = [];
    for (const f of fuentes) {
      const { x, y } = f.img;
      if (!f.apagada && f.img.visible && x > v.x - 420 && x < v.x + v.w + 420 && y > v.y - 200 && y < v.y + v.h + 460) cerca.push(f);
    }
    this.humear(s, cerca);
    if (this.op.liviano) { this.capa?.setVisible(false); this.apagar(0); } else this.alumbrar(c, claro, v, cerca);
  }

  // ------------------------------------------------------------ luz

  private alumbrar(c: number[], claro: number, v: ReturnType<Cielo['vista']>, cerca: Fuente[]): void {
    if (claro > 0.985) { this.capa?.setVisible(false); this.apagar(0); return; }
    const w = Math.ceil(v.W / R), h = Math.ceil(v.H / R), t = this.e.textures;
    if (!this.luz) {
      this.luz = t.addDynamicTexture(this.clave, w, h);
      if (!this.luz) return;
      this.capa = this.e.add.image(0, 0, this.clave).setOrigin(0).setDepth(600).setBlendMode(Phaser.BlendModes.MULTIPLY);
    } else if (this.luz.width !== w || this.luz.height !== h) this.luz.setSize(w, h);
    const k = v.z / R, l = this.luz, n = this.noche, ahora = this.e.time.now / 1000;
    l.clear().fill(Phaser.Display.Color.GetColor(Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255)));
    let usados = 0;
    if (n > 0.02) {
      for (const f of cerca) {
        const d = DIBUJOS[f.dibujo]?.vida;
        if (!d) continue;
        const { x, y, scaleX: sx, scaleY: sy, alpha } = f.img;
        if (d.luz) {
          const [lx, ly, lw] = d.luz, m = t.getFrame('luces', f.dibujo);
          if (m) l.stamp('luces', f.dibujo, (x + lx * sx - v.x) * k, (y + ly * sy - v.y) * k, { originX: 0, originY: 0, scaleX: (lw / m.width) * sx * k, scaleY: (lw / m.width) * sy * k, alpha: n * alpha, blendMode: 'ADD' });
        }
        for (const [tipo, px, py, tam] of d.puntos ?? []) {
          const fuego = tipo.startsWith('fuego');
          if (!fuego && tipo !== 'luz' && tipo !== 'brillo') continue;
          const tiembla = fuego ? 0.86 + 0.14 * Math.sin(ahora * 11 + px) * Math.sin(ahora * 7.3 + py) : 1;
          const X = x + px * sx, Y = y + py * sy, lila = tipo === 'fuego_lila' || tipo === 'brillo';
          // el charco de luz en el suelo, achatado por la perspectiva
          const radio = (fuego ? 300 : 230 * tam) * tiembla;
          l.stamp('punto', undefined, (X - v.x) * k, (Y + 26 - v.y) * k, { scaleX: (radio / 32) * k, scaleY: (radio / 58) * k, tint: lila ? LILA : LUZ, alpha: n * 0.62 * alpha, blendMode: 'ADD' });
          if (usados < 60) this.halo(usados++, X, Y, (fuego ? 1.5 : 1.1 * tam) * tiembla, lila ? LILA : LUZ, n * 0.75 * alpha);
        }
      }
    }
    l.render();
    this.apagar(usados);
    this.capa!.setVisible(true).setPosition(v.x, v.y).setDisplaySize((w * R) / v.z, (h * R) / v.z);
  }

  private halo(i: number, x: number, y: number, k: number, tinte: number, alfa: number): void {
    const h = (this.halos[i] ??= this.e.add.image(0, 0, 'punto').setBlendMode(Phaser.BlendModes.ADD).setDepth(603));
    h.setVisible(true).setPosition(x, y).setScale(k).setTint(tinte).setAlpha(alfa);
  }
  private apagar(desde: number): void { for (let i = desde; i < this.halos.length; i++) this.halos[i].setVisible(false); }

  // ------------------------------------------------------------ humo, chispas y gotas

  private humear(s: number, cerca: Fuente[]): void {
    for (const f of cerca) {
      const puntos = DIBUJOS[f.dibujo]?.vida?.puntos;
      if (!puntos || f.img.alpha < 0.5) continue;
      puntos.forEach(([tipo, px, py, tam], n) => {
        const cada = tipo.startsWith('humo') ? 0.62 : tipo.startsWith('fuego') ? 0.42 : tipo === 'agua' ? 0.05 : tipo === 'esporas' || tipo === 'brillo' ? 0.7 : 0;
        if (!cada) return;
        const k = `${f.img.x},${f.img.y},${n}`, q = (this.relojes.get(k) ?? Math.random() * cada) - s;
        this.relojes.set(k, q > 0 ? q : cada * (0.7 + Math.random() * 0.6));
        if (q > 0) return;
        const x = f.img.x + px * f.img.scaleX, y = f.img.y + py * f.img.scaleY;
        if (tipo.startsWith('humo')) { this.humo.setParticleTint(tipo === 'humo_lila' ? 0xc9a8ff : 0xf4ece2); this.humo.setParticleScale(0.13 * tam + 0.05, 0.56 * tam + 0.12); this.humo.emitParticleAt(x + (Math.random() - 0.5) * 8, y, 1); }
        else if (tipo.startsWith('fuego')) this.chispa.emitParticleAt(x + (Math.random() - 0.5) * 14, y - 8, 1);
        else if (tipo === 'agua') this.gota.emitParticleAt(x, y, 1);
        else this.polen.emitParticleAt(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 30, 1);
      });
    }
    if (this.relojes.size > 900) this.relojes.clear();
  }

  // ------------------------------------------------------------ lluvia, nieve y viento

  private clima(s: number, v: ReturnType<Cielo['vista']>): void {
    this.hasta -= s;
    const cae = this.tiempo !== 'despejado';
    if (this.hasta <= 0 && !cae) {
      const a = Math.random();
      this.ponTiempo(a < 0.5 ? 'lluvia' : a < 0.75 ? 'viento' : 'nieve', 45 + Math.random() * 40);
    } else if (this.hasta <= 0 && this.fuerza < 0.03) {
      if (this.tiempo === 'lluvia' && this.noche < 0.25) this.sale();
      this.ponTiempo('despejado', 110 + Math.random() * 170);
    }
    this.fuerza += ((cae && this.hasta > 0 ? 1 : 0) - this.fuerza) * Math.min(1, s * 0.45);
    const t = this.e.time.now / 1000, menos = this.op.liviano ? 0.45 : 1, k = 1 / acerca(this.e);
    // gotas, copos y hojas viven en la pantalla: al salir por abajo vuelven a entrar por arriba, en otro sitio
    const llueve = this.tiempo === 'lluvia' ? this.fuerza * menos : 0;
    this.cae(this.gotas, 'gota', 170 * llueve, (g, i, p) => {
      const n = p + t * (1.5 + (i % 7) * 0.13), y = n % 1;
      g.setPosition(v.x + (suerte(i, Math.floor(n)) * 1.15 - y * 0.10) * v.w, v.y + (y * 1.12 - 0.06) * v.h).setScale((0.7 + (i % 4) * 0.18) * k).setAlpha(0.5).setRotation(0.14);
    });
    this.cae(this.charcos, 'anillo', 34 * llueve, (g, i, p) => {
      const n = p + t * (1.5 + (i % 5) * 0.2), y = n % 1, r = Math.floor(n);
      g.setPosition(v.x + suerte(i, r) * v.w, v.y + suerte(r, i + 7) * v.h).setScale((0.03 + 0.11 * y) * k, (0.015 + 0.055 * y) * k).setAlpha(0.55 * (1 - y));
    });
    this.cae(this.copos, 'punto', this.tiempo === 'nieve' ? 120 * menos * this.fuerza : 0, (g, i, p) => {
      const n = p + t * (0.10 + (i % 6) * 0.018), y = n % 1;
      g.setPosition(v.x + ((suerte(i, Math.floor(n)) + 0.03 * Math.sin(t * 0.9 + i) + 1) % 1) * v.w, v.y + (y * 1.1 - 0.05) * v.h).setScale((0.17 + (i % 5) * 0.06) * k).setAlpha(0.95);
    });
    this.cae(this.hojas, 'hoja', this.tiempo === 'viento' ? 30 * menos * this.fuerza : 0, (g, i, p) => {
      const n = p + t * (0.20 + (i % 5) * 0.035), x = n % 1;
      g.setPosition(v.x + (x * 1.2 - 0.1) * v.w, v.y + ((suerte(i, Math.floor(n)) + 0.06 * Math.sin(t * 2.1 + i * 1.7) + x * 0.18 + 1) % 1) * v.h).setScale((0.55 + (i % 4) * 0.12) * k, (0.55 + (i % 4) * 0.12) * k * Math.sin(t * 5 + i)).setRotation(t * 2.4 + i).setAlpha(0.95);
    });
  }

  /** Mantiene `n` imágenes sueltas y acomoda cada una según un número suyo, entre 0 y 1. */
  private cae(l: Phaser.GameObjects.Image[], textura: string, n: number, pon: (g: Phaser.GameObjects.Image, i: number, p: number) => void): void {
    n = Math.round(n);
    for (let i = 0; i < Math.max(l.length, n); i++) {
      if (i >= n) { l[i].setVisible(false); continue; }
      const g = (l[i] ??= this.e.add.image(0, 0, textura).setDepth(textura === 'anillo' ? 598 : 610).setTint(textura === 'hoja' ? [0xd98a2e, 0x8fae3a, 0xb8562a][i % 3] : 0xffffff));
      pon(g.setVisible(true), i, (i * 0.618034) % 1);
    }
  }

  /** ¿Cuánto viento hay? Mueve los árboles y las hojas. */
  get viento(): number { return 1 + (this.tiempo === 'viento' ? 2.2 : this.tiempo === 'lluvia' ? 1.1 : 0) * this.fuerza; }

  /** El arcoíris que queda después de la lluvia. */
  private sale(): void {
    if (this.op.liviano || this.arco) return;
    const v = this.vista();
    this.arco = this.e.add.image(v.x + v.w * 0.5, v.y + v.h * 0.72, 'arcoiris').setOrigin(0.5, 1).setDepth(605).setAlpha(0).setBlendMode(Phaser.BlendModes.SCREEN);
    this.arco.setScale((v.w * 1.25) / this.arco.width);
    this.e.tweens.add({ targets: this.arco, alpha: 0.55, duration: 5000, hold: 9000, yoyo: true, onComplete: () => { this.arco?.destroy(); this.arco = null; } });
  }

  destruir(): void {
    this.capa?.destroy();
    this.luz?.destroy();
    for (const o of [...this.halos, ...this.gotas, ...this.charcos, ...this.copos, ...this.hojas, this.humo, this.chispa, this.gota, this.polen]) o.destroy();
    this.arco?.destroy();
  }
}
