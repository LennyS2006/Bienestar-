/** Rejilla para buscar caminos. 0 = libre, 1 = sólido, 2 = muralla (los Resecos la rompen; la gente de la aldea la salta). */
export class Terreno {
  readonly celdas: Uint8Array;

  constructor(readonly ancho: number, readonly alto: number, readonly paso = 1, readonly x0 = 0, readonly y0 = 0) {
    this.celdas = new Uint8Array(ancho * alto);
  }

  celda(x: number, y: number): number {
    const i = Math.floor((x - this.x0) / this.paso), j = Math.floor((y - this.y0) / this.paso);
    return i < 0 || j < 0 || i >= this.ancho || j >= this.alto ? -1 : j * this.ancho + i;
  }

  valor(x: number, y: number): number {
    const c = this.celda(x, y);
    return c < 0 ? 1 : this.celdas[c];
  }

  pon(x: number, y: number, v: number): void {
    const c = this.celda(x, y);
    if (c >= 0) this.celdas[c] = v;
  }

  /** Las celdas que tapa un rectángulo; `w` y `h` son la mitad de sus lados. */
  bajo(x: number, y: number, w: number, h: number): number[] {
    const l: number[] = [], p = this.paso;
    for (let b = y - h + p / 2; b < y + h; b += p) for (let a = x - w + p / 2; a < x + w; a += p) { const c = this.celda(a, b); if (c >= 0 && !this.celdas[c]) l.push(c); }
    return l;
  }

  /** El lugar libre más cercano, si hay uno a esa distancia o menos. */
  libreCerca(x: number, y: number, hasta: number): [number, number] | null {
    if (!this.valor(x, y)) return [x, y];
    for (let r = this.paso; r <= hasta; r += this.paso) for (let k = 0, n = Math.ceil((6.28 * r) / this.paso); k < n; k++) {
      const a = (k / n) * Math.PI * 2, u = x + Math.cos(a) * r, v = y + Math.sin(a) * r;
      if (!this.valor(u, v)) return [u, v];
    }
    return null;
  }

  /** Las celdas a las que se puede llegar desde un punto. Las murallas no frenan. */
  alcance(x: number, y: number): Uint8Array {
    const l = new Uint8Array(this.celdas.length), cola = [this.celda(x, y)], W = this.ancho;
    while (cola.length) {
      const c = cola.pop()!;
      if (c < 0 || l[c] || this.celdas[c] === 1) continue;
      l[c] = 1;
      if (c % W) cola.push(c - 1);
      if (c % W < W - 1) cola.push(c + 1);
      if (c >= W) cola.push(c - W);
      if (c + W < l.length) cola.push(c + W);
    }
    return l;
  }

  /** Marca como sólido lo que cubre un círculo. */
  circulo(x: number, y: number, r: number): void {
    for (let j = 0; j < this.alto; j++) for (let i = 0; i < this.ancho; i++) {
      const cx = this.x0 + (i + 0.5) * this.paso, cy = this.y0 + (j + 0.5) * this.paso;
      if ((cx - x) ** 2 + (cy - y) ** 2 < r * r) this.celdas[j * this.ancho + i] = 1;
    }
  }

  /** ¿Se puede ir en línea recta? */
  recto(ax: number, ay: number, bx: number, by: number, limite: number): boolean {
    const d = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.ceil(d / (this.paso * 0.4)));
    const lx = (-(by - ay) / (d || 1)) * 0.22, ly = ((bx - ax) / (d || 1)) * 0.22;
    for (let k = 1; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n;
      if (this.valor(x + lx, y + ly) >= limite || this.valor(x - lx, y - ly) >= limite) return false;
    }
    return true;
  }

  /**
   * Camino más corto entre dos puntos (A*), como lista de centros de celda.
   * `muralla` es lo que cuesta atravesar una muralla; 0 significa que no molesta.
   * Si el destino está dentro de algo sólido, llega hasta el borde.
   */
  ruta(ax: number, ay: number, bx: number, by: number, muralla: number): [number, number][] {
    const inicio = this.celda(ax, ay), fin = this.celda(bx, by);
    if (inicio < 0 || fin < 0) return [];
    const W = this.ancho, n = W * this.alto;
    const g = new Float32Array(n).fill(Infinity);
    const de = new Int32Array(n).fill(-1);
    const cerrado = new Uint8Array(n);
    const fx = fin % W, fy = Math.floor(fin / W);
    const h = (c: number) => { const dx = Math.abs((c % W) - fx), dy = Math.abs(Math.floor(c / W) - fy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    const monton: [number, number][] = [[h(inicio), inicio]];
    const sube = (i: number) => { while (i > 0) { const p = (i - 1) >> 1; if (monton[p][0] <= monton[i][0]) break; [monton[p], monton[i]] = [monton[i], monton[p]]; i = p; } };
    const saca = () => {
      const r = monton[0], u = monton.pop()!;
      if (monton.length) {
        monton[0] = u;
        for (let i = 0; ;) { let m = i; const a = 2 * i + 1, b = a + 1; if (a < monton.length && monton[a][0] < monton[m][0]) m = a; if (b < monton.length && monton[b][0] < monton[m][0]) m = b; if (m === i) break; [monton[m], monton[i]] = [monton[i], monton[m]]; i = m; }
      }
      return r[1];
    };
    g[inicio] = 0;
    let mejor = inicio, mejorH = h(inicio);
    const solidoFin = this.celdas[fin] === 1;
    while (monton.length) {
      const c = saca();
      if (cerrado[c]) continue;
      cerrado[c] = 1;
      const hc = h(c);
      if (hc < mejorH) { mejorH = hc; mejor = c; }
      if (c === fin) { mejor = c; break; }
      const cx = c % W, cy = Math.floor(c / W);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= W || y >= this.alto) continue;
        const v = y * W + x;
        if (cerrado[v] || this.celdas[v] === 1) { if (v === fin && solidoFin) { mejor = c; monton.length = 0; } continue; }
        // sin cortar esquinas
        if (dx && dy && (this.celdas[cy * W + x] || this.celdas[y * W + cx])) continue;
        const costo = g[c] + (dx && dy ? 1.414 : 1) + (this.celdas[v] === 2 ? muralla : 0);
        if (costo < g[v]) { g[v] = costo; de[v] = c; monton.push([costo + h(v), v]); sube(monton.length - 1); }
      }
    }
    const r: [number, number][] = [];
    for (let c = mejor; c !== inicio && c >= 0; c = de[c]) r.push([this.x0 + ((c % W) + 0.5) * this.paso, this.y0 + (Math.floor(c / W) + 0.5) * this.paso]);
    return r.reverse();
  }
}
