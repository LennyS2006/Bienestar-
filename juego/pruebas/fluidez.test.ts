import { describe, expect, it } from 'vitest';
import { ESCALONES, Ritmo } from '../src/fluidez';
import { azar } from '../src/nucleo/util';

/** Un teléfono de mentira: `cpu` es lo que tarda siempre y `gpu` lo que tarda en pintar con todos los píxeles. */
function telefono(cpu: number, gpu: number, tope = 16.7, nivel = 0) {
  const r = azar(5), cambios: number[] = [];
  let rendido = 0;
  const ritmo = new Ritmo(nivel, (n) => cambios.push(n), () => rendido++);
  const ms = () => Math.max(tope + (r() - 0.5) * 0.6, (Math.max(cpu, gpu * ESCALONES[ritmo.nivel] ** 2)) * (0.85 + r() * 0.3));
  const jugar = (segundos: number) => { let t = 0, n = 0; while (t < segundos * 1000) { const q = ms(); ritmo.cuadro(q); t += q; n++; } return t / n; };
  return { ritmo, cambios, jugar, rendido: () => rendido };
}

describe('fluidez', () => {
  it('en un teléfono que anda bien no toca nada', () => {
    const t = telefono(6, 9);
    t.jugar(120);
    expect(t.cambios).toEqual([]);
    expect(t.rendido()).toBe(0);
  });

  it.each([[34], [48], [75], [280]])('si pintar tarda %i ms, baja la resolución hasta andar parejo', (gpu) => {
    const t = telefono(8, gpu);
    t.jugar(16);
    expect(t.ritmo.nivel).toBeGreaterThan(0);
    if (gpu > 100) return;
    expect(t.jugar(5)).toBeLessThan(24);
    expect(t.rendido()).toBe(0);
    const n = t.cambios.length;
    t.jugar(60);
    expect(t.cambios.length, 'después se queda quieto').toBe(n);
  });

  it('si ni así alcanza, se queda en la más baja y pide el dibujo sencillo una sola vez', () => {
    const t = telefono(8, 200);
    t.jugar(60);
    expect(t.ritmo.nivel).toBe(ESCALONES.length - 1);
    expect(t.rendido()).toBe(1);
  });

  it('también se da cuenta cuando apenas dibuja un cuadro por segundo', () => {
    const t = telefono(20, 1100);
    t.jugar(45);
    expect(t.ritmo.nivel).toBe(ESCALONES.length - 1);
    t.jugar(20);
    expect(t.rendido()).toBe(1);
  });

  it('si lo lento no son los píxeles, vuelve a la resolución de siempre', () => {
    const t = telefono(45, 6);
    t.jugar(60);
    expect(t.ritmo.nivel).toBe(0);
    expect(t.cambios.length).toBe(2);
    expect(t.rendido()).toBe(1);
  });

  it('un teléfono que ahorra batería a 30 cuadros no es un teléfono lento', () => {
    const t = telefono(5, 6, 33.3);
    t.jugar(60);
    expect(t.ritmo.nivel).toBe(0);
    expect(t.rendido()).toBe(0);
  });

  it('no se confunde con las cargas ni al volver de otra app', () => {
    const t = telefono(6, 9);
    for (let i = 0; i < 40; i++) { t.jugar(1.4); t.ritmo.cuadro(i % 5 ? 180 : 700); t.ritmo.cuadro(90); if (i % 7 === 0) t.ritmo.cuadro(60000); }
    expect(t.cambios).toEqual([]);
  });
});
