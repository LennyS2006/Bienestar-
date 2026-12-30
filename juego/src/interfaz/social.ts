import { app, suena } from '../app';
import { h } from './dom';
import type { Interfaz, Panel } from './interfaz';

export function panelVecinos(_ui: Interfaz): Panel {
  return { titulo: 'Vecinos', icono: 'i_poblacion', cuerpo: () => [h('p', { class: 'nota' }, 'Pronto.')] };
}

export function panelAjustes(ui: Interfaz): Panel {
  const llave = (k: 'musica' | 'efectos' | 'vibrar', texto: string) => h('label', { class: 'llave' }, h('span', null, texto), h('input', { type: 'checkbox', checked: app.ajustes[k], al: { change: (e) => { app.ajustes[k] = (e.target as HTMLInputElement).checked; suena('ajuste'); ui.refrescar(); } } }));
  return { titulo: 'Ajustes', icono: 'i_ajustes', cuerpo: () => [h('div', { class: 'bloques' }, llave('musica', 'Música'), llave('efectos', 'Efectos'), llave('vibrar', 'Vibración'))] };
}
