import { ESCALONES } from './fluidez';
import { sanear } from './nucleo/juego';
import type { Estado } from './nucleo/tipos';

export const PARTIDA = 'barro-y-brasa', AJUSTES = 'barro-y-brasa:ajustes', PANTALLA = 'barro-y-brasa:pantalla', RESCATE = 'barro-y-brasa:rescate';

export interface Guardado {
  /** lo elegido en Ajustes */
  ajustes: Record<string, unknown>;
  /** cuánto se había bajado la resolución */
  escalon: number;
  partida: Estado | null;
  /** el texto de una partida que está, pero no se entiende */
  rota: string | null;
}

/**
 * Abre lo que quedó guardado en el teléfono. Cada cosa se lee por su lado: que falle un ajuste no puede costar la aldea.
 * Si no se puede leer la partida termina en error, para que nadie empiece otra encima.
 */
export async function abrirGuardado(lee: (clave: string) => Promise<string | null>, hoy: string): Promise<Guardado> {
  const aparte = async (clave: string): Promise<Record<string, unknown>> => {
    try { const q: unknown = JSON.parse((await lee(clave)) ?? '{}'); return q && typeof q === 'object' ? q as Record<string, unknown> : {}; } catch { return {}; }
  };
  const ajustes = await aparte(AJUSTES), pantalla = await aparte(PANTALLA), n = Number(pantalla.escalon);
  const texto = await lee(PARTIDA);
  let partida: Estado | null = null;
  if (texto) try { partida = sanear(JSON.parse(texto)); } catch { /* se aparta: ver `rota` */ }
  return {
    ajustes, partida,
    // cada día prueba de nuevo con un poco más de resolución
    escalon: ESCALONES[n] ? (pantalla.dia === hoy ? n : Math.max(0, n - 1)) : 0,
    rota: texto && !partida ? texto : null,
  };
}
