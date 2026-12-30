import { Capacitor } from '@capacitor/core';

export const enAndroid = Capacitor.isNativePlatform();

/** Vibra apenas. En el navegador usa lo que haya. */
export function vibra(fuerte = false): void {
  if (enAndroid) void import('@capacitor/haptics').then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: fuerte ? ImpactStyle.Medium : ImpactStyle.Light }));
  else navigator.vibrate?.(fuerte ? 28 : 12);
}

export interface Enganches {
  /** botón atrás: devuelve false si no había nada que cerrar */
  atras: () => boolean;
  /** la app pasa a segundo plano, o vuelve */
  activa: (si: boolean) => void;
}

/** Conecta el juego con el teléfono: botón atrás, segundo plano y pantalla de arranque. */
export async function engancharAndroid(o: Enganches): Promise<void> {
  document.addEventListener('visibilitychange', () => o.activa(!document.hidden));
  addEventListener('pagehide', () => o.activa(false));
  if (!enAndroid) return;
  const [{ App }, { SplashScreen }] = await Promise.all([import('@capacitor/app'), import('@capacitor/splash-screen')]);
  await App.addListener('backButton', () => { if (!o.atras()) void App.minimizeApp(); });
  await App.addListener('appStateChange', ({ isActive }) => o.activa(isActive));
  await SplashScreen.hide({ fadeOutDuration: 250 });
}
