import Phaser from 'phaser';
import recursos from '../datos/recursos.json';
import mundo from '../datos/mundo.json';
import suelo from '../datos/suelo.json';
import luces from '../datos/luces.json';
import { cuadrosDeVida, imagen } from './hojas';

export const PALETA = { barro: 0xa84a27, barroHondo: 0x7a3118, crema: 0xfbf1de, verde: 0x1f8a83, mostaza: 0xe8a82e, noche: 0x2b1a14, mar: 0x3f93cf, rojo: 0xc8372d };
const ICONOS = ['i_vuelo', 'i_corona', 'i_moneda', 'i_madera', 'i_piedra', 'i_comida', 'i_barro', 'i_brasa', 'i_humo', 'i_estrella', 'i_corazon', 'i_poblacion', 'i_reloj', 'i_cofre', 'i_ataque', 'i_defensa', 'i_construir', 'i_huevo', 'i_flecha', 'i_olla', 'i_fuego'];

type Lienzo = CanvasRenderingContext2D;
/** Hace una textura dibujando en un lienzo. */
function lienzo(juego: Phaser.Game, k: string, w: number, h: number, pinta: (c: Lienzo) => void): Phaser.Textures.CanvasTexture {
  const t = juego.textures.createCanvas(k, w, h)!;
  pinta(t.context);
  t.refresh();
  return t;
}

function degradado(c: Lienzo, r: number, paradas: [number, string][]) {
  const g = c.createRadialGradient(r, r, 0, r, r, r);
  for (const [p, col] of paradas) g.addColorStop(p, col);
  c.fillStyle = g;
  c.fillRect(0, 0, r * 2, r * 2);
}

const PISO = ['pasto', 'florido', 'tierra', 'arena', 'nieve', 'seco', 'duro', 'ruido'];

/** Trae las láminas principales. `avance` recibe de 0 a 1. */
export async function cargarLaminas(juego: Phaser.Game, avance: (n: number) => void): Promise<void> {
  const paginas = { mundo, suelo, luces } as unknown as Record<string, { textures: { image: string; frames: unknown[] }[] }>;
  const urls = [...Object.values(paginas).flatMap((a) => a.textures.map((t) => t.image)), 'interfaz.webp', ...PISO.map((t) => `piso-${t}.webp`)];
  let n = 0;
  const traidas = new Map<string, HTMLImageElement>();
  await Promise.all(urls.map(async (u) => { traidas.set(u, await imagen(`recursos/${u}`)); avance(++n / (urls.length + 1)); }));
  for (const [k, a] of Object.entries(paginas)) juego.textures.addAtlasJSONArray(k, a.textures.map((t) => traidas.get(t.image)!) as unknown as HTMLImageElement, a.textures.map((t) => ({ frames: t.frames })));
  for (const t of PISO) juego.textures.addImage(`piso-${t}`, traidas.get(`piso-${t}.webp`)!);
  juego.textures.get('piso-duro').setFilter(Phaser.Textures.FilterMode.LINEAR);      // sin versiones reducidas
  cuadrosDeVida(juego.textures.get('mundo'));
  const i = traidas.get('interfaz.webp')!;
  await document.fonts.load('700 40px Grandstander').catch(() => []);
  fabricar(juego, i);
  avance(1);
}

/** Trae los suelos que solo usan algunas regiones. */
export async function cargarSuelos(juego: Phaser.Game, nombres: string[]): Promise<void> {
  await Promise.all([...new Set(nombres)].filter((n) => !juego.textures.exists(`piso-${n}`)).map(async (n) => {
    const img = await imagen(`recursos/piso-${n}.webp`);
    if (!juego.textures.exists(`piso-${n}`)) juego.textures.addImage(`piso-${n}`, img);
  }));
}

/** Trae los edificios de los Resecos: solo hacen falta para asaltar. */
export async function cargarFuerte(juego: Phaser.Game): Promise<void> {
  if (juego.textures.exists('fuerte')) return;
  const { default: a } = (await import('../datos/fuerte.json')) as unknown as { default: { textures: { image: string; frames: unknown[] }[] } };
  const imgs = await Promise.all(a.textures.map((t) => imagen(`recursos/${t.image}`)));
  if (juego.textures.exists('fuerte')) return;
  juego.textures.addAtlasJSONArray('fuerte', imgs as unknown as HTMLImageElement, a.textures.map((t) => ({ frames: t.frames })));
  cuadrosDeVida(juego.textures.get('fuerte'));
}

/** Texturas pequeñas que no vale la pena guardar como archivo. */
function fabricar(juego: Phaser.Game, lamina: HTMLImageElement): void {
  const pz = recursos.interfaz.piezas as Record<string, number[]>;
  const icono = (c: Lienzo, id: string, cx: number, cy: number, lado: number) => {
    const [x, y, w, h] = pz[id];
    const k = lado / Math.max(w, h);
    c.drawImage(lamina, x, y, w, h, cx - (w * k) / 2, cy - (h * k) / 2, w * k, h * k);
  };

  // iconos sueltos y burbujas con icono dentro
  const L = 96;
  const t = lienzo(juego, 'iconos', L * ICONOS.length, L, (c) => ICONOS.forEach((id, k) => icono(c, id, k * L + L / 2, L / 2, 88)));
  ICONOS.forEach((id, k) => t.add(id, 0, k * L, 0, L, L));
  const B = 112, HB = 128;
  const b = lienzo(juego, 'burbujas', B * ICONOS.length, HB, (c) => ICONOS.forEach((id, k) => {
    const cx = k * B + B / 2, cy = 52;
    c.save();
    c.shadowColor = 'rgba(43,26,20,.35)';
    c.shadowBlur = 8;
    c.shadowOffsetY = 4;
    c.fillStyle = '#fbf1de';
    c.beginPath();
    c.arc(cx, cy, 44, Math.PI * 0.62, Math.PI * 2.38);
    c.lineTo(cx, 118);
    c.closePath();
    c.fill();
    c.restore();
    c.lineWidth = 5;
    c.strokeStyle = '#a84a27';
    c.beginPath();
    c.arc(cx, cy, 44, Math.PI * 0.62, Math.PI * 2.38);
    c.lineTo(cx, 118);
    c.closePath();
    c.stroke();
    icono(c, id, cx, cy, 60);
  }));
  ICONOS.forEach((id, k) => b.add(id, 0, k * B, 0, B, HB));

  lienzo(juego, 'punto', 64, 64, (c) => degradado(c, 32, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]));
  lienzo(juego, 'bola', 32, 32, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(16, 16, 14, 0, 7); c.fill(); });
  lienzo(juego, 'tiesto', 24, 24, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(3, 6); c.lineTo(18, 2); c.lineTo(22, 15); c.lineTo(9, 22); c.closePath(); c.fill(); });
  // una bocanada de humo: varias bolas blandas juntas
  lienzo(juego, 'bocanada', 128, 128, (c) => { for (const [x, y, r] of [[64, 66, 40], [44, 58, 26], [84, 56, 27], [58, 84, 26], [82, 80, 24]]) { c.save(); c.translate(x - r, y - r); degradado(c, r, [[0, 'rgba(255,255,255,.62)'], [0.6, 'rgba(255,255,255,.34)'], [1, 'rgba(255,255,255,0)']]); c.restore(); } });
  lienzo(juego, 'gota', 8, 72, (c) => { const g = c.createLinearGradient(0, 0, 0, 72); g.addColorStop(0, 'rgba(225,242,255,0)'); g.addColorStop(1, 'rgba(225,242,255,1)'); c.fillStyle = g; c.fillRect(2, 0, 4, 72); });
  lienzo(juego, 'hoja', 40, 24, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(2, 12); c.quadraticCurveTo(18, -4, 38, 12); c.quadraticCurveTo(18, 28, 2, 12); c.fill(); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2; c.beginPath(); c.moveTo(4, 12); c.lineTo(34, 12); c.stroke(); });
  lienzo(juego, 'arcoiris', 1024, 520, (c) => { const g = c.createRadialGradient(512, 520, 400, 512, 520, 508); ['rgba(150,90,220,0)', 'rgba(150,90,220,.7)', 'rgba(80,140,240,.75)', 'rgba(80,200,140,.75)', 'rgba(250,230,90,.8)', 'rgba(250,160,70,.8)', 'rgba(235,80,70,.7)', 'rgba(235,80,70,0)'].forEach((q, i) => g.addColorStop(i / 7, q)); c.fillStyle = g; c.fillRect(0, 0, 1024, 520); const f = c.createLinearGradient(0, 300, 0, 520); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = f; c.fillRect(0, 300, 1024, 220); });
  // un pájaro visto de costado, con las alas arriba, al medio y abajo
  const ave = lienzo(juego, 'pajaro', 192, 64, (c) => [-20, -4, 14].forEach((a, i) => {
    c.save(); c.translate(i * 64 + 32, 34); c.lineJoin = 'round';
    c.fillStyle = '#f7efe2'; c.beginPath(); c.moveTo(-24, -3); c.quadraticCurveTo(-6, -8, 12, -6); c.quadraticCurveTo(24, -6, 26, 0); c.quadraticCurveTo(12, 9, -8, 5); c.closePath(); c.fill();
    c.fillStyle = '#e8892e'; c.beginPath(); c.moveTo(25, -3); c.lineTo(31, 1); c.lineTo(24, 2); c.fill();
    c.fillStyle = '#d9cbb8'; c.beginPath(); c.moveTo(8, -3); c.lineTo(-4, a); c.lineTo(-14, a * 0.92); c.lineTo(-8, 0); c.closePath(); c.fill();
    c.fillStyle = '#5a4336'; c.beginPath(); c.moveTo(-4, a); c.lineTo(-14, a * 0.92); c.lineTo(-10, a * 0.55); c.closePath(); c.fill();
    c.restore();
  }));
  [0, 1, 2].forEach((k) => ave.add(String(k), 0, k * 64, 0, 64, 64));
  lienzo(juego, 'mariposa', 40, 36, (c) => { c.fillStyle = '#fff'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(20 + d * 9, 12, 9, 11, d * 0.5, 0, 7); c.ellipse(20 + d * 7, 25, 6, 8, -d * 0.4, 0, 7); c.fill(); } c.fillStyle = 'rgba(0,0,0,.35)'; for (const d of [-1, 1]) { c.beginPath(); c.arc(20 + d * 11, 10, 3, 0, 7); c.fill(); } c.fillStyle = '#3a2418'; c.fillRect(18.5, 6, 3, 24); });
  lienzo(juego, 'pez', 56, 30, (c) => { const g = c.createLinearGradient(0, 4, 0, 26); g.addColorStop(0, '#e8892e'); g.addColorStop(1, '#ffe0b0'); c.fillStyle = g; c.beginPath(); c.moveTo(54, 15); c.quadraticCurveTo(34, -2, 14, 13); c.lineTo(2, 4); c.lineTo(5, 15); c.lineTo(2, 26); c.lineTo(14, 17); c.quadraticCurveTo(34, 32, 54, 15); c.fill(); c.fillStyle = '#2b1a14'; c.beginPath(); c.arc(44, 13, 2.4, 0, 7); c.fill(); });
  lienzo(juego, 'nube', 512, 256, (c) => { c.scale(2, 1); degradado(c, 128, [[0, 'rgba(20,40,60,.55)'], [0.5, 'rgba(20,40,60,.32)'], [1, 'rgba(20,40,60,0)']]); });
  lienzo(juego, 'anillo', 256, 128, (c) => { c.scale(1, 0.5); c.lineWidth = 12; c.strokeStyle = '#fff'; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.stroke(); c.globalAlpha = 0.25; c.fillStyle = '#fff'; c.fill(); });
  lienzo(juego, 'destello', 128, 128, (c) => { c.translate(64, 64); c.fillStyle = '#fff'; for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(0, -60); c.quadraticCurveTo(5, -5, 60, 0); c.quadraticCurveTo(5, 5, 0, 60); c.quadraticCurveTo(-5, 5, -60, 0); c.quadraticCurveTo(-5, -5, 0, -60); c.fill(); c.rotate(Math.PI / 4); c.scale(0.5, 0.5); } });
  lienzo(juego, 'rombo', 132, 68, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(2, 34); c.lineTo(66, 2); c.lineTo(130, 34); c.lineTo(66, 66); c.closePath(); c.globalAlpha = 0.45; c.fill(); c.globalAlpha = 1; c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); });
  lienzo(juego, 'flecha_guia', 96, 110, (c) => {
    c.lineJoin = 'round'; c.lineWidth = 10; c.strokeStyle = '#7a3118'; c.fillStyle = '#e8a82e';
    c.beginPath(); c.moveTo(48, 102); c.lineTo(88, 58); c.lineTo(64, 58); c.lineTo(64, 10); c.lineTo(32, 10); c.lineTo(32, 58); c.lineTo(8, 58); c.closePath(); c.stroke(); c.fill();
  });
  // una grieta en el suelo: borde oscuro y brasa adentro
  lienzo(juego, 'grieta', 300, 160, (c) => {
    const puntas = 13;
    const traza = (k: number) => {
      c.beginPath();
      for (let i = 0; i < puntas * 2; i++) {
        const a = (i / (puntas * 2)) * Math.PI * 2;
        const r = (i % 2 ? 0.42 + 0.12 * Math.sin(i * 7.3) : 0.8 + 0.2 * Math.sin(i * 3.7)) * k;
        c[i ? 'lineTo' : 'moveTo'](150 + Math.cos(a) * 140 * r, 80 + Math.sin(a) * 68 * r);
      }
      c.closePath();
    };
    c.lineJoin = 'round';
    traza(1); c.fillStyle = '#3a1c10'; c.fill();
    traza(0.8); c.fillStyle = '#c2461a'; c.fill();
    traza(0.58); c.fillStyle = '#ffb03a'; c.fill();
    traza(0.3); c.fillStyle = '#fff0b8'; c.fill();
  });

  // cifras para el daño y las cosechas, con el ancho propio de cada una
  lienzo(juego, 'cifras', ANCHO_CIFRA * CIFRAS.length, 48, (c) => {
    c.font = '700 44px Grandstander, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 9;
    [...CIFRAS].forEach((l, i) => {
      avances[l] = c.measureText(l).width;
      const x = i * ANCHO_CIFRA + BORDE;
      c.strokeStyle = '#2b1a14'; c.strokeText(l, x, 27);
      c.fillStyle = '#fff'; c.fillText(l, x, 27);
    });
  });
}

const CIFRAS = '0123456789+-', ANCHO_CIFRA = 40, BORDE = 6;
const avances: Record<string, number> = {};

/** Deja lista la fuente de cifras para los textos de una escena. */
export function fuenteCifras(escena: Phaser.Scene): void {
  if (escena.cache.bitmapFont.exists('cifras')) return;
  const f = Phaser.GameObjects.RetroFont.Parse(escena, { image: 'cifras', width: ANCHO_CIFRA, height: 48, chars: CIFRAS, charsPerRow: CIFRAS.length, 'offset.x': 0, 'offset.y': 0, 'spacing.x': 0, 'spacing.y': 0, lineSpacing: 0 } as unknown as Phaser.Types.GameObjects.BitmapText.RetroFontConfig) as unknown as { data: { chars: Record<number, { xOffset: number; xAdvance: number }> } };
  for (const l of CIFRAS) Object.assign(f.data.chars[l.charCodeAt(0)], { xOffset: -BORDE, xAdvance: avances[l] });
  escena.cache.bitmapFont.add('cifras', f);
}
