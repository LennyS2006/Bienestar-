import Phaser from 'phaser';
import { aPantallaX, aPantallaY } from './iso';

/** Un poco más grande que la casilla, para que no se vean las uniones. */
const HOLGURA = 1.015;

/** El suelo entero en una sola llamada de dibujo. Sin WebGL usa imágenes sueltas. */
export class Suelo {
  private capa: Phaser.GameObjects.SpriteGPULayer | null = null;
  private sueltas: Phaser.GameObjects.Image[] = [];
  private n = 0;

  constructor(private readonly escena: Phaser.Scene, maximo: number, private readonly profundidad = -1000) {
    if (escena.renderer.type === Phaser.WEBGL) this.capa = escena.add.spriteGPULayer('suelo', maximo).setDepth(profundidad);
  }

  private miembro(t: string, x: number, y: number, tinte: number, alfa = 1) {
    const bloque = t.startsWith('bloque');
    return {
      x: aPantallaX(x + 0.5, y + 0.5), y: aPantallaY(x + 0.5, y + 0.5), frame: t, scaleX: HOLGURA, scaleY: HOLGURA, originX: 0.5, originY: bloque ? 38.5 / 119 : 0.5,
      tintBottomLeft: tinte, tintTopLeft: tinte, tintBottomRight: tinte, tintTopRight: tinte, alpha: alfa,
    };
  }

  /** Agrega una casilla y devuelve su número. Se dibujan en el orden en que se agregan. */
  pon(t: string, x: number, y: number, tinte = 0xffffff, alfa = 1): number {
    const m = this.miembro(t, x, y, tinte, alfa);
    if (this.capa) this.capa.addMember(m);
    else this.sueltas.push(this.escena.add.image(m.x, m.y, 'suelo', t).setOrigin(0.5, m.originY).setScale(HOLGURA).setTint(tinte).setAlpha(alfa).setDepth(this.profundidad));
    return this.n++;
  }

  cambia(i: number, t: string, x: number, y: number, tinte = 0xffffff): void {
    if (this.capa) this.capa.editMember(i, this.miembro(t, x, y, tinte));
    else this.sueltas[i]?.setFrame(t).setTint(tinte);
  }

  destruir(): void {
    this.capa?.destroy();
    for (const s of this.sueltas) s.destroy();
  }
}
