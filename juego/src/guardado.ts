import { Capacitor } from '@capacitor/core';

const enAndroid = Capacitor.isNativePlatform();
// Se devuelve el módulo y no el plugin: los plugins de Capacitor responden a cualquier nombre, también a «then»,
// y una promesa que los devuelve se queda esperando para siempre.
const modulo = () => import('@capacitor/preferences');

/** Lee un texto guardado. En Android vive en las preferencias de la app, que el sistema no limpia por su cuenta. */
export async function lee(clave: string): Promise<string | null> {
  let fallo: unknown = null;
  for (let i = 0; enAndroid && i < 3; i++) {
    try {
      const { Preferences } = await modulo();
      const { value } = await Preferences.get({ key: clave });
      if (value) return value;
      fallo = null;
      break;
    } catch (e) { fallo = e; if (i < 2) await new Promise((r) => setTimeout(r, 80 + 160 * i)); }
  }
  let copia: string | null = null;
  try { copia = localStorage.getItem(clave); } catch { /* el navegador no lo permite */ }
  // no haber podido mirar no es lo mismo que no tener nada guardado
  if (copia === null && fallo) throw fallo;
  return copia;
}

export function escribe(clave: string, valor: string): void {
  if (enAndroid) void modulo().then(({ Preferences }) => Preferences.set({ key: clave, value: valor })).catch(() => { /* queda la copia del WebView */ });
  try { localStorage.setItem(clave, valor); } catch { /* sin espacio, o el navegador no lo permite */ }
}
