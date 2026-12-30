import { pelear, type Pedido } from '../nucleo/pronostico';

/** Hilo aparte que calcula el pronóstico: así la pantalla no se traba mientras se pelea de mentira. */
const hilo = self as unknown as { onmessage: ((m: MessageEvent<{ turno: number; p: Pedido } | null>) => void) | null; postMessage(m: { turno: number; parte: number }): void };
let pelea: ReturnType<typeof pelear> | null = null, turno = 0, andando = false;

function trozo(): void {
  const t = performance.now();
  while (pelea && performance.now() - t < 30) {
    const r = pelea.next();
    if (r.done) pelea = null;
    else if (r.value !== null) hilo.postMessage({ turno, parte: r.value });
  }
  // entre trozo y trozo se entera de si cambió el ejército
  if (pelea) setTimeout(trozo, 0); else andando = false;
}

hilo.onmessage = ({ data }) => {
  pelea = data && pelear(data.p);
  if (!data) return;
  turno = data.turno;
  if (!andando) { andando = true; trozo(); }
};
