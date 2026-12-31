/**
 * Instala el APK en un Android conectado (o emulado), lo abre y lo usa como lo usaría una persona.
 *
 *   node pruebas/android/probar.mjs RUTA.apk [completa|campo|duelo|portada|viejo|nube]
 *
 * completa  versión de prueba: entra al WebView y revisa el juego por dentro
 * campo     abre una partida de la versión anterior, espera el campamento, lleva a la tropa y pelea, todo tocando
 * duelo     juega un duelo contra la máquina: manda aldeanos, levanta una casa y se rinde
 * portada   versión para la tienda, que no deja entrar: solo mira que abra y que no falle
 * viejo     teléfono con un WebView demasiado antiguo: tiene que explicar cómo actualizarlo
 * nube      versión armada con VITE_EMULADOR=127.0.0.1: cuenta y copia contra el emulador de Firebase de esta máquina
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const [, , apk, modo = 'completa'] = process.argv;
const APP = 'com.barroybrasa.juego';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const sh = (c) => adb('shell', c).trim();
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const intenta = (fn, d = '') => { try { return fn(); } catch (e) { return d || `(${String(e.message).split('\n')[0]})`; } };

let mal = 0;
const paso = (texto, bien, dato = '') => { if (!bien) mal++; console.log(`${bien ? '  ok ' : '  MAL'} ${texto}${dato === '' ? '' : `: ${dato}`}`); };

let sharp = null;
try { ({ default: sharp } = await import('sharp')); } catch { /* sin sharp no hay fotos */ }
const captura = () => execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 });
/** Parte de la mitad de abajo de la pantalla, de 0 a 1, del color del papel: el cartel de bienvenida. La portada y la carga no tienen nada así. */
async function cartel() {
  const d = await sharp(captura()).resize(120, 60, { fit: 'fill' }).extract({ left: 0, top: 30, width: 120, height: 30 }).removeAlpha().raw().toBuffer();
  let n = 0;
  for (let i = 0; i < d.length; i += 3) if (d[i] > 235 && d[i + 1] > 222 && d[i + 2] > 195 && d[i] - d[i + 2] > 10) n++;
  return n / (d.length / 3);
}
/** Si en la pantalla hay letras claras y nada oscuro: la página de aviso, y no la portada con el dragón. */
async function seLeeElAviso() {
  const d = await sharp(captura()).resize(480, 240, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  let claro = 0, oscuro = 0;
  for (let i = 0; i < d.length; i += 3) { if (Math.min(d[i], d[i + 1], d[i + 2]) > 150) claro++; if (Math.max(d[i], d[i + 1], d[i + 2]) < 75) oscuro++; }
  return claro > 700 && oscuro < 250;
}
/** Foto chica de la pantalla, escrita en el registro para poder verla desde ahí. */
async function foto(nombre) {
  if (!sharp) return;
  const png = captura();
  const { width: w, height: h } = await sharp(png).metadata();
  const t = (await sharp(png).resize(w > h ? { height: 330 } : { width: 330 }).jpeg({ quality: 58 }).toBuffer()).toString('base64'), n = Math.ceil(t.length / 3000);
  for (let i = 0; i < n; i++) console.log(`FOTO|${nombre}|${i}|${n}|${t.slice(i * 3000, (i + 1) * 3000)}`);
}

/** Habla con la página del WebView por el protocolo de depuración. */
async function entrar() {
  for (let i = 0; i < 60; i++) {
    const pid = intenta(() => sh(`pidof ${APP}`));
    const s = intenta(() => sh('cat /proc/net/unix')).match(new RegExp(`webview_devtools_remote_${pid}\\b`));
    if (s) {
      adb('forward', 'tcp:9222', `localabstract:${s[0]}`);
      const lista = await fetch('http://127.0.0.1:9222/json').then((r) => r.json()).catch(() => []);
      const pag = lista.find((p) => p.type === 'page' && p.url.startsWith('http'));
      if (pag) {
        const ws = new WebSocket(pag.webSocketDebuggerUrl), pendientes = new Map();
        await new Promise((r, m) => { ws.onopen = r; ws.onerror = () => m(new Error('no se pudo entrar al WebView')); });
        let id = 0;
        ws.onmessage = (e) => { const d = JSON.parse(e.data), p = pendientes.get(d.id); if (p) { pendientes.delete(d.id); p(d); } };
        const manda = (method, params) => new Promise((r) => { pendientes.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
        return {
          url: pag.url,
          async mira(codigo) {
            const d = await manda('Runtime.evaluate', { expression: codigo, awaitPromise: true, returnByValue: true });
            if (d.result?.exceptionDetails) throw new Error(d.result.exceptionDetails.exception?.description ?? 'error en la página');
            return d.result?.result?.value;
          },
          cierra: () => ws.close(),
        };
      }
    }
    await espera(500);
  }
  throw new Error('el WebView no apareció');
}

/** Abre la app y devuelve cuánto tardó. Un Android recién encendido puede rechazarla unos segundos, hasta que termina de desbloquearse. */
function abre() {
  for (let i = 0; ; i++) {
    try { return sh(`am start -W -n ${APP}/.MainActivity`).match(/TotalTime: (\d+)/)?.[1] ?? '?'; } catch (e) { if (i >= 14) throw e; execFileSync('sleep', ['2']); }
  }
}
const alFrente = () => sh('dumpsys activity activities').split('\n').some((l) => /(m|top)ResumedActivity/.test(l) && l.includes(APP));
const partida = (v) => v.mira(`Capacitor.nativePromise('Preferences', 'get', { key: 'barro-y-brasa' }).then((r) => r.value ? JSON.parse(r.value) : null)`);
async function listo(v, s = 120) { for (let i = 0; i < s * 2; i++) { if (await v.mira(`!document.getElementById('carga')`)) return true; await espera(500); } return false; }
/** Toca con el dedo el centro de un elemento de la página. Con un WebView viejo la página no llega al borde: la franja de la cámara queda afuera, a la izquierda. */
async function toca(v, sel) {
  const mide = () => v.mira(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(), k = devicePixelRatio, x0 = screen.orientation.angle === 90 ? Math.max(screen.width, screen.height) - innerWidth : 0; return [(x0 + r.x + r.width / 2) * k, (r.y + r.height / 2) * k]; })()`);
  // en un emulador lento los paneles tardan en llegar a su lugar: se toca cuando ya está quieto
  let q = await mide();
  for (let i = 0; i < 20 && q; i++) { await espera(300); const otra = await mide(); if (!otra || Math.hypot(otra[0] - q[0], otra[1] - q[1]) < 3) { q = otra; break; } q = otra; }
  if (!q) return false;
  sh(`input tap ${Math.round(q[0])} ${Math.round(q[1])}`);
  await espera(900);
  return true;
}

async function hasta(v, codigo, s = 30) { for (let i = 0; i < s * 2; i++) { if (await v.mira(codigo)) return true; await espera(500); } return false; }

/** El juego es horizontal: así tiene que verse siempre, ocupando toda la pantalla. */
const ACOSTADO = 'innerWidth > innerHeight && Math.abs(document.querySelector("canvas").getBoundingClientRect().width - innerWidth) < 2';
const cuadros = (v) => v.mira(`new Promise((r) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 3000 ? requestAnimationFrame(f) : r(Math.round(n / 3)); }; requestAnimationFrame(f); })`);
const hay = (sel) => `Boolean(document.querySelector(${JSON.stringify(sel)}))`;
/** Cierra los diálogos que haya, tocándolos. Espera a que cada toque haga algo: un emulador lento tarda varios segundos. */
async function calla(v) {
  const dice = () => v.mira(`document.querySelector('.velo.bajo')?.innerText ?? ''`);
  for (let i = 0, antes; i < 14 && (antes = await dice()); i++) { await toca(v, '.velo.bajo'); for (let k = 0; k < 12 && (await dice()) === antes; k++) await espera(500); }
  if (await v.mira(hay('.tuto'))) { await hasta(v, hay('.tuto:not(.oculta) .salta'), 10); await toca(v, '.tuto .salta'); await hasta(v, `!${hay('.tuto')}`, 10); }
}

/**
 * Este emulador dibuja sin placa de video, a uno o dos cuadros por segundo. Para probar el juego y no la espera,
 * se arranca con la resolución que el juego elige solo en un teléfono así de lento.
 */
const liviana = (v) => v.mira(`(() => { const d = new Date(), dos = (n) => String(n).padStart(2, '0'); return Capacitor.nativePromise('Preferences', 'set', { key: 'barro-y-brasa:pantalla', value: JSON.stringify({ escalon: 3, dia: d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()) }) }).then(() => true); })()`);

/** Una partida de la versión anterior, con la isla chica: se abre entera, llega un campamento y la tropa va a sacarlo. */
async function probarCampamento() {
  const vieja = JSON.parse(readFileSync(new URL('./partida-vieja.json', import.meta.url), 'utf8')), clave = 'barro-y-brasa';
  const guardada = (codigo) => `Capacitor.nativePromise('Preferences', 'get', { key: '${clave}' }).then((r) => { const e = JSON.parse(r.value ?? '{}'); return ${codigo}; })`;
  const cuenta = (e) => ['choza', 'huerta', 'cuartel', 'horno', 'muralla', 'fuente'].map((t) => e.piezas.filter((q) => q.t === t).length).join();
  let v = await entrar(), puesta = false;
  if (!(await listo(v))) throw new Error('el juego no terminó de cargar');
  await liviana(v);
  // la app guarda la suya cada tanto: se cambia y se cierra enseguida
  for (let i = 0; i < 4 && !puesta; i++) {
    await v.mira(`Capacitor.nativePromise('Preferences', 'set', { key: '${clave}', value: ${JSON.stringify(JSON.stringify(vieja))} })`);
    await espera(500); v.cierra(); sh(`am force-stop ${APP}`); await espera(800); abre();
    v = await entrar();
    if (!(await listo(v))) throw new Error('la partida de antes no terminó de cargar');
    puesta = JSON.stringify((await partida(v))?.nombre) === JSON.stringify(vieja.nombre);
  }
  await hasta(v, guardada('e.version === 2'), 40);
  const nueva = await partida(v);
  paso('abre la partida de la versión anterior con todo lo construido', puesta && nueva.version === 2 && cuenta(nueva) === cuenta(vieja), `${vieja.piezas.length} piezas antes, ${nueva?.piezas?.length} ahora`);

  console.log('  cuadros por segundo al empezar:', await cuadros(v));
  let llego = false;
  for (let i = 0; i < 100 && !llego; i++) { await calla(v); llego = await v.mira(`${hay('.suelto.campamento')} && !${hay('.velo')}`); if (!llego) await espera(1000); }
  paso('unos Resecos acampan cerca de la aldea', llego); await foto('campamento');
  console.log('  después de acomodarse:', JSON.stringify(await v.mira(`({ pantalla: localStorage.getItem('barro-y-brasa:pantalla'), lienzo: document.querySelector('canvas').width + ' × ' + document.querySelector('canvas').height, ajustes: JSON.parse(localStorage.getItem('barro-y-brasa:ajustes') ?? '{}') })`)), 'cuadros por segundo:', await cuadros(v));

  paso('se abre el panel para ir a sacarlos', (await toca(v, '.suelto.campamento')) && (await hasta(v, hay('.hoja.preparar .pie .boton')))); await espera(1500); await foto('preparar');
  await toca(v, '.hoja.preparar .pie .boton');
  paso('empieza la marcha', await hasta(v, hay('.hud-batalla'))); await espera(2500); await calla(v);
  for (const n of [1, 2]) { const boton = `.hud-batalla .junto .interruptor:nth-child(${n})`; if (!(await v.mira(hay(`${boton}.activo`)))) { await toca(v, boton); await hasta(v, hay(`${boton}.activo`), 10); } }
  await espera(5000); await foto('marcha'); console.log('  cuadros por segundo en la pelea:', await cuadros(v));
  let fin = false;
  for (let i = 0; i < 24 && !fin; i++) { fin = await hasta(v, hay('.ventana'), 10); if (i === 1 && !fin) await foto('pelea'); }
  paso('la pelea termina', fin, fin ? await v.mira(`document.querySelector('.ventana h2')?.textContent`) : ''); await espera(1200); await foto('resultado');
  await toca(v, '.ventana .boton');
  paso('el campamento se va', await hasta(v, guardada('!e.campamento && e.cuenta.campamento === 1'), 40)); await calla(v); await foto('final');
  v.cierra();
}

/** Un duelo contra la máquina, con el dedo: manda a un aldeano por frutas, entrena otro, levanta una casa y se rinde. */
async function probarDuelo() {
  let v = await entrar();
  const ficha = (r, que) => `(document.querySelector('.duelo [data-r=${r}] ${que}')?.textContent ?? '')`;
  if (!(await listo(v))) throw new Error('el juego no terminó de cargar');
  await liviana(v); await espera(500); v.cierra(); sh(`am force-stop ${APP}`); await espera(800); abre(); v = await entrar();
  if (!(await listo(v))) throw new Error('el juego no terminó de cargar la segunda vez');
  await espera(2500); await calla(v);
  paso('se llega al duelo desde el mapa', (await toca(v, '[data-id=mapa]')) && (await hasta(v, hay('.hoja .pestanas'), 15)) && (await toca(v, '.hoja .pestanas button:nth-child(3)')) && (await hasta(v, hay('.contrario.facil .boton'), 15)));
  await espera(1200); await foto('duelos');
  await toca(v, '.contrario.facil .boton');
  paso('el duelo empieza', await hasta(v, `${hay('.hud-batalla.duelo')} && !${hay('.cortina')}`, 60)); await espera(1500); await foto('consejos'); await calla(v);
  console.log('  cuadros por segundo:', await cuadros(v));
  const tareas = await v.mira(ficha('comida', '.d-n')), eran = await v.mira(`parseInt(${ficha('gente', 'b')})`);
  await toca(v, '.duelo [data-id=libres]');
  paso('se le puede decir a un aldeano que recoja frutas', (await hasta(v, hay('.duelo [data-id=r-comida]'), 15)) && (await toca(v, '.duelo [data-id=r-comida]')) && (await hasta(v, `Number(${ficha('comida', '.d-n')}) > ${Number(tareas)}`, 15)));
  await toca(v, '.duelo [data-id=aldea]');
  paso('la Gran Tinaja entrena un aldeano', (await hasta(v, hay('.duelo [data-id=u-aldeano]'), 15)) && (await toca(v, '.duelo [data-id=u-aldeano]')) && (await hasta(v, `parseInt(${ficha('gente', 'b')}) > ${eran}`, 90)), await v.mira(ficha('gente', 'b')));
  await foto('entrena');
  await toca(v, '.duelo [data-id=libres]'); await hasta(v, hay('.duelo [data-id=construir]'), 15); await toca(v, '.duelo [data-id=construir]'); await hasta(v, hay('.duelo [data-id=e-casa]'), 15); await toca(v, '.duelo [data-id=e-casa]');
  await hasta(v, hay('.d-mando .verde'), 15); await espera(1500); await foto('lugar'); await toca(v, '.d-mando .verde');
  paso('un aldeano levanta una casa', await hasta(v, `Number(${ficha('gente', 'b')}.split('/')[1]) > 10`, 120), await v.mira(ficha('gente', 'b')));
  await foto('casa'); console.log('  cuadros por segundo más tarde:', await cuadros(v));
  sh('input keyevent 4');
  paso('el botón atrás abre la pausa', await hasta(v, hay('.ventana .boton.claro'), 15)); await espera(700); await foto('pausa');
  await toca(v, '.ventana .boton.claro');
  paso('al rendirse se ve cómo terminó', await hasta(v, hay('.ventana .d-fin'), 30)); await espera(1200); await foto('resultado');
  await toca(v, '.ventana .boton.verde');
  paso('vuelve a la aldea', await hasta(v, `${hay('[data-id=construir]')} && !${hay('.duelo, .cortina, .velo')}`, 30)); await espera(1500); await foto('final');
  v.cierra();
}

/** Cuenta, copia y recuperación de la aldea desde la app. */
async function probarNube() {
  const correo = 'prueba@example.com', clave = 'barro-de-prueba';
  const enLaNube = async (uid) => (await (await fetch(`http://127.0.0.1:8080/v1/projects/demo-barro/databases/(default)/documents/partidas/${uid}`, { headers: { Authorization: 'Bearer owner' } })).json()).fields;
  const conectada = `Boolean(nube.fb) && !['conectando', 'sin_red'].includes(nube.situacion)`;
  const nueva = async () => { console.log(`  arranque: ${abre()} ms`); const v = await entrar(); if (!(await listo(v))) throw new Error('el juego no terminó de cargar'); return v; };
  let v = await nueva();
  paso('la app se conecta con Firebase', await hasta(v, conectada), await v.mira('nube.situacion'));
  await v.mira(`(() => { const j = app.juego; j.e.encargos = ['cosecha', 'choza', 'barro']; while (j.nivel < 4) j.e.xp += 50; j.e.brasa = 77; j.avisos.emitir('cambio'); })()`);
  // con el teclado abierto queda poco alto: el renglón que se escribe tiene que seguir a la vista
  await calla(v); await toca(v, '.ajustes'); await v.mira(`[...document.querySelectorAll('.hoja .boton')].find((b) => b.textContent.includes('Crear cuenta'))?.click()`); await espera(700);
  await v.mira(`document.getElementById('cuenta-correo')?.scrollIntoView({ block: 'center' })`); await toca(v, '#cuenta-correo'); await espera(3500); sh('input text hola'); await espera(1500); await foto('teclado');
  console.log('  con el teclado:', JSON.stringify(await v.mira(`(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return { campo: e.id, escrito: e.value, arriba: Math.round(r.top), abajo: Math.round(r.bottom), alto: innerHeight, aLaVista: Math.round(visualViewport.height) }; })()`)));
  sh('input keyevent 4'); await espera(900); await v.mira('ui.cerrar()');
  await v.mira(`nube.crearCuenta('${correo}', '${clave}')`);
  const uid = await v.mira('nube.uid'), nombre = await v.mira('app.juego.e.nombre.join()');
  paso('crea la cuenta y copia la partida', JSON.parse((await enLaNube(uid))?.datos?.stringValue ?? '{}').brasa === 77);
  v.cierra();

  sh(`pm clear ${APP}`); await espera(800); // como un teléfono recién comprado
  v = await nueva();
  paso('sin datos empieza otra aldea', (await v.mira('app.juego.e.brasa')) !== 77);
  await hasta(v, conectada);
  await v.mira(`nube.entrar('${correo}', '${clave}')`);
  paso('al entrar con la cuenta vuelve la aldea', (await v.mira('app.juego.e.brasa')) === 77 && (await v.mira('app.juego.e.nombre.join()')) === nombre && (await v.mira('nube.uid')) === uid);
  await espera(9000); v.cierra(); // da tiempo al guardado del teléfono

  sh(`am force-stop ${APP}`); await espera(800);
  v = await nueva();
  paso('al reabrir sigue la sesión y la aldea', (await hasta(v, `nube.situacion === 'cuenta'`)) && (await v.mira('app.juego.e.brasa')) === 77, await v.mira('nube.situacion'));
  await v.mira(`nube.borrarCuenta('${clave}')`);
  paso('borrar la cuenta borra la copia', !(await enLaNube(uid)));
  v.cierra();
}

function registro() {
  const t = adb('logcat', '-d', '-v', 'brief');
  const serio = t.split('\n').filter((l) => /FATAL EXCEPTION|E\/AndroidRuntime|E\/Capacitor|ANR in com\.barroybrasa|Fatal signal/.test(l) || (/Capacitor\/Console/.test(l) && /^E\//.test(l)));
  paso('sin fallas en el registro del teléfono', serio.length === 0, serio.length);
  for (const l of serio.slice(0, 25)) console.log('     ', l.slice(0, 260));
}

if (!apk || !existsSync(apk)) { console.log('Falta el APK'); process.exit(2); }
console.log(`Android ${sh('getprop ro.build.version.release')} (API ${sh('getprop ro.build.version.sdk')}), pantalla ${sh('wm size').split(': ')[1]}, WebView ${intenta(() => sh('dumpsys webviewupdate').match(/Current WebView package[^\n]*/)?.[0] ?? '?')}`);
intenta(() => adb('logcat', '-c')); // en Android 8 a veces no deja
intenta(() => sh('settings put secure immersive_mode_confirmations confirmed')); // sin el aviso de «pantalla completa» del sistema
console.log(adb('install', '-r', apk).trim().split('\n').pop());
// el 127.0.0.1 del teléfono pasa a ser el de esta máquina, donde corre el emulador de Firebase
if (modo === 'nube') for (const p of [9099, 8080]) adb('reverse', `tcp:${p}`, `tcp:${p}`);

try {
  console.log(`  arranque en frío: ${abre()} ms`);
  await espera(700); await foto('portada');
  if (modo === 'portada') {
    let v = 0;
    const t = Date.now();
    while (v < 0.08 && Date.now() - t < 90000) { await espera(1500); v = await cartel(); }
    paso('se llega a ver la aldea, con el cartel de bienvenida', v >= 0.08, `${Math.round((Date.now() - t) / 1000)} s, ${Math.round(v * 100)} % de papel`);
    await espera(2500); await foto('juego');
    paso('la app sigue al frente', alFrente());
  } else if (modo === 'nube') {
    await probarNube();
  } else if (modo === 'campo') {
    await probarCampamento();
  } else if (modo === 'duelo') {
    await probarDuelo();
  } else {
    let v = await entrar();
    if (modo === 'viejo') {
      let ve = false;
      for (let i = 0; i < 20 && !ve; i++) { await espera(1000); ve = await seLeeElAviso(); }
      await foto('viejo');
      paso('el aviso se ve en la pantalla', ve);
      paso('explica que falta actualizar el WebView', v.url.endsWith('/actualiza.html') && (await v.mira('document.body.innerText')).includes('WebView'), v.url);
    } else {
      if (!(await listo(v))) throw new Error('el juego no terminó de cargar');
      paso('termina de cargar', true, `${Math.round(await v.mira('performance.now()'))} ms desde que abrió la página`);
      await espera(2500); await foto('bienvenida');
      console.log('  página:', JSON.stringify(await v.mira(`({ plataforma: Capacitor.getPlatform(), navegador: navigator.userAgent.match(/Chrome\\/\\d+/)?.[0], ancho: innerWidth, alto: innerHeight, dpr: devicePixelRatio, bordes: ['top', 'right', 'bottom', 'left'].map((l) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;height:env(safe-area-inset-' + l + ', 0px)'; document.body.append(d); const h = d.getBoundingClientRect().height; d.remove(); return h; }), lienzo: (({ width, height }) => [width, height])(document.querySelector('canvas')), enLinea: navigator.onLine })`)));
      console.log('  cuadros por segundo:', await cuadros(v));
      paso('el sonido se puede leer', await v.mira(`fetch('recursos/sonido.mp3').then((r) => r.arrayBuffer()).then((b) => new OfflineAudioContext(1, 1, 48000).decodeAudioData(b)).then((x) => x.duration > 60)`));
      await calla(v);
      paso('el diálogo de bienvenida y el tutorial se cierran al tocar', await hasta(v, `!${hay('.velo, .tuto')}`, 10));
      await foto('aldea');
      // mirar las notificaciones no puede achicar ni correr el juego
      const medida = () => v.mira(`JSON.stringify([innerWidth, innerHeight, ...['.recursos', '.ajustes', '[data-id=construir]'].flatMap((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; })])`);
      const quieto = await medida(), [ancho, alto] = await v.mira('[Math.max(screen.width, screen.height) * devicePixelRatio, Math.min(screen.width, screen.height) * devicePixelRatio].map(Math.round)');
      sh(`input swipe ${ancho >> 1} 1 ${ancho >> 1} ${alto >> 1} 250`); await espera(900); await foto('barras');
      paso('deslizar desde arriba no corre el juego', (await medida()) === quieto, `${quieto} y ${await medida()}`);
      await espera(4500); await foto('barras-fuera');
      sh('cmd statusbar expand-notifications'); await espera(1500); await foto('notificaciones'); sh('cmd statusbar collapse'); await espera(2500);
      paso('después de mirar las notificaciones queda igual', (await medida()) === quieto && alFrente(), await medida()); await foto('despues-de-notificaciones');
      paso('se abre el panel de construir', (await toca(v, '[data-id=construir]')) && (await hasta(v, hay('.hoja'), 10)));
      await espera(1800); await foto('construir');
      sh('input keyevent 4');
      paso('el botón atrás cierra el panel', (await hasta(v, `!${hay('.hoja')}`, 10)) && alFrente());
      paso('el juego se ve horizontal', await v.mira(ACOSTADO), await v.mira('innerWidth + " × " + innerHeight'));
      sh('settings put system accelerometer_rotation 0');
      for (const [r, como] of [[1, 'acostado'], [3, 'acostado para el otro lado'], [0, 'parado']]) {
        sh(`settings put system user_rotation ${r}`); await espera(2500);
        paso(`sigue horizontal con el teléfono ${como}`, await hasta(v, ACOSTADO, 10), await v.mira('innerWidth + " × " + innerHeight'));
      }
      await foto('parado'); console.log('  cuadros por segundo después de acomodarse:', await cuadros(v), await v.mira(`localStorage.getItem('barro-y-brasa:pantalla')`));
      sh('input keyevent 4'); await espera(1500);
      paso('atrás sin nada abierto deja la app en segundo plano', !alFrente());
      abre(); await espera(1500);
      paso('vuelve al frente sin recargar', alFrente() && !(await v.mira(`Boolean(document.getElementById('carga'))`)));
      // con la resolución ya acomodada, que es como queda en un teléfono lento
      await v.mira(`Capacitor.nativePromise('Preferences', 'set', { key: 'barro-y-brasa:pantalla', value: JSON.stringify({ escalon: 2, dia: '2026-01-01' }) }).then(() => true)`);
      const antes = await partida(v); v.cierra();
      paso('la partida quedó guardada en el teléfono', Boolean(antes?.piezas?.length), `${antes?.piezas?.length} piezas`);
      sh(`am force-stop ${APP}`); await espera(800); console.log(`  segundo arranque: ${abre()} ms`);
      v = await entrar(); await listo(v); const despues = await partida(v);
      paso('al volver a abrir sigue la misma aldea', JSON.stringify(despues?.nombre) === JSON.stringify(antes?.nombre) && despues?.piezas?.length === antes?.piezas?.length, `${JSON.stringify(antes?.nombre)} y ${antes?.piezas?.length} piezas, ahora ${JSON.stringify(despues?.nombre)} y ${despues?.piezas?.length}`);
      sh('cmd connectivity airplane-mode enable');
      paso('se da cuenta de que no hay conexión', await hasta(v, 'navigator.onLine === false'));
      sh('cmd connectivity airplane-mode disable'); v.cierra();
    }
  }
} catch (e) {
  paso('la prueba llegó al final', false, e.message);
  await foto('falla').catch(() => {});
}
registro();
console.log(mal ? `${mal} cosas mal` : 'Todo bien');
process.exit(mal ? 1 : 0);
