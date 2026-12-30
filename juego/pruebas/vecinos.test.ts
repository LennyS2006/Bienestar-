import { describe, expect, it } from 'vitest';
import { aldeaDeNana } from '../src/datos/aldea_nana';
import { ADORNOS, EDIFICIOS, OBSTACULOS } from '../src/datos/edificios';
import { Juego } from '../src/nucleo/juego';
import { LADO, estadoInicial } from '../src/nucleo/mundo';
import { desempacar, empacar } from '../src/nube/aldea_publica';

const T0 = Date.UTC(2026, 11, 30, 12);
const nuevo = () => new Juego(estadoInicial(T0, 3), () => T0);
const amigo = (n: number) => ({ uid: `amigo${n}`, codigo: 'ABCDEFGH', nombre: [1, 2] as [number, number], nivel: 3 });

describe('regalos de los vecinos', () => {
  it('dan oro, comida y poca brasa', () => {
    const j = nuevo(), brasa = j.e.brasa;
    const c = j.recibirRegalos(3, '2026-12-30')!;
    expect(c.oro).toBeGreaterThan(0);
    expect(j.e.brasa).toBe(brasa + 2);
  });

  it('cuentan hasta diez por día y al otro día vuelven a contar', () => {
    const j = nuevo();
    expect(j.recibirRegalos(8, '2026-12-30')).not.toBeNull();
    expect(j.recibirRegalos(8, '2026-12-30')).not.toBeNull(); // entran los dos que faltaban
    expect(j.recibirRegalos(1, '2026-12-30')).toBeNull();
    expect(j.recibirRegalos(1, '2026-12-31')).not.toBeNull();
  });

  it('visitar a otra persona no reinicia la cuenta del día', () => {
    const j = nuevo();
    j.recibirRegalos(10, '2026-12-30');
    j.visitar('alguien', '2026-12-30');
    expect(j.recibirRegalos(1, '2026-12-30')).toBeNull();
  });
});

describe('visitas y amigos', () => {
  it('cada aldea da su premio una vez por día', () => {
    const j = nuevo();
    expect(j.visitar('a', '2026-12-30')).not.toBeNull();
    expect(j.visitar('a', '2026-12-30')).toBeNull();
    expect(j.visitar('b', '2026-12-30')).not.toBeNull();
    expect(j.visitar('a', '2026-12-31')).not.toBeNull();
    // las visitas de ayer no se acumulan en la partida
    expect(Object.keys(j.e.visitas)).toEqual(['a']);
  });

  it('no se repiten y tienen un máximo', () => {
    const j = nuevo();
    for (let i = 0; i < 30; i++) j.agregarAmigo(amigo(i));
    expect(() => j.agregarAmigo(amigo(4))).toThrow('Ya es tu amigo');
    expect(() => j.agregarAmigo(amigo(31))).toThrow('hasta 30');
    j.quitarAmigo('amigo4');
    expect(j.e.amigos).toHaveLength(29);
  });
});

describe('la aldea de Nana Greda', () => {
  const j = aldeaDeNana();

  it('no encima piezas ni las saca del mapa', () => {
    const dueno = new Map<string, string>();
    const choques: string[] = [];
    for (const p of j.e.piezas) {
      expect(p.t in EDIFICIOS || p.t in ADORNOS || p.t in OBSTACULOS, p.t).toBe(true);
      const [w, h] = j.tam(p);
      for (let y = p.y; y < p.y + h; y++) for (let x = p.x; x < p.x + w; x++) {
        if (x < 0 || y < 0 || x >= LADO || y >= LADO) choques.push(`${p.t} se sale en ${x},${y}`);
        const k = `${x},${y}`;
        if (dueno.has(k)) choques.push(`${p.t} sobre ${dueno.get(k)} en ${k}`);
        dueno.set(k, p.t);
      }
    }
    expect(choques).toEqual([]);
    expect(dueno.size).toBeGreaterThan(j.e.piezas.length + 100); // de verdad se midieron las piezas grandes
    expect(j.e.piezas.length).toBeGreaterThan(40);
  });

  it('viaja a la nube y vuelve igual, como la de cualquiera', () => {
    const v = desempacar(empacar(j), j.e.nombre)!;
    expect(v.e.suelo).toEqual(j.e.suelo);
    expect(v.e.piezas.map((p) => [p.t, p.x, p.y, p.n]).sort()).toEqual(j.e.piezas.map((p) => [p.t, p.x, p.y, p.n]).sort());
  });
});
