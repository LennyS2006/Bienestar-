/** Reglas de seguridad contra los emuladores de Firestore y Realtime Database: npm run reglas */
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { claveNombre } from '../src/datos/nombres';

const ANA = 'AnaUid1234567890abcdefghijkl', BETO = 'BetoUid234567890abcdefghijkl';
const hoy = () => Math.floor(Date.now() / 86400000);
let env: RulesTestEnvironment;
const como = (uid?: string) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();
const partida = (o = {}) => ({ datos: '{"a":1}', rev: 1, nivel: 3, cuando: serverTimestamp(), ...o });
const aldea = (uid: string, o = {}) => ({ nombre: [1, 2], nivel: 3, encanto: 10, mapa: '{}', codigo: uid.slice(0, 8).toUpperCase(), cuando: serverTimestamp(), ...o });
const regalo = (de: string, o = {}) => ({ dia: hoy(), de, nombre: [1, 2], cuando: serverTimestamp(), ...o });

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('reglas de Firestore', () => {
  beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-barro', firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') } }); });
  afterAll(() => env?.cleanup());
  beforeEach(() => env.clearFirestore());

  describe('partidas', () => {
    it('cada quien guarda y lee solo la suya', async () => {
      await assertSucceeds(setDoc(doc(como(ANA), 'partidas', ANA), partida()));
      await assertSucceeds(getDoc(doc(como(ANA), 'partidas', ANA)));
      await assertFails(getDoc(doc(como(BETO), 'partidas', ANA)));
      await assertFails(getDoc(doc(como(), 'partidas', ANA)));
      await assertFails(setDoc(doc(como(BETO), 'partidas', ANA), partida()));
      await assertFails(deleteDoc(doc(como(BETO), 'partidas', ANA)));
      await assertFails(getDocs(query(collection(como(ANA), 'partidas'), limit(5))));
    });
    it('un teléfono atrasado no pisa una copia más nueva', async () => {
      const mia = doc(como(ANA), 'partidas', ANA);
      await assertSucceeds(setDoc(mia, partida()));
      await assertSucceeds(setDoc(mia, partida({ rev: 2 })));
      await assertFails(setDoc(mia, partida({ rev: 2 })));
      await assertFails(setDoc(mia, partida({ rev: 9 })));
      await assertSucceeds(setDoc(mia, partida({ rev: 3 })));
    });
    it('rechaza datos con otra forma', async () => {
      const mia = doc(como(ANA), 'partidas', ANA);
      for (const mal of [{ datos: 5 }, { datos: '' }, { datos: 'x'.repeat(250001) }, { nivel: 0 }, { nivel: 'alto' }, { extra: 1 }, { cuando: new Date(0) }]) await assertFails(setDoc(mia, partida(mal)));
    });
    it('se puede borrar la propia', async () => {
      await assertSucceeds(setDoc(doc(como(ANA), 'partidas', ANA), partida()));
      await assertSucceeds(deleteDoc(doc(como(ANA), 'partidas', ANA)));
    });
  });

  describe('aldeas', () => {
    it('con sesión se ven todas, pero cada quien cambia solo la suya', async () => {
      await assertSucceeds(setDoc(doc(como(ANA), 'aldeas', ANA), aldea(ANA)));
      await assertSucceeds(getDoc(doc(como(BETO), 'aldeas', ANA)));
      await assertSucceeds(getDocs(query(collection(como(BETO), 'aldeas'), limit(20))));
      await assertFails(getDocs(collection(como(BETO), 'aldeas')));
      await assertFails(getDocs(query(collection(como(BETO), 'aldeas'), limit(200))));
      await assertFails(getDoc(doc(como(), 'aldeas', ANA)));
      await assertFails(updateDoc(doc(como(BETO), 'aldeas', ANA), { encanto: 0, cuando: serverTimestamp() }));
      await assertFails(deleteDoc(doc(como(BETO), 'aldeas', ANA)));
    });
    it('no deja usar el código de otra persona ni textos libres', async () => {
      const mia = doc(como(ANA), 'aldeas', ANA);
      for (const mal of [{ codigo: BETO.slice(0, 8).toUpperCase() }, { nombre: ['hola', 2] }, { nombre: [1, 2, 3] }, { nombre: 'texto' }, { encanto: 999999 }, { nivel: -1 }, { mapa: 'x'.repeat(60001) }, { nota: 'hola' }]) await assertFails(setDoc(mia, aldea(ANA, mal)));
    });
  });

  describe('regalos', () => {
    beforeEach(() => setDoc(doc(como(ANA), 'aldeas', ANA), aldea(ANA)));
    const de = (quien: string, id = `${hoy()}_${quien}`, db = como(quien)) => doc(db, 'aldeas', ANA, 'regalos', id);
    it('uno por vecino y por día, y solo quien lo recibe lo ve', async () => {
      await assertSucceeds(setDoc(de(BETO), regalo(BETO)));
      await assertFails(setDoc(de(BETO), regalo(BETO)));
      await assertSucceeds(getDocs(query(collection(como(ANA), 'aldeas', ANA, 'regalos'), limit(30))));
      await assertFails(getDocs(query(collection(como(BETO), 'aldeas', ANA, 'regalos'), limit(30))));
      await assertFails(deleteDoc(de(BETO)));
      await assertSucceeds(deleteDoc(de(BETO, undefined, como(ANA))));
    });
    it('nadie se regala a sí mismo, ni en nombre de otro, ni con otra fecha', async () => {
      await assertFails(setDoc(de(ANA), regalo(ANA)));
      await assertFails(setDoc(de(BETO), regalo(ANA)));
      await assertFails(setDoc(de(BETO, 'cualquiera'), regalo(BETO)));
      await assertFails(setDoc(de(BETO, `${hoy() - 9}_${BETO}`), regalo(BETO, { dia: hoy() - 9 })));
      await assertFails(setDoc(de(BETO), regalo(BETO, { nombre: ['insulto', 1] })));
      await assertFails(setDoc(doc(como(BETO), 'aldeas', 'noexiste', 'regalos', `${hoy()}_${BETO}`), regalo(BETO)));
    });
  });

  describe('nombres únicos', () => {
    const nombre = (uid: string, n: string, o = {}) => ({ uid, nombre: n, cuando: serverTimestamp(), ...o });
    const de = (quien: string | undefined, clave: string) => doc(como(quien), 'nombres', clave);
    it('es de quien llega primero, y nadie más lo puede tomar ni borrar', async () => {
      await assertSucceeds(setDoc(de(ANA, 'lospibes10'), nombre(ANA, 'Los Pibes 10')));
      await assertFails(setDoc(de(BETO, 'lospibes10'), nombre(BETO, 'los pibes 10')));
      await assertFails(updateDoc(de(BETO, 'lospibes10'), { uid: BETO, cuando: serverTimestamp() }));
      await assertFails(deleteDoc(de(BETO, 'lospibes10')));
      await assertSucceeds(getDoc(de(BETO, 'lospibes10')));
      await assertFails(getDoc(de(undefined, 'lospibes10')));
      await assertFails(setDoc(de(undefined, 'otro'), nombre(ANA, 'Otro')));
      await assertFails(setDoc(de(BETO, 'otro'), nombre(ANA, 'Otro')));
    });
    it('para cambiarlo se suelta el viejo y se toma el nuevo, todo junto', async () => {
      const db = como(ANA), b = writeBatch(db);
      await assertSucceeds(setDoc(doc(db, 'nombres', 'uno1'), nombre(ANA, 'Uno 1')));
      b.delete(doc(db, 'nombres', 'uno1'));
      b.set(doc(db, 'nombres', 'dos2'), nombre(ANA, 'Dos 2'));
      await assertSucceeds(b.commit());
      await assertSucceeds(setDoc(de(BETO, 'uno1'), nombre(BETO, 'UNO1')));
      await assertSucceeds(setDoc(de(ANA, 'dos2'), nombre(ANA, 'DOS 2')));
      await assertFails(setDoc(de(ANA, 'dos2'), nombre(BETO, 'DOS 2')));
    });
    it('el documento tiene que llamarse como el nombre, sin tildes ni espacios', async () => {
      for (const n of ['Ñandú Veloz', 'ÁÉÍÓÚÜÑ', 'Río 7', 'Los Pibes', 'abc']) await assertSucceeds(setDoc(de(ANA, claveNombre(n)), nombre(ANA, n)));
      for (const [clave, n] of [['lospibe', 'Los Pibes'], ['LosPibes', 'LosPibes'], ['ab', 'ab'], ['nombremuylargode17', 'NombreMuyLargoDe17'], ['a-b-c', 'a-b-c'], ['abc', 'a_b_c'], ['abc', 'a<b>c'], ['hola', 'h😀ola']]) await assertFails(setDoc(de(BETO, clave), nombre(BETO, n)));
      for (const mal of [{ nombre: 5 }, { nombre: ['Beto'] }, { cuando: new Date(0) }, { extra: 1 }]) await assertFails(setDoc(de(BETO, 'beto'), nombre(BETO, 'Beto', mal)));
    });
    it('se busca el nombre de hasta treinta personas a la vez', async () => {
      await setDoc(de(ANA, 'anita'), nombre(ANA, 'Anita'));
      const todos = collection(como(BETO), 'nombres');
      await assertSucceeds(getDocs(query(todos, where('uid', 'in', [ANA, BETO]), limit(30))));
      await assertFails(getDocs(query(todos, where('uid', 'in', [ANA, BETO]))));
      await assertFails(getDocs(query(todos, limit(500))));
      await assertFails(getDocs(query(collection(como(), 'nombres'), limit(5))));
    });
  });

  describe('avisos de amistad', () => {
    const de = (quien: string, para = ANA, id = quien) => doc(como(quien), 'aldeas', para, 'pedidos', id);
    beforeEach(() => setDoc(doc(como(ANA), 'aldeas', ANA), aldea(ANA)));
    it('uno por persona, y solo quien lo recibe lo ve', async () => {
      await assertSucceeds(setDoc(de(BETO), { cuando: serverTimestamp() }));
      await assertFails(setDoc(de(BETO), { cuando: serverTimestamp() }));
      await assertSucceeds(getDocs(query(collection(como(ANA), 'aldeas', ANA, 'pedidos'), limit(30))));
      await assertFails(getDocs(query(collection(como(BETO), 'aldeas', ANA, 'pedidos'), limit(30))));
      await assertSucceeds(deleteDoc(doc(como(ANA), 'aldeas', ANA, 'pedidos', BETO)));
    });
    it('nadie avisa en nombre de otro, ni a sí mismo, ni a una aldea que no existe, ni con textos', async () => {
      await assertFails(setDoc(de(BETO, ANA, 'otra-persona'), { cuando: serverTimestamp() }));
      await assertFails(setDoc(de(ANA), { cuando: serverTimestamp() }));
      await assertFails(setDoc(de(BETO, 'noexiste'), { cuando: serverTimestamp() }));
      await assertFails(setDoc(de(BETO), { cuando: serverTimestamp(), texto: 'hola' }));
      await assertFails(setDoc(de(BETO), { cuando: new Date(0) }));
      await assertFails(setDoc(de(BETO), {}));
    });
  });

  it('lo demás está cerrado', async () => {
    await assertFails(setDoc(doc(como(ANA), 'otra', 'cosa'), { a: 1 }));
    await assertFails(getDoc(doc(como(ANA), 'otra', 'cosa')));
  });
});

describe.skipIf(!process.env.FIREBASE_DATABASE_EMULATOR_HOST)('reglas de las salas de duelo', () => {
  const CARLA = 'CarlaUid34567890abcdefghijkl', AHORA = { '.sv': 'timestamp' };
  let env2: RulesTestEnvironment;
  const db = (uid?: string) => (uid ? env2.authenticatedContext(uid) : env2.unauthenticatedContext()).database();
  const quien = (uid: string, o = {}) => ({ uid, nombre: [1, 2], nivel: 3, ...o });
  const sala = (uid: string, o = {}) => ({ v: 1, semilla: 4000000000, cuando: AHORA, a: quien(uid), ...o });
  const escribe = (uid: string | undefined, ruta: string, v: unknown) => db(uid).ref(ruta).set(v) as Promise<void>;
  /** Una sala con Ana y Beto adentro. */
  const armada = async () => { await escribe(ANA, 'salas/ABCDE', sala(ANA)); await escribe(BETO, 'salas/ABCDE/b', quien(BETO)); };
  const vieja = (ruta: string, v: unknown) => env2.withSecurityRulesDisabled(async (c) => { await c.database().ref(ruta).set(v); });

  beforeAll(async () => { env2 = await initializeTestEnvironment({ projectId: 'demo-barro', database: { rules: readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8') } }); });
  afterAll(() => env2?.cleanup());
  beforeEach(() => env2.clearDatabase());

  it('cada quien abre salas a su nombre, vacías y con la forma justa', async () => {
    await assertSucceeds(escribe(ANA, 'salas/ABCDE', sala(ANA)));
    await assertFails(escribe(ANA, 'salas/ABCDE', sala(ANA)));
    await assertFails(escribe(BETO, 'salas/ABCDE', sala(BETO)));
    await assertFails(escribe(undefined, 'salas/FGHJK', sala(ANA)));
    await assertFails(escribe(BETO, 'salas/FGHJK', sala(ANA)));
    for (const id of ['abcde', 'ABC', 'ABCDEFGHJK', 'AB-DE']) await assertFails(escribe(ANA, `salas/${id}`, sala(ANA)));
    for (const mal of [{ v: 'x' }, { semilla: -1 }, { semilla: 5e9 }, { cuando: 5 }, { a: null }, { a: quien(ANA, { nombre: ['insulto', 1] }) }, { a: quien(ANA, { nombre: [1] }) }, { a: quien(ANA, { nivel: 0 }) }, { a: quien(ANA, { extra: 'x' }) }, { extra: 1 }, { b: quien(BETO) }, { fin: 0 }, { m: { 0: { 1: 'x' } } }]) await assertFails(escribe(ANA, 'salas/FGHJK', sala(ANA, mal)));
  });
  it('entra una sola persona, y nadie la puede echar', async () => {
    await escribe(ANA, 'salas/ABCDE', sala(ANA));
    await assertFails(escribe(ANA, 'salas/ABCDE/b', quien(ANA)));
    await assertFails(escribe(BETO, 'salas/ABCDE/b', quien(CARLA)));
    await assertFails(escribe(undefined, 'salas/ABCDE/b', quien(BETO)));
    await assertSucceeds(escribe(BETO, 'salas/ABCDE/b', quien(BETO)));
    await assertFails(escribe(CARLA, 'salas/ABCDE/b', quien(CARLA)));
    await assertFails(escribe(ANA, 'salas/ABCDE/b', null));
    await assertFails(escribe(CARLA, 'salas/ABCDE', null));
    await assertFails(escribe(BETO, 'salas/NADIE/b', quien(BETO)));
    await assertFails(escribe(ANA, 'salas/ABCDE/semilla', 7));
  });
  it('con dos adentro nadie más mira, y no se pueden listar', async () => {
    await escribe(ANA, 'salas/ABCDE', sala(ANA));
    await assertSucceeds(db(CARLA).ref('salas/ABCDE').get());
    await assertFails(db().ref('salas/ABCDE').get());
    await escribe(BETO, 'salas/ABCDE/b', quien(BETO));
    await assertSucceeds(db(ANA).ref('salas/ABCDE').get());
    await assertSucceeds(db(BETO).ref('salas/ABCDE/m/0').get());
    await assertFails(db(CARLA).ref('salas/ABCDE').get());
    await assertFails(db(ANA).ref('salas').get());
    await assertFails(db(ANA).ref('/').get());
  });
  it('cada quien escribe solo sus turnos', async () => {
    await escribe(ANA, 'salas/ABCDE', sala(ANA));
    await assertFails(escribe(ANA, 'salas/ABCDE/m/0/3', '[3,0,0,0]'));
    await escribe(BETO, 'salas/ABCDE/b', quien(BETO));
    await assertSucceeds(escribe(ANA, 'salas/ABCDE/m/0/3', '[3,0,0,0]'));
    await assertSucceeds(escribe(BETO, 'salas/ABCDE/m/1/31', '[31,0,0,0]'));
    await assertSucceeds(escribe(ANA, 'salas/ABCDE/m/0/3', '[35,0,0,0]'));
    await assertFails(escribe(ANA, 'salas/ABCDE/m/1/3', '[3,0,0,0]'));
    await assertFails(escribe(BETO, 'salas/ABCDE/m/0/3', '[3,0,0,0]'));
    await assertFails(escribe(CARLA, 'salas/ABCDE/m/0/3', '[3,0,0,0]'));
    for (const [ruta, v] of [['m/0/32', 'x'], ['m/0/a', 'x'], ['m/0/3', 5], ['m/0/3', { a: 1 }], ['m/0/3', 'x'.repeat(6000)], ['m/2/3', 'x']] as const) await assertFails(escribe(ANA, `salas/ABCDE/${ruta}`, v));
  });
  it('avisar que se fue y cómo terminó: solo quienes juegan, y el final se dice una vez', async () => {
    await armada();
    await assertSucceeds(escribe(BETO, 'salas/ABCDE/ida/1', AHORA));
    await assertSucceeds(escribe(BETO, 'salas/ABCDE/ida/1', null));
    await assertFails(escribe(BETO, 'salas/ABCDE/ida/0', AHORA));
    await assertFails(escribe(BETO, 'salas/ABCDE/ida/1', 5));
    await assertFails(escribe(CARLA, 'salas/ABCDE/fin', 0));
    await assertFails(escribe(ANA, 'salas/ABCDE/fin', 3));
    await assertSucceeds(escribe(ANA, 'salas/ABCDE/fin', 0));
    await assertFails(escribe(BETO, 'salas/ABCDE/fin', 1));
    await assertSucceeds(escribe(BETO, 'salas/ABCDE', null));
    await assertFails(escribe(ANA, 'salas/ABCDE/m/0/3', '[3,0,0,0]'));
    await assertFails(escribe(ANA, 'salas/ABCDE/ida/0', AHORA));
  });
  it('las salas olvidadas se pueden limpiar o volver a usar', async () => {
    const olvidada = { ...sala(ANA), cuando: Date.now() - 3 * 3600_000 };
    await vieja('salas/ABCDE', olvidada);
    await assertSucceeds(escribe(CARLA, 'salas/ABCDE', null));
    await vieja('salas/ABCDE', olvidada);
    await assertSucceeds(escribe(CARLA, 'salas/ABCDE', sala(CARLA)));
  });
  it('el lugar de espera se toma si está libre o viejo, y se lo lleva quien llega', async () => {
    const lugar = (uid: string, o = {}) => ({ sala: 'ABCDEFGHJ', uid, cuando: AHORA, ...o });
    await assertSucceeds(escribe(ANA, 'espera/v1', lugar(ANA)));
    await assertSucceeds(escribe(ANA, 'espera/v1', lugar(ANA)));
    await assertFails(escribe(BETO, 'espera/v1', lugar(BETO)));
    await assertFails(escribe(BETO, 'espera/v1', lugar(ANA)));
    await assertSucceeds(db(BETO).ref('espera/v1').get());
    await assertFails(db().ref('espera/v1').get());
    await assertFails(escribe(undefined, 'espera/v1', null));
    await assertSucceeds(escribe(BETO, 'espera/v1', null));
    await vieja('espera/v1', { ...lugar(ANA), cuando: Date.now() - 41_000 });
    await assertSucceeds(escribe(BETO, 'espera/v1', lugar(BETO)));
    for (const mal of [{ sala: 'corto' }, { sala: 5 }, { cuando: 5 }, { extra: 1 }]) await assertFails(escribe(BETO, 'espera/v1', lugar(BETO, mal)));
    await assertFails(escribe(BETO, 'espera/otra', lugar(BETO)));
  });
  it('lo demás está cerrado', async () => {
    await assertFails(escribe(ANA, 'otra/cosa', 1));
    await assertFails(db(ANA).ref('otra/cosa').get());
  });
});
