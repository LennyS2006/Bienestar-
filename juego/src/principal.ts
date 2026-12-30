import Phaser from 'phaser';
import './interfaz/estilo.css';
import { engancharAndroid, quitarPortada } from './android';
import { app, type Ajustes } from './app';
import { CONSEJOS } from './datos/consejos';
import { nombreAldea } from './datos/nombres';
import { Aldea } from './escena/aldea';
import { Asalto } from './escena/asalto';
import { Campo } from './escena/campo';
import { ponMomento } from './escena/cielo';
import { cargarLaminas } from './escena/fabricar';
import { escribe, lee } from './guardado';
import { h, hoy } from './interfaz/dom';
import { Interfaz } from './interfaz/interfaz';
import { Juego, sanear } from './nucleo/juego';
import { estadoInicial } from './nucleo/mundo';
import type { Estado } from './nucleo/tipos';
import { nube } from './nube/nube';
import { sonido } from './sonido';

const PARTIDA = 'barro-y-brasa', AJUSTES = 'barro-y-brasa:ajustes';

async function cargar(): Promise<Juego> {
  try {
    const a = JSON.parse((await lee(AJUSTES)) ?? '{}');
    for (const k of Object.keys(app.ajustes) as (keyof Ajustes)[]) if (typeof a[k] === 'boolean') app.ajustes[k] = a[k];
    const e = sanear(JSON.parse((await lee(PARTIDA)) ?? 'null'));
    if (e) return new Juego(e);
  } catch { /* no se pudo leer: se empieza otra */ }
  return new Juego(estadoInicial(Date.now()));
}

/** Píxeles del lienzo por píxel de la página. Más de 2 no se nota y gasta batería. */
const finura = () => Math.min(window.devicePixelRatio || 1, 2);

function crearMotor(): Phaser.Game {
  const k = finura();
  const motor = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'mundo',
    backgroundColor: '#3a8bc9',
    scale: { mode: Phaser.Scale.NONE, width: Math.round(innerWidth * k), height: Math.round(innerHeight * k), zoom: 1 / k },
    render: { antialias: true, powerPreference: 'high-performance', roundPixels: false, mipmapFilter: 'LINEAR_MIPMAP_LINEAR' },
    input: { activePointers: 3, windowEvents: false },
    audio: { noAudio: true },
    banner: false,
    autoFocus: false,
  });
  addEventListener('resize', () => { const z = finura(); motor.scale.setZoom(1 / z); motor.scale.resize(Math.round(innerWidth * z), Math.round(innerHeight * z)); });
  return motor;
}

async function arrancar(): Promise<void> {
  quitarPortada();
  const carga = document.getElementById('carga')!;
  const tubo = carga.querySelector<HTMLElement>('.tubo i')!, minimo = new Promise((r) => setTimeout(r, 1500));
  carga.querySelector('.avance p')!.textContent = CONSEJOS[Math.floor(Math.random() * CONSEJOS.length)];
  app.juego = await cargar();
  const motor = app.motor = crearMotor();
  await new Promise<void>((r) => (motor.isBooted ? r() : motor.events.once('ready', () => r())));
  await cargarLaminas(motor, (n) => { tubo.style.transform = `scaleX(${n})`; });
  app.juego.revisar();
  app.juego.prepararDia(hoy());
  motor.scene.add('Campo', Campo, false);
  motor.scene.add('Asalto', Asalto, false);
  const escena = motor.scene.add('Aldea', Aldea, false)!;
  const lista = new Promise<void>((r) => escena.events.once('create', () => r()));
  motor.scene.start('Aldea', {});
  await lista;

  const ui = new Interfaz();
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
  ui.empezarDeCero = () => void usar(estadoInicial(Date.now())).then(() => ui.bienvenida());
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

  void sonido.iniciar();
  await minimo;
  carga.classList.add('sale');
  setTimeout(() => carga.remove(), 480);
  void ui.bienvenida();
  void nube.iniciar({
    usar: (e) => void usar(e),
    preguntar: async (c) => {
      const otra = sanear(JSON.parse(c.datos)), j = app.juego;
      const n = await ui.ventana('Hay dos partidas', [
        h('p', null, 'En tu cuenta hay una aldea distinta a la de este teléfono. ¿Con cuál sigues? La otra se pierde.'),
        h('p', { class: 'nota' }, `En la cuenta: ${otra ? nombreAldea(otra.nombre) : 'aldea'}, nivel ${c.nivel}, del ${new Date(c.cuando).toLocaleDateString('es')}. Aquí: ${nombreAldea(j.e.nombre)}, nivel ${j.nivel}.`),
      ], [{ texto: 'La de la cuenta', clase: 'verde' }, { texto: 'La de este teléfono', clase: 'claro' }]);
      return n === 1 ? 'telefono' : 'nube';
    },
  });
}

void arrancar();
