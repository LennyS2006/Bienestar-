import Phaser from 'phaser';
import { vibra } from '../android';
import { app, avisar, intentar, suena } from '../app';
import { ADORNOS, EDIFICIOS, OBSTACULOS, TERRENOS } from '../datos/edificios';
import { REGIONES } from '../datos/misiones';
import { HEROES, TROPA_IDS } from '../datos/tropas';
import type { Batalla } from '../nucleo/batalla';
import type { Juego } from '../nucleo/juego';
import { CENTRO, FILAS, LADO, MITAD, PARCELA, PARCELAS, casilla, centroParcela, enMapa, parcelaDe } from '../nucleo/mundo';
import { Terreno } from '../nucleo/terreno';
import type { Dragon, HeroeId, Pieza, Recurso } from '../nucleo/tipos';
import { corto, duracion } from '../nucleo/util';
import { Acampe } from './acampe';
import { Cielo, type Fuente } from './cielo';
import { Combate } from './combate';
import { Compania } from './compania';
import { fuenteCifras, PALETA } from './fabricar';
import { Fauna } from './fauna';
import { Gestos } from './gestos';
import { DIBUJOS, ponPieza } from './hojas';
import { Isla, NIEBLA, dibujoDe } from './isla';
import { aCasillaX, aCasillaY, aPantallaX, aPantallaY, acerca, enPantalla } from './iso';
import { Obras } from './obras';
import { Paseante } from './paseantes';
import { Vivo } from './vivo';

const ICONO: Record<Recurso, string> = { oro: 'i_moneda', madera: 'i_madera', barro: 'i_barro', piedra: 'i_piedra', comida: 'i_comida' };
const MONTE = new Set(Object.keys(OBSTACULOS));
/** cuánto se mece cada planta con el viento */
const MECE: Record<string, number> = { roble: 1, pino: 0.8, pino_nevado: 0.6, abedul: 1.3, palmera: 1.7, sauce: 1.5, jacaranda: 1, ceibo: 1, otono: 1.1, naranjo: 0.9, cipres: 1.2, arbusto: 0.7, bayas: 0.7, flores_a: 1.4, flores_b: 1.4, juncos: 1.8 };

/** a qué paso anda cada uno por la aldea */
/** Lo que contesta cada animal cuando se lo acaricia. */
const VOCES: Record<string, string> = { gallina: 'coc', cerdito: 'oinc', gato: 'miau', pato: 'cuac', carpincho: 'oinc', llama: 'toque', armadillo: 'toque' };
const PASEO: Record<string, number> = { gallina: 0.5, cerdito: 0.5, jinete: 0.9, armadillo: 0.9, gato: 0.95, carpincho: 0.45, pato: 0.4, velero: 0.6 };
/** edificios que a veces tienen algo listo aunque no produzcan */
const DAN = new Set(['nidal', 'embarcadero', 'horno']);

interface Vista {
  p: Pieza;
  img: Phaser.GameObjects.Image;
  dibujo: string;
  vivo: Vivo | null;
  /** en obra, o en tierra ajena: ni humo ni luces */
  apagada: boolean;
  marcas: Phaser.GameObjects.Image[];
  burbuja?: Phaser.GameObjects.Image;
  reloj?: { barra: Phaser.GameObjects.Graphics; texto: Phaser.GameObjects.Text };
  obrero?: Paseante;
}

interface Fantasma {
  t: string;
  id: number;
  x: number;
  y: number;
  img: Phaser.GameObjects.Image;
  vivo: Vivo | null;
  piso: Phaser.GameObjects.Image[];
  agarre: { x: number; y: number };
  no: string | null;
}

/** La aldea: dibuja la isla, las piezas y la gente, y traduce los toques en acciones. */
export class Aldea extends Phaser.Scene {
  j!: Juego;
  /** mirando la aldea de otra persona: no se puede tocar nada */
  visita = false;
  gestos!: Gestos;
  combate: Combate | null = null;
  private isla!: Isla;
  /** los Resecos instalados cerca, si hay */
  private acampe: Acampe | null = null;
  /** cuando se pelea en su campamento: sus tiendas, y la cámara que va con la gente */
  private obras: Obras | null = null;
  private compania: Compania | null = null;
  private cielo!: Cielo;
  private fauna!: Fauna;
  private vistas = new Map<number, Vista>();
  private gente: Paseante[] = [];
  private bichos = new Map<number, { p: Paseante; hambre?: Phaser.GameObjects.Image; fase: string }>();
  /** dragones que se están yendo a volar lejos */
  private salen: Paseante[] = [];
  private vueltos = 0;
  private terreno = new Terreno(LADO, LADO);
  /** lo mismo para los que nadan */
  private charco = new Terreno(LADO, LADO);
  private libres: [number, number][] = [];
  private orillas: [number, number][] = [];
  private hondos: [number, number][] = [];
  private sucio = true;
  private fantasma: Fantasma | null = null;
  private brocha: { t: string; ultima: string } | null = null;
  private borde!: Phaser.GameObjects.Graphics;
  private carteles: Phaser.GameObjects.GameObject[] = [];
  private marca!: Phaser.GameObjects.Graphics;
  private elegida: number | null = null;
  private guia: Phaser.GameObjects.Image | null = null;
  private guiaId: number | null = null;
  private nubes: Phaser.GameObjects.Image[] = [];
  private polvo!: Phaser.GameObjects.Particles.ParticleEmitter;
  private chispas!: Phaser.GameObjects.Particles.ParticleEmitter;
  private seg = 0;
  private readonly vista = new Phaser.Geom.Rectangle();
  private bajas: (() => void)[] = [];

  constructor() {
    super('Aldea');
  }

  init(d: { j?: Juego; visita?: boolean }) {
    this.j = d.j ?? app.juego;
    this.visita = d.visita ?? false;
    this.vistas = new Map();
    this.gente = [];
    this.bichos = new Map();
    this.salen = [];
    this.fantasma = null;
    this.brocha = null;
    this.combate = null;
    this.acampe = null;
    this.obras = null;
    this.compania = null;
    this.elegida = null;
    this.guia = null;
    this.guiaId = null;
    this.nubes = [];
    this.carteles = [];
    this.sucio = true;
  }

  create() {
    fuenteCifras(this);
    this.cameras.main.setBackgroundColor(0x3a8bc9);
    this.isla = new Isla(this, this.j, this.visita, app.ajustes.liviano);
    this.borde = this.add.graphics().setDepth(-900);
    this.marca = this.add.graphics().setDepth(-880);
    for (const p of this.j.e.piezas) this.crear(p);
    this.polvo = this.add.particles(0, 0, 'punto', { emitting: false, speed: { min: 30, max: 130 }, angle: { min: 180, max: 360 }, lifespan: { min: 400, max: 900 }, scale: { start: 0.7, end: 0 }, alpha: { start: 0.55, end: 0 }, tint: 0xd8b48a, gravityY: 60 }).setDepth(900);
    this.chispas = this.add.particles(0, 0, 'punto', { emitting: false, speed: { min: 60, max: 240 }, lifespan: { min: 500, max: 1100 }, scale: { start: 0.45, end: 0 }, tint: [0xffc64a, 0xff8a3a, 0xfff0b8], blendMode: 'ADD', gravityY: 120 }).setDepth(901);
    this.cielo = new Cielo(this, app.ajustes);
    this.fauna = new Fauna(this, this.cielo, () => [...this.vistas.values()].filter((v) => v.p.t.startsWith('flores') || v.p.t === 'macetas' || v.p.t === 'bayas' || v.p.t === 'jacaranda' || v.p.t === 'huerta').map((v) => v.img), (x, y) => (enMapa(x, y) ? this.j.suelo(x, y).startsWith('agua') : !this.isla.orilla(x, y)));
    for (let i = 0; i < 3; i++) this.nubes.push(this.add.image(600 + i * 1500, -700 + i * 650, 'nube').setScale(2.6 + i * 0.5, 2).setAlpha(0.5).setDepth(400));

    this.gestos = new Gestos(this, { x0: 300, y0: -LADO * 28, x1: LADO * 128 - 300, y1: LADO * 28 });
    this.gestos.alTocar = (x, y) => this.tocar(x, y);
    this.gestos.alMantener = (x, y) => this.mantener(x, y);
    this.gestos.alArrastrar = (f, x, y) => this.arrastrar(f, x, y);
    this.medir();
    const c = aPantallaX(MITAD, MITAD - 0.6);
    this.gestos.x = c;
    // lo primero que hay que tocar es la huerta: la barra de arriba no tiene que tapar su flecha
    const empieza = !this.visita && this.j.encargosActivos()[0]?.id === 'cosecha';
    this.gestos.y = aPantallaY(MITAD + 0.4, MITAD - 0.6) - (empieza ? 215 : 90);
    this.gestos.zoom = this.zoomBase();
    this.gestos.actualizar(0);
    this.scale.on('resize', this.medir, this);

    const a = this.j.avisos;
    this.bajas = this.visita ? [] : [
      a.en('pieza', ({ que, p }) => { if (que === 'nueva') this.nace(p); else if (que === 'quita') this.quita(p); else this.refrescar(p); this.vecinas(p); this.sucio = true; }),
      a.en('termina', (p) => this.celebra(p)),
      a.en('cosecha', ({ p, rec, n }) => { const v = this.vistas.get(p.id); if (v) { this.sube(v, `+${n}`, ICONO[rec]); this.rebota(v); this.burbuja(v); } }),
      a.en('gana', ({ costo, p }) => { const v = p && this.vistas.get(p.id); let k = 0; if (v) for (const [r, n] of Object.entries(costo)) this.sube(v, `+${Math.round(n)}`, r === 'brasa' ? 'i_brasa' : ICONO[r as Recurso], k++ * 220); }),
      a.en('suelo', (l) => { for (const i of l) this.isla.piso.cambia(i % LADO, Math.floor(i / LADO)); }),
      a.en('parcela', (i) => this.abrirParcela(i)),
      a.en('dragon', ({ que, d }) => { this.sucio = true; const b = this.bichos.get(d.id); if (b && que !== 'nace') this.chispas.explode(que === 'come' ? 6 : 40, b.p.s.x, b.p.s.y - 50); if (que === 'nace') { const h = this.j.hechos('horno')[0]; const v = h && this.vistas.get(h.id); if (v) this.chispas.explode(60, v.img.x, v.img.y - 80); } }),
      a.en('entrena', () => { this.sucio = true; }),
      a.en('cambio', () => this.carteleria()),
      a.en('campamento', () => this.ponerCampamento()),
    ];
    this.events.once('shutdown', () => { this.isla.piso.destruir(); this.cielo.destruir(); this.fauna.destruir(); for (const b of this.bajas) b(); this.scale.off('resize', this.medir, this); });
    this.ponerCampamento();
    this.carteleria();
    this.pulso();
  }

  // ------------------------------------------------------------ suelo

  private abrirParcela(i: number) {
    const x0 = (i % FILAS) * PARCELA, y0 = Math.floor(i / FILAS) * PARCELA;
    for (let y = y0; y < y0 + PARCELA; y++) for (let x = x0; x < x0 + PARCELA; x++) this.isla.piso.cambia(x, y);
    for (const v of this.vistas.values()) if (parcelaDe(v.p.x, v.p.y) === i) v.img.clearTint();
    const c = centroParcela(i);
    this.polvo.explode(40, aPantallaX(c.x, c.y), aPantallaY(c.x, c.y));
    this.gestos.irA(aPantallaX(c.x, c.y), aPantallaY(c.x, c.y));
    this.sucio = true;
    this.carteleria();
  }

  /** Pone o saca el campamento, según diga la partida. */
  private ponerCampamento() {
    const c = this.visita ? null : this.j.e.campamento;
    if ((this.acampe?.c ?? null) === c) return;
    this.acampe?.destruir();
    this.acampe = c && new Acampe(this, this.j, c);
    this.isla.acampar(c);
    this.carteleria();
  }

  /** Lleva la vista al campamento. */
  irACampamento(dura = 700) {
    const c = this.j.e.campamento, p = c && enPantalla(c.x, c.y);
    if (p) this.gestos.irA(p.sx, p.sy - 20, this.zoomBase(), dura);
  }

  /** Línea del borde de la aldea y carteles de parcelas en venta. */
  private carteleria() {
    if (this.visita) return;
    const g = this.borde.clear();
    g.lineStyle(5, 0xfbf1de, 0.55);
    const raya = (x0: number, y0: number, x1: number, y1: number) => {
      // línea de puntos sobre la rejilla
      for (let k = 0; k < PARCELA * 2; k += 2) {
        const a = k / (PARCELA * 2), b = (k + 1.1) / (PARCELA * 2);
        const X0 = x0 + (x1 - x0) * a, Y0 = y0 + (y1 - y0) * a, X1 = x0 + (x1 - x0) * b, Y1 = y0 + (y1 - y0) * b;
        g.lineBetween(aPantallaX(X0, Y0), aPantallaY(X0, Y0), aPantallaX(X1, Y1), aPantallaY(X1, Y1));
      }
    };
    for (let i = 0; i < PARCELAS; i++) {
      if (!this.j.parcelaAbierta(i)) continue;
      const px = i % FILAS, py = Math.floor(i / FILAS), x = px * PARCELA, y = py * PARCELA;
      const cerrada = (a: number, b: number) => a < 0 || b < 0 || a >= FILAS || b >= FILAS ? false : !this.j.parcelaAbierta(b * FILAS + a);
      if (cerrada(px + 1, py)) raya(x + PARCELA, y, x + PARCELA, y + PARCELA);
      if (cerrada(px - 1, py)) raya(x, y, x, y + PARCELA);
      if (cerrada(px, py + 1)) raya(x, y + PARCELA, x + PARCELA, y + PARCELA);
      if (cerrada(px, py - 1)) raya(x, y, x + PARCELA, y);
    }
    // con las más cercanas alcanza: en una isla tan grande serían demasiados carteles
    const abiertas = this.enVenta().slice(0, 5);
    const { costo, tinaja } = this.j.costoParcela();
    // solo cuando alcanza: antes serían ruido
    const vende = tinaja <= this.j.tinaja && !this.j.falta(costo) && this.j.e.encargos.length >= 3;
    const firma = `${abiertas.join()}|${costo.oro}|${vende}`;
    if (this.borde.getData('firma') === firma) return;
    this.borde.setData('firma', firma);
    for (const c of this.carteles) c.destroy();
    this.carteles = [];
    if (!vende) return;
    for (const i of abiertas) {
      const c = centroParcela(i), sx = aPantallaX(c.x, c.y), sy = aPantallaY(c.x, c.y);
      const fondo = this.add.image(sx, sy - 40, 'burbujas', 'i_moneda').setOrigin(0.5, 0.9).setDepth(950).setScale(0.85);
      const t = this.add.text(sx, sy - 34, corto(costo.oro!), { fontFamily: 'Grandstander', fontSize: '34px', fontStyle: '700', color: '#fff', stroke: '#2b1a14', strokeThickness: 8 }).setOrigin(0.5, 0).setDepth(951);
      this.carteles.push(fondo, t);
    }
  }

  /** Las parcelas que se pueden comprar ahora, de la más cercana a la más lejana. */
  private enVenta(): number[] {
    const lejos = (i: number) => { const c = centroParcela(i); return Math.hypot(c.x - MITAD, c.y - MITAD) + (this.j.suelo(c.x, c.y).startsWith('agua') ? 9 : 0); };
    return [...Array(PARCELAS).keys()].filter((i) => this.j.parcelaVecina(i) && !this.j.acampan(i)).sort((a, b) => lejos(a) - lejos(b));
  }

  parcelaCercana(): number | undefined { return this.enVenta()[0]; }

  // ------------------------------------------------------------ piezas

  private centro(p: { t: string; x: number; y: number }): [number, number] {
    const [w, h] = this.j.tam(p);
    return [p.x + w / 2, p.y + h / 2];
  }

  private dibujoDe(p: Pieza): string { return dibujoDe(this.j, p); }

  private crear(p: Pieza): Vista {
    const v: Vista = { p, img: this.add.image(0, 0, 'mundo', 'barril'), dibujo: '', vivo: null, apagada: false, marcas: [] };
    this.vistas.set(p.id, v);
    this.refrescar(p);
    return v;
  }

  private refrescar(p: Pieza) {
    const v = this.vistas.get(p.id);
    if (!v) return;
    v.p = p;
    const [cx, cy] = this.centro(p), sx = aPantallaX(cx, cy), sy = aPantallaY(cx, cy);
    const nueva = p.obra === 'nueva';
    const d = nueva ? 'obra' : this.dibujoDe(p);
    if (v.dibujo !== d) { ponPieza(v.img, d); v.dibujo = d; v.vivo?.destruir(); v.vivo = Vivo.de(this, v.img, d); }
    v.apagada = Boolean(p.obra) || !(this.visita || this.j.abierta(p.x, p.y));
    const [w, h] = this.j.tam(p);
    v.img.setPosition(sx, sy).setDepth(cx - cy).setScale(nueva ? Math.max(0.62, Math.max(w, h) / 2.1) : 1);
    if (!this.j.abierta(p.x, p.y) && !this.visita) v.img.setTint(NIEBLA);
    // cada nivel tiene su aspecto; por los que no lo tienen lleva estrellas en la esquina de adelante
    const n = EDIFICIOS[p.t] && p.t !== 'centro' && !nueva ? p.n - Number(/_(\d)$/.exec(d)?.[1] ?? 1) : 0;
    while (v.marcas.length > n) v.marcas.pop()!.destroy();
    while (v.marcas.length < n) v.marcas.push(this.add.image(0, 0, 'iconos', 'i_estrella').setScale(0.26));
    const ex = aPantallaX(p.x + w, p.y), ey = aPantallaY(p.x + w, p.y);
    v.marcas.forEach((m, k) => m.setPosition(ex + (k - (n - 1) / 2) * 24, ey - 12).setDepth(cx - cy + 0.4));
    this.obra(v);
    this.burbuja(v);
  }

  /** Reloj y albañil de una obra. */
  private obra(v: Vista) {
    const { p } = v;
    if (p.obra && !v.reloj && !this.visita) {
      v.reloj = {
        barra: this.add.graphics().setDepth(960),
        texto: this.add.text(0, 0, '', { fontFamily: 'Grandstander', fontSize: '30px', fontStyle: '700', color: '#fff', stroke: '#2b1a14', strokeThickness: 7 }).setOrigin(0.5, 1).setDepth(961),
      };
      const [w] = this.j.tam(p);
      const o = new Paseante(this, Math.random() < 0.5 ? 'aldeano' : 'aldeana', p.x + w + 0.25, p.y - 0.1, 0.9);
      o.trabaja = true;
      const [cx, cy] = this.centro(p);
      o.mira(cx, cy);
      v.obrero = o;
    } else if (!p.obra && v.reloj) {
      v.reloj.barra.destroy();
      v.reloj.texto.destroy();
      delete v.reloj;
    }
    if (!p.obra && v.obrero) { v.obrero.vete(); delete v.obrero; }
    else if (v.obrero) { const [w] = this.j.tam(p); v.obrero.x = p.x + w + 0.25; v.obrero.y = p.y - 0.1; }
    if (v.reloj) this.relojes(v);
  }

  private alto(v: Vista): number {
    return v.img.y - v.img.displayHeight * v.img.originY;
  }

  private relojes(v: Vista) {
    const { p, reloj } = v;
    if (!reloj || !p.fin) return;
    const total = (p.obra === 'despeje' ? OBSTACULOS[p.t].seg : this.j.segNivel(p.t, p.obra === 'mejora' ? p.n + 1 : 1)) * 1000;
    const queda = Math.max(0, p.fin - this.j.ahora());
    const y = Math.max(this.alto(v), v.img.y - 190) - 6, x = v.img.x, k = 1 - queda / Math.max(1, total), W = 120;
    reloj.barra.clear().fillStyle(0x2b1a14, 0.85).fillRoundedRect(x - W / 2 - 4, y - 4, W + 8, 22, 10).fillStyle(0xfbf1de, 0.3).fillRoundedRect(x - W / 2, y, W, 14, 7).fillStyle(PALETA.mostaza, 1).fillRoundedRect(x - W / 2, y, Math.max(14, W * k), 14, 7);
    const t = duracion(queda / 1000);
    if (reloj.texto.text !== t) reloj.texto.setText(t);
    reloj.texto.setPosition(x, y - 6);
  }

  /** Qué icono flota sobre un edificio que tiene algo para dar, o null. */
  private ofrece(p: Pieza): string | null {
    if (this.visita || this.combate || p.obra) return null;
    const rec = EDIFICIOS[p.t]?.produce, { e } = this.j, t = this.j.ahora();
    if (rec) return this.j.maduro(p) ? ICONO[rec] : null;
    if (p.t === 'nidal') return e.cria && e.cria.fin <= t ? 'i_huevo' : e.vuelos.some((v) => v.fin <= t) ? 'i_vuelo' : null;
    if (p.t === 'embarcadero') return this.j.boteListo() ? 'i_cofre' : null;
    if (p.t === 'horno') return Object.values(e.huevos).some((n) => n > 0) && e.dragones.filter((d) => d.fase === 'huevo').length < this.j.nidos() && e.dragones.length < this.j.lugarDragones() ? 'i_huevo' : null;
    return null;
  }

  private burbuja(v: Vista) {
    const hay = this.ofrece(v.p);
    if (hay && v.burbuja && v.burbuja.frame.name !== hay) v.burbuja.setFrame(hay);
    if (hay && !v.burbuja) {
      v.burbuja = this.add.image(v.img.x, 0, 'burbujas', hay).setOrigin(0.5, 0.92).setDepth(940);
      v.burbuja.setData('fase', Math.random() * 6);
    } else if (!hay && v.burbuja) { v.burbuja.destroy(); delete v.burbuja; }
    if (v.burbuja) { v.burbuja.x = v.img.x; v.burbuja.setData('y', Math.max(this.alto(v), v.img.y - 210) + 34); }
  }

  private nace(p: Pieza) {
    const v = this.crear(p);
    this.polvo.explode(18, v.img.x, v.img.y);
    v.img.setScale(v.img.scaleX, v.img.scaleY * 0.6);
    this.tweens.add({ targets: v.img, scaleY: v.img.scaleX, duration: 420, ease: 'Back.easeOut' });
  }

  private quita(p: Pieza) {
    const v = this.vistas.get(p.id);
    if (!v) return;
    this.vistas.delete(p.id);
    v.reloj?.barra.destroy();
    v.reloj?.texto.destroy();
    v.obrero?.vete();
    v.burbuja?.destroy();
    for (const m of v.marcas) m.destroy();
    v.vivo?.destruir();
    this.polvo.explode(14, v.img.x, v.img.y - 10);
    this.tweens.add({ targets: v.img, scaleX: 0.7, scaleY: 0.2, alpha: 0, duration: 260, onComplete: () => v.img.destroy() });
    if (this.elegida === p.id) this.elegir(null);
    if (this.guiaId === p.id) this.senalar(null);
  }

  private vecinas(p: Pieza) {
    if (p.t !== 'muralla' && p.t !== 'cerca' && !p.t.startsWith('torre')) return;
    for (const v of this.vistas.values()) if (v.p !== p && (v.p.t === 'muralla' || v.p.t === 'cerca') && Math.abs(v.p.x - p.x) + Math.abs(v.p.y - p.y) < 4) this.refrescar(v.p);
  }

  private celebra(p: Pieza) {
    const v = this.vistas.get(p.id);
    if (!v) return;
    suena('listo');
    this.chispas.explode(36, v.img.x, v.img.y - 40);
    this.rebota(v);
    this.sucio = true;
  }

  private rebota(v: Vista) {
    this.tweens.killTweensOf(v.img);
    const s = v.p.obra === 'nueva' ? v.img.scaleX : 1;
    v.img.setScale(s);
    this.tweens.add({ targets: v.img, scaleX: s * 1.05, scaleY: s * 0.93, duration: 90, yoyo: true, ease: 'Sine.easeInOut' });
  }

  private corazon(x: number, y: number) {
    const i = this.add.image(x, y, 'iconos', 'i_corazon').setScale(0.1).setDepth(945).setAlpha(0.95);
    this.tweens.add({ targets: i, y: y - 90, x: x + (Math.random() - 0.5) * 40, alpha: { from: 1, to: 0, ease: 'Expo.easeIn' }, scale: { from: 0.12, to: 0.34 }, duration: 1500, ease: 'Sine.easeOut', onComplete: () => i.destroy() });
  }

  /** Un número que sube y se desvanece. */
  private sube(v: Vista, texto: string, icono: string, espera = 0) {
    const k = Phaser.Math.Clamp(0.62 / acerca(this), 0.55, 1.5), y = Math.max(this.alto(v), v.img.y - 210);
    const t = this.add.bitmapText(8 * k, 0, 'cifras', texto).setOrigin(0, 0.5).setScale(k), i = this.add.image(0, 0, 'iconos', icono).setScale(0.55 * k).setOrigin(1, 0.5);
    const c = this.add.container(v.img.x - t.width * k * 0.3, y, [i, t]).setDepth(980).setAlpha(espera ? 0 : 1);
    this.tweens.add({ targets: c, y: y - 90 * k, alpha: { from: 1, to: 0, ease: 'Expo.easeIn' }, delay: espera, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => c.destroy() });
  }

  // ------------------------------------------------------------ toques

  private toque(sx: number, sy: number): Vista | null {
    const lista = [...this.vistas.values()].filter((v) => {
      const { x, y, displayWidth: w, displayHeight: h, originX: ox, originY: oy } = v.img;
      return sx >= x - w * ox && sx <= x + w * (1 - ox) && sy >= y - h * oy && sy <= y + h * (1 - oy);
    }).sort((a, b) => b.img.depth - a.img.depth);
    for (const v of lista) {
      const { x, y, displayWidth: w, displayHeight: h, originX: ox, originY: oy, scaleX, scaleY } = v.img;
      const a = this.textures.getPixelAlpha(Math.floor((sx - x + w * ox) / scaleX), Math.floor((sy - y + h * oy) / scaleY), 'mundo', v.dibujo);
      if ((a ?? 0) > 190) return v;
    }
    const q = this.j.piezaEn(Math.floor(aCasillaX(sx, sy)), Math.floor(aCasillaY(sx, sy)));
    return q ? this.vistas.get(q.id) ?? null : null;
  }

  private tocar(sx: number, sy: number) {
    if (this.combate) { this.combate.tocar(aCasillaX(sx, sy), aCasillaY(sx, sy)); this.compania?.toca(); return; }
    if (this.visita) return;
    if (this.fantasma) { const [w, h] = this.j.tam(this.fantasma); this.ponerFantasma(Math.round(aCasillaX(sx, sy) - w / 2), Math.round(aCasillaY(sx, sy) - h / 2)); return; }
    const x = Math.floor(aCasillaX(sx, sy)), y = Math.floor(aCasillaY(sx, sy));
    // primero las burbujas: son lo que más se toca
    const alcance = 62;
    for (const v of this.vistas.values()) {
      const b = v.burbuja;
      if (!b || Math.hypot(sx - b.x, sy - (b.y - 60 * b.scaleY)) >= alcance * b.scaleX) continue;
      if (EDIFICIOS[v.p.t].produce) this.cosechar(v.p);
      else { suena('toque'); this.elegir(v.p.id); app.avisos.emitir('tocaPieza', v.p); }
      return;
    }
    for (const [id, b] of this.bichos) {
      const h = b.p.s;
      if (Math.abs(sx - h.x) < 70 && sy < h.y + 20 && sy > h.y - 130) { const d = this.j.e.dragones.find((q) => q.id === id); if (d) { suena('toque'); app.avisos.emitir('tocaDragon', d); return; } }
    }
    const heroe = this.gente.find((p) => p.id in HEROES && Math.abs(sx - p.s.x) < 46 && sy < p.s.y + 14 && sy > p.s.y - 110);
    if (heroe) { suena('toque'); app.avisos.emitir('tocaHeroe', heroe.id as HeroeId); return; }
    const animal = this.gente.find((p) => p.id in VOCES && Math.abs(sx - p.s.x) < 34 && sy < p.s.y + 14 && sy > p.s.y - 52);
    if (animal) { animal.brinca(); this.corazon(animal.s.x, animal.s.y - 46); suena(VOCES[animal.id]); return; }
    if (this.acampe?.toca(sx, sy)) { this.elegir(null); suena('foco'); app.avisos.emitir('tocaCampamento', undefined); return; }
    if (enMapa(x, y) && !this.j.abierta(x, y)) { this.elegir(null); suena('toque'); app.avisos.emitir('tocaParcela', parcelaDe(x, y)); return; }
    const v = this.toque(sx, sy);
    if (!v || !this.j.abierta(v.p.x, v.p.y)) { this.elegir(null); app.avisos.emitir('tocaPieza', null); return; }
    if (EDIFICIOS[v.p.t]?.produce && this.j.maduro(v.p) && !v.p.obra) { this.cosechar(v.p); return; }
    suena('toque');
    this.rebota(v);
    this.elegir(v.p.id);
    app.avisos.emitir('tocaPieza', v.p);
  }

  private cosechar(p: Pieza) {
    if (intentar(() => this.j.cosechar(p.id))) suena('cosecha');
  }

  cosecharTodo() {
    let n = 0;
    for (const v of this.vistas.values()) if (v.burbuja && EDIFICIOS[v.p.t].produce) { try { this.j.cosechar(v.p.id); n++; } catch { /* no cabe: se queda para después */ } }
    if (n) suena('cosecha');
    else avisar('Tus almacenes están llenos', 'mal');
  }

  maduras(): number {
    let n = 0;
    for (const v of this.vistas.values()) if (v.burbuja && EDIFICIOS[v.p.t].produce) n++;
    return n;
  }

  private mantener(sx: number, sy: number): boolean {
    if (this.visita || this.combate || this.fantasma || this.brocha) return false;
    const v = this.toque(sx, sy);
    if (!v || this.j.esObstaculo(v.p) || !this.j.abierta(v.p.x, v.p.y) || v.p.obra) return false;
    this.mover(v.p);
    return true;
  }

  elegir(id: number | null) {
    this.elegida = id;
    const g = this.marca.clear();
    const p = id === null ? undefined : this.j.pieza(id);
    if (!p) return;
    const [w, h] = this.j.tam(p), m = 0.08;
    const q = [[p.x - m, p.y - m], [p.x + w + m, p.y - m], [p.x + w + m, p.y + h + m], [p.x - m, p.y + h + m]].map(([x, y]) => new Phaser.Math.Vector2(aPantallaX(x, y), aPantallaY(x, y)));
    g.fillStyle(0xffffff, 0.35).fillPoints(q, true, true).lineStyle(6, 0xfbf1de, 1).strokePoints(q, true, true);
  }

  /** Lleva la cámara a una pieza. */
  irA(id: number, zoom?: number) {
    const p = this.j.pieza(id);
    if (!p) return;
    const [cx, cy] = this.centro(p);
    this.gestos.irA(aPantallaX(cx, cy), aPantallaY(cx, cy) - 40, zoom);
  }

  /** Dónde se ve una pieza, en partes de 0 a 1 del ancho y del alto de la pantalla. */
  enPantalla(id: number): { x: number; y: number; w: number; h: number } | null {
    const v = this.vistas.get(id), m = this.cameras.main.worldView;
    if (!v || !m.width) return null;
    const r = v.img.getBounds(), x = Math.max(0, (r.x - m.x) / m.width), y = Math.max(0, (r.y - m.y) / m.height), x1 = Math.min(1, (r.right - m.x) / m.width), y1 = Math.min(1, (r.bottom - m.y) / m.height);
    return x1 - x > 0.02 && y1 - y > 0.02 ? { x, y, w: x1 - x, h: y1 - y } : null;
  }

  /** Flecha que salta sobre una pieza, para guiar a quien empieza. */
  senalar(id: number | null) {
    this.guiaId = id;
    if (id === null) { this.guia?.destroy(); this.guia = null; return; }
    this.guia ??= this.add.image(0, 0, 'flecha_guia').setOrigin(0.5, 1).setDepth(990);
  }

  // ------------------------------------------------------------ colocar y mover

  private libreCerca(t: string, x0: number, y0: number): [number, number] {
    for (let r = 0; r < LADO; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && !this.j.estorba(t, x0 + dx, y0 + dy)) return [x0 + dx, y0 + dy];
    }
    return [x0, y0];
  }

  colocar(t: string) {
    this.cancelar();
    const g = this.gestos;
    const cy = g.mundoY(this.scale.height / 2 + (g.margen.arriba - g.margen.abajo) / 2);
    const [w, h] = this.j.tam({ t });
    const [x, y] = this.libreCerca(t, Math.round(aCasillaX(g.x, cy) - w / 2), Math.round(aCasillaY(g.x, cy) - h / 2));
    this.levantar(t, 0, x, y);
    this.gestos.irA(aPantallaX(x + w / 2, y + h / 2), aPantallaY(x + w / 2, y + h / 2));
  }

  mover(p: Pieza) {
    this.cancelar();
    suena('levanta');
    if (app.ajustes.vibrar) vibra();
    const v = this.vistas.get(p.id)!;
    v.img.setAlpha(0.25);
    this.levantar(p.t, p.id, p.x, p.y);
  }

  private levantar(t: string, id: number, x: number, y: number) {
    this.elegir(null);
    const img = this.add.image(0, 0, 'mundo', 'barril').setDepth(920).setAlpha(0.92);
    const dibujo = id ? this.vistas.get(id)!.dibujo : this.dibujoDe({ id: 0, t, x, y, n: 1 });
    ponPieza(img, dibujo);
    const [w, h] = this.j.tam({ t });
    const piso = Array.from({ length: w * h }, () => this.add.image(0, 0, 'rombo').setDepth(910));
    this.fantasma = { t, id, x, y, img, vivo: Vivo.de(this, img, dibujo), piso, agarre: { x: 0, y: 0 }, no: null };
    this.ponerFantasma(x, y, true);
  }

  private ponerFantasma(x: number, y: number, fuerza = false) {
    const f = this.fantasma!;
    const [w, h] = this.j.tam(f);
    x = Phaser.Math.Clamp(x, 0, LADO - w);
    y = Phaser.Math.Clamp(y, 0, LADO - h);
    if (!fuerza && x === f.x && y === f.y) return;
    f.x = x;
    f.y = y;
    f.no = this.j.estorba(f.t, x, y, f.id);
    const color = f.no ? 0xe0412f : 0x57c26a;
    f.img.setPosition(aPantallaX(x + w / 2, y + h / 2), aPantallaY(x + w / 2, y + h / 2) - 10).setTint(f.no ? 0xffa99c : 0xffffff);
    f.piso.forEach((p, k) => { const a = x + (k % w), b = y + Math.floor(k / w); p.setPosition(aPantallaX(a + 0.5, b + 0.5), aPantallaY(a + 0.5, b + 0.5)).setTint(color); });
    if (!fuerza) suena('paso');
    app.avisos.emitir('colocando', { t: f.t, no: f.no, moviendo: f.id > 0 });
  }

  confirmar() {
    const f = this.fantasma;
    if (!f) return;
    if (f.no) { avisar(f.no, 'mal'); suena('no'); return; }
    if (f.id) {
      if (!intentar(() => { this.j.mover(f.id, f.x, f.y); return true; })) return;
      suena('pone');
      this.cancelar();
      return;
    }
    if (!intentar(() => this.j.construir(f.t, f.x, f.y))) return;
    suena('construye');
    // los adornos se suelen poner de a varios
    const otro = ADORNOS[f.t] && !this.j.porQueNo(f.t);
    if (otro) { const [x, y] = this.libreCerca(f.t, f.x, f.y); this.ponerFantasma(x, y, true); } else this.cancelar();
  }

  cancelar() {
    const f = this.fantasma;
    if (f) {
      f.vivo?.destruir();
      f.img.destroy();
      for (const p of f.piso) p.destroy();
      if (f.id) this.vistas.get(f.id)?.img.setAlpha(1);
      this.fantasma = null;
      app.avisos.emitir('colocando', null);
    }
    if (this.brocha) { this.brocha = null; app.avisos.emitir('pincel', null); }
  }

  /** Pintar suelo, murallas o cercas arrastrando el dedo. `goma` borra adornos y murallas. */
  pincel(t: string) {
    this.cancelar();
    this.elegir(null);
    this.brocha = { t, ultima: '' };
    app.avisos.emitir('pincel', t);
  }

  private arrastrar(fase: 'empieza' | 'sigue' | 'termina', sx: number, sy: number): boolean {
    const f = this.fantasma;
    const cx = aCasillaX(sx, sy), cy = aCasillaY(sx, sy);
    if (f) {
      const [w, h] = this.j.tam(f);
      if (fase === 'empieza') {
        const dentro = cx > f.x - 0.6 && cx < f.x + w + 0.6 && cy > f.y - 0.6 && cy < f.y + h + 0.6;
        const encima = Math.abs(sx - f.img.x) < f.img.displayWidth * 0.32 && sy < f.img.y + 20 && sy > f.img.y - f.img.displayHeight * 0.75;
        if (!dentro && !encima) return false;
        f.agarre = { x: cx - f.x, y: cy - f.y };
        return true;
      }
      if (fase === 'sigue') this.ponerFantasma(Math.round(cx - f.agarre.x), Math.round(cy - f.agarre.y));
      return true;
    }
    const b = this.brocha;
    if (!b) return false;
    if (fase === 'empieza') b.ultima = '';
    const x = Math.floor(cx), y = Math.floor(cy), k = `${x},${y}`;
    if (fase === 'termina' || k === b.ultima) return true;
    b.ultima = k;
    const queda = this.j.piezaEn(x, y);
    if (b.t === 'goma') {
      if (queda && !this.j.esObstaculo(queda) && (ADORNOS[queda.t] || queda.t === 'muralla')) { intentar(() => this.j.quitar(queda.id)); suena('quita'); }
    } else if (TERRENOS[b.t]) {
      if (this.j.suelo(x, y) !== b.t && intentar(() => { this.j.pintar(b.t, x, y); return true; })) suena('paso');
    } else if (!queda && this.j.abierta(x, y) && intentar(() => this.j.construir(b.t, x, y))) suena('pone');
    return true;
  }

  // ------------------------------------------------------------ gente

  private rehacer() {
    this.sucio = false;
    const t = this.terreno, g = this.j.ocupacion();
    this.libres = [];
    this.orillas = [];
    this.hondos = [];
    const agua = (x: number, y: number) => enMapa(x, y) && this.j.suelo(x, y).startsWith('agua');
    for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
      const i = casilla(x, y), mia = this.visita || this.j.abierta(x, y), moja = agua(x, y);
      const ok = mia && !moja && !g[i], nada = mia && moja && !g[i];
      t.celdas[i] = ok ? 0 : 1;
      this.charco.celdas[i] = nada ? 0 : 1;
      if (ok) this.libres.push([x + 0.5, y + 0.5]);
      if (!nada) continue;
      let tierra = 9;
      for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (enMapa(x + a, y + b) && !agua(x + a, y + b)) tierra = Math.min(tierra, Math.max(Math.abs(a), Math.abs(b)));
      (tierra < 3 ? this.orillas : this.hondos).push([x + 0.5, y + 0.5]);
    }
    const quiero: string[] = Object.keys(this.j.e.heroes);
    const vecinos = Math.min(9, Math.floor(this.j.vecinos() / 4) + 1);
    for (let i = 0; i < vecinos; i++) quiero.push(i % 2 ? 'aldeano' : 'aldeana');
    if (this.j.tiene('huerta')) quiero.push('gallina', 'gallina');
    if (this.j.tiene('granero')) quiero.push('cerdito');
    if (this.j.tiene('mercado')) quiero.push('llama');
    if (this.j.tiene('corral')) quiero.push('armadillo', 'armadillo');
    if (this.j.tiene('casa') || this.j.tiene('casona')) quiero.push('gato');
    if (this.j.tinaja > 1) quiero.push('carpincho', 'carpincho');
    if (this.orillas.length > 5) quiero.push('pato', 'pato', 'pato');
    if (this.hondos.length > 7 && this.j.tiene('embarcadero')) quiero.push('velero');
    const cuartel = this.j.hechos('cuartel')[0];
    let soldados = 0;
    for (const q of TROPA_IDS) for (let i = 0; i < Math.min(3, this.j.e.tropas[q] ?? 0) && soldados < 9; i++, soldados++) quiero.push(`*${q}`);
    // reutiliza a quienes ya andan por ahí
    const quedan = [...this.gente];
    this.gente = [];
    for (const id of quiero) {
      const real = id.replace('*', '');
      const i = quedan.findIndex((p) => p.id === real);
      if (i >= 0) { this.gente.push(...quedan.splice(i, 1)); continue; }
      const casa = real in HEROES ? this.j.hechos('casa_heroes')[0] : id.startsWith('*') ? cuartel : undefined;
      const base = casa ? { x: casa.x + 1.5, y: casa.y + 1.5, r: real in HEROES ? 7 : 4.5 } : null;
      const agua = real === 'pato' ? this.orillas : real === 'velero' ? this.hondos : null;
      const l = agua ? agua[Math.floor(Math.random() * agua.length)] : this.lugar(base);
      if (!l) continue;
      const p = new Paseante(this, real, l[0], l[1], PASEO[real] ?? 0.75);
      p.agua = agua !== null;
      p.base = base;
      this.gente.push(p);
    }
    for (const p of quedan) p.vete();
    // nadie se queda encerrado dentro de un edificio nuevo
    for (const p of this.gente) if (!p.agua && t.valor(p.x, p.y)) { const l = this.lugar({ x: p.x, y: p.y, r: 4 }); if (l) [p.x, p.y] = l; }

    const horno = this.j.hechos('horno')[0], nidal = this.j.hechos('nidal')[0], { cria, vuelos } = this.j.e;
    const vivos = new Set<number>();
    for (const d of this.j.e.dragones) {
      if (d.fase === 'huevo') continue;
      const b = this.bichos.get(d.id), v = vuelos.find((q) => q.dragon === d.id), junto = nidal && (v || cria?.de.includes(d.id));
      if (v && v.fin > this.j.ahora()) {
        // salió a volar: se va por el aire y no vuelve hasta que termine
        if (b) { b.hambre?.destroy(); b.p.parte(); this.salen.push(b.p); this.bichos.delete(d.id); }
        continue;
      }
      vivos.add(d.id);
      const base = junto ? { x: nidal.x + 1.5, y: nidal.y + 1.5, r: 3.4 } : horno ? { x: horno.x + 2, y: horno.y + 2, r: d.fase === 'cria' ? 5 : 10 } : d.fase === 'cria' ? { x: CENTRO.x + 2, y: CENTRO.y + 4, r: 6 } : null;
      if (b?.fase === d.fase) { b.p.base = base; if (junto && Math.hypot(b.p.x - base!.x, b.p.y - base!.y) > base!.r + 1) { const l = this.lugar(base); if (l) b.p.volarA(l[0], l[1]); } continue; }
      b?.p.vete();
      b?.hambre?.destroy();
      const l = b ? ([b.p.x, b.p.y] as [number, number]) : this.lugar(base);
      if (!l) continue;
      const p = new Paseante(this, `${d.especie}_${d.fase}`, l[0], l[1], d.fase === 'cria' ? 0.7 : 0.95, true);
      p.base = base;
      if (v) { p.x -= 9; p.y += 9; p.volarA(l[0], l[1]); }
      this.bichos.set(d.id, { p, fase: d.fase });
    }
    for (const [id, b] of this.bichos) if (!vivos.has(id)) { b.p.vete(); b.hambre?.destroy(); this.bichos.delete(id); }
  }

  private lugar(base: { x: number; y: number; r: number } | null): [number, number] | null {
    if (!this.libres.length) return null;
    const cerca = base ? this.libres.filter(([x, y]) => Math.hypot(x - base.x, y - base.y) < base.r) : this.libres;
    const l = cerca.length ? cerca : this.libres;
    return l[Math.floor(Math.random() * l.length)];
  }

  bicho(id: number): Paseante | undefined {
    return this.bichos.get(id)?.p;
  }

  irADragon(id: number, fiesta = false) {
    const b = this.bicho(id);
    if (!b) return;
    this.gestos.irA(b.s.x, b.s.y - 30, Math.max(this.gestos.zoom, this.zoomBase() * 1.15));
    if (fiesta) this.time.delayedCall(420, () => this.chispas.explode(50, b.s.x, b.s.y - 40));
  }

  private hambres() {
    for (const [id, b] of this.bichos) {
      const d = this.j.e.dragones.find((q) => q.id === id) as Dragon | undefined;
      const pide = d && !this.visita && !this.combate && (d.hambre ?? 0) <= this.j.ahora() && (d.fase === 'cria' || d.nivel < this.j.maxNivelDragon()) && !this.j.ocupado(d);
      if (pide && !b.hambre) b.hambre = this.add.image(0, 0, 'burbujas', 'i_comida').setOrigin(0.5, 0.92).setDepth(941);
      else if (!pide && b.hambre) { b.hambre.destroy(); delete b.hambre; }
    }
  }

  // ------------------------------------------------------------ defensa

  /** La pelea ocurre en la propia aldea, o en el campamento de al lado. */
  async defender(b: Batalla): Promise<void> {
    this.cancelar();
    this.elegir(null);
    this.senalar(null);
    for (const p of this.gente) p.s.setVisible(false);
    for (const q of this.bichos.values()) { q.p.s.setVisible(false); q.hambre?.setVisible(false); }
    for (const c of this.carteles) (c as Phaser.GameObjects.Image).setVisible(false);
    if (b.campamento) {
      this.acampe?.pelear(true);
      this.obras = new Obras(this, enPantalla);
      for (const f of b.figuras) if (f.medio) this.obras.poner(f, f.tipo, REGIONES[0].tinte);
    }
    const obras = this.obras;
    this.combate = new Combate(this, b, obras ? { punto: enPantalla, alCaer: (f) => obras.derrumbar(f), alGolpe: (f) => obras.golpe(f), alto: (f) => obras.alto(f) } : {
      punto: enPantalla,
      alCaer: (f) => { const v = this.piezaDeFigura(f.x, f.y); if (v) { this.polvo.explode(24, v.img.x, v.img.y - 20); this.cameras.main.shake(180, 0.004); this.tweens.add({ targets: v.img, alpha: 0.18, scaleY: 0.35, duration: 260 }); } },
      alGolpe: (f) => { const v = this.piezaDeFigura(f.x, f.y); if (v && !this.tweens.isTweening(v.img)) { const x = v.img.x; this.tweens.add({ targets: v.img, x: x + 5, duration: 45, yoyo: true, onComplete: () => v.img.setX(x) }); } },
      alto: (f) => { const v = this.piezaDeFigura(f.x, f.y); return v ? DIBUJOS[v.dibujo].ancla[1] * 0.9 : 70; },
    });
    for (const v of this.vistas.values()) this.burbuja(v);
    await this.combate.preparar();
    if (b.campamento) {
      // primero se mira a dónde hay que ir, y después la cámara va a buscar a la gente
      const q = this.compania = new Compania(this, b, this.gestos, 1300);
      this.gestos.alMover = () => q.arrastra();
      const p = enPantalla(b.campamento.x, b.campamento.y);
      this.gestos.irA(p.sx, p.sy, q.cerca, 0);
      return;
    }
    const c = b.centro!;
    this.gestos.irA(aPantallaX(c.x, c.y), aPantallaY(c.x, c.y), this.zoomBase() * 0.82, 700);
  }

  private piezaDeFigura(x: number, y: number): Vista | undefined {
    const p = this.j.piezaEn(Math.floor(x), Math.floor(y));
    return p && this.vistas.get(p.id);
  }

  terminarDefensa() {
    this.combate?.destruir();
    this.obras?.destruir();
    this.compania?.destruir();
    this.gestos.alMover = null;
    this.combate = this.obras = this.compania = null;
    this.acampe?.pelear(false);
    this.ponerCampamento();
    for (const v of this.vistas.values()) { v.img.setAlpha(1); if (v.p.obra !== 'nueva') v.img.setScale(1); }
    for (const p of this.gente) p.s.setVisible(true);
    for (const q of this.bichos.values()) { q.p.s.setVisible(true); q.hambre?.setVisible(true); }
    for (const c of this.carteles) (c as Phaser.GameObjects.Image).setVisible(true);
    this.sucio = true;
  }

  // ------------------------------------------------------------ cada cuadro

  zoomBase(): number {
    const k = 1 / this.scale.zoom;
    return Phaser.Math.Clamp(Math.min(this.scale.width, this.scale.height) / 1000, 0.21 * k, 0.675 * k);
  }

  private medir() {
    const b = this.zoomBase();
    // de lejos se tiene que ver toda la isla, o casi
    this.gestos.zoomMin = Math.max(b * 0.24, Math.min(b * 0.32, this.scale.width / 6600));
    this.gestos.zoomMax = b * 2.4;
    this.gestos.zoom = Phaser.Math.Clamp(this.gestos.zoom, this.gestos.zoomMin, this.gestos.zoomMax);
  }

  /** Lo que alcanza con mirar una vez por segundo. */
  private pulso() {
    const t = this.j.ahora(), vueltos = this.j.e.vuelos.filter((v) => v.fin <= t).length;
    if (vueltos !== this.vueltos) { this.vueltos = vueltos; this.sucio = true; }
    if (this.sucio) this.rehacer();
    if (!this.combate) this.ponerCampamento();
    for (const v of this.vistas.values()) if (EDIFICIOS[v.p.t]?.produce || v.burbuja || DAN.has(v.p.t)) this.burbuja(v);
    const nido = this.j.e.cria && this.j.e.cria.fin > t && !this.combate && this.vistas.get(this.j.hechos('nidal')[0]?.id);
    if (nido && Math.random() < 0.6) this.corazon(nido.img.x + (Math.random() - 0.5) * 120, nido.img.y - 60);
    this.hambres();
    this.ambiente();
  }

  /** Sonidos de fondo según la hora, el tiempo y qué tan cerca está el mar. */
  private ambiente() {
    const c = this.cielo, n = c.noche, f = c.fuerza, cerca = Phaser.Math.Clamp(this.gestos.zoom / this.zoomBase(), 0.5, 1.4);
    let mar = 0;
    const cx = aCasillaX(this.gestos.x, this.gestos.y), cy = aCasillaY(this.gestos.x, this.gestos.y);
    for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { const x = Math.round(cx + a), y = Math.round(cy + b); if (!enMapa(x, y) || this.j.suelo(x, y).startsWith('agua')) mar += 0.2; }
    app.avisos.emitir('ambiente', { noche: n, olas: (0.12 + mar) * cerca, grillos: Math.max(0, n - 0.35) * 0.9 * (1 - 0.8 * f), lluvia: c.tiempo === 'lluvia' ? f : 0, viento: c.tiempo === 'viento' ? f : c.tiempo === 'nieve' ? 0.45 * f : 0 });
    if (this.combate || c.tiempo === 'lluvia' || Math.random() > 0.07) { if (c.tiempo === 'lluvia' && f > 0.8 && Math.random() < 0.012) this.relampago(); return; }
    suena(n > 0.7 ? (Math.random() < 0.5 ? 'buho' : 'rana') : n < 0.3 ? (Math.random() < 0.18 + mar ? 'gaviota' : 'pajarito') : 'rana');
  }

  private relampago() {
    if (!app.ajustes.liviano) this.cameras.main.flash(260, 214, 228, 255);
    this.time.delayedCall(500 + Math.random() * 900, () => suena('trueno'));
  }

  update(_t: number, dt: number) {
    dt = Math.min(dt, 100);
    this.gestos.actualizar(dt);
    this.isla.piso.rejilla = this.fantasma || this.brocha ? 0.4 : 0;
    this.isla.piso.actualizar(dt);
    this.seg += dt;
    if (this.seg > 500) { this.seg = 0; this.pulso(); }
    if (this.sucio) this.rehacer();
    const t = this.time.now / 1000, esc = Phaser.Math.Clamp(0.6 / acerca(this), 0.62, 1.5);
    if (this.combate) { this.combate.actualizar(dt); this.obras?.actualizar(t, dt); this.compania?.actualizar(dt, this.combate.pausa); }
    else {
      const una = (l: [number, number][]) => (l.length ? l[Math.floor(Math.random() * l.length)] : null);
      const libre = () => una(this.libres), orilla = () => una(this.orillas), hondo = () => una(this.hondos);
      for (const p of this.gente) if (p.agua) p.actualizar(dt, this.charco, p.id === 'velero' ? hondo : orilla); else p.actualizar(dt, this.terreno, libre);
      for (const p of this.salen) p.actualizar(dt, this.terreno, libre);
      if (this.salen.some((p) => !p.s.active)) this.salen = this.salen.filter((p) => p.s.active);
      for (const b of this.bichos.values()) {
        b.p.actualizar(dt, this.terreno, libre);
        b.hambre?.setPosition(b.p.s.x, b.p.s.y - (b.fase === 'cria' ? 84 : 150) - Math.sin(t * 2.4) * 5).setScale(esc * 0.75);
      }
    }
    const ve = this.cameras.main, zw = ve.width / ve.zoom, zh = ve.height / ve.zoom;
    const vista = this.vista.setTo(ve.scrollX + (ve.width - zw) / 2, ve.scrollY + (ve.height - zh) / 2, zw, zh);
    const mece = (o: { img: Phaser.GameObjects.Image; dibujo: string }) => {
      const { img } = o, si = img.x > vista.x - 380 && img.x < vista.right + 380 && img.y > vista.y - 120 && img.y < vista.bottom + 560;
      if (img.visible !== si) img.setVisible(si);
      const k = si ? MECE[o.dibujo] : 0;
      if (k) img.setRotation((Math.sin(t * 1.3 + img.x * 0.011 + img.y * 0.017) + 0.4 * Math.sin(t * 3.1 + img.x * 0.05)) * 0.0065 * k * this.cielo.viento);
    };
    for (const o of this.isla.ribera) mece(o);
    for (const v of this.vistas.values()) {
      mece(v);
      v.vivo?.actualizar(t, dt, v.apagada);
      if (v.burbuja) v.burbuja.setScale(esc).setY((v.burbuja.getData('y') as number) - Math.sin(t * 2.6 + (v.burbuja.getData('fase') as number)) * 7);
      if (v.obrero) v.obrero.actualizar(dt, this.terreno, () => null);
      if (v.reloj) this.relojes(v);
    }
    this.cielo.minimo = this.combate ? 0.62 : 0;
    this.acampe?.actualizar(t, dt, esc);
    this.cielo.actualizar(dt, this.luces());
    if (!app.ajustes.liviano) this.fauna.actualizar(dt, vista);
    for (const n of this.nubes) { n.setAlpha(0.5 * (1 - this.cielo.noche)); n.x += dt * 0.018; if (n.x > LADO * 128 + 900) n.x = -900; }
    if (this.elegida !== null) this.marca.setAlpha(0.65 + Math.sin(t * 5) * 0.3);
    if (this.guia && this.guiaId !== null) {
      const v = this.vistas.get(this.guiaId);
      if (v) this.guia.setPosition(v.img.x, Math.max(this.alto(v), v.img.y - 230) - (v.burbuja ? 100 * esc : 0) - Math.abs(Math.sin(t * 3.6)) * 26).setScale(esc * 1.05);
    }
    if (this.fantasma) { this.fantasma.img.setAlpha(0.8 + Math.sin(t * 6) * 0.14); this.fantasma.vivo?.actualizar(t, dt); }
  }

  /** Todo lo que puede dar luz o humo. */
  private *luces(): Iterable<Fuente> {
    yield* this.vistas.values();
    if (this.acampe) yield* this.acampe.fuentes();
    if (this.obras) yield* this.obras.fuentes();
  }

  /** Obstáculo despejable más cercano a la Gran Tinaja. */
  obstaculoCercano(): Pieza | undefined {
    return this.j.e.piezas.filter((p) => MONTE.has(p.t) && !p.t.startsWith('flores') && this.j.esObstaculo(p) && !p.obra && this.j.abierta(p.x, p.y)).sort((a, b) => Math.hypot(a.x - MITAD, a.y - MITAD) - Math.hypot(b.x - MITAD, b.y - MITAD))[0];
  }

  dibujoPieza(p: Pieza): string {
    const d = this.dibujoDe(p);
    return DIBUJOS[d] ? d : p.t;
  }
}
