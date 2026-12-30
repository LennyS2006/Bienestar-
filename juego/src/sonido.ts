import { app } from './app';
import { acorde, leerAcordes, leerVoz, MUSICAS, type Golpe, type Musica, type Seccion, type Timbre } from './datos/musica';
import TABLA from './datos/sonidos.json';

/** Todos los sonidos viven en una sola cinta; la tabla dice dónde empieza y cuánto dura cada uno. */
type Toma = number[];
const TIMBRES = TABLA.timbres as Record<Timbre, Toma[]>;
const GOLPES = TABLA.golpes as Record<Golpe, Toma>;
const EFECTOS = TABLA.efectos as Record<string, Toma[]>;
const AMBIENTES = TABLA.ambientes as Record<string, Toma>;

const FUERZA: Record<string, number> = { X: 1, x: .62, o: .3 };
const VOL_GOLPE: Record<Golpe, number> = { udu_hondo: .62, udu_tapa: .34, udu_dedo: .22, semilla: .24, semilla_f: .3, tambor_g: .62, tambor_m: .46, tambor_a: .34 };
const PAN_GOLPE: Record<Golpe, number> = { udu_hondo: 0, udu_tapa: .14, udu_dedo: .26, semilla: -.34, semilla_f: -.34, tambor_g: 0, tambor_m: -.2, tambor_a: .24 };
/** Suenan mientras se los sopla; los demás se golpean y se apagan solos. */
const SOPLADO = new Set<Timbre>(['ocarina', 'cuerno', 'tinaja']);

type Suceso = { t: number; toca: (t: number) => void };

/** Toca una partitura sin fin, programando un poco por adelantado. */
export class Banda {
  readonly salida: GainNode;
  private cola: Suceso[] = [];
  private forma: string[] = [];
  /** segundos en que empieza la próxima sección */
  private t = 0;
  private paneos = new Map<number, AudioNode>();

  constructor(private ctx: BaseAudioContext, private cinta: AudioBuffer, destino: AudioNode, private m: Musica, private azar: () => number = Math.random) {
    this.salida = ctx.createGain();
    this.salida.connect(destino);
    this.t = ctx.currentTime + .15;
    // eco corto a los dos lados: da un patio alrededor de los instrumentos
    const envio = ctx.createGain(), junta = ctx.createChannelMerger(2), brillo = ctx.createBiquadFilter();
    envio.gain.value = .2; brillo.type = 'lowpass'; brillo.frequency.value = 2400;
    this.salida.connect(envio); envio.connect(brillo);
    [.173, .281].forEach((s, i) => {
      const d = ctx.createDelay(.5), vuelve = ctx.createGain();
      d.delayTime.value = s; vuelve.gain.value = .32;
      brillo.connect(d); d.connect(vuelve); vuelve.connect(d); d.connect(junta, 0, i);
    });
    junta.connect(destino);
    this.eco = [envio, junta];
  }

  private eco: AudioNode[];

  /** Deja listo todo lo que suena antes de ese momento. */
  programar(hasta: number): void {
    for (;;) {
      if (!this.cola.length) {
        if (this.t > hasta) return;
        this.siguiente();
      }
      while (this.cola.length && this.cola[0]!.t <= hasta) { const s = this.cola.shift()!; s.toca(s.t); }
      if (this.cola.length) return;
    }
  }

  /** Baja el volumen y suelta los nodos. */
  callar(s: number): void {
    const t = this.ctx.currentTime;
    this.salida.gain.setValueAtTime(this.salida.gain.value, t);
    this.salida.gain.linearRampToValueAtTime(0, t + s);
    this.cola = [];
    this.t = Infinity;
    setTimeout(() => { this.salida.disconnect(); for (const n of this.eco) n.disconnect(); }, (s + 1.5) * 1000);
  }

  private siguiente(): void {
    if (!this.forma.length) {
      const [a, b] = this.m.respiro;
      if (this.m.formas.length > 1 && this.dio) this.t += a + (b - a) * this.azar();
      this.forma = [...this.m.formas[this.dio ? Math.floor(this.azar() * this.m.formas.length) : 0]!];
      this.dio = true;
    }
    this.componer(this.m.secciones[this.forma.shift()!]!);
  }

  private dio = false;

  /** Pasa una sección a sucesos con hora. Cada nota se corre unos milisegundos, como cuando tocan personas. */
  private componer(s: Seccion): void {
    const paso = 20 / this.m.pulso, t0 = this.t, medios = leerAcordes(s.acordes), compases = medios.length / 2;
    const cola: Suceso[] = [];
    const pon = (c: number, toca: (t: number) => void) => cola.push({ t: Math.max(t0, t0 + c * paso + (this.azar() - .5) * .012), toca });
    const matiz = (c: number) => (.9 + .1 * Math.sin((Math.PI * c) / (compases * 6))) * (.94 + this.azar() * .12);
    for (const v of s.voces) {
      for (const [c, nota, d] of leerVoz(v.notas)) pon(c, (t) => this.nota(v.timbre, nota, t, d * paso, v.vol * matiz(c), v.pan ?? 0));
    }
    if (s.cuerda) {
      const dibujos = s.cuerda.split('|');
      for (let i = 0; i < compases * 6; i++) {
        const k = dibujos[Math.floor(i / 6) % dibujos.length]![i % 6]!;
        if (k === '.') continue;
        const nota = acorde(medios[Math.floor(i / 3)]!)[Number(k)]!;
        pon(i, (t) => this.nota('cuerda', nota, t, paso * 3, (i % 6 === 0 ? .7 : i % 3 === 0 ? .55 : .44) * matiz(i), .16));
      }
    }
    if (s.bajo) {
      for (let c = 0; c < compases * 2; c++) {
        const doble = medios[c - (c % 2)] !== medios[c - (c % 2) + 1], raiz = acorde(medios[c]!)[0]!;
        if (s.bajo === 'largo' && c % 2 && !doble) continue;
        const nota = s.bajo === 'mece' && c % 2 && !doble ? raiz + 7 : raiz;
        const largo = s.bajo === 'largo' ? (doble ? 2.6 : 5) : s.bajo === 'marcha' ? 1.8 : c % 2 ? 1.7 : 2.6;
        // en un parlante chico lo muy grave no existe: se sube una octava
        pon(c * 3, (t) => this.nota('tinaja', nota < 43 ? nota + 12 : nota, t, largo * paso, (c % 2 ? .5 : .66) * matiz(c * 3), 0));
      }
    }
    for (const [g, d] of Object.entries(s.golpes ?? {}) as [Golpe, string][]) {
      const dibujos = d.split('|');
      for (let i = 0; i < compases * 6; i++) {
        const f = FUERZA[dibujos[Math.floor(i / 6) % dibujos.length]![i % 6]!];
        if (f) pon(i, (t) => this.golpe(g, t, f * matiz(i)));
      }
    }
    this.cola = cola.sort((a, b) => a.t - b.t);
    this.t = t0 + compases * 6 * paso;
  }

  private paneo(p: number): AudioNode {
    let n = this.paneos.get(p);
    if (!n) {
      const q = this.ctx.createStereoPanner();
      q.pan.value = p; q.connect(this.salida); this.paneos.set(p, n = q);
    }
    return n;
  }

  private nota(timbre: Timbre, nota: number, t: number, dura: number, vol: number, pan: number): void {
    let s = TIMBRES[timbre][0]!;
    for (const x of TIMBRES[timbre]) if (Math.abs(x[0]! - nota) < Math.abs(s[0]! - nota)) s = x;
    const ritmo = 2 ** ((nota - s[0]!) / 12), f = this.ctx.createBufferSource(), g = this.ctx.createGain();
    const sopla = SOPLADO.has(timbre), fin = t + (sopla ? dura * .94 : dura + .55);
    f.buffer = this.cinta; f.playbackRate.value = ritmo;
    g.gain.setValueAtTime(vol, t);
    g.gain.setTargetAtTime(0, fin, sopla ? .035 : .12);
    f.connect(g); g.connect(this.paneo(pan));
    f.start(t, s[1]!, Math.min(s[2]!, (fin - t + (sopla ? .2 : .6)) * ritmo));
  }

  private golpe(g: Golpe, t: number, fuerza: number): void {
    const [i, d] = GOLPES[g] as [number, number], f = this.ctx.createBufferSource(), v = this.ctx.createGain();
    f.buffer = this.cinta; f.playbackRate.value = .985 + this.azar() * .03;
    v.gain.value = VOL_GOLPE[g] * fuerza;
    f.connect(v); v.connect(this.paneo(PAN_GOLPE[g]));
    f.start(t, i, d);
  }
}

/** Segundos mínimos entre dos del mismo, para que un tumulto no se vuelva ruido. */
const ESPERA: Record<string, number> = { baja: .07, quiebra: .12, rayo: .09, golpazo: .2, aviso: .5, golpe: .065, flecha: .08, lanza: .08, cae: .1, estalla: .12, grieta: .09, pierde: .16, derrumbe: .3, paso: .035, cosecha: .05, habla: .12 };
/** Llevan melodía: ni se desafinan ni compiten con la música. */
const CANTAN = new Set(['encargo', 'nivel', 'cofre', 'nace', 'listo', 'victoria', 'derrota', 'animo', 'marcha', 'foco', 'no', 'soplo_cura', 'soplo_destello', 'soplo_vapor', 'soplo_estrellas', 'soplo_molde', 'poder_llamarada', 'poder_muralla', 'poder_abrazo', 'poder_flechas', 'logro', 'estrella']);
const LUCEN = new Set(['encargo', 'nivel', 'cofre', 'nace', 'victoria', 'derrota', 'logro']);

/** Volumen de la música: acompaña, por debajo de los efectos. */
const VOLUMEN = .6;

class Sonido {
  private ctx: AudioContext | null = null;
  private cinta: AudioBuffer | null = null;
  private efectos!: GainNode;
  private musica!: GainNode;
  private banda: Banda | null = null;
  private quiere: string | null = 'aldea';
  private suena: string | null = null;
  /** en la aldea ya es de noche */
  private noche = false;
  private ultima = new Map<string, number>();
  private recientes: number[] = [];
  private despierto = true;
  private vueltas = new Map<string, { f: AudioBufferSourceNode; g: GainNode; v: number }>();

  /** Carga la cinta y empieza a escuchar al juego. Si el teléfono no puede, el juego sigue en silencio. */
  async iniciar(): Promise<void> {
    try {
      const ctx = this.ctx = new AudioContext({ latencyHint: 'interactive' });
      const freno = ctx.createDynamicsCompressor();
      freno.threshold.value = -12; freno.knee.value = 10; freno.ratio.value = 6; freno.attack.value = .003; freno.release.value = .16;
      freno.connect(ctx.destination);
      this.efectos = ctx.createGain(); this.efectos.connect(freno);
      this.musica = ctx.createGain(); this.musica.gain.value = VOLUMEN; this.musica.connect(freno);
      app.avisos.en('sonido', (id) => this.oye(id));
      app.avisos.en('ambiente', (m) => this.ambiente(m));
      // el navegador no deja sonar nada hasta que alguien toca la pantalla
      const abre = () => { if (this.despierto && ctx.state === 'suspended') void this.ajustar(); };
      for (const e of ['pointerup', 'touchend', 'keydown', 'mousedown']) addEventListener(e, abre, { passive: true });
      this.cinta = await ctx.decodeAudioData(await (await fetch('recursos/sonido.mp3')).arrayBuffer());
      setInterval(() => this.banda?.programar(ctx.currentTime + 1.4), 300);
      void this.ajustar();
    } catch (e) {
      console.warn('Sin sonido', e);
      this.ctx = null;
    }
  }

  /** La app pasa a segundo plano, o vuelve. */
  activa(si: boolean): void {
    this.despierto = si;
    void this.ajustar();
  }

  private oye(id: string): void {
    if (id.startsWith('musica:')) { this.quiere = id === 'musica:nada' ? null : id.slice(7); void this.ajustar(); } else if (id === 'ajuste') { void this.ajustar(); this.efecto('toque'); } else this.efecto(id);
  }

  /** Pone la música que toca y duerme el audio cuando no hace falta. */
  private async ajustar(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    const hace = this.despierto && (app.ajustes.musica || app.ajustes.efectos);
    if (hace && ctx.state !== 'running') void ctx.resume().catch(() => {});
    if (!hace && ctx.state === 'running') void ctx.suspend();
    if (!this.cinta) return;
    const cual = app.ajustes.musica ? (this.quiere === 'aldea' && this.noche ? 'noche' : this.quiere) : null;
    if (cual === this.suena) return;
    this.banda?.callar(cual ? .7 : 1.1);
    this.suena = cual;
    this.banda = cual ? new Banda(ctx, this.cinta, this.musica, MUSICAS[cual]!) : null;
    this.banda?.programar(ctx.currentTime + 1.4);
  }

  /** Lluvia, viento, olas y grillos: cada uno da vueltas sin costura al volumen que le toca. */
  private ambiente(mezcla: Record<string, number>): void {
    const ctx = this.ctx, noche = (mezcla.noche ?? 0) > (this.noche ? .4 : .6);
    if (noche !== this.noche) { this.noche = noche; void this.ajustar(); }
    if (!ctx || !this.cinta || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    for (const id of Object.keys(AMBIENTES)) {
      const v = app.ajustes.efectos ? mezcla[id] ?? 0 : 0;
      let q = this.vueltas.get(id);
      if (v < 0.01 && !q) continue;
      if (!q) {
        const [i, d] = AMBIENTES[id] as [number, number], f = ctx.createBufferSource(), g = ctx.createGain();
        f.buffer = this.cinta; f.loop = true; f.loopStart = i; f.loopEnd = i + d;
        g.gain.value = 0;
        f.connect(g); g.connect(this.efectos);
        f.start(t, i + Math.random() * d);
        this.vueltas.set(id, q = { f, g, v: 0 });
      }
      if (Math.abs(q.v - v) > 0.004) { q.v = v; q.g.gain.setTargetAtTime(v, t, .8); }
      else if (v < 0.01) { this.vueltas.delete(id); q.f.stop(t + 3); const g = q.g; setTimeout(() => g.disconnect(), 3500); }
    }
  }

  private efecto(id: string): void {
    const ctx = this.ctx, tomas = EFECTOS[id];
    if (!ctx || !this.cinta || !app.ajustes.efectos || !tomas || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (t - (this.ultima.get(id) ?? -9) < (ESPERA[id] ?? .04)) return;
    this.recientes = this.recientes.filter((q) => t - q < .25);
    if (this.recientes.length > 9 && !LUCEN.has(id)) return;
    this.ultima.set(id, t);
    this.recientes.push(t);
    const [i, d] = tomas[Math.floor(Math.random() * tomas.length)] as [number, number], f = ctx.createBufferSource(), g = ctx.createGain();
    f.buffer = this.cinta;
    if (!CANTAN.has(id)) f.playbackRate.value = .94 + Math.random() * .12;
    // si ya suenan muchos a la vez, cada uno baja un poco
    g.gain.value = 1 / Math.sqrt(1 + Math.max(0, this.recientes.length - 3) * .35);
    f.connect(g); g.connect(this.efectos);
    f.start(t, i, d);
    if (LUCEN.has(id)) {
      const v = this.musica.gain;
      v.cancelScheduledValues(t); v.setTargetAtTime(VOLUMEN * .35, t, .06); v.setTargetAtTime(VOLUMEN, t + d * .8, .5);
    }
  }
}

export const sonido = new Sonido();
