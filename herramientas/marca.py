"""El ícono y la pantalla de carga, a partir de los dos dibujos que eligió el dueño del juego (arte/marca).

  python marca.py [PROYECTO]     escribe juego/public, los recursos de Android y el ícono de la tienda

Necesita, además de lo de siempre: pip install opencv-python-headless
"""
import os, sys
import numpy as np, cv2
from PIL import Image, ImageDraw

AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(AQUI); MARCA = f'{RAIZ}/arte/marca'

# ---------------------------------------------------------------- la pantalla de carga

def pintado(im):
    """Dónde está el consejo y la barra que vienen pintados en el dibujo: el juego pone los suyos, que cambian."""
    m = np.zeros(im.shape[:2], np.uint8); z = (slice(648, 742), slice(48, 626)); hsv = cv2.cvtColor(im[z], cv2.COLOR_BGR2HSV)
    letra = ((hsv[..., 2] > 165) & (hsv[..., 1] < 95)).astype(np.uint8)*255; letra = cv2.morphologyEx(letra, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    m[z] = cv2.dilate(letra, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19)))      # con su borde oscuro
    cv2.rectangle(m, (76, 744), (650, 820), 255, -1); cv2.circle(m, (80, 783), 40, 255, -1); cv2.circle(m, (645, 783), 40, 255, -1)
    cv2.rectangle(m, (505, 738), (560, 828), 255, -1); return m                            # el destello de la punta

def liso(a, m):
    """Relleno sin detalle que sigue los colores del borde, de lo chico a lo grande."""
    if min(a.shape[:2]) > 24:
        k = (a.shape[1]//2, a.shape[0]//2); w = (m == 0).astype(np.float32)[..., None]
        s = cv2.resize(a*w, k, interpolation=cv2.INTER_AREA); q = cv2.resize(w, k, interpolation=cv2.INTER_AREA)[..., None]; mm = (q[..., 0] < .02).astype(np.uint8)*255
        s = s/np.maximum(q, 1e-3); s[mm > 0] = 0; antes = cv2.resize(liso(s.astype(np.float32), mm), (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR)
    else: antes = np.broadcast_to(a[m == 0].mean(0), a.shape).astype(np.float32)
    o = a.copy(); o[m > 0] = antes[m > 0]
    for _ in range(60): b = cv2.blur(o, (3, 3)); o[m > 0] = b[m > 0]
    return o

def limpia(im, T=26):
    """Tapa lo pintado: el color sale de los bordes, y la textura, de pedacitos de pasto parecidos de al lado."""
    m = pintado(im); z = (slice(560, im.shape[0]), slice(0, 760)); a = im[z].astype(np.float32); m = m[z]
    base = liso(a, m); suave = cv2.GaussianBlur(base, (0, 0), 7); fino = np.where(m[..., None] > 0, 0, a-suave)
    ok = cv2.erode((m == 0).astype(np.uint8), np.ones((3, 3))); h = np.hanning(T+2)[1:-1]; ven = np.outer(h, h).astype(np.float32); azar = np.random.default_rng(4)
    P = np.array([(y, x) for y in range(0, a.shape[0]-T, 4) for x in range(0, a.shape[1]-T, 4) if ok[y:y+T, x:x+T].min() > 0])
    C = np.array([suave[y:y+T, x:x+T].mean((0, 1)) for y, x in P]); det = np.zeros_like(a); peso = np.zeros(a.shape[:2], np.float32)
    for y in range(0, a.shape[0]-T+1, T//3):
        for x in range(0, a.shape[1]-T+1, T//3):
            if m[y:y+T, x:x+T].max() == 0: continue
            d = np.abs(C-suave[y:y+T, x:x+T].mean((0, 1))).sum(1)+np.abs(P[:, 1]-x)*.02+np.abs(P[:, 0]-y)*.05
            py, px = P[azar.choice(np.argsort(d)[:40])]; det[y:y+T, x:x+T] += fino[py:py+T, px:px+T]*ven[..., None]; peso[y:y+T, x:x+T] += ven**2
    det /= np.sqrt(np.maximum(peso, 1e-3))[..., None]; w = cv2.GaussianBlur((m > 0).astype(np.float32), (0, 0), 1.6)[..., None]
    o = im.copy(); o[z] = np.clip(np.where(m[..., None] > 0, (suave+det)*w+base*(1-w), a), 0, 255).astype(np.uint8); return o

# ---------------------------------------------------------------- el ícono

def extendido(im, n, talla):
    """El dibujo a `talla` del cuadrado de n píxeles, con su fondo estirado hasta los bordes: cada teléfono lo recorta a su manera."""
    k = round(n*talla); q = np.asarray(im.resize((k, k), Image.LANCZOS)).astype(np.float32); a = (n-k)//2; b = n-k-a
    g = cv2.copyMakeBorder(q, a, b, a, b, cv2.BORDER_REPLICATE); s = cv2.GaussianBlur(g, (0, 0), max(1, n*.02))
    w = np.zeros((n, n), np.float32); w[a+1:n-b-1, a+1:n-b-1] = 1; w = cv2.GaussianBlur(w, (0, 0), max(.6, n*.004))[..., None]
    return Image.fromarray(np.clip(g*w+s*(1-w), 0, 255).astype(np.uint8), 'RGB')

def main(proyecto):
    res = f'{proyecto}/android/app/src/main/res'; im = Image.open(f'{MARCA}/icono.png').convert('RGB')
    os.makedirs(f'{proyecto}/public/portada', exist_ok=True)
    c = limpia(cv2.imread(f'{MARCA}/carga.png')); Image.fromarray(c[..., ::-1]).save(f'{proyecto}/public/portada/carga.webp', quality=86, method=6)
    for d, k in dict(mdpi=1, hdpi=1.5, xhdpi=2, xxhdpi=3, xxxhdpi=4).items():
        n = int(108*k); e = extendido(im, n, .65); e.save(f'{res}/mipmap-{d}/ic_launcher_foreground.png', optimize=True)
        cv2.imwrite(f'{res}/mipmap-{d}/ic_launcher_background.png', cv2.GaussianBlur(np.asarray(e)[..., ::-1], (0, 0), n*.12))
        # en la pantalla de arranque Android recorta un círculo de dos tercios: se apaga justo antes, sobre el color del fondo
        m = int(288*k); y, x = np.mgrid[0:m, 0:m]; r = np.hypot(x+.5-m/2, y+.5-m/2)/m; f = np.clip((.3325-r)/.012, 0, 1)
        q = extendido(im, m, .645).convert('RGBA'); q.putalpha(Image.fromarray((f*255).astype(np.uint8)))
        lienzo = Image.new('RGBA', (m, m), (0, 0, 0, 0)); lienzo.paste(q, (0, 0), q); lienzo.save(f'{res}/mipmap-{d}/arranque.png', optimize=True)
    im.resize((512, 512), Image.LANCZOS).save(f'{proyecto}/tienda/icono-512.png', optimize=True)
    g = im.resize((384, 384), Image.LANCZOS).convert('RGBA'); q = Image.new('L', g.size, 0); ImageDraw.Draw(q).rounded_rectangle((0, 0, 383, 383), 84, fill=255); g.putalpha(q)
    g.resize((192, 192), Image.LANCZOS).save(f'{proyecto}/public/icono.png', optimize=True); print('OK')

if __name__ == '__main__': main(sys.argv[1] if len(sys.argv) > 1 else f'{RAIZ}/juego')
