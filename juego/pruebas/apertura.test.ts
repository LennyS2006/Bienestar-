import { describe, expect, it } from 'vitest';
import { abrirGuardado, AJUSTES, PANTALLA, PARTIDA } from '../src/apertura';
import { hoy } from '../src/interfaz/dom';
import { estadoInicial } from '../src/nucleo/mundo';

const HOY = '2026-12-30', aldea = estadoInicial(1_790_000_000_000), texto = JSON.stringify(aldea);
/** Un teléfono de mentira. Lo que vale un Error es lo que no se pudo leer. */
const telefono = (q: Record<string, string | Error>) => async (clave: string) => { const v = q[clave]; if (v instanceof Error) throw v; return v ?? null; };

describe('al abrir el juego', () => {
  it('vuelve la misma aldea, haya lo que haya guardado de la pantalla', async () => {
    for (const p of [undefined, '{"escalon":3,"dia":"2026-12-30"}', '{"escalon":1,"dia":"2026-12-01"}', '{"escalon":99}', 'null', '7', '{mal']) {
      const g = await abrirGuardado(telefono({ [PARTIDA]: texto, ...(p === undefined ? {} : { [PANTALLA]: p }) }), HOY);
      expect(g.partida?.semilla, String(p)).toBe(aldea.semilla);
      expect(g.partida?.piezas.length, String(p)).toBe(aldea.piezas.length);
    }
  });

  it('un ajuste roto o imposible de leer no toca la partida', async () => {
    for (const a of ['{mal', 'null', '[]', new Error('no se pudo')]) {
      const g = await abrirGuardado(telefono({ [PARTIDA]: texto, [AJUSTES]: a, [PANTALLA]: a }), HOY);
      expect(g.partida?.semilla).toBe(aldea.semilla);
      expect(g.escalon).toBe(0);
    }
    expect((await abrirGuardado(telefono({ [AJUSTES]: '{"musica":false}' }), HOY)).ajustes.musica).toBe(false);
  });

  it('recuerda la resolución del día y al siguiente prueba con un poco más', async () => {
    const con = async (p: string) => (await abrirGuardado(telefono({ [PANTALLA]: p }), HOY)).escalon;
    expect(await con('{"escalon":3,"dia":"2026-12-30"}')).toBe(3);
    expect(await con('{"escalon":3,"dia":"2026-12-29"}')).toBe(2);
    expect(await con('{"escalon":0,"dia":"2026-12-29"}')).toBe(0);
    expect(await con('{"escalon":-4}')).toBe(0);
  });

  it('una partida que no se entiende se aparta, no se pierde', async () => {
    for (const rota of ['{mal', '{"version":99}', '{"piezas":[]}']) expect(await abrirGuardado(telefono({ [PARTIDA]: rota }), HOY)).toMatchObject({ partida: null, rota });
    expect(await abrirGuardado(telefono({}), HOY)).toMatchObject({ partida: null, rota: null });
  });

  it('si no se pudo leer la partida, no hace de cuenta que no hay ninguna', async () => {
    await expect(abrirGuardado(telefono({ [PARTIDA]: new Error('no se pudo') }), HOY)).rejects.toThrow('no se pudo');
  });

  it('se puede preguntar qué día es antes de tener una partida', () => { expect(hoy()).toMatch(/^\d{4}-\d\d-\d\d$/); });
});
