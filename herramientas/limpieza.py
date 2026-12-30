"""Quita las motas casi transparentes que deja el recorte de las sombras."""
import numpy as np
from PIL import Image
from scipy import ndimage

def orla(a, columnas=1, filas=1, n=8):
    """Desvanece la sombra que llega al borde de su cuadro, para que no termine en una línea recta."""
    h, w = a.shape[0]//filas, a.shape[1]//columnas; d = lambda t: np.minimum(np.arange(t), np.arange(t)[::-1]); k = np.tile(np.clip(np.minimum.outer(d(h), d(w))/n, 0, 1), (filas, columnas))
    al = a[..., 3]; sombra = (a[..., :3].max(-1) < 45) & (al < 130); a[..., 3] = np.where(sombra, al*k, al); a[a[..., 3] == 0] = 0

def sin_motas(im, columnas=1, filas=1, area=400, opaco=150):
    """Borra las islas pequeñas y tenues; el humo, las hojas y las chispas son opacos y se quedan."""
    a = np.array(im.convert('RGBA')); orla(a, columnas, filas); isla, n = ndimage.label(a[..., 3] > 0, np.ones((3, 3)))
    if n > 1:
        tam = np.bincount(isla.ravel()); fuerza = np.zeros(n+1, int); np.maximum.at(fuerza, isla.ravel(), a[..., 3].ravel().astype(int))
        fuera = (tam < area) & (fuerza < opaco); fuera[0] = False; a[fuera[isla]] = 0
    return Image.fromarray(a)

def limpio(im, columnas=1, filas=1, margen=2):
    """Sin motas y ceñido a lo que ocupan todos los cuadros. Devuelve imagen, recorte (x, y) y cuadro (ancho, alto)."""
    a = np.array(sin_motas(im, columnas, filas)); h, w = a.shape[0]//filas, a.shape[1]//columnas; c = a.reshape(filas, h, columnas, w, 4)
    lleno = (c[..., 3] > 0).any(axis=(0, 2)); ys, xs = np.flatnonzero(lleno.any(1)), np.flatnonzero(lleno.any(0))
    x0, y0 = (max(0, int(v[0])-margen)//2*2 for v in (xs, ys)); x1, y1 = (min(t, (int(v[-1])+2+margen)//2*2) for v, t in ((xs, w), (ys, h)))      # siempre pares, para reducir a la mitad sin restos
    b = c[:, y0:y1, :, x0:x1].reshape(filas*(y1-y0), columnas*(x1-x0), 4); return Image.fromarray(np.ascontiguousarray(b)), (x0, y0), (x1-x0, y1-y0)
