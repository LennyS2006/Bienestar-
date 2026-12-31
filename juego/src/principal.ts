import Phaser from 'phaser';
import './interfaz/estilo.css';
import { engancharAndroid, quitarPortada } from './android';
import { abrirGuardado, AJUSTES, PANTALLA, PARTIDA, RESCATE } from './apertura';
import { app, avisar, suena, type Ajustes } from './app';
import { CONSEJOS } from './datos/consejos';
import { nombreAldea } from './datos/nombres';
import { Aldea } from './escena/aldea';
import { Asalto } from './escena/asalto';
import { Campo } from './escena/campo';
import { EscenaDuelo } from './escena/duelo';
import { ponMomento } from './escena/cielo';
import { cargarLaminas } from './escena/fabricar';
import { ESCALONES, Ritmo } from './fluidez';
import { escribe, lee } from './guardado';
import { h, hoy } from './interfaz/dom';
import { Interfaz } from './interfaz/interfaz';
import { Juego, sanear } from './nucleo/juego';
import { estadoInicial } from './nucleo/mundo';
import type { Estado } from './nucleo/tipos';
import { nube } from './nube/nube';
import { sonido } from './sonido';

async function cargar(): Promise<Juego> {
  const g = await abrirGuardado(lee, hoy(Date.now()));
  for (const k of Object.keys(app.ajustes) as (keyof Ajustes)[]) { const v = g.ajustes[k]; if (typeof v === 'boolean') app.ajustes[k] = v; }
  escalon = g.escalon;
  if (g.partida) return new Juego(g.partida);
  // una partida que no se entiende se aparta entera antes de empezar otra
  if (g.rota) escribe(RESCATE, g.rota);
  return new Juego(estadoInicial(Date.now()));
}

/** Cuánto se bajó la resolución para que el juego ande parejo en este teléfono. */
let escalon = 0;
/** Píxeles del lienzo por píxel de la página. Más de 2 no se nota y gasta batería. */
const finura = () => { const p = window.devicePixelRatio || 1; return Math.max(Math.min(p, 2) * ESCALONES[escalon], Math.min(p, 0.75)); };
const escenario = document.getElementById('escenario')!;
/** Pone el lienzo del tamaño del escenario. `margenes` avisa qué parte tapan las barras. */
function acomodar(motor: Phaser.Game, margenes?: () => void): void {
  const z = finura(), s = motor.scale;
  s.setZoom(1 / z);
  margenes?.();
  s.resize(Math.round(escenario.clientWidth * z), Math.round(escenario.clientHeight * z));
  // cuando la escala es justo 1, Phaser no cambia el tamaño del lienzo en la página: al repetirla se corrige
  s.setZoom(1 / z);
}

/** Va midiendo los cuadros y baja la resolución si hace falta. Mañana prueba de nuevo con un poco más. */
function cuidarRitmo(motor: Phaser.Game, ui: Interfaz): Ritmo {
  const ritmo = new Ritmo(escalon, (n) => {
    escalon = n;
    acomodar(motor, () => ui.margenes());
    escribe(PANTALLA, JSON.stringify({ escalon, dia: hoy() }));
  }, () => {
    if (app.ajustes.liviano || app.ajustes.aMano) return;
    app.ajustes.liviano = true;
    suena('ajuste');
    avisar('Puse el dibujo sencillo para que ande más parejo. Se cambia en Ajustes');
  });
  motor.events.on('prestep', () => ritmo.cuadro(motor.loop.rawDelta));
  return ritmo;
}

function crearMotor(): Phaser.Game {
  const k = finura();
  const motor = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'mundo',
    backgroundColor: '#3a8bc9',
    scale: { mode: Phaser.Scale.NONE, width: Math.round(escenario.clientWidth * k), height: Math.round(escenario.clientHeight * k), zoom: 1 / k },
    render: { antialias: true, powerPreference: 'high-performance', roundPixels: false, mipmapFilter: 'LINEAR_MIPMAP_LINEAR' },
    input: { activePointers: 3, windowEvents: false },
    audio: { noAudio: true },
    banner: false,
    autoFocus: false,
  });
  return motor;
}

/** Si un cuadro falla, el motor de dibujo no pide el siguiente y el juego queda tildado: se anota el error y se sigue. */
function noTildar(motor: Phaser.Game): void {
  const { loop } = motor;
  // el motor pone su función recién cuando arranca, apenas después de avisar que está listo
  if (!loop.started) { motor.events.once('ready', () => queueMicrotask(() => noTildar(motor))); return; }
  const paso = loop.callback;
  let ultimo = '';
  loop.callback = (t: number, dt: number) => {
    try { paso(t, dt); } catch (e) {
      if (String(e) !== ultimo) console.error('Falló un cuadro', e);
      ultimo = String(e);
    }
  };
}

async function arrancar(): Promise<void> {
  void quitarPortada();
  const carga = document.getElementById('carga')!;
  const tubo = carga.querySelector<HTMLElement>('.tubo i')!, minimo = new Promise((r) => setTimeout(r, 1500));
  const cartel = carga.querySelector('.avance p')!;
  cartel.textContent = CONSEJOS[Math.floor(Math.random() * CONSEJOS.length)];
  try { app.juego = await cargar(); } catch (e) {
    console.error('No se pudo leer la partida', e);
    cartel.textContent = 'No pude leer tu partida, pero sigue guardada. Cierra el juego y vuelve a abrirlo.';
    return;
  }
  const sesion = nube.mirar();
  const motor = app.motor = crearMotor();
  await new Promise<void>((r) => (motor.isBooted ? r() : motor.events.once('ready', () => r())));
  noTildar(motor);
  await cargarLaminas(motor, (n) => { tubo.style.transform = `scaleX(${n})`; });
  app.juego.revisar();
  app.juego.prepararDia(hoy());
  motor.scene.add('Campo', Campo, false);
  motor.scene.add('Asalto', Asalto, false);
  motor.scene.add('Duelo', EscenaDuelo, false);
  const escena = motor.scene.add('Aldea', Aldea, false)!;
  const lista = new Promise<void>((r) => escena.events.once('create', () => r()));
  motor.scene.start('Aldea', {});
  await lista;

  const ui = new Interfaz();
  addEventListener('resize', () => {
    acomodar(motor, () => ui.margenes());
    // al abrirse el teclado queda muy poco alto: lo que se escribe tiene que seguir a la vista
    const campo = document.activeElement;
    if (campo instanceof HTMLInputElement) requestAnimationFrame(() => campo.scrollIntoView({ block: 'center' }));
  });
  let guardado = '';
  const guardar = () => { const t = JSON.stringify(app.juego.e); if (t !== guardado) { guardado = t; escribe(PARTIDA, t); } };
  const escuchar = () => { ui.conectar(); app.juego.avisos.en('cambio', () => nube.cambio()); };
  /** Cambia la partida que se está jugando: la de la nube, o una nueva. */
  const usar = async (e: Estado) => {
    app.juego = new Juego(e);
    app.juego.revisar();
    app.juego.prepararDia(hoy());
    guardar();
    escuchar();
    await ui.mostrarAldea();
    ui.pintarHud();
  };
  /** Primero la cuenta, si todavía no hay ninguna, y después el juego. */
  const entrar = async () => { if (nube.pideCuenta) await ui.entrar(); await ui.bienvenida(); };
  ui.empezarDeCero = () => { ui.cerrar(); void usar(estadoInicial(Date.now())).then(entrar); };
  escuchar();
  app.avisos.en('sonido', (id) => { if (id === 'ajuste') escribe(AJUSTES, JSON.stringify(app.ajustes)); });

  let despierto = true;
  setInterval(() => { if (despierto) { app.juego.revisar(); app.juego.prepararDia(hoy()); } }, 1000);
  setInterval(guardar, 8000);
  await engancharAndroid({
    atras: () => ui.atras(),
    activa: (si) => { if (si === despierto) return; despierto = si; sonido.activa(si); if (si) { app.juego.revisar(); app.juego.prepararDia(hoy()); } else { guardar(); nube.despedida(); } },
  });
  if (import.meta.env.DEV || import.meta.env.VITE_EMULADOR) Object.assign(window, { app, ui, nube, ponMomento });
  // mientras se programa, el dibujo no cambia solo
  if (!import.meta.env.DEV || location.search.includes('ritmo')) { const r = cuidarRitmo(motor, ui); if (import.meta.env.DEV) Object.assign(window, { ritmo: r }); }

  void sonido.iniciar();
  await minimo;
  void nube.iniciar({
    usar: (e) => void usar(e),
    preguntar: async (c) => {
      const otra = sanear(JSON.parse(c.datos)), j = app.juego, suya = otra ? await nube.nombreDe({ uid: nube.uid!, nombre: otra.nombre }) : 'aldea';
      const n = await ui.ventana('Hay dos partidas', [
        h('p', null, 'En tu cuenta hay una aldea distinta a la de este teléfono. ¿Con cuál sigues? La otra se pierde.'),
        h('p', { class: 'nota' }, `En la cuenta: ${suya}, nivel ${c.nivel}, del ${new Date(c.cuando).toLocaleDateString('es')}. Aquí: ${nombreAldea(j.e.nombre)}, nivel ${j.nivel}.`),
      ], [{ texto: 'La de la cuenta', clase: 'verde' }, { texto: 'La de este teléfono', clase: 'claro' }]);
      return n === 1 ? 'telefono' : 'nube';
    },
  });
  // casi siempre ya se sabe si hay una cuenta; si tarda, se juega sin preguntar
  await Promise.race([sesion, new Promise((r) => setTimeout(r, 2500))]);
  // la entrada queda armada debajo de la carga, con la misma portada
  const listo = entrar();
  carga.classList.add('sale');
  setTimeout(() => carga.remove(), 480);
  await listo;
}

void arrancar();
