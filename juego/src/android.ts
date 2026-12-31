import { Capacitor, registerPlugin } from '@capacitor/core';

export const enAndroid = Capacitor.isNativePlatform();
/** La portada del teléfono, la del dragón solo: está en `MainActivity.java`. */
const Portada = registerPlugin<{ quitar(): Promise<void> }>('Portada');

/** Vibra apenas. En el navegador usa lo que haya. */
export function vibra(fuerte = false): void {
  if (enAndroid) void import('@capacitor/haptics').then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: fuerte ? ImpactStyle.Medium : ImpactStyle.Light }));
  else navigator.vibrate?.(fuerte ? 28 : 12);
}

/** Quita la portada del teléfono: desde aquí se ve la pantalla de carga del juego, con su dibujo ya listo. */
export async function quitarPortada(): Promise<void> {
  if (!enAndroid) return;
  await Promise.all([...document.querySelectorAll<HTMLImageElement>('#carga img')].map((i) => i.decode().catch(() => {})));
  await Portada.quitar();
}

/** Comparte un texto con el menú del teléfono. Devuelve false si no hay cómo. */
export async function comparte(texto: string): Promise<boolean> {
  try {
    if (enAndroid) { const { Share } = await import('@capacitor/share'); await Share.share({ text: texto, dialogTitle: 'Compartir tu código' }); return true; }
    if (navigator.share) { await navigator.share({ text: texto }); return true; }
  } catch { return true; /* la persona cerró el menú */ }
  return false;
}

export interface Enganches {
  /** botón atrás: devuelve false si no había nada que cerrar */
  atras: () => boolean;
  /** la app pasa a segundo plano, o vuelve */
  activa: (si: boolean) => void;
}

/** Conecta el juego con el teléfono: botón atrás y segundo plano. */
export async function engancharAndroid(o: Enganches): Promise<void> {
  document.addEventListener('visibilitychange', () => o.activa(!document.hidden));
  addEventListener('pagehide', () => o.activa(false));
  if (!enAndroid) return;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', () => { if (!o.atras()) void App.minimizeApp(); });
  await App.addListener('appStateChange', ({ isActive }) => o.activa(isActive));
}
