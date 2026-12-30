"""La portada: la aldea al atardecer, un dragón y los cuatro héroes, en capas para que la pantalla de carga tenga profundidad.

  python portada.py SALIDA [alta|ancha] [ESCALA] [MUESTRAS]     unos 6 minutos cada una
  python portada.py juego SALIDA                                pasa las dos a juego/public/portada y a arte/

Deja SALIDA/{alta,ancha}_{cielo,aldea,dragon,gente}.png. Las capas miden lo mismo y van una sobre otra.
"""
import sys, os
from PIL import Image, ImageFilter
import taller
from producir import *

rnd = random.Random(11)
TAM = {'alta': (1080, 1920), 'ancha': (1920, 1080)}
PAL.update(nube=('#FFE3C4', 'cloth'), camino=('#D9A86C', 'soil'))

def alto(x, y):
    """Altura del cerro."""
    d = math.hypot(x*.82, y-9.5); c = 2.9*math.exp(-(d/6.4)**2.0)
    return c+.16*noise.noise(Vector((x*.33, y*.33, 2)))+max(0, abs(x)-9)*.10

def pon(id, x, y, rot=0, s=1.0, z=None, pose=None, sube=0):
    """Pone una pieza del catálogo en el mundo de la portada."""
    g = bpy.data.objects.new('puesto', None); bpy.context.scene.collection.objects.link(g); taller._cur['root'] = g
    TODO[id][3]()
    if pose: reposo(); posar(*pose)
    def renombra(o):
        for c in o.children: renombra(c)
        o.name = f'{id}_{o.name}'
    renombra(g)
    g.location = (x, y, (alto(x, y) if z is None else z)+sube); g.rotation_euler = (0, 0, rot); g.scale = (s,)*3
    return g

def familia(g):
    L = [g]
    for c in g.children: L += familia(c)
    return L

def cerro():
    bm = bmesh.new(); n, m = 150, 130; V = {}
    for j in range(m):
        for i in range(n):
            x, y = -26+52*i/(n-1), -11+40*j/(m-1); V[i, j] = bm.verts.new((x, y, alto(x, y)))
    for j in range(m-1):
        for i in range(n-1): bm.faces.new((V[i, j], V[i+1, j], V[i+1, j+1], V[i, j+1]))
    return link(bm, 'pasto', name='cerro')

def curva(y): return 1.0*math.sin((y+6)*.42)*(1-min(1, max(0, (y-3)/4)))
def camino():
    """Cinta de tierra que sube por el cerro, con los bordes comidos por el pasto, y sus piedras."""
    bm = bmesh.new(); F = []
    for j in range(180):
        y = -11+17.7*j/179; w = .66+.10*noise.noise(Vector((0, y*1.3, 5))); L = []
        for i in range(7):
            u = i/3-1; x = curva(y)+u*(w+.09*noise.noise(Vector((u*3, y*3.1, 9)))); L.append(bm.verts.new((x, y, alto(x, y)+.030-.022*u*u)))
        F.append(L)
    for a, b in zip(F, F[1:]):
        for i in range(6): bm.faces.new((a[i], a[i+1], b[i+1], b[i]))
    L = [link(bm, 'camino', name='camino')]; r = random.Random(4)
    for i in range(70):
        y = r.uniform(-6.5, 6.4); u = r.choice((-1, 1))*r.uniform(.72, 1.15) if i % 4 else r.uniform(-.5, .5); x = curva(y)+u*.66; q = r.uniform(.05, .12)
        L.append(rock(q, (x, y, alto(x, y)+q*.1), r.choice(('piedra', 'piedra_clara')), i, (1, 1, .55), cuts=5))
    return L

def matas(n=900):
    """Pasto suelto: copias de tres matas, para que el cerro no sea un plano verde."""
    M = []
    for k in range(3):
        bm = bmesh.new(); r = random.Random(k)
        for i in range(11):
            a, l, h = r.uniform(0, TAU), r.uniform(.0, .10), r.uniform(.10, .24); b = Vector((math.cos(a)*l, math.sin(a)*l, -.01)); q = Vector((-math.sin(a), math.cos(a), 0))*.014; t = b+Vector((math.cos(a)*.10, math.sin(a)*.10, h)); bm.faces.new([bm.verts.new(v) for v in (b-q, b+q, t)])
        o = link(bm, ('hoja_clara', 'pasto_claro', 'hoja')[k], name='mata', recalc=False); o.hide_render = True; M.append(o)
    r = random.Random(8); L = []
    for i in range(n):
        y = -9.5+17*r.random()**1.5; x = r.uniform(-1, 1)*(5+.62*(y+11))
        if abs(x-curva(y)) < .85 and y < 6.6: continue
        o = bpy.data.objects.new('mata', M[i % 3].data); bpy.context.scene.collection.objects.link(o); o.location = (x, y, alto(x, y)); o.rotation_euler = (0, 0, r.uniform(0, TAU)); o.scale = (r.uniform(.8, 1.7),)*3; L.append(o)
    return L

def lejos():
    """Dos filas de cerros en el horizonte."""
    G = []
    for y, h, m, q in ((27, 3.4, 'pasto_osc', 3), (40, 7.0, 'pino_claro', 8)):
        bm = bmesh.new(); L = []
        for i in range(90):
            x = -46+92*i/89; z = h*(.55+.45*noise.noise(Vector((x*.075, q, 0)))+.20*noise.noise(Vector((x*.21, q, 4)))); L.append((bm.verts.new((x, y, -6)), bm.verts.new((x, y, z)), bm.verts.new((x, y+6, z*.4))))
        for a, b in zip(L, L[1:]): [bm.faces.new((a[k], b[k], b[k+1], a[k+1])) for k in (0, 1)]
        G.append(link(bm, m, name='lejos'))
    return G

def nube(x, y, z, s, seed):
    r = random.Random(seed); g = grp('nube', (x, y, z))
    for i in range(7):
        a = (i-3)/3; blob(s*(1-.55*abs(a))*r.uniform(.8, 1.1), (a*s*2.1, r.uniform(-.3, .3)*s, r.uniform(-.1, .16)*s*(1-abs(a))), 'nube', .10, 1.2, seed*9+i, (1.25, .8, .74), parent=g)
    return g

def cielo(w, h, k):
    """Degradado de atardecer con el sol bajo, pintado con cuentas."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); y /= h; x = (x-w/2)/max(w, h)
    P = [(0, (38, 92, 126)), (.24, (78, 142, 158)), (.42, (244, 188, 122)), (.56, (255, 214, 140)), (.70, (255, 170, 92)), (1, (222, 110, 62))]; t = [p for p, _ in P]
    a = np.stack([np.interp(y, t, [c[i] for _, c in P]) for i in range(3)], -1); sy = .50 if h > w else .47
    d = np.hypot(x, (y-sy)*h/max(w, h)); a += np.exp(-(d/.09)**2)[..., None]*np.array([60, 60, 70]); a += np.exp(-(d/.30)**2)[..., None]*np.array([34, 30, 6]); s = np.clip((.062-d)*w/2.2*max(w, h)/w, 0, 1)[..., None]; a = a*(1-s)+np.array([255, 246, 214])*s
    a += np.random.default_rng(1).normal(0, 1.1, a.shape)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def neblina(im, color, fuerza):
    """Lo lejano se tiñe del color del aire."""
    a = np.array(im.convert('RGBA')).astype(np.float32); a[..., :3] = a[..., :3]*(1-fuerza)+np.array(color, np.float32)*fuerza; return Image.fromarray(a.astype(np.uint8))

def main(out, forma='alta', k=1.0, muestras=40):
    k, muestras = float(k), int(muestras); W, H = (round(v*k) for v in TAM[forma]); ancha = forma == 'ancha'; os.makedirs(out, exist_ok=True)
    new_scene(); cam = setup_render(muestras, shadow=False, umbral=.04); s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = W, H
    # luz: sol bajo por detrás a la izquierda, y un relleno cálido de frente para que se vean las caras
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    def sol(frm, col, e, ang, sombra=True):
        d = bpy.data.lights.new('sol', 'SUN'); d.energy, d.color, d.angle, d.use_shadow = e, col, ang, sombra; o = bpy.data.objects.new('sol', d); s.collection.objects.link(o); o.rotation_euler = (-Vector(frm)).to_track_quat('-Z', 'Y').to_euler()
    sol((-1.5, .75, .85), (1, .66, .36), 5.2, .06); sol((-.7, -1.6, 1.25), (1, .84, .66), 2.5, .3); sol((1.6, -.5, .7), (.56, .72, 1), .9, .8, False)
    capas = {}
    # ---- la aldea
    suelo = cerro(); L = [suelo]+camino()+matas()
    for id, x, y, r, e in (('centro_5', 0, 9.6, 0, 1.12), ('casona_3', 5.6, 7.4, -.25, 1), ('casa_3', -4.6, 6.0, .22, 1.05), ('casa_heroes_3', -6.8, 9.4, .4, 1), ('molino_3', 7.6, 11.2, -.35, 1.1), ('horno_3', -9.8, 13.0, .5, 1.1), ('casa_3', 3.9, 3.9, -.3, .95), ('torre_vigia_3', -3.6, 3.0, .1, 1.1), ('torre_cristal_3', 9.6, 7.6, -.2, 1), ('mercado_2', 10.4, 4.6, -.45, .9), ('huerta_3', -9.4, 5.4, .3, .9), ('globo', -4.4 if ancha else 11.5, 16, 0, 1.3), ('fuente', -1.9, 4.6, 0, .9)):
        L += familia(pon(id, x, y, r, e, sube=5.2 if id == 'globo' else 0))
    for i, (id, x, y, e) in enumerate((('jacaranda', -7.4, 5.6, 1.5), ('ceibo', 7.4, 4.6, 1.5), ('jacaranda', 4.6, 12.0, 1.5), ('cipres', -3.2, 11.8, 1.6), ('cipres', 2.7, 12.2, 1.5), ('naranjo', -5.9, 2.4, 1.3), ('otono', -12, 9, 1.7), ('roble', 13, 9.4, 1.7), ('palmera', 6.0, 1.2, 1.5), ('ceibo', -11.8, 3.4, 1.6), ('pino', 14.4, 3.2, 1.7), ('sauce', -14.6, 6.4, 1.7), ('jacaranda', 12.4, .8, 1.6), ('naranjo', 2.9, 1.5, 1.1))):
        L += familia(pon(id, x, y, i*1.7, e))
    for i in range(46):
        x, y = rnd.uniform(-13, 13), rnd.uniform(-5.4, 6)
        if abs(x) > 1.7: L += familia(pon(rnd.choice(('flores_a', 'flores_b', 'arbusto', 'macetas')) if i % 5 else 'farol', x, y, rnd.uniform(0, 6), rnd.uniform(.9, 1.25)))
    capas['aldea'] = L
    # ---- el dragón más viejo del mundo, y otro a lo lejos
    capas['dragon'] = familia(pon('arcillon_adulto', *((4.7, 1.8) if ancha else (.62, 2.0)), -.62, 1.55 if ancha else 1.95, z=4.0 if ancha else 6.55, pose=('vuelo', .20)))+familia(pon('papalote_adulto', 15 if ancha else -4.6, 9, -.9 if ancha else .9, 1.0 if ancha else 1.2, z=7.2 if ancha else 9.3, pose=('vuelo', .62)))
    # ---- la gente
    y0 = -4.1; G = []
    for id, x, y, r, e, p in (('yesca', -.62, y0-.35, .16, 1.5, ('camina', .10)), ('cantaro', 1.05, y0+.15, -.20, 1.62, ('camina', 0)), ('brisa', -2.0, y0+.35, .34, 1.46, ('camina', .55)), ('grumo', 2.35, y0-.30, -.42, 1.42, ('camina', .15)), ('hornalla_cria', .30, y0-1.15, .30, 1.35, ('camina', .2)), ('gato', -1.35, y0-1.05, .8, 1.3, ('camina', .3))):
        if ancha: x = x*1.35+2.3
        G += familia(pon(id, x, y, r, e, pose=p))
    capas['gente'] = G
    # ---- nubes
    taller._cur['root'] = bpy.data.objects.new('nubes', None); s.collection.objects.link(root()); N = []
    for x, y, z, e, q in ((-11, 30, 17.5, 2.3, 1), (9, 34, 21, 2.6, 2), (15, 30, 12.5, 1.9, 3), (-17, 32, 11, 2.0, 4), (1, 40, 28, 2.4, 5), (-6, 38, 24.5, 1.5, 6)): N += familia(nube(x, y, z, e, q))
    capas['nubes'] = N; capas['lejos'] = lejos()
    c = cam.data; c.type = 'PERSP'; c.sensor_fit = 'VERTICAL'; c.sensor_height = 36
    if ancha: c.lens = 40; cam.location = (0, -15.5, 3.4); mira = Vector((0, 4, 3.5))
    else: c.lens = 33; cam.location = (0, -15.6, 3.5); mira = Vector((0, 4, 4.6))
    cam.rotation_euler = (mira-cam.location).to_track_quat('-Z', 'Y').to_euler()
    todo = [o for l in capas.values() for o in l if o.type == 'MESH']
    for n, l in capas.items():
        mio = set(l)
        for o in todo: o.hide_render = o not in mio
        if n == 'gente': suelo.hide_render = False; suelo.is_shadow_catcher = True
        s.render.filepath = f'{out}/_{n}.png'; bpy.ops.render.render(write_still=True); print('OK', n, flush=True)
        if n == 'gente': suelo.is_shadow_catcher = False
    f = cielo(W, H, k).convert('RGBA'); f.alpha_composite(neblina(Image.open(f'{out}/_nubes.png'), (255, 206, 150), .34)); f.alpha_composite(neblina(Image.open(f'{out}/_lejos.png'), (250, 190, 128), .55)); f.convert('RGB').save(f'{out}/{forma}_cielo.png')
    for n in ('aldea', 'dragon', 'gente'): os.replace(f'{out}/_{n}.png', f'{out}/{forma}_{n}.png')
    [os.remove(f'{out}/_{n}.png') for n in ('nubes', 'lejos')]
    t = Image.open(f'{out}/{forma}_cielo.png').convert('RGBA'); [t.alpha_composite(Image.open(f'{out}/{forma}_{n}.png').convert('RGBA')) for n in ('aldea', 'dragon', 'gente')]; t.convert('RGB').save(f'{out}/{forma}.png')

def al_juego(out):
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    for f in TAM:
        if not os.path.exists(f'{out}/{f}_gente.png'): continue
        # el juego es horizontal: la alta queda solo como lámina
        for n in ('cielo', 'aldea', 'dragon', 'gente') if f == 'ancha' else (): im = Image.open(f'{out}/{f}_{n}.png'); im.save(f'{d}/juego/public/portada/{f}_{n}.webp', quality=74 if n == 'cielo' else 82, method=6)
        Image.open(f'{out}/{f}.png').convert('RGB').save(f'{d}/arte/portada_{f}.jpg', quality=88)

if __name__ == '__main__':
    al_juego(sys.argv[2]) if sys.argv[1] == 'juego' else main(*sys.argv[1:])
