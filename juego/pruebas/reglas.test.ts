/** Reglas de seguridad contra el emulador de Firestore: npm run reglas */
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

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

  it('lo demás está cerrado', async () => {
    await assertFails(setDoc(doc(como(ANA), 'otra', 'cosa'), { a: 1 }));
    await assertFails(getDoc(doc(como(ANA), 'otra', 'cosa')));
  });
});
