import { ADORNOS } from '../datos/edificios';
import { REGIONES } from '../datos/misiones';
import type { Plano } from '../datos/fortalezas';
import recursos from '../datos/recursos.json';
import { imagen } from '../escena/hojas';
import type { Juego } from '../nucleo/juego';
import { azar } from '../nucleo/util';
import { dibujoDe } from './comun';
import { h } from './dom';

const PIEZAS = recursos.interfaz.piezas as Record<string, number[]>;
let lamina: Promise<HTMLImageElement> | null = null;
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Vista chica de una fortaleza o de una aldea, para pensar por dónde entrar. */
export function croquis(p: Plano, aldea?: Juego): HTMLElement {
  const W = 640, u = W / (2 * p.lado), H = Math.round(p.lado * u) + 60, X = (x: number, y: number) => (x + y) * u, Y = (x: number, y: number) => H - 20 - p.lado * u * 0.5 + ((x - y) * u) / 2;
  const c = h('canvas', { class: 'croquis', width: W, height: H, role: 'img', 'aria-label': `Vista de ${p.nombre}` }), g = c.getContext('2d')!;
  const rombo = (x: number, y: number, w: number, a: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(X(x, y), Y(x, y));
    for (const [i, j] of [[w, 0], [w, a], [0, a]]) g.lineTo(X(x + i, y + j), Y(x + i, y + j));
    g.fill();
  };
  const L = p.lado, piso = aldea ? '#8fbf55' : css(REGIONES[p.region].fondo), r = azar(p.piezas.length * 97 + L);
  // un pedazo de tierra: sombra, los dos cantos del frente y la tapa con manchas y una rejilla apenas visible
  const canto = (x0: number, y0: number, x1: number, y1: number, sombra: number) => {
    for (const color of ['#8a5a3a', `rgba(43, 26, 20, ${sombra})`]) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(X(x0, y0), Y(x0, y0));
      g.lineTo(X(x1, y1), Y(x1, y1));
      g.lineTo(X(x1, y1), Y(x1, y1) + 16);
      g.lineTo(X(x0, y0), Y(x0, y0) + 16);
      g.fill();
    }
  };
  canto(0, 0, L, 0, 0.42);
  canto(L, 0, L, L, 0.2);
  rombo(0, 0, L, L, piso);
  if (!aldea) for (let i = 0; i < 26; i++) { const w = 1.2 + r() * 3.3, a = 1.2 + r() * 3.3; rombo(r() * (L - w), r() * (L - a), w, a, i % 2 ? 'rgba(255, 240, 214, .07)' : 'rgba(43, 26, 20, .06)'); }
  if (aldea) for (let y = 0; y < p.lado; y++) for (let x = 0; x < p.lado; x++) {
    const s = aldea.suelo(x, y), color = s.startsWith('agua') ? '#4aa3d8' : s === 'arena' ? '#ecd9a0' : s === 'nieve' ? '#eef6fb' : s === 'losa' || s === 'camino' ? '#d9b88c' : s === 'seco' ? '#cf9a62' : '';
    if (color) rombo(x, y, 1.04, 1.04, color);
  }
  g.strokeStyle = 'rgba(255, 246, 228, .13)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 2; i < L; i += 2) { g.moveTo(X(i, 0), Y(i, 0)); g.lineTo(X(i, L), Y(i, L)); g.moveTo(X(0, i), Y(0, i)); g.lineTo(X(L, i), Y(L, i)); }
  g.stroke();
  for (const q of p.piezas) rombo(q.x - 0.35, q.y - 0.35, q.w + 0.7, q.h + 0.7, 'rgba(110, 66, 38, .32)');
  lamina ??= imagen('recursos/interfaz.webp');
  void lamina.then((img) => {
    const fijas = p.piezas.map((q) => ({ x: q.x, y: q.y, w: q.w, h: q.h, d: dibujoDe(q.t, q.n) }));
    if (aldea) for (const q of aldea.e.piezas) if (!p.piezas.some((o) => o.x === q.x && o.y === q.y)) { const [w, a] = aldea.tam(q); if (ADORNOS[q.t] || w === 1) fijas.push({ x: q.x, y: q.y, w, h: a, d: dibujoDe(q.t) }); }
    for (const q of fijas.sort((a, b) => a.x + a.w / 2 - a.y - a.h / 2 - (b.x + b.w / 2 - b.y - b.h / 2))) {
      const z = PIEZAS[q.d];
      if (!z) continue;
      const [x, y, w, a] = z, ancho = (q.w + q.h) * u * (q.w === 1 ? 1.12 : 1.02), k = Math.min(ancho / w, (ancho * 1.5) / a);
      g.drawImage(img, x, y, w, a, X(q.x + q.w / 2, q.y + q.h / 2) - (w * k) / 2, Y(q.x + q.w, q.y) - a * k + u * 0.08, w * k, a * k);
    }
  }).catch(() => undefined);
  return c;
}
