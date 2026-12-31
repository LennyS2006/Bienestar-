/** Temporal: abre la app recién instalada muchas veces y mira si la portada del teléfono se va. */
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

const [, , apk, rondas = '16'] = process.argv, APP = 'com.barroybrasa.juego';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28 }), sh = (c) => adb('shell', c).trim();
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const intenta = (fn, d = '') => { try { return fn(); } catch (e) { return d || `(${String(e.message).split('\n')[0]})`; } };
const captura = () => execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 });
const alFrente = () => intenta(() => sh('dumpsys activity activities')).split('\n').some((l) => /(m|top)ResumedActivity/.test(l) && l.includes(APP));
async function mira() {
  const d = await sharp(captura()).resize(480, 240, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  let claro = 0, oscuro = 0, barro = 0, pasto = 0;
  for (let i = 0; i < d.length; i += 3) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    if (Math.min(r, g, b) > 150) claro++;
    if (Math.max(r, g, b) < 75) oscuro++;
    if (Math.abs(r - 122) < 12 && Math.abs(g - 49) < 12 && Math.abs(b - 24) < 12) barro++;
    if (g > r + 15 && g > b + 25 && g > 80 && i > d.length / 2) pasto++;
  }
  const n = d.length / 3;
  return { que: barro / n > 0.6 ? (oscuro > 300 ? 'portada' : claro > 700 ? 'aviso' : 'barro') : pasto / n > 0.12 ? 'juego' : 'otra', barro: Math.round((barro / n) * 100), oscuro, claro, pasto: Math.round((pasto / n) * 100) };
}
async function foto(n) {
  const d = (await sharp(captura()).resize({ width: 640 }).jpeg({ quality: 70 }).toBuffer()).toString('base64'), k = 7000, p = Math.ceil(d.length / k);
  for (let i = 0; i < p; i++) console.log(`FOTO|${n}|${i}|${p}|${d.slice(i * k, i * k + k)}`);
}
function detalle() {
  const pid = intenta(() => sh(`pidof ${APP}`));
  const di = (t, c, n = 90) => { console.log(`--- ${t}`); console.log(intenta(() => sh(c)).split('\n').slice(0, n).map((l) => l.slice(0, 260)).join('\n')); };
  di('ventanas', `dumpsys window windows | grep -E "Window #|barroybrasa|mDrawState|mHasSurface|isOnScreen|isVisible|mViewVisibility|mAnimatingExit|mRemoved|mOrientationChanging|mWillReplaceWindow|mCurrentFocus|mFocusedApp|Screenshot|mAppFreezing"`, 120);
  di('fichas', `dumpsys window tokens | grep -A22 barroybrasa`, 60);
  di('pantalla', `dumpsys window displays | grep -iE "freez|rotation|init=|cur=|app=" `, 30);
  di('actividades', `dumpsys activity activities | grep -B1 -A28 "ActivityRecord.*barroybrasa"`, 70);
  di('cuadros', `dumpsys gfxinfo ${APP} | grep -iE "Total frames|Janky|ViewRootImpl|views" `, 20);
  di('sucesos', `logcat -b events -d | grep -E "am_|configuration|wm_|barroybrasa" | tail -60`, 60);
  di('registro', `logcat -d --pid=${pid} -v threadtime | tail -90`, 90);
  di('sistema', `logcat -d -v threadtime | grep -E "WindowManager|ActivityManager|OverlayManager|SurfaceFlinger" | tail -60`, 60);
  intenta(() => adb('root')); execFileSync('sleep', ['3']);
  intenta(() => sh(`kill -3 ${pid}`)); execFileSync('sleep', ['3']);
  di('hilo principal', `f=$(ls -t /data/anr/* | head -1); grep -A45 '"main"' $f`, 60);
}

console.log(`Android ${sh('getprop ro.build.version.release')} (API ${sh('getprop ro.build.version.sdk')}), ${intenta(() => sh('dumpsys webviewupdate').match(/Current WebView package[^\n]*/)?.[0] ?? '?')}`);
intenta(() => sh('settings put secure immersive_mode_confirmations confirmed'));
const CASOS = ['nada', 'letra300', 'letra700', 'letra1200', 'letra2000', 'capa700', 'capa1500', 'nada'];
let mal = 0, detalles = 0;
for (let i = 0; i < +rondas; i++) {
  const caso = CASOS[i % CASOS.length], [, que, cuando] = /^([a-z]+)(\d*)$/.exec(caso);
  intenta(() => sh('settings put system font_scale 1.0')); intenta(() => sh('cmd overlay disable com.android.internal.display.cutout.emulation.tall'));
  sh('input keyevent 3'); await espera(1200);
  intenta(() => adb('uninstall', APP)); adb('install', apk);
  const t = Date.now(); sh(`am start -n ${APP}/.MainActivity`);
  if (cuando) { await espera(+cuando); intenta(() => sh(que === 'letra' ? 'settings put system font_scale 1.3' : 'cmd overlay enable com.android.internal.display.cutout.emulation.tall')); }
  let m = {}, bien = false, visto = '';
  while (!bien && Date.now() - t < 22000) { m = await mira(); visto += m.que[0]; bien = Date.now() - t > 600 + (+cuando || 0) && (m.que === 'aviso' || m.que === 'juego') && alFrente(); if (!bien) await espera(250); }
  const pid = intenta(() => sh(`pidof ${APP}`)), veces = (intenta(() => sh(`logcat -d --pid=${pid}`)).match(/Starting BridgeActivity/g) ?? []).length;
  if (!bien) mal++;
  console.log(`${bien ? '  ok ' : '  MAL'} ${i + 1} ${caso}: ${Date.now() - t} ms, ${m.que}, creada ${veces} veces, visto ${visto}`);
  if (!bien && detalles++ < 2) { await foto(`mal${i + 1}`); detalle(); }
}
intenta(() => sh('settings put system font_scale 1.0'));
console.log(`${mal} de ${rondas} trabadas`);
