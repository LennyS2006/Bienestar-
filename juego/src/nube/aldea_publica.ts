import { ADORNOS, EDIFICIOS, NIVEL_MAX, OBSTACULOS, TERRENO_DE } from '../datos/edificios';
import { ESPECIES } from '../datos/tropas';
import { Juego } from '../nucleo/juego';
import { LADO, LADO_VIEJO, PARCELAS, agrandar, estadoInicial } from '../nucleo/mundo';
import type { NombreAldea, Pieza } from '../nucleo/tipos';
import { entre } from '../nucleo/util';

/** Lo que otras personas pueden ver de una aldea: la forma, sin recursos ni tropas. */
interface Mapa { v: 1 | 2 | 3; s: string; q: number; p: string; d: [number, number, number][] }

const letras = (n: number) => n.toString(36).padStart(2, '0');

/** Aldea → texto corto para la nube. */
export function empacar(j: Juego): string {
  const grupos = new Map<string, string>();
  for (const p of j.e.piezas) {
    if (p.obra === 'nueva') continue;
    grupos.set(p.t, (grupos.get(p.t) ?? '') + letras((p.y * LADO + p.x) * NIVEL_MAX + p.n - 1).padStart(3, '0'));
  }
  const m: Mapa = {
    v: 3, s: j.e.suelo.replace(/(.)\1{2,}/g, (t, c: string) => `${c}${t.length}`), q: j.e.parcelas,
    p: [...grupos].map(([t, l]) => `${t}:${l}`).join(','),
    d: j.e.dragones.filter((d) => d.fase !== 'huevo').map((d) => [ESPECIES.indexOf(d.especie), d.fase === 'adulto' ? 1 : 0, d.nivel]),
  };
  return JSON.stringify(m);
}

/** Texto de la nube → aldea para visitar. Viene de otra persona, así que nada se da por bueno. */
export function desempacar(texto: string, nombre: NombreAldea, xp = 0): Juego | null {
  try {
    if (typeof texto !== 'string' || texto.length > 60000) return null;
    const m = JSON.parse(texto) as Mapa;
    if (![1, 2, 3].includes(m?.v) || typeof m.s !== 'string' || typeof m.p !== 'string') return null;
    // las dos primeras versiones son de cuando la isla era más chica
    const L = m.v < 3 ? LADO_VIEJO : LADO;
    let suelo = '';
    for (const [, c, n] of m.s.matchAll(/([a-z])(\d*)/g)) {
      suelo += (c in TERRENO_DE ? c : 'a').repeat(Math.min(Number(n || 1), L * L + 1));
      if (suelo.length > L * L) return null;
    }
    if (suelo.length !== L * L) return null;
    // la primera versión del formato solo tenía tres niveles por edificio
    const N = m.v === 1 ? 3 : NIVEL_MAX;
    const piezas: Pieza[] = [];
    for (const g of m.p.split(',')) {
      const [t, l = ''] = g.split(':');
      if (!(Object.hasOwn(EDIFICIOS, t) || Object.hasOwn(ADORNOS, t) || Object.hasOwn(OBSTACULOS, t))) continue;
      for (let i = 0; i + 3 <= l.length && piezas.length < L * L; i += 3) {
        const k = parseInt(l.slice(i, i + 3), 36), c = Math.floor(k / N);
        if (Number.isNaN(k) || c >= L * L) continue;
        piezas.push({ id: piezas.length + 1, t, x: c % L, y: Math.floor(c / L), n: (k % N) + 1 });
      }
    }
    if (!piezas.some((p) => p.t === 'centro')) return null;
    const e = estadoInicial(0, 1);
    e.piezas = piezas;
    e.siguiente = piezas.length + 100;
    e.suelo = suelo;
    e.parcelas = Math.floor(Math.max(0, Number(m.q) || 0)) % 2 ** (m.v < 3 ? 16 : PARCELAS);
    if (m.v < 3) agrandar(e);
    e.nombre = nombre;
    e.xp = Math.max(0, Number(xp) || 0);
    e.dragones = (Array.isArray(m.d) ? m.d : []).slice(0, 20).filter((d) => ESPECIES[d?.[0]]).map(([i, adulto, n], k) => ({ id: 5000 + k, especie: ESPECIES[i], fase: adulto ? 'adulto' : 'cria', comidas: 0, hambre: Number.MAX_SAFE_INTEGER, nivel: entre(Math.floor(Number(n) || 1), 1, 7) }));
    return new Juego(e, () => 0);
  } catch {
    return null;
  }
}
