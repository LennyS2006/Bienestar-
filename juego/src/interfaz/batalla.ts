import { vibra } from '../android';
import { app, suena } from '../app';
import { OBRAS, fortalezaPorId, planoDe, type Plano } from '../datos/fortalezas';
import { LIGAS, ligaDe } from '../datos/logros';
import { REGIONES, misionPorId, oleadas } from '../datos/misiones';
import { DRAGONES, HEROES, TROPAS, TROPA_IDS } from '../datos/tropas';
import type { Combate } from '../escena/combate';
import { cargarFuerte, cargarSuelos } from '../escena/fabricar';
import { soltarHojas } from '../escena/hojas';
import { Batalla, CUESTA, HUMO_MAX, type Ejercito, type Figura } from '../nucleo/batalla';
import { bandaDe } from '../nucleo/campamento';
import type { Ganado } from '../nucleo/juego';
import { pedido, pelear } from '../nucleo/pronostico';
import { planoDeAldea, type Rival } from '../nucleo/rivales';
import type { Especie, HeroeId, ResecoId, TropaId } from '../nucleo/tipos';
import { dibujoDe, laureles } from './comun';
import { croquis } from './croquis';
import { boton, cuenta, dib, estrellas, h, hoy, precio, retrato } from './dom';
import type { Interfaz } from './interfaz';
import { botinPosible, resumenEnemigos } from './mapa';
import { isleta } from './isleta';
import { Planito } from './planito';

const PRONOSTICOS: [number, string, string][] = [[0.99, 'Van con ventaja', 'bien'], [0.7, 'Pelea favorable', 'bien'], [0.35, 'Pelea pareja', 'medio'], [0.01, 'Muy difícil', 'mal'], [-1, 'Así no alcanza', 'mal']];
const reloj = (seg: number) => `${Math.floor(Math.max(0, seg) / 60)}:${String(Math.floor(Math.max(0, seg)) % 60).padStart(2, '0')}`;
const especie = (f: { tipo: string }) => DRAGONES[f.tipo.replace('_adulto', '') as Especie];
const nombreJefe = (f: Figura) => f.c.nombre;
/** nombre que entra debajo de un botón */
const corto = (p: { nombre: string; corto?: string }) => p.corto ?? p.nombre;

/** Antes, durante y después de una pelea: misiones, grietas en la aldea, asaltos y desafíos. */
export class BatallaUI {
  enCurso = false;
  private tropas: Partial<Record<TropaId, number>> = {};
  private dragones: number[] = [];
  private heroes: HeroeId[] = [];
  private turno = 0;
  /** el hilo del pronóstico; null si este navegador no deja abrirlo */
  private hilo: Worker | null | undefined;
  private b: Batalla | null = null;
  private combate: Combate | null = null;
  private barra: HTMLElement | null = null;
  private reloj = 0;
  private doble = false;
  private auto = false;
  private plano: Plano | null = null;
  private rival: Rival | null = null;
  private firma = '';
  private planito: Planito | null = null;
  private vuelta = 0;
  private estrellasVistas = 0;

  constructor(private readonly ui: Interfaz) {}

  private ejercito(): Ejercito {
    const j = app.juego;
    return {
      tropas: Object.fromEntries(Object.entries(this.tropas).filter(([, n]) => n > 0)), dragones: j.e.dragones.filter((d) => this.dragones.includes(d.id)),
      niveles: { ...j.e.niveles }, heroes: this.heroes.map((id) => ({ id, nivel: j.e.heroes[id]!.nivel })),
    };
  }

  /** Lo que tapan las barras durante la pelea, según cómo esté el teléfono. */
  margen(): { arriba: number; abajo: number } {
    const k = 1 / app.motor.scale.zoom;
    return { arriba: 74 * k, abajo: 92 * k };
  }

  /** Elegir quiénes van. `id` es una misión, 'defensa', 'campamento', una fortaleza o 'desafio' (con su rival). */
  preparar(id: string, rival: Rival | null = null): void {
    const j = app.juego, f = fortalezaPorId(id), k = id === 'campamento' ? j.e.campamento : null, banda = k && bandaDe(k.grado, k.semilla), m = id === 'defensa' || k || f || rival ? null : misionPorId(id)!;
    this.rival = rival;
    this.plano = f ? planoDe(f) : rival ? planoDeAldea(rival) : null;
    const plano = this.plano;
    this.tropas = { ...j.e.tropas };
    this.dragones = j.dragonesListos().sort((a, b) => b.nivel - a.nivel).slice(0, j.maxDragones()).map((d) => d.id);
    this.heroes = j.heroesListos().sort((a, b) => Number(b === j.e.lider) - Number(a === j.e.lider) || j.e.heroes[b]!.nivel - j.e.heroes[a]!.nivel).slice(0, j.maxHeroes());
    const enemigos: [ResecoId | TropaId, number][] = plano ? plano.guardias : banda ? banda.guardias : m ? [...m.enemigos, ...(m.refuerzos ?? []).map(([, t, n]) => [t, n] as [ResecoId, number])] : oleadas(j.e.defensas).lista.flatMap((o) => o.grupo);
    const veces = j.e.estrellas[id] ?? 0, tomas = f ? j.e.asaltos[f.id] ?? 0 : 0, repite = rival !== null && j.desafiada(rival.clave, hoy());
    const vista = plano ? croquis(plano, rival?.j) : m && isleta(m);
    this.ui.abrir({
      titulo: plano?.nombre ?? m?.nombre ?? (banda ? 'Resecos acampando' : 'Defender la aldea'), icono: f ? 'i_fortaleza' : rival ? 'i_laurel' : m || banda ? 'i_ataque' : 'i_defensa', clase: 'alto preparar', alCerrar: () => { this.turno++; this.hilo?.postMessage(null); },
      cuerpo: () => {
        const hay = TROPA_IDS.filter((t) => (j.e.tropas[t] ?? 0) > 0), listos = j.dragonesListos(), cansados = j.e.dragones.filter((d) => d.fase === 'adulto' && !listos.includes(d));
        const nadie = !Object.values(this.tropas).some(Boolean) && !this.dragones.length && !this.heroes.length;
        const quien = (Object.keys(j.e.heroes) as HeroeId[]);
        this.pronosticar(id);
        return [h('div', { class: 'columna' },
          h('p', { class: 'lema' }, f ? f.texto : rival ? 'Un desafío es amistoso: la otra aldea no pierde nada. Se gana más cuanto más llegue tu gente.' : m ? m.texto : banda ? 'Se instalaron al lado de la aldea y se llevan una parte de cada cosecha. Tu gente sale de la plaza y tú la llevas hasta ahí. Derriba también sus tiendas.' : 'La grieta se abre en la aldea. Tus torres y murallas también pelean. Si cae la Gran Tinaja, los Resecos se llevan una parte de lo guardado.'),
          vista,
          f ? h('div', { class: 'renglon' }, h('span', { class: 'junto' }, estrellas(tomas, 20), h('small', null, tomas ? 'Cada estrella nueva paga' : 'Hasta')), h('span', { class: 'junto' }, precio(botinPosible(f), true, 18), tomas < 3 && laureles(Math.round((f.laureles * (3 - tomas)) / 3), 18))) : null,
          rival ? h('p', { class: 'nota' }, repite ? 'Ya la desafiaste hoy. Puedes volver a jugar, pero sin premio.' : `Nivel ${rival.nivel}. Una vez por día da recursos y laureles.`) : null,
          m ? h('div', { class: 'renglon' }, h('span', { class: 'junto' }, veces ? estrellas(veces, 20) : null, h('small', null, veces ? 'Ya la ganaste: el premio es menor' : 'Premio')), h('span', { class: 'junto' }, precio(m.premio, true, 18), m.huevo && !veces ? h('span', { class: 'cuanto' }, dib(`${m.huevo}_huevo`, 26), h('b', null, 'un huevo')) : null)) : null,
          banda ? h('div', { class: 'renglon' }, h('small', null, 'Lo que tienen guardado'), precio(banda.premio, true, 18)) : null,
          f ? h('div', { class: 'fila-fotos' }, this.resumenObras(plano!)) : null,
          h('h3', null, rival ? 'Quiénes la cuidan' : f ? 'Guardias' : m ? `Enemigos en ${REGIONES[m.region].nombre}` : banda ? 'Quiénes son' : 'Vienen en oleadas'), resumenEnemigos(enemigos)),
        h('div', { class: 'columna' },
          h('h3', null, 'Quiénes van'),
          !hay.length && !listos.length && !quien.length ? h('p', { class: 'nota' }, 'No hay nadie listo. Entrena tropas en el cuartel.') : null,
          h('ul', { class: 'van' }, quien.map((q) => {
            const va = this.heroes.includes(q), yo = j.e.heroes[q]!, cansado = (yo.descansa ?? 0) > j.ahora();
            return h('li', { class: `es-heroe ${va ? '' : 'queda'}` }, retrato(q, 54), h('div', { class: 'medio' }, h('strong', null, `${HEROES[q].nombre} nv. ${yo.nivel}`), h('small', null, HEROES[q].poder.nombre)), cansado ? h('small', null, 'Descansa ', cuenta(yo.descansa!)) : this.llevar(va, () => { this.heroes = va ? this.heroes.filter((x) => x !== q) : [...this.heroes, q].slice(-j.maxHeroes()); }));
          }), listos.map((d) => {
            const va = this.dragones.includes(d.id);
            return h('li', { class: va ? '' : 'queda' }, retrato(`${d.especie}_adulto`, 54), h('div', { class: 'medio' }, h('strong', null, `${DRAGONES[d.especie].nombre} nv. ${d.nivel}`), h('small', null, DRAGONES[d.especie].soplo.nombre)), this.llevar(va, () => { this.dragones = va ? this.dragones.filter((q) => q !== d.id) : [...this.dragones, d.id].slice(-j.maxDragones()); }));
          }), hay.map((t) => {
            const n = this.tropas[t] ?? 0, max = j.e.tropas[t] ?? 0;
            const pon = (v: number) => { this.tropas[t] = Math.max(0, Math.min(max, v)); suena('paso'); this.ui.refrescar(true); };
            return h('li', { class: n ? '' : 'queda' }, retrato(t, 54), h('strong', null, TROPAS[t].nombre), h('div', { class: 'cantidad' }, h('button', { type: 'button', 'aria-label': `Quitar ${TROPAS[t].nombre}`, al: { click: () => pon(n - 1) } }, '−'), h('b', null, `${n}/${max}`), h('button', { type: 'button', 'aria-label': `Agregar ${TROPAS[t].nombre}`, al: { click: () => pon(n + 1) } }, '+')));
          }), cansados.map((d) => h('li', { class: 'queda' }, retrato(`${d.especie}_adulto`, 54), h('strong', null, DRAGONES[d.especie].nombre), h('small', null, j.ocupado(d) ?? ['Descansa ', cuenta(d.descansa!)])))),
          h('footer', { class: 'pie' }, h('p', { class: 'pronostico', id: 'pronostico' }, h('small', null, 'Pronóstico'), h('b', null, nadie ? '—' : 'Calculando…')), boton(f ? '¡Al asalto!' : rival ? '¡A jugar!' : '¡A pelear!', () => void this.empezar(id), { clase: 'grande', no: nadie ? 'Elige quiénes van' : null }))),
        ];
      },
    });
  }

  private llevar(va: boolean, fn: () => void): HTMLElement {
    return h('button', { type: 'button', class: `boton chico ${va ? 'verde' : 'claro'}`, 'aria-pressed': String(va), al: { click: () => { fn(); suena('paso'); this.ui.refrescar(true); } } }, va ? 'Va' : 'Llevar');
  }

  private resumenObras(p: Plano): HTMLElement[] {
    const n = new Map<string, number>();
    for (const q of p.piezas) if (OBRAS[q.t] && OBRAS[q.t].clase !== 'muralla' && OBRAS[q.t].clase !== 'nucleo') n.set(q.t, (n.get(q.t) ?? 0) + 1);
    return [...n].map(([t, k]) => h('figure', null, dib(dibujoDe(t), 46, 62), h('figcaption', null, k > 1 ? `${k} × ${OBRAS[t].nombre}` : OBRAS[t].nombre)));
  }

  private nueva(id: string, e: Ejercito, semilla: number): Batalla { return new Batalla(this.plano?.id ?? id, e, semilla, app.juego, this.plano); }

  /** Pelea varias veces de mentira para decir qué tan difícil será: en otro hilo o, si no se puede, de a poco. */
  private pronosticar(id: string): void {
    const turno = ++this.turno, e = this.ejercito();
    if (!Object.keys(e.tropas).length && !e.dragones.length && !e.heroes?.length) { this.hilo?.postMessage(null); return; }
    const p = pedido(this.plano?.id ?? id, e, app.juego.e, this.plano, this.plano ? 3 : 5), minimo = this.plano ? 1 : 3;
    let k = 0;
    const llega = (parte: number) => {
      const caja = document.getElementById('pronostico');
      if (++k < minimo || !caja) return;
      const [, texto, clase] = PRONOSTICOS.find(([q]) => parte >= q)!;
      caja.className = `pronostico ${clase}`;
      caja.querySelector('b')!.textContent = texto;
    };
    const aqui = () => {
      const pelea = pelear(p);
      const trozo = () => {
        for (const t = performance.now(); performance.now() - t < 7;) {
          if (turno !== this.turno) return;
          const r = pelea.next();
          if (r.done) return;
          if (r.value !== null) llega(r.value);
        }
        setTimeout(trozo, 9);
      };
      setTimeout(trozo, 60);
    };
    try { this.hilo ??= this.hilo === undefined ? new Worker(new URL('./pronostico.worker.ts', import.meta.url), { type: 'module' }) : null; } catch { this.hilo = null; }
    if (!this.hilo) { aqui(); return; }
    this.hilo.onmessage = (m: MessageEvent<{ turno: number; parte: number }>) => { if (m.data.turno === this.turno) llega(m.data.parte); };
    this.hilo.onerror = (m) => { m.preventDefault(); this.hilo = null; if (turno === this.turno) aqui(); };
    this.hilo.postMessage({ turno, p });
  }

  async empezar(id: string): Promise<void> {
    if (this.enCurso) return;
    this.enCurso = true;
    const b = this.nueva(id, this.ejercito(), Date.now() >>> 0), plano = this.plano, defensa = id === 'defensa', cerca = defensa || id === 'campamento';
    const reg = REGIONES[plano ? plano.region : b.mision?.region ?? 0], titulo = plano?.nombre ?? b.mision?.nombre ?? (defensa ? 'Se abre una grieta' : 'Resecos acampando');
    this.b = b;
    this.estrellasVistas = 0;
    this.firma = '';
    this.ui.cerrar();
    this.ui.mostrarHud(false);
    const cortina = h('div', { class: 'cortina' }, h('strong', null, titulo), h('small', null, this.rival ? 'Desafío amistoso' : defensa ? 'Defiende la Gran Tinaja' : cerca ? 'Al lado de la aldea' : reg.nombre));
    this.ui.raiz.append(cortina);
    suena(plano ? 'musica:asalto' : 'musica:batalla');
    await new Promise((r) => setTimeout(r, 260));
    const s = app.motor.scene;
    try {
      soltarHojas(app.motor, b.tipos());
      if (!defensa && !this.rival) await Promise.all([cerca ? null : cargarSuelos(app.motor, Object.values(reg.texturas ?? {})), cargarFuerte(app.motor)]);
      if (cerca) {
        this.ui.margenes();
        await this.ui.aldea.defender(b);
        this.combate = this.ui.aldea.combate;
      } else {
        s.sleep('Aldea');
        const c = plano ? this.ui.asalto : this.ui.campo;
        const creada = new Promise<void>((r) => c.events.once('create', () => r()));
        c.margen = this.margen();
        s.start(plano ? 'Asalto' : 'Campo', { b, aldea: this.rival?.j });
        await creada;
        await c.lista;
        this.combate = c.combate;
      }
    } catch (e) {
      // sin red no se puede traer el dibujo que falta: se vuelve a la aldea sin perder nada
      console.error(e);
      this.b = null;
      await this.volver(cerca);
      cortina.remove();
      this.ui.aviso('No se pudo cargar el lugar. Revisa la conexión y prueba otra vez.', 'mal');
      return;
    }
    this.armarBarra();
    await new Promise((r) => setTimeout(r, plano ? 500 : 420));
    cortina.classList.add('sale');
    setTimeout(() => cortina.remove(), 320);
    const q = this.combate!;
    q.velocidad = this.doble ? 2 : 1;
    b.auto = this.auto;
    q.alTerminar = (gana) => void this.terminar(gana);
    q.alOleada = (n, de) => this.ui.aviso(`Oleada ${n} de ${de}`);
    q.alPoder = (f) => this.pasa(f);
    q.alJefe = (f, que) => { if (que === 'cae') this.ui.aviso(`¡Cayó ${nombreJefe(f)}!`, 'bien'); else for (const t of this.ui.unaVez('golpazo', [`¡Cuidado! ${nombreJefe(f)} va a golpear donde se pone rojo`])) this.ui.aviso(t, 'mal'); };
    q.alDespertar = (ultimo) => this.ui.aviso(b.campamento ? '¡Los vieron! Derriba también las tiendas' : ultimo ? '¡Llegaste a su aldea! Derriba las chozas' : '¡Los vieron!', 'mal');
    q.alHallar = () => this.ui.aviso('¡Una carreta perdida! El premio sube un cuarto', 'bien');
    if (plano) {
      this.ui.asalto.mostrarTodo();
      this.ui.asalto.alBajar = (bien) => { if (!bien) { this.ui.aviso('Ahí no se puede bajar: elige fuera de la zona roja', 'mal'); suena('no'); } else this.pintar(); };
      await this.ui.dialogo(this.ui.unaVez('asalto', ['Aquí mandas tú. Elige a alguien de abajo y toca el suelo, fuera de la zona roja: por ahí entra.', 'Si dejas el dedo apoyado, bajan uno detrás de otro. Con la mitad del lugar por el suelo ya ganas una estrella; hay otra por la Vasija y otra por tirarlo todo.']));
    } else if (b.recorrido) await this.ui.dialogo(this.ui.unaVez('camino', ['La aldea de los Resecos está en la otra punta de la isla. Toca un camino y tu gente va hasta ahí; si esperas un rato, siguen solos.', 'Arrastra el mapa para mirar qué hay más adelante. En los claros hay guardias, y a veces se puede dar la vuelta por otro lado.', 'Cuando se encuentran pelean por su cuenta: toca a un Reseco para que todos vayan por él, o el suelo para salir de ahí.', 'El humo de abajo se junta solo. Con él puedes animar a la tropa, lanzar un ollazo o pedirle un soplo a tu dragón.', 'Y fíjate en los desvíos: dicen que por esos bosques se perdió más de una carreta.']));
    else if (b.campamento) await this.ui.dialogo(this.ui.unaVez('sacarlos', ['Ahí están. Tu gente sale de la plaza: toca el suelo y va caminando hasta donde le digas.', 'Las flechas muestran por dónde ir. También puedes tocar directamente una tienda o a un Reseco.']));
    else await this.ui.dialogo(this.ui.unaVez('batalla', ['Tu gente pelea por su cuenta. Toca el suelo para llevarla a otro lado, o toca a un Reseco para que todos vayan por él.', 'El humo de abajo se junta solo. Con él puedes animar a la tropa, lanzar un ollazo o pedirle un soplo a tu dragón.']));
    if (b.heroes().length || b.reserva.some((x) => x.heroe)) await this.ui.dialogo(this.ui.unaVez('poder', ['Tu héroe tiene un poder propio. No gasta humo, pero después de usarlo hay que esperar un rato.']));
    q.pausa = false;
    if (plano) this.elegirChapa(this.barra!.querySelector<HTMLElement>('.chapa'));
    this.reloj = window.setInterval(() => this.pintar(), 100);
  }

  // ------------------------------------------------------------ durante la pelea

  private armarBarra(): void {
    const b = this.b!;
    this.planito = b.recorrido ? new Planito(b, (x, y) => this.ui.campo.mirar(x, y)) : null;
    this.barra = h('div', { class: `hud-batalla ${this.plano ? 'asalto' : ''}` },
      h('header', null, boton('Retirarse', () => this.salir(), { clase: 'chico claro' }),
        this.plano ? h('p', { class: 'marcador' }, h('span', { id: 'b-estrellas' }, estrellas(0, 20)), h('b', { id: 'b-parte' }, '0 %'), h('span', null, dib('i_reloj', 22), h('b', { id: 'b-tiempo' }, reloj(this.plano.tiempo))))
          : h('p', { class: 'marcador' }, h('span', null, retrato('cardoncho', 30), h('b', { id: 'b-faltan' }, '0')), b.viaja && h('span', null, dib('r_choza', 26, 28), h('b', { id: 'b-chozas' }, '0')), h('span', null, dib('i_reloj', 22), h('b', { id: 'b-tiempo' }, '0:00'))),
        h('div', { class: 'junto' }, this.interruptor('Auto', () => this.auto, () => { this.auto = !this.auto; b.auto = this.auto; }), this.interruptor('×2', () => this.doble, () => { this.doble = !this.doble; this.combate!.velocidad = this.doble ? 2 : 1; })),
        this.planito?.nodo,
        h('div', { class: 'jefe-barra oculta', id: 'b-jefe' }, h('b'), h('span', { class: 'barra' }, h('i')))),
      h('footer', null, this.plano ? h('div', { class: 'chapas', id: 'b-chapas' }) : null,
        h('div', { class: 'humo', role: 'img', 'aria-label': 'Humo' }, dib('i_humo', 30), h('span', { class: 'tubo' }, h('i', { id: 'b-humo' }), Array.from({ length: HUMO_MAX - 1 }, () => h('s'))), h('b', { id: 'b-humo-n' }, '0')),
        h('div', { class: 'poderes', id: 'b-poderes' })));
    this.ui.raiz.append(this.barra);
    this.pintar();
  }

  /** Los botones de poderes: se rehacen cuando entra alguien nuevo a la pelea. */
  private armarPoderes(): void {
    const b = this.b!;
    const poder = (id: string, icono: HTMLElement, texto: string, cuesta: number, fn: () => void) => h('button', { type: 'button', class: `poder ${cuesta ? '' : 'heroe'}`, 'data-id': id, 'data-cuesta': cuesta, al: { click: fn } }, h('span', { class: 'disco' }, icono, !cuesta && h('span', { class: 'espera' })), h('span', { class: 'rotulo' }, texto), cuesta > 0 && h('span', { class: 'precio-humo' }, String(cuesta)));
    document.getElementById('b-poderes')!.replaceChildren(
      ...b.heroes().map((f) => poder(`h${f.id}`, retrato(f.tipo, 46), corto(HEROES[f.heroe!].poder), 0, () => { if (f.vida <= 0) return; if (b.poder(f)) return; this.ui.aviso(f.recarga > 0 ? 'Todavía no está listo' : 'No hay nadie a su alcance'); suena('no'); })),
      poder('animo', dib('i_ataque', 38), 'Ánimo', CUESTA.animo, () => { if (!b.animar()) this.sinHumo(); else this.combate!.apuntando = false; }),
      poder('ollazo', dib('i_olla', 40), 'Ollazo', CUESTA.ollazo, () => { if (b.humo < CUESTA.ollazo) { this.sinHumo(); return; } this.combate!.apuntando = !this.combate!.apuntando; suena('toque'); }),
      ...b.dragones().map((f) => poder(`d${f.id}`, retrato(f.tipo, 46), corto(especie(f).soplo), CUESTA.soplo, () => { if (f.vida <= 0) return; if (!b.soplar(f)) { if (b.humo < CUESTA.soplo) this.sinHumo(); else this.ui.aviso('No hay nadie a su alcance'); } })));
  }

  /** Fila con quienes todavía no bajaron. */
  private armarChapas(): void {
    const b = this.b!, caja = document.getElementById('b-chapas')!, elegida = this.ui.asalto.eligiendo;
    const grupos = new Map<string, { t: string; dragon?: number; n: number }>();
    for (const q of b.reserva) { const k = `${q.t}|${q.dragon ?? ''}`, g = grupos.get(k); if (g) g.n++; else grupos.set(k, { t: q.t, dragon: q.dragon, n: 1 }); }
    caja.classList.toggle('oculta', !grupos.size);
    caja.replaceChildren(...[...grupos].map(([k, g]) => {
      const mio = elegida?.t === g.t && elegida.dragon === g.dragon;
      const c: HTMLElement = h('button', { type: 'button', class: `chapa ${mio ? 'activa' : ''} ${g.t in TROPAS ? '' : 'grande'}`, 'data-k': k, 'aria-pressed': String(mio), 'aria-label': g.t in TROPAS ? `${TROPAS[g.t as TropaId].nombre}, quedan ${g.n}` : g.t in HEROES ? HEROES[g.t as HeroeId].nombre : especie({ tipo: g.t }).nombre, al: { click: () => { suena('toque'); this.elegirChapa(c.classList.contains('activa') ? null : c); } } }, retrato(g.t, 46), g.n > 1 && h('b', null, `×${g.n}`));
      return c;
    }));
    if (elegida && !caja.querySelector('.activa')) this.elegirChapa(caja.querySelector<HTMLElement>('.chapa'));
  }

  private elegirChapa(c: HTMLElement | null): void {
    if (!this.plano || !this.barra) return;
    for (const o of this.barra.querySelectorAll('.chapa')) { o.classList.toggle('activa', o === c); o.setAttribute('aria-pressed', String(o === c)); }
    const [t, d] = c?.dataset.k!.split('|') ?? [];
    this.ui.asalto.elegir(c ? { t, dragon: d ? Number(d) : undefined } : null);
  }

  private interruptor(texto: string, valor: () => boolean, cambia: () => void): HTMLElement {
    const e = h('button', { type: 'button', class: `interruptor ${valor() ? 'activo' : ''}`, 'aria-pressed': String(valor()), al: { click: () => { cambia(); suena('toque'); e.classList.toggle('activo', valor()); e.setAttribute('aria-pressed', String(valor())); } } }, texto);
    return e;
  }

  /** Retrato que cruza la pantalla cuando alguien usa su poder. */
  private pasa(f: Figura): void {
    if (f.bando !== 0) return;
    this.ui.raiz.querySelector('.pasa')?.remove();
    const e = h('div', { class: `pasa ${f.heroe ? 'heroe' : ''}` }, retrato(f.tipo, 120), h('span', null, h('small', null, f.heroe ? HEROES[f.heroe].nombre : especie(f).nombre), h('strong', null, f.heroe ? HEROES[f.heroe].poder.nombre : especie(f).soplo.nombre)));
    this.ui.raiz.append(e);
    setTimeout(() => e.remove(), 1150);
  }

  private sinHumo(): void {
    suena('no');
    this.ui.aviso('Falta humo: se junta solo con el tiempo', 'mal');
  }

  private pintar(): void {
    const b = this.b;
    if (!b || !this.barra) return;
    const pon = (id: string, t: string) => { const e = document.getElementById(id); if (e && e.textContent !== t) e.textContent = t; };
    if (this.plano) {
      pon('b-tiempo', reloj(Math.ceil(this.plano.tiempo - b.t)));
      pon('b-parte', `${Math.floor(b.parteTomada() * 100)} %`);
      const n = b.contarTomas();
      if (n > this.estrellasVistas) { this.estrellasVistas = n; document.getElementById('b-estrellas')!.replaceChildren(estrellas(n, 20)); suena('estrella'); if (app.ajustes.vibrar) vibra(true); this.ui.aviso(n === 3 ? '¡Tres estrellas!' : n === 2 ? '¡Segunda estrella!' : '¡Primera estrella!', 'bien'); }
    } else { pon('b-faltan', String(b.faltan())); pon('b-chozas', String(b.chozas())); pon('b-tiempo', reloj(b.t)); }
    document.getElementById('b-humo')!.style.transform = `scaleX(${(b.humo / HUMO_MAX).toFixed(3)})`;
    pon('b-humo-n', String(Math.floor(b.humo)));
    const firma = `${b.reserva.length}|${[...b.heroes(), ...b.dragones()].map((f) => f.id).join()}`;
    if (firma !== this.firma) { this.firma = firma; this.armarPoderes(); if (this.plano) this.armarChapas(); }
    const jefe = b.figuras.find((f) => f.bando === 1 && f.c.jefe && f.vida > 0 && !b.duerme(f)), caja = document.getElementById('b-jefe')!;
    caja.classList.toggle('oculta', !jefe);
    if (this.planito && ++this.vuelta % 3 === 0) this.planito.pintar();
    if (jefe) { caja.querySelector('b')!.textContent = nombreJefe(jefe); caja.querySelector('i')!.style.transform = `scaleX(${(jefe.vida / jefe.max).toFixed(3)})`; }
    for (const e of this.barra.querySelectorAll<HTMLElement>('.poder')) {
      const id = e.dataset.id!, quien = /^[dh]\d/.test(id) ? b.figuras.find((f) => f.id === Number(id.slice(1))) : null, heroe = id.startsWith('h');
      e.classList.toggle('puede', (heroe ? quien!.recarga <= 0 : b.humo >= Number(e.dataset.cuesta)) && (!quien || quien.vida > 0));
      e.classList.toggle('caido', Boolean(quien && quien.vida <= 0));
      if (heroe) e.querySelector<HTMLElement>('.espera')!.style.setProperty('--k', (Math.max(0, quien!.recarga) / HEROES[quien!.heroe!].poder.cada).toFixed(3));
      if (id === 'ollazo') { e.classList.toggle('apunta', this.combate!.apuntando); e.querySelector('.rotulo')!.textContent = this.combate!.apuntando ? 'Toca dónde' : 'Ollazo'; }
    }
  }

  /** Pide confirmación antes de retirarse. */
  async salir(): Promise<void> {
    const c = this.combate, b = this.b;
    if (!c || !b || b.fin || c.pausa) return;
    c.pausa = true;
    const sinEmpezar = !b.empezo;
    const n = await this.ui.ventana('¿Retirarse?', [h('p', null, sinEmpezar ? 'Todavía no bajó nadie. Todos vuelven a la aldea.' : this.plano ? 'Quienes sigan en pie vuelven a la aldea. Te quedas con las estrellas que ya ganaste.' : 'Quienes sigan en pie vuelven a la aldea. La batalla se cuenta como perdida.')], [{ texto: this.plano ? 'Seguir' : 'Seguir peleando', clase: 'verde' }, { texto: 'Retirarse', clase: 'claro' }]);
    c.pausa = false;
    if (n !== 1) return;
    if (sinEmpezar) { this.quitarBarra(); await this.volver(false); return; }
    b.rendirse();
    void this.terminar(this.plano !== null && b.contarTomas() > 0);
  }

  private quitarBarra(): void {
    this.b = null;
    clearInterval(this.reloj);
    this.barra?.remove();
    this.barra = null;
    this.ui.raiz.querySelector('.pasa')?.remove();
    suena('musica:nada');
  }

  // ------------------------------------------------------------ después

  private async terminar(gana: boolean): Promise<void> {
    const b = this.b, j = app.juego;
    if (!b) return;
    const r = b.resultado(), plano = this.plano, rival = this.rival, defensa = b.id === 'defensa', acampan = b.id === 'campamento', liga = ligaDe(j.e.laureles);
    this.ui.callar(true);
    const f: Ganado = rival ? j.terminarDesafio(r, rival.clave, rival.nivel, hoy()) : plano ? j.terminarAsalto(r) : acampan ? j.terminarCampamento(r) : j.terminarBatalla(r);
    this.quitarBarra();
    const lista = (q: Partial<Record<TropaId, number>>) => h('span', { class: 'junto' }, (Object.entries(q) as [TropaId, number][]).map(([t, n]) => h('span', { class: 'cuanto' }, retrato(t, 34), h('b', null, `×${n}`))));
    const caidos = Object.keys(r.caidos).length > 0, premio = Object.keys(f.premio).length > 0 || Boolean(f.laureles), sube = ligaDe(j.e.laureles) > liga;
    const titulo = plano ? (r.estrellas === 3 ? '¡No quedó nada en pie!' : r.estrellas ? (rival ? '¡Buen desafío!' : '¡Fortaleza tomada!') : 'Resistieron esta vez') : gana ? (defensa ? '¡La aldea resistió!' : acampan ? '¡Afuera!' : '¡Victoria!') : acampan ? 'Ahí siguen' : defensa ? 'La grieta ganó esta vez' : 'Hoy no alcanzó';
    const consejo = plano ? (r.estrellas === 0 ? 'Entra por donde haya menos torres y rompe primero las que disparan a los grupos.' : r.estrellas < 3 ? `Derribaste el ${Math.floor((r.toma ?? 0) * 100)} %. Para las tres estrellas hay que tirarlo todo.` : '')
      : acampan ? (gana ? 'Los Resecos se fueron y dejaron lo que tenían. Las cosechas vuelven a llegar enteras.' : 'Junta más gente y vuelve cuando quieras: el campamento no se va a mover.')
      : !gana ? (defensa ? 'Se llevaron una parte de lo guardado, pero la aldea sigue en pie.' : 'Entrena más gente, mejora sus armas en la fragua o lleva a un dragón más fuerte.')
        : defensa || r.estrellas === 3 ? '' : r.estrellas === 1 ? 'Más estrellas: pierde menos gente y gana antes.' : b.t > b.mision!.marca ? `Tercera estrella: gana en menos de ${b.mision!.marca} segundos.` : 'Tercera estrella: pierde menos de un tercio de tu gente.';
    await this.ui.ventana(titulo, [
      (gana || r.estrellas > 0) && !defensa && !acampan ? h('div', { class: 'gran-estrellas' }, estrellas(r.estrellas, 58)) : '',
      consejo ? h('p', { class: gana || r.estrellas ? 'nota' : '' }, consejo) : '',
      premio ? h('div', { class: 'botin' }, Object.keys(f.premio).length > 0 && precio(f.premio, true, 34), f.laureles ? laureles(f.laureles, 34) : null) : '',
      sube ? h('p', { class: 'liga-nueva' }, dib('i_laurel', 30), `¡Subiste a la liga ${LIGAS[ligaDe(j.e.laureles)].nombre}!`) : '',
      f.huevo ? h('div', { class: 'botin-huevo' }, dib(`${f.huevo}_huevo`, 120), h('p', null, `¡Encontraste un huevo de ${DRAGONES[f.huevo].nombre}!`)) : '',
      caidos ? h('div', { class: 'renglon' }, h('small', null, 'Cayeron'), lista(r.caidos)) : gana ? h('p', { class: 'nota' }, 'Volvieron todos.') : '',
      Object.keys(f.salvados).length ? h('div', { class: 'renglon' }, h('small', null, 'La curandería salvó a'), lista(f.salvados)) : '',
    ], [{ texto: defensa || acampan ? 'Seguir' : 'Volver a la aldea', clase: 'verde' }], gana || r.estrellas ? 'gana' : 'pierde');
    await this.volver(defensa || acampan);
    this.ui.callar(false);
    const cuento = CUENTOS[b.id];
    if ((gana || r.estrellas) && f.primera && cuento) await this.ui.dialogo(cuento);
    else if (acampan && f.primera) await this.ui.dialogo(['¡Bien hecho! Van a volver a intentarlo, siempre por otro lado.', 'Cuando los veas cerca, no hace falta esperar: mientras más rápido se vayan, más entero llega lo que cosechas.']);
    else if (!gana && !defensa) this.ui.guiar();
  }

  /** `cerca`: la pelea fue en la propia aldea. */
  private async volver(cerca: boolean): Promise<void> {
    const cortina = h('div', { class: 'cortina' });
    this.ui.raiz.append(cortina);
    await new Promise((r) => setTimeout(r, 240));
    if (cerca) this.ui.aldea.terminarDefensa();
    else { for (const e of ['Campo', 'Asalto']) app.motor.scene.stop(e); app.motor.scene.wake('Aldea'); }
    this.combate = null;
    this.enCurso = false;
    this.ui.mostrarHud(true);
    this.ui.margenes();
    this.ui.pintarHud();
    suena('musica:aldea');
    cortina.classList.add('sale');
    setTimeout(() => cortina.remove(), 320);
  }
}

/** Lo que cuenta Nana Greda la primera vez que se gana en ciertos lugares. */
const CUENTOS: Record<string, string[]> = {
  'llano-4': ['El llano respira otra vez. ¿Viste? Entre las grietas ya asoma pasto.', 'Pero en el mapa vi algo nuevo: los Resecos levantaron una fortaleza con lo que nos sacaron. Habrá que ir a golpear la puerta.'],
  'fuerte-1': ['¡Miren todo lo que había ahí! La olla grande de mi abuela, entera.', 'Tienen más fortalezas. Cada vez que ganes tierra en el mapa, busca la siguiente.'],
  'cumbre-4': ['¿Escuchas eso? Es lluvia. Hacía tanto que ya no me acordaba del ruido.', 'El Rey también fue de los nuestros. Quizá ahora pueda descansar.', 'Del otro lado de la cumbre se ve una llanura toda blanca. Yo nunca llegué tan lejos.'],
  'salina-4': ['La marea volvió a la Salina. Dicen que los garzones bailan de noche.', 'Más allá el cielo está gris. Es el Bosque de Carbón, y todavía humea.'],
  'carbon-4': ['El Carbonero se quedó dormido, y donde duerme ya crecen hongos.', 'Solo queda un lugar. Ahí empezó todo: el Cráter.'],
  'crater-4': ['Se cerró. La grieta más vieja de todas se cerró.', 'Yo era una niña cuando se abrió. No sabíamos escucharla, y le pusimos piedras encima.', 'Encontraste un huevo, ¿no? Es de Arcillón: el primero que salió del barro. Cuídalo, que él nos hizo a nosotros.'],
};
