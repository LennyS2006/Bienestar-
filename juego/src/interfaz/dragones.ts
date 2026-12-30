import { app, intentar, suena } from '../app';
import { RUTAS } from '../datos/logros';
import { DRAGONES, ESPECIES } from '../datos/tropas';
import { COMIDAS_ADULTO, COMIDAS_CRIA, cruza, fuerzaDragon } from '../nucleo/juego';
import type { Dragon, Especie } from '../nucleo/tipos';
import { duracion } from '../nucleo/util';
import { pestanas } from './comun';
import { barra, boton, cuenta, dib, h, precio, retrato } from './dom';
import type { Interfaz, Panel } from './interfaz';
import { abrirEn, panelConstruir } from './paneles';

const DONDE: Partial<Record<Especie, string>> = {
  hornalla: 'El encargo del horno', nenufaria: 'Llano Cuarteado, batalla 4', cerroverde: 'Dunas de Vidrio, batalla 2', papalote: 'Dunas de Vidrio, batalla 4',
  carambara: 'Cumbre Callada, batalla 4', candil: 'Grieta honda 3', arcillon: 'El Cráter, batalla 4',
};
const donde = (e: Especie) => { const m = DRAGONES[e].mezcla; return DONDE[e] ?? (m ? `Nidal: ${DRAGONES[m[0]].nombre} con ${DRAGONES[m[1]].nombre}` : 'Nadie sabe'); };

type Vista = 'mios' | 'nidal' | 'especies';
let vista: Vista = 'mios', pareja: number[] = [], viajero = 0;

/** Cosas del nidal que esperan: un huevo nuevo o dragones que volvieron. */
export function esperanEnNidal(): number {
  const { e } = app.juego, t = app.juego.ahora();
  return (e.cria && e.cria.fin <= t ? 1 : 0) + e.vuelos.filter((v) => v.fin <= t).length;
}

export function nidos(): HTMLElement {
  const j = app.juego;
  const calientes = j.e.dragones.filter((d) => d.fase === 'huevo');
  const guardados = ESPECIES.filter((e) => (j.e.huevos[e] ?? 0) > 0);
  return h('section', { class: 'bloques' },
    calientes.map((d) => { const c = j.costoAcelerar(d.fin!); return h('div', { class: 'linea' }, dib(`${d.especie}_huevo`, 58), h('div', { class: 'medio' }, h('strong', null, `Huevo de ${DRAGONES[d.especie].nombre}`), h('small', null, 'Se abre en ', cuenta(d.fin!)), barra(d.fin! - j.segIncubar(d.especie) * 1000, d.fin!)), h('div', { class: 'lado' }, boton('Ya', () => intentar(() => j.acelerarHuevo(d.id)), { clase: 'chico', costo: { brasa: c }, no: j.falta({ brasa: c }), aria: 'Terminar ya' }))); }),
    guardados.map((e) => h('div', { class: 'linea' }, dib(`${e}_huevo`, 58), h('div', { class: 'medio' }, h('strong', null, `Huevo de ${DRAGONES[e].nombre}`, (j.e.huevos[e] ?? 0) > 1 && ` ×${j.e.huevos[e]}`), h('small', null, DRAGONES[e].texto)), h('div', { class: 'lado' }, boton('Al horno', () => { if (intentar(() => j.incubar(e))) suena('fuego'); }, { clase: 'chico', no: j.porQueNoIncubar(e) }), h('span', { class: 'junto' }, precio({ madera: DRAGONES[e].lena }, false, 16), h('small', null, duracion(j.segIncubar(e))))))),
    !calientes.length && !guardados.length && h('p', { class: 'nota' }, 'No tienes huevos por ahora. Los Resecos los esconden: gana batallas en el mapa para encontrarlos.'));
}

export function panelDragones(ui: Interfaz, resalta?: number, cual?: Vista): Panel {
  vista = cual ?? (resalta ? 'mios' : vista);
  return {
    titulo: 'Dragones', icono: 'i_huevo', clase: 'alto',
    cuerpo: () => {
      const j = app.juego, vivos = j.e.dragones.filter((d) => d.fase !== 'huevo');
      const cabeza = pestanas(ui, [['mios', 'Mis dragones', 'i_huevo'], ['nidal', 'Nidal', 'i_cria', esperanEnNidal()], ['especies', 'Especies', 'hornalla_cria']], vista, (v) => { vista = v; });
      const hacer = (t: string, texto: string) => boton(texto, () => { ui.cerrar(); if (!j.porQueNo(t)) ui.aldea.colocar(t); else { abrirEn(t); ui.abrir(panelConstruir(ui, t)); } }, { icono: 'i_construir' });
      if (vista === 'nidal') return [cabeza, ...(j.tiene('nidal') ? nidal(ui) : [h('p', { class: 'nota' }, 'En el nidal dos dragones adultos se hacen amigos y dejan un huevo distinto. También salen a volar y vuelven con cosas.'), j.hay('nidal') ? h('p', null, 'Tu nidal todavía está en construcción.') : j.maximo('nidal') ? hacer('nidal', 'Construir el nidal') : h('p', { class: 'candado' }, dib('i_llave', 18), 'Se desbloquea con la Gran Tinaja en nivel 3')])];
      if (vista === 'especies') {
        const tengo = new Set<string>([...j.e.dragones.map((d) => d.especie), ...ESPECIES.filter((e) => (j.e.huevos[e] ?? 0) > 0)]);
        return [cabeza, h('p', { class: 'nota' }, `Conoces ${tengo.size} de ${ESPECIES.length}. Las siluetas dicen dónde buscar.`),
          h('ul', { class: 'especies' }, ESPECIES.map((e) => h('li', { class: tengo.has(e) ? '' : 'silueta' }, dib(`${e}_adulto`, 62, 92), h('strong', null, tengo.has(e) ? DRAGONES[e].nombre : '???'), h('small', null, tengo.has(e) ? DRAGONES[e].soplo.nombre : donde(e)))))];
      }
      return [cabeza,
        !j.tiene('horno') && h('p', { class: 'nota' }, 'Construye el horno de dragones para calentar tu primer huevo.'),
        !j.tiene('horno') && j.maximo('horno') > j.hay('horno') && hacer('horno', 'Construir el horno'),
        vivos.length > 0 && h('p', { class: 'nota' }, `En la aldea caben ${j.lugarDragones()} dragones y tienes ${j.e.dragones.length}. A cada pelea van ${j.maxDragones()}.`),
        ...vivos.map((d) => ficha(ui, d, d.id === resalta)),
        j.tiene('horno') && h('h3', null, 'Huevos'), j.tiene('horno') && nidos()];
    },
  };
}

function ficha(ui: Interfaz, d: Dragon, resalta: boolean): HTMLElement {
  const j = app.juego, q = DRAGONES[d.especie], cria = d.fase === 'cria', f = fuerzaDragon(d.nivel);
  const max = !cria && d.nivel >= j.maxNivelDragon(), meta = cria ? COMIDAS_CRIA : COMIDAS_ADULTO;
  const hambre = (d.hambre ?? 0) <= j.ahora(), descansa = (d.descansa ?? 0) > j.ahora(), va = j.ocupado(d);
  const e = h('article', { class: `dragon ${resalta ? 'resalta' : ''}` }, retrato(`${d.especie}_${d.fase}`, 92), h('div', { class: 'medio' },
    h('strong', null, q.nombre, h('em', null, cria ? ' cría' : ` nv. ${d.nivel}`)),
    h('small', null, cria ? q.texto : `${q.soplo.nombre}: ${q.soplo.texto}`),
    !cria && h('span', { class: 'mini' }, h('span', null, dib('i_corazon', 14), Math.round(q.vida * f)), h('span', null, dib('i_ataque', 14), Math.round(q.dano * f))),
    va && h('small', null, h('b', null, `${va}.`)),
    descansa && h('small', null, 'Descansa. Podrá pelear en ', cuenta(d.descansa!)),
    max ? h('small', null, d.nivel >= 7 ? 'Ya es enorme. No puede crecer más.' : j.porQueNoAlimentar(d)) : [h('span', { class: 'comidas', role: 'img', 'aria-label': `${d.comidas} de ${meta} comidas` }, Array.from({ length: meta }, (_, i) => h('i', { class: i < d.comidas ? 'llena' : '' }))), h('small', null, cria ? `Le faltan ${meta - d.comidas} comidas para crecer.` : `Con ${meta - d.comidas} comidas más sube de nivel.`)],
    h('div', { class: 'acciones' }, !max && !va && (hambre ? boton('Dar de comer', () => { if (intentar(() => { j.alimentar(d.id); return true; })) suena('come'); }, { clase: 'chico', costo: j.costoComida(d), no: j.porQueNoAlimentar(d) }) : h('small', null, 'Vuelve a tener hambre en ', cuenta(d.hambre!))), !va && boton('Buscar', () => { ui.cerrar(); ui.aldea.irADragon(d.id); }, { clase: 'chico claro' }))));
  if (resalta) requestAnimationFrame(() => e.scrollIntoView({ block: 'center' }));
  return e;
}

/** Fila de dragones adultos para tocar. */
function elegibles(marcados: number[], toca: (d: Dragon) => void): HTMLElement {
  const j = app.juego, l = j.e.dragones.filter((d) => d.fase === 'adulto');
  return h('div', { class: 'elegibles' }, l.map((d) => { const no = j.ocupado(d), si = marcados.includes(d.id); return h('button', { type: 'button', class: `${si ? 'activa' : ''} ${no ? 'ocupado' : ''}`, 'aria-pressed': String(si), 'aria-label': `${DRAGONES[d.especie].nombre}, nivel ${d.nivel}`, al: { click: () => { if (no) { app.avisos.emitir('aviso', { texto: `${DRAGONES[d.especie].nombre}: ${no.toLowerCase()}`, tipo: 'mal' }); suena('no'); return; } suena('paso'); toca(d); } } }, retrato(`${d.especie}_adulto`, 58), h('small', null, `${DRAGONES[d.especie].nombre} ${d.nivel}`)); }));
}

function nidal(ui: Interfaz): (HTMLElement | false)[] {
  const j = app.juego, t = j.ahora(), c = j.e.cria, dragon = (id: number) => j.e.dragones.find((d) => d.id === id);
  const partes: (HTMLElement | false)[] = [h('h3', null, 'Huevos distintos')];
  if (c) {
    const listo = c.fin <= t, padres = c.de.map((id) => dragon(id)!), brasa = j.costoAcelerar(c.fin);
    partes.push(h('div', { class: 'proceso' }, h('div', { class: 'cruce' }, retrato(`${padres[0].especie}_adulto`, 62), h('b', null, '+'), retrato(`${padres[1].especie}_adulto`, 62), h('b', null, '='), dib(`${c.huevo}_huevo`, 62)),
      listo ? h('p', null, `Dejaron un huevo de ${DRAGONES[c.huevo].nombre}.`) : h('p', null, 'Se están haciendo amigos. Falta ', cuenta(c.fin)), !listo && barra(c.fin - j.segCria(c.huevo) * 1000, c.fin),
      listo ? boton('Recoger el huevo', () => recoger(ui), { clase: 'verde', icono: 'i_huevo' }) : boton('Terminar ya', () => intentar(() => j.acelerarCria()), { costo: { brasa }, no: j.falta({ brasa }) })));
  } else {
    pareja = pareja.filter((id) => { const d = dragon(id); return d?.fase === 'adulto' && !j.ocupado(d); });
    const [a, b] = pareja.map(dragon), adultos = j.e.dragones.filter((d) => d.fase === 'adulto').length;
    if (adultos < 2) partes.push(h('p', { class: 'nota' }, 'Hacen falta dos dragones adultos.'));
    else {
      partes.push(h('p', { class: 'nota' }, 'Elige dos. Algunas parejas dejan un huevo de una especie que no se encuentra en ningún otro lado.'), elegibles(pareja, (d) => { pareja = pareja.includes(d.id) ? pareja.filter((q) => q !== d.id) : [...pareja, d.id].slice(-2); ui.refrescar(true); }));
      if (a && b) {
        const huevo = cruza(a, b);
        partes.push(h('div', { class: 'proceso' }, h('div', { class: 'cruce' }, retrato(`${a.especie}_adulto`, 62), h('b', null, '+'), retrato(`${b.especie}_adulto`, 62), h('b', null, '='), dib(`${huevo}_huevo`, 62)), h('p', null, 'Dejarán un huevo de ', h('b', null, DRAGONES[huevo].nombre), '.'),
          boton('Llevarlos al nidal', () => { if (intentar(() => { j.criar(a.id, b.id); return true; })) { suena('listo'); pareja = []; } }, { clase: 'verde', costo: j.costoCria(huevo), seg: j.segCria(huevo), no: j.porQueNoCriar(a, b) })));
      }
    }
  }
  partes.push(h('h3', null, `Vuelos (${j.e.vuelos.length} de ${j.maxVuelos()})`));
  for (const v of j.e.vuelos) {
    const d = dragon(v.dragon)!, listo = v.fin <= t, r = RUTAS[v.ruta];
    partes.push(h('div', { class: `linea ${listo ? 'lista-ya' : ''}` }, retrato(`${d.especie}_adulto`, 58), h('div', { class: 'medio' }, h('strong', null, r.nombre), listo ? h('small', null, `${DRAGONES[d.especie].nombre} ya volvió.`) : h('small', null, `${DRAGONES[d.especie].nombre} vuelve en `, cuenta(v.fin)), !listo && barra(v.fin - r.min * 60000, v.fin)), listo ? boton('Recibir', () => recibir(ui, d), { clase: 'chico verde' }) : null));
  }
  if (j.e.vuelos.length < j.maxVuelos()) {
    const libres = j.e.dragones.filter((d) => !j.porQueNoVolar(d)).sort((a, b) => b.nivel - a.nivel), d = libres.find((q) => q.id === viajero) ?? libres[0];
    if (!d) partes.push(h('p', { class: 'nota' }, 'No hay ningún dragón adulto libre.'));
    else partes.push(h('p', { class: 'nota' }, 'Mientras vuela no puede pelear. A más nivel, más trae.'), elegibles([d.id], (q) => { viajero = q.id; ui.refrescar(true); }),
      h('ul', { class: 'lista' }, RUTAS.map((r, i) => h('li', { class: 'linea' }, dib('i_vuelo', 40), h('div', { class: 'medio' }, h('strong', null, r.nombre), h('small', null, r.texto), precio(j.premioVuelo(d, i), true, 16)), h('div', { class: 'lado' }, boton('Mandar', () => { if (intentar(() => { j.mandar(d.id, i); return true; })) suena('vuela'); }, { clase: 'chico', no: j.porQueNoVolar(d) }), h('small', null, duracion(r.min * 60)))))));
  }
  return partes;
}

export function recoger(ui: Interfaz): void {
  const e = intentar(() => app.juego.recogerHuevo());
  if (!e) return;
  suena('nace');
  void ui.ventana('¡Un huevo distinto!', [h('div', { class: 'botin-huevo' }, dib(`${e}_huevo`, 130), h('p', null, `Es de ${DRAGONES[e].nombre}. Ponlo en el horno.`))], [{ texto: 'Qué bien', clase: 'verde' }], 'premio');
}

export function recibir(ui: Interfaz, d: Dragon): void {
  const c = intentar(() => app.juego.recibir(d.id));
  if (!c) return;
  suena('cofre');
  void ui.premio(`${DRAGONES[d.especie].nombre} volvió`, c);
}
