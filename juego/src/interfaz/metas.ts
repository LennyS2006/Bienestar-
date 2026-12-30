import { app, avisar, intentar, suena } from '../app';
import { LOGROS, PREMIO_LOGRO } from '../datos/logros';
import { pestanas } from './comun';
import { barra, boton, cuenta, dib, estrellas, h, precio } from './dom';
import type { Interfaz, Panel } from './interfaz';

type Vista = 'encargos' | 'hoy' | 'logros';
let vista: Vista = 'encargos';

/** Momento en que empieza el día siguiente, en la hora del teléfono. */
function manana(): number {
  const d = new Date(app.juego.ahora());
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
}

export function panelEncargos(ui: Interfaz, cual?: Vista): Panel {
  vista = cual ?? vista;
  return {
    titulo: 'Encargos', icono: 'i_estrella', clase: 'alto',
    cuerpo: () => {
      const j = app.juego, d = j.e.dia;
      const deHoy = j.tareas().filter((t) => !d!.hechas.includes(t.id) && j.avanceTarea(t) >= t.meta).length + (d && !d.cofre && d.tareas.length && d.hechas.length >= d.tareas.length ? 1 : 0);
      const cabeza = pestanas(ui, [['encargos', 'Encargos', 'i_estrella', j.encargosActivos().filter((q) => j.cumplido(q)).length], ['hoy', 'Hoy', 'i_tarea', deHoy], ['logros', 'Logros', 'i_logro', LOGROS.filter((l) => j.logroListo(l)).length]], vista, (v) => { vista = v; });
      return [cabeza, ...(vista === 'encargos' ? encargos(ui) : vista === 'hoy' ? hoy(ui) : logros())];
    },
  };
}

function encargos(ui: Interfaz): HTMLElement[] {
  const j = app.juego, l = j.encargosActivos();
  if (!l.length) return [h('p', { class: 'nota' }, 'Cumpliste todos los encargos de Nana Greda. Las grietas hondas te esperan en el mapa.')];
  return [h('ul', { class: 'lista dos' }, l.map((q) => {
    const listo = j.cumplido(q);
    return h('li', { class: `encargo ${listo ? 'listo' : ''}` }, h('strong', null, q.titulo), h('small', null, q.texto), barra(j.avance(q) / q.meta), h('div', { class: 'renglon' }, h('span', { class: 'junto' }, precio(q.premio, true, 18), q.huevo && h('span', { class: 'cuanto' }, dib(`${q.huevo}_huevo`, 26), h('b', null, 'un huevo'))),
      listo ? boton('Cobrar', () => ui.cobrar(q.id), { clase: 'chico verde' }) : boton('Ir', () => ui.ir(q), { clase: 'chico claro' })));
  }))];
}

function hoy(ui: Interfaz): (HTMLElement | false)[] {
  const j = app.juego, d = j.e.dia;
  if (!d || !d.tareas.length) return [h('p', { class: 'nota' }, 'Hoy no hay tareas. Vuelve mañana.')];
  const n = d.hechas.length, listo = n >= d.tareas.length && !d.cofre;
  return [
    h('section', { class: `defensa cofre ${listo ? 'listo' : ''} ${d.cofre ? 'apagada' : ''}` }, dib('i_cofre', 54), h('div', { class: 'medio' }, h('strong', null, 'Cofre del día'), h('small', null, d.cofre ? 'Ya lo abriste. Mañana hay otro.' : `Cobra las tres tareas para abrirlo. Llevas ${n} de ${d.tareas.length}.`), !d.cofre && precio(j.premioCofre(), true, 16)),
      listo && boton('Abrir', () => { const c = intentar(() => j.cobrarCofre()); if (c) { suena('cofre'); void ui.premio('El cofre del día', c); } }, { clase: 'chico' })),
    h('ul', { class: 'lista dos' }, j.tareas().map((t) => {
      const v = j.avanceTarea(t), hecha = d.hechas.includes(t.id), esta = v >= t.meta && !hecha;
      return h('li', { class: `encargo ${esta ? 'listo' : ''} ${hecha ? 'hecho' : ''}` }, h('span', { class: 'junto' }, dib(t.icono, 28), h('strong', null, t.texto)), barra(v / t.meta), h('div', { class: 'renglon' }, precio(j.premioTarea(), true, 18),
        hecha ? h('b', null, 'Hecha') : esta ? boton('Cobrar', () => { const c = intentar(() => j.cobrarTarea(t.id)); if (c) { suena('moneda'); avisar(d.hechas.length >= d.tareas.length ? '¡Se puede abrir el cofre!' : 'Una tarea menos', 'bien'); } }, { clase: 'chico verde' }) : h('b', null, `${v} de ${t.meta}`)));
    })),
    h('p', { class: 'nota' }, 'Mañana hay tareas nuevas. Faltan ', cuenta(manana()), '.'),
  ];
}

function logros(): HTMLElement[] {
  const j = app.juego;
  const l = LOGROS.map((q) => { const n = j.escalon(q), meta = q.metas[Math.min(n, 2)], v = Math.min(j.medida(q.cuenta), meta); return { q, n, meta, v, listo: j.logroListo(q) }; });
  const total = l.reduce((s, q) => s + q.n, 0);
  l.sort((a, b) => Number(b.listo) - Number(a.listo) || Number(a.n > 2) - Number(b.n > 2) || b.v / b.meta - a.v / a.meta);
  return [h('p', { class: 'nota' }, `Tienes ${total} de ${LOGROS.length * 3} medallas. Los logros no vencen.`),
    h('ul', { class: 'lista dos' }, l.map(({ q, n, meta, v, listo }) => h('li', { class: `linea logro ${listo ? 'lista-ya' : ''} ${n > 2 ? 'hecho' : ''}` }, dib(q.icono, 42, 46), h('div', { class: 'medio' }, h('strong', null, q.nombre), h('small', null, q.texto.replace('#', String(meta))), barra(v / meta)),
      h('div', { class: 'lado' }, estrellas(n, 15), listo ? boton('Cobrar', () => { const c = intentar(() => j.cobrarLogro(q.id)); if (c) { suena('logro'); avisar(`«${q.nombre}»: +${c.brasa} brasas`, 'bien'); } }, { clase: 'chico verde' }) : n > 2 ? h('small', null, 'Completo') : h('span', { class: 'cuanto' }, h('small', null, `${v}/${meta}`), dib('i_brasa', 16), h('b', null, String(PREMIO_LOGRO[n])))))))];
}
