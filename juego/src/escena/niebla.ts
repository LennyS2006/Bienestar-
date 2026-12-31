import Phaser from 'phaser';
import { LADO_D } from '../nucleo/duelo_mapa';
import { A_LA_VISTA, SIN_VER, type Vista } from '../nucleo/duelo_vista';
import { MEDIO_ALTO, MEDIO_ANCHO, aCasillaX, aCasillaY } from './iso';

const L = LADO_D, N = L * L;
/** Lo que tarda en correrse la niebla, en milisegundos. */
const TARDA = 260;

const NIEBLA = /* glsl */ `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
uniform sampler2D uDatos, uRuido;
uniform vec4 uVista;    // x, y, ancho y alto de lo que se ve, en píxeles del mundo
uniform vec2 uModo;     // tiempo y casillas por lado

vec2 celda(vec2 s) { return vec2(s.x / 64.0 + s.y / 32.0, s.x / 64.0 - s.y / 32.0) * 0.5; }
vec2 una(vec2 p) { return texture2D(uDatos, vec2(p.x, 1.0 - p.y)).rg; }
// cuatro muestras alcanzan para una curva suave: con una sola se verían los rombos de las casillas
vec2 dato(vec2 c) {
  vec2 p = c - 0.5, i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, a = (i - 0.5 + w1 / g0) / uModo.y, b = (i + 1.5 + w3 / g1) / uModo.y;
  return (una(a) * g0.x + una(vec2(b.x, a.y)) * g1.x) * g0.y + (una(vec2(a.x, b.y)) * g0.x + una(b) * g1.x) * g1.y;
}
void main() {
  vec2 s = vec2(uVista.x + outTexCoord.x * uVista.z, uVista.y + (1.0 - outTexCoord.y) * uVista.w);
  vec2 p = celda(s);
  vec3 n = texture2D(uRuido, p * 0.055 + uModo.x * vec2(0.0016, -0.0011)).rgb;
  vec2 v = dato(p + (n.rg - 0.5) * 1.3);
  // lo de afuera del mapa nunca se descubre
  vec2 borde = min(p, uModo.y - p);
  v.x *= smoothstep(-0.35, 0.55, min(borde.x, borde.y) + (n.g - 0.5) * 0.7);
  float tapa = 1.0 - smoothstep(0.32, 0.74, v.x), lejos = 0.40 * (1.0 - smoothstep(0.22, 0.78, v.y));
  float nube = smoothstep(0.30, 0.74, n.r) * 0.6 + smoothstep(0.4, 0.8, texture2D(uRuido, p * 0.021 - uModo.x * vec2(0.0011, 0.0007)).g) * 0.4;
  vec3 c = mix(vec3(0.050, 0.043, 0.062), vec3(0.118, 0.100, 0.128), nube) * tapa + vec3(0.055, 0.050, 0.095) * (1.0 - tapa);
  float a = max(tapa, lejos);
  gl_FragColor = vec4(c * a, a);
}
`;

/** Lo que todavía no se descubrió queda negro; lo que se descubrió pero nadie está mirando, en penumbra. */
export class Niebla {
  private readonly datos: Phaser.Textures.CanvasTexture;
  private readonly foto: ImageData;
  private readonly clave: string;
  private sombra: Phaser.GameObjects.Shader | null = null;
  private lamina: Phaser.GameObjects.Image | null = null;
  /** de 0 a 1: cuánto se conoce y cuánto se ve cada casilla, ahora y adonde va */
  private readonly ahora = new Float32Array(N * 2);
  private readonly meta = new Float32Array(N * 2);
  private vista = [0, 0, 1, 1];
  private modo = [0, L];
  private vuelta = -1;
  private quieta = false;
  private abierta = false;
  private static n = 0;

  constructor(private readonly escena: Phaser.Scene, private readonly v: Vista, private readonly yo: 0 | 1, prof: number) {
    this.clave = `niebla-${++Niebla.n}`;
    if (escena.renderer.type === Phaser.WEBGL) {
      this.datos = escena.textures.createCanvas(this.clave, L, L)!;
      this.foto = this.datos.context.createImageData(L, L);
      this.sombra = escena.add.shader({
        name: 'Niebla', shaderName: 'Niebla', fragmentSource: NIEBLA, initialUniforms: { uDatos: 0, uRuido: 1, uVista: this.vista, uModo: this.modo },
        setupUniforms: (pon: (n: string, v: unknown) => void) => { pon('uVista', this.vista); pon('uModo', this.modo); },
      } as unknown as Phaser.Types.GameObjects.Shader.ShaderQuadConfig, 0, 0, 100, 100, [this.clave, 'piso-ruido']).setOrigin(0).setDepth(prof);
    } else {
      // sin WebGL: el rombo entero dibujado chico y estirado
      this.datos = escena.textures.createCanvas(this.clave, 288, 144)!;
      this.foto = this.datos.context.createImageData(288, 144);
      this.lamina = escena.add.image(L * MEDIO_ANCHO, 0, this.clave).setDepth(prof).setDisplaySize(L * MEDIO_ANCHO * 2 * 1.25, L * MEDIO_ALTO * 2 * 1.25);
    }
    this.mira();
    this.ahora.set(this.meta);
    this.pinta();
  }

  /** Al terminar se ve todo. */
  revela(): void { this.abierta = true; this.vuelta = -1; }

  private mira(): void {
    if (this.vuelta === this.v.vuelta) return;
    this.vuelta = this.v.vuelta;
    this.quieta = false;
    const { meta, abierta } = this, v = this.v.de[this.yo];
    for (let c = 0; c < N; c++) { meta[c * 2] = abierta || v[c] !== SIN_VER ? 1 : 0; meta[c * 2 + 1] = abierta || v[c] === A_LA_VISTA ? 1 : 0; }
  }

  private pinta(): void {
    const { ahora, foto } = this, d = foto.data;
    if (this.sombra) for (let c = 0; c < N; c++) { d[c * 4] = ahora[c * 2] * 255; d[c * 4 + 1] = ahora[c * 2 + 1] * 255; d[c * 4 + 3] = 255; }
    else for (let j = 0; j < foto.height; j++) for (let i = 0; i < foto.width; i++) {
      const sx = L * MEDIO_ANCHO * (1 + ((i + 0.5) / foto.width - 0.5) * 2.5), sy = L * MEDIO_ALTO * ((j + 0.5) / foto.height - 0.5) * 2.5, x = Math.floor(aCasillaX(sx, sy)), y = Math.floor(aCasillaY(sx, sy)), k = (j * foto.width + i) * 4, c = y * L + x;
      const sabe = x >= 0 && y >= 0 && x < L && y < L ? ahora[c * 2] : 0, ve = sabe ? ahora[c * 2 + 1] : 0;
      d[k] = 18; d[k + 1] = 15; d[k + 2] = 21; d[k + 3] = 255 * Math.max(1 - sabe, 0.4 * (1 - ve));
    }
    this.datos.context.putImageData(foto, 0, 0);
    this.datos.refresh();
  }

  actualizar(dt: number): void {
    this.mira();
    if (!this.quieta) {
      const { ahora, meta } = this, k = 1 - Math.exp(-dt / TARDA);
      let falta = 0;
      for (let i = 0; i < ahora.length; i++) { const q = meta[i] - ahora[i]; if (q === 0) continue; if (q < 0.01 && q > -0.01) ahora[i] = meta[i]; else { ahora[i] += q * k; falta++; } }
      this.quieta = !falta;
      if (this.sombra || this.quieta || this.modo[0] === 0) this.pinta();
    }
    this.modo[0] = (this.modo[0] + dt / 1000) % 3600;
    if (!this.sombra) return;
    const c = this.escena.cameras.main, w = c.width / c.zoom + 8, h = c.height / c.zoom + 8, x = c.scrollX + c.width / 2 - w / 2, y = c.scrollY + c.height / 2 - h / 2;
    this.vista[0] = x; this.vista[1] = y; this.vista[2] = w; this.vista[3] = h;
    this.sombra.setPosition(x, y).setScale(w / 100, h / 100);
  }

  destruir(): void {
    this.sombra?.destroy();
    this.lamina?.destroy();
    this.escena.textures.remove(this.clave);
  }
}
