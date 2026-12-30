"""Arma la carpeta arte/ a partir de lo que deja producir.py.

  python empacar.py PRODUCCION DESTINO [ORDEN]      ORDEN: archivo con un id por línea
Genera sprites HD y SD, hojas de animación, retratos, modelos, atlas SD, texturas de suelo y catalogo.json.
En vida/ quedan las capas de lo que se mueve o se enciende: medidas en píxeles HD desde el ancla, imágenes en SD.
"""
import sys, os, json, glob, shutil
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
import imagequant, oxipng
import numpy as np
from limpieza import limpio, sin_motas

SRC, DST = sys.argv[1], sys.argv[2]
HUELLA = {'muralla_puerta': [3, 1]}
ORDEN = ['edificios', 'dragones', 'gente', 'resecos', 'fortaleza', 'animales', 'naturaleza', 'decoracion', 'terreno', 'iconos', 'duelo']

CODIGO = max(os.path.getmtime(os.path.join(os.path.dirname(os.path.abspath(__file__)), f)) for f in ('empacar.py', 'limpieza.py'))
def guarda(im, path, paleta=False, fuente=None):
    if fuente and os.path.exists(path) and os.path.getmtime(path) > max(CODIGO, os.path.getmtime(fuente)): return      # ya está al día
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if paleta: im = imagequant.quantize_pil_image(im, dithering_level=.8, max_colors=256, min_quality=0, max_quality=95)
    im.save(path); oxipng.optimize(path, level=2)
def mitad(im): return im.resize((im.width//2, im.height//2), Image.LANCZOS)

def capas(M, x, y):
    """Lo que se mueve, lo que gira y las luces, recortado igual que el dibujo."""
    c, i, V = M['categoria'], M['id'], M['vida']; ruta = lambda q: f'{SRC}/vida/{c}/{i}_{q}.png'; sal = lambda q: f'{DST}/vida/{c}/{i}_{q}.png'; ax, ay = M['ax0'], M['ay0']; R = {}
    if V['puntos']: R['puntos'] = V['puntos']
    if V.get('quieto'): guarda(mitad(sin_motas(Image.open(ruta('quieto'))).crop((x, y, x+M['w'], y+M['h']))), sal('quieto'), fuente=ruta('quieto')); R['quieto'] = True
    if V.get('giros'): [guarda(mitad(Image.open(ruta(f'rueda{n}')).convert('RGBA')), sal(f'rueda{n}'), fuente=ruta(f'rueda{n}')) for n in range(len(V['giros']))]; R['giros'] = V['giros']
    if V.get('mueve'): [guarda(mitad(Image.open(ruta(f'mueve{n}')).convert('RGBA')), sal(f'mueve{n}'), fuente=ruta(f'mueve{n}')) for n in range(len(V['mueve']))]; R['mueve'] = [[u-ax, v-ay, w, h] for u, v, w, h in V['mueve']]
    if V.get('luz', 0) > 12:      # la luz está a un cuarto del tamaño HD; se ciñe a lo que de verdad alumbra
        l = Image.open(ruta('luz')).convert('RGB'); a = np.array(l).max(-1) > 5; ys, xs = np.flatnonzero(a.any(1)), np.flatnonzero(a.any(0)); q = (int(xs[0]), int(ys[0]), int(xs[-1])+1, int(ys[-1])+1); guarda(l.crop(q), sal('luz'), fuente=ruta('luz')); R['luz'] = [q[0]*4-ax, q[1]*4-ay, (q[2]-q[0])*4, (q[3]-q[1])*4]
    return R
def pieza(f):
    M = json.load(open(f)); c, i = M['categoria'], M['id']; im = Image.open(f'{SRC}/hd/{c}/{i}.png'); assert im.size == (M['w'], M['h']), i; M['ax0'], M['ay0'] = M['ax'], M['ay']; x = y = 0
    if c not in ('terreno', 'iconos'): im, (x, y), (M['w'], M['h']) = limpio(im); M['ax'] -= x; M['ay'] -= y
    elif c == 'iconos': im = sin_motas(im)
    else: im = im.convert('RGBA')      # el terreno no se toca: tiene que empalmar
    f = f'{SRC}/hd/{c}/{i}.png'; guarda(im, f'{DST}/sprites/hd/{c}/{i}.png', fuente=f); guarda(mitad(im), f'{DST}/sprites/sd/{c}/{i}.png', fuente=f)
    h = HUELLA.get(i, [M['casillas']]*2)
    R = dict(id=i, nombre=M['nombre'], categoria=c, casillas=h, sprite=dict(archivo=f'{c}/{i}.png', ancho=M['w'], alto=M['h'], ancla=[M['ax'], M['ay']]), animaciones={})
    g = f'{SRC}/modelos/{c}/{i}.glb'
    if os.path.exists(g): os.makedirs(f'{DST}/modelos/{c}', exist_ok=True); shutil.copy(g, f'{DST}/modelos/{c}/{i}.glb'); R['modelo'] = dict(archivo=f'{c}/{i}.glb', triangulos=M['triangulos'])
    if M.get('vida'): R['vida'] = capas(M, x, y)
    r = f'{SRC}/retratos/{c}/{i}.png'
    if os.path.exists(r): guarda(sin_motas(Image.open(r)), f'{DST}/retratos/{c}/{i}.png', True, r); R['retrato'] = f'{c}/{i}.png'
    return R
def hoja(f):
    M = json.load(open(f)); c, n = M['categoria'], f"{M['id']}_{M['anim']}"; im = Image.open(f'{SRC}/hojas/{c}/{n}.png'); assert im.size == (M['w']*M['cuadros'], M['h']*4), n
    im, (x, y), (M['w'], M['h']) = limpio(im, M['cuadros'], 4); M['ax'] -= x; M['ay'] -= y
    f = f'{SRC}/hojas/{c}/{n}.png'; guarda(im, f'{DST}/animaciones/hd/{c}/{n}.png', True, f); guarda(mitad(im), f'{DST}/animaciones/sd/{c}/{n}.png', True, f)
    return M['id'], M['anim'], dict(archivo=f'{c}/{n}.png', cuadro=[M['w'], M['h']], cuadros=M['cuadros'], fps=M['fps'], filas=list(M['filas']), ancla=[M['ax'], M['ay']])

def atlas(P):
    """Sprites SD en páginas de 2048, con el formato JSON hash que leen Phaser, PixiJS y otros."""
    T = 2048; L = sorted([p for p in P if p['categoria'] != 'terreno'], key=lambda p: -p['sprite']['alto']); pags = []; cur = None
    def nueva(): return dict(im=Image.new('RGBA', (T, T)), fr={}, est=[], y=0)
    def pon(pg, w, h):
        for e in pg['est']:
            if h <= e[1] and e[2]+w <= T: x = e[2]; e[2] += w; return x, e[0]
        if pg['y']+h <= T: pg['est'].append([pg['y'], h, w]); y = pg['y']; pg['y'] += h; return 0, y
    for p in L:
        im = Image.open(f"{DST}/sprites/sd/{p['sprite']['archivo']}").convert('RGBA'); w, h = im.size
        for pg in pags+[None]:
            if pg is None: pg = nueva(); pags.append(pg)
            q = pon(pg, w+4, h+4)
            if q: break
        x, y = q[0]+2, q[1]+2; pg['im'].paste(im, (x, y)); a = [round(p['sprite']['ancla'][0]/2/w, 5), round(p['sprite']['ancla'][1]/2/h, 5)]
        pg['fr'][p['id']] = dict(frame=dict(x=x, y=y, w=w, h=h), rotated=False, trimmed=False, spriteSourceSize=dict(x=0, y=0, w=w, h=h), sourceSize=dict(w=w, h=h), anchor=dict(x=a[0], y=a[1]), pivot=dict(x=a[0], y=a[1]))
        p['atlas'] = f'piezas_{pags.index(pg)+1}'
    for i, pg in enumerate(pags, 1):
        guarda(pg['im'], f'{DST}/atlas/piezas_{i}.png'); json.dump(dict(frames=pg['fr'], meta=dict(app='empacar.py', image=f'piezas_{i}.png', format='RGBA8888', size=dict(w=T, h=T), scale='1')), open(f'{DST}/atlas/piezas_{i}.json', 'w'), indent=1)
    return len(pags)

if __name__ == '__main__':
    with ProcessPoolExecutor(4) as ex:
        P = list(ex.map(pieza, sorted(glob.glob(f'{SRC}/meta/*/*.json')))); H = list(ex.map(hoja, sorted(glob.glob(f'{SRC}/meta_anim/*/*.json'))))
    D = {p['id']: p for p in P}
    for i, a, m in sorted(H, key=lambda h: ('camina', 'vuelo', 'ataca').index(h[1])): D[i]['animaciones'][a] = m
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    orden = [l.strip() for l in open(sys.argv[3])] if len(sys.argv) > 3 else [p['id'] for p in P]
    P.sort(key=lambda p: (ORDEN.index(p['categoria']), orden.index(p['id']))); n = atlas(P)
    for g in sorted(glob.glob(f'{SRC}/suelo/*.png')): guarda(Image.open(g).convert('RGB'), f'{DST}/suelo/{os.path.basename(g)}', fuente=g)
    json.dump(dict(nombre='Barro y Brasa', casilla=dict(hd=[256, 128], sd=[128, 64]), nota='Medidas y anclas en píxeles HD; en SD valen la mitad.', piezas=P), open(f'{DST}/catalogo.json', 'w'), ensure_ascii=False, indent=1)
    print(len(P), 'piezas,', len(H), 'hojas,', n, 'atlas')
