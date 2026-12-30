import { beforeEach, describe, expect, it, vi } from 'vitest';

const telefono = new Map<string, string>();
const navegador = new Map<string, string>();
let roto = false;

/** Como los de Capacitor: responde con una función a cualquier nombre que se le pida, también a «then». */
const plugin = new Proxy({}, {
  get: (_, nombre) => async (o: { key: string; value: string }) => {
    if (roto) throw new Error('el teléfono no responde');
    if (nombre === 'get') return { value: telefono.get(o.key) ?? null };
    if (nombre === 'set') { telefono.set(o.key, o.value); return undefined; }
    throw new Error(`"Preferences.${String(nombre)}()" is not implemented on android`);
  },
});
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor/preferences', () => ({ Preferences: plugin }));
vi.stubGlobal('localStorage', { getItem: (k: string) => navegador.get(k) ?? null, setItem: (k: string, v: string) => navegador.set(k, v) });

const { escribe, lee } = await import('../src/guardado');

describe('guardado en Android', () => {
  beforeEach(() => { telefono.clear(); navegador.clear(); roto = false; });

  it('lee sin quedarse esperando para siempre', async () => {
    expect(await lee('nada')).toBeNull();
  }, 1000);

  it('escribe en las preferencias del teléfono y lo vuelve a leer', async () => {
    escribe('aldea', 'hola');
    await vi.waitFor(() => expect(telefono.get('aldea')).toBe('hola'));
    navegador.clear();
    expect(await lee('aldea')).toBe('hola');
  }, 1000);

  it('si las preferencias fallan, usa la copia del WebView', async () => {
    roto = true;
    escribe('aldea', 'copia');
    expect(await lee('aldea')).toBe('copia');
  }, 1000);

  it('si no pudo mirar y no hay copia, lo dice: no es lo mismo que no tener nada', async () => {
    roto = true;
    await expect(lee('aldea')).rejects.toThrow('no responde');
  }, 1000);

  it('si las preferencias tardan en responder, insiste', async () => {
    telefono.set('aldea', 'hola');
    roto = true;
    setTimeout(() => { roto = false; }, 40);
    expect(await lee('aldea')).toBe('hola');
  }, 1000);
});
