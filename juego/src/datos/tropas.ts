import type { Costo, Especie, HeroeId, ResecoId, TropaId } from '../nucleo/tipos';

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
  proyectil?: 'flecha' | 'olla' | 'humo' | 'fuego' | 'sal' | 'rayo';
  /** a cuántos más alcanza un rayo */
  salta?: number;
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
  /** al caer revienta y lastima a quien tenga cerca */
  estalla?: { radio: number; dano: number };
  /** al caer se parte en otros más chicos */
  parte?: { cuantos: number; talla: number; fuerza: number };
  /** capa que recibe los primeros golpes */
  capa?: number;
  /** golpe que se anuncia en el suelo: quien se corre a tiempo se salva */
  especial?: { nombre: string; cada: number; avisa: number; radio: number; dano: number; cuantos?: number; aturde?: number; fuego?: boolean };
  /** qué edificios busca primero en un asalto */
  prefiere?: 'torres' | 'botin';
  /** cuánto más daño hace a edificios y murallas */
  contra?: number;
  jefe?: boolean;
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
  jinete: { nombre: 'Jinete de armadillo', vida: 575, dano: 28, alcance: 1, cadencia: 1.2, vel: 2.5, radio: 0.42, embiste: 2.2, coraza: 2, prefiere: 'torres', cupo: 3, costo: { comida: 90, oro: 65 }, seg: 30, tinaja: 2, texto: 'Llega antes que nadie y embiste.' },
  curandera: { nombre: 'Curandera', vida: 195, dano: 0, cura: 30, alcance: 3.8, cadencia: 1.4, vel: 1.4, radio: 0.28, cupo: 2, costo: { comida: 60, oro: 75 }, seg: 30, tinaja: 2, texto: 'No pelea: cura a quien más lo necesita.' },
  ollero: { nombre: 'Ollero bombardero', vida: 220, dano: 27, area: 1, alcance: 3.4, cadencia: 2, vel: 1.2, radio: 0.3, proyectil: 'olla', busca: 'grupo', contra: 1.6, cupo: 2, costo: { oro: 60, barro: 60 }, seg: 25, tinaja: 3, texto: 'Sus ollas revientan contra grupos.' },
  maga: { nombre: 'Maga del humo', vida: 185, dano: 32, area: 0.8, alcance: 4.2, cadencia: 1.8, vel: 1.3, radio: 0.28, proyectil: 'humo', frena: 1.5, cupo: 3, costo: { oro: 130, comida: 60 }, seg: 40, tinaja: 3, texto: 'Su humo daña y frena.' },
  cucharon: { nombre: 'Cucharón de asedio', vida: 390, dano: 78, area: 1.4, alcance: 6.5, minimo: 2, cadencia: 3.4, vel: 0.8, radio: 0.45, proyectil: 'olla', busca: 'grupo', contra: 2.4, prefiere: 'torres', cupo: 5, costo: { madera: 220, oro: 110 }, seg: 60, tinaja: 3, texto: 'Lento, lejano y demoledor.' },
  golem: { nombre: 'Gólem de barro', vida: 1655, dano: 48, area: 0.9, alcance: 1.1, cadencia: 1.9, vel: 0.9, radio: 0.45, coraza: 5, contra: 1.5, prefiere: 'torres', cupo: 6, costo: { barro: 320, oro: 130 }, seg: 90, tinaja: 3, texto: 'Una pared que camina.' },
};
export const TROPA_IDS = Object.keys(TROPAS) as TropaId[];

export const RESECOS: Record<ResecoId, Combate & { texto: string; valor: number }> = {
  cardoncho: { nombre: 'Cardoncho', vida: 205, dano: 12, alcance: 0.9, cadencia: 1.2, vel: 1.2, radio: 0.3, espinas: 0.2, valor: 1, texto: 'Quien lo golpea de cerca se pincha.' },
  zarzalobo: { nombre: 'Zarzalobo', vida: 165, dano: 15, alcance: 0.9, cadencia: 0.9, vel: 2.4, radio: 0.32, busca: 'lejos', valor: 1.2, texto: 'Corre directo hacia quienes disparan.' },
  espinajo: { nombre: 'Espinajo', vida: 530, dano: 22, alcance: 1, cadencia: 1.4, vel: 1.7, radio: 0.42, embiste: 2.2, valor: 2.6, texto: 'Embiste con la primera corrida.' },
  polvorin: { nombre: 'Polvorín', vida: 275, dano: 9, area: 1.3, alcance: 1, cadencia: 0.8, vel: 1.6, radio: 0.4, valor: 2, texto: 'Gira y golpea a todos los que tiene cerca.' },
  pedrusco: { nombre: 'Pedrusco', vida: 1060, dano: 38, area: 0.7, alcance: 1.1, cadencia: 2, vel: 0.75, radio: 0.48, coraza: 6, valor: 5, texto: 'Casi no siente los golpes chicos.' },
  rey_reseco: { nombre: 'Rey Reseco', vida: 4370, dano: 46, area: 1, alcance: 4, cadencia: 1.9, vel: 0.8, radio: 0.5, coraza: 3, proyectil: 'fuego', llama: { tipo: 'cardoncho', cuantos: 2, cada: 10 }, jefe: true, valor: 16, texto: 'Reina donde ya no llueve.' },

  // ---- La Salina
  salitroso: { nombre: 'Salitroso', vida: 340, dano: 20, alcance: 0.9, cadencia: 1.2, vel: 1.2, radio: 0.32, coraza: 2, frena: 1.4, valor: 2, texto: 'Sus golpes dejan costra y frenan a quien tocan.' },
  garzon: { nombre: 'Garzón', vida: 250, dano: 27, alcance: 4.4, cadencia: 1.8, vel: 1.3, radio: 0.34, proyectil: 'sal', valor: 2.6, texto: 'Escupe sal desde lejos, parado en una pata.' },
  tenaza: { nombre: 'Tenaza Vieja', vida: 6800, dano: 58, area: 1, alcance: 1.3, cadencia: 1.8, vel: 0.95, radio: 0.6, coraza: 5, especial: { nombre: 'Tenazazo', cada: 9, avisa: 1.7, radio: 2.2, dano: 190, aturde: 1.6 }, jefe: true, valor: 24, texto: 'Levanta las pinzas antes de golpear. Ese es el momento de correrse.' },
  // ---- Bosque de Carbón
  tizonero: { nombre: 'Tizonero', vida: 270, dano: 17, alcance: 0.9, cadencia: 1, vel: 1.6, radio: 0.3, estalla: { radio: 1.3, dano: 60 }, valor: 2.2, texto: 'Cuando cae, revienta. Mejor que caiga lejos.' },
  cuervo_hollin: { nombre: 'Cuervo de hollín', vida: 200, dano: 21, alcance: 0.9, cadencia: 0.9, vel: 2.5, radio: 0.3, vuela: true, busca: 'lejos', valor: 2.2, texto: 'Pasa por encima de todo y va directo a la retaguardia.' },
  carbonero: { nombre: 'El Carbonero', vida: 8200, dano: 46, area: 1, alcance: 4.2, cadencia: 2, vel: 0.75, radio: 0.55, coraza: 4, proyectil: 'fuego', llama: { tipo: 'tizonero', cuantos: 2, cada: 13 }, especial: { nombre: 'Lluvia de brasas', cada: 10, avisa: 1.6, radio: 1.25, dano: 75, cuantos: 5, fuego: true }, jefe: true, valor: 32, texto: 'Donde el suelo se pone rojo, cae una brasa.' },
  // ---- Cráter del Primer Horno
  vidriado: { nombre: 'Vidriado', vida: 430, dano: 31, alcance: 1, cadencia: 1.3, vel: 1.3, radio: 0.34, capa: 190, valor: 3.4, texto: 'Una capa de vidrio recibe los primeros golpes.' },
  escoria: { nombre: 'Escoria', vida: 720, dano: 34, alcance: 1, cadencia: 1.7, vel: 1, radio: 0.44, parte: { cuantos: 2, talla: 0.66, fuerza: 0.38 }, valor: 4.6, texto: 'Si la partes, son dos.' },
  grieta_madre: { nombre: 'La Grieta Madre', vida: 11500, dano: 52, area: 1.1, alcance: 3.4, cadencia: 2, vel: 0.55, radio: 0.62, coraza: 5, proyectil: 'humo', frena: 1, llama: { tipo: 'escoria', cuantos: 1, cada: 12 }, especial: { nombre: 'Se abre el suelo', cada: 10, avisa: 1.7, radio: 1.4, dano: 80, cuantos: 6, aturde: 0.6, fuego: true }, jefe: true, valor: 48, texto: 'De ella salieron todos. No sabe hacer otra cosa.' },
};
export const RESECO_IDS = Object.keys(RESECOS) as ResecoId[];

export interface DatosDragon extends Combate {
  /** segundos en el horno */
  incuba: number;
  lena: number;
  texto: string;
  soplo: Soplo;
  /** nace de una cruza, no de un huevo encontrado */
  mezcla?: [Especie, Especie];
}

export type TipoSoplo = 'fuego' | 'cura' | 'viento' | 'corteza' | 'hielo' | 'destello' | 'vapor' | 'estrellas' | 'alud' | 'vidrio' | 'molde';
export interface Soplo {
  nombre: string;
  /** para el botón, donde hay poco lugar */
  corto?: string;
  texto: string;
  tipo: TipoSoplo;
  radio: number;
  /** daño, cura o escudo, según el tipo */
  fuerza: number;
  dura?: number;
  /** además, lo que le hace a tu gente que esté cerca del dragón */
  amigos?: { cura?: number; escudo?: number; animo?: number };
}
/** Soplos que buscan a tu gente y no a los enemigos. */
export const AMABLES: TipoSoplo[] = ['cura', 'corteza', 'molde'];

const vuelo = { vuela: true, radio: 0.55, proyectil: 'fuego' as const, area: 0.9, alcance: 2.6 };
export const DRAGONES: Record<Especie, DatosDragon> = {
  hornalla: { ...vuelo, nombre: 'Hornalla', vida: 1195, dano: 40, cadencia: 1.6, vel: 1.6, incuba: 45, lena: 40, texto: 'Nació de un horno que nadie apagó. Siempre tiene hambre.', soplo: { nombre: 'Bocanada', corto: 'Fuego', texto: 'Una llamarada que quema a todo un grupo.', tipo: 'fuego', radio: 2, fuerza: 210 } },
  nenufaria: { ...vuelo, nombre: 'Nenufaria', vida: 1105, dano: 30, cadencia: 1.6, vel: 1.6, incuba: 300, lena: 120, texto: 'Donde duerme una siesta aparece un estanque.', soplo: { nombre: 'Rocío', texto: 'Cura a tu gente alrededor.', tipo: 'cura', radio: 3, fuerza: 260 } },
  cerroverde: { ...vuelo, nombre: 'Cerroverde', vida: 1885, dano: 36, cadencia: 1.9, vel: 1.2, coraza: 3, incuba: 900, lena: 200, texto: 'Se queda tan quieto que le crecen plantas en el lomo.', soplo: { nombre: 'Corteza', texto: 'Un escudo de piedra para tu gente.', tipo: 'corteza', radio: 3, fuerza: 220, dura: 10 } },
  papalote: { ...vuelo, nombre: 'Papalote', vida: 920, dano: 34, cadencia: 1.3, vel: 2.2, incuba: 1800, lena: 260, texto: 'Hecho de papel y caña. Le teme a la lluvia, pero no lo admite.', soplo: { nombre: 'Ventarrón', corto: 'Viento', texto: 'Empuja a los enemigos y los marea.', tipo: 'viento', radio: 2.6, fuerza: 90, dura: 1.6 } },
  carambara: { ...vuelo, nombre: 'Carámbara', vida: 1060, dano: 37, cadencia: 1.6, vel: 1.6, incuba: 3600, lena: 340, texto: 'Estornuda escarcha. Pide disculpas cada vez.', soplo: { nombre: 'Escarcha', texto: 'Congela a los enemigos unos segundos.', tipo: 'hielo', radio: 2.4, fuerza: 70, dura: 3.5 } },
  candil: { ...vuelo, nombre: 'Candil', vida: 990, dano: 42, cadencia: 1.6, vel: 1.7, incuba: 5400, lena: 420, texto: 'Sale de noche y las polillas lo siguen en fila.', soplo: { nombre: 'Destello', texto: 'Encandila: los enemigos no pegan y reciben más daño.', tipo: 'destello', radio: 2.8, fuerza: 50, dura: 3.5 } },

  // ---- solo nacen en el nidal
  vaporina: { ...vuelo, nombre: 'Vaporina', vida: 1340, dano: 40, cadencia: 1.5, vel: 1.8, incuba: 3600, lena: 480, mezcla: ['hornalla', 'nenufaria'], texto: 'Mitad tetera, mitad nube. Silba cuando está contenta.', soplo: { nombre: 'Vapor tibio', corto: 'Vapor', texto: 'Quema y frena a los enemigos, y cura a tu gente.', tipo: 'vapor', radio: 2.5, fuerza: 150, dura: 4, amigos: { cura: 170 } } },
  obsidiana: { ...vuelo, nombre: 'Obsidiana', vida: 1760, dano: 47, cadencia: 1.7, vel: 1.4, coraza: 3, incuba: 5400, lena: 560, mezcla: ['hornalla', 'cerroverde'], texto: 'Piedra que alguna vez fue fuego. Se acuerda de los dos.', soplo: { nombre: 'Vidrio hirviente', corto: 'Vidrio', texto: 'La llamarada más fuerte de todas.', tipo: 'vidrio', radio: 2, fuerza: 330 } },
  estelaria: { ...vuelo, nombre: 'Estelaria', vida: 1180, dano: 46, cadencia: 1.3, vel: 2.2, incuba: 7200, lena: 640, mezcla: ['papalote', 'candil'], texto: 'Lleva el cielo de noche cosido en las alas.', soplo: { nombre: 'Lluvia de estrellas', corto: 'Estrellas', texto: 'Cae sobre un grupo grande y lo encandila.', tipo: 'estrellas', radio: 3.2, fuerza: 170, dura: 2.6 } },
  morrena: { ...vuelo, nombre: 'Morrena', vida: 1980, dano: 43, cadencia: 1.8, vel: 1.3, coraza: 4, incuba: 7200, lena: 640, mezcla: ['cerroverde', 'carambara'], texto: 'Avanza un paso por año. En batalla se apura un poco.', soplo: { nombre: 'Alud', texto: 'Congela, frena por un buen rato y protege a tu gente.', tipo: 'alud', radio: 2.6, fuerza: 120, dura: 2, amigos: { escudo: 140 } } },
  arcillon: { ...vuelo, nombre: 'Arcillón', vida: 2300, dano: 54, cadencia: 1.5, vel: 1.7, coraza: 4, incuba: 10800, lena: 900, texto: 'El primero de todos. Tiene parches de cada dragón que vino después.', soplo: { nombre: 'Volver a moldear', corto: 'Moldear', texto: 'Cura, protege y anima a tu gente.', tipo: 'molde', radio: 4, fuerza: 300, dura: 8, amigos: { escudo: 200, animo: 5 } } },
};
export const ESPECIES = Object.keys(DRAGONES) as Especie[];
/** Los casilleros de la ruleta de la tienda, desde arriba y en el sentido del reloj. Todos tienen la misma suerte: la especie que ocupa más, toca más.
 *  El dibujo (herramientas/ruleta.py) sigue este mismo orden. Los que solo nacen en el nidal no están. */
export const RULETA: Especie[] = ['arcillon', 'hornalla', 'cerroverde', 'papalote', 'nenufaria', 'hornalla', 'candil', 'cerroverde', 'papalote', 'hornalla', 'carambara', 'nenufaria'];

export interface DatosHeroe extends Combate {
  /** cómo se presenta */
  lema: string;
  texto: string;
  /** qué hay que hacer para que venga */
  llega: { texto: string; casa?: number; mision?: string; fortalezas?: number };
  poder: { nombre: string; corto?: string; texto: string; tipo: 'llamarada' | 'muralla' | 'flechas' | 'abrazo'; radio: number; fuerza: number; dura?: number; cada: number };
}

export const HEROES: Record<HeroeId, DatosHeroe> = {
  yesca: {
    nombre: 'Yesca', lema: 'Aprendiz del horno', vida: 820, dano: 46, area: 0.8, alcance: 3, cadencia: 1.3, vel: 1.7, radio: 0.32, coraza: 2, proyectil: 'fuego',
    texto: 'Un delantal quemado, las cejas a medias y muchas ganas.', llega: { texto: 'Construye el Salón de los Héroes', casa: 1 },
    poder: { nombre: 'Llamarada', corto: 'Llama', texto: 'Quema a todo un grupo.', tipo: 'llamarada', radio: 2, fuerza: 220, cada: 18 },
  },
  cantaro: {
    nombre: 'Don Cántaro', lema: 'Guardián de la plaza', vida: 1900, dano: 40, area: 0.8, alcance: 1.1, cadencia: 1.5, vel: 1.15, radio: 0.44, coraza: 6, prefiere: 'torres',
    texto: 'Lo rompieron tres veces y las tres se pegó solo.', llega: { texto: 'Mejora el Salón de los Héroes a nivel 2 y gana «Estampida»', casa: 2, mision: 'dunas-3' },
    poder: { nombre: 'Muralla de barro', corto: 'Muralla', texto: 'Todos los enemigos cercanos lo atacan a él, y tu gente recibe un escudo.', tipo: 'muralla', radio: 3.6, fuerza: 240, dura: 6, cada: 20 },
  },
  brisa: {
    nombre: 'Brisa', lema: 'Arquera de la cumbre', vida: 760, dano: 52, alcance: 5.2, cadencia: 1, vel: 1.6, radio: 0.3, proyectil: 'flecha', busca: 'lejos',
    texto: 'Escucha el viento antes de soltar la cuerda. Nunca dice qué le contesta.', llega: { texto: 'Vence al Rey Reseco', casa: 2, mision: 'cumbre-4' },
    poder: { nombre: 'Lluvia de flechas', corto: 'Flechas', texto: 'Diez flechas para quienes estén más cerca.', tipo: 'flechas', radio: 6, fuerza: 90, cada: 16 },
  },
  grumo: {
    nombre: 'Grumo', lema: 'Hecho con lo que sobró', vida: 1150, dano: 30, alcance: 1, cadencia: 1.3, vel: 1.5, radio: 0.36, coraza: 3,
    texto: 'Nadie lo terminó de amasar. A él le gusta así.', llega: { texto: 'Toma cuatro fortalezas', casa: 3, fortalezas: 4 },
    poder: { nombre: 'Abrazo tibio', corto: 'Abrazo', texto: 'Cura a tu gente y le da ánimo.', tipo: 'abrazo', radio: 4, fuerza: 260, dura: 5, cada: 18 },
  },
};
export const HEROE_IDS = Object.keys(HEROES) as HeroeId[];
