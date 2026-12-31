import { app, avisar, suena } from '../app';
import { LARGO_NOMBRE, porQueNoNombre } from '../datos/nombres';
import { mensaje, nube } from '../nube/nube';
import { boton, h } from './dom';
import type { Interfaz } from './interfaz';

export type Paso = 'menu' | 'crear' | 'entrar';
/** Lo que ya se escribió, por si se va y se vuelve. La clave no se guarda. */
const escrito = { nombre: '', correo: '' };

/** La misma portada de la carga: una se apaga encima de la otra y parece que nunca se fue. */
const portada = () => h('div', { class: 'portada', 'aria-hidden': 'true' }, h('div', { class: 'lamina' }, h('img', { src: './portada/carga.webp', alt: '' }), h('i', { class: 'p-llama' }), h('i', { class: 'p-brasas' })), Array.from({ length: 7 }, () => h('s')));

const correoBien = (t: string) => /^\S+@\S+\.\S{2,}$/.test(t);

export interface Entrada { atras(): boolean; fin: Promise<void> }

/**
 * La entrada al juego: crear una cuenta, entrar con la que ya se tiene o jugar sin cuenta. Desde los ajustes se abre
 * directo en un formulario, y ahí «Volver» la cierra. `fin` se cumple cuando se va.
 */
export function abrirEntrada(ui: Interfaz, primero: Paso = 'menu'): Entrada {
  let paso = primero, ocupado = false, cerrada = false, listo = () => {};
  const fin = new Promise<void>((r) => { listo = r; });
  const lugar = h('div', { class: 'puerta' }), e = h('section', { class: 'inicio', role: 'dialog', 'aria-label': 'Entrar al juego' }, portada(), h('h1', { class: 'oculto' }, 'Barro y Brasa'), lugar);

  const salir = () => {
    if (cerrada) return;
    cerrada = true;
    (document.activeElement as HTMLElement | null)?.blur();
    e.classList.add('sale');
    setTimeout(() => e.remove(), 380);
    listo();
  };
  const ve = (p: Paso) => { paso = p; pintar(); };
  const volver = () => { if (primero === 'menu') ve('menu'); else salir(); };

  const menu = () => [
    app.juego.e.encargos.length > 0 && h('p', null, 'Con una cuenta no pierdes tu aldea.'),
    boton('Crear cuenta', () => ve('crear'), { clase: 'verde grande' }),
    boton('Ya tengo cuenta', () => ve('entrar'), { clase: 'grande' }),
    boton(app.juego.e.encargos.length ? 'Seguir sin cuenta' : 'Jugar sin cuenta', salir, { clase: 'claro' }),
  ];

  const formulario = (crear: boolean) => {
    const falla = h('p', { class: 'falla', role: 'alert' });
    const campo = (id: 'nombre' | 'correo' | 'clave', texto: string, at: Record<string, unknown>) => {
      const i = h('input', { id: `cuenta-${id}`, name: id, autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', ...at, al: {
        input: () => { if (id !== 'clave') escrito[id] = i.value; i.removeAttribute('aria-invalid'); falla.textContent = ''; },
        // la tecla del teclado pasa al renglón siguiente; en el último, manda todo
        keydown: (k: Event) => { if ((k as KeyboardEvent).key !== 'Enter') return; const todos = [...f.querySelectorAll('input')], sigue = todos.slice(todos.indexOf(i) + 1).find((q) => !q.value); if (sigue) { k.preventDefault(); sigue.focus(); } },
      } });
      return { i, caja: h('div', { class: 'campo' }, h('label', { for: `cuenta-${id}` }, texto), i) };
    };
    const nombre = campo('nombre', 'Nombre de tu aldea', { type: 'text', maxlength: LARGO_NOMBRE[1], placeholder: 'Único, para tus amigos', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'next', value: escrito.nombre });
    const correo = campo('correo', 'Correo', { type: 'email', autocomplete: 'username', enterkeyhint: 'next', value: escrito.correo });
    const clave = campo('clave', crear ? 'Clave nueva' : 'Clave', { type: 'password', autocomplete: crear ? 'new-password' : 'current-password', enterkeyhint: 'go', placeholder: crear ? '8 letras o números' : '' });
    // escribir una clave a ciegas en el teléfono es fácil de errar
    clave.caja.append(h('button', { type: 'button', class: 'ojo', al: { click: (ev) => { const se = clave.i.type === 'password'; clave.i.type = se ? 'text' : 'password'; (ev.currentTarget as HTMLElement).textContent = se ? 'Ocultar' : 'Ver'; suena('paso'); } } }, 'Ver'));
    const manda = h('button', { type: 'submit', class: 'boton verde' }, crear ? 'Crear cuenta' : 'Entrar');

    const mal = (texto: string, i?: HTMLInputElement) => { falla.textContent = texto; i?.setAttribute('aria-invalid', 'true'); suena('no'); };
    const hacer = async (espera: string, fn: () => Promise<void>) => {
      if (ocupado) return;
      ocupado = true;
      const antes = manda.textContent;
      manda.textContent = espera;
      f.classList.add('espera');
      falla.textContent = '';
      // sin el teclado se ve todo el formulario, y si algo falla, también por qué
      (document.activeElement as HTMLElement | null)?.blur();
      try { await fn(); } catch (err) { const tomado = (err as { code?: string }).code === 'nombre/tomado'; mal(mensaje(err), tomado ? nombre.i : undefined); }
      ocupado = false;
      manda.textContent = antes;
      f.classList.remove('espera');
    };
    const enviar = () => {
      const c = correo.i.value.trim(), k = clave.i.value, no = crear ? porQueNoNombre(nombre.i.value) : null;
      if (no) { mal(no, nombre.i); return; }
      if (!correoBien(c)) { mal('Revisa el correo: no parece completo', correo.i); return; }
      if (k.length < (crear ? 8 : 1)) { mal(crear ? 'La clave lleva 8 letras o números, o más' : 'Escribe tu clave', clave.i); return; }
      void hacer(crear ? 'Creando…' : 'Entrando…', async () => {
        if (crear) await nube.crearCuenta(c, k, nombre.i.value); else await nube.entrar(c, k);
        suena('listo');
        avisar(!crear ? 'Entraste a tu cuenta' : nube.pedido ? 'Cuenta creada. Tu nombre queda pedido: se activa más tarde.' : 'Cuenta creada. Tu aldea está a salvo.', 'bien');
        escrito.nombre = '';
        salir();
      });
    };
    const f: HTMLFormElement = h('form', { class: `cuenta-form ${crear ? 'crear' : ''}`, novalidate: true, al: { submit: (ev) => { ev.preventDefault(); enviar(); } } },
      crear && nombre.caja, correo.caja, clave.caja,
      h('div', { class: 'acciones' }, manda, boton('Volver', volver, { clase: 'claro' }),
        !crear && h('button', { type: 'button', class: 'suave', al: { click: () => { const c = correo.i.value.trim(); if (!correoBien(c)) { mal('Escribe tu correo y toca otra vez', correo.i); return; } void hacer('Un momento…', async () => { await nube.recuperar(c); avisar('Te enviamos un correo para cambiarla', 'bien'); }); } } }, 'Olvidé la clave')),
      falla);
    return [f];
  };

  const pintar = () => {
    e.dataset.paso = paso;
    const l: (Node | false)[] = paso === 'menu' ? menu() : formulario(paso === 'crear');
    lugar.replaceChildren(...l.filter((n): n is Node => n instanceof Node));
  };
  pintar();
  ui.raiz.append(e);
  return {
    fin,
    atras: () => { if (ocupado) return true; if (paso === 'menu') return false; volver(); return true; },
  };
}
