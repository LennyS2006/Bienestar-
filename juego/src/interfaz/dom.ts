import { app, avisar, suena } from '../app';
import recursos from '../datos/recursos.json';
import { NOMBRE_RECURSO, type Costo, type Recurso } from '../nucleo/tipos';
import { corto, duracion } from '../nucleo/util';

type Hijo = Node | string | number | null | undefined | false | Hijo[];
type Atributos = Record<string, unknown> & { al?: Partial<Record<keyof HTMLElementEventMap, (e: Event) => void>> };

/** Crea un elemento: h('p', { class: 'x', al: { click } }, 'texto', otro). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, at?: Atributos | null, ...hijos: Hijo[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'al') for (const [ev, fn] of Object.entries(v as object)) e.addEventListener(ev, fn as EventListener);
    else if (k === 'style') e.style.cssText = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  const mete = (q: Hijo): void => {
    if (q === null || q === undefined || q === false) return;
    if (Array.isArray(q)) q.forEach(mete);
    else e.append(q instanceof Node ? q : String(q));
  };
  mete(hijos);
  return e;
}

const LAMINA = recursos.interfaz as unknown as { tam: number[]; piezas: Record<string, number[]> };
/** Recorte de la lámina de la interfaz, ajustado a un alto (y un ancho máximo). */
export function dib(id: string, alto: number, ancho = alto * 1.5): HTMLElement {
  const p = LAMINA.piezas[id];
  if (!p) return h('i', { class: 'dib', style: `width:${alto}px;height:${alto}px` });
  const [x, y, w, a] = p;
  const k = Math.min(alto / a, ancho / w);
  return h('i', { class: 'dib', 'aria-hidden': 'true', style: `width:${(w * k).toFixed(1)}px;height:${(a * k).toFixed(1)}px;background-position:${(-x * k).toFixed(2)}px ${(-y * k).toFixed(2)}px;background-size:${(LAMINA.tam[0] * k).toFixed(1)}px ${(LAMINA.tam[1] * k).toFixed(1)}px` });
}

export const retrato = (id: string, lado: number) => h('img', { class: 'retrato', src: `recursos/retratos/${id}.webp`, width: lado, height: lado, alt: '', draggable: 'false' });

export const ICONO: Record<Recurso | 'brasa', string> = { oro: 'i_moneda', madera: 'i_madera', barro: 'i_barro', piedra: 'i_piedra', comida: 'i_comida', brasa: 'i_brasa' };

/** Lista de precios o premios. Lo que no alcanza sale en rojo. */
export function precio(c: Costo, premio = false, lado = 20): HTMLElement {
  const e = app.juego.e;
  const partes = (Object.entries(c) as [Recurso | 'brasa', number][]).filter(([, n]) => n > 0);
  return h('span', { class: 'precio' }, partes.length ? partes.map(([r, n]) => {
    const falta = !premio && (r === 'brasa' ? e.brasa : e.rec[r]) < n;
    return h('span', { class: falta ? 'cuanto falta' : 'cuanto', title: NOMBRE_RECURSO[r] }, dib(ICONO[r], lado), h('b', null, `${premio ? '+' : ''}${corto(n)}`), h('span', { class: 'oculto' }, ` ${NOMBRE_RECURSO[r]}${falta ? ', no te alcanza' : ''}`));
  }) : 'Gratis');
}

export interface OpcionesBoton { clase?: string; icono?: string; costo?: Costo; no?: string | null; aria?: string; seg?: number }
/** Botón. Si `no` trae un motivo se ve apagado, pero al tocarlo explica por qué. */
export function boton(texto: string, fn: () => void, o: OpcionesBoton = {}): HTMLButtonElement {
  return h('button', {
    type: 'button', class: `boton ${o.clase ?? ''} ${o.no ? 'apagado' : ''}`, 'aria-label': o.aria, 'aria-disabled': o.no ? 'true' : null,
    al: { click: () => { if (o.no) { avisar(o.no, 'mal'); suena('no'); return; } suena('toque'); fn(); } },
  }, o.icono && dib(o.icono, 24), texto && h('span', null, texto), o.costo && Object.keys(o.costo).length > 0 && precio(o.costo), o.seg ? h('span', { class: 'cuanto' }, dib('i_reloj', 18), h('b', null, duracion(o.seg))) : null);
}

/** Texto que cuenta hacia atrás hasta un momento. */
export const cuenta = (fin: number) => h('b', { class: 'cuenta', 'data-fin': fin }, duracion((fin - app.juego.ahora()) / 1000));

/** Barra que se llena sola entre dos momentos, o quieta si `fin` es una fracción. */
export function barra(ini: number, fin?: number, clase = ''): HTMLElement {
  const k = fin === undefined ? ini : (app.juego.ahora() - ini) / Math.max(1, fin - ini);
  return h('span', { class: `barra ${clase}`, ...(fin === undefined ? {} : { 'data-ini': ini, 'data-hasta': fin }) }, h('i', { style: `transform:scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})` }));
}

/** Actualiza relojes y barras que estén a la vista. */
export function latido(raiz: ParentNode): void {
  const t = app.juego.ahora();
  for (const e of raiz.querySelectorAll<HTMLElement>('[data-fin]')) {
    const s = duracion((Number(e.dataset.fin) - t) / 1000);
    if (e.textContent !== s) e.textContent = s;
  }
  for (const e of raiz.querySelectorAll<HTMLElement>('[data-hasta]')) {
    const a = Number(e.dataset.ini), b = Number(e.dataset.hasta);
    (e.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, Math.min(1, (t - a) / Math.max(1, b - a))).toFixed(3)})`;
  }
}

export const estrellas = (n: number, lado = 18, de = 3) => h('span', { class: 'estrellas', role: 'img', 'aria-label': `${n} de ${de} estrellas` }, Array.from({ length: de }, (_, i) => h('span', { class: i < n ? '' : 'vacia' }, dib('i_estrella', lado))));

/** Hoy en la hora local, como AAAA-MM-DD. */
export function hoy(t = app.juego?.ahora() ?? Date.now()): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
