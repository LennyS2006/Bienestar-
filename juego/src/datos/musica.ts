/**
 * La música del juego, escrita como partitura. La toca `src/sonido.ts` con los timbres de barro.
 *
 * Todo va en compás de 6/8. Cada compás termina en «|» y cada nota es nombre, octava y duración en corcheas:
 * «F#5:2» es un fa sostenido de dos corcheas y «-:3» es un silencio de tres.
 */
export type Timbre = 'ocarina' | 'marimba' | 'cuerda' | 'tinaja' | 'cuerno' | 'campanita';
export type Golpe = 'udu_hondo' | 'udu_tapa' | 'udu_dedo' | 'semilla' | 'semilla_f' | 'tambor_g' | 'tambor_m' | 'tambor_a';

export interface Voz { timbre: Timbre; vol: number; pan?: number; notas: string }

export interface Seccion {
  /** un acorde por compás, o dos separados por espacio */
  acordes: string;
  voces: Voz[];
  /** por corchea, qué nota del acorde pulsa la cuerda: 0 es la más grave; «.» calla */
  cuerda?: string;
  bajo?: 'mece' | 'marcha' | 'largo';
  /** un dibujo de seis corcheas por golpe, o varios que se turnan: X fuerte, x normal, o apenas */
  golpes?: Partial<Record<Golpe, string>>;
}

export interface Musica {
  /** negras con puntillo por minuto */
  pulso: number;
  secciones: Record<string, Seccion>;
  /** órdenes posibles; al terminar uno se sortea el siguiente */
  formas: string[][];
  /** segundos de silencio entre una vuelta y otra */
  respiro: [number, number];
}

const SALUDO = 'D5:1 E5:1 F#5:1 A5:2 F#5:1 | B5:2 A5:1 F#5:3 | G5:1 F#5:1 E5:1 G5:2 E5:1 | F#5:2 E5:1 A4:3 | D5:1 E5:1 F#5:1 A5:2 B5:1 | A5:2 F#5:1 D5:3 | E5:1 F#5:1 G5:1 F#5:1 E5:1 C#5:1 | D5:4 -:2 |';
const SEGUNDA = 'A4:1 C#5:1 D5:1 F#5:2 D5:1 | F#5:3 D5:3 | D5:3 B4:3 | C#5:3 A4:3 | A4:1 C#5:1 D5:1 F#5:2 G5:1 | F#5:2 D5:1 B4:3 | B4:1 D5:1 E5:1 C#5:2 A4:1 | F#4:4 -:2 |';
const CONTRA = '-:3 A5:1 F#5:1 D5:1 | -:3 F#5:1 D5:1 B4:1 | -:3 D5:1 G5:1 B5:1 | -:3 C#5:1 E5:1 A5:1 | -:3 A5:1 F#5:1 D5:1 | -:3 F#5:1 B5:1 F#5:1 | B4:2 D5:1 C#5:2 E5:1 | D5:1 F#5:1 A5:1 D6:3 |';

const ALDEA: Musica = {
  pulso: 63,
  respiro: [7, 14],
  formas: [
    ['saludo', 'paseo', 'camino', 'ronda', 'siesta', 'taller', 'camino', 'ronda'],
    ['siesta', 'saludo', 'paseo', 'taller', 'camino', 'ronda'],
    ['taller', 'paseo', 'camino', 'ronda', 'siesta', 'saludo'],
  ],
  secciones: {
    saludo: {
      acordes: 'D | Bm | G | A | D | Bm | G A | D', cuerda: '023432', bajo: 'largo',
      voces: [{ timbre: 'ocarina', vol: .64, pan: -.12, notas: SALUDO }],
    },
    paseo: {
      acordes: 'D | Bm | G | A | D | Bm | G A | D', cuerda: '023432', bajo: 'mece',
      voces: [{ timbre: 'ocarina', vol: .66, pan: -.12, notas: SALUDO }, { timbre: 'marimba', vol: .42, pan: .32, notas: CONTRA }],
      golpes: { udu_hondo: 'x.....', udu_tapa: '..o..x', semilla: 'xooxoo' },
    },
    camino: {
      acordes: 'G | D | Em | Bm | G | D | A | A', cuerda: '032432', bajo: 'mece',
      voces: [
        { timbre: 'ocarina', vol: .68, pan: -.12, notas: 'B5:3 A5:1 G5:1 F#5:1 | A5:2 F#5:1 D5:3 | E5:2 F#5:1 G5:2 A5:1 | F#5:4 -:2 | B5:2 C#6:1 D6:2 B5:1 | A5:3 F#5:2 A5:1 | G5:1 F#5:1 E5:1 F#5:2 E5:1 | E5:3 A4:3 |' },
        { timbre: 'marimba', vol: .4, pan: .32, notas: '-:6 | -:3 A4:1 D5:1 F#5:1 | -:6 | -:2 B4:1 D5:1 F#5:1 B5:1 | -:6 | -:3 D5:1 F#5:1 A5:1 | -:6 | -:3 C#5:1 E5:1 G5:1 |' },
      ],
      golpes: { udu_hondo: 'X..o..|X..o.x', udu_tapa: '..x..x', udu_dedo: '.o..o.', semilla: 'xooxoo' },
    },
    ronda: {
      acordes: 'D | Bm | G | A | D | Bm | G A | D', cuerda: '032432', bajo: 'mece',
      voces: [{ timbre: 'ocarina', vol: .64, pan: -.22, notas: SALUDO }, { timbre: 'ocarina', vol: .42, pan: .24, notas: SEGUNDA }, { timbre: 'marimba', vol: .34, pan: .36, notas: CONTRA }],
      golpes: { udu_hondo: 'X..o..|X.x.x.', udu_tapa: '..x..x|.x.x.x', udu_dedo: '.o..o.', semilla: 'xooxoo' },
    },
    taller: {
      acordes: 'Bm | G | D | A | Bm | G | Em A | D', cuerda: '0.3.2.', bajo: 'largo',
      voces: [
        { timbre: 'marimba', vol: .78, pan: .1, notas: 'F#5:2 D5:2 B4:2 | G5:2 D5:2 B4:2 | A5:2 F#5:2 D5:2 | E5:1 F#5:1 E5:1 C#5:1 A4:2 | F#5:1 G5:1 F#5:1 D5:1 B4:2 | B5:2 G5:2 D5:2 | G5:1 F#5:1 E5:1 C#5:1 E5:1 A4:1 | D5:3 -:3 |' },
        { timbre: 'campanita', vol: .16, pan: -.4, notas: '-:6 | -:6 | -:6 | -:4 E6:2 | -:6 | -:6 | -:6 | -:3 A6:1 F#6:2 |' },
      ],
      golpes: { udu_hondo: 'X.o.o.', udu_tapa: '.x.x.x', udu_dedo: 'o.o.o.', semilla: 'o.o.o.' },
    },
    siesta: {
      acordes: 'D | A | Bm | F#m | G | D | Em | A', cuerda: '0.2.3.', bajo: 'largo',
      voces: [
        { timbre: 'cuerda', vol: .74, pan: .08, notas: 'F#5:3 A5:3 | E5:6 | D5:3 F#5:3 | C#5:6 | B4:3 D5:3 | A4:3 D5:2 E5:1 | G5:4 F#5:1 E5:1 | E5:6 |' },
        { timbre: 'ocarina', vol: .2, pan: -.24, notas: 'F#4:6 | A4:6 | F#4:6 | A4:6 | G4:6 | F#4:6 | G4:6 | A4:6 |' },
        { timbre: 'campanita', vol: .2, pan: -.4, notas: '-:6 | -:3 E6:3 | -:6 | -:3 F#6:1 C#6:2 | -:6 | -:3 A6:3 | -:6 | -:3 E6:1 A6:2 |' },
      ],
    },
  },
};

const LLAMADA = 'B3:2 B3:1 D4:2 E4:1 | F#4:3 E4:1 D4:1 E4:1 | D4:2 B3:1 G4:2 F#4:1 | E4:3 C#4:3 | B3:2 B3:1 D4:2 E4:1 | F#4:2 A4:1 B4:3 | G4:1 F#4:1 E4:1 C#4:1 E4:1 A4:1 | B3:4 -:2 |';

const BATALLA: Musica = {
  pulso: 118,
  respiro: [0, 0],
  formas: [['entrada', 'llamada', 'llamada2', 'carrera', 'llamada2', 'cerco', 'carrera'], ['cerco', 'llamada2', 'carrera', 'llamada', 'cerco', 'carrera', 'llamada2']],
  secciones: {
    entrada: {
      acordes: 'Bm | Bm | Bm | Bm', cuerda: '......|......|0.0.0.|0.0.0.', voces: [],
      golpes: { tambor_g: 'X..X..|X.X.X.', tambor_m: '..o..o|.o.o.o', tambor_a: '......|......|x.x.x.|xxxxxx' },
    },
    llamada: {
      acordes: 'Bm | Bm | G | A | Bm | Bm | G A | Bm', cuerda: '023432', bajo: 'marcha',
      voces: [{ timbre: 'cuerno', vol: .74, pan: -.1, notas: LLAMADA }],
      golpes: { tambor_g: 'X..x..|X.x.x.', tambor_m: '.ox.ox', tambor_a: '..x..x|.x.x.x' },
    },
    llamada2: {
      acordes: 'Bm | Bm | G | A | Bm | Bm | G A | Bm', cuerda: '023432', bajo: 'marcha',
      voces: [
        { timbre: 'cuerno', vol: .74, pan: -.16, notas: LLAMADA },
        { timbre: 'marimba', vol: .5, pan: .3, notas: '-:3 F#5:1 D5:1 F#5:1 | B5:1 F#5:1 D5:1 -:3 | -:3 B4:1 D5:1 G5:1 | A5:1 E5:1 C#5:1 -:3 | -:3 F#5:1 D5:1 F#5:1 | -:3 D6:1 B5:1 F#5:1 | D5:2 G5:1 E5:2 C#5:1 | B4:1 D5:1 F#5:1 B5:3 |' },
      ],
      golpes: { tambor_g: 'X..x..|X.x.x.', tambor_m: '.ox.ox', tambor_a: '..x..x|.x.x.x', semilla_f: 'xooxoo' },
    },
    carrera: {
      acordes: 'Em | Em | Bm | Bm | G | A | F# | F#', cuerda: '032432', bajo: 'marcha',
      voces: [
        { timbre: 'ocarina', vol: .8, pan: -.1, notas: 'E5:1 F#5:1 G5:1 B5:2 G5:1 | A5:2 G5:1 E5:3 | D5:1 E5:1 F#5:1 B5:2 F#5:1 | E5:2 D5:1 B4:3 | D5:2 E5:1 D5:2 B4:1 | C#5:2 D5:1 E5:3 | F#5:1 E5:1 D5:1 C#5:2 A#4:1 | C#5:3 F#5:3 |' },
        { timbre: 'cuerno', vol: .34, pan: .22, notas: 'E4:6 | B3:6 | D4:6 | F#4:6 | D4:6 | E4:6 | C#4:6 | A#3:3 C#4:3 |' },
      ],
      golpes: { tambor_g: 'X..X..', tambor_m: '.oo.oo', tambor_a: '..x..x', semilla_f: 'xooxoo' },
    },
    cerco: {
      acordes: 'Bm | A | G | A | Bm | A | G | F#', cuerda: '0.0.0.', bajo: 'marcha',
      voces: [
        { timbre: 'cuerno', vol: .62, pan: -.16, notas: 'B3:2 D4:2 F#4:2 | A3:2 C#4:2 E4:2 | G3:2 B3:2 D4:2 | A3:2 C#4:2 E4:2 | B3:2 D4:2 F#4:2 | A4:2 E4:2 C#4:2 | D4:2 B3:2 G3:2 | F#4:3 F#4:3 |' },
        { timbre: 'marimba', vol: .46, pan: .3, notas: 'B4:1 F#5:1 D5:1 F#5:1 B4:1 F#5:1 | A4:1 E5:1 C#5:1 E5:1 A4:1 E5:1 | B4:1 G5:1 D5:1 G5:1 B4:1 G5:1 | A4:1 E5:1 C#5:1 E5:1 A4:1 E5:1 | B4:1 F#5:1 D5:1 F#5:1 B4:1 F#5:1 | A4:1 E5:1 C#5:1 E5:1 A4:1 E5:1 | B4:1 G5:1 D5:1 G5:1 B4:1 G5:1 | A#4:1 F#5:1 C#5:1 F#5:1 A#4:1 F#5:1 |' },
      ],
      golpes: { tambor_g: 'X.x.x.|X..x..', tambor_m: 'o.xo.x', tambor_a: '.x.x.x' },
    },
  },
};

const SUBE = 'E4:3 G4:2 A4:1 | B4:4 A4:1 G4:1 | C5:3 G4:2 A4:1 | A4:3 F#4:3 | E4:3 G4:2 A4:1 | B4:3 D5:3 | C5:2 A4:1 B4:1 A4:1 F#4:1 | E4:4 -:2 |';
const RONDA = 'G4:1 B4:1 D5:1 G4:1 B4:1 D5:1 | F#4:1 A4:1 D5:1 F#4:1 A4:1 D5:1 | E4:1 G4:1 B4:1 E4:1 G4:1 B4:1 | E4:1 G4:1 C5:1 E4:1 G4:1 C5:1 | G4:1 B4:1 D5:1 G4:1 B4:1 D5:1 | F#4:1 A4:1 D5:1 F#4:1 A4:1 D5:1 | E4:1 G4:1 C5:1 E4:1 G4:1 C5:1 | F#4:1 B4:1 D#5:1 F#4:1 B4:1 D#5:1 |';

/** Tomar una fortaleza: más lento que la batalla y con más pisada. */
const ASALTO: Musica = {
  pulso: 102,
  respiro: [0, 0],
  formas: [['cerco', 'marcha', 'brecha', 'marcha', 'aire', 'cerco'], ['marcha', 'aire', 'brecha', 'cerco', 'marcha', 'aire']],
  secciones: {
    cerco: {
      acordes: 'Em | Em | D | D | C | C | B | B', cuerda: '0..0..|0.0...', bajo: 'largo',
      voces: [
        { timbre: 'marimba', vol: .6, pan: .24, notas: 'E4:1 -:1 E4:1 G4:1 -:1 E4:1 | E4:1 -:1 E4:1 B4:1 A4:1 G4:1 | D4:1 -:1 D4:1 F#4:1 -:1 D4:1 | D4:1 -:1 D4:1 A4:1 G4:1 F#4:1 | C4:1 -:1 C4:1 E4:1 -:1 C4:1 | C4:1 -:1 C4:1 G4:1 F#4:1 E4:1 | B3:1 -:1 B3:1 D#4:1 -:1 B3:1 | B3:1 D#4:1 F#4:1 B4:3 |' },
        { timbre: 'cuerno', vol: .46, pan: -.2, notas: 'B3:6 | E4:6 | A3:6 | F#4:6 | G3:6 | E4:6 | F#4:3 D#4:3 | B3:6 |' },
      ],
      golpes: { tambor_g: 'X....x|X..x..', tambor_m: '..o..o|..o.oo', tambor_a: '...x..' },
    },
    marcha: {
      acordes: 'Em | Em | C | D | Em | G | Am B | Em', cuerda: '032432', bajo: 'marcha',
      voces: [{ timbre: 'cuerno', vol: .76, pan: -.12, notas: SUBE }],
      golpes: { tambor_g: 'X..x.x|X.xx..', tambor_m: '..o..o|.o..oo', tambor_a: '..x..x', semilla_f: 'x.ox.o' },
    },
    aire: {
      acordes: 'G | D | Em | C | G | D | C | B', cuerda: '023432', bajo: 'marcha',
      voces: [
        { timbre: 'ocarina', vol: .78, pan: -.1, notas: 'B4:1 D5:1 G5:1 B5:2 A5:1 | F#5:3 D5:2 E5:1 | G5:2 F#5:1 E5:2 B4:1 | C5:1 E5:1 G5:1 E5:3 | D5:1 G5:1 B5:1 D6:2 B5:1 | A5:2 F#5:1 D5:3 | E5:1 F#5:1 G5:1 C6:2 A5:1 | B5:3 D#5:3 |' },
        { timbre: 'marimba', vol: .4, pan: .32, notas: RONDA },
      ],
      golpes: { tambor_g: 'X..x..', tambor_m: '.oo.ox', tambor_a: '..x..x', semilla_f: 'xooxoo' },
    },
    brecha: {
      acordes: 'C | D | Em | Em | C | D | B | B', cuerda: '0.0.0.|012012', bajo: 'marcha',
      voces: [
        { timbre: 'cuerno', vol: .7, pan: -.2, notas: 'C4:1 E4:1 G4:1 -:3 | D4:1 F#4:1 A4:1 -:3 | E4:1 G4:1 B4:1 -:3 | G4:1 B4:1 E5:1 -:3 | C4:1 E4:1 G4:1 -:3 | D4:1 F#4:1 A4:1 -:3 | B3:1 D#4:1 F#4:1 -:3 | B4:3 F#4:3 |' },
        { timbre: 'ocarina', vol: .66, pan: .2, notas: '-:3 G5:2 E5:1 | -:3 A5:2 F#5:1 | -:3 B5:2 G5:1 | -:3 E6:2 B5:1 | -:3 G5:2 E5:1 | -:3 A5:2 F#5:1 | -:3 F#5:2 D#5:1 | B5:3 F#5:3 |' },
      ],
      golpes: { tambor_g: 'X.X...|X.X..x', tambor_m: '...x.x', tambor_a: '.x..x.', semilla_f: 'xxoxxo' },
    },
  },
};

/** De noche, la aldea canta bajito. */
const NOCHE: Musica = {
  pulso: 48,
  respiro: [9, 18],
  formas: [['arrullo', 'luna', 'arrullo'], ['luna', 'arrullo'], ['arrullo', 'luna', 'luna', 'arrullo']],
  secciones: {
    arrullo: {
      acordes: 'G | Em | C | D | G | Em | C D | G', cuerda: '0.2.3.', bajo: 'largo',
      voces: [
        { timbre: 'ocarina', vol: .42, pan: -.14, notas: 'D5:3 B4:2 C5:1 | B4:4 -:2 | E5:3 C5:2 D5:1 | D5:4 -:2 | G5:3 D5:2 E5:1 | E5:2 D5:1 B4:3 | C5:2 E5:1 D5:2 A4:1 | G4:4 -:2 |' },
        { timbre: 'campanita', vol: .15, pan: .4, notas: '-:6 | -:3 G6:3 | -:6 | -:3 F#6:3 | -:6 | -:3 B6:3 | -:6 | -:3 G6:1 B6:2 |' },
      ],
    },
    luna: {
      acordes: 'Em | Bm | C | G | Am | Em | C | D', cuerda: '0..3..', bajo: 'largo',
      voces: [
        { timbre: 'marimba', vol: .36, pan: .24, notas: 'E4:2 B4:1 G4:2 B4:1 | D4:2 B4:1 F#4:2 B4:1 | E4:2 C5:1 G4:2 C5:1 | D4:2 B4:1 G4:2 B4:1 | E4:2 C5:1 A4:2 C5:1 | E4:2 B4:1 G4:2 B4:1 | E4:2 C5:1 G4:2 C5:1 | D4:2 A4:1 F#4:2 A4:1 |' },
        { timbre: 'ocarina', vol: .3, pan: -.2, notas: 'G5:4 F#5:1 E5:1 | F#5:6 | E5:4 D5:1 C5:1 | D5:6 | C5:3 E5:3 | B4:6 | C5:2 D5:1 E5:2 C5:1 | D5:6 |' },
      ],
    },
  },
};

export const MUSICAS: Record<string, Musica> = { aldea: ALDEA, noche: NOCHE, batalla: BATALLA, asalto: ASALTO };

// ------------------------------------------------------------ lectura de la partitura
const LETRA: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** «F#5» → 78 */
export function midi(n: string): number {
  const m = /^([A-G])(#?)(\d)$/.exec(n);
  if (!m) throw new Error(`Nota mal escrita: ${n}`);
  return LETRA[m[1]!]! + (m[2] ? 1 : 0) + 12 * (Number(m[3]) + 1);
}

/** Notas de una voz: [corchea en que empieza, nota, duración]. */
export function leerVoz(texto: string): [number, number, number][] {
  const r: [number, number, number][] = [];
  const compases = texto.split('|').map((c) => c.trim()).filter(Boolean);
  compases.forEach((c, i) => {
    let t = 0;
    for (const n of c.split(/\s+/)) {
      const [nota, largo] = n.split(':') as [string, string], d = Number(largo);
      if (nota !== '-') r.push([i * 6 + t, midi(nota), d]);
      t += d;
    }
    if (t !== 6) throw new Error(`El compás ${i + 1} dura ${t} corcheas: ${c}`);
  });
  return r;
}

/** Las cinco notas de la cuerda para un acorde, de grave a aguda. */
export function acorde(nombre: string): number[] {
  const m = /^([A-G]#?)(m?)$/.exec(nombre);
  if (!m) throw new Error(`Acorde mal escrito: ${nombre}`);
  let r = midi(`${m[1]}2`);
  if (r < 42) r += 12;
  const t = m[2] ? 3 : 4;
  return [r, r + 7, r + 12, r + 12 + t, r + 19];
}

/** Acorde de cada media de compás. */
export const leerAcordes = (texto: string): string[] => texto.split('|').flatMap((c) => { const a = c.trim().split(/\s+/); return [a[0]!, a[1] ?? a[0]!]; });
