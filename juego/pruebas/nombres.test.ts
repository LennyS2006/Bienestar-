import { describe, expect, it } from 'vitest';
import { claveNombre, comoSeLlama, LARGO_NOMBRE, nombreAldea, porQueNoNombre, prolijo } from '../src/datos/nombres';

/** Las groserías van corridas trece letras, igual que en el juego, para no dejarlas escritas. */
const gira = (t: string) => t.replace(/[a-z]/gi, (c) => { const b = c < 'a' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b); });

describe('el nombre único de la aldea', () => {
  it('dos nombres que solo cambian en mayúsculas, tildes o espacios son el mismo', () => {
    for (const t of ['Los Ñandúes', 'los nandues', 'LOSÑANDÚES', '  Los   Ñandúes ', 'Los N\u0303andu\u0301es']) expect(claveNombre(t), t).toBe('losnandues');
    expect(claveNombre('Los Ñandúes 2')).not.toBe(claveNombre('Los Ñandúes'));
  });
  it('se guarda como se escribió, sin espacios de más', () => {
    expect(prolijo('  Los   Ñandúes ')).toBe('Los Ñandúes');
    expect(prolijo('N\u0303andu\u0301')).toBe('Ñandú');
  });
  it('acepta nombres comunes', () => {
    for (const t of ['Rio', 'Los Ñandúes', 'Aldea 2026', '2026', 'La Pingüina', 'Diputado', 'Calculo', 'Computadora', 'Disputa', 'Penélope', 'Tetera', 'Conchita', 'Sexto Sol', 'Vergara', 'Pajarito', 'Abcdefghijklmnop']) expect(porQueNoNombre(t), t).toBeNull();
  });
  it('dice qué tiene de malo el que no sirve', () => {
    expect(porQueNoNombre('')).toBe('Escribe un nombre para tu aldea');
    expect(porQueNoNombre('   ')).toBe('Escribe un nombre para tu aldea');
    expect(porQueNoNombre('ab')).toContain(`${LARGO_NOMBRE[0]} letras`);
    expect(porQueNoNombre('a b')).toContain(`${LARGO_NOMBRE[0]} letras`);
    expect(porQueNoNombre('Abcdefghijklmnopq')).toContain(`${LARGO_NOMBRE[1]} letras`);
    for (const t of ['a_b_c', 'hola!', '<b>hola</b>', 'río🔥', 'Привет', 'a.b.c', 'uno\u200bdos']) expect(porQueNoNombre(t), t).toBe('Usa solo letras, números y espacios');
  });
  it('no deja insultos, ni con mayúsculas, espacios o números en lugar de letras', () => {
    for (const t of ['chgn', 'CHGN', 'Yn chgn', 'c hgn', 'zvreqn', 'Zvreqn 22', 'zv reqn', 'phy0', 'chgn99']) expect(porQueNoNombre(gira(t)), t).toContain('no se puede usar');
  });
  it('sin nombre elegido queda el de siempre', () => {
    expect(comoSeLlama({ nombre: [1, 0] })).toBe(nombreAldea([1, 0]));
    expect(comoSeLlama({ nombre: [1, 0], apodo: '' })).toBe(nombreAldea([1, 0]));
    expect(comoSeLlama({ nombre: [1, 0], apodo: 'Los Ñandúes' })).toBe('Los Ñandúes');
  });
});
