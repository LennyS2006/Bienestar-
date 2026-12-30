import { describe, expect, it } from 'vitest';
import { Juego } from '../src/nucleo/juego';
import { LADO, estadoInicial } from '../src/nucleo/mundo';
import { desempacar, empacar } from '../src/nube/aldea_publica';
import { decidir } from '../src/nube/decidir';

describe('aldea pública', () => {
  const j = new Juego(estadoInicial(1_000_000, 77), () => 1_000_000);
  j.e.dragones.push({ id: 900, especie: 'hornalla', fase: 'adulto', nivel: 3, comidas: 0 }, { id: 901, especie: 'candil', fase: 'huevo', nivel: 1, comidas: 0, fin: 5 });

  it('llega igual a como salió', () => {
    const texto = empacar(j);
    const v = desempacar(texto, [3, 4], j.e.xp)!;
    const plano = (q: Juego) => q.e.piezas.map((p) => `${p.t}@${p.x},${p.y}:${p.n}`).sort();
    expect(plano(v)).toEqual(plano(j));
    expect(v.e.suelo).toBe(j.e.suelo);
    expect(v.e.parcelas).toBe(j.e.parcelas);
    expect(v.e.dragones).toMatchObject([{ especie: 'hornalla', fase: 'adulto', nivel: 3 }]);
    expect(texto.length).toBeLessThan(6000);
  });

  it('no cuenta recursos ni tropas', () => {
    j.e.rec.oro = 123456;
    j.e.tropas = { lancero: 7 };
    expect(empacar(j)).not.toMatch(/123456|lancero/);
  });

  it('rechaza o limpia lo que viene mal, sin romperse', () => {
    const m = JSON.parse(empacar(j));
    for (const malo of ['', '{', 'null', '{"v":1}', JSON.stringify({ ...m, s: 'a99999' }), JSON.stringify({ ...m, s: 'a10' }), JSON.stringify({ ...m, p: 'huerta:001' }), JSON.stringify({ ...m, v: 4 }), JSON.stringify({ ...m, v: 2 }), 'x'.repeat(70000)]) expect(desempacar(malo, [0, 0])).toBeNull();
    const raro = desempacar(JSON.stringify({ ...m, p: `${m.p},__proto__:001,constructor:002,<img>:003,roble:zzz,roble:!!!`, d: [[99, 1, 1], 'x', null, [0, 1, 999]] }), [0, 0])!;
    expect(raro.e.piezas.every((p) => p.x >= 0 && p.x < LADO && p.y >= 0 && p.y < LADO && p.n >= 1 && p.n <= 5)).toBe(true);
    expect(raro.e.piezas.some((p) => ['__proto__', 'constructor', '<img>'].includes(p.t))).toBe(false);
    expect(raro.e.dragones).toMatchObject([{ especie: 'hornalla', nivel: 7 }]);
  });
});

describe('qué copia vale', () => {
  const marca = (rev: number, sucia: boolean, uid = 'a') => ({ uid, rev, sucia });
  it.each([
    ['sin nube y sin jugar', null, null, false, 'nada'],
    ['sin nube y con partida', null, null, true, 'subir'],
    ['teléfono nuevo', null, 5, false, 'bajar'],
    ['teléfono con otra partida', null, 5, true, 'preguntar'],
    ['al día', marca(5, false), 5, true, 'nada'],
    ['cambios sin subir', marca(5, true), 5, true, 'subir'],
    ['se jugó en otro teléfono', marca(5, false), 8, true, 'bajar'],
    ['se jugó en los dos', marca(5, true), 8, true, 'preguntar'],
    ['la marca es de otra cuenta', marca(5, false, 'b'), 5, true, 'preguntar'],
  ] as const)('%s', (_n, m, rev, empezada, sale) => { expect(decidir(m, 'a', rev, empezada)).toBe(sale); });
});
