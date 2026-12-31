/** Tipos compartidos por las reglas del juego. Aquí no hay nada de gráficos ni de red. */

export type Recurso = 'oro' | 'madera' | 'barro' | 'piedra' | 'comida';
export const RECURSOS: Recurso[] = ['oro', 'madera', 'barro', 'piedra', 'comida'];
export const NOMBRE_RECURSO: Record<Recurso | 'brasa', string> = {
  oro: 'oro', madera: 'madera', barro: 'barro', piedra: 'piedra', comida: 'comida', brasa: 'brasas',
};

export type Costo = Partial<Record<Recurso | 'brasa', number>>;

export type TropaId = 'lancero' | 'espadachina' | 'arquera' | 'jinete' | 'ollero' | 'maga' | 'curandera' | 'cucharon' | 'golem';
export type HeroeId = 'yesca' | 'cantaro' | 'brisa' | 'grumo';
export type ResecoId = 'cardoncho' | 'zarzalobo' | 'espinajo' | 'polvorin' | 'pedrusco' | 'rey_reseco'
  | 'salitroso' | 'garzon' | 'tenaza' | 'tizonero' | 'cuervo_hollin' | 'carbonero' | 'vidriado' | 'escoria' | 'grieta_madre';
export type Especie = 'hornalla' | 'nenufaria' | 'papalote' | 'cerroverde' | 'carambara' | 'candil'
  | 'vaporina' | 'estelaria' | 'morrena' | 'obsidiana' | 'arcillon';

/** Algo que ocupa casillas: un edificio, un adorno, un árbol o una roca. */
export interface Pieza {
  id: number;
  t: string;
  x: number;
  y: number;
  /** nivel, desde 1 */
  n: number;
  /** momento en que termina la obra en curso */
  fin?: number;
  obra?: 'nueva' | 'mejora' | 'despeje';
  /** desde cuándo acumula producción */
  desde?: number;
  cola?: { t: TropaId; fin: number }[];
}

export interface Dragon {
  id: number;
  especie: Especie;
  fase: 'huevo' | 'cria' | 'adulto';
  /** momento en que rompe el cascarón */
  fin?: number;
  /** comidas desde el último crecimiento */
  comidas: number;
  /** momento en que vuelve a tener hambre */
  hambre?: number;
  nivel: number;
  /** hasta cuándo descansa después de una batalla */
  descansa?: number;
}

export interface Heroe {
  nivel: number;
  /** hasta cuándo descansa después de una batalla */
  descansa?: number;
}

/** Una pareja en el nidal. Lo que va a salir se sabe desde el principio. */
export interface Cria {
  de: [number, number];
  huevo: Especie;
  fin: number;
}

/** Un dragón que salió a buscar cosas. */
export interface Vuelo {
  dragon: number;
  /** posición en la lista de rutas */
  ruta: number;
  fin: number;
}

/** Las tres tareas de un día. */
export interface Dia {
  fecha: string;
  tareas: string[];
  /** cuánto llevaba cada contador al empezar el día */
  base: Record<string, number>;
  hechas: string[];
  cofre: boolean;
}

export interface Amigo {
  uid: string;
  codigo: string;
  nombre: NombreAldea;
  nivel: number;
  /** el nombre único que tenía al agregarlo */
  apodo?: string;
}

/** Dos posiciones en las listas de nombres: el nombre con el que empieza cada aldea. */
export type NombreAldea = [number, number];

/** Resecos que se instalaron al lado de la aldea. */
export interface Campamento {
  /** el medio del claro */
  x: number;
  y: number;
  /** misiones ganadas cuando llegaron: de ahí sale qué tan bravos son */
  grado: number;
  semilla: number;
  desde: number;
  /** casillas del caminito que hicieron hasta la aldea */
  senda: number[];
}

export interface Estado {
  version: number;
  semilla: number;
  creado: number;
  /** sube en cada guardado; sirve para comparar con la nube */
  revision: number;
  nombre: NombreAldea;
  xp: number;
  rec: Record<Recurso, number>;
  brasa: number;
  piezas: Pieza[];
  /** un carácter por casilla */
  suelo: string;
  /** un bit por parcela abierta */
  parcelas: number;
  siguiente: number;
  albaniles: number;
  tropas: Partial<Record<TropaId, number>>;
  niveles: Partial<Record<TropaId, number>>;
  huevos: Partial<Record<Especie, number>>;
  dragones: Dragon[];
  estrellas: Record<string, number>;
  /** grietas profundas superadas */
  hondura: number;
  defensas: number;
  proximaGrieta: number;
  bote: number;
  cuenta: Record<string, number>;
  encargos: string[];
  regaloDia: string;
  racha: number;
  amigos: Amigo[];
  visitas: Record<string, string>;
  heroes: Partial<Record<HeroeId, Heroe>>;
  /** quién fue a la última batalla */
  lider: HeroeId | '';
  cria: Cria | null;
  vuelos: Vuelo[];
  /** estrellas de cada fortaleza asaltada */
  asaltos: Record<string, number>;
  laureles: number;
  /** cuántos premios se cobraron de cada logro */
  logros: Record<string, number>;
  dia: Dia | null;
  /** aldea → último día en que se la desafió */
  desafios: Record<string, string>;
  /** Resecos instalados cerca, y cuándo pueden venir los próximos */
  campamento: Campamento | null;
  proximoCampamento: number;
  /** última vez que se giró la ruleta de la tienda; 0 si nunca */
  ruleta: number;
}

/** Una regla del juego impide la acción. El mensaje se muestra tal cual a quien juega. */
export class Impedimento extends Error {}
