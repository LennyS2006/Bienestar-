import type { Costo, Especie, ResecoId } from '../nucleo/tipos';

export interface Region {
  id: string; nombre: string; texto: string; suelo: string; mezcla: string; estorbos: string[];
  /** texturas de suelo que se cambian en esta región: terreno → dibujo */
  texturas?: Record<string, string>;
  /** color detrás del campo, y el tinte de las fortalezas */
  fondo: number;
  tinte: number;
}
export const REGIONES: Region[] = [
  { id: 'llano', nombre: 'Llano Cuarteado', texto: 'Aquí hubo un río. Todavía se ve su forma en el suelo.', suelo: 'seco', mezcla: 'tierra', estorbos: ['cactus', 'arbol_seco', 'roca_a'], fondo: 0xb99a63, tinte: 0xffffff },
  { id: 'dunas', nombre: 'Dunas de Vidrio', texto: 'El calor derritió la arena y el viento la dejó en pedazos.', suelo: 'arena', mezcla: 'seco', estorbos: ['roca_b', 'cactus', 'palmera'], fondo: 0xc9b37c, tinte: 0xfff0d2 },
  { id: 'cumbre', nombre: 'Cumbre Callada', texto: 'Tanta nieve y nada de agua: aquí se la guardan toda.', suelo: 'nieve', mezcla: 'nieve', estorbos: ['pino_nevado', 'roca_b', 'veta_cristal'], fondo: 0xb9cfdc, tinte: 0xe2efff },
  { id: 'salina', nombre: 'La Salina', texto: 'El mar se fue sin avisar y dejó todo blanco.', suelo: 'nieve', mezcla: 'arena', estorbos: ['pilar_sal', 'cristal_sal', 'roca_a'], texturas: { nieve: 'sal' }, fondo: 0xe6dcda, tinte: 0xfff4f0 },
  { id: 'carbon', nombre: 'Bosque de Carbón', texto: 'Los árboles siguen de pie, pero ya no se acuerdan de por qué.', suelo: 'seco', mezcla: 'tierra', estorbos: ['arbol_quemado', 'tocon_brasa', 'roca_volcanica'], texturas: { seco: 'ceniza', tierra: 'ceniza' }, fondo: 0x7c706c, tinte: 0xcfc2c4 },
  { id: 'crater', nombre: 'Cráter del Primer Horno', texto: 'Aquí se coció la primera vasija. Nadie se acordó de apagarlo.', suelo: 'tierra', mezcla: 'seco', estorbos: ['roca_volcanica', 'fumarola', 'tocon_brasa'], texturas: { tierra: 'lava', seco: 'ceniza' }, fondo: 0x3a2c30, tinte: 0xd9b0ae },
];

export interface Mision {
  id: string;
  region: number;
  nombre: string;
  texto: string;
  enemigos: [ResecoId, number][];
  /** llegan más tarde: [segundo, tipo, cuántos] */
  refuerzos?: [number, ResecoId, number][];
  nivel: number;
  /** segundos para la tercera estrella */
  marca: number;
  estorbos: number;
  premio: Costo;
  xp: number;
  huevo?: Especie;
}

export const MISIONES: Mision[] = [
  { id: 'llano-1', region: 0, nombre: 'Tres sombras', texto: 'Unos cardonchos se plantaron en el camino. No parecen tener prisa.', enemigos: [['cardoncho', 3]], nivel: 1, marca: 25, estorbos: 3, premio: { oro: 80, comida: 60 }, xp: 30 },
  { id: 'llano-2', region: 0, nombre: 'Zarza con dientes', texto: 'Los zarzalobos buscan a quien esté más lejos. Cuida la retaguardia.', enemigos: [['cardoncho', 3], ['zarzalobo', 4]], nivel: 1.2, marca: 26, estorbos: 4, premio: { oro: 120, madera: 100 }, xp: 40 },
  { id: 'llano-3', region: 0, nombre: 'El terco', texto: 'Un espinajo no sabe frenar. Que lo reciba alguien resistente.', enemigos: [['espinajo', 1], ['cardoncho', 6]], refuerzos: [[14, 'zarzalobo', 3]], nivel: 1.6, marca: 34, estorbos: 5, premio: { oro: 160, barro: 160 }, xp: 50 },
  { id: 'llano-4', region: 0, nombre: 'El cauce vacío', texto: 'Algo brilla en el fondo del cauce, entre dos remolinos de polvo.', enemigos: [['polvorin', 3], ['cardoncho', 5], ['zarzalobo', 3]], refuerzos: [[14, 'cardoncho', 4], [28, 'polvorin', 2]], nivel: 2, marca: 42, estorbos: 6, premio: { oro: 220, piedra: 120, brasa: 3 }, xp: 70, huevo: 'nenufaria' },
  { id: 'dunas-1', region: 1, nombre: 'Huellas que se borran', texto: 'Una manada entera. Se los oye antes de verlos.', enemigos: [['zarzalobo', 14], ['cardoncho', 5]], refuerzos: [[10, 'zarzalobo', 8]], nivel: 3, marca: 26, estorbos: 5, premio: { oro: 260, comida: 220 }, xp: 85 },
  { id: 'dunas-2', region: 1, nombre: 'La roca que camina', texto: 'Las flechas le rebotan. Busca golpes fuertes o fuego.', enemigos: [['pedrusco', 2], ['cardoncho', 8]], refuerzos: [[16, 'cardoncho', 4]], nivel: 3.1, marca: 40, estorbos: 6, premio: { oro: 300, piedra: 240 }, xp: 100, huevo: 'cerroverde' },
  { id: 'dunas-3', region: 1, nombre: 'Estampida', texto: 'Vienen corriendo y no piensan parar.', enemigos: [['espinajo', 7], ['zarzalobo', 7]], refuerzos: [[12, 'espinajo', 4], [26, 'espinajo', 3]], nivel: 4, marca: 48, estorbos: 4, premio: { oro: 360, madera: 320 }, xp: 115 },
  { id: 'dunas-4', region: 1, nombre: 'El ojo del remolino', texto: 'En el centro no sopla nada. Ahí está el nido.', enemigos: [['polvorin', 6], ['pedrusco', 2], ['cardoncho', 6]], refuerzos: [[15, 'polvorin', 3], [30, 'pedrusco', 1]], nivel: 4, marca: 54, estorbos: 6, premio: { oro: 450, piedra: 300, brasa: 5 }, xp: 150, huevo: 'papalote' },
  { id: 'cumbre-1', region: 2, nombre: 'Nieve con sed', texto: 'La nieve cruje distinto cuando algo duerme debajo.', enemigos: [['cardoncho', 12], ['zarzalobo', 10], ['polvorin', 6], ['espinajo', 4]], refuerzos: [[12, 'zarzalobo', 8], [26, 'polvorin', 5]], nivel: 6, marca: 44, estorbos: 7, premio: { oro: 550, comida: 450 }, xp: 180 },
  { id: 'cumbre-2', region: 2, nombre: 'El paso angosto', texto: 'Solo se puede avanzar de a pocos. Ellos lo saben.', enemigos: [['pedrusco', 6], ['espinajo', 6], ['cardoncho', 8]], refuerzos: [[18, 'espinajo', 5], [34, 'pedrusco', 2]], nivel: 4.2, marca: 62, estorbos: 12, premio: { oro: 650, piedra: 520 }, xp: 210 },
  { id: 'cumbre-3', region: 2, nombre: 'Los que guardan el agua', texto: 'Detrás de ellos se oye un río entero, quieto.', enemigos: [['pedrusco', 7], ['polvorin', 8], ['cardoncho', 8]], refuerzos: [[14, 'zarzalobo', 10], [28, 'espinajo', 6]], nivel: 5.2, marca: 54, estorbos: 7, premio: { oro: 800, madera: 700, brasa: 8 }, xp: 260 },
  { id: 'cumbre-4', region: 2, nombre: 'El Rey Reseco', texto: 'Alguna vez cuidó la lluvia. Ya no se acuerda.', enemigos: [['rey_reseco', 1], ['pedrusco', 5], ['polvorin', 4], ['cardoncho', 8]], refuerzos: [[18, 'zarzalobo', 10], [36, 'pedrusco', 3]], nivel: 5.5, marca: 78, estorbos: 5, premio: { oro: 1500, piedra: 900, brasa: 20 }, xp: 450, huevo: 'carambara' },

  { id: 'salina-1', region: 3, nombre: 'Costra blanca', texto: 'Llovió en todos lados menos aquí. Alguien no quiere que llueva.', enemigos: [['salitroso', 10], ['cardoncho', 10]], refuerzos: [[12, 'garzon', 5], [26, 'salitroso', 6]], nivel: 9, marca: 48, estorbos: 6, premio: { oro: 1000, comida: 900 }, xp: 320 },
  { id: 'salina-2', region: 3, nombre: 'Patas largas', texto: 'Escupen sal desde lejos y no se mueven de su charco. Hay que ir a buscarlos.', enemigos: [['garzon', 11], ['salitroso', 9]], refuerzos: [[14, 'zarzalobo', 12], [30, 'garzon', 6]], nivel: 9, marca: 54, estorbos: 5, premio: { oro: 1100, barro: 1100 }, xp: 350 },
  { id: 'salina-3', region: 3, nombre: 'Estatuas que respiran', texto: 'No las cuentes. Cada vez que las cuentas hay una más.', enemigos: [['pedrusco', 7], ['salitroso', 12], ['garzon', 5]], refuerzos: [[16, 'salitroso', 8], [32, 'pedrusco', 4]], nivel: 8, marca: 64, estorbos: 8, premio: { oro: 1300, piedra: 1200, brasa: 10 }, xp: 390 },
  { id: 'salina-4', region: 3, nombre: 'Tenaza Vieja', texto: 'Cuando levanta las pinzas, el suelo avisa. Toca lejos y saca a tu gente de ahí.', enemigos: [['tenaza', 1], ['salitroso', 9], ['garzon', 6]], refuerzos: [[20, 'salitroso', 7], [40, 'garzon', 6]], nivel: 6.5, marca: 84, estorbos: 4, premio: { oro: 2200, piedra: 1500, brasa: 30 }, xp: 600 },

  { id: 'carbon-1', region: 4, nombre: 'Huele a quemado', texto: 'Los tizoneros revientan al caer. Que caigan lejos de tu gente.', enemigos: [['tizonero', 15], ['zarzalobo', 12]], refuerzos: [[12, 'tizonero', 10], [26, 'espinajo', 7]], nivel: 12, marca: 50, estorbos: 7, premio: { oro: 1500, madera: 1500 }, xp: 450 },
  { id: 'carbon-2', region: 4, nombre: 'Bandada', texto: 'Pasan por arriba de tus golems como si no estuvieran. Cuida a quienes curan.', enemigos: [['cuervo_hollin', 15], ['cardoncho', 14]], refuerzos: [[14, 'cuervo_hollin', 10], [28, 'tizonero', 10]], nivel: 13, marca: 54, estorbos: 6, premio: { oro: 1700, comida: 1700 }, xp: 480 },
  { id: 'carbon-3', region: 4, nombre: 'Bajo la ceniza', texto: 'Las brasas no se apagaron. Solo cerraron los ojos.', enemigos: [['pedrusco', 8], ['tizonero', 13], ['cuervo_hollin', 8]], refuerzos: [[16, 'espinajo', 10], [34, 'cuervo_hollin', 10]], nivel: 11, marca: 64, estorbos: 9, premio: { oro: 1900, piedra: 1700, brasa: 14 }, xp: 530 },
  { id: 'carbon-4', region: 4, nombre: 'El Carbonero', texto: 'Quemó el bosque para no tener frío. Donde el suelo se ponga rojo, no te quedes.', enemigos: [['carbonero', 1], ['tizonero', 9], ['pedrusco', 5]], refuerzos: [[18, 'cuervo_hollin', 9], [38, 'tizonero', 8]], nivel: 4.4, marca: 92, estorbos: 4, premio: { oro: 3200, madera: 2400, brasa: 40 }, xp: 800 },

  { id: 'crater-1', region: 5, nombre: 'Reflejos', texto: 'Brillan tanto que da pena romperlos. Hay que romperlos igual.', enemigos: [['vidriado', 14], ['garzon', 9]], refuerzos: [[14, 'vidriado', 8], [30, 'salitroso', 12]], nivel: 16, marca: 58, estorbos: 7, premio: { oro: 2100, barro: 2100 }, xp: 620 },
  { id: 'crater-2', region: 5, nombre: 'Uno, dos, cuatro', texto: 'Si partes una escoria te quedan dos. Los golpes en grupo ayudan.', enemigos: [['escoria', 11], ['vidriado', 9]], refuerzos: [[16, 'escoria', 6], [34, 'tizonero', 14]], nivel: 16, marca: 66, estorbos: 7, premio: { oro: 2300, piedra: 2200 }, xp: 660 },
  { id: 'crater-3', region: 5, nombre: 'La última escalera', texto: 'Baja en espiral, como la rosca de una vasija. Abajo se oye respirar.', enemigos: [['escoria', 9], ['vidriado', 11], ['cuervo_hollin', 11]], refuerzos: [[16, 'tizonero', 14], [32, 'pedrusco', 8], [46, 'cuervo_hollin', 12]], nivel: 15.5, marca: 78, estorbos: 9, premio: { oro: 2600, comida: 2400, brasa: 20 }, xp: 720 },
  { id: 'crater-4', region: 5, nombre: 'La Grieta Madre', texto: 'De ella salieron todos. No es mala: está rota.', enemigos: [['grieta_madre', 1], ['vidriado', 9], ['escoria', 4]], refuerzos: [[20, 'tizonero', 9], [42, 'cuervo_hollin', 9]], nivel: 5.8, marca: 110, estorbos: 3, premio: { oro: 5000, piedra: 4000, brasa: 80 }, xp: 1500, huevo: 'arcillon' },
];
/** Los ids en el orden en que se abren. */
export const ORDEN_MISIONES = MISIONES.map((m) => m.id);

/** Batallas sin fin después del Rey Reseco. Cada hondura es más dura que la anterior. */
export function grietaHonda(hondura: number): Mision {
  const n = hondura + 1;
  const hasta = (base: number, cada: number, max: number) => Math.min(max, base + Math.floor(n / cada));
  const enemigos: [ResecoId, number][] = [['cardoncho', hasta(8, 1, 14)], ['pedrusco', hasta(4, 2, 9)], [(['espinajo', 'polvorin'] as const)[n % 2], hasta(4, 2, 9)]];
  if (n % 3 === 0) enemigos.push([(['rey_reseco', 'tenaza', 'carbonero'] as const)[n < 9 ? 0 : (n / 3) % 3], 1]);
  if (n > 6) enemigos.push([(['salitroso', 'tizonero', 'vidriado', 'escoria'] as const)[n % 4], hasta(1, 3, 8)]);
  return {
    id: `honda-${n}`, region: hondura % (hondura < 6 ? 3 : 6), nombre: `Grieta honda ${n}`, texto: 'Baja un poco más que ayer.', enemigos, refuerzos: [[16, 'zarzalobo', hasta(8, 1, 14)], [32, 'espinajo', hasta(3, 3, 7)]],
    nivel: 4.5 + n * 0.5, marca: 75, estorbos: 6, premio: { oro: 500 + 120 * n, piedra: 300 + 60 * n, brasa: 3 + Math.floor(n / 2) }, xp: 200 + 30 * n, huevo: n === 3 ? 'candil' : undefined,
  };
}
export const misionPorId = (id: string): Mision | undefined => (id.startsWith('honda-') ? grietaHonda(Number(id.slice(6)) - 1) : MISIONES.find((m) => m.id === id));

/** Oleadas que atacan la aldea. Crecen con cada defensa ganada. */
export function oleadas(veces: number): { nivel: number; lista: { seg: number; grupo: [ResecoId, number][] }[] } {
  const c = (n: number) => Math.min(13, Math.round(n * (1 + veces * 0.3)));
  const lista: { seg: number; grupo: [ResecoId, number][] }[] = [
    { seg: 3, grupo: [['cardoncho', c(4)], ['zarzalobo', c(1)]] },
    { seg: 18, grupo: [['zarzalobo', c(4)], ['cardoncho', c(3)]] },
    { seg: 36, grupo: [['espinajo', c(2)], ['cardoncho', c(3)]] },
  ];
  if (veces >= 1) lista.push({ seg: 54, grupo: [['polvorin', c(2)], ['pedrusco', Math.min(6, 1 + Math.floor(veces / 2))]] });
  if (veces >= 5 && veces % 3 === 2) lista.push({ seg: 72, grupo: [['rey_reseco', 1], ['zarzalobo', c(2)]] });
  if (veces >= 9) lista.push({ seg: 62, grupo: [[(['cuervo_hollin', 'tizonero', 'salitroso'] as const)[veces % 3], c(1)]] });
  return { nivel: 1.5 + veces * 0.7, lista };
}
