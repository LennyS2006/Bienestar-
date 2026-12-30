import { REGIONES } from '../datos/misiones';
import type { Batalla } from '../nucleo/batalla';
import { PLAYA } from '../nucleo/recorrido';
import { h } from './dom';

const W = 232, H = 116;

/** Mapa chiquito de una misión: por dónde van los caminos, dónde está la gente y dónde están los Resecos. */
export class Planito {
  readonly nodo: HTMLCanvasElement;
  private readonly fondo = document.createElement('canvas');

  constructor(private readonly b: Batalla, alTocar: (x: number, y: number) => void) {
    const q = b.recorrido!, L = q.lado, reg = REGIONES[b.mision!.region], g = (this.fondo.width = W, this.fondo.height = H, this.fondo.getContext('2d')!), img = g.createImageData(W, H);
    const color = (n: number) => [n >> 16, (n >> 8) & 255, n & 255], [monte, senda, arena] = [...reg.plano, 0xf0dcaa].map(color);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const u = ((i + 0.5) / W) * 2 * L, v = ((j + 0.5) / H - 0.5) * 2 * L, x = (u + v) / 2, y = (u - v) / 2, c = q.costa(x, y), k = (j * W + i) * 4;
      if (c < 0) continue;
      img.data.set([...(q.cuanto(x, y) < 0 ? senda : c < PLAYA ? arena : monte), 255], k);
    }
    g.putImageData(img, 0, 0);
    this.nodo = h('canvas', { class: 'planito', width: W, height: H, role: 'img', 'aria-label': 'Mapa del lugar', al: { click: (e: Event) => {
      const c = this.nodo.getBoundingClientRect(), p = e as MouseEvent, u = ((p.clientX - c.left) / c.width) * 2 * L, v = ((p.clientY - c.top) / c.height - 0.5) * 2 * L;
      alTocar((u + v) / 2, (u - v) / 2);
    } } }) as HTMLCanvasElement;
    this.pintar();
  }

  pintar(): void {
    const g = this.nodo.getContext('2d')!, L = this.b.recorrido!.lado, b = this.b;
    g.clearRect(0, 0, W, H);
    g.drawImage(this.fondo, 0, 0);
    const punto = (x: number, y: number, r: number, color: string, borde = '#2b1a14') => {
      g.beginPath();
      g.arc(((x + y) / (2 * L)) * W, ((x - y) / (2 * L) + 0.5) * H, r, 0, 6.3);
      g.fillStyle = color;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = borde;
      g.stroke();
    };
    for (const f of b.figuras) if (f.bando === 1 && f.vida > 0 && f.medio) punto(f.x, f.y, 5, '#7a2a20', '#ffd9a0');
    for (const f of b.figuras) if (f.bando === 1 && f.vida > 0 && !f.medio) punto(f.x, f.y, f.c.jefe ? 6 : 3.6, '#ff4a34');
    if (!b.gente().length) return;
    const c = b.medio();
    punto(c.x, c.y, 7, '#27b3a8', '#fff6e2');
  }
}
