import Phaser from 'phaser';
import { aPantallaX, aPantallaY } from './iso';
import { PISO } from './piso.glsl';
import { Suelo } from './suelo';

export interface Mapa {
  x0: number; y0: number; w: number; h: number;
  /** terreno de una casilla de adentro del mapa */
  tipo(x: number, y: number): string;
  /** 0: abierta, 1: tapada por la niebla */
  niebla(x: number, y: number): number;
  /** ¿lo de afuera es mar, o sigue igual que el borde? */
  mar: boolean;
  /** con mar: tierra que sobresale de la rejilla, para que la costa no sea una línea recta */
  orilla?(x: number, y: number): string | null;
}

const INDICE: Record<string, number> = { pasto_1: 0, pasto_2: 1, pasto_3: 2, tierra: 3, arena: 4, nieve: 5, seco: 6, agua: 7, agua_honda: 8, losa: 9, camino: 10, cultivo: 11, mosaico: 12 };
const TEXTURAS = ['piso-pasto', 'piso-florido', 'piso-tierra', 'piso-arena', 'piso-nieve', 'piso-seco', 'piso-duro'];
/** lugar de cada tierra blanda en la lista de arriba */
const PUESTO: Record<string, number> = { tierra: 2, arena: 3, nieve: 4, seco: 5 };
/** tinte de las casillas sueltas para imitar los suelos que solo existen con el sombreador */
const IMITA: Record<string, number> = { sal: 0xfff2ec, ceniza: 0x8c8482, lava: 0x7a4038 };

export interface OpcionesPiso {
  profundidad?: number;
  velo?: number;
  tinte?: number;
  liviano?: boolean;
  /** cambia el dibujo de una tierra por otro: { nieve: 'sal' } */
  texturas?: Record<string, string>;
  /** de 0 a 1: cuánto laten las grietas encendidas */
  brasa?: number;
  /** por cuánto se multiplica el color del pasto */
  hierba?: [number, number, number];
}
/** muestras de la distancia a la costa por casilla */
const F = 4;
let cuenta = 0;

/** Distancia exacta a la muestra marcada más cercana, al cuadrado (Felzenszwalb y Huttenlocher). */
function distancias(m: Uint8Array, valor: number, W: number, H: number): Float32Array {
  const d = new Float32Array(W * H), INF = 1e9, L = Math.max(W, H);
  for (let i = 0; i < d.length; i++) d[i] = m[i] === valor ? 0 : INF;
  const f = new Float32Array(L), v = new Int32Array(L), z = new Float32Array(L + 1);
  const linea = (o: number, paso: number, n: number) => {
    for (let q = 0; q < n; q++) f[q] = d[o + q * paso];
    let k = 0;
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (k > 0 && s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++;
      v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[o + q * paso] = Math.min(INF, (q - v[k]) ** 2 + f[v[k]]); }
  };
  for (let x = 0; x < W; x++) linea(x, W, H);
  for (let y = 0; y < H; y++) linea(y * W, 1, W);
  return d;
}

/** Desenfoque por promedios, en las dos direcciones. */
function suaviza(a: Float32Array, W: number, H: number, r: number, pasadas: number): void {
  const t = new Float32Array(Math.max(W, H));
  const linea = (o: number, paso: number, n: number) => {
    for (let i = 0; i < n; i++) { let s = 0; for (let k = -r; k <= r; k++) s += a[o + Math.min(n - 1, Math.max(0, i + k)) * paso]; t[i] = s / (2 * r + 1); }
    for (let i = 0; i < n; i++) a[o + i * paso] = t[i];
  };
  for (let p = 0; p < pasadas; p++) { for (let y = 0; y < H; y++) linea(y * W, 1, W); for (let x = 0; x < W; x++) linea(x, W, H); }
}

/**
 * El suelo. Con WebGL lo pinta un sombreador: límites suaves entre tierras, costas con corte, agua que se mueve.
 * Sin WebGL, o si se pide el modo liviano, usa las casillas sueltas.
 */
export class Piso {
  private sombra: Phaser.GameObjects.Shader | null = null;
  private losas: Suelo | null = null;
  private fichas = new Map<number, number>();
  private datos!: Phaser.Textures.CanvasTexture;
  private costa!: Phaser.Textures.CanvasTexture;
  private readonly margen: number;
  private readonly W: number;
  private readonly H: number;
  private readonly claves: string[] = [];
  private vista = [0, 0, 1, 1];
  private ajuste = [0, 0, 0, 0.01];
  private mojado = '';
  private pendiente = false;
  rejilla = 0;

  constructor(private readonly escena: Phaser.Scene, private readonly mapa: Mapa, private readonly op: OpcionesPiso = {}) {
    this.margen = mapa.mar ? 13 : 1;
    this.W = mapa.w + this.margen * 2;
    this.H = mapa.h + this.margen * 2;
    if (escena.renderer.type === Phaser.WEBGL && !op.liviano) this.vivo();
    else this.quieto();
  }

  get esVivo() { return !!this.sombra; }

  private dentro = (x: number, y: number) => x >= this.mapa.x0 && y >= this.mapa.y0 && x < this.mapa.x0 + this.mapa.w && y < this.mapa.y0 + this.mapa.h;

  private tipo(x: number, y: number): string {
    const m = this.mapa;
    if (this.dentro(x, y)) return m.tipo(x, y);
    return m.mar ? m.orilla?.(x, y) ?? 'agua_honda' : m.tipo(Phaser.Math.Clamp(x, m.x0, m.x0 + m.w - 1), Phaser.Math.Clamp(y, m.y0, m.y0 + m.h - 1));
  }

  // ------------------------------------------------------------ con sombreador

  private vivo() {
    const e = this.escena, n = ++cuenta, { W, H } = this, t = e.textures;
    this.claves.push(`piso-datos-${n}`, `piso-costa-${n}`);
    this.datos = t.createCanvas(this.claves[0], W, H)!;
    this.costa = t.createCanvas(this.claves[1], W * F, H * F)!;
    this.pintarDatos();
    this.pintarCosta();
    this.datos.setFilter(Phaser.Textures.FilterMode.NEAREST);
    const tinte = Phaser.Display.Color.IntegerToRGB(this.op.tinte ?? 0xffffff);
    const nombres = ['uDatos', 'uCosta', 'uRuido', 'uPasto', 'uFlorido', 'uTierra', 'uArena', 'uNieve', 'uSeco', 'uDuro'];
    const iniciales: Record<string, unknown> = { uMapa: [this.mapa.x0 - this.margen, this.mapa.y0 - this.margen, W, H], uTinte: [tinte.r / 255, tinte.g / 255, tinte.b / 255], uVista: this.vista, uAjuste: this.ajuste, uBrasa: this.op.brasa ?? 0, uHierba: this.op.hierba ?? [1, 1, 1] };
    const texturas = [...TEXTURAS];
    for (const [t, otra] of Object.entries(this.op.texturas ?? {})) if (e.textures.exists(`piso-${otra}`)) texturas[PUESTO[t]] = `piso-${otra}`;
    nombres.forEach((q, i) => { iniciales[q] = i; });
    this.sombra = e.add.shader({
      name: 'Piso', shaderName: 'Piso', fragmentSource: PISO, initialUniforms: iniciales,
      setupUniforms: (pon: (n: string, v: unknown) => void) => { pon('uVista', this.vista); pon('uAjuste', this.ajuste); },
    } as unknown as Phaser.Types.GameObjects.Shader.ShaderQuadConfig, 0, 0, 100, 100, [...this.claves, 'piso-ruido', ...texturas]).setOrigin(0).setDepth(this.op.profundidad ?? -1000);
    this.ajuste[2] = this.op.velo ?? 0;
  }

  private pintarDatos() {
    const { W, H, margen: M, mapa } = this, img = this.datos.context.createImageData(W, H), d = img.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = i - M + mapa.x0, y = j - M + mapa.y0, k = (j * W + i) * 4;
      d[k] = (INDICE[this.tipo(x, y)] ?? 0) * 16 + 8;
      d[k + 1] = Math.round(mapa.niebla(Phaser.Math.Clamp(x, mapa.x0, mapa.x0 + mapa.w - 1), Phaser.Math.Clamp(y, mapa.y0, mapa.y0 + mapa.h - 1)) * 255);
      d[k + 3] = 255;
    }
    this.datos.context.putImageData(img, 0, 0);
    this.datos.refresh();
  }

  /** R: distancia a la orilla de cerca (tierra positiva). G: de lejos, mar adentro. B: cuánto tiene de playa. */
  private pintarCosta() {
    const { W, H, margen: M, mapa } = this, w = W * F, h = H * F, n = w * h;
    const tierra = new Float32Array(n), arena = new Float32Array(n);
    let firma = '';
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const t = this.tipo(i - M + mapa.x0, j - M + mapa.y0), seco = t.startsWith('agua') ? 0 : 1, a = t === 'arena' ? 1 : 0;
      firma += seco + a;
      if (seco) for (let b = 0; b < F; b++) for (let c = 0; c < F; c++) { const k = (j * F + b) * w + i * F + c; tierra[k] = 1; arena[k] = a; }
    }
    if (firma === this.mojado) return;
    this.mojado = firma;
    const lisa = Float32Array.from(tierra);
    suaviza(lisa, w, h, 1, 3);      // redondea las esquinas sin comerse un charco de una casilla
    const m = new Uint8Array(n);
    for (let k = 0; k < n; k++) m[k] = lisa[k] > 0.5 ? 1 : 0;
    const aAgua = distancias(m, 0, w, h), aTierra = distancias(m, 1, w, h), d = new Float32Array(n);
    for (let k = 0; k < n; k++) d[k] = m[k] ? Math.sqrt(aAgua[k]) - 0.5 : 0.5 - Math.sqrt(aTierra[k]);
    suaviza(d, w, h, 1, 2);
    // un promedio de cerca más otro muy ancho: así el tipo de costa no cambia de golpe mar adentro
    const lejosT = Float32Array.from(tierra), lejosA = Float32Array.from(arena);
    suaviza(tierra, w, h, 3, 3);
    suaviza(arena, w, h, 3, 3);
    suaviza(lejosT, w, h, 17, 3);
    suaviza(lejosA, w, h, 17, 3);
    for (let k = 0; k < n; k++) { tierra[k] += lejosT[k] * 0.004 + 1e-7; arena[k] += lejosA[k] * 0.004; }
    const img = this.costa.context.createImageData(w, h), q = img.data;
    for (let k = 0; k < n; k++) {
      const v = d[k] / F;
      q[k * 4] = Math.round(Phaser.Math.Clamp(128 + (v / 5) * 255, 0, 255));
      q[k * 4 + 1] = Math.round(Phaser.Math.Clamp((-v / 12) * 255, 0, 255));
      q[k * 4 + 2] = Math.round((255 * arena[k]) / tierra[k]);
      q[k * 4 + 3] = 255;
    }
    this.costa.context.putImageData(img, 0, 0);
    this.costa.refresh();
  }

  // ------------------------------------------------------------ con casillas sueltas

  private quieto() {
    const { mapa: m, margen: M } = this, L = new Suelo(this.escena, this.W * this.H + (m.w + m.h) * 2, this.op.profundidad ?? -1000);
    this.losas = L;
    const x1 = m.x0 + m.w, y1 = m.y0 + m.h, base = this.op.velo ? 0xe6d6bc : 0xffffff, velo = (t: string) => IMITA[this.op.texturas?.[t] ?? ''] ?? (this.op.hierba && t.startsWith('pasto') ? this.seca : base);
    const mojada = (x: number, y: number) => this.tipo(x, y).startsWith('agua');
    const filas = (f: (x: number, y: number) => void) => { for (let s = m.x0 - M - y1 - M; s <= x1 + M - m.y0 + M; s++) for (let y = m.y0 - M; y < y1 + M; y++) { const x = s + y; if (x >= m.x0 - M && x < x1 + M) f(x, y); } };
    filas((x, y) => {
      if (this.dentro(x, y)) return;
      if (!m.mar) { L.pon(this.tipo(x, y), x, y, velo(this.tipo(x, y))); return; }
      const dx = Math.max(0, m.x0 - x, x - x1 + 1), dy = Math.max(0, m.y0 - y, y - y1 + 1), lejos = Math.hypot(dx, dy);
      const costa = !mojada(Phaser.Math.Clamp(x, m.x0, x1 - 1), Phaser.Math.Clamp(y, m.y0, y1 - 1));
      if (lejos < M) L.pon(costa && lejos + Math.sin(x * 1.7 + y) * 0.5 < 2 ? 'agua' : 'agua_honda', x, y, 0xffffff, Math.min(1, (M - lejos) / 5));
    });
    if (m.mar) {
      // el corte de tierra que se ve en las dos orillas de adelante
      const canto: [number, number][] = [];
      for (let i = 0; i < m.w; i++) canto.push([m.x0 + i, m.y0]);
      for (let i = 0; i < m.h; i++) canto.push([x1 - 1, m.y0 + i]);
      canto.sort((a, b) => a[0] - a[1] - b[0] + b[1]);
      for (const [x, y] of canto) if (!mojada(x, y)) { const t = this.tipo(x, y); L.pon(t === 'arena' || t === 'seco' ? 'bloque_arena' : t === 'nieve' ? 'bloque_nieve' : 'bloque_pasto', x, y, this.tinte(x, y)); }
    }
    filas((x, y) => { if (this.dentro(x, y)) this.fichas.set((y - m.y0) * m.w + x - m.x0, L.pon(this.tipo(x, y), x, y, m.mar && !this.op.hierba ? this.tinte(x, y) : velo(this.tipo(x, y)))); });
  }

  /** El color del pasto para las casillas sueltas, que solo pueden oscurecerse. */
  private get seca(): number { const q = this.op.hierba!, m = Math.max(...q), [r, g, b] = q.map((v) => Math.round((v / m) * 255)); return (r << 16) | (g << 8) | b; }

  private tinte(x: number, y: number): number {
    return this.mapa.niebla(x, y) > 0.5 ? this.op.tinte ?? 0xffffff : 0xffffff;
  }

  // ------------------------------------------------------------ para la escena

  /** Avisa que cambiaron una o más casillas; el dibujo se rehace una sola vez por cuadro. */
  cambia(x: number, y: number): void {
    if (this.losas) this.losas.cambia(this.fichas.get((y - this.mapa.y0) * this.mapa.w + x - this.mapa.x0)!, this.tipo(x, y), x, y, this.tinte(x, y));
    else this.pendiente = true;
  }

  /** Acomoda el rectángulo a la cámara. */
  actualizar(dt: number): void {
    if (!this.sombra) return;
    if (this.pendiente) { this.pendiente = false; this.pintarDatos(); this.pintarCosta(); }
    const c = this.escena.cameras.main, w = c.width / c.zoom + 8, h = c.height / c.zoom + 8;
    const x = c.scrollX + c.width / 2 - w / 2, y = c.scrollY + c.height / 2 - h / 2;
    this.vista[0] = x; this.vista[1] = y; this.vista[2] = w; this.vista[3] = h;
    this.ajuste[0] = (this.ajuste[0] + dt / 1000) % 3600;
    this.ajuste[1] += (this.rejilla - this.ajuste[1]) * Math.min(1, dt / 120);
    if (this.ajuste[1] < 0.004) this.ajuste[1] = 0;
    this.ajuste[3] = 1 / 71 / c.zoom;
    this.sombra.setPosition(x, y).setScale(w / 100, h / 100);
  }

  destruir(): void {
    this.sombra?.destroy();
    this.losas?.destruir();
    for (const k of this.claves) this.escena.textures.remove(k);
  }
}

/** Dónde queda en la pantalla el centro de una casilla. */
export const centroCasilla = (x: number, y: number) => ({ x: aPantallaX(x + 0.5, y + 0.5), y: aPantallaY(x + 0.5, y + 0.5) });
