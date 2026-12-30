/**
 * El duelo de aldeas: una partida de estrategia, uno contra uno, que empieza con cuatro aldeanos y una Gran Tinaja.
 * Distancias en casillas y tiempos en segundos.
 */
export type RecursoD = 'comida' | 'madera' | 'piedra' | 'oro';
export const RECURSOS_D: RecursoD[] = ['comida', 'madera', 'piedra', 'oro'];
export type CostoD = Partial<Record<RecursoD, number>>;

export type UnidadId = 'aldeano' | 'lancero' | 'arquera' | 'espadachina' | 'jinete' | 'cucharon' | 'golem';
export type EdificioId = 'centro' | 'casa' | 'huerta' | 'deposito' | 'cuartel' | 'tiro' | 'torre' | 'castillo';

export interface DatosUnidad {
  nombre: string;
  plural: string;
  vida: number;
  dano: number;
  /** hasta dónde pega, contando desde el borde del otro */
  alcance: number;
  cadencia: number;
  vel: number;
  radio: number;
  coraza?: number;
  /** pega también a quienes estén cerca del blanco */
  area?: number;
  tiro?: 'flecha' | 'olla';
  /** no puede pegar más cerca que esto */
  minimo?: number;
  /** cuánto multiplica su golpe contra algunos; «edificio» vale para todas las construcciones */
  contra: Partial<Record<UnidadId | 'edificio', number>>;
  costo: CostoD;
  seg: number;
  /** lugar que ocupa en las casas */
  cupo: number;
  /** dónde se entrena */
  de: EdificioId;
  /** hace falta haber mejorado la Gran Tinaja */
  mejora?: boolean;
  texto: string;
}

export const UNIDADES: Record<UnidadId, DatosUnidad> = {
  aldeano: { nombre: 'Aldeano', plural: 'Aldeanos', vida: 60, dano: 5, alcance: 0.5, cadencia: 1.3, vel: 1.75, radio: 0.25, contra: { edificio: 0.5 }, costo: { comida: 50 }, seg: 8.5, cupo: 1, de: 'centro', texto: 'Junta frutas, madera, piedra y oro, y construye todo.' },
  lancero: { nombre: 'Lancero', plural: 'Lanceros', vida: 115, dano: 10, alcance: 0.55, cadencia: 1.2, vel: 1.65, radio: 0.28, contra: { jinete: 2.4, edificio: 0.55 }, costo: { comida: 40, madera: 25 }, seg: 9, cupo: 1, de: 'cuartel', texto: 'Barato. Frena a los jinetes.' },
  arquera: { nombre: 'Arquera', plural: 'Arqueras', vida: 78, dano: 10, alcance: 4.4, cadencia: 1.4, vel: 1.65, radio: 0.27, tiro: 'flecha', contra: { lancero: 1.35, golem: 0.8, edificio: 0.2 }, costo: { madera: 35, oro: 30 }, seg: 10, cupo: 1, de: 'tiro', texto: 'Dispara de lejos. Buena contra lanceros, floja contra casas.' },
  espadachina: { nombre: 'Espadachina', plural: 'Espadachinas', vida: 205, dano: 16, alcance: 0.5, cadencia: 1.1, vel: 1.6, radio: 0.3, coraza: 2, contra: { lancero: 1.25, edificio: 0.75 }, costo: { comida: 60, oro: 30 }, seg: 12, cupo: 1, de: 'cuartel', mejora: true, texto: 'Aguanta y pega fuerte. Pide la Tinaja mejorada.' },
  jinete: { nombre: 'Jinete de armadillo', plural: 'Jinetes', vida: 260, dano: 19, alcance: 0.6, cadencia: 1.2, vel: 2.7, radio: 0.4, coraza: 1, contra: { arquera: 1.6, aldeano: 1.5, cucharon: 1.8, edificio: 0.6 }, costo: { comida: 90, oro: 50 }, seg: 15, cupo: 2, de: 'castillo', texto: 'Rapidísimo. Persigue arqueras y aldeanos.' },
  cucharon: { nombre: 'Cucharón de asedio', plural: 'Cucharones', vida: 170, dano: 46, alcance: 6.8, cadencia: 3.6, vel: 1, radio: 0.44, area: 1.15, tiro: 'olla', minimo: 1.8, contra: { golem: 1.4, edificio: 3.2 }, costo: { madera: 120, oro: 80 }, seg: 21, cupo: 3, de: 'castillo', texto: 'Rompe edificios desde lejos. Hay que cuidarlo.' },
  golem: { nombre: 'Gólem de barro', plural: 'Gólems', vida: 720, dano: 34, alcance: 0.6, cadencia: 1.8, vel: 1.15, radio: 0.46, coraza: 5, area: 0.8, contra: { edificio: 1.7 }, costo: { comida: 150, piedra: 60, oro: 70 }, seg: 26, cupo: 4, de: 'castillo', texto: 'Una pared que camina. Lo más fuerte que hay.' },
};
export const UNIDAD_IDS = Object.keys(UNIDADES) as UnidadId[];

export interface DatosEdificio {
  nombre: string;
  /** casillas por lado */
  lado: number;
  vida: number;
  costo: CostoD;
  seg: number;
  /** cuánta gente más puede vivir en la aldea */
  cupo?: number;
  /** acá se deja lo que se junta */
  recibe?: boolean;
  dispara?: { dano: number; alcance: number; cadencia: number; flechas: number };
  /** hace falta haber mejorado la Gran Tinaja */
  mejora?: boolean;
  dibujo: string;
  texto: string;
}

export const EDIFICIOS_D: Record<EdificioId, DatosEdificio> = {
  centro: { nombre: 'Gran Tinaja', lado: 4, vida: 2400, costo: {}, seg: 60, cupo: 10, recibe: true, dispara: { dano: 11, alcance: 6.5, cadencia: 1.2, flechas: 1 }, dibujo: 'centro_1', texto: 'El corazón de la aldea. Si cae, se pierde el duelo.' },
  casa: { nombre: 'Casa', lado: 2, vida: 420, costo: { madera: 40 }, seg: 10, cupo: 5, dibujo: 'casa', texto: 'Lugar para 5 más.' },
  huerta: { nombre: 'Huerta', lado: 3, vida: 260, costo: { madera: 60 }, seg: 9, dibujo: 'huerta', texto: 'Da comida sin acabarse. Trabaja un aldeano.' },
  deposito: { nombre: 'Depósito', lado: 2, vida: 480, costo: { madera: 50 }, seg: 9, recibe: true, dibujo: 'granero', texto: 'Ponlo cerca del monte o de la mina: caminan menos.' },
  cuartel: { nombre: 'Cuartel', lado: 3, vida: 1100, costo: { madera: 120 }, seg: 19, dibujo: 'cuartel', texto: 'Entrena lanceros y espadachinas.' },
  tiro: { nombre: 'Campo de tiro', lado: 3, vida: 1000, costo: { madera: 130 }, seg: 19, dibujo: 'tiro', texto: 'Entrena arqueras.' },
  torre: { nombre: 'Torre', lado: 1, vida: 760, costo: { madera: 40, piedra: 80 }, seg: 17, dispara: { dano: 13, alcance: 6.4, cadencia: 1.1, flechas: 1 }, dibujo: 'torre_vigia', texto: 'Dispara sola a quien se acerque.' },
  castillo: { nombre: 'Castillo', lado: 4, vida: 3800, costo: { madera: 100, piedra: 300 }, seg: 42, cupo: 10, mejora: true, dispara: { dano: 13, alcance: 7.6, cadencia: 1.4, flechas: 3 }, dibujo: 'castillo', texto: 'Se defiende solo y entrena jinetes, cucharones y gólems.' },
};
export const EDIFICIO_IDS = Object.keys(EDIFICIOS_D) as EdificioId[];
/** Lo que puede levantar un aldeano, en el orden del menú. */
export const CONSTRUIBLES: EdificioId[] = ['casa', 'huerta', 'deposito', 'cuartel', 'tiro', 'torre', 'castillo'];

/** La única mejora de la Gran Tinaja. */
export const MEJORA = {
  costo: { comida: 320, oro: 160 } as CostoD, seg: 32, vida: 1300, flechas: 2, dibujo: 'centro_3',
  /** cuánto más rápido junta la gente desde entonces */
  junta: 1.15,
  texto: 'Se hace una sola vez: más vida, dos flechas, todos juntan más rápido y se abren el castillo y las espadachinas.',
};

/** Cuánto junta un aldeano por segundo. */
export const RITMO: Record<RecursoD | 'huerta', number> = { comida: 0.9, huerta: 0.66, madera: 0.8, piedra: 0.66, oro: 0.68 };
/** cuánto puede cargar en cada viaje */
export const CARGA = 10;
export const AL_EMPEZAR: Record<RecursoD, number> = { comida: 200, madera: 180, piedra: 60, oro: 60 };
export const ALDEANOS_AL_EMPEZAR = 4;
/** toda la gente que puede tener una aldea */
export const CUPO_MAX = 50;
/** segundos que dura un duelo como mucho: después se cuentan los puntos */
export const DURACION = 15 * 60;
export const COLA_MAX = 5;

export type NodoId = 'frutal' | 'arbol' | 'piedra' | 'oro';
export const NODOS: Record<NodoId, { nombre: string; r: RecursoD; cuanto: number; verbo: string }> = {
  frutal: { nombre: 'Frutales', r: 'comida', cuanto: 150, verbo: 'Recoger frutas' },
  arbol: { nombre: 'Monte', r: 'madera', cuanto: 100, verbo: 'Talar' },
  piedra: { nombre: 'Rocas', r: 'piedra', cuanto: 320, verbo: 'Picar piedra' },
  oro: { nombre: 'Veta de oro', r: 'oro', cuanto: 360, verbo: 'Sacar oro' },
};

export type NivelRival = 'facil' | 'normal' | 'dificil';
