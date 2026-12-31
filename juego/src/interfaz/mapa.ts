import { app, avisar, suena } from '../app';
import { FORTALEZAS, type Fortaleza } from '../datos/fortalezas';
import { MISIONES, REGIONES, grietaHonda, misionPorId } from '../datos/misiones';
import { RESECOS, TROPAS } from '../datos/tropas';
import type { NivelRival } from '../datos/duelo';
import { DUELOS_DIA } from '../nucleo/juego';
import type { Costo, ResecoId, TropaId } from '../nucleo/tipos';
import { laureles, pestanas } from './comun';
import { boton, cuenta, dib, estrellas, h, hoy, precio, retrato } from './dom';
import { CONTRARIOS, type Terreno } from './duelo';
import type { Interfaz, Panel } from './interfaz';
import { enLinea } from './linea';

type Vista = 'grietas' | 'fortalezas' | 'duelo';
let vista: Vista = 'grietas';

export function panelMapa(ui: Interfaz, cual?: Vista): Panel {
  vista = cual ?? vista;
  return {
    titulo: 'Mapa', icono: 'i_mapa', clase: 'alto mapa',
    cuerpo: () => {
      const j = app.juego, nuevas = FORTALEZAS.filter((f) => j.fortalezaAbierta(f) && !j.e.asaltos[f.id]).length;
      return [pestanas(ui, [['grietas', 'Grietas', 'i_mapa'], ['fortalezas', 'Fortalezas', 'i_fortaleza', nuevas], ['duelo', 'Duelo', 'castillo']], vista, (v) => { vista = v; }), ...(vista === 'grietas' ? grietas(ui) : vista === 'duelo' ? duelos(ui) : fortalezas(ui))];
    },
  };
}

function grietas(ui: Interfaz): HTMLElement[] {
  const j = app.juego;
  const no = j.porQueNoDefender();
  const actual = MISIONES.find((m) => !j.e.estrellas[m.id]);
  const partes: HTMLElement[] = [
    h('section', { class: `defensa ${no ? 'apagada' : ''}` }, dib('i_defensa', 44), h('div', { class: 'medio' }, h('strong', null, 'Defender la aldea'), h('small', null, j.tinaja < 2 ? 'Los Resecos vendrán cuando la Gran Tinaja llegue a nivel 2.' : no ? ['La próxima grieta se abre en ', cuenta(j.e.proximaGrieta)] : `Se está abriendo una grieta. Aldea defendida ${j.e.defensas} ${j.e.defensas === 1 ? 'vez' : 'veces'}.`)), boton('Defender', () => ui.prepararBatalla('defensa'), { clase: 'chico', no })),
    ...REGIONES.map((r, i) => {
      const ms = MISIONES.filter((m) => m.region === i), abierta = j.disponible(ms[0].id);
      return h('section', { class: `region region-${i} ${abierta ? '' : 'cerrada'}` }, h('header', null, h('h3', null, r.nombre), h('p', null, abierta ? r.texto : 'Primero gana la región anterior.')),
        abierta ? h('ol', { class: 'ruta' }, ms.map((m, k) => {
          const va = j.disponible(m.id), n = j.e.estrellas[m.id] ?? 0, jefe = m.enemigos.find(([t]) => RESECOS[t].jefe);
          return h('li', { class: `parada p${k} ${m === actual ? 'actual' : ''} ${jefe ? 'con-jefe' : ''}` }, h('button', { type: 'button', 'aria-label': `${m.nombre}, ${n} estrellas`, class: va ? '' : 'cerrada', al: { click: () => { if (!va) { avisar('Primero gana la batalla anterior', 'mal'); suena('no'); return; } suena('toque'); ui.prepararBatalla(m.id); } } }, !va ? dib('i_llave', 22) : jefe ? retrato(jefe[0], 50) : h('b', null, String(k + 1))), n ? estrellas(n, 14) : h('span', { class: 'estrellas' }), h('span', { class: 'cartel' }, m.nombre));
        })) : null);
    }),
  ];
  if (j.e.campamento) partes.unshift(h('section', { class: 'defensa acampan' }, dib('r_choza', 46, 48), h('div', { class: 'medio' }, h('strong', null, 'Resecos acampando'), h('small', null, 'Están al lado de la aldea y se llevan una parte de cada cosecha.')), boton('Sacarlos', () => { ui.cerrar(); ui.aldea.irACampamento(); ui.prepararBatalla('campamento'); }, { clase: 'chico' })));
  if (j.e.estrellas['cumbre-4']) {
    const m = grietaHonda(j.e.hondura);
    partes.unshift(h('section', { class: 'defensa honda' }, retrato('rey_reseco', 48), h('div', { class: 'medio' }, h('strong', null, m.nombre), h('small', null, 'Las grietas hondas no tienen final. Cada una es más dura que la anterior.')), boton('Bajar', () => ui.prepararBatalla(m.id), { clase: 'chico' })));
  }
  if (actual) requestAnimationFrame(() => document.querySelector('.parada.actual')?.scrollIntoView({ block: 'center' }));
  return partes;
}

/** Lo más que se puede sacar de una fortaleza ahora: las estrellas que ya se ganaron no pagan dos veces. */
export function botinPosible(f: Fortaleza): Costo {
  const faltan = 3 - (app.juego.e.asaltos[f.id] ?? 0);
  return Object.fromEntries(Object.entries(f.botin).map(([r, n]) => [r, Math.round(n * (r === 'brasa' ? faltan / 3 : faltan / 3 + 0.35))]));
}

function fortalezas(ui: Interfaz): HTMLElement[] {
  const j = app.juego;
  return [h('p', { class: 'nota' }, 'Ahí guardan los Resecos lo que se llevaron. Tú eliges por dónde entrar y quién baja primero.'),
    h('p', { class: 'junto' }, dib('i_estrella', 22), h('b', null, `${j.medida('#asaltos')} de ${FORTALEZAS.length * 3} estrellas`), dib('i_fortaleza', 24), h('b', null, `${j.fortalezasTomadas()} de ${FORTALEZAS.length} tomadas`)),
    ...FORTALEZAS.map((f, i) => {
      const abierta = j.fortalezaAbierta(f), n = j.e.asaltos[f.id] ?? 0, antes = i > 0 && !j.fortalezaAbierta(FORTALEZAS[i - 1]);
      return h('article', { class: `fuerte region-${f.region} ${abierta ? '' : 'cerrada'}` }, dib(i % 3 === 1 ? 'r_torre' : i % 3 === 2 ? 'r_escupidor' : 'r_corazon', 66, 84), h('div', { class: 'medio' },
        h('span', { class: 'junto' }, h('strong', null, antes ? '???' : f.nombre), abierta && estrellas(n, 16)),
        h('small', null, abierta ? f.texto : `Se abre al ganar «${misionPorId(f.pide)!.nombre}», en ${REGIONES[misionPorId(f.pide)!.region].nombre}.`),
        abierta && h('div', { class: 'renglon' }, h('span', { class: 'junto' }, precio(botinPosible(f), true, 16), n < 3 && laureles(Math.round((f.laureles * (3 - n)) / 3), 17)),
          boton(n === 3 ? 'Repetir' : 'Asaltar', () => ui.prepararBatalla(f.id), { clase: `chico ${n === 3 ? 'claro' : ''}` }))));
    })];
}

/** Los duelos de aldeas: contra la máquina o contra otra persona. */
const TERRENOS: [Terreno, string][] = [['azar', 'al azar'], ['agua', 'con agua'], ['seco', 'sin agua']];
let terreno = 0;
/** En qué clase de mapa se quiere jugar. */
export const terrenoElegido = (): Terreno => TERRENOS[terreno][0];

function duelos(ui: Interfaz): HTMLElement[] {
  const j = app.juego, quedan = j.duelosConPremio(hoy()), ganados = j.medida('duelo');
  const donde = h('button', { type: 'button', class: 'terreno', al: { click: () => { terreno = (terreno + 1) % TERRENOS.length; suena('toque'); pon(); } } }), pon = () => donde.replaceChildren(dib('i_mapa', 22), h('span', null, 'Mapa'), h('b', null, TERRENOS[terreno][1]));
  pon();
  return [
    h('section', { class: 'duelo-cabeza' }, dib('castillo', 66, 86), h('div', { class: 'medio' }, h('strong', null, 'Duelo de aldeas'), h('small', null, 'Las dos empiezan iguales. Junta, construye y derriba la Gran Tinaja del rival.'),
      h('span', { class: 'junto' }, h('span', { class: 'par' }, dib('i_trofeo', 20), h('b', null, `${ganados} ${ganados === 1 ? 'ganado' : 'ganados'}`)), h('span', { class: 'par' }, dib('i_cofre', 20), h('b', null, quedan ? `${quedan} de ${DUELOS_DIA} premios hoy` : 'Premios de hoy cobrados')))), donde, boton('Contra otra persona', () => enLinea(ui, terrenoElegido()), { clase: 'verde' })),
    h('div', { class: 'contrarios' }, (Object.keys(CONTRARIOS) as NivelRival[]).map((n) => {
      const c = CONTRARIOS[n], q = j.premioDuelo(n, hoy()), veces = j.medida(`duelo:${n}`);
      return h('article', { class: `contrario ${n}` }, h('header', null, retrato(c.retrato, 50), h('div', null, h('strong', null, c.nombre), h('i', { class: 'fama' }, veces ? `${c.fama} · ${veces}` : c.fama, veces > 0 && dib('i_trofeo', 14)))), h('small', null, c.texto),
        h('p', { class: 'junto' }, precio(q.premio, true, 15), laureles(q.laureles, 16)), boton('Jugar', () => void ui.duelo.contraMaquina(n, terrenoElegido()), { clase: 'chico' }));
    })),
  ];
}

/** Enemigos de una pelea, para saber con qué ir. */
export function resumenEnemigos(lista: [ResecoId | TropaId, number][]): HTMLElement {
  const junto = new Map<ResecoId | TropaId, number>();
  for (const [t, n] of lista) junto.set(t, (junto.get(t) ?? 0) + n);
  return h('ul', { class: 'enemigos' }, [...junto].map(([t, n]) => { const q = RESECOS[t as ResecoId] ?? TROPAS[t as TropaId]; return h('li', { class: 'jefe' in q && q.jefe ? 'es-jefe' : '' }, retrato(t, 50), h('b', null, `×${n}`), h('div', null, h('strong', null, q.nombre), h('small', null, q.texto))); }));
}
