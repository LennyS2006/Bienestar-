/**
 * El duelo de aldeas: una partida de estrategia, uno contra uno, que empieza con cuatro aldeanos, un explorador y una Gran Tinaja.
 * Distancias en casillas y tiempos en segundos.
 */
export type RecursoD = 'comida' | 'madera' | 'piedra' | 'oro';
export const RECURSOS_D: RecursoD[] = ['comida', 'madera', 'piedra', 'oro'];
export type CostoD = Partial<Record<RecursoD, number>>;

export type UnidadId = 'aldeano' | 'explorador' | 'lancero' | 'arquera' | 'espadachina' | 'jinete' | 'caballero' | 'cucharon' | 'golem' | 'barca' | 'balsa' | 'galera' | 'dragonfuego' | 'dragonpiedra';
export type EdificioId = 'centro' | 'casa' | 'huerta' | 'deposito' | 'mercado' | 'cuartel' | 'tiro' | 'caballeriza' | 'fragua' | 'muelle' | 'torre' | 'castillo' | 'horno' | 'empalizada' | 'puerta_m' | 'muro' | 'puerta_p';
/** Lo que se estudia en la fragua. */
export type TecnicaId = 'filo' | 'puntas' | 'corazas' | 'herraduras' | 'herramientas';

export interface DatosUnidad {
  nombre: string;
  plural: string;
  /** el nombre para un botón chico */
  corto?: string;
  vida: number;
  dano: number;
  /** hasta dónde pega, contando desde el borde del otro */
  alcance: number;
  cadencia: number;
  vel: number;
  radio: number;
  /** hasta dónde ve */
  vista: number;
  coraza?: number;
  /** pega también a quienes estén cerca del blanco */
  area?: number;
  /** lo que tira. A lo que vuela solo le llegan las flechas y otros dragones */
  tiro?: 'flecha' | 'olla' | 'fuego' | 'roca';
  /** cuántas flechas tira cada vez */
  flechas?: number;
  /** no puede pegar más cerca que esto */
  minimo?: number;
  /** va por el agua */
  mar?: boolean;
  /** pasa por encima de muros, monte y agua */
  vuela?: boolean;
  /** va montado: lo frenan las lanzas y lo ayudan las herraduras */
  monta?: boolean;
  /** no pelea por su cuenta */
  civil?: boolean;
  /** cuánta gente lleva adentro */
  lugar?: number;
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
  aldeano: { nombre: 'Aldeano', plural: 'Aldeanos', vida: 60, dano: 5, alcance: 0.5, cadencia: 1.3, vel: 1.75, radio: 0.25, vista: 5, civil: true, contra: { edificio: 0.5 }, costo: { comida: 50 }, seg: 8.5, cupo: 1, de: 'centro', texto: 'Junta frutas, madera, piedra y oro, y construye todo.' },
  explorador: { nombre: 'Explorador', plural: 'Exploradores', vida: 95, dano: 4, alcance: 0.6, cadencia: 1.3, vel: 3, radio: 0.38, vista: 8.5, monta: true, civil: true, contra: { edificio: 0.2 }, costo: { comida: 60 }, seg: 9, cupo: 1, de: 'caballeriza', texto: 'Rápido y de vista larga. Descubre el mapa.' },
  lancero: { nombre: 'Lancero', plural: 'Lanceros', vida: 115, dano: 10, alcance: 0.55, cadencia: 1.2, vel: 1.65, radio: 0.28, vista: 6, contra: { jinete: 2.4, caballero: 2.2, explorador: 2, edificio: 0.55 }, costo: { comida: 40, madera: 25 }, seg: 9, cupo: 1, de: 'cuartel', texto: 'Barato. Frena a los jinetes.' },
  arquera: { nombre: 'Arquera', plural: 'Arqueras', vida: 78, dano: 10, alcance: 4.4, cadencia: 1.4, vel: 1.65, radio: 0.27, vista: 7, tiro: 'flecha', contra: { lancero: 1.35, golem: 0.8, caballero: 0.8, dragonfuego: 1.8, dragonpiedra: 1.7, edificio: 0.2 }, costo: { madera: 35, oro: 30 }, seg: 10, cupo: 1, de: 'tiro', texto: 'Dispara de lejos. La mejor contra dragones, floja contra casas.' },
  espadachina: { nombre: 'Espadachina', plural: 'Espadachinas', vida: 205, dano: 16, alcance: 0.5, cadencia: 1.1, vel: 1.6, radio: 0.3, vista: 6, coraza: 2, contra: { lancero: 1.25, edificio: 0.75 }, costo: { comida: 60, oro: 30 }, seg: 12, cupo: 1, de: 'cuartel', mejora: true, texto: 'Aguanta y pega fuerte. Pide la Tinaja mejorada.' },
  jinete: { nombre: 'Jinete de armadillo', plural: 'Jinetes', corto: 'Jinete', vida: 225, dano: 16, alcance: 0.6, cadencia: 1.2, vel: 2.7, radio: 0.4, vista: 7, coraza: 1, monta: true, contra: { arquera: 1.6, aldeano: 1.5, cucharon: 1.8, edificio: 0.6 }, costo: { comida: 90, oro: 40 }, seg: 14, cupo: 2, de: 'caballeriza', texto: 'Rapidísimo. Persigue arqueras y aldeanos.' },
  caballero: { nombre: 'Caballero', plural: 'Caballeros', vida: 350, dano: 24, alcance: 0.65, cadencia: 1.3, vel: 2.4, radio: 0.44, vista: 6.5, coraza: 3, monta: true, contra: { arquera: 1.3, espadachina: 1.15, cucharon: 1.8, edificio: 0.7 }, costo: { comida: 120, oro: 80 }, seg: 19, cupo: 2, de: 'caballeriza', mejora: true, texto: 'Fuerte y rápido. Pide la Tinaja mejorada.' },
  cucharon: { nombre: 'Cucharón de asedio', plural: 'Cucharones', corto: 'Cucharón', vida: 170, dano: 46, alcance: 6.8, cadencia: 3.6, vel: 1, radio: 0.44, vista: 7.5, area: 1.15, tiro: 'olla', minimo: 1.8, contra: { golem: 1.4, edificio: 3.2 }, costo: { madera: 120, oro: 80 }, seg: 21, cupo: 3, de: 'castillo', texto: 'Rompe edificios desde lejos. Hay que cuidarlo.' },
  golem: { nombre: 'Gólem de barro', plural: 'Gólems', corto: 'Gólem', vida: 720, dano: 34, alcance: 0.6, cadencia: 1.8, vel: 1.15, radio: 0.46, vista: 5.5, coraza: 5, area: 0.8, contra: { edificio: 1.7 }, costo: { comida: 150, piedra: 60, oro: 70 }, seg: 26, cupo: 4, de: 'castillo', texto: 'Una pared que camina. Lo más fuerte que hay.' },
  barca: { nombre: 'Barca de pesca', plural: 'Barcas', corto: 'Barca', vida: 130, dano: 0, alcance: 0.6, cadencia: 2, vel: 1.9, radio: 0.55, vista: 5.5, mar: true, civil: true, contra: {}, costo: { madera: 70 }, seg: 11, cupo: 1, de: 'muelle', texto: 'Pesca y trae comida al muelle.' },
  balsa: { nombre: 'Barcaza', plural: 'Barcazas', vida: 280, dano: 0, alcance: 0.6, cadencia: 2, vel: 2.1, radio: 0.7, vista: 6, coraza: 1, mar: true, civil: true, lugar: 12, contra: {}, costo: { madera: 110 }, seg: 14, cupo: 1, de: 'muelle', texto: 'Lleva gente por el agua. Toca la costa para bajarla.' },
  galera: { nombre: 'Barco de guerra', plural: 'Barcos de guerra', corto: 'Guerra', vida: 320, dano: 10, alcance: 5.6, cadencia: 1.7, vel: 2, radio: 0.7, vista: 7.5, coraza: 1, tiro: 'flecha', flechas: 2, mar: true, contra: { barca: 1.4, balsa: 1.4, golem: 0.8, dragonfuego: 1.4, dragonpiedra: 1.3, edificio: 0.55 }, costo: { madera: 110, oro: 45 }, seg: 18, cupo: 2, de: 'muelle', texto: 'Tira dos flechas juntas. Cuida la costa.' },
  dragonfuego: { nombre: 'Dragón de fuego', plural: 'Dragones de fuego', corto: 'De fuego', vida: 580, dano: 27, alcance: 2.8, cadencia: 1.6, vel: 2.3, radio: 0.55, vista: 8, coraza: 1, area: 1.15, tiro: 'fuego', vuela: true, contra: { golem: 0.8, edificio: 1.3 }, costo: { comida: 340, oro: 280 }, seg: 48, cupo: 6, de: 'horno', texto: 'Vuela y quema a varios juntos. Cuídalo de las flechas.' },
  dragonpiedra: { nombre: 'Dragón de piedra', plural: 'Dragones de piedra', corto: 'De piedra', vida: 1020, dano: 42, alcance: 2.2, cadencia: 2.2, vel: 1.45, radio: 0.62, vista: 7, coraza: 4, area: 0.9, tiro: 'roca', vuela: true, contra: { edificio: 2.8 }, costo: { comida: 440, piedra: 180, oro: 340 }, seg: 72, cupo: 10, de: 'horno', texto: 'Lento y durísimo. Vuela sobre los muros y rompe edificios.' },
};
export const UNIDAD_IDS = Object.keys(UNIDADES) as UnidadId[];
/** ¿Pelea por su cuenta? */
export const esTropa = (t: UnidadId) => !UNIDADES[t].civil;

export interface DatosEdificio {
  nombre: string;
  /** el nombre para un botón chico */
  corto?: string;
  /** casillas por lado */
  lado: number;
  vida: number;
  costo: CostoD;
  seg: number;
  /** hasta dónde ve, desde el medio */
  vista: number;
  /** cuánta gente más puede vivir en la aldea */
  cupo?: number;
  /** quién deja acá lo que junta */
  recibe?: 'aldeano' | 'barca';
  /** va sobre el agua, pegado a la orilla */
  agua?: boolean;
  dispara?: { dano: number; alcance: number; cadencia: number; flechas: number };
  /** lo que le resta a cada golpe */
  coraza?: number;
  /** Es un tramo de muro: 1 de madera, 2 de piedra. Se levanta de a muchos y recién terminado cierra el paso. */
  muro?: 1 | 2;
  /** Es una puerta: la gente de su aldea pasa, la otra no. */
  paso?: boolean;
  /** hace falta haber mejorado la Gran Tinaja */
  mejora?: boolean;
  dibujo: string;
  texto: string;
}

export const EDIFICIOS_D: Record<EdificioId, DatosEdificio> = {
  centro: { nombre: 'Gran Tinaja', lado: 4, vida: 2400, costo: {}, seg: 60, vista: 11, cupo: 10, recibe: 'aldeano', dispara: { dano: 11, alcance: 6.5, cadencia: 1.2, flechas: 1 }, dibujo: 'centro_1', texto: 'El corazón de la aldea. Si cae, se pierde el duelo.' },
  casa: { nombre: 'Casa', lado: 2, vida: 420, costo: { madera: 40 }, seg: 10, vista: 4, cupo: 5, dibujo: 'casa', texto: 'Lugar para 5 más.' },
  huerta: { nombre: 'Huerta', lado: 3, vida: 260, costo: { madera: 60 }, seg: 9, vista: 3.5, dibujo: 'huerta', texto: 'Da comida sin acabarse. Trabaja un aldeano.' },
  deposito: { nombre: 'Depósito', lado: 2, vida: 480, costo: { madera: 50 }, seg: 9, vista: 4.5, recibe: 'aldeano', dibujo: 'granero', texto: 'Ponlo cerca del monte o de la mina: caminan menos.' },
  mercado: { nombre: 'Mercado', lado: 3, vida: 900, costo: { madera: 130 }, seg: 17, vista: 5, dibujo: 'mercado', texto: 'Cambia un recurso por otro.' },
  cuartel: { nombre: 'Cuartel', lado: 3, vida: 1100, costo: { madera: 120 }, seg: 19, vista: 5.5, dibujo: 'cuartel', texto: 'Entrena lanceros y espadachinas.' },
  tiro: { nombre: 'Campo de tiro', corto: 'Tiro', lado: 3, vida: 1000, costo: { madera: 130 }, seg: 19, vista: 5.5, dibujo: 'tiro', texto: 'Entrena arqueras.' },
  caballeriza: { nombre: 'Caballeriza', lado: 3, vida: 1050, costo: { madera: 150 }, seg: 21, vista: 5.5, dibujo: 'caballeriza', texto: 'Entrena exploradores, jinetes y caballeros.' },
  fragua: { nombre: 'Fragua', lado: 2, vida: 800, costo: { madera: 120, piedra: 30 }, seg: 18, vista: 4.5, dibujo: 'fragua', texto: 'Mejora a tus tropas: más daño y más vida.' },
  muelle: { nombre: 'Muelle', lado: 2, vida: 950, costo: { madera: 100 }, seg: 16, vista: 6, recibe: 'barca', agua: true, dibujo: 'muelle', texto: 'Se construye en la orilla. Hace barcos.' },
  torre: { nombre: 'Torre', lado: 1, vida: 760, costo: { madera: 40, piedra: 80 }, seg: 17, vista: 8.5, dispara: { dano: 13, alcance: 6.4, cadencia: 1.1, flechas: 1 }, dibujo: 'torre_vigia', texto: 'Dispara sola a quien se acerque.' },
  castillo: { nombre: 'Castillo', lado: 4, vida: 3800, costo: { madera: 100, piedra: 300 }, seg: 42, vista: 10.5, cupo: 10, mejora: true, dispara: { dano: 13, alcance: 7.6, cadencia: 1.4, flechas: 3 }, dibujo: 'castillo', texto: 'Se defiende solo y entrena cucharones y gólems.' },
  horno: { nombre: 'Horno de dragones', corto: 'Horno', lado: 4, vida: 2300, costo: { madera: 180, piedra: 220, oro: 120 }, seg: 40, vista: 6, mejora: true, dibujo: 'horno_2', texto: 'Saca dragones. Son caros, pero vuelan.' },
  empalizada: { nombre: 'Muro de madera', corto: 'De madera', lado: 1, vida: 280, costo: { madera: 4 }, seg: 2.2, vista: 1.5, coraza: 1, muro: 1, dibujo: 'empalizada_5p', texto: 'Barato y rápido. Frena un rato.' },
  puerta_m: { nombre: 'Puerta de madera', corto: 'Puerta', lado: 1, vida: 380, costo: { madera: 30 }, seg: 7, vista: 2, coraza: 1, muro: 1, paso: true, dibujo: 'puerta_m_x', texto: 'Pasa tu gente; el rival, no.' },
  muro: { nombre: 'Muro de piedra', corto: 'De piedra', lado: 1, vida: 1100, costo: { piedra: 7 }, seg: 4.5, vista: 1.5, coraza: 4, muro: 2, dibujo: 'muro_5p', texto: 'Aguanta mucho. Lo rompen cucharones y dragones.' },
  puerta_p: { nombre: 'Puerta de piedra', corto: 'Puerta', lado: 1, vida: 1250, costo: { piedra: 45 }, seg: 12, vista: 2, coraza: 4, muro: 2, paso: true, dibujo: 'puerta_p_x', texto: 'Pasa tu gente; el rival, no.' },
};
export const EDIFICIO_IDS = Object.keys(EDIFICIOS_D) as EdificioId[];
/** Lo que puede levantar un aldeano, en el orden del menú. */
export const CONSTRUIBLES: EdificioId[] = ['casa', 'huerta', 'deposito', 'muelle', 'cuartel', 'tiro', 'caballeriza', 'mercado', 'fragua', 'torre', 'castillo', 'horno', 'empalizada', 'puerta_m', 'muro', 'puerta_p'];
/** Los que van juntos en el botón «Muros». */
export const MUROS = CONSTRUIBLES.filter((t) => EDIFICIOS_D[t].muro);
/** cuántos tramos de muro se pueden trazar de una vez */
export const TRAMOS_MAX = 40;

/** La única mejora de la Gran Tinaja. */
export const MEJORA = {
  costo: { comida: 320, oro: 160 } as CostoD, seg: 32, vida: 1300, flechas: 2, dibujo: 'centro_3',
  /** cuánto más rápido junta la gente desde entonces */
  junta: 1.15,
  texto: 'Se hace una sola vez: más vida, dos flechas, todos juntan más rápido y se abren el castillo, las espadachinas y los caballeros.',
};

export interface DatosTecnica { nombre: string; texto: string; icono: string; niveles: { costo: CostoD; seg: number }[] }
/** Lo que se estudia en la fragua. Desde el segundo nivel hace falta la Gran Tinaja mejorada. */
export const TECNICAS: Record<TecnicaId, DatosTecnica> = {
  filo: { nombre: 'Filo', texto: 'Los que pelean de cerca hacen 15 % más de daño', icono: 'i_ataque', niveles: [{ costo: { comida: 100, oro: 50 }, seg: 24 }, { costo: { comida: 180, oro: 120 }, seg: 34 }, { costo: { comida: 300, oro: 220 }, seg: 46 }] },
  puntas: { nombre: 'Flechas', texto: 'Todas las flechas hacen 15 % más de daño', icono: 'i_flecha', niveles: [{ costo: { madera: 100, oro: 50 }, seg: 24 }, { costo: { madera: 180, oro: 120 }, seg: 34 }, { costo: { madera: 300, oro: 220 }, seg: 46 }] },
  corazas: { nombre: 'Corazas', texto: 'Toda la tropa tiene 15 % más de vida', icono: 'i_defensa', niveles: [{ costo: { comida: 120, piedra: 40 }, seg: 26 }, { costo: { comida: 200, oro: 130 }, seg: 36 }, { costo: { comida: 320, oro: 240 }, seg: 48 }] },
  herraduras: { nombre: 'Herraduras', texto: 'La caballería es 10 % más rápida y resistente', icono: 'i_rayo', niveles: [{ costo: { comida: 100, oro: 60 }, seg: 24 }, { costo: { comida: 200, oro: 140 }, seg: 36 }] },
  herramientas: { nombre: 'Herramientas', texto: 'Aldeanos y barcas juntan 12 % más rápido', icono: 'i_construir', niveles: [{ costo: { comida: 90, madera: 90 }, seg: 24 }, { costo: { comida: 180, madera: 160 }, seg: 34 }, { costo: { comida: 280, oro: 160 }, seg: 46 }] },
};
export const TECNICA_IDS = Object.keys(TECNICAS) as TecnicaId[];
export const esTecnica = (t: string): t is TecnicaId => t in TECNICAS;
/** cuánto suma cada nivel */
export const SUMA = { filo: 0.15, puntas: 0.15, corazas: 0.15, herraduras: 0.1, herramientas: 0.12 };

/** El mercado: cada cambio entrega un lote. Lo que se vende baja de precio y lo que se compra sube. */
export const MERCADO = { lote: 100, precio: 100, mueve: 4, min: 25, max: 400, queda: 0.75 };

/** Cuánto junta un aldeano o una barca por segundo. */
export const RITMO: Record<RecursoD | 'huerta' | 'pesca', number> = { comida: 0.9, huerta: 0.66, pesca: 1, madera: 0.8, piedra: 0.66, oro: 0.68 };
/** cuánto puede cargar en cada viaje */
export const CARGA = 10;
/** cuánto entra en una barca de pesca */
export const CARGA_BARCA = 15;
export const AL_EMPEZAR: Record<RecursoD, number> = { comida: 200, madera: 180, piedra: 60, oro: 60 };
export const ALDEANOS_AL_EMPEZAR = 4;
/** toda la gente que puede tener una aldea */
export const CUPO_MAX = 100;
export const COLA_MAX = 5;

export type NodoId = 'frutal' | 'arbol' | 'piedra' | 'oro' | 'cardumen';
export const NODOS: Record<NodoId, { nombre: string; r: RecursoD; cuanto: number; verbo: string; mar?: boolean }> = {
  frutal: { nombre: 'Frutales', r: 'comida', cuanto: 150, verbo: 'Recoger frutas' },
  arbol: { nombre: 'Monte', r: 'madera', cuanto: 100, verbo: 'Talar' },
  piedra: { nombre: 'Rocas', r: 'piedra', cuanto: 320, verbo: 'Picar piedra' },
  oro: { nombre: 'Veta de oro', r: 'oro', cuanto: 360, verbo: 'Sacar oro' },
  cardumen: { nombre: 'Peces', r: 'comida', cuanto: 450, verbo: 'Pescar', mar: true },
};

/** Los mapas que pueden tocar. */
export type MapaId = 'pradera' | 'bosque' | 'isla' | 'lago' | 'rio' | 'islas';
export const MAPAS_D: Record<MapaId, { nombre: string; agua: boolean; texto: string }> = {
  pradera: { nombre: 'Pradera', agua: false, texto: 'Campo abierto' },
  bosque: { nombre: 'Bosque cerrado', agua: false, texto: 'Monte tupido y pocos pasos' },
  isla: { nombre: 'Isla', agua: true, texto: 'Rodeada de mar' },
  lago: { nombre: 'Lago', agua: true, texto: 'Agua en el medio' },
  rio: { nombre: 'Río', agua: true, texto: 'Se cruza por los vados' },
  islas: { nombre: 'Dos islas', agua: true, texto: 'Hace falta una barcaza para cruzar' },
};
export const MAPA_IDS = Object.keys(MAPAS_D) as MapaId[];

export type NivelRival = 'facil' | 'normal' | 'dificil';
