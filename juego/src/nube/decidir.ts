/** Lo que este teléfono recuerda de su última copia en la nube. */
export interface Marca {
  uid: string;
  /** número de la última copia que coincide con este teléfono */
  rev: number;
  /** hubo cambios después de esa copia */
  sucia: boolean;
  /** esa persona tiene cuenta con correo */
  cuenta?: boolean;
  /** el nombre único de su aldea */
  apodo?: string;
  /** el nombre que pidió y todavía no se pudo reservar */
  quiere?: string;
}
export type Decision = 'nada' | 'subir' | 'bajar' | 'preguntar';

/**
 * Qué hacer al abrir el juego. `rev` es el número de la copia en la nube, o null si no hay ninguna.
 * Solo se pregunta cuando las dos partidas avanzaron por separado.
 */
export function decidir(marca: Marca | null, uid: string, rev: number | null, empezada: boolean): Decision {
  const mia = marca?.uid === uid ? marca : null;
  if (rev === null) return empezada ? 'subir' : 'nada';
  if (!mia) return empezada ? 'preguntar' : 'bajar';
  if (rev === mia.rev) return mia.sucia ? 'subir' : 'nada';
  return mia.sucia ? 'preguntar' : 'bajar';
}
