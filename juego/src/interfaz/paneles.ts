import { app, avisar, intentar, suena } from '../app';
import { ADORNOS, CRECE, EDIFICIOS, NIVEL_MAX, OBSTACULOS, TERRENOS, TINAJA, type Grupo } from '../datos/edificios';
import { CUANTOS, nombreAldea } from '../datos/nombres';
import { nube } from '../nube/nube';
import { centroParcela, zonaDe, type Zona } from '../nucleo/mundo';
import { NOMBRE_RECURSO, RECURSOS, type Pieza, type Recurso } from '../nucleo/tipos';
import { corto } from '../nucleo/util';
import { dato, dibujoDe, nombreDe, pestanas } from './comun';
import { ICONO, barra, boton, cuenta, dib, estrellas, h, precio } from './dom';
import { esperanEnNidal, nidos, panelDragones } from './dragones';
import type { Interfaz, Panel } from './interfaz';
import { panelNombreUnico } from './social';
import { entrenar, fragua, heroes } from './tropas';

// ------------------------------------------------------------ construir

type Pestana = Grupo | 'adornos' | 'suelo';
const PESTANAS: [Pestana, string, string][] = [['vivienda', 'Aldea', 'casa'], ['recursos', 'Recursos', 'huerta'], ['tropas', 'Tropas', 'cuartel'], ['defensa', 'Defensa', 'torre_vigia'], ['magia', 'Magia', 'horno'], ['adornos', 'Adornos', 'fuente'], ['suelo', 'Suelo', 'camino']];
let pestana: Pestana = 'vivienda';

export function abrirEn(t: string): void {
  pestana = EDIFICIOS[t]?.grupo ?? (TERRENOS[t] ? 'suelo' : 'adornos');
}

export function panelConstruir(ui: Interfaz, resalta?: string): Panel {
  return {
    titulo: 'Construir', icono: 'i_construir', clase: 'alto',
    cuerpo: () => {
      const j = app.juego;
      const ids = pestana === 'adornos' ? Object.keys(ADORNOS) : pestana === 'suelo' ? Object.keys(TERRENOS).filter((t) => TERRENOS[t].pintable) : Object.keys(EDIFICIOS).filter((t) => t !== 'centro' && EDIFICIOS[t].grupo === pestana);
      const orden = (t: string) => (EDIFICIOS[t] ? (EDIFICIOS[t].maximo.findIndex((n) => n > 0)) : ADORNOS[t]?.tinaja ?? 0);
      ids.sort((a, b) => (orden(a) > j.tinaja - 1 ? 1 : 0) - (orden(b) > j.tinaja - 1 ? 1 : 0));
      return [
        pestanas(ui, PESTANAS, pestana, (id) => { pestana = id; }),
        pestana === 'adornos' && h('p', { class: 'nota' }, `Los adornos dan encanto: cada punto sube un poco el oro de las casas. Llevas ${j.encanto()} de encanto (+${Math.round(j.extraEncanto() * 100)} % de oro).`),
        pestana === 'suelo' && h('p', { class: 'nota' }, 'Elige un suelo y arrastra el dedo para pintarlo.'),
        h('div', { class: 'tarjetas' },
          (pestana === 'adornos' || pestana === 'suelo') && h('button', { type: 'button', class: 'tarjeta', al: { click: () => { suena('toque'); ui.cerrar(); ui.aldea.pincel('goma'); } } }, h('span', { class: 'foto' }, dib('i_construir', 54)), h('strong', null, 'Quitar'), h('small', null, 'Borra adornos, cercas y murallas. Devuelve la mitad.')),
          ids.map((t) => tarjeta(ui, t, t === resalta))),
      ];
    },
  };
}

function tarjeta(ui: Interfaz, t: string, resalta: boolean): HTMLElement {
  const j = app.juego;
  const ed = EDIFICIOS[t], suelo = TERRENOS[t] && !ADORNOS[t] && !ed;
  const no = suelo ? null : j.porQueNo(t);
  const cerrado = no?.startsWith('Se desbloquea') ?? false;
  const e = h('button', {
    type: 'button', 'data-id': t, class: `tarjeta ${no ? 'apagada' : ''} ${cerrado ? 'cerrada' : ''} ${resalta ? 'resalta' : ''}`,
    al: {
      click: () => {
        if (no) { avisar(no, 'mal'); suena('no'); return; }
        suena('toque');
        ui.cerrar();
        if (suelo || t === 'muralla' || t === 'cerca') ui.aldea.pincel(t);
        else ui.aldea.colocar(t);
      },
    },
  },
    h('span', { class: 'foto' }, dib(dibujoDe(t), 78, 112)),
    h('strong', null, nombreDe(t)),
    ed && h('small', null, ed.texto),
    !ed && !suelo && h('small', null, `+${ADORNOS[t].encanto} de encanto`),
    cerrado ? h('span', { class: 'candado' }, dib('i_llave', 18), no!.replace('Se desbloquea con la ', '')) : precio(suelo ? TERRENOS[t].costo ?? {} : j.costoNivel(t, 1), false, 18),
    ed && !cerrado && h('span', { class: 'conteo' }, `${j.hay(t)}/${j.maximo(t)}`));
  if (resalta) requestAnimationFrame(() => e.scrollIntoView({ block: 'center' }));
  return e;
}

// ------------------------------------------------------------ ficha de una pieza

export function panelPieza(ui: Interfaz, id: number): Panel {
  const p0 = app.juego.pieza(id)!;
  return {
    titulo: nombreDe(p0.t), clase: 'ficha', pieza: id,
    cuerpo: () => {
      const j = app.juego;
      const p = j.pieza(id);
      if (!p) { queueMicrotask(() => ui.cerrar()); return []; }
      if (j.esObstaculo(p)) return obstaculo(ui, p);
      const ed = EDIFICIOS[p.t];
      const cabeza = h('div', { class: 'cabeza' }, h('span', { class: 'foto' }, dib(dibujoDe(p.t, p.n), 104, 140)), h('div', null,
        ed && p.t !== 'muralla' && h('p', { class: 'nivel' }, `Nivel ${p.n}`, estrellas(p.n, 16, ed.nivelMax ?? NIVEL_MAX)),
        h('p', null, ed?.texto ?? `Da ${ADORNOS[p.t]?.encanto ?? 0} de encanto a la aldea.`), datos(p)));
      if (!ed) return [cabeza, h('div', { class: 'acciones fijas' }, boton('Mover', () => { ui.cerrar(); ui.aldea.mover(p); }, { clase: 'claro' }), boton('Quitar', () => { ui.cerrar(); intentar(() => j.quitar(id)); suena('quita'); }, { clase: 'claro' }))];
      if (p.obra) return [cabeza, enObra(p)];
      return [cabeza, especial(ui, p), h('div', { class: 'acciones fijas' },
        ed.produce && j.acumulado(p) > 0 && boton(`Cosechar ${j.acumulado(p)}`, () => { if (intentar(() => j.cosechar(id))) suena('cosecha'); }, { icono: ICONO[ed.produce] }),
        p.t === 'muralla' ? boton('Quitar', () => { ui.cerrar(); intentar(() => j.quitar(id)); suena('quita'); }, { clase: 'claro' })
          : p.n < (ed.nivelMax ?? NIVEL_MAX) && boton(`Mejorar a nivel ${p.n + 1}`, () => { if (intentar(() => { j.mejorar(id); return true; })) { suena('construye'); ui.cerrar(); } }, { clase: 'verde', no: j.porQueNoMejorar(p), costo: j.costoNivel(p.t, p.n + 1), seg: j.segNivel(p.t, p.n + 1) }),
        boton('Mover', () => { ui.cerrar(); ui.aldea.mover(p); }, { clase: 'claro' }))];
    },
  };
}

function datos(p: Pieza): HTMLElement | null {
  const j = app.juego, ed = EDIFICIOS[p.t];
  if (!ed) return null;
  const n = p.n - 1, sig = p.n < (ed.nivelMax ?? NIVEL_MAX) ? p.n : -1;
  const l: HTMLElement[] = [];
  const cambia = (a: number, b: number | null) => (b === null || b === a ? `${a}` : `${a} → ${b}`);
  if (ed.tasa && ed.produce) l.push(dato(ICONO[ed.produce], `${j.tasa(p).toFixed(1).replace('.', ',').replace(',0', '')} por minuto, hasta ${j.tope(p)}`));
  if (p.t === 'huerta') l.push(dato('molino', j.molinoCerca(p) ? 'Un molino cercano la ayuda: +50 %' : 'Con un molino cerca rinde +50 %'));
  if (ed.vecinos) l.push(dato('i_poblacion', `${cambia(Math.round(ed.vecinos * CRECE.vecinos[n]), sig > 0 ? Math.round(ed.vecinos * CRECE.vecinos[sig]) : null)} vecinos`));
  if (ed.gente) l.push(dato('i_poblacion', `Trabajan ${ed.gente} ${ed.gente === 1 ? 'vecino' : 'vecinos'}`));
  if (ed.guarda) l.push(dato('i_cofre', `Guarda ${cambia(ed.guarda * CRECE.guarda[n], sig > 0 ? ed.guarda * CRECE.guarda[sig] : null)} más de cada recurso`));
  if (p.t === 'centro') l.push(dato('i_cofre', `Guarda ${cambia(TINAJA[n].guarda, sig > 0 ? TINAJA[sig].guarda : null)} de cada recurso`));
  if (ed.cupo) l.push(dato('i_ataque', `Lugar para ${cambia(Math.round(ed.cupo * CRECE.cupo[n]), sig > 0 ? Math.round(ed.cupo * CRECE.cupo[sig]) : null)}`));
  if (ed.ataque) l.push(dato('i_ataque', `${cambia(Math.round(ed.ataque.dano * CRECE.dano[n]), sig > 0 ? Math.round(ed.ataque.dano * CRECE.dano[sig]) : null)} de daño`));
  if (ed.grupo === 'defensa') l.push(dato('i_defensa', `${cambia(Math.round(ed.vida * CRECE.vida[n]), sig > 0 && p.t !== 'muralla' ? Math.round(ed.vida * CRECE.vida[sig]) : null)} de resistencia`));
  if (p.t === 'centro') l.push(dato('i_huevo', `Dragones hasta nivel ${cambia([5, 5, 5, 6, 7][n], sig > 0 ? [5, 5, 5, 6, 7][sig] : null)}`));
  if (p.t === 'horno') l.push(dato('i_huevo', `Calienta ${cambia([1, 2, 2, 3, 3][n], sig > 0 ? [1, 2, 2, 3, 3][sig] : null)} a la vez`));
  if (p.t === 'nidal') l.push(dato('i_huevo', `Lugar para ${cambia(8 + 2 * p.n, sig > 0 ? 10 + 2 * p.n : null)} dragones`), dato('i_vuelo', `${cambia(Math.min(3, p.n), sig > 0 ? Math.min(3, p.n + 1) : null)} ${p.n > 1 ? 'vuelos' : 'vuelo'} a la vez`));
  if (p.t === 'casa_heroes') l.push(dato('i_heroe', `Héroes hasta nivel ${cambia(3 * p.n, sig > 0 ? 3 * p.n + 3 : null)}`));
  if (p.t === 'curanderia') l.push(dato('i_corazon', `Recupera al ${[30, 45, 60, 68, 75][n]} % de los caídos`));
  return l.length ? h('ul', { class: 'datos' }, l) : null;
}

function enObra(p: Pieza): HTMLElement {
  const j = app.juego, seg = j.segNivel(p.t, p.obra === 'mejora' ? p.n + 1 : 1) * 1000;
  const c = j.costoAcelerar(p.fin!);
  return h('div', { class: 'proceso' }, h('p', null, p.obra === 'mejora' ? `Subiendo a nivel ${p.n + 1}. Falta ` : 'En construcción. Falta ', cuenta(p.fin!)), barra(p.fin! - seg, p.fin!),
    boton('Terminar ya', () => intentar(() => j.acelerar(p.id)), { costo: { brasa: c }, no: j.falta({ brasa: c }) }));
}

function obstaculo(ui: Interfaz, p: Pieza): HTMLElement[] {
  const j = app.juego, o = OBSTACULOS[p.t];
  return [
    h('div', { class: 'cabeza' }, h('span', { class: 'foto' }, dib(p.t, 96)), h('div', null, h('p', null, Object.keys(o.da).length ? 'Al despejarlo ganas:' : 'Al despejarlo queda libre el lugar.'), Object.keys(o.da).length > 0 && precio(o.da, true, 24))),
    p.obra ? h('div', { class: 'proceso' }, h('p', null, 'Despejando. Falta ', cuenta(p.fin!)), barra(p.fin! - o.seg * 1000, p.fin!))
      : h('div', { class: 'acciones' }, boton('Despejar', () => { if (intentar(() => { j.despejar(p.id); return true; })) { suena('construye'); ui.cerrar(); } }, { icono: 'i_construir', no: j.albanilesLibres() < 1 ? 'Todos los albañiles están ocupados' : null, seg: o.seg })),
  ];
}

function especial(ui: Interfaz, p: Pieza): HTMLElement | null {
  const j = app.juego;
  if (p.t === 'centro') return centro(ui, p);
  if (EDIFICIOS[p.t].entrena) return entrenar(p);
  if (p.t === 'fragua') return fragua();
  if (p.t === 'horno') return h('div', { class: 'bloques' }, nidos(), boton('Ver mis dragones', () => ui.abrir(panelDragones(ui, undefined, 'mios')), { clase: 'claro', icono: 'i_huevo' }));
  if (p.t === 'nidal') return h('div', { class: 'bloques' }, esperanEnNidal() > 0 && h('p', null, 'Hay algo esperando en el nidal.'), boton('Huevos y vuelos', () => ui.abrir(panelDragones(ui, undefined, 'nidal')), { icono: 'i_cria' }));
  if (p.t === 'casa_heroes') return h('div', { class: 'bloques' }, heroes());
  if (p.t === 'mercado') return mercado(ui);
  if (p.t === 'embarcadero') {
    return h('div', { class: 'proceso' }, j.boteListo()
      ? [h('p', null, 'El bote está amarrado y trae un cofre.'), boton('Abrir el cofre', () => { const c = intentar(() => j.abrirBote()); if (c) { suena('cofre'); void ui.premio('El cofre del bote', c); } }, { icono: 'i_cofre' })]
      : [h('p', null, 'El próximo bote llega en ', cuenta(j.e.bote)), barra(j.e.bote - j.horasBote() * 3600000, j.e.bote)]);
  }
  return null;
}

function centro(ui: Interfaz, p: Pieza): HTMLElement {
  const j = app.juego;
  const abre = p.n < NIVEL_MAX ? Object.entries(EDIFICIOS).filter(([, e]) => !e.maximo[p.n - 1] && e.maximo[p.n]).map(([t]) => t) : [];
  const alb = j.costoAlbanil();
  return h('div', { class: 'bloques' },
    abre.length > 0 && h('section', null, h('h3', null, `En nivel ${p.n + 1} se desbloquea`), h('div', { class: 'fila-fotos' }, abre.map((t) => h('figure', null, dib(dibujoDe(t), 46, 64), h('figcaption', null, nombreDe(t)))))),
    h('section', { class: 'renglon' }, h('p', null, h('b', null, `${j.e.albaniles} albañiles. `), alb ? 'Con uno más avanzas varias obras a la vez.' : 'Es toda la cuadrilla de la isla.'), alb && boton('Contratar', () => { if (intentar(() => { j.contratarAlbanil(); return true; })) suena('listo'); }, { clase: 'claro', costo: { brasa: alb }, no: j.falta({ brasa: alb }) })),
    h('section', { class: 'renglon' }, h('p', null, 'La aldea se llama ', h('b', null, nube.nombre), '.'), boton('Cambiar', () => ui.abrir(nube.situacion === 'cuenta' ? panelNombreUnico(ui) : panelNombre(ui)), { clase: 'claro' })));
}

export function panelNombre(ui: Interfaz): Panel {
  const n: [number, number] = [...app.juego.e.nombre];
  return {
    titulo: 'Nombre de la aldea',
    cuerpo: () => [
      h('p', { class: 'nombre-grande' }, nombreAldea(n)),
      h('div', { class: 'selectores' }, [0, 1].map((k) => h('div', null,
        h('button', { type: 'button', class: 'giro', 'aria-label': 'Anterior', al: { click: () => { n[k] = (n[k] + CUANTOS[k] - 1) % CUANTOS[k]; suena('paso'); ui.refrescar(true); } } }, '‹'),
        h('span', null, nombreAldea(n).split(' ')[k]),
        h('button', { type: 'button', class: 'giro', 'aria-label': 'Siguiente', al: { click: () => { n[k] = (n[k] + 1) % CUANTOS[k]; suena('paso'); ui.refrescar(true); } } }, '›')))),
      h('div', { class: 'acciones' }, boton('Al azar', () => { n[0] = Math.floor(Math.random() * CUANTOS[0]); n[1] = Math.floor(Math.random() * CUANTOS[1]); ui.refrescar(true); }, { clase: 'claro' }), boton('Quedarse con este', () => { app.juego.e.nombre = [n[0], n[1]]; app.juego.avisos.emitir('cambio', undefined); suena('listo'); ui.cerrar(); }, { clase: 'verde' })),
      nube.hay && h('section', { class: 'renglon' }, h('p', { class: 'nota' }, 'Con una cuenta le pones el que quieras, y nadie más lo puede usar.'), boton('Crear cuenta', () => void ui.entrar('crear'), { clase: 'chico claro' })),
    ],
  };
}

let trueque: { de: Recurso; a: Recurso; n: number } = { de: 'madera', a: 'barro', n: 100 };
function mercado(ui: Interfaz): HTMLElement {
  const j = app.juego;
  const vistos = RECURSOS.filter((r) => r !== 'piedra' || j.tinaja > 1);
  const elige = (k: 'de' | 'a') => h('div', { class: 'elige', role: 'group', 'aria-label': k === 'de' ? 'Das' : 'Recibes' }, h('span', null, k === 'de' ? 'Das' : 'Recibes'), vistos.map((r) => h('button', { type: 'button', class: trueque[k] === r ? 'activa' : '', 'aria-pressed': String(trueque[k] === r), 'aria-label': NOMBRE_RECURSO[r], al: { click: () => { const o = k === 'de' ? 'a' : 'de'; if (trueque[o] === r) trueque[o] = trueque[k]; trueque[k] = r; suena('paso'); ui.refrescar(true); } } }, dib(ICONO[r], 32))));
  const da = j.cambioMercado(trueque.de, trueque.a, trueque.n);
  const no = j.e.rec[trueque.de] < trueque.n ? `Te falta ${NOMBRE_RECURSO[trueque.de]}` : j.espacio(trueque.a) < 1 ? `No te cabe más ${NOMBRE_RECURSO[trueque.a]}` : null;
  return h('div', { class: 'bloques' }, elige('de'), elige('a'),
    h('div', { class: 'elige' }, h('span', null, 'Cuánto'), [50, 100, 250, 500, 1000].filter((n) => n <= Math.max(100, j.guarda())).map((n) => h('button', { type: 'button', class: `numero ${trueque.n === n ? 'activa' : ''}`, 'aria-pressed': String(trueque.n === n), al: { click: () => { trueque = { ...trueque, n }; suena('paso'); ui.refrescar(true); } } }, String(n)))),
    boton(`Cambiar por ${corto(da)}`, () => { const n = intentar(() => j.cambiar(trueque.de, trueque.a, trueque.n)); if (n) { suena('moneda'); avisar(`Recibiste ${n} de ${NOMBRE_RECURSO[trueque.a]}`, 'bien'); } }, { clase: 'verde', icono: ICONO[trueque.a], costo: { [trueque.de]: trueque.n }, no }));
}

// ------------------------------------------------------------ parcelas

const TIERRAS: Record<Zona, [string, string]> = {
  pradera: ['Pradera', 'Pasto blando y buena sombra. Se construye sin pelear con nada.'],
  bosque: ['Monte del oeste', 'Los árboles están tan juntos que comparten las ramas.'],
  nieve: ['Las nieves', 'Hace frío, pero entre las rocas brillan cristales.'],
  seco: ['La tierra seca', 'Cactus, polvo y alguna veta que nadie terminó de sacar.'],
  playa: ['La bahía', 'Arena, palmeras y agua mansa. Desde aquí se ven los islotes.'],
};

export function panelParcela(ui: Interfaz, i: number): Panel {
  return {
    titulo: TIERRAS[((c) => zonaDe(c.x, c.y))(centroParcela(i))][0], icono: 'i_mapa',
    cuerpo: () => {
      const j = app.juego, { costo } = j.costoParcela(), c = centroParcela(i), zona = zonaDe(c.x, c.y);
      return [
        h('p', { class: 'lema' }, TIERRAS[zona][1]),
        h('p', null, 'Ganas espacio y también lo que crece en ella: árboles, rocas y, con suerte, alguna ruina.'),
        h('div', { class: 'renglon' }, h('small', null, 'Al abrirla encuentras'), h('span', { class: 'junto' }, precio(j.hallazgo(i), true, 20))),
        h('div', { class: 'acciones' }, boton('Ampliar', () => { if (intentar(() => { j.ampliar(i); return true; })) { suena('listo'); ui.cerrar(); } }, { clase: 'verde', costo, no: j.porQueNoAmpliar(i) })),
      ];
    },
  };
}
