/**
 * Los datos de tu proyecto de Firebase. Están en la consola, en
 * Configuración del proyecto → Tus apps → App web → «Configuración del SDK».
 *
 * No son secretos: viajan dentro de la app. Lo que cuida los datos son las reglas de firestore.rules.
 * Mientras `projectId` esté vacío el juego funciona completo, pero guarda solo en el teléfono.
 */
export const FIREBASE = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};
