import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { acorde, leerAcordes, leerVoz, MUSICAS } from '../src/datos/musica';
import TABLA from '../src/datos/sonidos.json';
import { DRAGONES, HEROES } from '../src/datos/tropas';

const secciones = Object.entries(MUSICAS).flatMap(([m, x]) => Object.entries(x.secciones).map(([s, y]) => [`${m}/${s}`, y] as const));

describe('partitura', () => {
  it.each(secciones)('%s: compases completos, notas al alcance de cada timbre', (_n, s) => {
    const compases = leerAcordes(s.acordes).length / 2;
    for (const v of s.voces) {
      expect(v.notas.split('|').filter((c) => c.trim()).length, v.timbre).toBe(compases);
      const tomas = TABLA.timbres[v.timbre].map((t) => t[0]!);
      for (const [, nota] of leerVoz(v.notas)) {
        // más de cuatro semitonos lejos de una toma, el timbre se deforma
        expect(Math.min(...tomas.map((t) => Math.abs(t - nota))), `${v.timbre} ${nota}`).toBeLessThanOrEqual(4);
      }
    }
    for (const d of s.cuerda?.split('|') ?? []) expect(d).toMatch(/^[0-4.]{6}$/);
    for (const [g, d] of Object.entries(s.golpes ?? {})) {
      expect(TABLA.golpes).toHaveProperty(g);
      for (const c of d.split('|')) expect(c, g).toMatch(/^[Xxo.]{6}$/);
    }
  });

  it('en los tiempos fuertes la melodía cae en una nota del acorde o a un paso de ella', () => {
    const lejos: string[] = [];
    let fuertes = 0, dentro = 0;
    for (const [n, s] of secciones) {
      const ac = leerAcordes(s.acordes);
      for (const v of s.voces) for (const [t, nota] of leerVoz(v.notas)) {
        if (t % 3) continue;
        const clases = acorde(ac[t / 3]!).map((x) => x % 12), d = Math.min(...clases.map((c) => Math.min((nota - c + 120) % 12, (c - nota + 120) % 12)));
        fuertes++;
        if (d === 0) dentro++;
        // medio tono contra el acorde en tiempo fuerte raspa
        if (d === 1) lejos.push(`${n} ${v.timbre} corchea ${t}: ${nota} sobre ${ac[t / 3]}`);
      }
    }
    expect(lejos).toEqual([]);
    expect(dentro / fuertes).toBeGreaterThan(.75);
  });

  it('cada forma nombra secciones que existen', () => {
    for (const m of Object.values(MUSICAS)) for (const f of m.formas) for (const s of f) expect(m.secciones).toHaveProperty(s);
  });
});

describe('efectos', () => {
  const lee = (d: string): string[] => readdirSync(d).flatMap((f) => { const r = join(d, f); return statSync(r).isDirectory() ? lee(r) : r.endsWith('.ts') ? [readFileSync(r, 'utf8')] : []; });
  const codigo = lee('src').join('\n');

  it('todo lo que el juego hace sonar está grabado', () => {
    const pedidos = new Set([...codigo.matchAll(/suena\(([^)]*)\)/g)].flatMap((m) => [...m[1]!.matchAll(/'([a-z_:]+)'/g)].map((q) => q[1]!)));
    for (const d of Object.values(DRAGONES)) pedidos.add(`soplo_${d.soplo.tipo}`);
    for (const h of Object.values(HEROES)) pedidos.add(`poder_${h.poder.tipo}`);
    for (const v of ['coc', 'oinc', 'miau', 'cuac']) pedidos.add(v);
    pedidos.delete('ajuste');
    expect(pedidos.size).toBeGreaterThan(30);
    for (const id of pedidos) {
      if (id.startsWith('musica:')) expect(id === 'musica:nada' || id.slice(7) in MUSICAS, id).toBe(true);
      else expect(TABLA.efectos, id).toHaveProperty(id);
    }
  });

  it('las tomas no se pisan en la cinta', () => {
    const t = [...Object.values(TABLA.timbres).flat().map((x) => x.slice(1)), ...Object.values(TABLA.golpes), ...Object.values(TABLA.efectos).flat()].sort((a, b) => a[0]! - b[0]!);
    for (let i = 1; i < t.length; i++) expect(t[i]![0]!).toBeGreaterThan(t[i - 1]![0]! + t[i - 1]![1]! + .03);
  });
});
