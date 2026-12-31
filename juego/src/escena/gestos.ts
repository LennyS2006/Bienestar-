import Phaser from 'phaser';

export interface Caja { x0: number; y0: number; x1: number; y1: number }

/**
 * Cámara táctil: arrastrar con un dedo (con impulso), acercar con dos, tocar y mantener.
 * Guarda el centro en coordenadas del mundo, así un giro del teléfono no pierde el lugar.
 */
export class Gestos {
  x = 0;
  y = 0;
  zoom = 1;
  zoomMin = 0.4;
  zoomMax = 2;
  /** píxeles que tapan las barras de arriba y abajo, y el panel de la derecha */
  margen: { arriba: number; abajo: number; der?: number } = { arriba: 0, abajo: 0 };
  activos = true;
  /** milisegundos con el dedo quieto para que cuente como «mantener» */
  espera = 420;
  alTocar: ((x: number, y: number) => void) | null = null;
  /** devuelve true si alguien se hizo cargo, o 'arrastra' si desde ahí el dedo mueve una cosa y no la cámara */
  alMantener: ((x: number, y: number) => boolean | 'arrastra') | null = null;
  /** si devuelve true al empezar, el dedo arrastra una cosa y no la cámara */
  alArrastrar: ((fase: 'empieza' | 'sigue' | 'termina', x: number, y: number) => boolean) | null = null;
  /** el dedo movió o acercó la vista */
  alMover: (() => void) | null = null;
  /** la última vez que un dedo tocó la pantalla */
  ultimo = -Infinity;
  private vx = 0;
  private vy = 0;
  private abajo: { x: number; y: number; x0: number; y0: number; t: number; movido: boolean; captura: boolean; mantenido: boolean } | null = null;
  private pellizco: { d: number; x: number; y: number } | null = null;
  private viaje: { x: number; y: number; z: number; t: number; dura: number; x0: number; y0: number; z0: number } | null = null;

  /** píxeles de la página por píxel del lienzo cuando se tomaron estas medidas */
  private lienzo: number;

  constructor(private readonly escena: Phaser.Scene, private readonly limite: Caja) {
    const e = escena.input, s = escena.scale;
    this.lienzo = s.zoom;
    s.on('resize', this.ajustar, this);
    escena.events.once('shutdown', () => s.off('resize', this.ajustar, this));
    if (e.manager.pointers.length < 3) e.addPointer(1);
    e.on('pointerdown', this.baja, this);
    e.on('pointermove', this.mueve, this);
    e.on('pointerup', this.sube, this);
    e.on('pointerupoutside', this.sube, this);
    e.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => { if (this.activos) this.acercar(Math.exp(-dy * 0.0012), p.x, p.y); });
  }

  /** Si cambió la resolución del lienzo, todo se mide de nuevo para que en la pantalla se vea igual. */
  private ajustar() {
    const f = this.lienzo / this.escena.scale.zoom, m = this.margen, v = this.viaje;
    if (Math.abs(f - 1) < 1e-6) return;
    this.lienzo = this.escena.scale.zoom;
    this.zoom *= f; this.zoomMin *= f; this.zoomMax *= f;
    m.arriba *= f; m.abajo *= f; m.der = (m.der ?? 0) * f;
    if (v) { v.z *= f; v.z0 *= f; }
    this.soltar();
  }

  private get W() { return this.escena.scale.width; }
  private get H() { return this.escena.scale.height; }
  private get umbral() { return 9 * (window.devicePixelRatio || 1); }

  mundoX(px: number) { return this.x + (px - this.W / 2) / this.zoom; }
  mundoY(py: number) { return this.y + (py - this.H / 2) / this.zoom; }
  /** Del mundo a píxeles de la página (CSS), para poner etiquetas encima. */
  pagina(x: number, y: number): [number, number] {
    const k = 1 / this.escena.scale.zoom;
    return [((x - this.x) * this.zoom + this.W / 2) / k, ((y - this.y) * this.zoom + this.H / 2) / k];
  }

  acercar(factor: number, px = this.W / 2, py = this.H / 2) {
    const mx = this.mundoX(px), my = this.mundoY(py);
    this.zoom = Phaser.Math.Clamp(this.zoom * factor, this.zoomMin, this.zoomMax);
    this.x = mx - (px - this.W / 2) / this.zoom;
    this.y = my - (py - this.H / 2) / this.zoom;
    this.viaje = null;
    this.alMover?.();
  }

  irA(x: number, y: number, zoom = this.zoom, dura = 450) {
    this.vx = this.vy = 0;
    // el centro visible no es el de la pantalla: suele haber un panel a la derecha
    const z = Phaser.Math.Clamp(zoom, this.zoomMin, this.zoomMax);
    const dy = (this.margen.abajo - this.margen.arriba) / 2 / z;
    const dx = (this.margen.der ?? 0) / 2 / z;
    this.viaje = { x: x + dx, y: y + dy, z, t: 0, dura, x0: this.x, y0: this.y, z0: this.zoom };
    if (!dura) this.actualizar(1);
  }

  private dedos(): Phaser.Input.Pointer[] {
    return this.escena.input.manager.pointers.filter((p) => p.isDown && p.wasTouch);
  }

  private baja(p: Phaser.Input.Pointer) {
    this.ultimo = performance.now();
    if (!this.activos) return;
    this.viaje = null;
    this.vx = this.vy = 0;
    if (this.dedos().length >= 2) {
      if (this.abajo?.captura) this.alArrastrar?.('termina', this.mundoX(p.x), this.mundoY(p.y));
      this.abajo = null;
      this.pellizco = null;
      return;
    }
    this.abajo = { x: p.x, y: p.y, x0: this.x, y0: this.y, t: performance.now(), movido: false, captura: false, mantenido: false };
    if (this.alArrastrar?.('empieza', this.mundoX(p.x), this.mundoY(p.y))) this.abajo.captura = true;
  }

  private mueve(p: Phaser.Input.Pointer) {
    if (p.isDown) this.ultimo = performance.now();
    if (!this.activos) return;
    const d = this.dedos();
    if (d.length >= 2) {
      const [a, b] = d;
      const ahora = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (this.pellizco && this.pellizco.d > 10) {
        this.x -= (ahora.x - this.pellizco.x) / this.zoom;
        this.y -= (ahora.y - this.pellizco.y) / this.zoom;
        this.acercar(ahora.d / this.pellizco.d, ahora.x, ahora.y);
      }
      this.pellizco = ahora;
      return;
    }
    const q = this.abajo;
    if (!q || !p.isDown) return;
    if (q.captura) { this.alArrastrar?.('sigue', this.mundoX(p.x), this.mundoY(p.y)); return; }
    if (!q.movido && Math.hypot(p.x - q.x, p.y - q.y) < this.umbral) return;
    if (!q.movido) { q.movido = true; q.x = p.x; q.y = p.y; }
    const dx = (p.x - q.x) / this.zoom, dy = (p.y - q.y) / this.zoom;
    this.x -= dx;
    this.y -= dy;
    this.vx = this.vx * 0.6 - dx * 0.4;
    this.vy = this.vy * 0.6 - dy * 0.4;
    q.x = p.x;
    q.y = p.y;
    q.t = performance.now();
    this.alMover?.();
  }

  private sube(p: Phaser.Input.Pointer) {
    const q = this.abajo;
    this.abajo = null;
    this.pellizco = null;
    if (!q || !this.activos) return;
    if (q.captura) { this.alArrastrar?.('termina', this.mundoX(p.x), this.mundoY(p.y)); return; }
    // el teléfono se quedó con el dedo, por ejemplo para bajar las notificaciones: no fue un toque, y la vista queda donde estaba
    if (p.wasCanceled) { this.x = q.x0; this.y = q.y0; this.vx = this.vy = 0; return; }
    if (q.movido) { if (performance.now() - q.t > 70) this.vx = this.vy = 0; return; }
    this.vx = this.vy = 0;
    // con el teléfono cargado, un deslizamiento puede llegar sin los pasos del medio: si el dedo se levantó lejos, no fue un toque
    if (!q.mantenido && Math.hypot(p.x - q.x, p.y - q.y) < this.umbral) this.alTocar?.(this.mundoX(p.x), this.mundoY(p.y));
  }

  /** Olvida el dedo que está apoyado (por ejemplo, al abrir un panel). */
  soltar() {
    this.abajo = null;
    this.pellizco = null;
    this.vx = this.vy = 0;
  }

  actualizar(dt: number) {
    const q = this.abajo;
    if (q && !q.movido && !q.captura && !q.mantenido && performance.now() - q.t > this.espera) {
      q.mantenido = true;
      const r = this.alMantener?.(this.mundoX(q.x), this.mundoY(q.y));
      if (r === 'arrastra') q.captura = true;
      else if (r) this.abajo = null;
    }
    if (this.viaje) {
      const v = this.viaje;
      v.t += dt;
      const k = v.dura ? Math.min(1, v.t / v.dura) : 1;
      const s = 1 - (1 - k) ** 3;
      this.x = v.x0 + (v.x - v.x0) * s;
      this.y = v.y0 + (v.y - v.y0) * s;
      this.zoom = v.z0 + (v.z - v.z0) * s;
      if (k >= 1) this.viaje = null;
    } else if (!q && (Math.abs(this.vx) > 0.05 || Math.abs(this.vy) > 0.05)) {
      const n = dt / 16.7;
      this.x += this.vx * n;
      this.y += this.vy * n;
      const f = 0.93 ** n;
      this.vx *= f;
      this.vy *= f;
    }
    const l = this.limite;
    this.x = Phaser.Math.Clamp(this.x, l.x0, l.x1);
    this.y = Phaser.Math.Clamp(this.y, l.y0, l.y1);
    const c = this.escena.cameras.main;
    c.setZoom(this.zoom);
    c.setScroll(this.x - this.W / 2, this.y - this.H / 2);
  }
}
