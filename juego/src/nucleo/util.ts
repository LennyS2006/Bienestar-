/** Azar con semilla: la misma semilla da siempre el mismo mundo y la misma batalla. */
export function azar(semilla: number): () => number {
  let s = semilla >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const entre = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** 12500 → «12,5 k» */
export function corto(n: number): string {
  n = Math.floor(n);
  if (n < 10000) return String(n);
  const miles = n / 1000;
  return (miles < 100 ? miles.toFixed(1).replace('.', ',').replace(',0', '') : String(Math.floor(miles))) + ' k';
}

/** 3725 segundos → «1 h 2 min» */
export function duracion(seg: number): string {
  seg = Math.max(0, Math.ceil(seg));
  if (seg < 60) return `${seg} s`;
  const min = Math.floor(seg / 60);
  if (min < 60) return seg % 60 && min < 10 ? `${min} min ${seg % 60} s` : `${min} min`;
  const horas = Math.floor(min / 60);
  if (horas >= 24) return horas % 24 ? `${Math.floor(horas / 24)} d ${horas % 24} h` : `${horas / 24} d`;
  return min % 60 ? `${horas} h ${min % 60} min` : `${horas} h`;
}

/** Avisos entre módulos sin que se conozcan. */
export class Emisor<E extends Record<string, unknown>> {
  private oyentes = new Map<keyof E, Set<(dato: never) => void>>();

  en<K extends keyof E>(tipo: K, fn: (dato: E[K]) => void): () => void {
    if (!this.oyentes.has(tipo)) this.oyentes.set(tipo, new Set());
    this.oyentes.get(tipo)!.add(fn as (dato: never) => void);
    return () => this.oyentes.get(tipo)?.delete(fn as (dato: never) => void);
  }

  emitir<K extends keyof E>(tipo: K, dato: E[K]): void {
    for (const fn of [...(this.oyentes.get(tipo) ?? [])]) (fn as (dato: E[K]) => void)(dato);
  }
}
