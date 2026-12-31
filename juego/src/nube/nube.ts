import { app, avisar } from '../app';
import { sanear } from '../nucleo/juego';
import type { Estado } from '../nucleo/tipos';
import { Emisor } from '../nucleo/util';
import { empacar } from './aldea_publica';
import { FIREBASE } from './config';
import { decidir, type Marca } from './decidir';
import type { Copia, Regalo, Vecino } from './firebase';
import type { Ficha } from './sala';

export type Situacion = 'apagada' | 'conectando' | 'sin_red' | 'fuera' | 'anonima' | 'cuenta';
type Fb = typeof import('./firebase');

const CLAVE = 'barro-y-brasa:nube';
const CADA = 120_000;
/** Con tres encargos hechos ya hay algo que valga la pena cuidar. */
const empezada = () => app.juego.e.encargos.length >= 3;

const MENSAJES: Record<string, string> = {
  'auth/email-already-in-use': 'Ese correo ya tiene una cuenta. Usa «Ya tengo cuenta».',
  'auth/credential-already-in-use': 'Ese correo ya tiene una cuenta. Usa «Ya tengo cuenta».',
  'auth/invalid-email': 'Revisa el correo: no parece completo.',
  'auth/missing-email': 'Escribe tu correo.',
  'auth/missing-password': 'Escribe tu clave.',
  'auth/weak-password': 'La clave es muy corta. Usa al menos 8 letras o números.',
  'auth/invalid-credential': 'El correo o la clave no coinciden.',
  'auth/wrong-password': 'El correo o la clave no coinciden.',
  'auth/user-not-found': 'El correo o la clave no coinciden.',
  'auth/too-many-requests': 'Demasiados intentos seguidos. Espera unos minutos.',
  'auth/network-request-failed': 'No hay conexión. Prueba otra vez en un rato.',
  'auth/operation-not-allowed': 'Este acceso todavía no está activado en Firebase.',
  'permission-denied': 'La nube no aceptó los datos. Revisa las reglas de Firestore.',
  PERMISSION_DENIED: 'La nube no dejó abrir la sala. Revisa las reglas de Realtime Database.',
  'sala/no_existe': 'No hay ninguna partida esperando con ese código.',
  'sala/llena': 'Esa partida ya empezó con otra persona.',
  'sala/propia': 'Ese código es el tuyo: pásaselo a la otra persona.',
  'sala/version': 'Uno de los dos tiene una versión vieja del juego. Actualícenlo y prueben otra vez.',
  'sala/sin_red': 'No hay conexión. Prueba otra vez en un rato.',
};
const codigo = (e: unknown) => String((e as { code?: string })?.code ?? '');
export const mensaje = (e: unknown) => MENSAJES[codigo(e)] ?? 'No se pudo conectar. Prueba otra vez en un rato.';

/** Cuentas, copia de la partida y vecinos. El juego nunca espera a la nube: si falta, sigue igual. */
class Nube {
  readonly avisos = new Emisor<{ cambio: void }>();
  situacion: Situacion = FIREBASE.projectId || import.meta.env.VITE_EMULADOR ? 'conectando' : 'apagada';
  correo: string | null = null;
  uid: string | null = null;
  /** momento de la última copia */
  ultima = 0;
  regalos: Regalo[] = [];
  private fb: Fb | null = null;
  private marca: Marca | null = null;
  private cambios = 0;
  private ocupada = 0;
  private enlace: Promise<void> | null = null;
  private cola: Promise<unknown> = Promise.resolve();
  private aldeaSubida = '';
  private bellas: { t: number; l: Vecino[] } = { t: 0, l: [] };
  private usar: (e: Estado) => void = () => {};
  private preguntar: (c: Copia) => Promise<'nube' | 'telefono'> = async () => 'telefono';

  get hay(): boolean { return this.situacion !== 'apagada'; }
  /** ¿Está preparada la nube para jugar contra otra persona? */
  get haySalas(): boolean { return this.hay && Boolean(FIREBASE.databaseURL || import.meta.env.VITE_EMULADOR); }
  get lista(): boolean { return this.situacion === 'anonima' || this.situacion === 'cuenta'; }
  get codigo(): string | null { return this.uid && this.fb ? this.fb.codigoDe(this.uid) : null; }

  private pon(s: Situacion): void {
    this.situacion = s;
    this.avisos.emitir('cambio', undefined);
  }

  private guardarMarca(): void {
    try { if (this.marca) localStorage.setItem(CLAVE, JSON.stringify(this.marca)); else localStorage.removeItem(CLAVE); } catch { /* sin espacio */ }
  }

  async iniciar(o: { usar: (e: Estado) => void; preguntar: (c: Copia) => Promise<'nube' | 'telefono'> }): Promise<void> {
    if (!this.hay) return;
    this.usar = o.usar;
    this.preguntar = o.preguntar;
    try { this.marca = JSON.parse(localStorage.getItem(CLAVE) ?? 'null'); } catch { this.marca = null; }
    setInterval(() => void this.turno(), 20_000);
    addEventListener('online', () => void this.turno());
    await this.conectar();
  }

  /** La partida cambió: habrá que copiarla. */
  cambio(): void {
    this.cambios++;
    if (this.marca && !this.marca.sucia) { this.marca.sucia = true; this.guardarMarca(); }
  }

  private async conectar(): Promise<void> {
    if (this.fb) return;
    try { await this.enlazar(); await this.turno(true); } catch { this.pon('sin_red'); }
  }

  /** Carga Firebase y recupera la sesión. Si ya se está haciendo, espera lo mismo. */
  private enlazar(): Promise<void> {
    return this.enlace ??= (async () => {
      const fb = await import('./firebase');
      const ve = () => { const u = fb.usuario(); this.uid = u?.uid ?? null; this.correo = u?.email ?? null; this.pon(u ? (u.isAnonymous ? 'anonima' : 'cuenta') : 'fuera'); };
      await fb.conectar(ve);
      this.fb = fb;
      ve();
    })().finally(() => { this.enlace = null; });
  }

  private async turno(primera = false): Promise<void> {
    if (!navigator.onLine || this.ocupada) return;
    if (!this.fb) { await this.conectar(); return; }
    try {
      if (this.situacion === 'fuera' && empezada()) { await this.fb.entrarAnonimo(); this.uid = this.fb.usuario()!.uid; await this.sincronizar(); return; }
      if (!this.lista) return;
      if (primera || this.marca?.uid !== this.uid) await this.sincronizar();
      else if (this.marca?.sucia && Date.now() - this.ultima > CADA) await this.subir();
    } catch { /* se vuelve a probar en el próximo turno */ }
  }

  /** Una operación con la nube a la vez: las demás esperan su lugar. */
  private solo(fn: () => Promise<void>): Promise<void> {
    this.ocupada++;
    const p = this.cola.then(fn).finally(() => { this.ocupada--; this.avisos.emitir('cambio', undefined); });
    this.cola = p.catch(() => {});
    return p;
  }

  /** Compara la copia con este teléfono y deja las dos iguales. */
  sincronizar(): Promise<void> { return this.solo(() => this.comparar()); }

  private async comparar(): Promise<void> {
    const fb = this.fb!, uid = this.uid!;
    const c = await fb.bajar();
    const d = decidir(this.marca, uid, c?.rev ?? null, empezada());
    if (c) this.ultima = c.cuando;
    if (d === 'bajar') this.aplicar(c!);
    else if (d === 'preguntar' && (await this.preguntar(c!)) === 'nube') this.aplicar(c!);
    else if (d === 'subir' || d === 'preguntar') { this.marca = { uid, rev: c?.rev ?? 0, sucia: true }; this.guardarMarca(); await this.enviar(); }
    else if (!this.marca || this.marca.uid !== uid) { this.marca = { uid, rev: 0, sucia: false }; this.guardarMarca(); }
    this.regalos = await fb.regalos();
  }

  private aplicar(c: Copia): void {
    let e: Estado | null = null;
    try { e = sanear(JSON.parse(c.datos)); } catch { /* ilegible */ }
    if (!e) { avisar('La copia de la nube no se pudo leer. Sigues con la de este teléfono.', 'mal'); return; }
    this.marca = { uid: this.uid!, rev: c.rev, sucia: false };
    this.guardarMarca();
    this.usar(e);
  }

  /** Copia ahora, si hay algo nuevo. */
  async subir(): Promise<void> {
    if (!this.fb || !this.lista) return;
    await this.solo(async () => {
      if (!this.marca?.sucia) return;
      try { await this.enviar(); } catch (e) {
        // otro teléfono copió antes: hay que comparar otra vez
        if (codigo(e) !== 'permission-denied') throw e;
        await this.comparar();
      }
    });
  }

  private async enviar(): Promise<void> {
    const j = app.juego, m = this.marca!, antes = this.cambios, rev = m.rev + 1, nivel = Math.min(500, j.nivel);
    const mapa = j.nivel >= 2 ? empacar(j) : '';
    const firma = `${mapa}|${j.e.nombre}|${nivel}`;
    const a = mapa && firma !== this.aldeaSubida ? { nombre: j.e.nombre, nivel, encanto: Math.min(5000, Math.round(j.encanto())), mapa } : null;
    await this.fb!.subir({ datos: JSON.stringify(j.e), rev, nivel }, a);
    if (a) this.aldeaSubida = firma;
    m.rev = rev;
    m.sucia = this.cambios !== antes;
    this.ultima = Date.now();
    this.guardarMarca();
  }

  /** Al salir del juego: copia lo pendiente sin esperar. */
  despedida(): void {
    if (this.marca?.sucia && Date.now() - this.ultima > 15_000) void this.subir().catch(() => {});
  }

  // ------------------------------------------------------------ cuenta

  async crearCuenta(correo: string, clave: string): Promise<void> {
    if (!this.fb) throw Object.assign(new Error(), { code: 'auth/network-request-failed' });
    if (!this.fb.usuario()) await this.fb.entrarAnonimo();
    const { user } = await this.fb.crearCuenta(correo, clave);
    this.uid = user.uid;
    this.correo = user.email;
    this.pon('cuenta');
    await this.sincronizar();
  }

  async entrar(correo: string, clave: string): Promise<void> {
    if (!this.fb) throw Object.assign(new Error(), { code: 'auth/network-request-failed' });
    await this.fb.entrar(correo, clave);
    const u = this.fb.usuario()!;
    this.uid = u.uid;
    this.correo = u.email;
    this.aldeaSubida = '';
    this.pon('cuenta');
    await this.sincronizar();
  }

  recuperar(correo: string): Promise<void> {
    if (!this.fb) throw Object.assign(new Error(), { code: 'auth/network-request-failed' });
    return this.fb.recuperar(correo);
  }

  /** Cierra la sesión. La partida queda copiada en la cuenta y este teléfono empieza de cero. */
  async salir(): Promise<void> {
    if (this.marca?.sucia) await this.subir();
    await this.fb!.salir();
    this.olvidar();
  }

  async borrarCuenta(clave?: string): Promise<void> {
    await this.fb!.borrarCuenta(clave);
    this.olvidar();
  }

  private olvidar(): void {
    this.marca = null;
    this.uid = this.correo = null;
    this.aldeaSubida = '';
    this.regalos = [];
    this.guardarMarca();
    this.pon('fuera');
  }

  // ------------------------------------------------------------ duelos en línea

  /** Carga las salas y entra sin pedir cuenta, si todavía no había entrado. */
  async salas(): Promise<{ sala: typeof import('./sala'); yo: Ficha }> {
    const sinRed = () => { throw Object.assign(new Error(), { code: 'sala/sin_red' }); };
    if (!this.fb) await this.enlazar().catch(sinRed);
    const fb = this.fb!;
    if (!fb.usuario()) await fb.entrarAnonimo();
    const sala = await import('./sala').catch(sinRed);
    return { sala, yo: { uid: fb.usuario()!.uid, nombre: app.juego.e.nombre, nivel: Math.max(1, Math.min(500, app.juego.nivel)) } };
  }

  // ------------------------------------------------------------ vecinos

  async masBellas(): Promise<Vecino[]> {
    if (Date.now() - this.bellas.t > 300_000) this.bellas = { t: Date.now(), l: await this.fb!.masBellas() };
    return this.bellas.l.filter((v) => v.uid !== this.uid);
  }

  amigos = async (): Promise<Vecino[]> => this.fb!.porUid(app.juego.e.amigos.map((a) => a.uid));
  buscar = async (c: string): Promise<Vecino | null> => this.fb!.porCodigo(c.trim().toUpperCase());

  async dejarRegalo(uid: string): Promise<boolean> {
    try { await this.fb!.dejarRegalo(uid, app.juego.e.nombre); return true; } catch { return false; }
  }

  async recogerRegalos(): Promise<number> {
    const l = this.regalos;
    this.regalos = [];
    await this.fb!.guardarRegalos(l);
    this.avisos.emitir('cambio', undefined);
    return l.length;
  }
}

export const nube = new Nube();
