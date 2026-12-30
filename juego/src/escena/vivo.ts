import type Phaser from 'phaser';
import { DIBUJOS, ONDAS, laminaDe, type Giro } from './hojas';

interface Onda { s: Phaser.GameObjects.Image; id: string; x: number; y: number; fase: number; k: number }
interface Rueda { c: Phaser.GameObjects.Container; s: Phaser.GameObjects.Image; g: Giro; r: number }

/** Lo que se mueve encima de un dibujo quieto: telas al viento, aspas y poleas. Acompaña a la imagen de base. */
export class Vivo {
  private ondas: Onda[] = [];
  private ruedas: Rueda[] = [];
  private visible = true;

  /** Devuelve null si ese dibujo no tiene nada que se mueva. */
  static de(e: Phaser.Scene, base: Phaser.GameObjects.Image, id: string): Vivo | null {
    const v = DIBUJOS[id]?.vida;
    return v?.mueve || v?.giros ? new Vivo(e, base, id) : null;
  }

  private constructor(e: Phaser.Scene, private readonly base: Phaser.GameObjects.Image, id: string) {
    const v = DIBUJOS[id].vida!, lamina = laminaDe(id);
    v.mueve?.forEach(([x, y], n) => this.ondas.push({ s: e.add.image(0, 0, lamina, `${id}~m${n}~0`).setOrigin(0), id: `${id}~m${n}~`, x, y, fase: Math.random() * ONDAS, k: 0 }));
    v.giros?.forEach((g, n) => {
      const s = e.add.image(0, 0, lamina, `${id}~r${n}`);
      this.ruedas.push({ c: e.add.container(0, 0, [s]), s, g, r: Math.random() * 6 });
    });
    this.actualizar(0, 0);
  }

  /** `quieto`: con la obra a medias nada gira. */
  actualizar(t: number, dt: number, quieto = false): void {
    const b = this.base, ver = b.visible && b.alpha > 0.02;
    if (ver !== this.visible) { this.visible = ver; for (const o of this.ondas) o.s.setVisible(ver); for (const r of this.ruedas) r.c.setVisible(ver); }
    if (!ver) return;
    for (const o of this.ondas) {
      const k = Math.floor(t * 9 + o.fase) % ONDAS;
      if (k !== o.k) { o.k = k; o.s.setFrame(o.id + k, false, false); }
      o.s.setPosition(b.x + o.x * b.scaleX, b.y + o.y * b.scaleY).setScale(b.scaleX, b.scaleY).setAlpha(b.alpha).setTint(b.tintTopLeft);
      if (o.s.depth !== b.depth + 0.02) o.s.setDepth(b.depth + 0.02);
    }
    for (const r of this.ruedas) {
      const { g } = r;
      if (!quieto) r.r += (g.vel * dt) / 1000;
      r.c.setPosition(b.x + g.x * b.scaleX, b.y + g.y * b.scaleY).setRotation(g.a).setScale(g.sx * b.scaleX, g.sy * b.scaleY).setAlpha(b.alpha);
      r.s.setRotation(g.b + r.r).setTint(b.tintTopLeft);
      if (r.c.depth !== b.depth + 0.03) r.c.setDepth(b.depth + 0.03);
    }
  }

  destruir(): void {
    for (const o of this.ondas) o.s.destroy();
    for (const r of this.ruedas) r.c.destroy();
    this.ondas = [];
    this.ruedas = [];
  }
}
