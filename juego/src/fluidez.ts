/** Cuánto se achica el lienzo en cada escalón, contra la resolución de siempre. */
export const ESCALONES = [1, 0.8, 0.64, 0.5];
/** milisegundos por cuadro a partir de los que se nota lento, y a los que se quiere llegar */
const LENTO = 24, META = 20;
/** cada cuánto se saca la cuenta, en milisegundos, y con cuántos cuadros por lo menos */
const TANDA = 1600, CUADROS = 8;
/** un cuadro más largo que esto es que la app estaba tapada o cargando algo. Si se repite sin que nada ande bien, es que el teléfono no da más */
const SALTO = 1000, SUELTOS = 3;

/**
 * Mira cuánto tarda cada cuadro y decide con cuántos píxeles dibujar para que el juego ande parejo en ese teléfono.
 * Si achicar no sirve, vuelve a la resolución de siempre y avisa que conviene el dibujo sencillo.
 */
export class Ritmo {
  private cuadros: number[] = [];
  private suma = 0;
  private lentas = 0;
  private saltos = 0;
  /** milisegundos sin medir después de un cambio */
  private espera = 1200;
  /** lo que tardaba un cuadro, y el escalón, antes de empezar a achicar */
  private antes: { ms: number; nivel: number } | null = null;
  private inutil = false;
  private rendido = false;

  constructor(public nivel: number, private readonly alCambiar: (nivel: number) => void, private readonly alRendirse: () => void) {}

  cuadro(ms: number): void {
    if (ms > SALTO) {
      if (++this.saltos <= SUELTOS) { this.vaciar(); this.lentas = 0; return; }
      ms = SALTO;
    }
    if (this.espera > 0) { this.espera -= ms; return; }
    this.cuadros.push(ms);
    this.suma += ms;
    if (this.suma < TANDA || this.cuadros.length < CUADROS) return;
    // los tirones sueltos no cuentan
    const l = this.cuadros.sort((a, b) => a - b).slice(0, Math.ceil(this.cuadros.length * 0.9)), medio = l.reduce((a, b) => a + b, 0) / l.length;
    const topado = l[Math.floor(l.length * 0.1)] > 31.5 && l[l.length - 1] < 35.5;
    this.vaciar();
    if (medio <= LENTO) { this.lentas = this.saltos = 0; this.antes = null; return; }
    if (++this.lentas < 2) return;
    this.lentas = 0;
    this.lento(medio, topado);
  }

  private vaciar(): void { this.cuadros = []; this.suma = 0; }

  private lento(ms: number, topado: boolean): void {
    if (this.antes && ms > this.antes.ms * 0.88) {
      // con menos píxeles tarda lo mismo: el problema es otro
      this.inutil = true;
      this.poner(this.antes.nivel);
      this.antes = null;
      if (!topado) this.rendirse();
      return;
    }
    if (this.inutil || this.nivel >= ESCALONES.length - 1) { if (!topado) this.rendirse(); return; }
    this.antes ??= { ms, nivel: this.nivel };
    let n = this.nivel + 1;
    while (n < ESCALONES.length - 1 && ms * (ESCALONES[n] / ESCALONES[this.nivel]) ** 2 > META) n++;
    this.poner(n);
  }

  private poner(n: number): void {
    if (n === this.nivel) return;
    this.nivel = n;
    this.espera = 700;
    this.alCambiar(n);
  }

  private rendirse(): void {
    if (this.rendido) return;
    this.rendido = true;
    this.alRendirse();
  }
}
