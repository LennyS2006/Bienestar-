import type { Costo } from '../nucleo/tipos';

export interface Logro {
  id: string;
  nombre: string;
  /** «#» va donde va el número */
  texto: string;
  icono: string;
  /** contador; los que empiezan con «#» se calculan mirando la aldea */
  cuenta: string;
  metas: [number, number, number];
}

/** Tres escalones cada uno. No vencen y no hay que hacer nada raro para conseguirlos. */
export const LOGROS: Logro[] = [
  { id: 'cosecha', nombre: 'Manos ocupadas', texto: 'Cosecha # veces', icono: 'i_comida', cuenta: 'cosecha', metas: [50, 400, 2000] },
  { id: 'despeja', nombre: 'Tierra limpia', texto: 'Despeja # árboles o rocas', icono: 'i_madera', cuenta: 'despeja', metas: [10, 60, 160] },
  { id: 'parcela', nombre: 'Horizonte', texto: 'Abre # parcelas', icono: 'i_construir', cuenta: 'parcela', metas: [2, 8, 20] },
  { id: 'vecinos', nombre: 'Se corrió la voz', texto: 'Aloja a # vecinos', icono: 'i_poblacion', cuenta: '#vecinos', metas: [20, 80, 200] },
  { id: 'encanto', nombre: 'Da gusto pasear', texto: 'Llega a # de encanto', icono: 'i_corazon', cuenta: '#encanto', metas: [20, 80, 250] },
  { id: 'tinaja', nombre: 'El corazón crece', texto: 'Gran Tinaja en nivel #', icono: 'i_estrella', cuenta: '#tinaja', metas: [2, 4, 5] },
  { id: 'mejora', nombre: 'Siempre se puede mejor', texto: 'Mejora edificios # veces', icono: 'i_construir', cuenta: 'mejora', metas: [5, 30, 90] },
  { id: 'mercado', nombre: 'Buen trato', texto: 'Cambia en el mercado # veces', icono: 'i_moneda', cuenta: 'cambio', metas: [3, 25, 100] },
  { id: 'bote', nombre: 'Trae la marea', texto: 'Abre # cofres del bote', icono: 'i_cofre', cuenta: 'bote', metas: [2, 15, 60] },
  { id: 'entrena', nombre: 'A formar', texto: 'Entrena a # personas', icono: 'i_ataque', cuenta: 'entrena', metas: [20, 200, 1000] },
  { id: 'fragua', nombre: 'Filo nuevo', texto: 'Mejora tropas en la fragua # veces', icono: 'i_ataque', cuenta: 'fragua', metas: [3, 15, 45] },
  { id: 'gana', nombre: 'El suelo respira', texto: 'Gana # batallas', icono: 'i_trofeo', cuenta: 'gana', metas: [5, 30, 120] },
  { id: 'estrellas', nombre: 'Sin apuro y sin pausa', texto: 'Junta # estrellas en el mapa', icono: 'i_estrella', cuenta: '#estrellas', metas: [12, 36, 72] },
  { id: 'jefes', nombre: 'Mirar a los ojos', texto: 'Vence a # jefes', icono: 'i_corona', cuenta: 'jefe', metas: [1, 4, 15] },
  { id: 'honda', nombre: 'Más abajo', texto: 'Llega a la grieta honda #', icono: 'i_fuego', cuenta: '#hondura', metas: [3, 10, 25] },
  { id: 'defiende', nombre: 'Que no pasen', texto: 'Defiende la aldea # veces', icono: 'i_defensa', cuenta: 'defiende', metas: [3, 12, 40] },
  { id: 'campamento', nombre: 'Patio despejado', texto: 'Saca a # campamentos', icono: 'i_ataque', cuenta: 'campamento', metas: [3, 15, 50] },
  { id: 'fortaleza', nombre: 'Puertas abiertas', texto: 'Toma # fortalezas', icono: 'i_fortaleza', cuenta: 'fortaleza', metas: [1, 6, 12] },
  { id: 'asaltos', nombre: 'Pared por pared', texto: 'Junta # estrellas en fortalezas', icono: 'i_fortaleza', cuenta: '#asaltos', metas: [3, 18, 36] },
  { id: 'desafio', nombre: 'Buen rival', texto: 'Gana # desafíos', icono: 'i_laurel', cuenta: 'desafio', metas: [3, 20, 80] },
  { id: 'duelo', nombre: 'De igual a igual', texto: 'Gana # duelos de aldeas', icono: 'i_trofeo', cuenta: 'duelo', metas: [1, 10, 50] },
  { id: 'laureles', nombre: 'De hoja en hoja', texto: 'Junta # laureles', icono: 'i_laurel', cuenta: '#laureles', metas: [60, 320, 900] },
  { id: 'nace', nombre: 'Cascarones', texto: 'Haz nacer # dragones', icono: 'i_huevo', cuenta: 'nace', metas: [2, 6, 12] },
  { id: 'especies', nombre: 'Uno de cada', texto: 'Ten # especies distintas', icono: 'i_huevo', cuenta: '#especies', metas: [3, 7, 11] },
  { id: 'alimenta', nombre: 'Panza contenta', texto: 'Alimenta dragones # veces', icono: 'i_comida', cuenta: 'alimenta', metas: [15, 100, 400] },
  { id: 'cria', nombre: 'Primos nuevos', texto: 'Recoge # huevos del nidal', icono: 'i_cria', cuenta: 'cria', metas: [1, 5, 15] },
  { id: 'vuelo', nombre: 'Correo del cielo', texto: 'Recibe a # dragones que volvieron', icono: 'i_vuelo', cuenta: 'vuelo', metas: [3, 25, 100] },
  { id: 'heroes', nombre: 'Buena compañía', texto: 'Reúne a # héroes', icono: 'i_heroe', cuenta: '#heroes', metas: [1, 2, 4] },
  { id: 'heroe', nombre: 'Escuela de héroes', texto: 'Lleva a un héroe a nivel #', icono: 'i_heroe', cuenta: '#nivelHeroe', metas: [3, 8, 15] },
  { id: 'visita', nombre: 'Pasaba por aquí', texto: 'Visita aldeas # veces', icono: 'i_poblacion', cuenta: 'visita', metas: [3, 25, 100] },
  { id: 'dia', nombre: 'De a poco', texto: 'Completa las tareas de # días', icono: 'i_tarea', cuenta: 'dia', metas: [3, 15, 50] },
  { id: 'nivel', nombre: 'Con la cara llena de barro', texto: 'Llega a nivel #', icono: 'i_estrella', cuenta: '#nivel', metas: [10, 25, 40] },
];
/** Brasas que da cada escalón. */
export const PREMIO_LOGRO = [5, 15, 40];

export interface Tarea { id: string; texto: string; icono: string; cuenta: string; meta: number; pide?: string }
/** De aquí salen las tres tareas de cada día. `pide` es un edificio o «#fortaleza» / «#dragon». */
export const TAREAS: Tarea[] = [
  { id: 'cosecha', texto: 'Cosecha 12 veces', icono: 'i_comida', cuenta: 'cosecha', meta: 12 },
  { id: 'despeja', texto: 'Despeja 3 árboles o rocas', icono: 'i_madera', cuenta: 'despeja', meta: 3, pide: '#obstaculo' },
  { id: 'entrena', texto: 'Entrena a 6 personas', icono: 'i_ataque', cuenta: 'entrena', meta: 6, pide: 'cuartel' },
  { id: 'gana', texto: 'Gana 2 batallas', icono: 'i_trofeo', cuenta: 'gana', meta: 2, pide: 'cuartel' },
  { id: 'alimenta', texto: 'Dale de comer a un dragón 2 veces', icono: 'i_huevo', cuenta: 'alimenta', meta: 2, pide: '#dragon' },
  { id: 'mejora', texto: 'Empieza y termina una mejora', icono: 'i_construir', cuenta: 'mejora', meta: 1 },
  { id: 'visita', texto: 'Visita una aldea vecina', icono: 'i_poblacion', cuenta: 'visita', meta: 1 },
  { id: 'cambio', texto: 'Cambia algo en el mercado', icono: 'i_moneda', cuenta: 'cambio', meta: 1, pide: 'mercado' },
  { id: 'bote', texto: 'Abre el cofre del bote', icono: 'i_cofre', cuenta: 'bote', meta: 1, pide: 'embarcadero' },
  { id: 'vuelo', texto: 'Recibe a un dragón que salió a volar', icono: 'i_vuelo', cuenta: 'vuelo', meta: 1, pide: 'nidal' },
  { id: 'desafio', texto: 'Gana un desafío', icono: 'i_laurel', cuenta: 'desafio', meta: 1, pide: '#fortaleza' },
  { id: 'campamento', texto: 'Saca a los Resecos que acampan cerca', icono: 'i_ataque', cuenta: 'campamento', meta: 1, pide: '#campamento' },
  { id: 'adorno', texto: 'Pon un adorno nuevo', icono: 'i_corazon', cuenta: 'adorno', meta: 1 },
];
export const tareaPorId = (id: string): Tarea | undefined => TAREAS.find((t) => t.id === id);

export const LIGAS: { nombre: string; desde: number; color: string }[] = [
  { nombre: 'Barro', desde: 0, color: '#a5653f' }, { nombre: 'Teja', desde: 60, color: '#c9532f' }, { nombre: 'Cobre', desde: 160, color: '#c77b3b' },
  { nombre: 'Plata', desde: 320, color: '#9fb0bd' }, { nombre: 'Oro', desde: 560, color: '#e8a82e' }, { nombre: 'Obsidiana', desde: 900, color: '#5b4a86' },
];
export const ligaDe = (laureles: number): number => LIGAS.reduce((n, l, i) => (laureles >= l.desde ? i : n), 0);

/** Vuelos de búsqueda del nidal. */
export const RUTAS: { nombre: string; texto: string; min: number; da: Costo }[] = [
  { nombre: 'Vuelta a la isla', texto: 'Vuelve antes de que se enfríe la sopa.', min: 30, da: { comida: 150, madera: 150 } },
  { nombre: 'Costa lejana', texto: 'Hay playas donde nadie dejó huellas.', min: 120, da: { oro: 300, barro: 300, comida: 200, brasa: 1 } },
  { nombre: 'Detrás de las nubes', texto: 'Sale de noche y vuelve de día.', min: 480, da: { oro: 700, piedra: 600, madera: 600, brasa: 4 } },
];
