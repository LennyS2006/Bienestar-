import { MAPAS_D, MAPA_IDS, NODOS, type MapaId, type NodoId } from '../datos/duelo';
import { azar } from './util';

/** casillas de cada lado del mapa del duelo */
export const LADO_D = 64;
/** Dónde queda el medio de cada Gran Tinaja: una es el reflejo de la otra. */
export const CENTROS_D: [number, number][] = [[16, 16], [LADO_D - 16, LADO_D - 16]];

/** Algo que se puede juntar. Ocupa una casilla. */
export interface NodoMapa { t: NodoId; x: number; y: number; queda: number; /** qué dibujo le toca */ dib: number }

type P = [number, number];
const L = LADO_D, N = L * L, M = L / 2, VECINAS: P[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** Distancia de un punto a un segmento. */
function aTramo(x: number, y: number, a: P, b: P): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
  const u = x - a[0] - dx * k, v = y - a[1] - dy * k;
  return Math.sqrt(u * u + v * v);
}
const aLinea = (x: number, y: number, l: P[]): number => { let d = Infinity; for (let i = 0; i + 1 < l.length; i++) d = Math.min(d, aTramo(x, y, l[i], l[i + 1])); return d; };
const lejos = (x: number, y: number, a: number, b: number) => Math.sqrt((x - a) * (x - a) + (y - b) * (y - b));

const SECOS = MAPA_IDS.filter((m) => !MAPAS_D[m].agua), MOJADOS = MAPA_IDS.filter((m) => MAPAS_D[m].agua);
/** Qué mapa le toca a una semilla. La mitad de las veces tiene agua. */
export function mapaDe(semilla: number): MapaId {
  const r = azar(semilla ^ 0x5bd1e995), l = r() < 0.5 ? SECOS : MOJADOS;
  return l[Math.floor(r() * l.length)];
}
/** La primera semilla, desde una, que da un mapa como el que se pide. */
export function semillaPara(quiere: (m: MapaId) => boolean, desde: number): number {
  for (let i = 0; i < 400; i++) { const s = (desde + i * 7919) >>> 0; if (quiere(mapaDe(s))) return s; }
  return desde;
}

/**
 * El lugar donde se juega un duelo. Las dos mitades son iguales, giradas: nadie sale con ventaja.
 * Con la misma semilla da siempre el mismo lugar, en cualquier teléfono: por eso acá no se usan senos ni potencias.
 */
export class MapaDuelo {
  readonly lado = L;
  readonly id: MapaId;
  readonly nodos: NodoMapa[] = [];
  /** 1 donde hay agua */
  readonly agua = new Uint8Array(N);
  /** De qué pedazo de tierra o de agua es cada casilla: caminando no se pasa de uno a otro. */
  readonly region = new Int16Array(N);
  /** cuántas casillas tiene cada pedazo */
  readonly tam: number[] = [0];
  /** cada lugar donde se tocan la tierra y el agua: [casilla de tierra, casilla de agua] */
  readonly orillas: P[] = [];
  readonly sendas: P[][] = [];
  private readonly borde = new Int16Array(N);

  constructor(readonly semilla: number, id?: MapaId) {
    this.id = id ?? mapaDe(semilla);
    const r = azar(semilla), entero = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)), vaiven = (n: number) => (r() * 2 - 1) * n;
    const espejo = ([x, y]: P): P => [L - x, L - y], [A, B] = CENTROS_D;

    // ---------- tierra y agua
    // un relieve suave, igual en las dos mitades, para que las costas no salgan de regla
    const K = 9, g = Array.from({ length: K * K }, () => r() * 2 - 1);
    const punta = (x: number, y: number) => {
      const u = (x / L) * (K - 1), v = (y / L) * (K - 1), i = Math.min(K - 2, Math.floor(u)), k = Math.min(K - 2, Math.floor(v)), a0 = u - i, b0 = v - k, a = a0 * a0 * (3 - 2 * a0), b = b0 * b0 * (3 - 2 * b0), c = k * K + i;
      return (g[c] * (1 - a) + g[c + 1] * a) * (1 - b) + (g[c + K] * (1 - a) + g[c + K + 1] * a) * b;
    };
    const ruido = (x: number, y: number) => (punta(x, y) + punta(L - x, L - y)) / 2;
    /** qué tan adentro de un grupo de círculos está un punto; negativo afuera */
    const manchon = (x: number, y: number, l: number[][]) => { let m = -Infinity; for (const [a, b, R] of l) m = Math.max(m, R - lejos(x, y, a, b)); return m; };
    const pares = (l: number[][]) => [...l, ...l.map(([a, b, R]) => [L - a, L - b, R])];
    let nivel: (x: number, y: number) => number = () => 1, vados: P[] = [], islote = 0;
    if (this.id === 'isla') {
      const R = 15;
      nivel = (x, y) => { const px = Math.min(x, L - x) - 5.6, py = Math.min(y, L - y) - 5.6, a = R - px, b = R - py; return (a > 0 && b > 0 ? R - Math.sqrt(a * a + b * b) : Math.min(px, py)) + ruido(x, y) * 3.4; };
    } else if (this.id === 'lago') {
      const l = [[M, M, 7 + r() * 2], ...pares([[M + 6 + r() * 4, M - 6 - r() * 4, 5 + r() * 1.5], [M + vaiven(5), M + 3 + r() * 3, 4.5]])];
      nivel = (x, y) => ruido(x, y) * 2.2 - manchon(x, y, l);
    } else if (this.id === 'rio') {
      const s = vaiven(5), q: P = [15 + s + vaiven(1), L - 15 + s], curso: P[] = [[-4, L + 4], q, [M, M], espejo(q), [L + 4, -4]], tres = r() < 0.5, k = tres ? 0.72 + r() * 0.14 : 0.42 + r() * 0.16;
      const f: P = [M + (q[0] - M) * k, M + (q[1] - M) * k];
      vados = tres ? [f, [M, M], espejo(f)] : [f, espejo(f)];
      nivel = (x, y) => { let v = -Infinity; for (const [a, b] of vados) v = Math.max(v, 2.3 - aTramo(x, y, [a - 7, b - 7], [a + 7, b + 7])); return Math.max(v, aLinea(x, y, curso) - 3.3 + ruido(x, y) * 1.4); };
    } else if (this.id === 'islas') {
      const l = [[A[0], A[1], 13.6], [A[0] + 9 + vaiven(1.5), A[1] - 5 + vaiven(2), 8.6], [A[0] - 5 + vaiven(2), A[1] + 9 + vaiven(1.5), 8.6]], propias = pares(l);
      islote = 4.4;
      // la islita del medio siempre queda separada: hay que ir en barco
      nivel = (x, y) => { const n = manchon(x, y, propias) + ruido(x, y) * 1.7; return Math.max(n, Math.min(islote - lejos(x, y, M, M), -n - 3)); };
    }
    if (MAPAS_D[this.id].agua) {
      for (let c = 0; c < N / 2; c++) {
        const x = (c % L) + 0.5, y = Math.floor(c / L) + 0.5, d = Math.min(lejos(x, y, A[0], A[1]), lejos(x, y, B[0], B[1]));
        if (d >= 11.2 && nivel(x, y) <= 0) this.agua[c] = this.agua[N - 1 - c] = 1;
      }
      // ni charcos ni piedritas sueltas
      this.regiones();
      for (let c = 0; c < N; c++) if (this.tam[this.region[c]] < (this.agua[c] ? 16 : 9)) this.agua[c] ^= 1;
    }
    this.regiones();
    this.costas();

    // ---------- los caminos
    const o = entero(-5, 5), medio: P = [23.5 + o, 23.5 - o + entero(-1, 1)];
    const costado: P[] = [[A[0], A[1]], [entero(12, 15), entero(27, 31)], [entero(17, 21), entero(43, 47)], [entero(32, 36), entero(49, 52)], [B[0], B[1]]];
    if (this.id === 'islas') this.sendas.push([[A[0], A[1]], [A[0] + 7.5, A[1] + 7.5]], [[B[0], B[1]], [B[0] - 7.5, B[1] - 7.5]]);
    else if (this.id === 'rio') for (const [a, b] of vados) this.sendas.push([[A[0], A[1]], [a - 6, b - 6], [a + 6, b + 6], [B[0], B[1]]]);
    else {
      if (this.id !== 'lago') this.sendas.push([[A[0], A[1]], medio, [M, M], espejo(medio), [B[0], B[1]]]);
      this.sendas.push(costado, costado.map(espejo).reverse());
    }

    // ---------- lo que se junta
    /** 1: un árbol; 2: otra cosa */
    const tomado = new Uint8Array(N);
    const libre = (x: number, y: number, mar: boolean) => x >= 0 && y >= 0 && x < L && y < L && this.agua[y * L + x] === (mar ? 1 : 0) && !tomado[y * L + x];
    const pon = (t: NodoId, x: number, y: number, k = 1): boolean => {
      const u = L - 1 - x, v = L - 1 - y, mar = Boolean(NODOS[t].mar);
      if (!libre(x, y, mar) || !libre(u, v, mar) || (u === x && v === y)) return false;
      const dib = entero(0, 997), queda = Math.round(NODOS[t].cuanto * k);
      this.nodos.push({ t, x, y, queda, dib }, { t, x: u, y: v, queda, dib });
      tomado[y * L + x] = tomado[v * L + u] = t === 'arbol' ? 1 : 2;
      return true;
    };
    // hacia qué lado de la aldea quedan los frutales y hacia cuál el oro
    const gira = r() < 0.5, en = (dx: number, dy: number): P => (gira ? [A[0] + dy, A[1] + dx] : [A[0] + dx, A[1] + dy]);
    /** Un grupo apretado alrededor de un punto. */
    const grupo = (t: NodoId, [cx, cy]: P, n: number, k = 1) => {
      const orden: [number, number, number][] = [];
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) orden.push([x * x + y * y + r() * 2.2, cx + x, cy + y]);
      orden.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
      let van = 0;
      for (const [, x, y] of orden) if (van < n && this.aSenda(x + 0.5, y + 0.5) > 0.9 && pon(t, x, y, k)) van++;
    };
    grupo('frutal', en(-6, 3 + entero(-1, 1)), 6);
    grupo('oro', en(1 + entero(-1, 1), -7), 3);
    grupo('piedra', en(7, -3 + entero(-1, 1)), 3);
    grupo('frutal', en(3 + entero(-1, 1), 10), 4);
    // el premio del medio: quien lo cuida, manda
    const lado = r() < 0.5, enMedio = (a: number, b: number): P => (lado ? [M + a, M + b] : [M + b, M + a]);
    if (islote) { grupo('oro', enMedio(-2, 0), 3, 1.5); grupo('piedra', enMedio(1, -2), 2, 1.25); }
    else if (!MAPAS_D[this.id].agua || this.id === 'isla') { grupo('oro', enMedio(3, -4), 3, 1.5); grupo('piedra', enMedio(6, -2), 2, 1.25); }
    // y lo que espera a quien salga a explorar
    const premios: [NodoId, number][] = [['oro', 3], ['frutal', 4], ['piedra', 3], ['oro', 3], ['frutal', 4], ['piedra', 2], ['oro', 2]], puestos: P[] = [], mia = this.region[A[1] * L + A[0]];
    for (let i = 0; i < 400 && puestos.length < (islote ? 3 : premios.length); i++) {
      const x = entero(4, L - 5), y = entero(4, L - 5), c = y * L + x;
      if (x + y > L - 5 || this.region[c] !== mia || this.costa(x, y) < 1.6 || lejos(x, y, A[0], A[1]) < (islote ? 9 : 13) || lejos(x, y, B[0], B[1]) < 15 || lejos(x, y, M, M) < 9 || puestos.some(([a, b]) => lejos(x, y, a, b) < 8) || this.aSenda(x, y) < 2) continue;
      const [t, n] = premios[puestos.length];
      puestos.push([x, y]);
      grupo(t, [x, y], n);
    }
    // los peces, lejos de la orilla: hay que salir a buscarlos
    let peces = { isla: 8, lago: 4, rio: 5, islas: 8, pradera: 0, bosque: 0 }[this.id];
    const cardumenes: P[] = [];
    for (let i = 0; i < 1500 && peces; i++) {
      const x = entero(1, L - 2), y = entero(1, L - 2);
      if (this.costa(x, y) > -1.4 || cardumenes.some(([a, b]) => lejos(x, y, a, b) < 4.2) || lejos(x, y, L - 1 - x, L - 1 - y) < 4.2 || !pon('cardumen', x, y)) continue;
      cardumenes.push([x, y], [L - 1 - x, L - 1 - y]);
      peces--;
    }

    // ---------- el monte: manchas que crecen desde un punto, sin tapar caminos, costas ni aldeas
    const deja = (x: number, y: number, aldea: number) => {
      const u = x + 0.5, v = y + 0.5;
      if (Math.min(lejos(u, v, A[0], A[1]), lejos(u, v, B[0], B[1])) < aldea || this.costa(x, y) < 2 || this.aSenda(u, v) < 1.7 || lejos(u, v, M, M) < 4) return false;
      // un pasillo alrededor de las otras cosas, para que siempre se pueda llegar
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = x + a, q = y + b; if (p >= 0 && q >= 0 && p < L && q < L && tomado[q * L + p] === 2) return false; }
      return true;
    };
    const mancha = ([cx, cy]: P, n: number, aldea: number) => {
      const cola: P[] = [[Math.round(cx), Math.round(cy)]];
      let van = 0;
      for (let i = 0; i < 400 && van < n && cola.length; i++) {
        const k = Math.floor(r() * Math.min(cola.length, 7)), [x, y] = cola.splice(k, 1)[0];
        if (!libre(x, y, false) || !deja(x, y, aldea) || !pon('arbol', x, y)) continue;
        van++;
        for (const [a, b] of VECINAS) cola.push([x + a, y + b]);
      }
    };
    mancha(en(-7, -5), 13, 6.6);
    mancha(en(9, 3), 12, 7.6);
    mancha(en(-3, 10), 12, 7.6);
    mancha(en(9, -7), 14, 7.6);
    const [arboles, min, max] = { pradera: [340, 6, 13], bosque: [940, 9, 18], isla: [340, 7, 14], lago: [340, 6, 13], rio: [360, 6, 13], islas: [300, 7, 13] }[this.id];
    for (let i = 0; i < 300 && this.nodos.reduce((n, q) => n + (q.t === 'arbol' ? 1 : 0), 0) < arboles; i++) mancha([entero(2, L - 3), entero(2, L - 3)], entero(min, max), islote ? 10 : 11);

    // ningún rincón queda encerrado: los huecos chicos se llenan de árboles, y a los demás se les abre paso
    for (let vez = 0; vez < 8; vez++) {
      const huecos = this.encerrados(tomado);
      if (!huecos.length) break;
      const fuera = new Set<number>();
      for (const h of huecos) {
        if (h.length < 4 && h.every((c) => this.costa(c % L, Math.floor(c / L)) > 2)) { for (const c of h) pon('arbol', c % L, Math.floor(c / L)); continue; }
        for (const c of h) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = (c % L) + a, y = Math.floor(c / L) + b, k = y * L + x; if (x >= 0 && y >= 0 && x < L && y < L && tomado[k] === 1) { fuera.add(k); fuera.add(N - 1 - k); } }
      }
      for (const k of fuera) tomado[k] = 0;
      this.nodos.splice(0, this.nodos.length, ...this.nodos.filter((n) => !fuera.has(n.y * L + n.x)));
    }
  }

  /** Los pedazos de tierra a los que no se puede llegar caminando desde la aldea de su isla. */
  private encerrados(tomado: Uint8Array): number[][] {
    const { agua, region } = this, visto = new Uint8Array(N), centros = CENTROS_D.map(([x, y]) => y * L + x), firme = (x: number, y: number) => x >= 0 && y >= 0 && x < L && y < L && !agua[y * L + x] && !tomado[y * L + x];
    const llena = (c0: number): number[] => {
      const cola = [c0];
      visto[c0] = 1;
      for (let i = 0; i < cola.length; i++) {
        const x = cola[i] % L, y = Math.floor(cola[i] / L);
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = (y + b) * L + x + a; if (firme(x + a, y + b) && !visto[k] && (!a || !b || (firme(x + a, y) && firme(x, y + b)))) { visto[k] = 1; cola.push(k); } }
      }
      return cola;
    };
    for (const c of centros) if (!visto[c]) llena(c);
    const l: number[][] = [];
    for (let c = 0; c < N; c++) if (!visto[c] && !agua[c] && !tomado[c] && centros.some((q) => region[q] === region[c])) l.push(llena(c));
    return l;
  }

  /** Le pone un número a cada pedazo de tierra y de agua. */
  private regiones(): void {
    const { region, agua, tam } = this, cola = new Int32Array(N);
    region.fill(0);
    tam.length = 1;
    for (let c = 0; c < N; c++) {
      if (region[c]) continue;
      const id = tam.length;
      let i = 0, n = 0;
      cola[n++] = c;
      region[c] = id;
      while (i < n) {
        const q = cola[i++], x = q % L, y = (q - x) / L;
        for (const [a, b] of VECINAS) { const u = x + a, v = y + b, k = v * L + u; if (u >= 0 && v >= 0 && u < L && v < L && !region[k] && agua[k] === agua[c]) { region[k] = id; cola[n++] = k; } }
      }
      tam.push(n);
    }
  }

  /** Mide cuánto falta hasta la costa desde cada casilla, y anota dónde se tocan la tierra y el agua. */
  private costas(): void {
    const { borde, agua, orillas } = this;
    borde.fill(9999);
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      const c = y * L + x;
      for (const [a, b] of VECINAS) { const u = x + a, v = y + b, k = v * L + u; if (u >= 0 && v >= 0 && u < L && v < L && agua[k] !== agua[c]) { borde[c] = 5; if (!agua[c]) orillas.push([c, k]); } }
    }
    const baja = (c: number, x: number, y: number, n: number) => { if (x < 0 || y < 0 || x >= L || y >= L) return; const k = y * L + x; if (agua[k] === agua[c] && borde[k] + n < borde[c]) borde[c] = borde[k] + n; };
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const c = y * L + x; baja(c, x - 1, y, 10); baja(c, x, y - 1, 10); baja(c, x - 1, y - 1, 14); baja(c, x + 1, y - 1, 14); }
    for (let y = L - 1; y >= 0; y--) for (let x = L - 1; x >= 0; x--) { const c = y * L + x; baja(c, x + 1, y, 10); baja(c, x, y + 1, 10); baja(c, x + 1, y + 1, 14); baja(c, x - 1, y + 1, 14); }
  }

  /** Casillas hasta la costa: positivas en tierra, negativas en el agua. Sin agua cerca, un número muy grande. */
  costa(x: number, y: number): number {
    const c = Math.max(0, Math.min(L - 1, Math.floor(y))) * L + Math.max(0, Math.min(L - 1, Math.floor(x)));
    return (this.agua[c] ? -this.borde[c] : this.borde[c]) / 10;
  }

  /** Distancia al medio del camino más cercano. */
  aSenda(x: number, y: number): number {
    let d = Infinity;
    for (const l of this.sendas) d = Math.min(d, aLinea(x, y, l));
    return d;
  }
}
