import { app, avisar, intentar, suena } from '../app';
import { ADORNOS, CRECE, EDIFICIOS, OBSTACULOS, TERRENOS, TINAJA, type Grupo } from '../datos/edificios';
import { MISIONES, REGIONES, grietaHonda } from '../datos/misiones';
import { CUANTOS, nombreAldea } from '../datos/nombres';
import { DRAGONES, ESPECIES, RESECOS, TROPAS, TROPA_IDS } from '../datos/tropas';
import { DIBUJOS } from '../escena/hojas';
import { COMIDAS_ADULTO, COMIDAS_CRIA, fuerzaNivel } from '../nucleo/juego';
import { NOMBRE_RECURSO, RECURSOS, type Dragon, type Especie, type Pieza, type Recurso, type TropaId } from '../nucleo/tipos';
import { corto, duracion } from '../nucleo/util';
import { ICONO, barra, boton, cuenta, dib, estrellas, h, precio, retrato } from './dom';
import type { Interfaz, Panel } from './interfaz';

const DIBUJO: Record<string, string> = { centro: 'centro_1', muralla: 'muralla_x', cerca: 'cerca_x' };
export const dibujoDe = (t: string, n = 1) => (t === 'centro' ? `centro_${n}` : DIBUJO[t] ?? t);
export const nombreDe = (t: string) => EDIFICIOS[t]?.nombre ?? (t === 'cerca' ? 'Cerca' : DIBUJOS[t]?.nombre ?? t);
const dato = (icono: string, texto: string) => h('li', null, dib(icono, 22), h('span', null, texto));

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
        h('nav', { class: 'pestanas', role: 'tablist' }, PESTANAS.map(([id, nombre, d]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === pestana), class: id === pestana ? 'activa' : '', al: { click: () => { pestana = id; suena('toque'); ui.refrescar(true); } } }, dib(d, 30, 44), h('span', null, nombre)))),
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
    type: 'button', class: `tarjeta ${no ? 'apagada' : ''} ${cerrado ? 'cerrada' : ''} ${resalta ? 'resalta' : ''}`,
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
        ed && p.t !== 'muralla' && h('p', { class: 'nivel' }, `Nivel ${p.n}`, estrellas(p.n, 16)),
        h('p', null, ed?.texto ?? `Da ${ADORNOS[p.t]?.encanto ?? 0} de encanto a la aldea.`), datos(p)));
      if (!ed) return [cabeza, h('div', { class: 'acciones fijas' }, boton('Mover', () => { ui.cerrar(); ui.aldea.mover(p); }, { clase: 'claro' }), boton('Quitar', () => { ui.cerrar(); intentar(() => j.quitar(id)); suena('quita'); }, { clase: 'claro' }))];
      if (p.obra) return [cabeza, enObra(p)];
      return [cabeza, especial(ui, p), h('div', { class: 'acciones fijas' },
        ed.produce && j.acumulado(p) > 0 && boton(`Cosechar ${j.acumulado(p)}`, () => { if (intentar(() => j.cosechar(id))) suena('cosecha'); }, { icono: ICONO[ed.produce] }),
        p.t === 'muralla' ? boton('Quitar', () => { ui.cerrar(); intentar(() => j.quitar(id)); suena('quita'); }, { clase: 'claro' })
          : p.n < (ed.nivelMax ?? 3) && boton(`Mejorar a nivel ${p.n + 1}`, () => { if (intentar(() => { j.mejorar(id); return true; })) { suena('construye'); ui.cerrar(); } }, { clase: 'verde', no: j.porQueNoMejorar(p), costo: j.costoNivel(p.t, p.n + 1), seg: j.segNivel(p.t, p.n + 1) }),
        boton('Mover', () => { ui.cerrar(); ui.aldea.mover(p); }, { clase: 'claro' }))];
    },
  };
}

function datos(p: Pieza): HTMLElement | null {
  const j = app.juego, ed = EDIFICIOS[p.t];
  if (!ed) return null;
  const n = p.n - 1, sig = p.n < (ed.nivelMax ?? 3) ? p.n : -1;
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
  if (p.t === 'curanderia') l.push(dato('i_corazon', `Recupera al ${[30, 45, 60][n]} % de los caídos`));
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
  if (p.t === 'horno') return horno(ui);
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
  const abre = p.n < 3 ? Object.entries(EDIFICIOS).filter(([, e]) => !e.maximo[p.n - 1] && e.maximo[p.n]).map(([t]) => t) : [];
  const alb = j.costoAlbanil();
  return h('div', { class: 'bloques' },
    abre.length > 0 && h('section', null, h('h3', null, `En nivel ${p.n + 1} se desbloquea`), h('div', { class: 'fila-fotos' }, abre.map((t) => h('figure', null, dib(dibujoDe(t), 46, 64), h('figcaption', null, nombreDe(t)))))),
    h('section', { class: 'renglon' }, h('p', null, h('b', null, `${j.e.albaniles} albañiles. `), alb ? 'Con uno más avanzas varias obras a la vez.' : 'Es toda la cuadrilla de la isla.'), alb && boton('Contratar', () => { if (intentar(() => { j.contratarAlbanil(); return true; })) suena('listo'); }, { clase: 'claro', costo: { brasa: alb }, no: j.falta({ brasa: alb }) })),
    h('section', { class: 'renglon' }, h('p', null, 'La aldea se llama ', h('b', null, nombreAldea(j.e.nombre)), '.'), boton('Cambiar', () => ui.abrir(panelNombre(ui)), { clase: 'claro' })));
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
    ],
  };
}

function lineaTropa(t: TropaId, extra: (HTMLElement | null)[], detalle?: string): HTMLElement {
  const d = TROPAS[t], n = app.juego.nivelTropa(t), f = fuerzaNivel(n);
  return h('li', { class: 'linea' }, retrato(t, 56), h('div', { class: 'medio' }, h('strong', null, d.nombre, n > 1 && h('em', null, ` nv. ${n}`)), h('small', null, detalle ?? d.texto),
    h('span', { class: 'mini' }, h('span', null, dib('i_corazon', 14), Math.round(d.vida * f)), d.cura ? h('span', null, dib('curandera', 16), `cura ${Math.round(d.cura * f)}`) : h('span', null, dib('i_ataque', 14), Math.round(d.dano * f)), h('span', null, dib('i_poblacion', 14), d.cupo))), h('div', { class: 'lado' }, extra));
}

function entrenar(p: Pieza): HTMLElement {
  const j = app.juego;
  const cola = p.cola ?? [];
  const seg = cola.length ? j.segEntrenar(p, cola[0].t) * 1000 : 0;
  const c = cola.length ? j.costoAcelerar(cola.at(-1)!.fin) : 0;
  return h('div', { class: 'bloques' },
    h('p', { class: 'nota' }, `Lugar ocupado: ${j.cupoUsado()} de ${j.cupo()}.`),
    cola.length > 0 && h('section', { class: 'proceso' }, h('div', { class: 'fila-fotos chicas' }, cola.map((q) => retrato(q.t, 38))), h('p', null, `${TROPAS[cola[0].t].nombre} en `, cuenta(cola[0].fin)), barra(cola[0].fin - seg, cola[0].fin), boton('Terminar todos', () => intentar(() => j.acelerarCola(p.id)), { clase: 'claro', costo: { brasa: c }, no: j.falta({ brasa: c }) })),
    h('ul', { class: 'lista' }, EDIFICIOS[p.t].entrena!.map((t) => {
      const cerrada = j.tinaja < TROPAS[t].tinaja;
      return lineaTropa(t, [
        h('small', { class: 'tienes' }, `Tienes ${j.e.tropas[t] ?? 0}`),
        boton('Entrenar', () => { if (intentar(() => { j.entrenar(p.id, t); return true; })) suena('marcha'); }, { clase: 'chico', no: j.porQueNoEntrenar(p, t) }),
        cerrada ? h('small', null, `Tinaja ${TROPAS[t].tinaja}`) : h('span', { class: 'junto' }, precio(TROPAS[t].costo, false, 16), h('small', null, duracion(j.segEntrenar(p, t)))),
      ]);
    })));
}

function fragua(): HTMLElement {
  const j = app.juego;
  return h('ul', { class: 'lista' }, TROPA_IDS.filter((t) => TROPAS[t].tinaja <= j.tinaja).map((t) => {
    const n = j.nivelTropa(t), k = Math.round((fuerzaNivel(n + 1) / fuerzaNivel(n) - 1) * 100);
    return lineaTropa(t, n >= 5 ? [h('small', null, 'Nivel máximo')] : [boton(`A nivel ${n + 1}`, () => { if (intentar(() => { j.mejorarTropa(t); return true; })) suena('listo'); }, { clase: 'chico', no: j.porQueNoFragua(t) }), precio(j.costoFragua(t), false, 16)], n >= 5 ? 'No hay mejor filo en la isla.' : `Al mejorar: +${k} % de vida y ${TROPAS[t].cura ? 'curación' : 'daño'}.`);
  }));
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

function horno(ui: Interfaz): HTMLElement {
  return h('div', { class: 'bloques' }, nidos(), boton('Ver mis dragones', () => ui.abrir(panelDragones(ui)), { clase: 'claro', icono: 'i_huevo' }));
}

function nidos(): HTMLElement {
  const j = app.juego;
  const calientes = j.e.dragones.filter((d) => d.fase === 'huevo');
  const guardados = ESPECIES.filter((e) => (j.e.huevos[e] ?? 0) > 0);
  return h('section', { class: 'bloques' },
    calientes.map((d) => { const c = j.costoAcelerar(d.fin!); return h('div', { class: 'linea' }, dib(`${d.especie}_huevo`, 58), h('div', { class: 'medio' }, h('strong', null, `Huevo de ${DRAGONES[d.especie].nombre}`), h('small', null, 'Se abre en ', cuenta(d.fin!)), barra(d.fin! - j.segIncubar(d.especie) * 1000, d.fin!)), h('div', { class: 'lado' }, boton('Ya', () => intentar(() => j.acelerarHuevo(d.id)), { clase: 'chico', costo: { brasa: c }, no: j.falta({ brasa: c }), aria: 'Terminar ya' }))); }),
    guardados.map((e) => h('div', { class: 'linea' }, dib(`${e}_huevo`, 58), h('div', { class: 'medio' }, h('strong', null, `Huevo de ${DRAGONES[e].nombre}`, (j.e.huevos[e] ?? 0) > 1 && ` ×${j.e.huevos[e]}`), h('small', null, DRAGONES[e].texto)), h('div', { class: 'lado' }, boton('Al horno', () => { if (intentar(() => j.incubar(e))) suena('fuego'); }, { clase: 'chico', no: j.porQueNoIncubar(e) }), h('span', { class: 'junto' }, precio({ madera: DRAGONES[e].lena }, false, 16), h('small', null, duracion(j.segIncubar(e))))))),
    !calientes.length && !guardados.length && h('p', { class: 'nota' }, 'No tienes huevos por ahora. Los Resecos los esconden: gana batallas en el mapa para encontrarlos.'));
}

// ------------------------------------------------------------ dragones

const DONDE: Record<Especie, string> = { hornalla: 'El encargo del horno', nenufaria: 'Llano Cuarteado, batalla 4', cerroverde: 'Dunas de Vidrio, batalla 2', papalote: 'Dunas de Vidrio, batalla 4', carambara: 'Cumbre Callada, batalla 4', candil: 'Grieta honda 3' };

export function panelDragones(ui: Interfaz, resalta?: number): Panel {
  return {
    titulo: 'Dragones', icono: 'i_huevo', clase: 'alto',
    cuerpo: () => {
      const j = app.juego;
      const vivos = j.e.dragones.filter((d) => d.fase !== 'huevo');
      return [
        !j.tiene('horno') && h('p', { class: 'nota' }, 'Construye el horno de dragones para calentar tu primer huevo.'),
        !j.tiene('horno') && j.maximo('horno') > j.hay('horno') && boton('Construir el horno', () => { ui.cerrar(); if (!j.porQueNo('horno')) ui.aldea.colocar('horno'); else { abrirEn('horno'); ui.abrir(panelConstruir(ui, 'horno')); } }, { icono: 'i_construir' }),
        vivos.map((d) => fichaDragon(ui, d, d.id === resalta)),
        j.tiene('horno') && h('h3', null, 'Huevos'), j.tiene('horno') && nidos(),
        h('h3', null, 'Especies de la isla'),
        h('ul', { class: 'especies' }, ESPECIES.map((e) => { const tengo = vivos.some((d) => d.especie === e) || (j.e.huevos[e] ?? 0) > 0 || j.e.dragones.some((d) => d.especie === e); return h('li', { class: tengo ? '' : 'silueta' }, dib(`${e}_adulto`, 58, 84), h('strong', null, tengo ? DRAGONES[e].nombre : '???'), h('small', null, tengo ? DRAGONES[e].soplo.nombre : DONDE[e])); })),
      ];
    },
  };
}

function fichaDragon(ui: Interfaz, d: Dragon, resalta: boolean): HTMLElement {
  const j = app.juego, q = DRAGONES[d.especie], cria = d.fase === 'cria', f = 1 + 0.25 * (d.nivel - 1);
  const max = !cria && d.nivel >= 5, meta = cria ? COMIDAS_CRIA : COMIDAS_ADULTO;
  const hambre = (d.hambre ?? 0) <= j.ahora(), descansa = (d.descansa ?? 0) > j.ahora();
  const e = h('article', { class: `dragon ${resalta ? 'resalta' : ''}` }, retrato(`${d.especie}_${d.fase}`, 92), h('div', { class: 'medio' },
    h('strong', null, q.nombre, h('em', null, cria ? ' cría' : ` nv. ${d.nivel}`)),
    h('small', null, cria ? q.texto : `${q.soplo.nombre}: ${q.soplo.texto}`),
    !cria && h('span', { class: 'mini' }, h('span', null, dib('i_corazon', 14), Math.round(q.vida * f)), h('span', null, dib('i_ataque', 14), Math.round(q.dano * f))),
    descansa && h('small', null, 'Descansa. Podrá pelear en ', cuenta(d.descansa!)),
    max ? h('small', null, 'Ya es enorme. No puede crecer más.') : [h('span', { class: 'comidas', role: 'img', 'aria-label': `${d.comidas} de ${meta} comidas` }, Array.from({ length: meta }, (_, i) => h('i', { class: i < d.comidas ? 'llena' : '' }))), h('small', null, cria ? `Le faltan ${meta - d.comidas} comidas para crecer.` : `Con ${meta - d.comidas} comidas más sube de nivel.`)],
    h('div', { class: 'acciones' }, !max && (hambre ? boton('Dar de comer', () => { if (intentar(() => { j.alimentar(d.id); return true; })) suena('come'); }, { clase: 'chico', costo: j.costoComida(d), no: j.porQueNoAlimentar(d) }) : h('small', null, 'Vuelve a tener hambre en ', cuenta(d.hambre!))), boton('Buscar', () => { ui.cerrar(); ui.aldea.irADragon(d.id); }, { clase: 'chico claro' }))));
  if (resalta) requestAnimationFrame(() => e.scrollIntoView({ block: 'center' }));
  return e;
}

// ------------------------------------------------------------ encargos

export function panelEncargos(ui: Interfaz): Panel {
  return {
    titulo: 'Encargos', icono: 'i_estrella',
    cuerpo: () => {
      const j = app.juego, l = j.encargosActivos();
      if (!l.length) return [h('p', { class: 'nota' }, 'Cumpliste todos los encargos de Nana Greda. Las grietas hondas te esperan en el mapa.')];
      return [h('ul', { class: 'lista' }, l.map((q) => {
        const listo = j.cumplido(q);
        return h('li', { class: `encargo ${listo ? 'listo' : ''}` }, h('strong', null, q.titulo), h('small', null, q.texto), barra(j.avance(q) / q.meta), h('div', { class: 'renglon' }, h('span', { class: 'junto' }, precio(q.premio, true, 18), q.huevo && h('span', { class: 'cuanto' }, dib(`${q.huevo}_huevo`, 26), h('b', null, 'un huevo'))),
          listo ? boton('Cobrar', () => ui.cobrar(q.id), { clase: 'chico verde' }) : boton('Ir', () => ui.ir(q), { clase: 'chico claro' })));
      }))];
    },
  };
}

// ------------------------------------------------------------ mapa

export function panelMapa(ui: Interfaz): Panel {
  return {
    titulo: 'Mapa', icono: 'i_mapa', clase: 'alto mapa',
    cuerpo: () => {
      const j = app.juego;
      const no = j.porQueNoDefender();
      const hondas = Boolean(j.e.estrellas['cumbre-4']);
      const actual = MISIONES.find((m) => !j.e.estrellas[m.id]);
      const partes: HTMLElement[] = [
        h('section', { class: `defensa ${no ? 'apagada' : ''}` }, dib('i_defensa', 44), h('div', { class: 'medio' }, h('strong', null, 'Defender la aldea'), h('small', null, j.tinaja < 2 ? 'Los Resecos vendrán cuando la Gran Tinaja llegue a nivel 2.' : no ? ['La próxima grieta se abre en ', cuenta(j.e.proximaGrieta)] : `Se está abriendo una grieta. Aldea defendida ${j.e.defensas} ${j.e.defensas === 1 ? 'vez' : 'veces'}.`)), boton('Defender', () => ui.prepararBatalla('defensa'), { clase: 'chico', no })),
        ...REGIONES.map((r, i) => {
          const ms = MISIONES.filter((m) => m.region === i), abierta = j.disponible(ms[0].id);
          return h('section', { class: `region region-${i} ${abierta ? '' : 'cerrada'}` }, h('header', null, h('h3', null, r.nombre), h('p', null, abierta ? r.texto : 'Primero gana la región anterior.')),
            h('ol', { class: 'ruta' }, ms.map((m, k) => {
              const va = j.disponible(m.id), n = j.e.estrellas[m.id] ?? 0;
              return h('li', { class: `parada p${k} ${m === actual ? 'actual' : ''}` }, h('button', { type: 'button', 'aria-label': `${m.nombre}, ${n} estrellas`, class: va ? '' : 'cerrada', al: { click: () => { if (!va) { avisar('Primero gana la batalla anterior', 'mal'); suena('no'); return; } suena('toque'); ui.prepararBatalla(m.id); } } }, va ? h('b', null, String(k + 1)) : dib('i_llave', 22)), n ? estrellas(n, 14) : h('span', { class: 'estrellas' }), h('span', { class: 'cartel' }, m.nombre));
            })));
        }),
      ];
      if (hondas) {
        const m = grietaHonda(j.e.hondura);
        partes.unshift(h('section', { class: 'defensa honda' }, retrato('rey_reseco', 48), h('div', { class: 'medio' }, h('strong', null, m.nombre), h('small', null, 'Las grietas hondas no tienen final. Cada una es más dura que la anterior.')), boton('Bajar', () => ui.prepararBatalla(m.id), { clase: 'chico' })));
      }
      if (actual) requestAnimationFrame(() => document.querySelector('.parada.actual')?.scrollIntoView({ block: 'center' }));
      return partes;
    },
  };
}

/** Enemigos de una misión, para saber con qué ir. */
export function resumenEnemigos(lista: [keyof typeof RESECOS, number][]): HTMLElement {
  const junto = new Map<keyof typeof RESECOS, number>();
  for (const [t, n] of lista) junto.set(t, (junto.get(t) ?? 0) + n);
  return h('ul', { class: 'enemigos' }, [...junto].map(([t, n]) => h('li', null, retrato(t, 50), h('b', null, `×${n}`), h('div', null, h('strong', null, RESECOS[t].nombre), h('small', null, RESECOS[t].texto)))));
}

// ------------------------------------------------------------ tropas y parcelas

export function panelTropas(ui: Interfaz): Panel {
  return {
    titulo: 'Tropas', icono: 'i_ataque',
    cuerpo: () => {
      const j = app.juego, l = TROPA_IDS.filter((t) => j.e.tropas[t]);
      const casa = (t: TropaId) => Object.keys(EDIFICIOS).find((e) => EDIFICIOS[e].entrena?.includes(t))!;
      return [h('p', { class: 'nota' }, `Lugar ocupado: ${j.cupoUsado()} de ${j.cupo()}. El cuartel y la cocina común dan más lugar.`),
        l.length ? h('ul', { class: 'lista' }, l.map((t) => lineaTropa(t, [h('b', { class: 'cuantos' }, `×${j.e.tropas[t]}`)]))) : h('p', { class: 'nota' }, 'Todavía no hay nadie entrenado.'),
        h('div', { class: 'acciones' }, [...new Set(TROPA_IDS.map(casa))].filter((t) => j.tiene(t)).map((t) => boton(nombreDe(t), () => { const p = j.hechos(t)[0]; ui.abrir(panelPieza(ui, p.id)); ui.aldea.irA(p.id); }, { clase: 'chico claro', icono: t })), !j.tiene('cuartel') && boton('Construir un cuartel', () => { abrirEn('cuartel'); ui.abrir(panelConstruir(ui, 'cuartel')); }, { icono: 'i_construir' }))];
    },
  };
}

export function panelParcela(ui: Interfaz, i: number): Panel {
  return {
    titulo: 'Tierra nueva', icono: 'i_mapa',
    cuerpo: () => {
      const j = app.juego, { costo } = j.costoParcela();
      return [h('p', null, 'Amplía la aldea con esta parcela. Ganas espacio y también lo que crece en ella: árboles, rocas y, con suerte, alguna ruina.'), h('div', { class: 'acciones' }, boton('Ampliar', () => { if (intentar(() => { j.ampliar(i); return true; })) { suena('listo'); ui.cerrar(); } }, { clase: 'verde', costo, no: j.porQueNoAmpliar(i) }))];
    },
  };
}
