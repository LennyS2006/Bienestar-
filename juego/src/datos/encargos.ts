import type { Costo, Especie } from '../nucleo/tipos';

export interface Encargo {
  id: string;
  titulo: string;
  texto: string;
  /** contador que se mira y cuánto hace falta */
  cuenta: string;
  meta: number;
  premio: Costo;
  xp: number;
  huevo?: Especie;
  /** a dónde lleva el botón «Ir» */
  ir: { pieza?: string; construir?: string; abrir?: 'mapa' | 'dragones' | 'ampliar' | 'defensa' | 'fortalezas' | 'tareas' | 'nidal' | 'campamento' };
}

export const ENCARGOS: Encargo[] = [
  { id: 'cosecha', titulo: 'La huerta está lista', texto: 'Toca la huerta para cosechar.', cuenta: 'cosecha:comida', meta: 1, premio: { madera: 40 }, xp: 10, ir: { pieza: 'huerta' } },
  { id: 'choza', titulo: 'Más vecinos', texto: 'Construye otra choza. Cada edificio necesita gente que trabaje.', cuenta: 'hecho:choza', meta: 1, premio: { barro: 50, oro: 20 }, xp: 10, ir: { construir: 'choza' } },
  { id: 'barro', titulo: 'Manos al barro', texto: 'Abre un yacimiento de barro.', cuenta: 'hecho:barro_fresco', meta: 1, premio: { barro: 60, madera: 40 }, xp: 10, ir: { construir: 'barro_fresco' } },
  { id: 'horno', titulo: 'Enciende el horno', texto: 'Construye el horno de dragones. Dicen que quedó un huevo entre las cenizas.', cuenta: 'hecho:horno', meta: 1, premio: { madera: 120 }, xp: 25, huevo: 'hornalla', ir: { construir: 'horno' } },
  { id: 'huevo', titulo: 'Un huevo tibio', texto: 'Pon el huevo en el horno y espera a que se abra.', cuenta: 'nace', meta: 1, premio: { comida: 120 }, xp: 25, ir: { abrir: 'dragones' } },
  { id: 'despeja', titulo: 'Campo libre', texto: 'Despeja tres árboles o rocas.', cuenta: 'despeja', meta: 3, premio: { oro: 60 }, xp: 15, ir: { pieza: '#obstaculo' } },
  { id: 'aserradero', titulo: 'Olor a madera', texto: 'Construye un aserradero.', cuenta: 'hecho:aserradero', meta: 1, premio: { madera: 100 }, xp: 20, ir: { construir: 'aserradero' } },
  { id: 'cria', titulo: 'Panza llena', texto: 'Dale de comer a tu cría de dragón dos veces.', cuenta: 'alimenta', meta: 2, premio: { oro: 80 }, xp: 15, ir: { abrir: 'dragones' } },
  { id: 'cuartel', titulo: 'Se oyen crujidos', texto: 'Los Resecos andan cerca. Construye un cuartel.', cuenta: 'hecho:cuartel', meta: 1, premio: { comida: 100, oro: 50 }, xp: 25, ir: { construir: 'cuartel' } },
  { id: 'lanceros', titulo: 'Lanza en mano', texto: 'Entrena cuatro lanceros.', cuenta: 'entrena:lancero', meta: 4, premio: { comida: 60, oro: 60 }, xp: 20, ir: { pieza: 'cuartel' } },
  { id: 'batalla', titulo: 'La primera grieta', texto: 'Gana tu primera batalla en el mapa.', cuenta: 'gana', meta: 1, premio: { oro: 120, brasa: 5 }, xp: 40, ir: { abrir: 'mapa' } },
  { id: 'campamento', titulo: 'Visitas sin invitación', texto: 'Unos Resecos acampan cerca de la aldea. Toca su campamento y lleva a tu gente a sacarlos.', cuenta: 'campamento', meta: 1, premio: { oro: 120, madera: 120 }, xp: 40, ir: { abrir: 'campamento' } },
  { id: 'granero', titulo: 'Guardar para después', texto: 'Construye un granero para almacenar más.', cuenta: 'hecho:granero', meta: 1, premio: { madera: 150, barro: 150 }, xp: 25, ir: { construir: 'granero' } },
  { id: 'adulto', titulo: 'Le quedó chico el nido', texto: 'Alimenta a tu cría hasta que crezca.', cuenta: 'crece', meta: 1, premio: { oro: 150, brasa: 5 }, xp: 50, ir: { abrir: 'dragones' } },
  { id: 'tinaja2', titulo: 'Una tinaja más grande', texto: 'Mejora la Gran Tinaja a nivel 2.', cuenta: 'tinaja', meta: 2, premio: { piedra: 200, brasa: 10 }, xp: 80, ir: { pieza: 'centro' } },
  { id: 'cantera', titulo: 'Piedra sobre piedra', texto: 'Construye una cantera.', cuenta: 'hecho:cantera', meta: 1, premio: { piedra: 150 }, xp: 35, ir: { construir: 'cantera' } },
  { id: 'ampliar', titulo: 'Tierra nueva', texto: 'Amplía la aldea con otra parcela.', cuenta: 'parcela', meta: 1, premio: { madera: 200, oro: 100 }, xp: 35, ir: { abrir: 'ampliar' } },
  { id: 'tiro', titulo: 'Buena puntería', texto: 'Construye un campo de tiro y entrena tres arqueras.', cuenta: 'entrena:arquera', meta: 3, premio: { comida: 200, oro: 120 }, xp: 40, ir: { construir: 'tiro' } },
  { id: 'llano', titulo: 'El llano respira', texto: 'Gana la cuarta batalla del Llano Cuarteado.', cuenta: 'mision:llano-4', meta: 1, premio: { oro: 300, brasa: 8 }, xp: 80, ir: { abrir: 'mapa' } },
  { id: 'salon', titulo: 'Una mesa larga', texto: 'Construye el Salón de los Héroes. Hay quien está esperando que lo inviten.', cuenta: 'hecho:casa_heroes', meta: 1, premio: { oro: 250, comida: 250 }, xp: 60, ir: { construir: 'casa_heroes' } },
  { id: 'defensa', titulo: 'Que no pasen', texto: 'Construye una torre de vigía y defiende la aldea.', cuenta: 'defiende', meta: 1, premio: { piedra: 200, oro: 200 }, xp: 60, ir: { abrir: 'defensa' } },
  { id: 'fortaleza', titulo: 'Golpear la puerta', texto: 'Toma tu primera fortaleza de los Resecos.', cuenta: 'fortaleza', meta: 1, premio: { oro: 300, brasa: 8 }, xp: 80, ir: { abrir: 'fortalezas' } },
  { id: 'encanto', titulo: 'Da gusto vivir aquí', texto: 'Coloca ocho adornos. Una aldea linda gana más oro.', cuenta: 'adorno', meta: 8, premio: { oro: 250, brasa: 5 }, xp: 40, ir: { construir: 'farol' } },
  { id: 'segundo', titulo: 'Dos son familia', texto: 'Haz nacer un segundo dragón.', cuenta: 'nace', meta: 2, premio: { comida: 400, brasa: 5 }, xp: 60, ir: { abrir: 'dragones' } },
  { id: 'fragua', titulo: 'Metal al rojo', texto: 'Mejora una tropa en la fragua.', cuenta: 'fragua', meta: 1, premio: { oro: 300, piedra: 150 }, xp: 50, ir: { construir: 'fragua' } },
  { id: 'tareas', titulo: 'Un día completo', texto: 'Haz las tres tareas de un día y abre el cofre.', cuenta: 'dia', meta: 1, premio: { comida: 400, madera: 400, brasa: 5 }, xp: 60, ir: { abrir: 'tareas' } },
  { id: 'dunas', titulo: 'Más allá de las dunas', texto: 'Gana la última batalla de las Dunas de Vidrio.', cuenta: 'mision:dunas-4', meta: 1, premio: { oro: 700, brasa: 15 }, xp: 150, ir: { abrir: 'mapa' } },
  { id: 'tinaja3', titulo: 'La tinaja mayor', texto: 'Mejora la Gran Tinaja a nivel 3.', cuenta: 'tinaja', meta: 3, premio: { oro: 1200, brasa: 25 }, xp: 250, ir: { pieza: 'centro' } },
  { id: 'nidal', titulo: 'Ramas y paciencia', texto: 'Construye el nidal.', cuenta: 'hecho:nidal', meta: 1, premio: { madera: 800, comida: 600 }, xp: 120, ir: { construir: 'nidal' } },
  { id: 'cruce', titulo: 'Primos nuevos', texto: 'Junta a dos dragones adultos y recoge su huevo.', cuenta: 'cria', meta: 1, premio: { comida: 900, brasa: 10 }, xp: 150, ir: { abrir: 'nidal' } },
  { id: 'vuelo', titulo: 'Hasta la costa', texto: 'Manda a un dragón a volar y recíbelo cuando vuelva.', cuenta: 'vuelo', meta: 1, premio: { oro: 500, piedra: 400 }, xp: 100, ir: { abrir: 'nidal' } },
  { id: 'rey', titulo: 'Que vuelva la lluvia', texto: 'Vence al Rey Reseco en la Cumbre Callada.', cuenta: 'mision:cumbre-4', meta: 1, premio: { oro: 2500, brasa: 50 }, xp: 500, ir: { abrir: 'mapa' } },
  { id: 'salina', titulo: 'Que vuelva la marea', texto: 'Vence a Tenaza Vieja en la Salina.', cuenta: 'mision:salina-4', meta: 1, premio: { oro: 2500, piedra: 2000, brasa: 30 }, xp: 600, ir: { abrir: 'mapa' } },
  { id: 'tinaja4', titulo: 'Cuatro cocciones', texto: 'Mejora la Gran Tinaja a nivel 4.', cuenta: 'tinaja', meta: 4, premio: { oro: 3000, brasa: 40 }, xp: 800, ir: { pieza: 'centro' } },
  { id: 'carbon', titulo: 'Apagar el bosque', texto: 'Vence al Carbonero en el Bosque de Carbón.', cuenta: 'mision:carbon-4', meta: 1, premio: { oro: 4000, madera: 4000, brasa: 50 }, xp: 900, ir: { abrir: 'mapa' } },
  { id: 'crater', titulo: 'La primera grieta de todas', texto: 'Llega al fondo del Cráter y cierra la Grieta Madre.', cuenta: 'mision:crater-4', meta: 1, premio: { oro: 6000, brasa: 100 }, xp: 1500, ir: { abrir: 'mapa' } },
  { id: 'tinaja5', titulo: 'La más grande que se vio', texto: 'Mejora la Gran Tinaja a nivel 5.', cuenta: 'tinaja', meta: 5, premio: { oro: 6000, brasa: 100 }, xp: 2000, ir: { pieza: 'centro' } },
];
