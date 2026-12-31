import type { NombreAldea } from '../nucleo/tipos';

/** El nombre con el que empieza una aldea se arma con dos listas. Se guardan solo las posiciones. */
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

/** Cómo se llama una aldea: con el nombre único que eligió su dueño o, si no eligió, con el de siempre. */
export const comoSeLlama = (v: { apodo?: string; nombre: NombreAldea }): string => v.apodo || nombreAldea(v.nombre);

// ------------------------------------------------------------ el nombre único

/** Largo del nombre que se elige, contando los espacios. */
export const LARGO_NOMBRE = [3, 16] as const;

/** Como queda escrito: sin espacios de más. */
export const prolijo = (t: string): string => t.normalize('NFC').replace(/\s+/g, ' ').trim();

/** Con esto se compara: dos nombres que solo cambian en mayúsculas, tildes o espacios son el mismo. Las reglas de Firestore hacen la misma cuenta. */
export const claveNombre = (t: string): string => prolijo(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '');

// Insultos frecuentes, corridos trece letras para no dejarlos escritos. Los primeros no pueden estar en ninguna parte del nombre; los otros, solo como palabra entera: «Diputado» o «Calculo» se pueden usar.
const gira = (t: string) => t.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97)).split(' ');
const NUNCA = gira('zvreqn cbebatn crybghq phyvnq ivbynqbe anmv uvgyre znevpba zbtbyvp tnepun crqbsvy cbeab uvwbqrchg uvwnqrchg ergenfnq shpx fuvg ovgpu phag avttre avttn snttbg juber fyhg');
const SOLAS = new Set(gira('chgn chgb chgnf chgbf cvwn cvwnf iretn iretnf pbapun pbapunf phyb phybf znevpn znevpnf gebyn gebynf gebyb gebybf frkb crar grgn grgnf begb pubgn crgr qvpx pbpx encr'));
/** Los números que se usan como letras: 0 por o, 4 por a. */
const letras = (t: string) => t.replace(/[0134578]/g, (n) => 'oieastb'['0134578'.indexOf(n)]);

function feo(t: string): boolean {
  const junto = claveNombre(t);
  return [junto, letras(junto)].some((q) => NUNCA.some((f) => q.includes(f)))
    || [junto, ...prolijo(t).split(' ').map(claveNombre)].some((q) => [q, letras(q), q.replace(/\d+$/, '')].some((x) => SOLAS.has(x)));
}

/** Por qué no se puede usar un nombre, o null si está bien. No dice si ya lo tiene otra persona. */
export function porQueNoNombre(t: string): string | null {
  const n = prolijo(t);
  if (!n) return 'Escribe un nombre para tu aldea';
  if (!/^[a-záéíóúüñ0-9 ]+$/i.test(n)) return 'Usa solo letras, números y espacios';
  if (claveNombre(n).length < LARGO_NOMBRE[0]) return `Usa al menos ${LARGO_NOMBRE[0]} letras o números`;
  if (n.length > LARGO_NOMBRE[1]) return `Usa hasta ${LARGO_NOMBRE[1]} letras`;
  return feo(n) ? 'Ese nombre no se puede usar. Prueba con otro' : null;
}
