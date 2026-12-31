/** Lo único del juego que habla con Firebase. Se carga aparte, solo si hay proyecto configurado. */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  EmailAuthProvider, browserLocalPersistence, connectAuthEmulator, deleteUser, inMemoryPersistence, indexedDBLocalPersistence, initializeAuth, linkWithCredential, onAuthStateChanged,
  reauthenticateWithCredential, sendPasswordResetEmail, signInAnonymously, signInWithEmailAndPassword, signOut, updateCurrentUser, type Auth, type User,
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, documentId, getDoc, getDocs, initializeFirestore, limit, orderBy, query, serverTimestamp, setDoc, where, writeBatch, type Firestore, type Query, type Timestamp,
} from 'firebase/firestore/lite';
import type { NombreAldea } from '../nucleo/tipos';
import { FIREBASE } from './config';

export interface Copia { datos: string; rev: number; nivel: number; cuando: number }
/** Sin `mapa`, esa persona todavía no mostró su aldea. */
export interface Vecino { uid: string; nombre: NombreAldea; nivel: number; encanto: number; codigo: string; mapa: string; /** su nombre único */ apodo?: string }
export interface Regalo { id: string; uid: string; nombre: NombreAldea; apodo?: string }

export const EMULADOR = import.meta.env.VITE_EMULADOR as string | undefined;
const datosProyecto = EMULADOR ? { apiKey: 'demo', projectId: 'demo-barro' } : FIREBASE;

let app: FirebaseApp, auth: Auth, db: Firestore;

function abrirAuth(a: FirebaseApp, enMemoria = false): Auth {
  const q = initializeAuth(a, { persistence: enMemoria ? inMemoryPersistence : [indexedDBLocalPersistence, browserLocalPersistence] });
  if (EMULADOR) connectAuthEmulator(q, `http://${EMULADOR}:9099`, { disableWarnings: true });
  return q;
}

export async function conectar(alCambiar: (u: User | null) => void): Promise<void> {
  app = initializeApp(datosProyecto);
  auth = abrirAuth(app);
  db = initializeFirestore(app, {});
  if (EMULADOR) connectFirestoreEmulator(db, EMULADOR, 8080);
  await auth.authStateReady();
  onAuthStateChanged(auth, alCambiar);
}

/** La app ya conectada, para lo que se carga después. */
export const laApp = () => app;
const yo = () => { if (!auth.currentUser) throw new Error('sin sesión'); return auth.currentUser; };
export const usuario = () => auth.currentUser;
export const dia = () => Math.floor(Date.now() / 86400000);
export const codigoDe = (uid: string) => uid.slice(0, 8).toUpperCase();

// ------------------------------------------------------------ cuentas

export const entrarAnonimo = () => signInAnonymously(auth);
export const crearCuenta = (correo: string, clave: string) => linkWithCredential(yo(), EmailAuthProvider.credential(correo, clave));
export const recuperar = (correo: string) => sendPasswordResetEmail(auth, correo);
export const salir = () => signOut(auth);

/** Entra a una cuenta que ya existe. La identidad anónima de este teléfono se borra recién cuando la clave es correcta. */
export async function entrar(correo: string, clave: string): Promise<void> {
  const aparte = abrirAuth(initializeApp(datosProyecto, `aparte-${Date.now()}`), true);
  const { user } = await signInWithEmailAndPassword(aparte, correo, clave);
  const vieja = auth.currentUser;
  if (vieja?.isAnonymous) { try { await borrarDatos(vieja.uid); await deleteUser(vieja); } catch { /* queda huérfana, sin daño */ } }
  await updateCurrentUser(auth, user);
}

async function borrarDatos(uid: string): Promise<void> {
  const b = writeBatch(db), suma = async (q: Query) => { for (const d of (await getDocs(q)).docs) b.delete(d.ref); };
  await suma(query(collection(db, 'aldeas', uid, 'regalos'), limit(50)));
  // con las reglas de antes estas dos listas no se pueden leer: no hay nada que borrar
  await suma(query(collection(db, 'aldeas', uid, 'pedidos'), limit(50))).catch(() => {});
  await suma(query(nombres(), where('uid', '==', uid), limit(30))).catch(() => {});
  b.delete(doc(db, 'aldeas', uid));
  b.delete(doc(db, 'partidas', uid));
  await b.commit();
}

/** Borra la partida, la aldea pública y la cuenta. Con cuenta de correo pide la clave otra vez. */
export async function borrarCuenta(clave?: string): Promise<void> {
  const u = yo();
  if (u.email) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, clave ?? ''));
  await borrarDatos(u.uid);
  await deleteUser(u);
}

// ------------------------------------------------------------ partida

export async function bajar(): Promise<Copia | null> {
  const d = (await getDoc(doc(db, 'partidas', yo().uid))).data();
  return d ? { datos: d.datos, rev: d.rev, nivel: d.nivel, cuando: (d.cuando as Timestamp).toMillis() } : null;
}

/** Sube la partida y, si cambió, la aldea que ven los vecinos. */
export async function subir(p: { datos: string; rev: number; nivel: number }, a: Omit<Vecino, 'uid' | 'codigo'> | null): Promise<void> {
  const uid = yo().uid, b = writeBatch(db);
  b.set(doc(db, 'partidas', uid), { ...p, cuando: serverTimestamp() });
  if (a) b.set(doc(db, 'aldeas', uid), { ...a, codigo: codigoDe(uid), cuando: serverTimestamp() });
  await b.commit();
}

// ------------------------------------------------------------ vecinos

const vecino = (d: { id: string; data(): Record<string, unknown> }): Vecino => { const v = d.data() as unknown as Vecino; return { uid: d.id, nombre: v.nombre, nivel: v.nivel, encanto: v.encanto, codigo: v.codigo, mapa: v.mapa }; };
const aldeas = () => collection(db, 'aldeas');

export const masBellas = async () => (await getDocs(query(aldeas(), orderBy('encanto', 'desc'), limit(20)))).docs.map(vecino);
export const porCodigo = async (c: string) => (await getDocs(query(aldeas(), where('codigo', '==', c), limit(1)))).docs.map(vecino)[0] ?? null;
export const porUid = async (l: string[]) => (l.length ? (await getDocs(query(aldeas(), where(documentId(), 'in', l.slice(0, 30)), limit(30)))).docs.map(vecino) : []);

export const dejarRegalo = (uid: string, nombre: NombreAldea) => setDoc(doc(db, 'aldeas', uid, 'regalos', `${dia()}_${yo().uid}`), { dia: dia(), de: yo().uid, nombre, cuando: serverTimestamp() });

export async function regalos(): Promise<Regalo[]> {
  return (await getDocs(query(collection(db, 'aldeas', yo().uid, 'regalos'), limit(30)))).docs.map((d) => ({ id: d.id, uid: String(d.data().de), nombre: d.data().nombre as NombreAldea }));
}

export async function guardarRegalos(l: Regalo[]): Promise<void> {
  await Promise.all(l.map((r) => deleteDoc(doc(db, 'aldeas', yo().uid, 'regalos', r.id))));
}

// ------------------------------------------------------------ amistades

/** Le avisa a alguien que lo agregaste. Si ya tenía el aviso, no cambia nada. */
export const avisarAmistad = (uid: string) => setDoc(doc(db, 'aldeas', uid, 'pedidos', yo().uid), { cuando: serverTimestamp() });
/** Quiénes te agregaron. */
export const pedidos = async () => (await getDocs(query(collection(db, 'aldeas', yo().uid, 'pedidos'), limit(30)))).docs.map((d) => d.id);
export const borrarPedido = (de: string) => deleteDoc(doc(db, 'aldeas', yo().uid, 'pedidos', de));

// ------------------------------------------------------------ nombres únicos

const nombres = () => collection(db, 'nombres');
const problema = (q: string) => Object.assign(new Error(q), { code: `nombre/${q}` });
const negado = (e: unknown) => (e as { code?: string })?.code === 'permission-denied';

/** De quién es un nombre, o null si está libre. */
export async function duenio(clave: string): Promise<{ uid: string; nombre: string } | null> {
  try { return ((await getDoc(doc(db, 'nombres', clave))).data() as { uid: string; nombre: string } | undefined) ?? null; } catch (e) { throw negado(e) ? problema('cerrado') : e; }
}

/** Cómo se llama la aldea de cada persona. Quien no eligió nombre no aparece. */
export async function nombresDe(l: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  for (let i = 0; i < l.length; i += 30) for (const d of (await getDocs(query(nombres(), where('uid', 'in', l.slice(i, i + 30)), limit(30)))).docs) m.set(d.data().uid as string, String(d.data().nombre).slice(0, 16));
  return m;
}

/** Reserva un nombre para esta cuenta y suelta el que tenía. */
export async function tomarNombre(nombre: string, clave: string): Promise<void> {
  const uid = yo().uid, suyo = await duenio(clave);
  if (suyo && suyo.uid !== uid) throw problema('tomado');
  const b = writeBatch(db);
  for (const d of (await getDocs(query(nombres(), where('uid', '==', uid), limit(30)))).docs) if (d.id !== clave) b.delete(d.ref);
  b.set(doc(db, 'nombres', clave), { uid, nombre, cuando: serverTimestamp() });
  try { await b.commit(); } catch (e) {
    if (!negado(e)) throw e;
    const d = await duenio(clave);
    // alguien lo tomó recién
    if (d && d.uid !== uid) throw problema('tomado');
    throw nombre.toLowerCase().replaceAll(' ', '') === clave ? e : problema('tildes');
  }
}
