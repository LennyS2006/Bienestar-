import Phaser from 'phaser';
import recursos from '../datos/recursos.json';
import mundo from '../datos/mundo.json';
import suelo from '../datos/suelo.json';
import { imagen } from './hojas';

export const PALETA = { barro: 0xa84a27, barroHondo: 0x7a3118, crema: 0xfbf1de, verde: 0x1f8a83, mostaza: 0xe8a82e, noche: 0x2b1a14, mar: 0x3f93cf, rojo: 0xc8372d };
const ICONOS = ['i_moneda', 'i_madera', 'i_piedra', 'i_comida', 'i_barro', 'i_brasa', 'i_humo', 'i_estrella', 'i_corazon', 'i_poblacion', 'i_reloj', 'i_cofre', 'i_ataque', 'i_defensa', 'i_construir', 'i_huevo', 'i_flecha', 'i_olla', 'i_fuego'];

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

/** Trae las láminas principales. `avance` recibe de 0 a 1. */
export async function cargarLaminas(juego: Phaser.Game, avance: (n: number) => void): Promise<void> {
  let n = 0;
  const trae = async (url: string) => { const i = await imagen(url); avance(++n / 4); return i; };
  const [m, s, i] = await Promise.all([trae('recursos/mundo-0.webp'), trae('recursos/suelo-0.webp'), trae('recursos/interfaz.webp')]);
  juego.textures.addAtlasJSONArray('mundo', m, mundo);
  juego.textures.addAtlasJSONArray('suelo', s, suelo);
  await document.fonts.load('700 40px Grandstander').catch(() => []);
  fabricar(juego, i);
  avance(1);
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
  lienzo(juego, 'nube', 512, 256, (c) => { c.scale(2, 1); degradado(c, 128, [[0, 'rgba(20,40,60,.55)'], [0.5, 'rgba(20,40,60,.32)'], [1, 'rgba(20,40,60,0)']]); });
  lienzo(juego, 'anillo', 256, 128, (c) => { c.scale(1, 0.5); c.lineWidth = 12; c.strokeStyle = '#fff'; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.stroke(); c.globalAlpha = 0.25; c.fillStyle = '#fff'; c.fill(); });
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
