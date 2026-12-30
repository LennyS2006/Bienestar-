import type { NodoId } from '../datos/duelo';
import { REGIONES } from '../datos/misiones';
import type { Batalla } from '../nucleo/batalla';
import type { Bando, Duelo } from '../nucleo/duelo';
import { LADO_D } from '../nucleo/duelo_mapa';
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
      const p = e as MouseEvent, u = (p.offsetX / this.nodo.clientWidth) * 2 * L, v = (p.offsetY / this.nodo.clientHeight - 0.5) * 2 * L;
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

const LADOS = ['#35d0bd', '#ff4a34'], MINAS: Partial<Record<NodoId, string>> = { oro: '#ffd23f', piedra: '#dfe6ee', frutal: '#ff8fb0' };

/** Mapa chiquito de un duelo: las dos aldeas, la gente, las minas y qué parte se está mirando. */
export class PlanitoD {
  readonly nodo: HTMLCanvasElement;
  private readonly fondo = document.createElement('canvas');
  private alarmas: { x: number; y: number; t: number }[] = [];

  constructor(private readonly d: Duelo, private readonly yo: Bando, private readonly marco: () => [number, number][], alTocar: (x: number, y: number) => void) {
    const L = LADO_D, g = (this.fondo.width = W, this.fondo.height = H, this.fondo.getContext('2d')!), img = g.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const u = ((i + 0.5) / W) * 2 * L, v = ((j + 0.5) / H - 0.5) * 2 * L, x = (u + v) / 2, y = (u - v) / 2, c = d.mapa.costa(x, y);
      if (c >= 0) img.data.set(c < 1.35 ? [240, 220, 170, 255] : d.mapa.aSenda(x, y) < 0.9 ? [201, 160, 106, 255] : [126, 178, 84, 255], (j * W + i) * 4);
    }
    g.putImageData(img, 0, 0);
    const ve = (e: Event) => {
      const p = e as PointerEvent, u = (p.offsetX / this.nodo.clientWidth) * 2 * L, v = (p.offsetY / this.nodo.clientHeight - 0.5) * 2 * L;
      alTocar((u + v) / 2, (u - v) / 2);
    };
    this.nodo = h('canvas', { class: 'planito', width: W, height: H, role: 'img', 'aria-label': 'Mapa de la isla', al: {
      pointerdown: (e: Event) => { const p = e as PointerEvent; this.nodo.setPointerCapture(p.pointerId); ve(e); },
      pointermove: (e: Event) => { if (this.nodo.hasPointerCapture((e as PointerEvent).pointerId)) ve(e); },
    } }) as HTMLCanvasElement;
    this.pintar();
  }

  /** Alguien está atacando ahí. */
  alarma(x: number, y: number): void { this.alarmas.push({ x, y, t: performance.now() }); }

  pintar(): void {
    const g = this.nodo.getContext('2d')!, L = LADO_D, { d, yo } = this, X = (x: number, y: number) => ((x + y) / (2 * L)) * W, Y = (x: number, y: number) => ((x - y) / (2 * L) + 0.5) * H;
    g.clearRect(0, 0, W, H);
    g.drawImage(this.fondo, 0, 0);
    for (const n of d.nodos) {
      const oro = MINAS[n.t], r = oro ? 2.6 : 2;
      g.fillStyle = oro ?? '#4f8a3a';
      g.fillRect(X(n.x, n.y) - r, Y(n.x, n.y) - r * 0.7, r * 2, r * 1.4);
    }
    for (const e of d.edificios) {
      const r = e.d.lado * 1.9, x = X(e.x, e.y), y = Y(e.x, e.y);
      g.fillStyle = LADOS[e.j === yo ? 0 : 1];
      g.strokeStyle = '#2b1a14';
      g.lineWidth = 1.5;
      g.globalAlpha = e.avance < 1 ? 0.55 : 1;
      g.fillRect(x - r, y - r * 0.8, r * 2, r * 1.6);
      g.strokeRect(x - r, y - r * 0.8, r * 2, r * 1.6);
    }
    g.globalAlpha = 1;
    for (const u of d.unidades) {
      g.fillStyle = u.j === yo ? '#e9fffb' : '#ffd0c4';
      g.beginPath();
      g.arc(X(u.x, u.y), Y(u.x, u.y), u.t === 'aldeano' ? 2 : 2.8, 0, 6.3);
      g.fill();
      if (u.t !== 'aldeano') { g.strokeStyle = LADOS[u.j === yo ? 0 : 1]; g.lineWidth = 1.6; g.stroke(); }
    }
    const t = performance.now();
    this.alarmas = this.alarmas.filter((a) => t - a.t < 4000);
    for (const a of this.alarmas) { const k = ((t - a.t) % 1000) / 1000; g.strokeStyle = `rgba(255, 60, 40, ${1 - k})`; g.lineWidth = 3; g.beginPath(); g.arc(X(a.x, a.y), Y(a.x, a.y), 5 + k * 20, 0, 6.3); g.stroke(); }
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    this.marco().forEach(([x, y], i) => { if (i) g.lineTo(X(x, y), Y(x, y)); else g.moveTo(X(x, y), Y(x, y)); });
    g.closePath();
    g.stroke();
  }
}
