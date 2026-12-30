import Phaser from 'phaser';
import { app, suena } from '../app';
import { OBRAS } from '../datos/fortalezas';
import type { Figura } from '../nucleo/batalla';
import type { Fuente } from './cielo';
import type { Proyeccion } from './combate';
import { DIBUJOS, ponPieza } from './hojas';
import { Vivo } from './vivo';

interface Obra extends Fuente { f: Figura; vivo: Vivo | null; x: number; golpe: number; humo: number; color: number }

/** Las construcciones contra las que se pelea: se sacuden con los golpes, humean y al final se vienen abajo. */
export class Obras {
  private l = new Map<number, Obra>();
  private escombros: Phaser.GameObjects.Image[] = [];
  private nube: Phaser.GameObjects.Particles.ParticleEmitter;
  private monedas: Phaser.GameObjects.Particles.ParticleEmitter;
  private llamas: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(private readonly e: Phaser.Scene, private readonly punto: Proyeccion['punto']) {
    this.nube = e.add.particles(0, 0, 'bocanada', { emitting: false, lifespan: { min: 700, max: 1700 }, speed: { min: 20, max: 110 }, angle: { min: 190, max: 350 }, scale: { start: 0.4, end: 1.5 }, alpha: { start: 0.8, end: 0 }, rotate: { min: -40, max: 40 }, tint: 0xe6cfb0, gravityY: -14 }).setDepth(640);
    this.monedas = e.add.particles(0, 0, 'iconos', { frame: 'i_moneda', emitting: false, lifespan: { min: 700, max: 1200 }, speed: { min: 180, max: 420 }, angle: { min: 230, max: 310 }, rotate: { start: 0, end: 360 }, scale: { start: 0.42, end: 0.26 }, alpha: { start: 1, end: 0, ease: 'Quint.easeIn' }, gravityY: 780 }).setDepth(736);
    this.llamas = e.add.particles(0, 0, 'punto', { emitting: false, lifespan: { min: 380, max: 760 }, speedY: { min: -90, max: -40 }, speedX: { min: -14, max: 14 }, scale: { start: 0.62, end: 0 }, tint: [0xffd060, 0xff8a2a, 0xe0401c], blendMode: 'ADD' }).setDepth(601);
  }

  get cuantas(): number { return this.l.size; }

  poner(f: Figura, dibujo = f.tipo, color = 0xffffff): void {
    const q = this.punto(f.x, f.y), img = this.e.add.image(q.sx, q.sy, 'mundo', 'barril').setDepth(q.prof);
    ponPieza(img, dibujo);
    img.setTint(color);
    this.l.set(f.id, { f, img, dibujo, vivo: Vivo.de(this.e, img, dibujo), x: q.sx, golpe: 0, humo: Math.random(), color });
  }

  golpe(f: Figura): void {
    const o = this.l.get(f.id);
    if (o && o.golpe <= 0) o.golpe = 0.1;
  }

  /** A qué altura termina el dibujo. */
  alto(f: Figura): number {
    const o = this.l.get(f.id);
    return o ? DIBUJOS[o.dibujo].ancla[1] * 0.9 : 70;
  }

  derrumbar(f: Figura): void {
    const o = this.l.get(f.id), e = this.e;
    if (!o) return;
    this.l.delete(f.id);
    const { img } = o, y = img.y, ancho = (f.medio?.[0] ?? 0.5) * 2, lado = DIBUJOS.r_escombro?.casillas[0] ?? 2;
    o.vivo?.destruir();
    img.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xd8c0a8);
    e.tweens.add({ targets: img, scaleY: 0.15, scaleX: 1.12, y: y + 12, alpha: 0, duration: 260, ease: 'Quad.easeIn', onComplete: () => img.destroy() });
    if (e.textures.exists('fuerte')) {
      const r = e.add.image(o.x, y, 'fuerte', 'r_escombro').setDepth(-846);
      ponPieza(r, 'r_escombro');
      r.setFlipX(f.id % 2 === 0).setAlpha(0).setScale((ancho / lado) * (f.clase === 'muralla' ? 0.9 : 1.02));
      e.tweens.add({ targets: r, alpha: 1, delay: 140, duration: 200 });
      this.escombros.push(r);
    }
    const n = f.clase === 'muralla' ? 3 : 6 + Math.round(ancho * 4);
    for (let i = 0; i < n; i++) this.nube.emitParticleAt(o.x + (Math.random() - 0.5) * ancho * 80, y - Math.random() * ancho * 26, 1);
    const paga = OBRAS[f.tipo]?.botin ?? (['granero', 'mina', 'mercado', 'centro'].includes(f.tipo) ? 2 : 0);
    if (paga >= 2) { this.monedas.explode(app.ajustes.liviano ? 8 : 16, o.x, y - 40); suena('moneda'); }
    if (f.clase !== 'muralla') e.cameras.main.shake(180, 0.003 + ancho * 0.0008);
  }

  /** Saltan monedas de un lugar. */
  lluviaDeOro(x: number, y: number): void {
    this.monedas.explode(app.ajustes.liviano ? 10 : 22, x, y);
    suena('moneda');
  }

  actualizar(T: number, dt: number): void {
    const s = dt / 1000;
    for (const o of this.l.values()) {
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
  }

  fuentes(): Iterable<Fuente> { return this.l.values(); }

  destruir(): void {
    for (const o of this.l.values()) { o.vivo?.destruir(); o.img.destroy(); }
    for (const r of this.escombros) r.destroy();
    for (const q of [this.nube, this.monedas, this.llamas]) q.destroy();
    this.l.clear();
    this.escombros = [];
  }
}
