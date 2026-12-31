import { app, avisar, intentar, suena } from '../app';
import { DRAGONES, RULETA } from '../datos/tropas';
import { NOMBRE_RECURSO, RECURSOS } from '../nucleo/tipos';
import { ICONO, boton, cuenta, dib, h, precio, retrato } from './dom';
import type { Interfaz, Panel } from './interfaz';

const PASO = 360 / RULETA.length;
/** Las especies de la ruleta, de la que ocupa menos casilleros a la que ocupa más. */
const PARTES = [...new Set(RULETA)].map((e) => [e, RULETA.filter((q) => q === e).length] as const).sort((a, b) => a[1] - b[1]);
/** Medidas del dibujo, en partes de su lado: dónde están los focos del aro. Salen de herramientas/ruleta.py. */
const FOCOS = 12, RADIO = 45.25;

let rueda: HTMLElement | null = null, angulo = 0, girando = false;

/** La rueda se arma una sola vez: si se rehiciera con cada cambio de la partida, el giro saltaría. */
function laRueda(ui: Interfaz): HTMLElement {
  const parte = (n: string) => h('img', { class: `r-${n}`, src: `recursos/ruleta-${n}.webp`, alt: '', draggable: 'false' });
  rueda ??= h('button', { type: 'button', class: 'ruleta', 'aria-label': 'Girar la ruleta', al: { click: () => void girar(ui) } },
    parte('disco'), h('i', { class: 'r-fondo' }), h('i', { class: 'r-toca' }), parte('marco'),
    Array.from({ length: FOCOS }, (_, i) => { const a = ((i + 0.25) * 2 * Math.PI) / FOCOS; return h('i', { class: 'r-foco', style: `left:${(50 + RADIO * Math.sin(a)).toFixed(2)}%;top:${(50 - RADIO * Math.cos(a)).toFixed(2)}%;animation-delay:${i % 2 ? 0 : -0.6}s` }); }),
    parte('aguja'));
  return rueda;
}

/** Hace girar el disco hasta que el casillero que salió queda debajo de la uña. */
function rodar(casillero: number): Promise<void> {
  const [disco, toca, aguja] = ['.r-disco', '.r-toca', '.r-aguja'].map((s) => rueda!.querySelector<HTMLElement>(s)!);
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // no se detiene siempre en el medio del casillero, pero tampoco sobre la raya
  const corrido = (Math.random() - 0.5) * PASO * 0.7, desde = angulo, vueltas = Math.ceil(desde / 360) + (calma ? 0 : 6);
  const hasta = vueltas * 360 - casillero * PASO + corrido, dura = calma ? 1 : 5400, t0 = performance.now();
  const raya = (a: number) => Math.floor((a + PASO / 2) / PASO);
  let pasada = raya(desde), dobla = 0;
  toca.style.background = `conic-gradient(from ${(corrido - PASO / 2).toFixed(2)}deg, transparent ${PASO}deg, rgba(43, 26, 20, .66) ${PASO + 0.5}deg 359.5deg, transparent)`;
  return new Promise((listo) => {
    const cuadro = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / dura));
      angulo = desde + (hasta - desde) * (1 - (1 - k) ** 3.2);
      if (raya(angulo) !== pasada) { pasada = raya(angulo); dobla = 1; suena('paso'); } else dobla *= 0.8;
      disco.style.transform = `rotate(${angulo.toFixed(2)}deg)`;
      aguja.style.transform = `rotate(${(-13 * dobla).toFixed(1)}deg)`;
      if (k < 1) requestAnimationFrame(cuadro);
      else { aguja.style.transform = ''; angulo %= 360; listo(); }
    };
    requestAnimationFrame(cuadro);
  });
}

async function girar(ui: Interfaz): Promise<void> {
  if (girando) return;
  const j = app.juego;
  girando = true;
  const r = intentar(() => j.girar());
  if (!r) { girando = false; return; }
  suena('lanza');
  rueda!.classList.add('girando');
  ui.refrescar(true);
  await rodar(r.casillero);
  rueda!.classList.replace('girando', 'gano');
  suena('nivel');
  await new Promise((listo) => setTimeout(listo, 900));
  girando = false;
  ui.refrescar(true);
  if (app.juego === j) await entregar(ui, r);
  rueda!.classList.remove('gano');
}

async function entregar(ui: Interfaz, { especie, d }: ReturnType<typeof app.juego.girar>): Promise<void> {
  const q = DRAGONES[especie];
  // cerró la tienda mientras giraba
  if (!rueda!.isConnected) { avisar(d ? `Te tocó ${q.nombre}: ya está en tu aldea` : `Te tocó un huevo de ${q.nombre}`, 'bien'); return; }
  suena('nace');
  const va = await ui.ventana(`¡Te tocó ${q.nombre}!`, [h('div', { class: 'botin-dragon' }, d ? retrato(`${especie}_cria`, 150) : dib(`${especie}_huevo`, 130)), h('p', null, d ? q.texto : 'En la aldea no caben más dragones. Te guardamos el huevo.')], [{ texto: d ? 'Ir a verlo' : 'Qué bien', clase: 'verde' }], 'premio');
  if (!d || va !== 0) return;
  ui.cerrar();
  ui.aldea.irADragon(d.id, true);
  void ui.dialogo(ui.unaVez('nace', [`${q.nombre} tiene hambre. Toca la burbuja de comida para alimentarlo: cuando coma seis veces será adulto y podrá pelear.`]));
}

export function panelTienda(ui: Interfaz): Panel {
  return {
    titulo: 'Tienda', icono: 'i_tienda', clase: 'tienda',
    cuerpo: () => {
      const j = app.juego, cuesta = { brasa: j.precioOferta() }, alb = j.costoAlbanil();
      const oferta = (icono: string, texto: string, costo: { brasa: number }, no: string | null, fn: () => void) => h('button', {
        type: 'button', class: `oferta ${no ? 'apagada' : ''}`, 'aria-disabled': no ? 'true' : null, al: { click: () => { if (no) { avisar(no, 'mal'); suena('no'); return; } fn(); } },
      }, dib(icono, 34, 44), h('strong', null, texto), precio(costo, false, 18));
      return [laRueda(ui), h('div', { class: 'columna' },
        h('h3', null, 'Ruleta de dragones'),
        girando ? h('p', { class: 'r-espera' }, 'Girando…')
          : j.giroListo() ? boton('Girar gratis', () => void girar(ui), { clase: 'verde grande', icono: 'i_huevo' })
            : h('p', { class: 'r-espera' }, dib('i_reloj', 24), h('span', null, 'Vuelve a girar en ', cuenta(j.proximoGiro()))),
        h('ul', { class: 'r-partes' }, PARTES.map(([e, n]) => h('li', null, dib(`${e}_cria`, 34, 46), h('strong', null, DRAGONES[e].nombre), h('small', null, `${n} de ${RULETA.length}`))), h('li', { class: 'nota' }, 'Un giro por semana. Cada casillero tiene la misma suerte.')),
        h('h3', null, 'Por brasas'),
        h('div', { class: 'ofertas' },
          RECURSOS.filter((r) => r !== 'piedra' || j.tinaja > 1).map((r) => oferta(ICONO[r], `${j.oferta(r)} ${NOMBRE_RECURSO[r]}`, cuesta, j.porQueNoComprar(r), () => { if (intentar(() => j.comprar(r))) suena('moneda'); })),
          alb && oferta('i_construir', 'Otro albañil', { brasa: alb }, j.falta({ brasa: alb }), () => { if (intentar(() => { j.contratarAlbanil(); return true; })) suena('listo'); })))];
    },
  };
}
