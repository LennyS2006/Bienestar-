import { Capacitor } from '@capacitor/core';

const enAndroid = Capacitor.isNativePlatform();
const preferencias = () => import('@capacitor/preferences').then((m) => m.Preferences);

/** Lee un texto guardado. En Android vive en las preferencias de la app, que el sistema no limpia por su cuenta. */
export async function lee(clave: string): Promise<string | null> {
  if (enAndroid) {
    const { value } = await (await preferencias()).get({ key: clave });
    if (value) return value;
  }
  try { return localStorage.getItem(clave); } catch { return null; }
}

export function escribe(clave: string, valor: string): void {
  if (enAndroid) void preferencias().then((p) => p.set({ key: clave, value: valor }));
  try { localStorage.setItem(clave, valor); } catch { /* sin espacio, o el navegador no lo permite */ }
}
