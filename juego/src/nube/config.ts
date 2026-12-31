/**
 * Los datos de tu proyecto de Firebase. Están en la consola, en
 * Configuración del proyecto → Tus apps → App web → «Configuración del SDK».
 *
 * No son secretos: viajan dentro de la app. Lo que cuida los datos son las reglas de firestore.rules.
 * Mientras `projectId` esté vacío el juego funciona completo, pero guarda solo en el teléfono.
 *
 * `databaseURL` hace falta para los duelos contra otra persona. Aparece después de crear la Realtime Database
 * y termina en `.firebaseio.com` o en `.firebasedatabase.app`.
 */
export const FIREBASE = {
  apiKey: 'AIzaSyDspWbrJddFH0nosD7cr4Cloe-LASdDDnY',
  authDomain: 'barro-ffd12.firebaseapp.com',
  databaseURL: 'https://barro-ffd12-default-rtdb.firebaseio.com',
  projectId: 'barro-ffd12',
  storageBucket: 'barro-ffd12.firebasestorage.app',
  messagingSenderId: '422837362689',
  appId: '1:422837362689:web:cb462fdbd15bc021c96000',
};
