import Phaser from 'phaser';
import { vibra } from '../android';
import { app, suena } from '../app';
import { PASO, type Batalla, type Figura, type Suceso, type Tiro } from '../nucleo/batalla';
import { entre } from '../nucleo/util';
import { DIBUJOS, hoja, ponCuadro, type Accion } from './hojas';
import { NE, SO, rumbo } from './iso';

/** Cómo se ve en pantalla un punto de la batalla. */
export interface Proyeccion {
  punto(x: number, y: number): { sx: number; sy: number; prof: number };
  /** algo fijo (muralla, torre) se vino abajo */
  alCaer?(f: Figura): void;
}

interface Cuerpo {
  f: Figura;
  s: Phaser.GameObjects.Image;
  piso: Phaser.GameObjects.Image;
  fila: number;
  t: number;
  destello: number;
  alto: number;
  cae: number;
  tinte: number;
  cuenta: Cifra | null;
}
interface Cifra { t: Phaser.GameObjects.BitmapText; v: number; n: number; de: number }
interface Vuelo { t: Tiro; s: Phaser.GameObjects.Image; desde: number; humo: number }

const COLOR_SOPLO = { fuego: 0xff8a2a, cura: 0x7fe08a, viento: 0xe8f4ff, corteza: 0xc79a62, hielo: 0x9adcff, destello: 0xfff0a0 };
const rapidez = 128 * Math.SQRT1_2;

/** Dibuja una batalla: mueve los cuerpos, lanza los tiros y enciende los efectos. No decide nada. */
export class Combate {
  velocidad = 1;
  pausa = true;
  /** esperando que toquen dónde cae la olla */
  apuntando = false;
  alTerminar: ((gana: boolean) => void) | null = null;
  alOleada: ((n: number, de: number) => void) | null = null;
  private acum = 0;
  private cuerpos = new Map<number, Cuerpo>();
  private vuelos: Vuelo[] = [];
  private barras: Phaser.GameObjects.Graphics;
  private cifras: Cifra[] = [];
  private polvo: Phaser.GameObjects.Particles.ParticleEmitter;
  private fuego: Phaser.GameObjects.Particles.ParticleEmitter;
  private tiestos: Phaser.GameObjects.Particles.ParticleEmitter;
  private brillo: Phaser.GameObjects.Particles.ParticleEmitter;
  private grietas: Phaser.GameObjects.Image[] = [];
  private final = -1;
  private ultimoGolpe = 0;

  constructor(private readonly e: Phaser.Scene, readonly b: Batalla, readonly p: Proyeccion) {
    if (!e.cache.bitmapFont.exists('cifras')) throw new Error('Falta la fuente de cifras');
    this.barras = e.add.graphics().setDepth(700);
    const base = { emitting: false, lifespan: { min: 280, max: 640 }, scale: { start: 0.6, end: 0 } };
    this.polvo = e.add.particles(0, 0, 'punto', { ...base, speed: { min: 20, max: 120 }, angle: { min: 180, max: 360 }, alpha: { start: 0.6, end: 0 }, tint: 0xd8b48a, gravityY: 40 }).setDepth(650);
    this.fuego = e.add.particles(0, 0, 'punto', { ...base, speed: { min: 30, max: 190 }, angle: { min: 190, max: 350 }, scale: { start: 0.95, end: 0 }, tint: [0xffd060, 0xff8a2a, 0xe0401c], blendMode: 'ADD', gravityY: -80 }).setDepth(720);
    this.tiestos = e.add.particles(0, 0, 'tiesto', { ...base, lifespan: { min: 380, max: 760 }, speed: { min: 90, max: 280 }, angle: { min: 200, max: 340 }, rotate: { min: 0, max: 360 }, scale: { start: 0.8, end: 0.25 }, tint: [0xa84a27, 0x7a3118, 0xd98a5a], gravityY: 700 }).setDepth(715);
    this.brillo = e.add.particles(0, 0, 'punto', { ...base, speed: { min: 20, max: 160 }, lifespan: { min: 400, max: 900 }, scale: { start: 0.4, end: 0 }, blendMode: 'ADD', gravityY: -40 }).setDepth(730);
    for (const [x, y] of b.grietas) {
      const q = p.punto(x, y);
      this.grietas.push(e.add.image(q.sx, q.sy, 'grieta').setDepth(-870).setScale(0));
    }
    for (const f of b.figuras) this.alta(f);
  }

  async preparar(): Promise<void> {
    await Promise.all(this.b.tipos().flatMap((id) => (['camina', 'ataca', 'vuelo'] as Accion[]).filter((a) => DIBUJOS[id]?.anim?.[a] && !(a === 'camina' && id.endsWith('_adulto'))).map((a) => hoja(this.e.game, id, a))));
    this.dibujar(1);
    this.grietas.forEach((g, i) => this.e.tweens.add({ targets: g, scale: 1, delay: 350 + i * 250, duration: 500, ease: 'Back.easeOut', onStart: () => { this.polvo.explode(24, g.x, g.y); this.e.cameras.main.shake(260, 0.003); suena('grieta'); } }));
  }

  private alta(f: Figura, sorpresa = false): void {
    if (f.c.vel <= 0) return;
    const q = this.p.punto(f.x, f.y);
    const jefe = f.tipo === 'rey_reseco' ? 1.35 : 1;
    const c: Cuerpo = {
      f, fila: f.bando ? SO : NE, t: Math.random(), destello: 0, cae: -1, tinte: 0xffffff, cuenta: null,
      alto: (DIBUJOS[f.tipo].ancla[1] - 6) * jefe * (f.c.vuela ? 1.2 : 1),
      piso: this.e.add.image(q.sx, q.sy, 'anillo').setScale(f.c.radio * 0.86 * jefe).setTint(f.bando ? 0xe0412f : 0x35c9b5).setAlpha(0.6).setDepth(-860),
      s: this.e.add.image(q.sx, q.sy, 'mundo', 'barril').setScale(jefe).setDepth(q.prof),
    };
    this.cuerpos.set(f.id, c);
    if (sorpresa) { c.s.setAlpha(0); this.e.tweens.add({ targets: c.s, alpha: 1, duration: 220 }); this.polvo.explode(8, q.sx, q.sy); }
  }

  // ------------------------------------------------------------ órdenes de quien juega

  tocar(x: number, y: number): void {
    if (this.pausa || this.b.fin) return;
    if (this.apuntando) {
      this.apuntando = false;
      if (this.b.ollazo(x, y)) { const t = this.b.tiros.at(-1)!; this.lanzar(t); suena('lanza'); }
      return;
    }
    const cerca = this.b.figuras.filter((f) => f.bando === 1 && f.vida > 0).map((f) => ({ f, d: Math.hypot(f.x - x, f.y - y) })).sort((a, b) => a.d - b.d)[0];
    const q = this.p.punto(x, y);
    if (cerca && cerca.d < 0.95 + cerca.f.c.radio) {
      this.b.enfocar(cerca.f);
      const c = this.cuerpos.get(cerca.f.id)!;
      this.aro(c.s.x, c.s.y, 0.9, 0xff5a3c);
      suena('foco');
    } else {
      this.b.mover(x, y);
      this.aro(q.sx, q.sy, 1.1, 0x35c9b5);
      suena('marcha');
    }
  }

  private aro(x: number, y: number, radio: number, color: number, dura = 420): void {
    const a = this.e.add.image(x, y, 'anillo').setTint(color).setScale(radio * 0.25).setDepth(-850);
    this.e.tweens.add({ targets: a, scale: radio * 0.72, alpha: 0, duration: dura, ease: 'Cubic.easeOut', onComplete: () => a.destroy() });
  }

  // ------------------------------------------------------------ avance

  actualizar(dt: number): void {
    if (!this.pausa) {
      this.acum += (dt / 1000) * this.velocidad;
      let vueltas = 0;
      while (this.acum >= PASO && vueltas++ < 8) {
        this.acum -= PASO;
        for (const s of this.b.paso()) this.suceso(s);
      }
      if (this.acum > PASO) this.acum = 0;
    }
    this.dibujar(this.pausa ? 1 : this.acum / PASO, dt);
    if (this.final > 0 && (this.final -= dt) <= 0) this.alTerminar?.(this.b.fin!.gana);
  }

  private dibujar(k: number, dt = 0): void {
    const g = this.barras.clear();
    const seg = dt / 1000;
    for (const [id, c] of this.cuerpos) {
      const { f, s } = c;
      if (c.cae >= 0) {
        c.cae += seg;
        const q = Math.min(1, c.cae / 0.55);
        s.setAlpha(1 - q * q).setScale(s.scaleX, Math.max(0.15, 1 - q * 0.75) * s.scaleX);
        c.piso.setAlpha(0.6 * (1 - q));
        if (q >= 1) { s.destroy(); c.piso.destroy(); this.cuerpos.delete(id); }
        continue;
      }
      const x = f.ax + (f.x - f.ax) * k, y = f.ay + (f.y - f.ay) * k;
      const q = this.p.punto(x, y), h = this.p.punto(x + f.mx, y + f.my);
      c.fila = rumbo(h.sx - q.sx, h.sy - q.sy, c.fila);
      const quieto = f.hasta.hielo > this.b.t;
      if (!quieto && !this.pausa) c.t += seg * (f.hasta.animo > this.b.t ? 1.3 : 1) * this.velocidad;
      let a: Accion = f.c.vuela ? 'vuelo' : 'camina', col = 0;
      if (f.gesto >= 0) { a = 'ataca'; col = entre(Math.floor((f.gesto + k * PASO) * 10), 0, 5); }
      else if (f.c.vuela) col = Math.floor(c.t * 8) % 6;
      else if (f.estado === 'anda') col = Math.floor(c.t * (6 + f.c.vel * 2.6)) % 6;
      ponCuadro(s, f.tipo, a, c.fila, col);
      s.setPosition(q.sx, q.sy).setDepth(q.prof + (f.c.vuela ? 0.6 : 0));
      c.piso.setPosition(q.sx, q.sy);
      const t = quieto ? 0x86ccff : f.hasta.ciego > this.b.t ? 0xfff0a0 : f.hasta.lento > this.b.t ? 0xcaa6ff : 0xffffff;
      if (c.destello > 0) { c.destello -= seg; if (c.destello <= 0) { s.setTintMode(Phaser.TintModes.MULTIPLY).setTint(t); c.tinte = t; } }
      else if (t !== c.tinte) { s.setTint(t); c.tinte = t; }
      const jefe = f.tipo === 'rey_reseco', grande = f.clase === 'dragon' || jefe;
      if (f.vida < f.max || grande || f.escudo > 0) this.barra(g, q.sx, q.sy - c.alto - 12, jefe ? 120 : grande ? 76 : 44, f, grande ? 10 : 7);
    }
    for (const f of this.b.figuras) {
      if (f.c.vel > 0 || f.vida <= 0 || f.vida >= f.max) continue;
      const q = this.p.punto(f.x, f.y);
      this.barra(g, q.sx, q.sy - (f.clase === 'centro' ? 250 : f.clase === 'torre' ? 150 : 80), f.clase === 'centro' ? 190 : f.clase === 'torre' ? 80 : 46, f, f.clase === 'centro' ? 16 : 7);
    }
    this.volar(k, seg);
    for (const n of this.cifras) if (n.v > 0) { n.v -= seg; n.t.y -= seg * 70; n.t.setAlpha(entre(n.v * 3, 0, 1)); if (n.v <= 0) n.t.setVisible(false); }
  }

  private barra(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, f: Figura, h: number): void {
    const k = entre(f.vida / f.max, 0, 1);
    g.fillStyle(0x2b1a14, 0.8).fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4);
    g.fillStyle(f.bando ? 0xe0412f : k > 0.4 ? 0x57c26a : 0xe8a82e, 1).fillRect(x - w / 2, y, w * k, h);
    if (f.escudo > 0) g.fillStyle(0xf4e6c8, 0.95).fillRect(x - w / 2, y - 5, w * entre(f.escudo / 220, 0.1, 1), 4);
  }

  private lanzar(t: Tiro): void {
    const icono = t.clase === 'flecha' ? 'i_flecha' : t.clase === 'olla' ? 'i_olla' : null;
    const s = icono ? this.e.add.image(0, 0, 'iconos', icono).setScale(t.clase === 'flecha' ? 0.42 : t.de ? 0.42 : 0.85) : this.e.add.image(0, 0, 'punto').setTint(t.clase === 'humo' ? 0xb98cff : 0xffa030).setScale(t.clase === 'humo' ? 0.75 : 0.95).setBlendMode(t.clase === 'fuego' ? 'ADD' : 'NORMAL');
    const c = t.de && this.cuerpos.get(t.de.id);
    this.vuelos.push({ t, s: s.setDepth(710), desde: t.de?.clase === 'torre' ? (t.de.tipo === 'torre_vigia' ? 165 : 130) : c ? c.alto * 0.62 : 0, humo: 0 });
  }

  private volar(k: number, seg: number): void {
    for (const v of [...this.vuelos]) {
      const { t, s } = v;
      const avance = entre((t.t + (this.pausa ? 0 : k * PASO)) / t.dura, 0, 1);
      if (t.t >= t.dura) { s.destroy(); this.vuelos.splice(this.vuelos.indexOf(v), 1); continue; }
      const a = this.p.punto(t.x0, t.y0), b = this.p.punto(t.x, t.y);
      const arco = t.clase === 'olla' ? 120 : t.clase === 'flecha' ? 26 : 12;
      const x = a.sx + (b.sx - a.sx) * avance;
      const y = t.de ? a.sy + (b.sy - a.sy) * avance - v.desde * (1 - avance) - 26 * avance - Math.sin(avance * Math.PI) * arco : b.sy - 760 * (1 - avance) ** 1.4;
      if (t.clase === 'flecha') s.setRotation(Math.atan2(y - s.y, x - s.x) + Math.PI / 4);
      else if (t.clase === 'olla') s.rotation += seg * 7 * this.velocidad;
      s.setPosition(t.de ? x : b.sx, y);
      v.humo -= seg;
      if (v.humo <= 0 && t.clase !== 'flecha') { v.humo = 0.04; if (t.clase === 'fuego') this.fuego.emitParticleAt(s.x, s.y, 1); else if (t.clase === 'humo') this.polvo.emitParticleAt(s.x, s.y, 1); }
    }
  }

  /** Número que sube. Los golpes seguidos a la misma figura se suman en uno solo. */
  private numero(q: Cuerpo, n: number, color: number): void {
    let c = q.cuenta;
    if (c && c.de === q.f.id && c.v > 0.42 && c.t.tintTopLeft === color) c.n += n;
    else {
      c = this.cifras.find((e) => e.v <= 0) ?? null;
      if (!c) {
        if (this.cifras.length >= 26) return;
        c = { t: this.e.add.bitmapText(0, 0, 'cifras', '').setOrigin(0.5).setDepth(800), v: 0, n: 0, de: 0 };
        this.cifras.push(c);
      }
      c.v = 0.8;
      c.n = n;
      c.de = q.f.id;
      c.t.setPosition(q.s.x + (Math.random() - 0.5) * 26, q.s.y - q.alto * 0.85).setTint(color).setAlpha(1).setVisible(true);
      q.cuenta = c;
    }
    c.t.setText(String(Math.round(c.n))).setScale(entre(0.55 + c.n / 260, 0.55, 1.05));
  }

  /** Caja que ocupan quienes siguen en pie, para la cámara. */
  encuadre(): { x0: number; y0: number; x1: number; y1: number } | null {
    let v: { x0: number; y0: number; x1: number; y1: number } | null = null;
    for (const { f, s } of this.cuerpos.values()) {
      if (f.vida <= 0) continue;
      if (!v) v = { x0: s.x, y0: s.y, x1: s.x, y1: s.y };
      v.x0 = Math.min(v.x0, s.x); v.x1 = Math.max(v.x1, s.x); v.y0 = Math.min(v.y0, s.y); v.y1 = Math.max(v.y1, s.y);
    }
    return v;
  }

  private suceso(s: Suceso): void {
    switch (s.q) {
      case 'llega': this.alta(s.f, true); break;
      case 'tiro': this.lanzar(s.t); if (s.t.clase === 'flecha') suena('flecha'); else suena('lanza'); break;
      case 'dano': {
        const c = this.cuerpos.get(s.f.id);
        if (c) {
          if (c.destello <= 0) { c.s.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); }
          c.destello = 0.07;
          this.numero(c, s.n, s.f.bando ? 0xffffff : 0xffb0a0);
        }
        if (this.b.t - this.ultimoGolpe > 0.09) { this.ultimoGolpe = this.b.t; suena('golpe'); }
        break;
      }
      case 'cura': {
        const c = this.cuerpos.get(s.f.id);
        if (c) { this.brillo.setParticleTint(0x9af0a0); this.brillo.explode(6, c.s.x, c.s.y - c.alto * 0.5); this.numero(c, s.n, 0x9af0a0); }
        break;
      }
      case 'cae': {
        const c = this.cuerpos.get(s.f.id);
        if (c) { c.cae = 0; if (c.destello > 0) c.s.setTintMode(Phaser.TintModes.MULTIPLY); c.s.setTint(s.f.bando ? 0xbfa98f : 0xffffff); this.polvo.explode(s.f.clase === 'dragon' ? 30 : 10, c.s.x, c.s.y - 10); suena(s.f.bando ? 'cae' : 'pierde'); }
        else { this.p.alCaer?.(s.f); suena('derrumbe'); }
        break;
      }
      case 'estalla': {
        const q = this.p.punto(s.x, s.y);
        if (s.clase === 'olla') { this.tiestos.explode(14, q.sx, q.sy - 8); this.fuego.explode(16, q.sx, q.sy - 10); this.aro(q.sx, q.sy, s.radio, 0xffc27a, 300); this.e.cameras.main.shake(110, 0.0028); suena('estalla'); }
        else if (s.clase === 'fuego') { this.fuego.explode(16, q.sx, q.sy - 16); suena('fuego'); }
        else if (s.clase === 'humo') { this.brillo.setParticleTint(0xb98cff); this.brillo.explode(16, q.sx, q.sy - 20); suena('humo'); }
        else { this.polvo.explode(10, q.sx, q.sy); suena('embiste'); }
        break;
      }
      case 'soplo': this.soplo(s); break;
      case 'animo':
        for (const c of this.cuerpos.values()) if (c.f.bando === 0 && c.cae < 0) { this.brillo.setParticleTint(0xffc64a); this.brillo.explode(5, c.s.x, c.s.y - c.alto * 0.4); }
        suena('animo');
        break;
      case 'oleada': this.alOleada?.(s.n, s.de); break;
      case 'fin': this.final = 1300; suena(s.gana ? 'victoria' : 'derrota'); break;
    }
  }

  private soplo(s: Extract<Suceso, { q: 'soplo' }>): void {
    const q = this.p.punto(s.x, s.y), color = COLOR_SOPLO[s.tipo], R = s.radio * rapidez;
    this.aro(q.sx, q.sy, s.radio * 1.15, color, 700);
    this.aro(q.sx, q.sy, s.radio * 0.7, color, 480);
    const e = s.tipo === 'fuego' ? this.fuego : s.tipo === 'corteza' ? this.tiestos : this.brillo;
    if (e === this.brillo) e.setParticleTint(color);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = Math.sqrt(i / 9) * R; e.explode(s.tipo === 'corteza' ? 5 : 11, q.sx + Math.cos(a) * r, q.sy + (Math.sin(a) * r) / 2 - 12); }
    if (s.tipo === 'destello') this.e.cameras.main.flash(220, 255, 244, 190);
    if (s.tipo === 'fuego') this.e.cameras.main.shake(220, 0.004);
    if (app.ajustes.vibrar) vibra(true);
    suena(`soplo_${s.tipo}`);
  }

  destruir(): void {
    for (const c of this.cuerpos.values()) { c.s.destroy(); c.piso.destroy(); }
    for (const v of this.vuelos) v.s.destroy();
    for (const c of this.cifras) c.t.destroy();
    for (const g of this.grietas) this.e.tweens.add({ targets: g, scale: 0, duration: 400, onComplete: () => g.destroy() });
    for (const o of [this.barras, this.polvo, this.fuego, this.tiestos, this.brillo]) o.destroy();
    this.cuerpos.clear();
    this.vuelos = [];
  }
}
