import { LADO_D } from './duelo_mapa';

const L = LADO_D, N = L * L;
/** para cada radio, hasta dónde llega cada renglón del círculo. Con `m` en 0.5 el medio está en el cruce de cuatro casillas */
const discos = [new Map<number, number[]>(), new Map<number, number[]>()];
function disco(r: number, m: 0 | 0.5): number[] {
  const l = discos[m ? 1 : 0];
  let d = l.get(r);
  if (!d) {
    d = [];
    for (let y = m; y <= r - m; y++) d.push(Math.floor(Math.sqrt(r * r - y * y) - m));
    l.set(r, d);
  }
  return d;
}

export const SIN_VER = 0, VISTA = 1, A_LA_VISTA = 2;

/** Lo que cada aldea descubrió del mapa y lo que tiene a la vista en este momento. */
export class Vista {
  readonly de: [Uint8Array, Uint8Array] = [new Uint8Array(N), new Uint8Array(N)];
  /** cuántas casillas descubrió cada una */
  readonly cuantas: [number, number] = [0, 0];
  /** cambia cada vez que se vuelve a mirar */
  vuelta = 0;

  /** Lo que estaba a la vista pasa a ser solo un recuerdo. */
  empieza(): void {
    this.vuelta++;
    for (const v of this.de) for (let c = 0; c < N; c++) if (v[c] === A_LA_VISTA) v[c] = VISTA;
  }

  /** Alguien del bando `j` mira alrededor de un punto. Los edificios de lado par tienen el medio en un cruce de casillas. */
  mira(j: 0 | 1, x: number, y: number, r: number, cruce = false): void {
    const v = this.de[j], d = disco(r, cruce ? 0.5 : 0), i = Math.floor(x), k = Math.floor(y), m = cruce ? 1 : 0;
    for (let b = 1 - d.length - m; b < d.length; b++) {
      const q = k + b;
      if (q < 0 || q >= L) continue;
      const w = d[b < 0 ? -b - m : b], a1 = Math.min(L - 1, i + w);
      for (let a = Math.max(0, i - w - m), c = q * L + a; a <= a1; a++, c++) { if (!v[c]) this.cuantas[j]++; v[c] = A_LA_VISTA; }
    }
  }
}
