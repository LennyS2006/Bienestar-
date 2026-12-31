import { app, avisar } from '../app';
import { claveNombre, comoSeLlama, nombreAldea, prolijo } from '../datos/nombres';
import { sanear } from '../nucleo/juego';
import type { Amigo, Estado, NombreAldea } from '../nucleo/tipos';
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
  'nombre/tomado': 'Ese nombre ya lo tiene otra aldea. Prueba con otro.',
  'nombre/tildes': 'Ese nombre no pasó. Prueba sin tildes ni «ñ».',
  'nombre/cerrado': 'Los nombres únicos todavía no están activados en la nube.',
  PERMISSION_DENIED: 'La nube no dejó abrir la sala. Revisa las reglas de Realtime Database.',
  'sala/no_existe': 'No hay ninguna partida esperando con ese código.',
  'sala/llena': 'Esa partida ya empezó con otra persona.',
  'sala/propia': 'Ese código es el tuyo: pásaselo a la otra persona.',
  'sala/version': 'Uno de los dos tiene una versión vieja del juego. Actualícenlo y prueben otra vez.',
  'sala/sin_red': 'No hay conexión. Prueba otra vez en un rato.',
};
const codigo = (e: unknown) => String((e as { code?: string })?.code ?? '');
/** Las reglas publicadas en Firebase son de antes de los nombres únicos. */
const cerrado = (e: unknown) => ['permission-denied', 'nombre/cerrado'].includes(codigo(e));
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
  /** quiénes te agregaron y todavía no son tus amigos */
  pedidos: Vecino[] = [];
  /** la nube todavía no acepta nombres únicos */
  sinNombres = false;
  /** esta cuenta todavía no eligió ninguno */
  faltaNombre = false;
  /** a quiénes se les contestó el aviso: puede tardar un momento en borrarse */
  private contestados = new Set<string>();
  /** nombres únicos ya vistos; vacío si esa persona no eligió ninguno */
  private apodos = new Map<string, string>();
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
  /** El nombre único de esta aldea, si ya se eligió. */
  get apodo(): string { return this.marca?.apodo ?? ''; }
  /** El que se pidió y todavía no se pudo reservar. */
  get pedido(): string { return this.marca?.quiere ?? ''; }
  /** Cómo se llama esta aldea. */
  get nombre(): string { return this.apodo || nombreAldea(app.juego.e.nombre); }
  /** ¿Conviene ofrecer una cuenta al empezar? No, si ya hay una, si falta internet o si todavía no se sabe. */
  get pideCuenta(): boolean { return navigator.onLine && (this.situacion === 'fuera' || this.situacion === 'anonima'); }

  private pon(s: Situacion): void {
    this.situacion = s;
    this.avisos.emitir('cambio', undefined);
  }

  private guardarMarca(): void {
    try { if (this.marca) localStorage.setItem(CLAVE, JSON.stringify(this.marca)); else localStorage.removeItem(CLAVE); } catch { /* sin espacio */ }
  }

  /** Mira si en este teléfono ya se entró con una cuenta. No necesita internet, y si ya se sabe que sí, no espera nada. */
  async mirar(): Promise<void> {
    if (!this.hay) return;
    try { this.marca = JSON.parse(localStorage.getItem(CLAVE) ?? 'null'); } catch { this.marca = null; }
    const p = this.enlazar().catch(() => this.pon('sin_red'));
    if (!this.marca?.cuenta) await p;
  }

  /** Empieza a cuidar la partida. Se llama una vez, después de `mirar` y con la aldea ya a la vista. */
  async iniciar(o: { usar: (e: Estado) => void; preguntar: (c: Copia) => Promise<'nube' | 'telefono'> }): Promise<void> {
    if (!this.hay) return;
    this.usar = o.usar;
    this.preguntar = o.preguntar;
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
    try { await this.enlazar(); await this.turno(true); } catch { this.pon('sin_red'); }
  }

  /** Carga Firebase y recupera la sesión. Si ya se está haciendo, espera lo mismo. */
  private async enlazar(): Promise<void> {
    if (this.fb) return;
    await (this.enlace ??= (async () => {
      const fb = await import('./firebase');
      const ve = () => {
        const u = fb.usuario(), s = u ? (u.isAnonymous ? 'anonima' : 'cuenta') : 'fuera';
        this.uid = u?.uid ?? null;
        this.correo = u?.email ?? null;
        if (this.marca && Boolean(this.marca.cuenta) !== (s === 'cuenta')) { this.marca.cuenta = s === 'cuenta'; this.guardarMarca(); }
        this.pon(s);
      };
      await fb.conectar(ve);
      this.fb = fb;
      ve();
    })().finally(() => { this.enlace = null; }));
  }

  /** Firebase ya cargado, o el aviso de que no hay conexión. */
  private async conFb(): Promise<Fb> {
    await this.enlazar().catch(() => { throw Object.assign(new Error(), { code: 'auth/network-request-failed' }); });
    return this.fb!;
  }

  private async turno(primera = false): Promise<void> {
    if (!navigator.onLine || this.ocupada) return;
    if (!this.fb) { await this.conectar(); return; }
    try {
      if (this.situacion === 'fuera' && empezada()) { await this.fb.entrarAnonimo(); this.uid = this.fb.usuario()!.uid; await this.sincronizar(); return; }
      if (!this.lista) return;
      if (primera || this.marca?.uid !== this.uid) await this.sincronizar();
      else if (this.marca?.sucia && Date.now() - this.ultima > CADA) await this.subir();
      else if (this.marca?.quiere && !this.sinNombres) await this.solo(() => this.verNombre());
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

  /** Marca nueva para quien está jugando. Lo que ya se sabía de esa persona se conserva. */
  private marcar(rev: number, sucia: boolean): void {
    const uid = this.uid!, { apodo, quiere } = this.marca?.uid === uid ? this.marca : ({} as Partial<Marca>);
    this.marca = { uid, rev, sucia, cuenta: this.situacion === 'cuenta', apodo, quiere };
    this.guardarMarca();
  }

  private async comparar(): Promise<void> {
    const fb = this.fb!, uid = this.uid!;
    const c = await fb.bajar();
    const d = decidir(this.marca, uid, c?.rev ?? null, empezada());
    if (c) this.ultima = c.cuando;
    if (d === 'bajar') this.aplicar(c!);
    else if (d === 'preguntar' && (await this.preguntar(c!)) === 'nube') this.aplicar(c!);
    else if (d === 'subir' || d === 'preguntar') { this.marcar(c?.rev ?? 0, true); await this.enviar(); }
    else if (!this.marca || this.marca.uid !== uid) this.marcar(0, false);
    await this.verNombre();
    await this.novedades();
  }

  /** Mira cuál es el nombre único de esta cuenta y, si pidió uno que todavía no se reservó, lo reserva. */
  private async verNombre(): Promise<void> {
    const fb = this.fb!, m = this.marca;
    if (this.situacion !== 'cuenta' || !m) return;
    let sabe = true;
    try {
      const suyo = (await fb.nombresDe([m.uid])).get(m.uid);
      this.sinNombres = false;
      if (suyo) { m.apodo = suyo; delete m.quiere; } else {
        delete m.apodo;
        if (m.quiere) { const n = m.quiere; await fb.tomarNombre(n, claveNombre(n)); m.apodo = n; delete m.quiere; this.cambio(); }
      }
    } catch (e) {
      sabe = ['nombre/tomado', 'nombre/tildes'].includes(codigo(e));
      if (sabe) { avisar(`«${m.quiere}» ${codigo(e) === 'nombre/tomado' ? 'ya lo tiene otra aldea' : 'no se pudo usar'}. Elige otro nombre en Vecinos`, 'mal'); delete m.quiere; }
      if (cerrado(e)) this.sinNombres = true;
    }
    this.faltaNombre = sabe && !m.apodo && !m.quiere;
    this.guardarMarca();
  }

  /** Mira qué dejaron los vecinos: regalos y avisos de amistad. */
  async novedades(): Promise<void> {
    const fb = this.fb!, [regalos, ids] = await Promise.all([fb.regalos(), fb.pedidos().catch(() => [])]);
    this.regalos = regalos.length ? await this.conNombres(regalos) : [];
    const amigos = new Map(app.juego.e.amigos.map((a) => [a.uid, a])), nuevos = ids.filter((u) => !amigos.has(u) && !this.contestados.has(u));
    for (const u of ids) { const a = amigos.get(u); if (a && !this.contestados.has(u)) { this.contestados.add(u); avisar(`${comoSeLlama(a)} también te agregó`, 'bien'); void fb.borrarPedido(u).catch(() => {}); } }
    this.pedidos = nuevos.length ? (await this.personas(nuevos)).filter((v) => v.mapa || v.apodo) : [];
    this.avisos.emitir('cambio', undefined);
  }

  private aplicar(c: Copia): void {
    let e: Estado | null = null;
    try { e = sanear(JSON.parse(c.datos)); } catch { /* ilegible */ }
    if (!e) { avisar('La copia de la nube no se pudo leer. Sigues con la de este teléfono.', 'mal'); return; }
    this.marcar(c.rev, false);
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
    // una aldea recién empezada no se muestra, salvo que alguien la pueda buscar por su nombre
    const mapa = j.nivel >= 2 || this.apodo ? empacar(j) : '';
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

  /** Crea una cuenta con la aldea de este teléfono. El nombre se mira antes de crear nada: si ya tiene dueño, se elige otro. */
  async crearCuenta(correo: string, clave: string, nombre = ''): Promise<void> {
    const fb = await this.conFb(), n = prolijo(nombre);
    if (!fb.usuario()) await fb.entrarAnonimo();
    if (n) {
      const d = await fb.duenio(claveNombre(n)).catch((e) => { if (cerrado(e)) return null; throw e; });
      if (d && d.uid !== fb.usuario()!.uid) throw Object.assign(new Error(), { code: 'nombre/tomado' });
    }
    const { user } = await fb.crearCuenta(correo, clave);
    await this.adentro(user, n);
  }

  async entrar(correo: string, clave: string): Promise<void> {
    const fb = await this.conFb();
    await fb.entrar(correo, clave);
    this.aldeaSubida = '';
    await this.adentro(fb.usuario()!);
  }

  /** Ya entró con su cuenta. Si justo ahora falla la copia, se vuelve a probar sola. */
  private async adentro(u: { uid: string; email: string | null }, quiere = ''): Promise<void> {
    this.uid = u.uid;
    this.correo = u.email;
    this.pon('cuenta');
    if (quiere) { if (this.marca?.uid !== u.uid) this.marcar(0, false); Object.assign(this.marca!, { cuenta: true, quiere }); this.guardarMarca(); }
    await this.sincronizar().catch(() => {});
  }

  async recuperar(correo: string): Promise<void> {
    await (await this.conFb()).recuperar(correo);
  }

  /** Elige o cambia el nombre único de la aldea. */
  async ponerNombre(t: string): Promise<void> {
    const n = prolijo(t), fb = await this.conFb();
    await this.solo(() => fb.tomarNombre(n, claveNombre(n)));
    if (this.marca?.uid !== this.uid) this.marcar(0, false);
    this.marca!.apodo = n;
    delete this.marca!.quiere;
    this.sinNombres = this.faltaNombre = false;
    this.guardarMarca();
    this.cambio();
    this.avisos.emitir('cambio', undefined);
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
    this.pedidos = [];
    this.faltaNombre = false;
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

  /** Completa los nombres únicos de una lista de personas. Si no se pueden leer, quedan los de siempre. */
  private async conNombres<T extends { uid: string; apodo?: string }>(l: T[]): Promise<T[]> {
    const faltan = [...new Set(l.map((v) => v.uid))].filter((u) => !this.apodos.has(u));
    if (faltan.length && this.fb) try { const m = await this.fb.nombresDe(faltan); for (const u of faltan) this.apodos.set(u, m.get(u) ?? ''); } catch { /* sin red, o reglas de antes */ }
    return l.map((v) => ({ ...v, apodo: this.apodos.get(v.uid) || v.apodo }));
  }

  /** Las aldeas de unas personas, en el mismo orden. De quien todavía no mostró la suya queda lo que ya se sabía. */
  private async personas(l: (string | Amigo)[]): Promise<Vecino[]> {
    const fb = this.fb!, quienes = l.map((a) => (typeof a === 'string' ? { uid: a, codigo: fb.codigoDe(a), nombre: [0, 0] as NombreAldea, nivel: 1 } : a));
    const vistas = new Map((await fb.porUid(quienes.map((a) => a.uid))).map((v) => [v.uid, v]));
    return this.conNombres(quienes.map((a): Vecino => vistas.get(a.uid) ?? { encanto: 0, mapa: '', ...a }));
  }

  async masBellas(): Promise<Vecino[]> {
    if (Date.now() - this.bellas.t > 300_000) this.bellas = { t: Date.now(), l: await this.conNombres(await this.fb!.masBellas()) };
    return this.bellas.l.filter((v) => v.uid !== this.uid);
  }

  amigos(): Promise<Vecino[]> { return this.personas(app.juego.e.amigos); }

  /** Busca a alguien por su nombre único o, si nadie se llama así, por su código. */
  async buscar(t: string): Promise<Vecino | null> {
    const fb = this.fb!, clave = claveNombre(t), c = t.trim().toUpperCase();
    const d = /^[a-z0-9]{3,16}$/.test(clave) ? await fb.duenio(clave).catch((e) => { if (cerrado(e)) return null; throw e; }) : null;
    if (d) { this.apodos.set(d.uid, d.nombre); return (await this.personas([d.uid]))[0]; }
    const v = /^[A-Z0-9]{8}$/.test(c) ? await fb.porCodigo(c) : null;
    return v && (await this.conNombres([v]))[0];
  }

  /** Agrega a alguien a tus amigos y le deja un aviso, para que también te pueda agregar. */
  agregar(v: Amigo): void {
    app.juego.agregarAmigo({ uid: v.uid, codigo: v.codigo, nombre: v.nombre, nivel: v.nivel, ...(v.apodo ? { apodo: v.apodo } : {}) });
    void this.fb?.avisarAmistad(v.uid).catch(() => { /* ya tenía el aviso, o las reglas son de antes */ });
    this.olvidarPedido(v.uid);
  }

  olvidarPedido(uid: string): void {
    if (!this.pedidos.some((v) => v.uid === uid)) return;
    this.contestados.add(uid);
    this.pedidos = this.pedidos.filter((v) => v.uid !== uid);
    void this.fb?.borrarPedido(uid).catch(() => {});
    this.avisos.emitir('cambio', undefined);
  }

  /** Cómo se llama la aldea de alguien. Si la nube no contesta enseguida, el nombre de siempre. */
  async nombreDe(v: { uid: string; nombre: NombreAldea }): Promise<string> {
    const tope = new Promise<{ uid: string; nombre: NombreAldea }[]>((r) => setTimeout(() => r([v]), 1500));
    return comoSeLlama((await Promise.race([this.conNombres([v]), tope]))[0]);
  }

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
