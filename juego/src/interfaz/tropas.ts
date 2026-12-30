import { app, intentar, suena } from '../app';
import { EDIFICIOS } from '../datos/edificios';
import { HEROES, HEROE_IDS, TROPAS, TROPA_IDS } from '../datos/tropas';
import { NIVEL_TROPA, fuerzaHeroe, fuerzaNivel } from '../nucleo/juego';
import type { HeroeId, Pieza, TropaId } from '../nucleo/tipos';
import { duracion } from '../nucleo/util';
import { nombreDe, pestanas } from './comun';
import { barra, boton, cuenta, dib, h, precio, retrato } from './dom';
import type { Interfaz, Panel } from './interfaz';
import { abrirEn, panelConstruir, panelPieza } from './paneles';

function lineaTropa(t: TropaId, extra: (HTMLElement | null)[], detalle?: string): HTMLElement {
  const d = TROPAS[t], n = app.juego.nivelTropa(t), f = fuerzaNivel(n);
  return h('li', { class: 'linea' }, retrato(t, 56), h('div', { class: 'medio' }, h('strong', null, d.nombre, n > 1 && h('em', null, ` nv. ${n}`)), h('small', null, detalle ?? d.texto),
    h('span', { class: 'mini' }, h('span', null, dib('i_corazon', 14), Math.round(d.vida * f)), d.cura ? h('span', null, dib('curandera', 16), `cura ${Math.round(d.cura * f)}`) : h('span', null, dib('i_ataque', 14), Math.round(d.dano * f)), h('span', null, dib('i_poblacion', 14), d.cupo))), h('div', { class: 'lado' }, extra));
}

export function entrenar(p: Pieza): HTMLElement {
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

export function fragua(): HTMLElement {
  const j = app.juego;
  return h('ul', { class: 'lista' }, TROPA_IDS.filter((t) => TROPAS[t].tinaja <= j.tinaja).map((t) => {
    const n = j.nivelTropa(t), k = Math.round((fuerzaNivel(n + 1) / fuerzaNivel(n) - 1) * 100), max = n >= NIVEL_TROPA;
    return lineaTropa(t, max ? [h('small', null, 'Nivel máximo')] : [boton(`A nivel ${n + 1}`, () => { if (intentar(() => { j.mejorarTropa(t); return true; })) suena('listo'); }, { clase: 'chico', no: j.porQueNoFragua(t) }), precio(j.costoFragua(t), false, 16)], max ? 'No hay mejor filo en la isla.' : `Al mejorar: +${k} % de vida y ${TROPAS[t].cura ? 'curación' : 'daño'}.`);
  }));
}

/** Fichas de los cuatro héroes, los que ya llegaron y los que faltan. */
export function heroes(resalta?: HeroeId): HTMLElement[] {
  const j = app.juego;
  const l = HEROE_IDS.map((id) => {
    const q = HEROES[id], yo = j.e.heroes[id], n = yo?.nivel ?? 1, f = fuerzaHeroe(n), descansa = (yo?.descansa ?? 0) > j.ahora();
    const e = h('article', { class: `dragon heroe ${yo ? '' : 'falta-heroe'} ${id === resalta ? 'resalta' : ''}` }, retrato(id, 96), h('div', { class: 'medio' },
      h('strong', null, q.nombre, yo && h('em', null, ` nv. ${n}`)), h('small', null, `${q.lema}. ${q.texto}`),
      yo ? [
        h('span', { class: 'mini' }, h('span', null, dib('i_corazon', 14), Math.round(q.vida * f)), h('span', null, dib('i_ataque', 14), Math.round(q.dano * f))),
        h('small', null, h('b', null, q.poder.nombre), `: ${q.poder.texto}`),
        descansa && h('small', null, 'Descansa. Podrá pelear en ', cuenta(yo.descansa!)),
        h('div', { class: 'acciones' }, j.maxNivelHeroe() >= 15 && n >= 15 ? h('small', null, 'Ya está en su mejor nivel.') : boton(`A nivel ${n + 1}`, () => { if (intentar(() => { j.subirHeroe(id); return true; })) suena('nivel'); }, { clase: 'chico', costo: j.costoHeroe(id), no: j.porQueNoSubirHeroe(id) })),
      ] : h('span', { class: 'candado' }, dib('i_llave', 18), q.llega.texto)));
    if (id === resalta) requestAnimationFrame(() => e.scrollIntoView({ block: 'center' }));
    return e;
  });
  return [h('p', { class: 'nota' }, j.maxHeroes() > 1 ? 'A cada pelea pueden ir dos héroes. Después descansan un rato.' : 'A cada pelea puede ir un héroe; con el Salón en nivel 4 van dos. Después descansan un rato.'), ...l];
}

let vista: 'tropas' | 'heroes' = 'tropas';
export function panelTropas(ui: Interfaz, cual?: 'tropas' | 'heroes', resalta?: HeroeId): Panel {
  vista = cual ?? vista;
  return {
    titulo: 'Tropas y héroes', icono: 'i_ataque', clase: 'alto',
    cuerpo: () => {
      const j = app.juego, l = TROPA_IDS.filter((t) => j.e.tropas[t]);
      const casa = (t: TropaId) => Object.keys(EDIFICIOS).find((e) => EDIFICIOS[e].entrena?.includes(t))!;
      const cabeza = pestanas(ui, [['tropas', 'Tropas', 'lancero'], ['heroes', 'Héroes', 'i_heroe']], vista, (v) => { vista = v; });
      const poner = (t: string) => boton(`Construir ${nombreDe(t)}`, () => { abrirEn(t); ui.abrir(panelConstruir(ui, t)); }, { icono: 'i_construir' });
      if (vista === 'heroes') return [cabeza, !j.tiene('casa_heroes') && h('div', { class: 'acciones' }, poner('casa_heroes')), ...heroes(resalta)];
      return [cabeza, h('p', { class: 'nota' }, `Lugar ocupado: ${j.cupoUsado()} de ${j.cupo()}. El cuartel y la cocina común dan más lugar.`),
        l.length ? h('ul', { class: 'lista' }, l.map((t) => lineaTropa(t, [h('b', { class: 'cuantos' }, `×${j.e.tropas[t]}`)]))) : h('p', { class: 'nota' }, 'Todavía no hay nadie entrenado.'),
        h('div', { class: 'acciones' }, [...new Set(TROPA_IDS.map(casa))].filter((t) => j.tiene(t)).map((t) => boton(nombreDe(t), () => { const p = j.hechos(t)[0]; ui.abrir(panelPieza(ui, p.id)); ui.aldea.irA(p.id); }, { clase: 'chico claro', icono: t })), !j.tiene('cuartel') && poner('cuartel'))];
    },
  };
}
