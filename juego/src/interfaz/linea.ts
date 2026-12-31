import { comparte } from '../android';
import { app, avisar, suena } from '../app';
import { mensaje, nube } from '../nube/nube';
import type { Sala } from '../nube/sala';
import { laureles } from './comun';
import { boton, dib, h, hoy, precio } from './dom';
import { semillaDe, type Terreno } from './duelo';
import type { Interfaz } from './interfaz';

const LARGO = 5;

/** Para jugar un duelo con otra persona: buscar a cualquiera, invitar con un código o entrar con el de alguien. Quien invita elige la clase de mapa. */
export function enLinea(ui: Interfaz, terreno: Terreno = 'azar'): void {
  /** cómo dejar de esperar; si es null, no se está esperando a nadie */
  let dejar: (() => void) | null = null, tic = 0, vivo = true, pedido = 0;
  const caja = h('section', { class: 'ventana en-linea', role: 'dialog', 'aria-label': 'Duelo en línea' });
  // mientras se espera no se cierra por un toque perdido, pero sí con el botón de volver del teléfono
  const velo = h('div', { class: 'velo', al: { click: (e) => { if (e.target === velo && (!dejar || !e.isTrusted)) cerrar(); } } }, caja);
  const para = () => { pedido++; dejar?.(); dejar = null; clearInterval(tic); };
  const cerrar = () => { para(); vivo = false; velo.remove(); };
  const pon = (titulo: string, cuerpo: (Node | false)[], botones: Node[]) => caja.replaceChildren(h('div', { class: 'greca' }), h('h2', null, titulo), ...cuerpo.filter((n): n is Node => Boolean(n)), h('div', { class: 'acciones' }, botones));
  const falla = (e: unknown) => { if (!vivo) return; para(); suena('no'); avisar(mensaje(e), 'mal'); menu(); };
  const juega = (s: Sala) => { dejar = null; cerrar(); suena('listo'); void ui.duelo.contraPersona(s); };

  /** Hace algo con la nube mientras se ve una espera. Si la persona se arrepiente, se descarta lo que llegue. */
  const pide = async (titulo: string, texto: string, fn: (q: Awaited<ReturnType<typeof nube.salas>>, sigue: () => boolean) => Promise<void>) => {
    para();
    const mio = pedido, sigue = () => vivo && mio === pedido;
    dejar = () => {};
    esperando(titulo, [h('p', null, texto)]);
    try { const q = await nube.salas(); if (sigue()) await fn(q, sigue); } catch (e) { if (sigue()) falla(e); }
  };
  const esperando = (titulo: string, cuerpo: Node[]) => {
    const t0 = performance.now(), va = h('b', { class: 'va' }, '0:00');
    clearInterval(tic);
    tic = window.setInterval(() => { const s = Math.floor((performance.now() - t0) / 1000); va.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; caja.classList.toggle('tarda', s >= 25); }, 500);
    caja.classList.remove('tarda');
    pon(titulo, [...cuerpo, h('div', { class: 'rueda' }, h('i', null), va)], [boton('Cancelar', () => { para(); menu(); }, { clase: 'claro' })]);
  };

  const alAzar = () => void pide('Buscando rival', 'Un momento…', async ({ sala, yo }) => {
    esperando('Buscando rival', [h('p', null, 'Puede aparecer en cualquier momento.'), h('p', { class: 'nota lento' }, 'No hay nadie buscando ahora. Sigue esperando o invita a alguien con un código.')]);
    dejar = sala.buscar(yo, juega, falla);
  });
  const invita = () => void pide('Preparando la sala', 'Un momento…', async ({ sala, yo }, sigue) => {
    const s = await sala.invitar(yo, juega, semillaDe(terreno, sala.semillaNueva()));
    if (!sigue()) { s.dejar(); return; }
    dejar = s.dejar;
    const manda = async () => { if (await comparte(`¡Te reto a un duelo en Barro y Brasa! Entra a Mapa → Duelo → Contra otra persona y escribe este código: ${s.codigo}`)) return; try { await navigator.clipboard.writeText(s.codigo); avisar('Código copiado', 'bien'); } catch { avisar(`Tu código es ${s.codigo}`); } };
    esperando('Pásale este código', [h('p', { class: 'codigo-sala', 'aria-label': `Código ${[...s.codigo].join(' ')}` }, [...s.codigo].map((c) => h('span', null, c))), h('p', null, 'La otra persona entra a Duelo, toca «Contra otra persona» y lo escribe.')]);
    caja.querySelector('.acciones')!.prepend(boton('Compartir', () => void manda(), { clase: 'verde' }));
  });
  const entra = (codigo: string) => {
    if (codigo.length !== LARGO) { avisar(`El código tiene ${LARGO} letras o números`, 'mal'); suena('no'); return; }
    void pide('Entrando', `Buscando la sala ${codigo}…`, async ({ sala, yo }, sigue) => { const s = await sala.conCodigo(yo, codigo); if (sigue()) juega(s); else s.canal.cerrar(); });
  };

  const menu = () => {
    if (!vivo) return;
    if (!nube.haySalas) {
      pon('Contra otra persona', [h('p', null, 'Todavía no se puede: falta conectar el juego a su nube.'), h('p', { class: 'nota' }, 'Mientras tanto te esperan Tilo, Doña Cántara y la Capitana Ceniza.')], [boton('Entendido', cerrar, { clase: 'verde' })]);
      return;
    }
    const q = app.juego.premioDuelo('linea', hoy()), campo = h('input', { type: 'text', id: 'codigo-sala', placeholder: 'Código', maxlength: LARGO, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', al: { input: () => { campo.value = campo.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); } } }) as HTMLInputElement;
    const opcion = (icono: string, titulo: string, texto: string, fn: () => void) => h('button', { type: 'button', class: 'opcion', al: { click: () => { suena('toque'); fn(); } } }, dib(icono, 40), h('strong', null, titulo), h('small', null, texto));
    pon('Contra otra persona', [
      h('p', { class: 'junto premio-linea' }, 'Quien gana se lleva', precio(q.premio, true, 18), laureles(q.laureles, 18)),
      h('div', { class: 'opciones' }, opcion('i_ataque', 'Rival al azar', 'Quien esté buscando ahora', alAzar), opcion('i_poblacion', 'Invitar', 'Le pasas un código', invita),
        h('form', { class: 'opcion', al: { submit: (e) => { e.preventDefault(); entra(campo.value.trim()); } } }, h('label', { for: 'codigo-sala' }, h('strong', null, 'Tengo un código')), campo, h('button', { type: 'submit', class: 'boton chico' }, 'Entrar'))),
    ], [boton('Cerrar', cerrar, { clase: 'claro' })]);
  };

  ui.raiz.append(velo);
  menu();
}
