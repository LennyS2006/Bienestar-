import type { Costo, ResecoId, TropaId } from '../nucleo/tipos';

/** Construcciones de los Resecos. */
export interface Obra {
  nombre: string;
  texto: string;
  lado: number;
  vida: number;
  clase: 'nucleo' | 'torre' | 'muralla' | 'obra';
  ataque?: { dano: number; alcance: number; cadencia: number; proyectil: 'flecha' | 'olla'; radio?: number; minimo?: number };
  /** salen Resecos mientras siga en pie */
  suelta?: { tipo: ResecoId; cuantos: number; cada: number; max: number };
  /** marea a quien se acerca */
  marea?: number;
  /** parte del botín que guarda */
  botin?: number;
}

export const OBRAS: Record<string, Obra> = {
  r_corazon: { nombre: 'Vasija Rota', texto: 'El corazón de la fortaleza.', lado: 3, vida: 2300, clase: 'nucleo', botin: 2 },
  r_torre: { nombre: 'Torre de espinas', texto: 'Dispara a lo que se mueva, también a los dragones.', lado: 2, vida: 760, clase: 'torre', ataque: { dano: 21, alcance: 5, cadencia: 1, proyectil: 'flecha' } },
  r_escupidor: { nombre: 'Escupidor de brea', texto: 'Le pega fuerte a los grupos, pero no a quien está pegado.', lado: 2, vida: 700, clase: 'torre', ataque: { dano: 42, alcance: 6.5, cadencia: 2.8, proyectil: 'olla', radio: 1.2, minimo: 1.4 } },
  r_nido: { nombre: 'Nido de ramas', texto: 'Mientras siga en pie, salen más Resecos.', lado: 2, vida: 560, clase: 'obra', suelta: { tipo: 'zarzalobo', cuantos: 2, cada: 13, max: 4 } },
  r_almacen: { nombre: 'Botín', texto: 'Aquí guardan lo que se llevaron.', lado: 2, vida: 520, clase: 'obra', botin: 3 },
  r_choza: { nombre: 'Choza de cuero', texto: 'No hay nadie adentro. Mejor.', lado: 2, vida: 380, clase: 'obra', botin: 0.5 },
  r_totem: { nombre: 'Tótem mareador', texto: 'Quien se le acerca anda más lento.', lado: 1, vida: 420, clase: 'obra', marea: 2.6 },
  r_muro: { nombre: 'Empalizada', texto: 'Hay que romperla o rodearla.', lado: 1, vida: 330, clase: 'muralla' },
};

export interface Fortaleza {
  id: string;
  region: number;
  nombre: string;
  texto: string;
  /** misión que hay que haber ganado */
  pide: string;
  nivel: number;
  guardias: [ResecoId, number][];
  /** qué sale de los nidos */
  cria?: ResecoId;
  botin: Costo;
  xp: number;
  laureles: number;
  plano: string[];
}

/** Cada letra es una casilla: C corazón, T torre, E escupidor, N nido, B botín, H choza, o tótem, # empalizada. */
export const LETRAS: Record<string, string> = { C: 'r_corazon', T: 'r_torre', E: 'r_escupidor', N: 'r_nido', B: 'r_almacen', H: 'r_choza', o: 'r_totem', '#': 'r_muro' };

export const FORTALEZAS: Fortaleza[] = [
  {
    id: 'fuerte-1', region: 0, nombre: 'Corral de Espinas', texto: 'Una sola torre y mucha confianza. Buen lugar para aprender.', pide: 'llano-4', nivel: 1.6, guardias: [['cardoncho', 3]], botin: { oro: 260, madera: 220, brasa: 3 }, xp: 90, laureles: 8,
    plano: [
      '..HH.......',
      '..HH..BB...',
      '......BB...',
      '.###..#....',
      '.#CCC.#.TT.',
      '.#CCC...TT.',
      '.#CCC.#....',
      '.######.HH.',
      '........HH.',
    ],
  },
  {
    id: 'fuerte-2', region: 0, nombre: 'El Cántaro Vacío', texto: 'Se turnan para mirar adentro. Sigue vacío.', pide: 'dunas-1', nivel: 2.6, guardias: [['cardoncho', 4], ['zarzalobo', 2]], botin: { oro: 380, barro: 380, comida: 250, brasa: 4 }, xp: 120, laureles: 10,
    plano: [
      '...HH...BB...',
      '...HH...BB...',
      '.............',
      '..####.####..',
      '..#..CCC..#..',
      'TT#..CCC..#TT',
      'TT...CCC...TT',
      '..#.......#..',
      '..####.####..',
      '......o......',
      '..NN.....HH..',
      '..NN.....HH..',
    ],
  },
  {
    id: 'fuerte-3', region: 1, nombre: 'Nido del Remolino', texto: 'Dos nidos que no paran. Ciérralos antes de ir por el resto.', pide: 'dunas-2', nivel: 3.2, guardias: [['polvorin', 3], ['cardoncho', 4]], cria: 'polvorin', botin: { oro: 520, madera: 480, piedra: 200, brasa: 5 }, xp: 160, laureles: 12,
    plano: [
      '..NN......NN..',
      '..NN..TT..NN..',
      '......TT......',
      '..##########..',
      '..#..o.....#..',
      '..#....CCC.#..',
      '..#.BB.CCC....',
      '..#.BB.CCC.#..',
      '..#........#..',
      '..######.###..',
      '.....TT.......',
      '.HH..TT...HH..',
      '.HH.......HH..',
    ],
  },
  {
    id: 'fuerte-4', region: 1, nombre: 'Tres Agujas', texto: 'Las torres se cuidan entre ellas. Si cae una, las otras dos se quedan solas.', pide: 'dunas-4', nivel: 4.2, guardias: [['espinajo', 3], ['zarzalobo', 4]], botin: { oro: 680, barro: 600, piedra: 320, brasa: 6 }, xp: 200, laureles: 14,
    plano: [
      '......BB.......',
      '.HH...BB...HH..',
      '.HH........HH..',
      '...#########...',
      '...#.TT....#...',
      '...#.TT..o.#...',
      '...#...CCC.#...',
      '..EE...CCC.....',
      '..EE...CCC.#...',
      '...#.TT....#...',
      '...#.TT..TT#...',
      '...#.....TT#...',
      '...######.##...',
      '.BB........HH..',
      '.BB........HH..',
    ],
  },
  {
    id: 'fuerte-5', region: 2, nombre: 'Ventisquero', texto: 'La nieve tapó la puerta. Tuvieron que hacer otra, y también se tapó.', pide: 'cumbre-2', nivel: 6, guardias: [['pedrusco', 2], ['cardoncho', 6]], botin: { oro: 850, comida: 800, piedra: 450, brasa: 7 }, xp: 240, laureles: 16,
    plano: [
      '..HH.....NN.....',
      '..HH.TT..NN.HH..',
      '.....TT.....HH..',
      '..############..',
      '..#....#.....#..',
      '..#.BB.#.CCC.#..',
      '..#.BB...CCC.#..',
      'TT#....#.CCC.#TT',
      'TT#.o..#.....#TT',
      '..#....#..EE.#..',
      '..#.BB.#..EE.#..',
      '..#.BB.#.....#..',
      '..#####..#####..',
      '......o.........',
      '..HH....HH......',
      '..HH....HH......',
    ],
  },
  {
    id: 'fuerte-6', region: 2, nombre: 'La Muela', texto: 'Dos anillos. El de adentro es el que duele.', pide: 'cumbre-4', nivel: 8.5, guardias: [['pedrusco', 3], ['polvorin', 4]], cria: 'espinajo', botin: { oro: 1100, madera: 1000, piedra: 700, brasa: 9 }, xp: 300, laureles: 18,
    plano: [
      '...HH....BB....HH.',
      '...HH....BB....HH.',
      '.################.',
      '.#..............#.',
      '.#.TT...o....TT.#.',
      '.#.TT.#####..TT.#.',
      '.#....#...#.....#.',
      '.#.NN.#CCC#.EE..#.',
      '...NN.#CCC..EE..#.',
      '.#....#CCC#.....#.',
      '.#....#####..BB.#.',
      '.#.TT........BB.#.',
      '.#.TT...TT......#.',
      '.#......TT......#.',
      '.######.#########.',
      '..HH.........NN...',
      '..HH.........NN...',
    ],
  },
  {
    id: 'fuerte-7', region: 3, nombre: 'Salmuera', texto: 'Las paredes son de sal. Por eso le tienen tanto miedo a la lluvia.', pide: 'salina-2', nivel: 9, guardias: [['salitroso', 5], ['garzon', 3]], cria: 'salitroso', botin: { oro: 1400, barro: 1300, comida: 1000, brasa: 10 }, xp: 380, laureles: 20,
    plano: [
      '....TT.....HH.....',
      '.HH.TT..o..HH.TT..',
      '.HH...........TT..',
      '...###########....',
      '...#....#....#.HH.',
      'NN.#.BB.#.BB.#.HH.',
      'NN.#.BB...BB.#....',
      '...#....#....#EE..',
      '...###.CCC.###EE..',
      '...#...CCC...#....',
      '.EE#.o.CCC.o.#.NN.',
      '.EE#....#....#.NN.',
      '...#.TT.#.TT.#....',
      '.....TT.#.TT......',
      '...#....#....#....',
      '...###########....',
      '.HH.......o...HH..',
      '.HH...........HH..',
    ],
  },
  {
    id: 'fuerte-8', region: 3, nombre: 'El Laberinto Blanco', texto: 'Quien lo hizo tampoco sabe salir. Romper paredes no es trampa.', pide: 'salina-4', nivel: 9.5, guardias: [['salitroso', 6], ['pedrusco', 3]], cria: 'garzon', botin: { oro: 1700, piedra: 1300, madera: 1300, brasa: 12 }, xp: 440, laureles: 22,
    plano: [
      '..BB......HH......',
      '..BB..TT..HH...BB.',
      '......TT.......BB.',
      '.################.',
      '.#......#.......#.',
      '.#.EE.#.#.#####.#.',
      '.#.EE.#...#...#.#.',
      '.#....#####.TT#.#.',
      '.######.....TT#...',
      '.#....#.CCC.###.#.',
      '.#.TT.#.CCC...#.#.',
      '.#.TT.#.CCC.o.#.#.',
      '.#....#.......#.#.',
      '.#.o..######.##.#.',
      '.#........#..EE.#.',
      '.########.#..EE.#.',
      '.#.NN.....#.....#.',
      '.#.NN...HH###.###.',
      '.#......HH#.......',
      '.##########..NN...',
      '.............NN...',
    ],
  },
  {
    id: 'fuerte-9', region: 4, nombre: 'La Carbonera', texto: 'Todo lo que tocas te deja las manos negras.', pide: 'carbon-2', nivel: 11, guardias: [['tizonero', 6], ['cuervo_hollin', 4]], cria: 'tizonero', botin: { oro: 2000, madera: 2000, comida: 1400, brasa: 14 }, xp: 520, laureles: 24,
    plano: [
      '..HH..BB....BB..HH..',
      '..HH..BB....BB..HH..',
      '....................',
      '..################..',
      '..#..TT......TT..#..',
      'NN#..TT..EE..TT..#NN',
      'NN#......EE......#NN',
      '..#..##########..#..',
      '..#..#..o..o..#..#..',
      '..#..#..CCC......#..',
      '.....#..CCC...#.....',
      '..#..#..CCC...#..#..',
      '..#.....o..o..#..#..',
      '..#..##########..#..',
      '..#..TT..EE..TT..#..',
      '..#..TT..EE..TT..#..',
      '..#..............#..',
      '..######.##.######..',
      '....HH........HH....',
      '....HH........HH....',
    ],
  },
  {
    id: 'fuerte-10', region: 4, nombre: 'Fuelle Negro', texto: 'Sopla día y noche para que el fuego no se duerma.', pide: 'carbon-4', nivel: 11.5, guardias: [['pedrusco', 4], ['tizonero', 6]], cria: 'cuervo_hollin', botin: { oro: 2400, piedra: 2000, barro: 2000, brasa: 16 }, xp: 600, laureles: 26,
    plano: [
      '....NN....HH....NN....',
      '....NN....HH....NN....',
      '..##################..',
      '..#....#......#....#..',
      '..#.TT.#..TT..#.TT.#..',
      '..#.TT.#..TT..#.TT.#..',
      '..#....#......#....#..',
      '..####.##.##.##.####..',
      'BB#..................#',
      'BB#.EE.#.CCC.#..EE.o.#',
      '..#.EE.#.CCC.#..EE...#',
      'BB#....#.CCC.#.......#',
      'BB#..................#',
      '..####.##.##.##.####..',
      '..#....#......#....#..',
      '..#.TT.#..TT..#.TT.#..',
      '..#.TT.#..TT..#.TT.#..',
      '..#....#......#....#..',
      '..########..########..',
      '..HH....o....o....HH..',
      '..HH....NN........HH..',
      '........NN............',
    ],
  },
  {
    id: 'fuerte-11', region: 5, nombre: 'Boca de Horno', texto: 'El calor se siente desde la puerta. La puerta también se siente.', pide: 'crater-2', nivel: 16, guardias: [['vidriado', 6], ['escoria', 2]], cria: 'vidriado', botin: { oro: 2900, madera: 2600, piedra: 2400, brasa: 18 }, xp: 700, laureles: 28,
    plano: [
      '..BB....HH..HH....BB..',
      '..BB....HH..HH....BB..',
      '......................',
      '..#######....#######..',
      '..#.TT..######..TT.#..',
      '..#.TT....EE....TT.#..',
      '..#.......EE.......#..',
      '..###..########..###..',
      'NN..#..#......#..#..NN',
      'NN..#..#.CCC..#..#..NN',
      '..o....#.CCC..#....o..',
      '..o....#.CCC.......o..',
      '....#..#......#..#....',
      '....#..###..###..#....',
      '..###....o..o....###..',
      '..#..EE..TT..EE....#..',
      '..#..EE..TT..EE....#..',
      '..#.TT..........TT.#..',
      '..#.TT.##....##.TT.#..',
      '..######......######..',
      '....HH....BB....HH....',
      '....HH....BB....HH....',
    ],
  },
  {
    id: 'fuerte-12', region: 5, nombre: 'La Primera Vasija', texto: 'Alguien la hizo con cuidado. Alguien la dejó caer. Es hora de juntar los pedazos.', pide: 'crater-4', nivel: 15, guardias: [['escoria', 4], ['vidriado', 6], ['cuervo_hollin', 4]], cria: 'escoria', botin: { oro: 4000, piedra: 3500, comida: 3000, brasa: 30 }, xp: 1000, laureles: 40,
    plano: [
      'HH...BB..NN..BB....HH.',
      'HH...BB..NN..BB....HH.',
      '..##################..',
      '..#..TT...oo...TT..#..',
      '..#..TT........TT..#..',
      '..#..##############.#.',
      '..#..#..EE....EE..#.#.',
      '..#..#..EE....EE..#.#.',
      '..#..#...######...#.#.',
      'NN#.TT..#......#..#.#.',
      'NN#.TT..#.CCC..#.TT.#.',
      '..#..#..#.CCC..#.TT.#.',
      '..#..#..#.CCC.....#.#.',
      '..#..#..#......#..#.#.',
      '..#..#...######...#.#.',
      '..#..#..EE....EE..#.#.',
      '..#..#..EE.TT.EE..#.#.',
      '..#..#.....TT.....#.#.',
      '..#..######..######.#.',
      '..#..TT...oo...TT...#.',
      '..#..TT........TT...#.',
      '..#######.NN.#######..',
      '..HH......NN......HH..',
      '..HH..BB......BB..HH..',
      '......BB......BB......',
    ],
  },
];
export const fortalezaPorId = (id: string): Fortaleza | undefined => FORTALEZAS.find((f) => f.id === id);

/** Una pieza puesta en el mapa de un asalto. */
export interface Puesta { t: string; x: number; y: number; w: number; h: number; n: number }
/** Lo que hace falta para pelear en una fortaleza o en una aldea. */
export interface Plano {
  id: string;
  nombre: string;
  region: number;
  lado: number;
  nivel: number;
  piezas: Puesta[];
  /** casillas por donde no se pasa: agua, rocas, adornos */
  solido(x: number, y: number): boolean;
  /** quién la cuida: Resecos, o la gente de la otra aldea en un desafío */
  guardias: [ResecoId | TropaId, number][];
  cria?: ResecoId;
  /** segundos que dura el asalto */
  tiempo: number;
}

/** Casillas libres que quedan alrededor de una fortaleza para que baje la gente. */
export const ORILLA = 5;

/** Pasa el dibujo con letras a piezas. */
export function planoDe(f: Fortaleza): Plano {
  const alto = f.plano.length, ancho = Math.max(...f.plano.map((l) => l.length)), lado = Math.max(alto, ancho) + ORILLA * 2;
  const dx = Math.floor((lado - ancho) / 2), dy = Math.floor((lado - alto) / 2);
  const vista = new Set<string>(), piezas: Puesta[] = [];
  f.plano.forEach((linea, j) => [...linea].forEach((c, i) => {
    const t = LETRAS[c];
    if (!t || vista.has(`${i},${j}`)) return;
    const l = OBRAS[t].lado;
    for (let b = 0; b < l; b++) for (let a = 0; a < l; a++) {
      if (f.plano[j + b]?.[i + a] !== c || vista.has(`${i + a},${j + b}`)) throw new Error(`${f.id}: ${t} mal dibujada en ${i},${j}`);
      vista.add(`${i + a},${j + b}`);
    }
    piezas.push({ t, x: i + dx, y: j + dy, w: l, h: l, n: 1 });
  }));
  return { id: f.id, nombre: f.nombre, region: f.region, lado, nivel: f.nivel, piezas, solido: () => false, guardias: f.guardias, cria: f.cria, tiempo: 180 };
}
