import { comparte, enAndroid } from '../android';
import { app, avisar, intentar, suena, type Ajustes } from '../app';
import { aldeaDeNana } from '../datos/aldea_nana';
import { LIGAS, ligaDe } from '../datos/logros';
import { nombreAldea } from '../datos/nombres';
import type { Juego } from '../nucleo/juego';
import { rivalesDelDia, type Rival } from '../nucleo/rivales';
import type { NombreAldea } from '../nucleo/tipos';
import { desempacar } from '../nube/aldea_publica';
import type { Vecino } from '../nube/firebase';
import { mensaje, nube } from '../nube/nube';
import { pestanas } from './comun';
import { barra, boton, dib, h, hoy, retrato } from './dom';
import type { Interfaz, Panel } from './interfaz';

/** Una aldea que se está mirando. Sin `uid` es la de Nana Greda. */
export interface Visita { uid: string | null; nombre: NombreAldea; titulo: string; nivel: number; encanto: number; codigo?: string; j: Juego }

const NANA = 'nana';
type Vista = 'visitas' | 'desafios';
let vista: Vista = 'visitas';
let deHoy: { firma: string; l: Rival[] } = { firma: '', l: [] };
let bellas: Vecino[] | null = null, amigos: Vecino[] | null = null, pidiendo = false, fallo = '', escrito = '';

function deVecino(v: Vecino): Visita | null {
  const j = desempacar(v.mapa, v.nombre);
  return j && { uid: v.uid, nombre: v.nombre, titulo: nombreAldea(v.nombre), nivel: v.nivel, encanto: v.encanto, codigo: v.codigo, j };
}

function ir(ui: Interfaz, v: Vecino): void {
  const q = deVecino(v);
  if (q) void ui.visitar(q);
  else avisar('Esa aldea no se puede abrir ahora', 'mal');
}

async function pedir(ui: Interfaz): Promise<void> {
  if (pidiendo || !nube.lista) return;
  pidiendo = true;
  fallo = '';
  try { [bellas, amigos] = await Promise.all([nube.masBellas(), nube.amigos()]); } catch (e) { fallo = mensaje(e); }
  pidiendo = false;
  ui.refrescar();
}

function renglon(ui: Interfaz, v: Vecino, amigo: boolean, puesto = 0): HTMLElement {
  const visitada = app.juego.e.visitas[v.uid] === hoy();
  return h('li', { class: 'linea' }, puesto ? h('b', { class: 'cuantos' }, puesto) : dib('i_corazon', 34), h('div', { class: 'medio' }, h('strong', null, nombreAldea(v.nombre)), h('span', { class: 'mini' }, h('span', null, dib('i_estrella', 15), `nivel ${v.nivel}`), h('span', null, dib('flores_a', 16), `${v.encanto} de encanto`)), visitada && h('small', null, 'Ya la visitaste hoy')),
    h('div', { class: 'lado' }, boton('Visitar', () => ir(ui, v), { clase: 'chico claro' }), amigo && h('button', { type: 'button', class: 'suave', al: { click: () => { app.juego.quitarAmigo(v.uid); amigos = amigos?.filter((a) => a.uid !== v.uid) ?? null; ui.refrescar(true); } } }, 'Quitar')));
}

// ------------------------------------------------------------ desafíos

function desafiar(ui: Interfaz, v: Vecino): void {
  const q = deVecino(v);
  if (q) ui.desafiar({ clave: v.uid, nombre: v.nombre, nivel: v.nivel, j: q.j });
  else avisar('Esa aldea no se puede abrir ahora', 'mal');
}

function contra(clave: string, titulo: string, nivel: number, tinaja: number | null, fn: () => void): HTMLElement {
  const ya = app.juego.desafiada(clave, hoy());
  return h('li', { class: 'linea' }, tinaja ? dib(`centro_${tinaja}`, 52, 60) : dib('i_poblacion', 40), h('div', { class: 'medio' }, h('strong', null, titulo), h('span', { class: 'mini' }, h('span', null, dib('i_estrella', 15), `nivel ${nivel}`)), ya && h('small', null, 'Ya la desafiaste hoy')),
    h('div', { class: 'lado' }, boton(ya ? 'Repetir' : 'Desafiar', fn, { clase: `chico ${ya ? 'claro' : ''}` })));
}

function desafios(ui: Interfaz): (Node | false)[] {
  const j = app.juego, n = ligaDe(j.e.laureles), q = LIGAS[n], sig = LIGAS[n + 1];
  const liga = h('section', { class: 'liga', style: `--liga:${q.color}` }, dib('i_laurel', 56), h('div', { class: 'medio' }, h('strong', null, `Liga ${q.nombre}`), sig ? h('small', null, `${j.e.laureles} de ${sig.desde} laureles para la liga ${sig.nombre}`) : h('small', null, `${j.e.laureles} laureles. No hay liga más alta.`), barra(sig ? (j.e.laureles - q.desde) / (sig.desde - q.desde) : 1)));
  if (!j.e.estrellas['llano-4']) return [liga, h('p', { class: 'nota' }, 'Gana la cuarta batalla del Llano Cuarteado y las aldeas de otras costas querrán medirse contigo.')];
  const firma = `${hoy()}|${j.tinaja}|${j.e.semilla}`;
  if (deHoy.firma !== firma) deHoy = { firma, l: rivalesDelDia(j, hoy()) };
  const conocidos = [...new Map([...(amigos ?? []), ...(bellas ?? [])].map((v) => [v.uid, v])).values()];
  return [liga, h('p', { class: 'nota' }, `Los desafíos son amistosos: nadie pierde nada de lo que construyó. En tu liga el premio es ${n ? `un ${n * 10} % mayor` : 'el de siempre'}.`),
    h('h3', null, 'Rivales de hoy'), h('ul', { class: 'lista' }, deHoy.l.map((r) => contra(r.clave, nombreAldea(r.nombre), r.nivel, r.j.tinaja, () => ui.desafiar(r)))),
    conocidos.length > 0 && h('h3', null, 'Aldeas de otras personas'), conocidos.length > 0 && h('ul', { class: 'lista' }, conocidos.map((v) => contra(v.uid, nombreAldea(v.nombre), v.nivel, null, () => desafiar(ui, v))))];
}

export function panelVecinos(ui: Interfaz, cual?: Vista): Panel {
  vista = cual ?? vista;
  void pedir(ui);
  return {
    titulo: 'Vecinos', icono: 'i_poblacion', clase: 'alto',
    cuerpo: () => [pestanas(ui, [['visitas', 'Visitas', 'i_poblacion', nube.regalos.length], ['desafios', 'Desafíos', 'i_laurel']], vista, (v) => { vista = v; }), ...(vista === 'desafios' ? desafios(ui) : visitas(ui))],
  };
}

function visitas(ui: Interfaz): (Node | false)[] {
  const j = app.juego;
  const nana = h('li', { class: 'linea' }, retrato('curandera', 54), h('div', { class: 'medio' }, h('strong', null, 'La aldea de Nana Greda'), h('small', null, j.e.visitas[NANA] === hoy() ? 'Ya la visitaste hoy.' : 'Siempre hay algo para quien pasa a saludar.')), h('div', { class: 'lado' }, boton('Visitar', () => { const q = aldeaDeNana(); void ui.visitar({ uid: null, nombre: q.e.nombre, titulo: 'La aldea de Nana Greda', nivel: q.nivel, encanto: q.encanto(), j: q }); }, { clase: 'chico' })));
  const partes: (Node | false)[] = [];
  if (nube.regalos.length) partes.push(h('section', { class: 'defensa' }, dib('i_cofre', 44), h('div', { class: 'medio' }, h('strong', null, nube.regalos.length === 1 ? 'Un vecino pasó por tu aldea' : `${nube.regalos.length} vecinos pasaron por tu aldea`), h('small', null, `${nube.regalos.length === 1 ? 'Un regalo' : 'Regalos'} de ${[...new Set(nube.regalos.map((r) => nombreAldea(r.nombre)))].slice(0, 3).join(', ')}`)), boton('Recoger', () => void recoger(ui), { clase: 'chico' })));
  partes.push(h('ul', { class: 'lista' }, nana));
  if (!nube.hay) return [...partes, h('p', { class: 'nota' }, 'Aquí aparecerán las aldeas de otras personas cuando el juego esté conectado a su nube.')];
  if (!nube.lista) return [...partes, h('p', { class: 'nota' }, nube.situacion === 'conectando' ? 'Buscando a los vecinos…' : nube.situacion === 'sin_red' ? 'No hay conexión. La aldea sigue funcionando sin internet.' : 'Cumple tres encargos y podrás visitar a otras personas.')];
  const campo = h('input', { type: 'text', id: 'codigo-amigo', placeholder: 'Código', maxlength: 8, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', value: escrito, al: { input: (e) => { escrito = (e.target as HTMLInputElement).value; } } });
  partes.push(
    h('section', { class: 'bloques' }, h('div', { class: 'renglon' }, h('p', null, 'Tu código es ', h('b', { class: 'codigo' }, nube.codigo)), boton('Compartir', () => void compartir(), { clase: 'chico claro' })),
      h('form', { class: 'buscar', al: { submit: (e) => { e.preventDefault(); void buscar(ui); } } }, h('label', { for: 'codigo-amigo' }, 'Visitar a un amigo'), h('div', null, campo, h('button', { type: 'submit', class: 'boton chico' }, 'Buscar')))),
    fallo ? h('p', { class: 'nota' }, fallo) : false);
  if (amigos?.length) partes.push(h('h3', null, 'Amigos'), h('ul', { class: 'lista' }, amigos.map((v) => renglon(ui, v, true))));
  partes.push(h('h3', null, 'Las aldeas con más encanto'), bellas ? (bellas.length ? h('ul', { class: 'lista' }, bellas.map((v, i) => renglon(ui, v, false, i + 1))) : h('p', { class: 'nota' }, 'Todavía no hay otras aldeas. ¡La tuya es la primera!')) : h('p', { class: 'nota' }, fallo ? '' : 'Buscando…'));
  return partes;
}

async function recoger(ui: Interfaz): Promise<void> {
  try {
    const n = await nube.recogerRegalos();
    const c = app.juego.recibirRegalos(n, hoy());
    if (c) { suena('cofre'); await ui.premio(n === 1 ? 'Un regalo de tus vecinos' : 'Regalos de tus vecinos', c); } else avisar('Ya recibiste todos los regalos de hoy');
  } catch (e) { avisar(mensaje(e), 'mal'); }
}

async function compartir(): Promise<void> {
  const texto = `Visita mi aldea en Barro y Brasa. Mi código es ${nube.codigo}`;
  if (await comparte(texto)) return;
  try { await navigator.clipboard.writeText(nube.codigo!); avisar('Código copiado', 'bien'); } catch { avisar(`Tu código es ${nube.codigo}`); }
}

async function buscar(ui: Interfaz): Promise<void> {
  const c = escrito.trim().toUpperCase();
  if (c.length !== 8) { avisar('El código tiene 8 letras o números', 'mal'); return; }
  if (c === nube.codigo) { avisar('Ese código es el tuyo'); return; }
  try {
    const v = await nube.buscar(c);
    if (!v) { avisar('No hay ninguna aldea con ese código', 'mal'); return; }
    escrito = '';
    ir(ui, v);
  } catch (e) { avisar(mensaje(e), 'mal'); }
}

/** Barra que se ve mientras se mira otra aldea. */
export function barraVisita(ui: Interfaz, v: Visita): HTMLElement {
  const j = app.juego, clave = v.uid ?? NANA;
  const ya = j.e.visitas[clave] === hoy(), amigo = v.uid !== null && j.e.amigos.some((a) => a.uid === v.uid);
  return h('div', { class: 'hud-visita' },
    h('header', null, boton('Volver', () => void ui.terminarVisita(), { clase: 'chico claro' }), h('p', null, h('strong', null, v.titulo), h('small', null, `Nivel ${v.nivel}, ${v.encanto} de encanto`))),
    h('footer', null,
      boton(ya ? 'Ya saludaste hoy' : 'Saludar y dejar un regalo', () => void saludar(ui, v, clave), { clase: 'verde', icono: 'i_corazon', no: ya ? 'Vuelve mañana para saludar otra vez' : null }),
      v.uid !== null && !amigo && boton('Agregar a amigos', () => { if (intentar(() => { j.agregarAmigo({ uid: v.uid!, codigo: v.codigo!, nombre: v.nombre, nivel: v.nivel }); return true; })) { suena('listo'); avisar(`${v.titulo} ya está entre tus amigos`, 'bien'); amigos = null; ui.pintarVisita(); } }, { clase: 'claro' })));
}

async function saludar(ui: Interfaz, v: Visita, clave: string): Promise<void> {
  if (v.uid && !(await nube.dejarRegalo(v.uid))) { avisar('No se pudo dejar el regalo. Prueba más tarde.', 'mal'); return; }
  const c = app.juego.visitar(clave, hoy());
  if (!c) return;
  suena('moneda');
  ui.pintarVisita();
  await ui.premio(v.uid ? 'Dejaste un regalo y te convidaron' : 'Nana Greda te convida', c);
}

// ------------------------------------------------------------ ajustes y cuenta

let formulario: 'crear' | 'entrar' | null = null, ocupado = false;

export function panelAjustes(ui: Interfaz): Panel {
  const llave = (k: keyof Ajustes, texto: string, luego?: () => void) => h('label', { class: 'llave' }, h('span', null, texto), h('input', { type: 'checkbox', checked: app.ajustes[k], al: { change: (e) => { app.ajustes[k] = (e.target as HTMLInputElement).checked; if (k === 'liviano') app.ajustes.aMano = true; suena('ajuste'); luego?.(); } } }));
  formulario = null;
  return {
    titulo: 'Ajustes', icono: 'i_ajustes', clase: 'alto',
    cuerpo: () => [
      h('div', { class: 'bloques' }, llave('musica', 'Música'), llave('efectos', 'Efectos'), llave('vibrar', 'Vibración'),
        llave('cielo', 'Día y noche'), llave('clima', 'Lluvia, nieve y viento'), llave('liviano', 'Dibujo sencillo, para teléfonos lentos', () => void ui.mostrarAldea())),
      h('h3', null, 'Tu partida'), ...cuenta(ui),
      h('h3', null, 'El juego'),
      h('p', { class: 'nota' }, 'Barro y Brasa es un juego original. Su mundo, sus personajes, sus dibujos y su música se hicieron para él.'),
      h('div', { class: 'acciones' }, boton('Ver el tutorial', () => { ui.cerrar(); ui.tutorial.empezar(true); }, { clase: 'chico verde' }), boton('Licencias', () => ui.abrir(panelLicencias(ui)), { clase: 'chico claro' }), boton('Empezar de nuevo', () => void reiniciar(ui), { clase: 'chico claro' })),
    ],
  };
}

function cuenta(ui: Interfaz): (Node | false)[] {
  if (!nube.hay) return [h('p', { class: 'nota' }, enAndroid ? 'La partida se guarda sola en este teléfono. Si borras la app, se pierde.' : 'La partida se guarda sola en este navegador. Si borras sus datos, se pierde.')];
  if (nube.situacion === 'conectando') return [h('p', { class: 'nota' }, 'Conectando con la nube…')];
  if (nube.situacion === 'sin_red') return [h('p', { class: 'nota' }, 'No hay conexión. La partida se guarda en este teléfono y se copiará cuando vuelva internet.')];
  const cuando = nube.ultima ? `Última copia: ${new Date(nube.ultima).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Todavía no hay ninguna copia.';
  if (nube.situacion === 'cuenta') {
    return [h('p', null, 'Entraste como ', h('b', null, nube.correo), '. ', cuando), h('div', { class: 'acciones' },
      boton('Copiar ahora', () => void hacer(ui, async () => { nube.cambio(); await nube.subir(); avisar('Partida copiada', 'bien'); }), { clase: 'chico verde' }),
      boton('Cerrar sesión', () => void hacer(ui, async () => { const n = await ui.ventana('¿Cerrar sesión?', [h('p', null, 'Tu aldea queda guardada en tu cuenta. En este teléfono empezará una partida nueva.')], [{ texto: 'Cerrar sesión', clase: 'verde' }, { texto: 'Cancelar', clase: 'claro' }]); if (n === 0) { await nube.salir(); ui.empezarDeCero(); } }), { clase: 'chico claro' }),
      boton('Borrar cuenta', () => void borrar(ui), { clase: 'chico claro' }))];
  }
  return [
    h('p', { class: 'nota' }, nube.situacion === 'anonima' ? `${cuando} Con una cuenta la recuperas si cambias de teléfono.` : 'Crea una cuenta para cuidar tu aldea, o entra con la que ya tienes.'),
    formulario ? formularioCuenta(ui) : h('div', { class: 'acciones' }, boton('Crear cuenta', () => { formulario = 'crear'; ui.refrescar(true); }, { clase: 'chico verde' }), boton('Ya tengo cuenta', () => { formulario = 'entrar'; ui.refrescar(true); }, { clase: 'chico claro' }), nube.situacion === 'anonima' && boton('Borrar mis datos', () => void borrar(ui), { clase: 'chico claro' })),
  ];
}

function formularioCuenta(ui: Interfaz): HTMLElement {
  const crear = formulario === 'crear';
  const correo = h('input', { type: 'email', id: 'cuenta-correo', autocomplete: 'email', required: true });
  const clave = h('input', { type: 'password', id: 'cuenta-clave', autocomplete: crear ? 'new-password' : 'current-password', minlength: crear ? 8 : 1, required: true });
  return h('form', { class: 'cuenta-form', al: { submit: (e) => { e.preventDefault(); void hacer(ui, async () => {
    if (crear) { await nube.crearCuenta(correo.value.trim(), clave.value); avisar('Cuenta creada. Tu aldea está a salvo.', 'bien'); } else { await nube.entrar(correo.value.trim(), clave.value); avisar('Entraste a tu cuenta', 'bien'); }
    formulario = null;
  }); } } },
    h('label', { for: 'cuenta-correo' }, 'Correo'), correo,
    h('label', { for: 'cuenta-clave' }, crear ? 'Clave nueva, de 8 letras o números o más' : 'Clave'), clave,
    h('div', { class: 'acciones' }, h('button', { type: 'submit', class: 'boton chico verde' }, crear ? 'Crear cuenta' : 'Entrar'), boton('Cancelar', () => { formulario = null; ui.refrescar(true); }, { clase: 'chico claro' }),
      !crear && boton('Olvidé la clave', () => void hacer(ui, async () => { await nube.recuperar(correo.value.trim()); avisar('Te enviamos un correo para cambiarla', 'bien'); }), { clase: 'chico claro' })));
}

/** Hace algo con la nube y cuenta cómo salió. */
async function hacer(ui: Interfaz, fn: () => Promise<void>): Promise<void> {
  if (ocupado) return;
  ocupado = true;
  try { await fn(); } catch (e) { avisar(mensaje(e), 'mal'); suena('no'); }
  ocupado = false;
  ui.refrescar(true);
}

async function borrar(ui: Interfaz): Promise<void> {
  const clave = h('input', { type: 'password', id: 'borrar-clave', autocomplete: 'current-password' });
  const n = await ui.ventana('¿Borrar todo?', [h('p', null, 'Se borran de la nube tu cuenta, tu partida y tu aldea pública. No se puede deshacer.'), nube.correo ? h('div', { class: 'cuenta-form' }, h('label', { for: 'borrar-clave' }, 'Escribe tu clave para confirmar'), clave) : ''], [{ texto: 'No, volver', clase: 'verde' }, { texto: 'Borrar todo', clase: 'claro' }]);
  if (n !== 1) return;
  await hacer(ui, async () => { await nube.borrarCuenta(clave.value); ui.empezarDeCero(); avisar('Tus datos se borraron'); });
}

async function reiniciar(ui: Interfaz): Promise<void> {
  const n = await ui.ventana('¿Empezar de nuevo?', [h('p', null, 'Esta aldea se pierde y no se puede recuperar.')], [{ texto: 'No, volver', clase: 'verde' }, { texto: 'Empezar de nuevo', clase: 'claro' }]);
  if (n === 1) { ui.cerrar(); ui.empezarDeCero(); nube.cambio(); }
}

function panelLicencias(ui: Interfaz): Panel {
  return {
    titulo: 'Licencias', cuerpo: () => [
      h('p', null, 'El juego usa estos programas y letras libres:'),
      h('ul', { class: 'licencias' }, [['Phaser', 'motor del juego, licencia MIT'], ['Capacitor', 'para Android, licencia MIT'], ['Firebase SDK', 'cuentas y nube, licencia Apache 2.0'], ['Grandstander', 'letra de los títulos, licencia SIL OFL 1.1'], ['Nunito Sans', 'letra de los textos, licencia SIL OFL 1.1']].map(([a, b]) => h('li', null, h('b', null, a), `: ${b}`))),
      h('div', { class: 'acciones' }, boton('Volver', () => ui.abrir(panelAjustes(ui)), { clase: 'chico claro' })),
    ],
  };
}
