import { app, suena } from '../app';
import { REGIONES, misionPorId, oleadas } from '../datos/misiones';
import { DRAGONES, TROPAS, TROPA_IDS } from '../datos/tropas';
import type { Combate } from '../escena/combate';
import { Batalla, CUESTA, HUMO_MAX, type Ejercito } from '../nucleo/batalla';
import type { ResecoId, TropaId } from '../nucleo/tipos';
import { boton, cuenta, dib, estrellas, h, precio, retrato } from './dom';
import type { Interfaz } from './interfaz';
import { resumenEnemigos } from './paneles';

const PRONOSTICOS: [number, string, string][] = [[0.99, 'Van con ventaja', 'bien'], [0.7, 'Pelea favorable', 'bien'], [0.35, 'Pelea pareja', 'medio'], [0.01, 'Muy difícil', 'mal'], [-1, 'Así no alcanza', 'mal']];

/** Antes, durante y después de una pelea. */
export class BatallaUI {
  enCurso = false;
  private tropas: Partial<Record<TropaId, number>> = {};
  private dragones: number[] = [];
  private turno = 0;
  private b: Batalla | null = null;
  private combate: Combate | null = null;
  private barra: HTMLElement | null = null;
  private reloj = 0;
  private doble = false;
  private auto = false;

  constructor(private readonly ui: Interfaz) {}

  private ejercito(): Ejercito {
    const j = app.juego;
    return { tropas: Object.fromEntries(Object.entries(this.tropas).filter(([, n]) => n > 0)), dragones: j.e.dragones.filter((d) => this.dragones.includes(d.id)), niveles: { ...j.e.niveles } };
  }

  preparar(id: string): void {
    const j = app.juego, m = id === 'defensa' ? null : misionPorId(id)!;
    this.tropas = { ...j.e.tropas };
    this.dragones = j.dragonesListos().sort((a, b) => b.nivel - a.nivel).slice(0, j.maxDragones()).map((d) => d.id);
    const enemigos: [ResecoId, number][] = m ? [...m.enemigos, ...(m.refuerzos ?? []).map(([, t, n]) => [t, n] as [ResecoId, number])] : oleadas(j.e.defensas).lista.flatMap((o) => o.grupo);
    const veces = j.e.estrellas[id] ?? 0;
    this.ui.abrir({
      titulo: m?.nombre ?? 'Defender la aldea', icono: m ? 'i_ataque' : 'i_defensa', clase: 'alto preparar', alCerrar: () => { this.turno++; },
      cuerpo: () => {
        const hay = TROPA_IDS.filter((t) => (j.e.tropas[t] ?? 0) > 0), listos = j.dragonesListos(), cansados = j.e.dragones.filter((d) => d.fase === 'adulto' && !listos.includes(d));
        const nadie = !Object.values(this.tropas).some(Boolean) && !this.dragones.length;
        this.pronosticar(id);
        return [
          h('p', { class: 'lema' }, m ? m.texto : 'La grieta se abre en la aldea. Tus torres y murallas también pelean. Si cae la Gran Tinaja, los Resecos se llevan una parte de lo guardado.'),
          m ? h('div', { class: 'renglon' }, h('span', { class: 'junto' }, veces ? estrellas(veces, 20) : null, h('small', null, veces ? 'Ya la ganaste: el premio es menor' : 'Premio')), h('span', { class: 'junto' }, precio(m.premio, true, 18), m.huevo && !veces ? h('span', { class: 'cuanto' }, dib(`${m.huevo}_huevo`, 26), h('b', null, 'un huevo')) : null)) : null,
          h('h3', null, m ? `Enemigos en ${REGIONES[m.region].nombre}` : 'Vienen en oleadas'), resumenEnemigos(enemigos),
          h('h3', null, 'Quiénes van'),
          !hay.length && !listos.length ? h('p', { class: 'nota' }, 'No hay nadie listo. Entrena tropas en el cuartel.') : null,
          h('ul', { class: 'van' }, hay.map((t) => {
            const n = this.tropas[t] ?? 0, max = j.e.tropas[t] ?? 0;
            const pon = (v: number) => { this.tropas[t] = Math.max(0, Math.min(max, v)); suena('paso'); this.ui.refrescar(true); };
            return h('li', { class: n ? '' : 'queda' }, retrato(t, 54), h('strong', null, TROPAS[t].nombre), h('div', { class: 'cantidad' }, h('button', { type: 'button', 'aria-label': `Quitar ${TROPAS[t].nombre}`, al: { click: () => pon(n - 1) } }, '−'), h('b', null, `${n}/${max}`), h('button', { type: 'button', 'aria-label': `Agregar ${TROPAS[t].nombre}`, al: { click: () => pon(n + 1) } }, '+')));
          }), listos.map((d) => {
            const va = this.dragones.includes(d.id);
            return h('li', { class: va ? '' : 'queda' }, retrato(`${d.especie}_adulto`, 54), h('strong', null, `${DRAGONES[d.especie].nombre} nv. ${d.nivel}`), h('button', { type: 'button', class: `boton chico ${va ? 'verde' : 'claro'}`, 'aria-pressed': String(va), al: { click: () => { this.dragones = va ? this.dragones.filter((q) => q !== d.id) : [...this.dragones, d.id].slice(-j.maxDragones()); suena('paso'); this.ui.refrescar(true); } } }, va ? 'Va' : 'Llevar'));
          }), cansados.map((d) => h('li', { class: 'queda' }, retrato(`${d.especie}_adulto`, 54), h('strong', null, DRAGONES[d.especie].nombre), h('small', null, 'Descansa ', cuenta(d.descansa!))))),
          h('footer', { class: 'pie' }, h('p', { class: 'pronostico', id: 'pronostico' }, h('small', null, 'Pronóstico'), h('b', null, nadie ? '—' : 'Calculando…')), boton('¡A pelear!', () => void this.empezar(id), { clase: 'grande', no: nadie ? 'Elige quiénes van' : null })),
        ];
      },
    });
  }

  /** Pelea varias veces de mentira, de a poco, para decir qué tan difícil será. */
  private pronosticar(id: string): void {
    const yo = ++this.turno, e = this.ejercito();
    if (!Object.keys(e.tropas).length && !e.dragones.length) return;
    const VECES = 5;
    let gana = 0, k = 0, b: Batalla | null = null;
    const trozo = () => {
      if (yo !== this.turno) return;
      const t = performance.now();
      while (performance.now() - t < 7) {
        if (!b) { b = new Batalla(id, e, 1000 + k * 7919, app.juego); b.auto = true; }
        for (let i = 0; i < 12 && !b.fin; i++) b.paso();
        if (!b.fin) continue;
        if (b.fin.gana) gana++;
        b = null;
        if (++k >= VECES) {
          const [, texto, clase] = PRONOSTICOS.find(([q]) => gana / VECES >= q)!;
          const p = document.getElementById('pronostico');
          if (p) { p.className = `pronostico ${clase}`; p.querySelector('b')!.textContent = texto; }
          return;
        }
      }
      setTimeout(trozo, 9);
    };
    setTimeout(trozo, 60);
  }

  async empezar(id: string): Promise<void> {
    if (this.enCurso) return;
    this.enCurso = true;
    const b = new Batalla(id, this.ejercito(), Date.now() >>> 0, app.juego);
    this.b = b;
    this.ui.cerrar();
    this.ui.mostrarHud(false);
    const cortina = h('div', { class: 'cortina' }, h('strong', null, b.mision?.nombre ?? 'Se abre una grieta'), h('small', null, b.mision ? REGIONES[b.mision.region].nombre : 'Defiende la Gran Tinaja'));
    this.ui.raiz.append(cortina);
    suena('musica:batalla');
    await new Promise((r) => setTimeout(r, 260));
    const s = app.motor.scene, k = 1 / app.motor.scale.zoom;
    if (id === 'defensa') {
      await this.ui.aldea.defender(b);
      this.combate = this.ui.aldea.combate;
    } else {
      s.sleep('Aldea');
      const c = this.ui.campo;
      const creada = new Promise<void>((r) => c.events.once('create', () => r()));
      c.margen = { arriba: 74 * k, abajo: (innerWidth > innerHeight ? 92 : 150) * k };
      s.start('Campo', { b });
      await creada;
      await c.lista;
      this.combate = c.combate;
    }
    this.armarBarra();
    await new Promise((r) => setTimeout(r, 420));
    cortina.classList.add('sale');
    setTimeout(() => cortina.remove(), 320);
    const q = this.combate!;
    q.velocidad = this.doble ? 2 : 1;
    b.auto = this.auto;
    q.alTerminar = (gana) => void this.terminar(gana);
    q.alOleada = (n, de) => this.ui.aviso(`Oleada ${n} de ${de}`);
    await this.ui.dialogo(this.ui.unaVez('batalla', ['Tu gente pelea por su cuenta. Toca el suelo para llevarla a otro lado, o toca a un Reseco para que todos vayan por él.', 'El humo de abajo se junta solo. Con él puedes animar a la tropa, lanzar un ollazo o pedirle un soplo a tu dragón.']));
    q.pausa = false;
    this.reloj = window.setInterval(() => this.pintar(), 100);
  }

  private armarBarra(): void {
    const b = this.b!;
    const poder = (id: string, icono: HTMLElement, texto: string, cuesta: number, fn: () => void) => h('button', { type: 'button', class: 'poder', 'data-id': id, 'data-cuesta': cuesta, al: { click: fn } }, h('span', { class: 'disco' }, icono), h('span', { class: 'rotulo' }, texto), h('span', { class: 'precio-humo' }, String(cuesta)));
    this.barra = h('div', { class: 'hud-batalla' },
      h('header', null, boton('Retirarse', () => this.salir(), { clase: 'chico claro' }), h('p', { class: 'marcador' }, h('span', null, retrato('cardoncho', 30), h('b', { id: 'b-faltan' }, '0')), h('span', null, dib('i_reloj', 22), h('b', { id: 'b-tiempo' }, '0:00'))),
        h('div', { class: 'junto' }, this.interruptor('Auto', () => this.auto, () => { this.auto = !this.auto; b.auto = this.auto; }), this.interruptor('×2', () => this.doble, () => { this.doble = !this.doble; this.combate!.velocidad = this.doble ? 2 : 1; }))),
      h('footer', null, h('div', { class: 'humo', role: 'img', 'aria-label': 'Humo' }, dib('i_humo', 30), h('span', { class: 'tubo' }, h('i', { id: 'b-humo' }), Array.from({ length: HUMO_MAX - 1 }, () => h('s'))), h('b', { id: 'b-humo-n' }, '0')),
        h('div', { class: 'poderes' }, poder('animo', dib('i_ataque', 38), 'Ánimo', CUESTA.animo, () => { if (!b.animar()) this.sinHumo(); else this.combate!.apuntando = false; }), poder('ollazo', dib('i_olla', 40), 'Ollazo', CUESTA.ollazo, () => { if (b.humo < CUESTA.ollazo) { this.sinHumo(); return; } this.combate!.apuntando = !this.combate!.apuntando; suena('toque'); }),
          b.dragones().map((f) => poder(`d${f.id}`, retrato(f.tipo, 46), DRAGONES[f.tipo.replace('_adulto', '') as keyof typeof DRAGONES].soplo.nombre, CUESTA.soplo, () => { if (f.vida <= 0) return; if (!b.soplar(f)) { if (b.humo < CUESTA.soplo) this.sinHumo(); else this.ui.aviso('No hay nadie a su alcance'); } })))));
    this.ui.raiz.append(this.barra);
    this.pintar();
  }

  private interruptor(texto: string, valor: () => boolean, cambia: () => void): HTMLElement {
    const e = h('button', { type: 'button', class: `interruptor ${valor() ? 'activo' : ''}`, 'aria-pressed': String(valor()), al: { click: () => { cambia(); suena('toque'); e.classList.toggle('activo', valor()); e.setAttribute('aria-pressed', String(valor())); } } }, texto);
    return e;
  }

  private sinHumo(): void {
    suena('no');
    this.ui.aviso('Falta humo: se junta solo con el tiempo', 'mal');
  }

  private pintar(): void {
    const b = this.b;
    if (!b || !this.barra) return;
    const t = Math.floor(b.t);
    document.getElementById('b-faltan')!.textContent = String(b.faltan());
    document.getElementById('b-tiempo')!.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    document.getElementById('b-humo')!.style.transform = `scaleX(${(b.humo / HUMO_MAX).toFixed(3)})`;
    document.getElementById('b-humo-n')!.textContent = String(Math.floor(b.humo));
    for (const e of this.barra.querySelectorAll<HTMLElement>('.poder')) {
      const d = e.dataset.id!.startsWith('d') ? b.figuras.find((f) => f.id === Number(e.dataset.id!.slice(1))) : null;
      e.classList.toggle('puede', b.humo >= Number(e.dataset.cuesta) && (!d || d.vida > 0));
      e.classList.toggle('caido', Boolean(d && d.vida <= 0));
      if (e.dataset.id === 'ollazo') { e.classList.toggle('apunta', this.combate!.apuntando); e.querySelector('.rotulo')!.textContent = this.combate!.apuntando ? 'Toca dónde' : 'Ollazo'; }
    }
  }

  /** Pide confirmación antes de retirarse. */
  async salir(): Promise<void> {
    const c = this.combate, b = this.b;
    if (!c || !b || b.fin || c.pausa) return;
    c.pausa = true;
    const n = await this.ui.ventana('¿Retirarse?', [h('p', null, 'Quienes sigan en pie vuelven a la aldea. La batalla se cuenta como perdida.')], [{ texto: 'Seguir peleando', clase: 'verde' }, { texto: 'Retirarse', clase: 'claro' }]);
    c.pausa = false;
    if (n === 1) { b.rendirse(); void this.terminar(false); }
  }

  private async terminar(gana: boolean): Promise<void> {
    const b = this.b, j = app.juego;
    if (!b) return;
    this.b = null;
    clearInterval(this.reloj);
    const r = b.resultado(), f = j.terminarBatalla(r);
    this.barra?.remove();
    this.barra = null;
    suena(gana ? 'musica:nada' : 'musica:nada');
    const lista = (q: Partial<Record<TropaId, number>>) => h('span', { class: 'junto' }, (Object.entries(q) as [TropaId, number][]).map(([t, n]) => h('span', { class: 'cuanto' }, retrato(t, 34), h('b', null, `×${n}`))));
    const caidos = Object.keys(r.caidos).length > 0;
    const defensa = b.id === 'defensa';
    const n = await this.ui.ventana(gana ? (defensa ? '¡La aldea resistió!' : '¡Victoria!') : defensa ? 'La grieta ganó esta vez' : 'Hoy no alcanzó', [
      gana && !defensa ? h('div', { class: 'gran-estrellas' }, estrellas(r.estrellas, 58)) : '',
      gana && !defensa && r.estrellas < 3 ? h('p', { class: 'nota' }, r.estrellas === 1 ? 'Más estrellas: pierde menos gente y gana antes.' : b.t > b.mision!.marca ? `Tercera estrella: gana en menos de ${b.mision!.marca} segundos.` : 'Tercera estrella: pierde menos de un tercio de tu gente.') : '',
      gana ? h('div', { class: 'botin' }, precio(f.premio, true, 34)) : h('p', null, defensa ? 'Se llevaron una parte de lo guardado, pero la aldea sigue en pie.' : 'Entrena más gente, mejora sus armas en la fragua o lleva a un dragón más fuerte.'),
      f.huevo ? h('div', { class: 'botin-huevo' }, dib(`${f.huevo}_huevo`, 120), h('p', null, `¡Encontraste un huevo de ${DRAGONES[f.huevo].nombre}!`)) : '',
      caidos ? h('div', { class: 'renglon' }, h('small', null, 'Cayeron'), lista(r.caidos)) : gana ? h('p', { class: 'nota' }, 'Volvieron todos.') : '',
      Object.keys(f.salvados).length ? h('div', { class: 'renglon' }, h('small', null, 'La curandería salvó a'), lista(f.salvados)) : '',
    ], [{ texto: 'Volver a la aldea', clase: 'verde' }], gana ? 'gana' : 'pierde');
    void n;
    await this.volver(defensa);
    if (gana && b.id === 'cumbre-4' && f.primera) await this.ui.dialogo(['¿Escuchas eso? Es lluvia. Hacía tanto que ya no me acordaba del ruido.', 'El Rey también fue de los nuestros. Quizá ahora pueda descansar.', 'Quedan grietas hondas, y no tienen final. Pero hoy, a mojarse.']);
    else if (!gana && !defensa) this.ui.guiar();
  }

  private async volver(defensa: boolean): Promise<void> {
    const cortina = h('div', { class: 'cortina' });
    this.ui.raiz.append(cortina);
    await new Promise((r) => setTimeout(r, 240));
    if (defensa) this.ui.aldea.terminarDefensa();
    else { app.motor.scene.stop('Campo'); app.motor.scene.wake('Aldea'); }
    this.combate = null;
    this.enCurso = false;
    this.ui.mostrarHud(true);
    this.ui.pintarHud();
    suena('musica:aldea');
    cortina.classList.add('sale');
    setTimeout(() => cortina.remove(), 320);
  }
}
