/**
 * Instala el APK en un Android conectado (o emulado), lo abre y lo usa como lo usaría una persona.
 *
 *   node pruebas/android/probar.mjs RUTA.apk [completa|portada|viejo|nube]
 *
 * completa  versión de prueba: entra al WebView y revisa el juego por dentro
 * portada   versión para la tienda, que no deja entrar: solo mira que abra y que no falle
 * viejo     teléfono con un WebView demasiado antiguo: tiene que explicar cómo actualizarlo
 * nube      versión armada con VITE_EMULADOR=127.0.0.1: cuenta y copia contra el emulador de Firebase de esta máquina
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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
function captura() {
  try {
    const p = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
    if (p.subarray(1, 4).toString() === 'PNG') return p;
  } catch { /* se prueba de la otra forma */ }
  // en los Android más nuevos, la captura del teléfono falla con el video por software: la saca el emulador
  const d = mkdtempSync(join(tmpdir(), 'foto-'));
  adb('emu', 'screenrecord', 'screenshot', d);
  return readFileSync(join(d, readdirSync(d)[0]));
}
/** Parte de la pantalla, de 0 a 1, más verde o azul que roja: el pasto y el mar. La portada y la carga son todas de barro. */
async function verdor() {
  const d = await sharp(captura()).resize(60, 120, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  let n = 0;
  for (let i = 0; i < d.length; i += 3) if (Math.max(d[i + 1], d[i + 2]) > d[i] * 1.06 + 3) n++;
  return n / (d.length / 3);
}
/** Si en la pantalla hay letras claras y nada oscuro: la página de aviso, y no la portada con el dragón. */
async function seLeeElAviso() {
  const d = await sharp(captura()).resize(240, 480, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  let claro = 0, oscuro = 0;
  for (let i = 0; i < d.length; i += 3) { if (Math.min(d[i], d[i + 1], d[i + 2]) > 150) claro++; if (Math.max(d[i], d[i + 1], d[i + 2]) < 75) oscuro++; }
  return claro > 700 && oscuro < 250;
}
/** Foto chica de la pantalla, escrita en el registro para poder verla desde ahí. */
async function foto(nombre) {
  if (!sharp) return;
  let png;
  try { png = captura(); } catch { console.log(`  (sin foto «${nombre}»: la herramienta de capturas de este Android falló)`); return; }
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
async function listo(v, s = 60) { for (let i = 0; i < s * 2; i++) { if (await v.mira(`!document.getElementById('carga')`)) return true; await espera(500); } return false; }
/** Toca con el dedo el centro de un elemento de la página. */
async function toca(v, sel) {
  const q = await v.mira(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(), k = devicePixelRatio; return [(r.x + r.width / 2) * k, (r.y + r.height / 2) * k]; })()`);
  if (!q) return false;
  sh(`input tap ${Math.round(q[0])} ${Math.round(q[1])}`);
  await espera(900);
  return true;
}

async function hasta(v, codigo, s = 30) { for (let i = 0; i < s * 2; i++) { if (await v.mira(codigo)) return true; await espera(500); } return false; }

/** Cuenta, copia y recuperación de la aldea desde la app. */
async function probarNube() {
  const correo = 'prueba@example.com', clave = 'barro-de-prueba';
  const enLaNube = async (uid) => (await (await fetch(`http://127.0.0.1:8080/v1/projects/demo-barro/databases/(default)/documents/partidas/${uid}`, { headers: { Authorization: 'Bearer owner' } })).json()).fields;
  const conectada = `Boolean(nube.fb) && !['conectando', 'sin_red'].includes(nube.situacion)`;
  const nueva = async () => { console.log(`  arranque: ${abre()} ms`); const v = await entrar(); if (!(await listo(v))) throw new Error('el juego no terminó de cargar'); return v; };
  let v = await nueva();
  paso('la app se conecta con Firebase', await hasta(v, conectada), await v.mira('nube.situacion'));
  await v.mira(`(() => { const j = app.juego; j.e.encargos = ['cosecha', 'choza', 'barro']; while (j.nivel < 4) j.e.xp += 50; j.e.brasa = 77; j.avisos.emitir('cambio'); })()`);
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
  const serio = t.split('\n').filter((l) => !/\(screencap\)/.test(l)).filter((l) => /FATAL EXCEPTION|E\/AndroidRuntime|E\/Capacitor|ANR in com\.barroybrasa|Fatal signal/.test(l) || (/Capacitor\/Console/.test(l) && /^E\//.test(l)));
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
    while (v < 0.3 && Date.now() - t < 90000) { await espera(1500); v = await verdor(); }
    paso('se llega a ver la aldea', v >= 0.3, `${Math.round((Date.now() - t) / 1000)} s, ${Math.round(v * 100)} % de pasto y mar`);
    await espera(2500); await foto('juego');
    paso('la app sigue al frente', alFrente());
  } else if (modo === 'nube') {
    await probarNube();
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
      console.log('  cuadros por segundo:', await v.mira(`new Promise((r) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 3000 ? requestAnimationFrame(f) : r(Math.round(n / 3)); }; requestAnimationFrame(f); })`));
      paso('el sonido se puede leer', await v.mira(`fetch('recursos/sonido.mp3').then((r) => r.arrayBuffer()).then((b) => new OfflineAudioContext(1, 1, 48000).decodeAudioData(b)).then((x) => x.duration > 60)`));
      for (let i = 0; i < 6 && (await v.mira(`Boolean(document.querySelector('.velo'))`)); i++) { await toca(v, '.velo'); }
      paso('el diálogo de bienvenida se cierra al tocar', !(await v.mira(`Boolean(document.querySelector('.velo'))`)));
      await foto('aldea');
      paso('se abre el panel de construir', (await toca(v, '[data-id=construir]')) && (await v.mira(`Boolean(document.querySelector('.hoja'))`)));
      await foto('construir');
      sh('input keyevent 4'); await espera(900);
      paso('el botón atrás cierra el panel', !(await v.mira(`Boolean(document.querySelector('.hoja'))`)) && alFrente());
      sh('settings put system accelerometer_rotation 0'); sh('settings put system user_rotation 1'); await espera(3500);
      const giro = await v.mira('[innerWidth, innerHeight, document.querySelector("canvas").getBoundingClientRect().width]');
      paso('se acomoda al girar el teléfono', giro[0] > giro[1] && Math.abs(giro[2] - giro[0]) < 2, giro.join(' × ')); await foto('acostado');
      sh('settings put system user_rotation 0'); await espera(2500);
      sh('input keyevent 4'); await espera(1500);
      paso('atrás sin nada abierto deja la app en segundo plano', !alFrente());
      abre(); await espera(1500);
      paso('vuelve al frente sin recargar', alFrente() && !(await v.mira(`Boolean(document.getElementById('carga'))`)));
      const antes = await partida(v); v.cierra();
      paso('la partida quedó guardada en el teléfono', Boolean(antes?.piezas?.length), `${antes?.piezas?.length} piezas`);
      sh(`am force-stop ${APP}`); await espera(800); console.log(`  segundo arranque: ${abre()} ms`);
      v = await entrar(); await listo(v); const despues = await partida(v);
      paso('al volver a abrir sigue la misma aldea', JSON.stringify(despues?.nombre) === JSON.stringify(antes?.nombre) && despues?.piezas?.length === antes?.piezas?.length, JSON.stringify(despues?.nombre));
      sh('cmd connectivity airplane-mode enable'); await espera(4000);
      paso('se da cuenta de que no hay conexión', (await v.mira('navigator.onLine')) === false);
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
