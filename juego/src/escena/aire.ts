import Phaser from 'phaser';
import { acerca } from './iso';

/** Un número entre 0 y 1 que siempre es el mismo para el mismo par. */
const suerte = (a: number, b: number): number => { const s = Math.sin(a * 91.7 + b * 237.3) * 24634.6345; return s - Math.floor(s); };

interface Flota {
  textura: string;
  cuantos: number;
  tinte: number[];
  suma?: boolean;
  /** pantallas por segundo, hacia la derecha y hacia abajo */
  vx: number;
  vy: number;
  tam: [number, number];
  alfa: number;
  /** cuánto se mece */
  mece?: number;
  gira?: number;
  /** estirado como una raya de viento */
  raya?: boolean;
  /** se prende y se apaga */
  titila?: boolean;
}

/** Qué flota en el aire de cada región, en el orden del mapa. */
const AIRE: Flota[][] = [
  [{ textura: 'punto', cuantos: 24, tinte: [0xf4dfb4], vx: 0.05, vy: -0.012, tam: [0.07, 0.2], alfa: 0.4, mece: 0.02 }],
  [{ textura: 'gota', cuantos: 20, tinte: [0xffe9b8], vx: 0.62, vy: 0.05, tam: [0.8, 1.7], alfa: 0.36, raya: true }, { textura: 'destello', cuantos: 9, tinte: [0xffffff], vx: 0.02, vy: 0, tam: [0.1, 0.22], alfa: 0.8, titila: true }],
  [{ textura: 'punto', cuantos: 80, tinte: [0xffffff], vx: 0.03, vy: 0.13, tam: [0.12, 0.34], alfa: 0.9, mece: 0.03 }],
  [{ textura: 'punto', cuantos: 34, tinte: [0xffffff, 0xffe6ee], vx: 0.09, vy: 0.012, tam: [0.06, 0.16], alfa: 0.75, mece: 0.02 }, { textura: 'destello', cuantos: 14, tinte: [0xffffff], vx: 0, vy: 0, tam: [0.1, 0.24], alfa: 0.85, titila: true }],
  [{ textura: 'hoja', cuantos: 40, tinte: [0x5a5250, 0x7d7370, 0x3e3836], vx: 0.04, vy: 0.07, tam: [0.2, 0.46], alfa: 0.75, mece: 0.03, gira: 1.6 }, { textura: 'punto', cuantos: 14, tinte: [0xff9a3a, 0xffc25a], suma: true, vx: 0.03, vy: -0.13, tam: [0.09, 0.18], alfa: 0.95, mece: 0.02, titila: true }],
  [{ textura: 'punto', cuantos: 46, tinte: [0xff8a2a, 0xffb84a, 0xff5a1f], suma: true, vx: 0.02, vy: -0.17, tam: [0.08, 0.24], alfa: 1, mece: 0.025, titila: true }],
];

/** Polvo, nieve, ceniza o brasas que cruzan la pantalla durante una pelea. Es solo adorno. */
export class Aire {
  private grupos: { q: Flota; l: Phaser.GameObjects.Image[] }[];

  constructor(private readonly e: Phaser.Scene, region: number, liviano = false) {
    this.grupos = (AIRE[region] ?? []).map((q) => ({
      q, l: Array.from({ length: Math.round(q.cuantos * (liviano ? 0.35 : 1)) }, (_, i) => e.add.image(0, 0, q.textura).setDepth(690).setTint(q.tinte[i % q.tinte.length]).setBlendMode(q.suma ? 'ADD' : 'NORMAL')),
    }));
  }

  actualizar(): void {
    const c = this.e.cameras.main, w = c.width / c.zoom, h = c.height / c.zoom, x0 = c.scrollX + (c.width - w) / 2, y0 = c.scrollY + (c.height - h) / 2;
    const t = this.e.time.now / 1000, k = 1 / acerca(this.e);
    this.grupos.forEach(({ q, l }, g) => l.forEach((o, i) => {
      const f = 0.75 + 0.5 * suerte(i, g + 1), dir = Math.abs(q.vy) > Math.abs(q.vx);
      const n = (dir ? Math.abs(q.vy) : Math.abs(q.vx)) * t * f + ((i * 0.618034) % 1), v = n % 1, r = Math.floor(n);
      let x: number, y: number;
      if (dir) { y = q.vy > 0 ? v * 1.14 - 0.07 : 1.07 - v * 1.14; x = (suerte(i, r) + q.vx * t * f + 9) % 1; }
      else if (q.vx) { x = v * 1.2 - 0.1; y = (suerte(i, r) + q.vy * v * 6 + 1) % 1; }
      else { const m = Math.floor(t * 0.35 * f + i * 0.37); x = suerte(i, m); y = suerte(m, i + 3); }
      if (q.mece) { x += Math.sin(t * 1.1 + i * 1.9) * q.mece; if (!dir) y += Math.sin(t * 0.8 + i) * q.mece; }
      const s = (q.tam[0] + (q.tam[1] - q.tam[0]) * suerte(i, 77)) * k;
      let a = q.alfa;
      if (q.titila) a *= q.vx || q.vy ? 0.55 + 0.45 * Math.sin(t * 5 * f + i) : Math.max(0, Math.sin(((t * 0.35 * f + i * 0.37) % 1) * Math.PI)) ** 3;
      o.setPosition(x0 + x * w, y0 + y * h).setAlpha(a);
      if (q.raya) o.setScale(s * 0.6, s * 1.6).setRotation(-Math.PI / 2 + 0.08);
      else if (q.gira) o.setScale(s, s * Math.sin(t * 2 + i)).setRotation(t * q.gira * (i % 2 ? 1 : -1) + i);
      else o.setScale(s);
    }));
  }

  destruir(): void {
    for (const { l } of this.grupos) for (const o of l) o.destroy();
    this.grupos = [];
  }
}
