import Phaser from 'phaser';
import './interfaz/estilo.css';
import { app } from './app';
import { Aldea } from './escena/aldea';
import { Campo } from './escena/campo';
import { cargarLaminas } from './escena/fabricar';
import { Interfaz } from './interfaz/interfaz';
import { Juego, sanear } from './nucleo/juego';
import { estadoInicial } from './nucleo/mundo';

const CLAVE = 'barro-y-brasa';

function guardar(): void {
  try { localStorage.setItem(CLAVE, JSON.stringify(app.juego.e)); } catch { /* sin espacio o en modo privado */ }
}

function cargar(): Juego {
  try {
    const e = sanear(JSON.parse(localStorage.getItem(CLAVE) ?? 'null'));
    if (e) return new Juego(e);
  } catch { /* partida ilegible: se empieza otra */ }
  return new Juego(estadoInicial(Date.now()));
}

async function arrancar(): Promise<void> {
  const carga = document.getElementById('carga')!;
  const tubo = carga.querySelector<HTMLElement>('.tubo i')!;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2.5);
  app.juego = cargar();
  const motor = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'mundo',
    backgroundColor: '#3a8bc9',
    scale: { mode: Phaser.Scale.NONE, width: Math.round(innerWidth * dpr()), height: Math.round(innerHeight * dpr()), zoom: 1 / dpr() },
    render: { antialias: true, powerPreference: 'high-performance', roundPixels: false },
    input: { activePointers: 3, windowEvents: false },
    audio: { noAudio: true },
    banner: false,
  });
  app.motor = motor;
  const medir = () => { motor.scale.setZoom(1 / dpr()); motor.scale.resize(Math.round(innerWidth * dpr()), Math.round(innerHeight * dpr())); };
  addEventListener('resize', medir);
  await new Promise<void>((r) => (motor.isBooted ? r() : motor.events.once('ready', () => r())));
  await cargarLaminas(motor, (n) => { tubo.style.transform = `scaleX(${n})`; });
  app.juego.revisar();
  motor.scene.add('Campo', Campo, false);
  const lista = new Promise<void>((r) => { const e = motor.scene.add('Aldea', Aldea, false)!; e.events.once('create', () => r()); });
  motor.scene.start('Aldea', {});
  await lista;
  const ui = new Interfaz();
  ui.conectar();
  setInterval(() => { app.juego.revisar(); }, 1000);
  setInterval(guardar, 10000);
  addEventListener('pagehide', guardar);
  document.addEventListener('visibilitychange', () => { if (document.hidden) guardar(); else app.juego.revisar(); });
  if (import.meta.env.DEV) Object.assign(window, { app, ui });
  carga.classList.add('sale');
  setTimeout(() => carga.remove(), 400);
  void ui.bienvenida();
}

void arrancar();
