import type Phaser from 'phaser';
import recursos from '../datos/recursos.json';

export type Accion = 'camina' | 'vuelo' | 'ataca';
export interface Dibujo {
  nombre: string;
  casillas: number[];
  tam: number[];
  ancla: number[];
  anim?: Partial<Record<Accion, { cuadro: number[]; ancla: number[]; fps: number }>>;
  vida?: Vida;
}
export interface Giro { lado: number; x: number; y: number; a: number; sx: number; sy: number; b: number; vel: number }
/** Lo que se mueve en un dibujo quieto. Todo en píxeles desde el punto de apoyo. */
export interface Vida {
  /** humo, fuego, luz, chispas: [tipo, x, y, tamaño] */
  puntos?: [string, number, number, number][];
  /** telas y otras cosas de 8 cuadros: [x, y, ancho, alto] */
  mueve?: number[][];
  giros?: Giro[];
  /** resplandor de noche: [x, y, ancho, alto] */
  luz?: number[];
}
export const DIBUJOS = recursos.piezas as unknown as Record<string, Dibujo>;
export const CUADROS = 6;
/** cuadros de lo que ondea */
export const ONDAS = 8;

/** Parte en cuadros las tiras de lo que se mueve. */
export function cuadrosDeVida(t: Phaser.Textures.Texture): void {
  for (const [id, d] of Object.entries(DIBUJOS)) d.vida?.mueve?.forEach((_, n) => {
    const f = t.frames as unknown as Record<string, Phaser.Textures.Frame>, q = f[`${id}~m${n}`];
    if (q) for (let k = 0; k < ONDAS; k++) t.add(`${id}~m${n}~${k}`, q.sourceIndex, q.cutX + (q.cutWidth / ONDAS) * k, q.cutY, q.cutWidth / ONDAS, q.cutHeight);
  });
}

/** Carga una imagen ya decodificada, para que el primer dibujo no dé un tirón. */
export async function imagen(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    // algunos navegadores rechazan decode() aunque la imagen sirva
    if (!img.complete || !img.naturalWidth) await new Promise<void>((bien, mal) => { img.onload = () => bien(); img.onerror = () => mal(new Error(`No se pudo cargar ${url}`)); });
  }
  return img;
}

const cargas = new Map<string, Promise<void>>();
const puestas = new Set<string>();
export const clave = (id: string, a: Accion) => `${id}:${a}`;

/** Trae la hoja de una animación solo cuando hace falta. */
export function hoja(juego: Phaser.Game, id: string, a: Accion): Promise<void> {
  const k = clave(id, a);
  const datos = DIBUJOS[id]?.anim?.[a];
  if (!datos || juego.textures.exists(k)) return Promise.resolve();
  let p = cargas.get(k);
  if (!p) {
    p = imagen(`recursos/anim/${id}_${a}.webp`).then((img) => {
      if (!juego.textures.exists(k)) juego.textures.addSpriteSheet(k, img, { frameWidth: datos.cuadro[0], frameHeight: datos.cuadro[1] });
      puestas.add(k);
    }).finally(() => cargas.delete(k));
    cargas.set(k, p);
  }
  return p;
}

/** Cambia el dibujo de un sprite a un cuadro concreto y ajusta el punto de apoyo. */
export function ponCuadro(s: Phaser.GameObjects.Image, id: string, a: Accion, fila: number, col: number): boolean {
  const k = clave(id, a);
  const d = DIBUJOS[id]?.anim?.[a];
  if (!d || !s.scene.textures.exists(k)) return false;
  const n = fila * CUADROS + col;
  if (s.texture.key !== k) {
    s.setTexture(k, n);
    s.setOrigin(d.ancla[0] / d.cuadro[0], d.ancla[1] / d.cuadro[1]);
  } else if (Number(s.frame.name) !== n) s.setFrame(n, false, false);
  return true;
}

/** Suelta las animaciones que no están en ninguna escena ni en la lista, para que la memoria no crezca con cada batalla. */
export function soltarHojas(juego: Phaser.Game, seQuedan: Iterable<string>): void {
  const usadas = new Set(seQuedan);
  const mira = (l: unknown[]) => { for (const o of l as { texture?: { key: string }; list?: unknown[] }[]) { if (o.texture) usadas.add(o.texture.key.split(':')[0]); if (Array.isArray(o.list)) mira(o.list); } };
  for (const e of juego.scene.getScenes(false)) mira(e.children?.list ?? []);
  for (const k of [...puestas]) if (!usadas.has(k.split(':')[0])) { puestas.delete(k); if (juego.textures.exists(k)) juego.textures.remove(k); }
}

/** Lo que solo se usa en los duelos. */
const DE_DUELO = new Set(['castillo', 'caballeriza', 'muelle', 'cardumen']);
export const DE_MUROS = /^(empalizada|muro|puerta_[mp])_/;
/** Los edificios de los Resecos van en una lámina aparte; los del duelo, en una por bando, ya con su color. */
export const laminaDe = (id: string) => (id.includes('@') ? `${DE_MUROS.test(id) ? 'muros' : 'duelo'}@${id.split('@')[1][0]}` : DE_MUROS.test(id) ? 'muros' : id.startsWith('r_') ? 'fuerte' : DE_DUELO.has(id) ? 'duelo' : 'mundo');

/** Dibujo quieto de una pieza, apoyado en el centro de su base. */
export function ponPieza(s: Phaser.GameObjects.Image, id: string): void {
  const d = DIBUJOS[id];
  s.setTexture(laminaDe(id), id);
  s.setOrigin(d.ancla[0] / d.tam[0], d.ancla[1] / d.tam[1]);
}
