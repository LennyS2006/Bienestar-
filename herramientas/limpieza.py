"""Quita las motas casi transparentes que deja el recorte de las sombras."""
import numpy as np
from PIL import Image
from scipy import ndimage

def sin_motas(im, area=60, opaco=70):
    """Borra las islas pequeñas y tenues; el humo, las hojas y las chispas son opacos y se quedan."""
    a = np.array(im.convert('RGBA')); isla, n = ndimage.label(a[..., 3] > 0, np.ones((3, 3)))
    if n > 1:
        tam = np.bincount(isla.ravel()); fuerza = np.zeros(n+1, int); np.maximum.at(fuerza, isla.ravel(), a[..., 3].ravel().astype(int))
        fuera = (tam < area) & (fuerza < opaco); fuera[0] = False; a[fuera[isla]] = 0
    return Image.fromarray(a)
