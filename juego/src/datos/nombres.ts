import type { NombreAldea } from '../nucleo/tipos';

/** El nombre de la aldea se arma con dos listas. Se guardan solo las posiciones, nunca texto libre. */
const COSAS: [string, 'm' | 'f'][] = [
  ['Ceibo', 'm'], ['Tinaja', 'f'], ['Farol', 'm'], ['Brasa', 'f'], ['Cántaro', 'm'], ['Greda', 'f'], ['Horno', 'm'], ['Vasija', 'f'],
  ['Molino', 'm'], ['Huerta', 'f'], ['Sauce', 'm'], ['Laguna', 'f'], ['Trueno', 'm'], ['Colina', 'f'], ['Alfar', 'm'], ['Hoguera', 'f'],
  ['Naranjo', 'm'], ['Arcilla', 'f'], ['Puente', 'm'], ['Escama', 'f'], ['Cobre', 'm'], ['Ribera', 'f'], ['Cometa', 'm'], ['Teja', 'f'],
];
const RASGOS: [string, string][] = [
  ['Rojo', 'Roja'], ['Cantor', 'Cantora'], ['Dormido', 'Dormida'], ['Dorado', 'Dorada'], ['Risueño', 'Risueña'], ['Terco', 'Terca'],
  ['Viejo', 'Vieja'], ['Nuevo', 'Nueva'], ['Curioso', 'Curiosa'], ['Bravo', 'Brava'], ['Tibio', 'Tibia'], ['Claro', 'Clara'],
  ['Hondo', 'Honda'], ['Sereno', 'Serena'], ['Inquieto', 'Inquieta'], ['Generoso', 'Generosa'], ['Redondo', 'Redonda'], ['Azul', 'Azul'],
  ['Verde', 'Verde'], ['Alegre', 'Alegre'], ['Valiente', 'Valiente'], ['Errante', 'Errante'], ['Gigante', 'Gigante'], ['Feliz', 'Feliz'],
];

export const CUANTOS: NombreAldea = [COSAS.length, RASGOS.length];

export function nombreAldea([a, b]: NombreAldea): string {
  const [cosa, genero] = COSAS[a] ?? COSAS[0];
  return `${cosa} ${(RASGOS[b] ?? RASGOS[0])[genero === 'm' ? 0 : 1]}`;
}
