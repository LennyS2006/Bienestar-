import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.barroybrasa.juego',
  appName: 'Barro y Brasa',
  webDir: 'dist',
  backgroundColor: '#7a3118',
  loggingBehavior: 'debug',
  // un WebView más viejo que este no entiende el juego: se explica cómo actualizarlo
  android: { allowMixedContent: false, minWebViewVersion: 93 },
  server: { errorPath: 'actualiza.html' },
  plugins: {
    // pantalla completa: el juego deja libre el borde de la cámara y de los gestos
    SystemBars: { hidden: true, style: 'DARK', initialViewportFitValueHint: 'cover' },
    // la quita el juego en cuanto puede dibujar; si algo falla, se va sola
    SplashScreen: { launchAutoHide: true, launchShowDuration: 4000, launchFadeOutDuration: 250, backgroundColor: '#7a3118' },
  },
};

export default config;
