import type Phaser from 'phaser';
import type { Juego } from './nucleo/juego';
import { Impedimento, type Dragon, type HeroeId, type Pieza } from './nucleo/tipos';
import { Emisor } from './nucleo/util';

export interface Colocando {
  t: string;
  /** motivo por el que no cabe ahí, o null */
  no: string | null;
  moviendo: boolean;
}

/** Avisos entre las escenas y la interfaz. */
export type AvisosApp = {
  tocaPieza: Pieza | null;
  tocaParcela: number;
  tocaDragon: Dragon;
  tocaHeroe: HeroeId;
  tocaCampamento: undefined;
  colocando: Colocando | null;
  pincel: string | null;
  aviso: { texto: string; tipo?: 'bien' | 'mal' };
  sonido: string;
  /** volumen de cada sonido de fondo */
  ambiente: Record<string, number>;
};

export interface Ajustes {
  musica: boolean;
  efectos: boolean;
  vibrar: boolean;
  /** pasan el día y la noche */
  cielo: boolean;
  /** lluvia, nieve y viento */
  clima: boolean;
  /** dibujo sencillo, para teléfonos lentos */
  liviano: boolean;
  /** el dibujo sencillo ya se eligió a mano: el juego no lo cambia solo */
  aMano: boolean;
}

/** Lo que comparten la interfaz, las escenas y la nube. */
export const app = {
  avisos: new Emisor<AvisosApp>(),
  juego: null as unknown as Juego,
  motor: null as unknown as Phaser.Game,
  ajustes: { musica: true, efectos: true, vibrar: true, cielo: true, clima: true, liviano: false, aMano: false } as Ajustes,
};

export const suena = (id: string) => app.avisos.emitir('sonido', id);
export const avisar = (texto: string, tipo?: 'bien' | 'mal') => app.avisos.emitir('aviso', { texto, tipo });

/** Ejecuta una acción de las reglas y muestra el motivo si no se puede. */
export function intentar<T>(fn: () => T): T | undefined {
  try {
    return fn();
  } catch (e) {
    if (!(e instanceof Impedimento)) throw e;
    avisar(e.message, 'mal');
    suena('no');
    return undefined;
  }
}
