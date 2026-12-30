import type { Costo, Recurso, TropaId } from '../nucleo/tipos';

export type Grupo = 'vivienda' | 'recursos' | 'tropas' | 'defensa' | 'magia';

export interface Edificio {
  nombre: string;
  grupo: Grupo;
  /** qué hace, en una frase */
  texto: string;
  casillas: [number, number];
  /** cuántos se permiten con la Gran Tinaja en cada nivel, del 1 al 5 */
  maximo: [number, number, number, number, number];
  costo: Costo;
  seg: number;
  vida: number;
  /** vecinos que trabajan ahí */
  gente?: number;
  /** vecinos que aloja */
  vecinos?: number;
  produce?: Recurso;
  /** unidades por minuto en nivel 1 */
  tasa?: number;
  /** cuánto acumula antes de parar */
  tope?: number;
  /** capacidad extra de almacén, por recurso */
  guarda?: number;
  /** lugares para tropas */
  cupo?: number;
  entrena?: TropaId[];
  /** solo se coloca sobre el agua */
  agua?: boolean;
  nivelMax?: number;
  ataque?: { dano: number; alcance: number; cadencia: number; proyectil: 'flecha' | 'olla' | 'rayo'; radio?: number; salta?: number };
}

export const EDIFICIOS: Record<string, Edificio> = {
  centro: {
    nombre: 'Gran Tinaja', grupo: 'vivienda', casillas: [4, 4], maximo: [1, 1, 1, 1, 1], costo: {}, seg: 0, vida: 2600,
    vecinos: 5, texto: 'El corazón de la aldea. Al mejorarla se desbloquean edificios nuevos.',
  },

  // ---- vivienda
  choza: {
    nombre: 'Choza de barro', grupo: 'vivienda', casillas: [1, 1], maximo: [4, 6, 8, 10, 12], costo: { madera: 30, barro: 20 }, seg: 5, vida: 160,
    vecinos: 2, produce: 'oro', tasa: 1.5, tope: 15, texto: 'Aloja vecinos, que además pagan un poco de oro.',
  },
  casa: {
    nombre: 'Casa', grupo: 'vivienda', casillas: [2, 2], maximo: [1, 3, 5, 6, 7], costo: { madera: 90, barro: 80, oro: 30 }, seg: 30, vida: 320,
    vecinos: 5, produce: 'oro', tasa: 3.5, tope: 45, texto: 'Más vecinos y más oro que una choza.',
  },
  casona: {
    nombre: 'Casona', grupo: 'vivienda', casillas: [3, 3], maximo: [0, 1, 3, 4, 6], costo: { madera: 420, barro: 380, piedra: 220, oro: 250 }, seg: 420, vida: 700,
    vecinos: 13, produce: 'oro', tasa: 9, tope: 160, texto: 'El hogar de varias familias.',
  },
  granero: {
    nombre: 'Granero', grupo: 'vivienda', casillas: [2, 2], maximo: [1, 2, 4, 5, 6], costo: { madera: 110, barro: 90 }, seg: 35, vida: 420,
    guarda: 400, texto: 'Aumenta lo que puedes guardar de cada recurso.',
  },
  mercado: {
    nombre: 'Mercado', grupo: 'vivienda', casillas: [3, 3], maximo: [0, 1, 1, 1, 1], costo: { madera: 260, barro: 220, oro: 120 }, seg: 120, vida: 460,
    gente: 2, texto: 'Cambia lo que te sobra por lo que te falta.',
  },
  embarcadero: {
    nombre: 'Embarcadero', grupo: 'vivienda', casillas: [2, 2], maximo: [0, 1, 1, 1, 1], costo: { madera: 320, oro: 150 }, seg: 150, vida: 300,
    gente: 1, agua: true, texto: 'Cada pocas horas llega un bote con un cofre. Se construye sobre el agua.',
  },

  // ---- recursos
  huerta: {
    nombre: 'Huerta', grupo: 'recursos', casillas: [3, 3], maximo: [2, 3, 4, 5, 6], costo: { madera: 40, oro: 25 }, seg: 10, vida: 240,
    gente: 2, produce: 'comida', tasa: 14, tope: 70, texto: 'Da comida para tropas y dragones.',
  },
  barro_fresco: {
    nombre: 'Yacimiento de barro', grupo: 'recursos', casillas: [1, 1], maximo: [2, 4, 6, 7, 8], costo: { madera: 35, oro: 15 }, seg: 8, vida: 120,
    gente: 1, produce: 'barro', tasa: 8, tope: 45, texto: 'De aquí sale el barro para construir.',
  },
  aserradero: {
    nombre: 'Aserradero', grupo: 'recursos', casillas: [3, 3], maximo: [1, 2, 3, 4, 5], costo: { barro: 60, oro: 45 }, seg: 15, vida: 300,
    gente: 2, produce: 'madera', tasa: 13, tope: 80, texto: 'Corta madera todo el día.',
  },
  mina: {
    nombre: 'Mina de oro', grupo: 'recursos', casillas: [3, 3], maximo: [1, 1, 2, 3, 4], costo: { madera: 120, barro: 110 }, seg: 45, vida: 380,
    gente: 3, produce: 'oro', tasa: 11, tope: 80, texto: 'La mejor fuente de oro.',
  },
  cantera: {
    nombre: 'Cantera', grupo: 'recursos', casillas: [3, 3], maximo: [0, 1, 2, 3, 4], costo: { madera: 180, oro: 120 }, seg: 60, vida: 380,
    gente: 3, produce: 'piedra', tasa: 9, tope: 80, texto: 'Saca piedra para defensas y edificios grandes.',
  },
  molino: {
    nombre: 'Molino de viento', grupo: 'recursos', casillas: [2, 2], maximo: [0, 1, 2, 2, 3], costo: { madera: 200, barro: 160, piedra: 60 }, seg: 90, vida: 380,
    gente: 1, texto: 'Las huertas que tiene cerca rinden la mitad más.',
  },

  // ---- tropas
  cuartel: {
    nombre: 'Cuartel', grupo: 'tropas', casillas: [3, 3], maximo: [1, 1, 1, 1, 1], costo: { madera: 120, barro: 100, oro: 40 }, seg: 40, vida: 620,
    gente: 2, cupo: 10, entrena: ['lancero', 'espadachina'], texto: 'Entrena a quienes pelean cuerpo a cuerpo.',
  },
  cocina: {
    nombre: 'Cocina común', grupo: 'tropas', casillas: [2, 2], maximo: [1, 2, 3, 3, 4], costo: { madera: 100, barro: 110 }, seg: 40, vida: 340,
    gente: 1, cupo: 4, texto: 'Una tropa bien comida es más grande: da lugar para más gente.',
  },
  tiro: {
    nombre: 'Campo de tiro', grupo: 'tropas', casillas: [3, 3], maximo: [0, 1, 1, 1, 1], costo: { madera: 260, barro: 120, oro: 100 }, seg: 90, vida: 420,
    gente: 1, entrena: ['arquera'], texto: 'Entrena arqueras.',
  },
  corral: {
    nombre: 'Corral de armadillos', grupo: 'tropas', casillas: [3, 3], maximo: [0, 1, 1, 1, 1], costo: { madera: 380, barro: 200, comida: 200 }, seg: 150, vida: 480,
    gente: 2, entrena: ['jinete'], texto: 'Entrena jinetes que embisten.',
  },
  curanderia: {
    nombre: 'Curandería', grupo: 'tropas', casillas: [2, 2], maximo: [0, 1, 1, 1, 1], costo: { madera: 240, barro: 260, oro: 140 }, seg: 120, vida: 340,
    gente: 1, entrena: ['curandera'], texto: 'Entrena curanderas y recupera a parte de los caídos.',
  },
  fragua: {
    nombre: 'Fragua', grupo: 'tropas', casillas: [2, 2], maximo: [0, 1, 1, 1, 1], costo: { madera: 220, barro: 280, piedra: 120 }, seg: 120, vida: 460,
    gente: 1, texto: 'Mejora las armas de tus tropas.',
  },
  taller: {
    nombre: 'Taller de asedio', grupo: 'tropas', casillas: [3, 3], maximo: [0, 0, 1, 1, 1], costo: { madera: 1400, barro: 900, piedra: 700 }, seg: 900, vida: 560,
    gente: 3, entrena: ['ollero', 'cucharon', 'golem'], texto: 'Construye máquinas y gólems de barro.',
  },

  casa_heroes: {
    nombre: 'Salón de los Héroes', grupo: 'tropas', casillas: [3, 3], maximo: [0, 1, 1, 1, 1], costo: { madera: 360, barro: 360, piedra: 160, oro: 220 }, seg: 180, vida: 760,
    gente: 1, texto: 'Aquí se reúnen los héroes. A más nivel, más héroes y más fuertes.',
  },

  // ---- magia
  horno: {
    nombre: 'Horno de dragones', grupo: 'magia', casillas: [4, 4], maximo: [1, 1, 1, 1, 1], costo: { barro: 160, madera: 120, oro: 40 }, seg: 40, vida: 800,
    gente: 1, texto: 'Aquí se calientan los huevos hasta que nace un dragón.',
  },
  santuario: {
    nombre: 'Santuario del humo', grupo: 'magia', casillas: [2, 2], maximo: [0, 0, 1, 1, 1], costo: { barro: 1300, piedra: 800, oro: 900 }, seg: 900, vida: 420,
    gente: 1, entrena: ['maga'], texto: 'Entrena magas del humo.',
  },
  nidal: {
    nombre: 'Nidal', grupo: 'magia', casillas: [3, 3], maximo: [0, 0, 1, 1, 1], costo: { madera: 900, barro: 900, piedra: 500, comida: 600 }, seg: 900, vida: 520,
    gente: 1, texto: 'Dos dragones adultos se hacen amigos y dejan un huevo distinto. También salen a volar y traen cosas.',
  },
  observatorio: {
    nombre: 'Observatorio', grupo: 'magia', casillas: [2, 2], maximo: [0, 0, 1, 1, 1], costo: { madera: 1200, piedra: 1000, oro: 1100 }, seg: 1200, vida: 420,
    gente: 1, nivelMax: 1, texto: 'Guía a un segundo dragón en las batallas.',
  },

  // ---- defensa
  muralla: {
    nombre: 'Muralla', grupo: 'defensa', casillas: [1, 1], maximo: [0, 24, 50, 80, 120], costo: { piedra: 20 }, seg: 0, vida: 320,
    texto: 'Frena a los Resecos. Se une sola con los tramos vecinos.',
  },
  torre_vigia: {
    nombre: 'Torre de vigía', grupo: 'defensa', casillas: [1, 1], maximo: [0, 3, 5, 6, 8], costo: { madera: 140, piedra: 110 }, seg: 60, vida: 420,
    ataque: { dano: 15, alcance: 5.5, cadencia: 1, proyectil: 'flecha' }, texto: 'Dispara flechas a quien se acerque.',
  },
  torre_ollas: {
    nombre: 'Torre lanzaollas', grupo: 'defensa', casillas: [2, 2], maximo: [0, 0, 2, 3, 4], costo: { barro: 900, piedra: 1100, oro: 600 }, seg: 600, vida: 820,
    ataque: { dano: 46, alcance: 5.5, cadencia: 2.6, proyectil: 'olla', radio: 1.3 }, texto: 'Lanza ollas que revientan contra grupos.',
  },
  torre_cristal: {
    nombre: 'Torre de cristal', grupo: 'defensa', casillas: [2, 2], maximo: [0, 0, 0, 1, 2], costo: { piedra: 1500, oro: 1400, barro: 900 }, seg: 900, vida: 900,
    ataque: { dano: 44, alcance: 5, cadencia: 1.8, proyectil: 'rayo', salta: 3 }, texto: 'Su rayo salta de un Reseco a otro.',
  },
};

/** Cuánto crece cada cosa en cada nivel, del 1 al 5. */
export const CRECE = {
  costo: [1, 2.6, 7, 15, 30], seg: [1, 5, 16, 36, 72], tasa: [1, 1.7, 2.7, 4, 5.6], tope: [1, 2.4, 5, 9, 15], vecinos: [1, 1.6, 2.4, 3.2, 4.2],
  guarda: [1, 2, 4, 7, 11], cupo: [1, 1.6, 2.4, 2.8, 3.2], vida: [1, 1.5, 2.2, 3, 4], dano: [1, 1.4, 1.9, 2.5, 3.2],
};
/** Nivel más alto de los edificios y de la Gran Tinaja. */
export const NIVEL_MAX = 5;

export const TINAJA: { costo: Costo; seg: number; guarda: number }[] = [
  { costo: {}, seg: 0, guarda: 500 },
  { costo: { madera: 420, barro: 420, oro: 260 }, seg: 180, guarda: 1200 },
  { costo: { madera: 2400, barro: 2400, piedra: 1600, oro: 2000 }, seg: 2400, guarda: 3000 },
  { costo: { madera: 7500, barro: 7500, piedra: 6000, oro: 7000 }, seg: 7200, guarda: 6000 },
  { costo: { madera: 17000, barro: 17000, piedra: 14000, oro: 16000, brasa: 60 }, seg: 18000, guarda: 11000 },
];

export interface Adorno {
  casillas: [number, number];
  costo: Costo;
  /** puntos de encanto: cada uno sube un poco el oro de las casas */
  encanto: number;
  tinaja?: number;
  agua?: boolean;
}

export const ADORNOS: Record<string, Adorno> = {
  farol: { casillas: [1, 1], costo: { oro: 25 }, encanto: 2 },
  banco: { casillas: [1, 1], costo: { madera: 30 }, encanto: 2 },
  macetas: { casillas: [1, 1], costo: { barro: 30 }, encanto: 2 },
  cerca: { casillas: [1, 1], costo: { madera: 8 }, encanto: 1 },
  barril: { casillas: [1, 1], costo: { madera: 15 }, encanto: 1 },
  caja: { casillas: [1, 1], costo: { madera: 15 }, encanto: 1 },
  cartel: { casillas: [1, 1], costo: { madera: 12 }, encanto: 1 },
  fogata: { casillas: [1, 1], costo: { madera: 45 }, encanto: 3 },
  pozo: { casillas: [1, 1], costo: { barro: 40, oro: 40 }, encanto: 4 },
  espantapajaros: { casillas: [1, 1], costo: { madera: 40, comida: 20 }, encanto: 3 },
  carreta: { casillas: [1, 1], costo: { oro: 60, comida: 40 }, encanto: 4 },
  estandarte: { casillas: [1, 1], costo: { oro: 35 }, encanto: 2 },
  arco_flores: { casillas: [1, 1], costo: { oro: 110 }, encanto: 6 },
  totem: { casillas: [1, 1], costo: { barro: 120, oro: 60 }, encanto: 7 },
  estatua: { casillas: [1, 1], costo: { barro: 160, oro: 190 }, encanto: 10 },
  fuente: { casillas: [2, 2], costo: { oro: 320, piedra: 140 }, encanto: 18, tinaja: 2 },
  reloj_sol: { casillas: [1, 1], costo: { piedra: 90, oro: 60 }, encanto: 7, tinaja: 2 },
  molinillo: { casillas: [1, 1], costo: { oro: 90 }, encanto: 6, tinaja: 2 },
  cometa: { casillas: [1, 1], costo: { oro: 130, madera: 40 }, encanto: 8, tinaja: 2 },
  columpio: { casillas: [1, 1], costo: { madera: 140, oro: 60 }, encanto: 9, tinaja: 2 },
  horno_pan: { casillas: [1, 1], costo: { barro: 180, comida: 120 }, encanto: 10, tinaja: 2 },
  estanque: { casillas: [2, 2], costo: { oro: 420, barro: 300 }, encanto: 22, tinaja: 3 },
  glorieta: { casillas: [2, 2], costo: { madera: 900, oro: 700 }, encanto: 32, tinaja: 3 },
  globo: { casillas: [2, 2], costo: { oro: 1900, madera: 900 }, encanto: 48, tinaja: 4 },
  estatua_dragon: { casillas: [2, 2], costo: { oro: 3600, piedra: 2600 }, encanto: 70, tinaja: 5 },
  puente: { casillas: [2, 2], costo: { madera: 160 }, encanto: 6, tinaja: 2, agua: true },
  flores_a: { casillas: [1, 1], costo: { oro: 12 }, encanto: 1 },
  flores_b: { casillas: [1, 1], costo: { oro: 12 }, encanto: 1 },
  arbusto: { casillas: [1, 1], costo: { oro: 10 }, encanto: 1 },
  bayas: { casillas: [1, 1], costo: { oro: 16 }, encanto: 1 },
  roble: { casillas: [1, 1], costo: { oro: 20 }, encanto: 1 },
  pino: { casillas: [1, 1], costo: { oro: 20 }, encanto: 1 },
  naranjo: { casillas: [1, 1], costo: { oro: 35 }, encanto: 2 },
  abedul: { casillas: [1, 1], costo: { oro: 30 }, encanto: 2 },
  cipres: { casillas: [1, 1], costo: { oro: 30 }, encanto: 2 },
  palmera: { casillas: [1, 1], costo: { oro: 30 }, encanto: 2 },
  otono: { casillas: [1, 1], costo: { oro: 40 }, encanto: 2 },
  jacaranda: { casillas: [1, 1], costo: { oro: 60 }, encanto: 3 },
  ceibo: { casillas: [1, 1], costo: { oro: 60 }, encanto: 3 },
  sauce: { casillas: [1, 1], costo: { oro: 60 }, encanto: 3 },
};

/** Lo que hay suelto por la isla y se puede despejar. */
export const OBSTACULOS: Record<string, { casillas?: [number, number]; seg: number; da: Costo; xp: number }> = {
  roble: { seg: 4, da: { madera: 14 }, xp: 2 }, pino: { seg: 4, da: { madera: 14 }, xp: 2 }, abedul: { seg: 4, da: { madera: 12 }, xp: 2 },
  sauce: { seg: 5, da: { madera: 18 }, xp: 2 }, otono: { seg: 4, da: { madera: 14 }, xp: 2 }, jacaranda: { seg: 5, da: { madera: 18 }, xp: 2 },
  ceibo: { seg: 5, da: { madera: 18 }, xp: 2 }, naranjo: { seg: 4, da: { madera: 8, comida: 12 }, xp: 2 }, cipres: { seg: 4, da: { madera: 14 }, xp: 2 },
  palmera: { seg: 4, da: { madera: 12, comida: 6 }, xp: 2 }, pino_nevado: { seg: 4, da: { madera: 14 }, xp: 2 }, arbol_seco: { seg: 3, da: { madera: 9 }, xp: 1 },
  arbusto: { seg: 2, da: { madera: 4 }, xp: 1 }, bayas: { seg: 2, da: { comida: 12 }, xp: 1 }, tocon: { seg: 3, da: { madera: 8 }, xp: 1 },
  lena: { seg: 2, da: { madera: 20 }, xp: 1 }, hongo: { seg: 3, da: { comida: 15 }, xp: 2 }, cactus: { seg: 3, da: { comida: 8 }, xp: 1 },
  flores_a: { seg: 1, da: {}, xp: 0 }, flores_b: { seg: 1, da: {}, xp: 0 }, juncos: { seg: 2, da: { madera: 4 }, xp: 1 },
  roca_a: { seg: 5, da: { barro: 12, piedra: 6 }, xp: 2 }, roca_b: { seg: 8, da: { barro: 18, piedra: 14 }, xp: 3 },
  veta_oro: { seg: 10, da: { oro: 60 }, xp: 5 }, veta_cristal: { seg: 12, da: { brasa: 2 }, xp: 6 },
  ruina: { casillas: [2, 2], seg: 20, da: { oro: 80, piedra: 40, brasa: 3 }, xp: 12 },
};

/** Terrenos que se pueden pintar, y lo que cuesta cada casilla. */
export const TERRENOS: Record<string, { letra: string; costo?: Costo; pintable?: boolean }> = {
  pasto_1: { letra: 'a', pintable: true }, pasto_2: { letra: 'b', pintable: true }, pasto_3: { letra: 'c', pintable: true },
  tierra: { letra: 'd', pintable: true }, camino: { letra: 'e', pintable: true, costo: { oro: 2 } }, losa: { letra: 'f', pintable: true, costo: { barro: 3 } },
  arena: { letra: 'g', pintable: true }, agua: { letra: 'h' }, agua_honda: { letra: 'i' }, nieve: { letra: 'j' }, seco: { letra: 'k' }, cultivo: { letra: 'l', pintable: true, costo: { oro: 1 } },
};
export const TERRENO_DE: Record<string, string> = Object.fromEntries(Object.entries(TERRENOS).map(([id, t]) => [t.letra, id]));
