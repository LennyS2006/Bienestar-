import { REGIONES, type Mision } from '../datos/misiones';
import recursos from '../datos/recursos.json';
import { imagen } from '../escena/hojas';
import { PLAYA, recorridoDe } from '../nucleo/recorrido';
import { azar } from '../nucleo/util';
import { h } from './dom';

const PIEZAS = recursos.interfaz.piezas as Record<string, number[]>;
const W = 720, H = 348;
let lamina: Promise<HTMLImageElement> | null = null;

/** Vista de la isla de una misión: por dónde se camina, qué grupos hay en el medio y dónde está la aldea de los Resecos. */
export function isleta(m: Mision): HTMLElement {
  const q = recorridoDe(m), L = q.lado, reg = REGIONES[m.region], r = azar(L * 13 + q.senda.length), k = Math.min((W - 20) / (2 * L), (H - 44) / L);
  const c = h('canvas', { class: 'croquis isleta', width: W, height: H, role: 'img', 'aria-label': 'Mapa de la isla' }) as HTMLCanvasElement, g = c.getContext('2d')!;
  const X = (x: number, y: number) => W / 2 + (x + y - L) * k, Y = (x: number, y: number) => H / 2 + 6 + ((x - y) * k) / 2;

  // la tierra, a media resolución: al agrandarla los bordes quedan suaves
  const w = W / 2, a = H / 2, tierra = document.createElement('canvas'), t = (tierra.width = w, tierra.height = a, tierra.getContext('2d')!), img = t.createImageData(w, a);
  const color = (n: number) => [n >> 16, (n >> 8) & 255, n & 255], [monte, senda, arena, espuma] = [...reg.plano, 0xf0dcaa, 0xbfe6f2].map(color);
  for (let j = 0; j < a; j++) for (let i = 0; i < w; i++) {
    const u = (i * 2 + 1 - W / 2) / k + L, v = ((j * 2 + 1 - H / 2 - 6) * 2) / k, x = (u + v) / 2, y = (u - v) / 2, d = q.costa(x, y);
    if (d < -0.9) continue;
    const n = q.cuanto(x, y), z = d < 0 ? espuma : n < 0 ? senda : d < PLAYA ? arena : monte, luz = 1 - Math.min(0.24, Math.max(0, n) * 0.05);
    img.data.set([z[0] * luz, z[1] * luz, z[2] * luz, d < 0 ? 130 : 255], (j * w + i) * 4);
  }
  t.putImageData(img, 0, 0);
  const mar = g.createLinearGradient(0, 0, 0, H);
  mar.addColorStop(0, '#2f86bf');
  mar.addColorStop(1, '#49a7d6');
  g.fillStyle = mar;
  g.fillRect(0, 0, W, H);
  g.drawImage(tierra, 0, 0, W, H);

  // lo que hay encima, de atrás hacia adelante
  const cosas: { t: string; x: number; y: number; alto: number }[] = q.casas.map((o) => ({ t: o.t, x: o.x, y: o.y, alto: 46 })), arboles = reg.bosque.filter(([, tinte]) => !tinte);
  for (let y = 0.8; y < L; y += 1.5) for (let x = 0.8; x < L; x += 1.5) {
    const x1 = x + (r() - 0.5) * 1.1, y1 = y + (r() - 0.5) * 1.1;
    if (q.cuanto(x1, y1) > 0.75 && q.costa(x1, y1) > PLAYA + 0.3) cosas.push({ t: arboles[Math.floor(r() * arboles.length)][0], x: x1, y: y1, alto: 24 + r() * 9 });
  }
  cosas.push({ t: 'carreta', x: q.carreta[0], y: q.carreta[1], alto: 20 });
  lamina ??= imagen('recursos/interfaz.webp');
  void lamina.then((hoja) => {
    for (const o of cosas.sort((p, s) => p.x - p.y - s.x + s.y)) {
      const z = PIEZAS[o.t];
      if (!z) continue;
      const e = o.alto / z[3];
      g.drawImage(hoja, z[0], z[1], z[2], z[3], X(o.x, o.y) - (z[2] * e) / 2, Y(o.x, o.y) - o.alto * 0.9, z[2] * e, o.alto);
    }
    // el camino, punteado
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.setLineDash([1, 13]);
    for (const [color, ancho] of [['rgba(43, 26, 20, .55)', 9], ['#fff6e2', 5.5]] as [string, number][]) {
      g.strokeStyle = color;
      g.lineWidth = ancho;
      g.beginPath();
      q.senda.forEach(([x, y], i) => (i ? g.lineTo(X(x, y), Y(x, y)) : g.moveTo(X(x, y), Y(x, y))));
      g.stroke();
    }
    g.setLineDash([]);
    const punto = (x: number, y: number, radio: number, fondo: string) => { g.beginPath(); g.arc(X(x, y), Y(x, y), radio, 0, 6.3); g.fillStyle = fondo; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff6e2'; g.stroke(); };
    q.claros.forEach((o, i) => { if (i && i < q.claros.length - 1) punto(o.x, o.y, 9, '#e0412f'); });
    punto(q.claros[0].x, q.claros[0].y, 13, '#1f8a83');
    const f = q.claros[q.claros.length - 1], z = PIEZAS.i_ataque, x = X(f.x, f.y), y = Y(f.x, f.y) - 58;
    g.beginPath(); g.moveTo(x - 9, y + 18); g.lineTo(x, y + 36); g.lineTo(x + 9, y + 18); g.fillStyle = '#fff6e2'; g.fill();
    g.beginPath(); g.arc(x, y, 23, 0, 6.3); g.fillStyle = '#e0412f'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff6e2'; g.stroke();
    if (z) g.drawImage(hoja, z[0], z[1], z[2], z[3], x - 16, y - 16, 32, 32);
  }).catch(() => undefined);
  return c;
}
