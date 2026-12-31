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
    // pantalla completa: qué borde queda libre lo decide `MainActivity.java`
    SystemBars: { hidden: true, style: 'DARK', insetsHandling: 'disable' },
  },
};

export default config;
