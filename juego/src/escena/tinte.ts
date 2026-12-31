import type Phaser from 'phaser';
import type { Bando } from '../nucleo/duelo';
import { DIBUJOS, ONDAS, clave, cuadrosDeVida, hoja, imagen, laminaDe, type Accion } from './hojas';

/** Un tramo de color que cambia por el del bando. Los tonos van de 0 a 360. */
interface Regla {
  de: [number, number];
  /** cuánto se cambian la fuerza del color y la luz */
  sat?: number; luz?: number;
  /** los grises no se tocan */
  minima?: number;
  /** solo en este recuadro del dibujo, en fracciones: x0, y0, x1, y1 */
  en?: [number, number, number, number];
  borde?: number;
}
/** Turquesa para quien mira y rojo para el otro: en cada teléfono, lo propio siempre se ve igual. */
export const TONO = [178, 355];
export const COLOR = [0x35c9b5, 0xe0412f];
const TURQUESA: Regla = { de: [158, 212], sat: 1.05 };
const TODO: [number, number, number, number] = [0, 0, 1, 1];

/** Qué se tiñe de cada dibujo además de lo turquesa. */
const REGLAS: Record<string, Regla[]> = {
  centro_1: [{ de: [36, 52], sat: 0.95, luz: 0.82, minima: 0.3, en: [0, 0, 0.8, 0.46], borde: 6 }],
  centro_3: [{ de: [336, 363], sat: 1.1, luz: 0.92, minima: 0.14, borde: 7 }],
  granero: [{ de: [8, 24], sat: 1.05, luz: 0.88, minima: 0.3, en: [0, 0, 1, 0.62], borde: 8 }],
  cuartel: [{ de: [336, 363], sat: 1.1, luz: 0.92, minima: 0.14, borde: 7 }],
  tiro: [{ de: [128, 168], sat: 1.15, luz: 1.06, en: [0, 0, 1, 0.62], borde: 9 }],
  huerta: [{ de: [36, 52], sat: 0.95, luz: 0.82, minima: 0.3, en: [0.6, 0, 1, 0.62], borde: 6 }],
  obra: [{ de: [30, 48], sat: 0.95, luz: 0.86, minima: 0.5, en: [0.62, 0, 1, 0.4], borde: 6 }],
  jinete: [{ de: [336, 363], sat: 0.95, luz: 0.95, minima: 0.45 }],
  fragua: [{ de: [218, 250], sat: 1, luz: 1.12, minima: 0.2, borde: 14 }],
  mercado: [{ de: [204, 232], sat: 1, luz: 1, minima: 0.18, en: [0.4, 0, 1, 0.56], borde: 10 }, { de: [346, 366], sat: 1, luz: 0.95, minima: 0.18, en: [0.16, 0, 0.6, 0.45], borde: 8 }],
};
/** Lo turquesa que cambia en el rival, cuando no es todo: el agua del bebedero sigue siendo agua. */
const SUYO: Record<string, Regla[]> = {
  caballeriza: [{ ...TURQUESA, minima: 0.06, en: [0, 0, 1, 0.57] }, { ...TURQUESA, en: [0, 0.57, 0.55, 1] }],
};
const PIEZAS = ['centro_1', 'centro_3', 'casa', 'huerta', 'granero', 'mercado', 'cuartel', 'tiro', 'caballeriza', 'fragua', 'muelle', 'torre_vigia', 'castillo', 'obra', 'estandarte'];
export const GENTE_D = ['aldeano', 'aldeana', 'explorador', 'lancero', 'arquera', 'espadachina', 'jinete', 'caballero', 'cucharon', 'golem'];
export const BARCOS_D = ['barca', 'balsa', 'galera'];

/** El nombre que lleva un dibujo con los colores de un bando. `lado` es 0 para lo propio y 1 para lo del rival. */
export const del = (id: string, lado: number) => `${id}@${lado}`;

/** Cambia los colores de una imagen en su lugar. */
export function tiñe(img: ImageData, tono: number, reglas: Regla[]): void {
  const { data: d, width: W, height: H } = img;
  for (const q of reglas) {
    const [ex0, ey0, ex1, ey1] = q.en ?? TODO, x0 = Math.floor(ex0 * W), x1 = Math.floor(ex1 * W), y1 = Math.floor(ey1 * H);
    const medio = (q.de[0] + q.de[1]) / 2, ancho = (q.de[1] - q.de[0]) / 2, borde = q.borde ?? 12, minima = q.minima ?? 0.25, ks = q.sat ?? 1, kv = q.luz ?? 1, t = tono / 60;
    for (let y = Math.floor(ey0 * H); y < y1; y++) for (let k = (y * W + x0) * 4, fin = (y * W + x1) * 4; k < fin; k += 4) {
      if (d[k + 3] === 0) continue;
      const r = d[k], g = d[k + 1], b = d[k + 2], mx = r > g ? (r > b ? r : b) : g > b ? g : b, mn = r < g ? (r < b ? r : b) : g < b ? g : b, c = mx - mn;
      if (c <= minima * mx) continue;
      const h = 60 * (mx === r ? (g - b) / c : mx === g ? (b - r) / c + 2 : (r - g) / c + 4);
      let lejos = Math.abs(h - medio) % 360;
      if (lejos > 180) lejos = 360 - lejos;
      let w = (ancho + borde - lejos) / borde;
      if (w <= 0) continue;
      if (w > 1) w = 1;
      const s0 = c / mx, e = (s0 - minima) / 0.12;
      if (e < 1) w *= e;
      const s = Math.min(1, s0 * ks), v = Math.min(255, mx * kv);
      const f = (n: number) => { const q1 = (n + t) % 6, q2 = q1 < 4 - q1 ? q1 : 4 - q1; return v - v * s * (q2 < 0 ? 0 : q2 > 1 ? 1 : q2); };
      d[k] = r + (f(5) - r) * w;
      d[k + 1] = g + (f(3) - g) * w;
      d[k + 2] = b + (f(1) - b) * w;
    }
  }
}

const reglasDe = (id: string, lado: number): Regla[] => (lado ? [...(REGLAS[id] ?? []), ...(SUYO[id] ?? [TURQUESA])] : REGLAS[id] ?? []);

function lienzo(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: true })!;
}

/** Trae la lámina con lo que solo aparece en los duelos. */
async function cargarCastillo(juego: Phaser.Game): Promise<void> {
  if (juego.textures.exists('duelo')) return;
  const { default: a } = (await import('../datos/duelo.json')) as unknown as { default: { textures: { image: string; frames: unknown[] }[] } };
  const imgs = await Promise.all(a.textures.map((t) => imagen(`recursos/${t.image}`)));
  if (juego.textures.exists('duelo')) return;
  juego.textures.addAtlasJSONArray('duelo', imgs as unknown as HTMLImageElement, a.textures.map((t) => ({ frames: t.frames })));
  cuadrosDeVida(juego.textures.get('duelo'));
}

/** Deja listos los edificios y la gente de los dos bandos, cada uno con su color. Los barcos, solo si hay agua: ocupan bastante memoria. */
export async function vestir(juego: Phaser.Game, agua = true): Promise<void> {
  await cargarCastillo(juego);
  const t = juego.textures;
  for (const lado of [0, 1]) {
    const k = `duelo@${lado}`;
    if (t.exists(k)) continue;
    // primero se acomodan los dibujos en estantes, de mayor a menor, y después se pinta la lámina entera
    const l = PIEZAS.flatMap((id) => [id, ...(DIBUJOS[id].vida?.mueve ?? []).map((_, n) => `${id}~m${n}`)]).map((n) => ({ n, f: t.get(laminaDe(n.split('~')[0])).get(n) })).sort((a, b) => b.f.cutHeight - a.f.cutHeight || b.f.cutWidth - a.f.cutWidth);
    const W = 2048, puestos: { n: string; x: number; y: number; w: number; h: number }[] = [];
    let x = 3, y = 3, alto = 0;
    for (const { n, f } of l) {
      if (x + f.cutWidth + 3 > W) { x = 3; y += alto + 3; alto = 0; }
      puestos.push({ n, x, y, w: f.cutWidth, h: f.cutHeight });
      x += f.cutWidth + 3;
      alto = Math.max(alto, f.cutHeight);
    }
    const H = y + alto + 3 > 1024 ? 2048 : 1024, tela = t.createCanvas(k, W, H)!, g = tela.context;
    puestos.forEach((p, i) => {
      const { f, n } = l[i], base = n.split('~')[0], c = lienzo(p.w, p.h);
      c.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, p.w, p.h, 0, 0, p.w, p.h);
      const reglas = reglasDe(base, lado);
      if (reglas.length) { const q = c.getImageData(0, 0, p.w, p.h); tiñe(q, TONO[lado], n === base ? reglas : lado ? [TURQUESA] : []); c.putImageData(q, 0, 0); }
      g.drawImage(c.canvas, p.x, p.y);
      const id = n.replace(base, del(base, lado));
      if (n === base) tela.add(id, 0, p.x, p.y, p.w, p.h);
      else for (let o = 0; o < ONDAS; o++) tela.add(`${id}~${o}`, 0, p.x + (p.w / ONDAS) * o, p.y, p.w / ONDAS, p.h);
    });
    tela.refresh();
    for (const id of PIEZAS) DIBUJOS[del(id, lado)] = DIBUJOS[id];
  }
  await Promise.all([...GENTE_D, ...(agua ? BARCOS_D : [])].flatMap((id) => (['camina', 'ataca'] as Accion[]).map(async (a) => {
    const d = DIBUJOS[id].anim?.[a];
    if (!d || ([0, 1].every((lado) => t.exists(clave(del(id, lado), a))))) return;
    await hoja(juego, id, a);
    const img = t.get(clave(id, a)).getSourceImage() as HTMLImageElement;
    for (const lado of [0, 1]) {
      const k = clave(del(id, lado), a), reglas = reglasDe(id, lado);
      if (t.exists(k)) continue;
      const c = lienzo(img.width, img.height);
      c.drawImage(img, 0, 0);
      if (reglas.length) { const q = c.getImageData(0, 0, img.width, img.height); tiñe(q, TONO[lado], reglas); c.putImageData(q, 0, 0); }
      t.addSpriteSheet(k, c.canvas as unknown as HTMLImageElement, { frameWidth: d.cuadro[0], frameHeight: d.cuadro[1] });
      DIBUJOS[del(id, lado)] = DIBUJOS[id];
    }
    // la hoja sin teñir ya no hace falta; la aldea la vuelve a traer si la usa
  })));
}

/** Suelta todo lo que se tiñó: ocupa bastante memoria y solo sirve durante un duelo. */
export function desvestir(juego: Phaser.Game): void {
  const t = juego.textures;
  for (const lado of [0, 1] as Bando[]) {
    if (t.exists(`duelo@${lado}`)) t.remove(`duelo@${lado}`);
    for (const id of [...GENTE_D, ...BARCOS_D]) for (const a of ['camina', 'ataca'] as Accion[]) if (t.exists(clave(del(id, lado), a))) t.remove(clave(del(id, lado), a));
  }
}
