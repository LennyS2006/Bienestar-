import type { Costo, Especie, ResecoId, TropaId } from '../nucleo/tipos';

/** Lo que una figura sabe hacer en batalla. Distancias en casillas y tiempos en segundos. */
export interface Combate {
  nombre: string;
  vida: number;
  dano: number;
  /** hasta dónde pega; menos de 1,2 es cuerpo a cuerpo */
  alcance: number;
  cadencia: number;
  vel: number;
  /** cuánto espacio ocupa su cuerpo */
  radio: number;
  /** si pega en área */
  area?: number;
  proyectil?: 'flecha' | 'olla' | 'humo' | 'fuego';
  /** resta fija a cada golpe que recibe */
  coraza?: number;
  /** el primer golpe después de correr pega más fuerte */
  embiste?: number;
  /** devuelve parte del daño cuerpo a cuerpo */
  espinas?: number;
  /** cura en lugar de pegar */
  cura?: number;
  /** a quién busca primero */
  busca?: 'cerca' | 'lejos' | 'grupo';
  /** los tiros lo frenan */
  frena?: number;
  /** no puede pegar más cerca que esto */
  minimo?: number;
  vuela?: boolean;
  llama?: { tipo: ResecoId; cuantos: number; cada: number };
}

export interface Tropa extends Combate {
  cupo: number;
  costo: Costo;
  seg: number;
  /** nivel de la Gran Tinaja que hace falta */
  tinaja: number;
  texto: string;
}

export const TROPAS: Record<TropaId, Tropa> = {
  lancero: { nombre: 'Lancero', vida: 220, dano: 14, alcance: 1, cadencia: 1.1, vel: 1.5, radio: 0.28, cupo: 1, costo: { comida: 20, oro: 12 }, seg: 8, tinaja: 1, texto: 'Barato y confiable. Va primero.' },
  espadachina: { nombre: 'Espadachina', vida: 425, dano: 23, alcance: 0.9, cadencia: 1, vel: 1.5, radio: 0.3, coraza: 2, cupo: 2, costo: { comida: 45, oro: 45 }, seg: 20, tinaja: 2, texto: 'Escudo de tapa y buen brazo: aguanta y pega.' },
  arquera: { nombre: 'Arquera', vida: 145, dano: 14, alcance: 4.2, cadencia: 1.3, vel: 1.4, radio: 0.27, proyectil: 'flecha', cupo: 1, costo: { comida: 25, oro: 24 }, seg: 12, tinaja: 2, texto: 'Dispara desde lejos. Necesita a alguien delante.' },
  jinete: { nombre: 'Jinete de armadillo', vida: 575, dano: 28, alcance: 1, cadencia: 1.2, vel: 2.5, radio: 0.42, embiste: 2.2, coraza: 2, cupo: 3, costo: { comida: 90, oro: 65 }, seg: 30, tinaja: 2, texto: 'Llega antes que nadie y embiste.' },
  curandera: { nombre: 'Curandera', vida: 195, dano: 0, cura: 30, alcance: 3.8, cadencia: 1.4, vel: 1.4, radio: 0.28, cupo: 2, costo: { comida: 60, oro: 75 }, seg: 30, tinaja: 2, texto: 'No pelea: cura a quien más lo necesita.' },
  ollero: { nombre: 'Ollero bombardero', vida: 220, dano: 27, area: 1, alcance: 3.4, cadencia: 2, vel: 1.2, radio: 0.3, proyectil: 'olla', busca: 'grupo', cupo: 2, costo: { oro: 60, barro: 60 }, seg: 25, tinaja: 3, texto: 'Sus ollas revientan contra grupos.' },
  maga: { nombre: 'Maga del humo', vida: 185, dano: 32, area: 0.8, alcance: 4.2, cadencia: 1.8, vel: 1.3, radio: 0.28, proyectil: 'humo', frena: 1.5, cupo: 3, costo: { oro: 130, comida: 60 }, seg: 40, tinaja: 3, texto: 'Su humo daña y frena.' },
  cucharon: { nombre: 'Cucharón de asedio', vida: 390, dano: 78, area: 1.4, alcance: 6.5, minimo: 2, cadencia: 3.4, vel: 0.8, radio: 0.45, proyectil: 'olla', busca: 'grupo', cupo: 5, costo: { madera: 220, oro: 110 }, seg: 60, tinaja: 3, texto: 'Lento, lejano y demoledor.' },
  golem: { nombre: 'Gólem de barro', vida: 1655, dano: 48, area: 0.9, alcance: 1.1, cadencia: 1.9, vel: 0.9, radio: 0.45, coraza: 5, cupo: 6, costo: { barro: 320, oro: 130 }, seg: 90, tinaja: 3, texto: 'Una pared que camina.' },
};
export const TROPA_IDS = Object.keys(TROPAS) as TropaId[];

export const RESECOS: Record<ResecoId, Combate & { texto: string; valor: number }> = {
  cardoncho: { nombre: 'Cardoncho', vida: 205, dano: 12, alcance: 0.9, cadencia: 1.2, vel: 1.2, radio: 0.3, espinas: 0.2, valor: 1, texto: 'Quien lo golpea de cerca se pincha.' },
  zarzalobo: { nombre: 'Zarzalobo', vida: 165, dano: 15, alcance: 0.9, cadencia: 0.9, vel: 2.4, radio: 0.32, busca: 'lejos', valor: 1.2, texto: 'Corre directo hacia quienes disparan.' },
  espinajo: { nombre: 'Espinajo', vida: 530, dano: 22, alcance: 1, cadencia: 1.4, vel: 1.7, radio: 0.42, embiste: 2.2, valor: 2.6, texto: 'Embiste con la primera corrida.' },
  polvorin: { nombre: 'Polvorín', vida: 275, dano: 9, area: 1.3, alcance: 1, cadencia: 0.8, vel: 1.6, radio: 0.4, valor: 2, texto: 'Gira y golpea a todos los que tiene cerca.' },
  pedrusco: { nombre: 'Pedrusco', vida: 1060, dano: 38, area: 0.7, alcance: 1.1, cadencia: 2, vel: 0.75, radio: 0.48, coraza: 6, valor: 5, texto: 'Casi no siente los golpes chicos.' },
  rey_reseco: { nombre: 'Rey Reseco', vida: 4370, dano: 46, area: 1, alcance: 4, cadencia: 1.9, vel: 0.8, radio: 0.5, coraza: 3, proyectil: 'fuego', llama: { tipo: 'cardoncho', cuantos: 2, cada: 10 }, valor: 16, texto: 'Reina donde ya no llueve.' },
};
export const RESECO_IDS = Object.keys(RESECOS) as ResecoId[];

export interface DatosDragon extends Combate {
  /** segundos en el horno */
  incuba: number;
  lena: number;
  texto: string;
  soplo: { nombre: string; texto: string; tipo: 'fuego' | 'cura' | 'viento' | 'corteza' | 'hielo' | 'destello'; radio: number; fuerza: number; dura?: number };
}

const vuelo = { vuela: true, radio: 0.55, proyectil: 'fuego' as const, area: 0.9, alcance: 2.6 };
export const DRAGONES: Record<Especie, DatosDragon> = {
  hornalla: { ...vuelo, nombre: 'Hornalla', vida: 1195, dano: 40, cadencia: 1.6, vel: 1.6, incuba: 45, lena: 40, texto: 'Nació de un horno que nadie apagó. Siempre tiene hambre.', soplo: { nombre: 'Bocanada', texto: 'Una llamarada que quema a todo un grupo.', tipo: 'fuego', radio: 2, fuerza: 210 } },
  nenufaria: { ...vuelo, nombre: 'Nenufaria', vida: 1105, dano: 30, cadencia: 1.6, vel: 1.6, incuba: 300, lena: 120, texto: 'Donde duerme una siesta aparece un estanque.', soplo: { nombre: 'Rocío', texto: 'Cura a tu gente alrededor.', tipo: 'cura', radio: 3, fuerza: 260 } },
  cerroverde: { ...vuelo, nombre: 'Cerroverde', vida: 1885, dano: 36, cadencia: 1.9, vel: 1.2, coraza: 3, incuba: 900, lena: 200, texto: 'Se queda tan quieto que le crecen plantas en el lomo.', soplo: { nombre: 'Corteza', texto: 'Un escudo de piedra para tu gente.', tipo: 'corteza', radio: 3, fuerza: 220, dura: 10 } },
  papalote: { ...vuelo, nombre: 'Papalote', vida: 920, dano: 34, cadencia: 1.3, vel: 2.2, incuba: 1800, lena: 260, texto: 'Hecho de papel y caña. Le teme a la lluvia, pero no lo admite.', soplo: { nombre: 'Ventarrón', texto: 'Empuja a los enemigos y los marea.', tipo: 'viento', radio: 2.6, fuerza: 90, dura: 1.6 } },
  carambara: { ...vuelo, nombre: 'Carámbara', vida: 1060, dano: 37, cadencia: 1.6, vel: 1.6, incuba: 3600, lena: 340, texto: 'Estornuda escarcha. Pide disculpas cada vez.', soplo: { nombre: 'Escarcha', texto: 'Congela a los enemigos unos segundos.', tipo: 'hielo', radio: 2.4, fuerza: 70, dura: 3.5 } },
  candil: { ...vuelo, nombre: 'Candil', vida: 990, dano: 42, cadencia: 1.6, vel: 1.7, incuba: 5400, lena: 420, texto: 'Sale de noche y las polillas lo siguen en fila.', soplo: { nombre: 'Destello', texto: 'Encandila: los enemigos no pegan y reciben más daño.', tipo: 'destello', radio: 2.8, fuerza: 50, dura: 3.5 } },
};
export const ESPECIES = Object.keys(DRAGONES) as Especie[];
