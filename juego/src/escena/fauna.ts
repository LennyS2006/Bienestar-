import Phaser from 'phaser';
import type { Cielo } from './cielo';
import { suena } from '../app';
import { aPantallaX, aPantallaY } from './iso';

interface Ave { s: Phaser.GameObjects.Image; sombra: Phaser.GameObjects.Image; dx: number; dy: number; fase: number }
interface Bandada { aves: Ave[]; x: number; y: number; vx: number; vy: number; vida: number }
interface Volador { s: Phaser.GameObjects.Image; x: number; y: number; f: number; k: number }

/** Animalitos que no obedecen a nadie: pájaros, mariposas, luciérnagas y peces. */
export class Fauna {
  private bandada: Bandada | null = null;
  private proxima = 6;
  private mariposas: Volador[] = [];
  private bichos: Volador[] = [];
  private pez = 4;
  private t = 0;
  private salpica: Phaser.GameObjects.Particles.ParticleEmitter;

  /** `flores`: dónde hay flores o árboles, en píxeles. `mar`: ¿esa casilla es agua? */
  constructor(private readonly e: Phaser.Scene, private readonly cielo: Cielo, private readonly flores: () => { x: number; y: number }[], private readonly mar: (x: number, y: number) => boolean) {
    this.salpica = e.add.particles(0, 0, 'punto', { emitting: false, lifespan: { min: 260, max: 520 }, speed: { min: 40, max: 130 }, angle: { min: 215, max: 325 }, gravityY: 420, scale: { start: 0.16, end: 0.04 }, alpha: { start: 1, end: 0.4 } }).setDepth(-840);
  }

  actualizar(dt: number, v: Phaser.Geom.Rectangle): void {
    const s = Math.min(dt, 100) / 1000;
    this.t += s;
    const dia = 1 - this.cielo.noche, calma = this.cielo.tiempo === 'despejado';
    this.volar(s, v, dia > 0.7 && this.cielo.tiempo !== 'lluvia');
    this.revolotear(this.mariposas, v, dia > 0.7 && calma ? 7 : 0, false);
    this.revolotear(this.bichos, v, dia < 0.35 && calma ? 16 : 0, true);
    if ((this.pez -= s) <= 0) { this.pez = 2.5 + Math.random() * 5; this.saltar(v); }
  }

  private volar(s: number, v: Phaser.Geom.Rectangle, puede: boolean): void {
    const b = this.bandada;
    if (!b) {
      if ((this.proxima -= s) > 0 || !puede) return;
      this.proxima = 22 + Math.random() * 35;
      const izq = Math.random() < 0.5, n = 3 + Math.floor(Math.random() * 5), vel = 150 + Math.random() * 60, y = v.y + v.height * (0.15 + Math.random() * 0.6);
      const aves = Array.from({ length: n }, (_, i): Ave => {
        const lado = i % 2 ? 1 : -1, r = Math.ceil(i / 2);
        return { s: this.e.add.image(0, 0, 'pajaro', '0').setDepth(620).setFlipX(!izq), sombra: this.e.add.image(0, 0, 'punto').setTint(0x102030).setAlpha(0.22).setScale(0.55, 0.24).setDepth(399), dx: -r * 62, dy: lado * r * 34 + (Math.random() - 0.5) * 14, fase: Math.random() * 9 };
      });
      this.bandada = { aves, x: izq ? v.x - 60 : v.right + 60, y, vx: izq ? vel : -vel, vy: (Math.random() - 0.5) * 60, vida: (v.width + 700) / vel };
      return;
    }
    b.x += b.vx * s;
    b.y += b.vy * s;
    b.vida -= s;
    const d = Math.sign(b.vx);
    for (const a of b.aves) {
      // aletean un rato y planean otro
      const c = (this.t * 1.1 + a.fase) % 3.2, k = c < 2.1 ? [0, 1, 2, 1][Math.floor(this.t * 13 + a.fase) % 4] : 1;
      a.s.setFrame(String(k)).setPosition(b.x + a.dx * d, b.y + a.dy + Math.sin(this.t * 2 + a.fase) * 6);
      a.sombra.setPosition(a.s.x + 40, a.s.y + 230);
    }
    if (b.vida < 0) { for (const a of b.aves) { a.s.destroy(); a.sombra.destroy(); } this.bandada = null; }
  }

  private revolotear(l: Volador[], v: Phaser.Geom.Rectangle, n: number, luz: boolean): void {
    if (l.length < n && Math.random() < 0.05) {
      const cerca = this.flores().filter((f) => v.contains(f.x, f.y));
      const f = cerca[Math.floor(Math.random() * cerca.length)];
      if (f) {
        const s = luz ? this.e.add.image(f.x, f.y, 'punto').setTint(0xe8ff8a).setBlendMode(Phaser.BlendModes.ADD).setDepth(604) : this.e.add.image(f.x, f.y, 'mariposa').setTint([0xffb84a, 0xff8ac0, 0x9ad4ff, 0xfff0a0][Math.floor(Math.random() * 4)]).setDepth(398);
        l.push({ s: s.setAlpha(0), x: f.x, y: f.y - 20, f: Math.random() * 99, k: 0 });
      }
    }
    for (let i = l.length - 1; i >= 0; i--) {
      const m = l[i], t = this.t + m.f, sale = i >= n || !v.contains(m.x, m.y);
      m.k = Phaser.Math.Clamp(m.k + (sale ? -0.02 : 0.02), 0, 1);
      if (sale && m.k <= 0) { m.s.destroy(); l.splice(i, 1); continue; }
      m.s.setPosition(m.x + Math.sin(t * 0.7) * 60 + Math.sin(t * 1.9) * 22, m.y + Math.sin(t * 0.9 + 2) * 26 + Math.sin(t * 3.1) * 9);
      if (luz) m.s.setAlpha(m.k * Math.max(0, Math.sin(t * 1.7)) * 0.95).setScale(0.13 + 0.05 * Math.sin(t * 1.7));
      else m.s.setAlpha(m.k).setScale(0.62 * (0.25 + 0.75 * Math.abs(Math.sin(t * 11))), 0.62);
    }
  }

  private saltar(v: Phaser.Geom.Rectangle): void {
    for (let i = 0; i < 6; i++) {
      const sx = v.x + Math.random() * v.width, sy = v.y + Math.random() * v.height;
      const x = Math.floor((sx / 64 + sy / 32) / 2), y = Math.floor((sx / 64 - sy / 32) / 2);
      if (![[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]].every(([a, b]) => this.mar(x + a, y + b))) continue;
      const X = aPantallaX(x + 0.5, y + 0.5), Y = aPantallaY(x + 0.5, y + 0.5), d = Math.random() < 0.5 ? 1 : -1;
      const p = this.e.add.image(X, Y, 'pez').setFlipX(d < 0).setDepth(-838), aro = (px: number) => {
        this.salpica.explode(7, px, Y);
        const a = this.e.add.image(px, Y, 'anillo').setScale(0.05).setAlpha(0.7).setDepth(-841);
        this.e.tweens.add({ targets: a, scale: 0.42, alpha: 0, duration: 1100, ease: 'Quad.easeOut', onComplete: () => a.destroy() });
      };
      aro(X);
      suena('pez');
      this.e.tweens.addCounter({ from: 0, to: 1, duration: 760, onUpdate: (q) => { const k = q.getValue()!; p.setPosition(X + d * 74 * k, Y - Math.sin(k * Math.PI) * 58).setRotation(d * (-0.9 + 1.8 * k)); }, onComplete: () => { aro(p.x); p.destroy(); } });
      return;
    }
  }

  destruir(): void {
    for (const a of this.bandada?.aves ?? []) { a.s.destroy(); a.sombra.destroy(); }
    for (const m of [...this.mariposas, ...this.bichos]) m.s.destroy();
    this.salpica.destroy();
  }
}
