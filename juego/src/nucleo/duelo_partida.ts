import type { NivelRival } from '../datos/duelo';
import { PASO_D, type Bando, type Duelo, type Orden, type SucesoD } from './duelo';
import { RivalSolo } from './duelo_rival';

/** Quien lleva el reloj de un duelo: contra la máquina corre aquí; en línea, los dos teléfonos van juntos. */
export interface Conductor {
  readonly d: Duelo;
  /** el bando de quien juega en este teléfono */
  readonly yo: Bando;
  /** de 0 a 1: cuánto pasó desde el último paso, para dibujar el movimiento parejo */
  parte: number;
  pausa: boolean;
  /** Avanza el reloj y devuelve lo que pasó. */
  avanza(ms: number): SucesoD[];
  /** Da una orden. Devuelve por qué no se puede, o null. */
  manda(o: Orden): string | null;
  /** qué está esperando, si no puede seguir */
  espera?: string | null;
  cerrar?(): void;
}

/** Un duelo contra la máquina: se puede pausar y acelerar. */
export class PartidaSola implements Conductor {
  parte = 0;
  pausa = true;
  velocidad = 1;
  private acum = 0;
  private readonly rival: RivalSolo;

  constructor(readonly d: Duelo, readonly yo: Bando, readonly nivel: NivelRival) {
    const otro: Bando = yo ? 0 : 1;
    this.rival = new RivalSolo(d, otro, nivel, (o) => d.ordenar(otro, o));
  }

  avanza(ms: number): SucesoD[] {
    if (this.pausa) return [];
    this.acum += (ms / 1000) * this.velocidad;
    const l: SucesoD[] = [];
    for (let i = 0; i < 6 && this.acum >= PASO_D; i++) {
      this.acum -= PASO_D;
      for (const s of this.d.paso()) l.push(s);
      this.rival.paso();
    }
    // si el teléfono se quedó dormido un rato, no se recupera de golpe
    if (this.acum > PASO_D) this.acum = 0;
    this.parte = this.d.fin ? 1 : this.acum / PASO_D;
    return l;
  }

  manda(o: Orden): string | null { return this.d.ordenar(this.yo, o); }
}
