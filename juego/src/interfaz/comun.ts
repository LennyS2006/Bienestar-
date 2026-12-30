import { suena } from '../app';
import { EDIFICIOS } from '../datos/edificios';
import recursos from '../datos/recursos.json';
import { DIBUJOS } from '../escena/hojas';
import { dib, h } from './dom';
import type { Interfaz } from './interfaz';

const PIEZAS = recursos.interfaz.piezas as Record<string, number[]>;
const DIBUJO: Record<string, string> = { muralla: 'muralla_x', cerca: 'cerca_x', r_muro: 'r_muro_torre' };
/** El dibujo de algo en cierto nivel, o el más parecido que haya. */
export function dibujoDe(t: string, n = 1): string {
  if (t === 'centro') return `centro_${n}`;
  const base = DIBUJO[t] ?? t;
  for (let k = n; k > 1; k--) if (PIEZAS[`${base}_${k}`]) return `${base}_${k}`;
  return base;
}
export const nombreDe = (t: string) => EDIFICIOS[t]?.nombre ?? (t === 'cerca' ? 'Cerca' : DIBUJOS[t]?.nombre ?? t);
export const dato = (icono: string, texto: string) => h('li', null, dib(icono, 22), h('span', null, texto));
export const laureles = (n: number, lado = 20) => h('span', { class: 'cuanto', title: 'laureles' }, dib('i_laurel', lado), h('b', null, `+${n}`), h('span', { class: 'oculto' }, ' laureles'));

/** Fila de pestañas: [clave, texto, dibujo, cuántas cosas esperan ahí]. */
export function pestanas<T extends string>(ui: Interfaz, lista: [T, string, string, number?][], actual: T, elige: (t: T) => void): HTMLElement {
  return h('nav', { class: `pestanas ${lista.length < 5 ? 'pocas' : ''}`, role: 'tablist' }, lista.map(([id, nombre, d, n]) => h('button', {
    type: 'button', role: 'tab', 'aria-selected': String(id === actual), class: id === actual ? 'activa' : '',
    al: { click: () => { elige(id); suena('toque'); ui.refrescar(true); ui.subir(); } },
  }, dib(d, 30, 44), h('span', null, nombre), n ? h('span', { class: 'globo' }, String(n)) : null)));
}
