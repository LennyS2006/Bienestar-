"""Texturas de suelo que se repiten sin costuras, y el ruido que usa el agua.

  python suelo.py SALIDA            dibuja todo en SALIDA/suelo
  python suelo.py SALIDA pasto ...  solo algunas

Cada textura cubre 4x4 casillas vistas desde la cámara del juego y luego se «endereza»: el píxel (i, j)
es el punto (x, y) = (i, j)/128 de la rejilla. El sombreador del juego las vuelve a inclinar.
"""
import sys, os
from naturaleza import *
from PIL import Image

N, T = 4, 512      # casillas por lado y píxeles por lado


def fondo(m, m2, escala=1.0, relieve=.25, lejos=N*1.6):
    """Plano con ruido que se repite cada N casillas (ruido 4D sobre un toro)."""
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=lejos); o = link(bm, m, smooth=False)
    q = bpy.data.materials.new('plano'); q.use_nodes = True; nt = q.node_tree; I = nt.nodes['Principled BSDF'].inputs; I['Roughness'].default_value = .95
    geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Position'], sep.inputs[0])
    def mate(op, a, b=None):
        n = nt.nodes.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: nt.links.new(v, n.inputs[i])
        return n.outputs[0]
    R = N/TAU*escala; ang = [mate('MULTIPLY', sep.outputs[i], TAU/N) for i in (0, 1)]; C = [mate('MULTIPLY', mate(f, a), R) for a in ang for f in ('COSINE', 'SINE')]
    com = nt.nodes.new('ShaderNodeCombineXYZ'); [nt.links.new(C[i], com.inputs[i]) for i in range(3)]
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = 2.2; nz.inputs['Detail'].default_value = 4; nt.links.new(com.outputs[0], nz.inputs['Vector']); nt.links.new(C[3], nz.inputs['W'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position, e[1].position = .36, .64; e[0].color, e[1].color = lin(PAL[m][0]), lin(PAL[m2][0])
    nt.links.new(nz.outputs[0], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], I['Base Color'])
    if relieve:
        b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = relieve; b.inputs['Distance'].default_value = .06; nt.links.new(nz.outputs[0], b.inputs['Height']); nt.links.new(b.outputs['Normal'], I['Normal'])
    o.data.materials.clear(); o.data.materials.append(q); return o

def repetir(plano):
    """Copias de lo que está cerca del borde, corridas N casillas, para que empalme."""
    bpy.context.view_layer.update(); L = [o for o in bpy.data.objects if o.type == 'MESH' and o is not plano]; dg = bpy.context.evaluated_depsgraph_get()
    for o in L:
        P = [o.matrix_world @ Vector(c) for c in o.bound_box]; x0, x1, y0, y1 = min(p.x for p in P), max(p.x for p in P), min(p.y for p in P), max(p.y for p in P)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                if (i or j) and x0+i*N < N/2+.6 and x1+i*N > -N/2-.6 and y0+j*N < N/2+.6 and y1+j*N > -N/2-.6:
                    q = bpy.data.objects.new('copia', o.data); bpy.context.scene.collection.objects.link(q); q.matrix_world = Matrix.Translation((i*N, j*N, 0)) @ o.matrix_world
                    for md in o.modifiers: n = q.modifiers.new(md.name, md.type); [setattr(n, a, getattr(md, a)) for a in ('width', 'segments', 'limit_method', 'angle_limit', 'thickness', 'offset', 'levels', 'render_levels') if hasattr(md, a)]

def enderezar(path, lado, t):
    """De la vista del juego a una textura cuadrada de t píxeles que cubre «lado» casillas."""
    from scipy.ndimage import map_coordinates, gaussian_filter
    a = np.array(Image.open(path).convert('RGB')).astype(np.float32); H, W = a.shape[:2]; k = W/(lado*256); s = 3; n = t*s
    u = (np.arange(n)+.5)/n*lado-lado/2; X, Y = np.meshgrid(u, u); px, py = (X+Y)*128*k+W/2-.5, (X-Y)*64*k+H/2-.5
    o = np.stack([map_coordinates(a[..., c], [py, px], order=1, mode='nearest') for c in range(3)], -1); o = o.reshape(t, s, t, s, 3).mean((1, 3)); return Image.fromarray(np.clip(o+.5, 0, 255).astype(np.uint8))

rnd_ = lambda s: random.Random(s)
def esparce(n, seed, d=.2):
    """Puntos bien repartidos (se mide la distancia a través del borde)."""
    r = rnd_(seed); P = []
    for _ in range(n*30):
        if len(P) == n: break
        p = (r.uniform(-N/2, N/2), r.uniform(-N/2, N/2)); ok = True
        for q in P:
            dx, dy = (abs(p[i]-q[i]) for i in (0, 1)); dx, dy = min(dx, N-dx), min(dy, N-dy)
            if dx*dx+dy*dy < d*d: ok = False; break
        if ok: P.append(p)
    return P
def trebol(x, y, s, m): [ball(.030*s, (x+math.cos(a)*.032*s, y+math.sin(a)*.032*s, .008), m, (1, 1, .22), sub=2) for a in [TAU*i/3+x*9 for i in range(3)]]
def pasto(flores=0):
    p = fondo('pasto_osc', 'pasto_claro', 1.5, .3); r = rnd_(4)
    for i, (x, y) in enumerate(esparce(150, 3, .22)): mata(x, y, r.uniform(.045, .085), ('pasto_claro', 'pasto_osc', 'hoja', 'pasto')[i % 4], r.choice((3, 4, 5)), i)
    for i, (x, y) in enumerate(esparce(70, 8, .30)): trebol(x, y, r.uniform(.8, 1.3), ('pasto_osc', 'hoja', 'pasto_claro')[i % 3])
    for i, (x, y) in enumerate(esparce(flores, 5, .19 if flores > 40 else .5)): flor(x, y, r.uniform(.045, .085), ('blanco', 'rosa', 'mostaza', 'jaca_claro', 'blanco')[i % 5], 'mostaza', r.uniform(.60, .82))
    return p
def tierra():
    p = fondo('tierra_osc', 'tierra', 1.6, .5); r = rnd_(6)
    for i, (x, y) in enumerate(esparce(60, 3, .25)): rock(r.uniform(.012, .034), (x, y, .004), ('piedra', 'barro_osc', 'tierra_osc', 'yeso_osc')[i % 4], i)
    for i, (x, y) in enumerate(esparce(22, 9, .5)): loft([(.0, 0), (r.uniform(.03, .06), .003), (0, .010)], ('barro_osc', 'tierra')[i % 2], (x, y, 0), 1.5, 1, 2, 14, rot=(0, 0, r.uniform(0, 6)))
    for i, (x, y) in enumerate(esparce(9, 11, .9)): mata(x, y, .055, 'pasto_osc', 4, i)
    return p
def arena():
    p = fondo('arena', 'arena', 1.2, .4); r = rnd_(3)
    for k in range(11):
        y0 = -N/2+(k+.5)*N/11; f = lambda x: y0+.075*math.sin(TAU*x/N+k*1.9)+.035*math.sin(TAU*3*x/N+k)
        for i in range(8):
            if r.random() < .22: continue
            a, b = -N/2+i*N/8+.03, -N/2+(i+1)*N/8-.03; tube([(a+(b-a)*t/6, f(a+(b-a)*t/6), 0) for t in range(7)], [(.004, .002)]+[(.020, .010)]*5+[(.004, .002)], 'arena', seg=6, n=2)
    for i, (x, y) in enumerate(esparce(26, 2, .45)): rock(r.uniform(.010, .024), (x, y, .004), ('yeso', 'piedra_clara', 'yeso_osc')[i % 3], i)
    for i, (x, y) in enumerate(esparce(4, 7, 1.2)): [tube([(x, y, .006), (x+math.cos(a)*.055, y+math.sin(a)*.055, .004)], [.014, .004], 'naranja', seg=6, n=2) for a in [TAU*j/5+i for j in range(5)]]
    for i, (x, y) in enumerate(esparce(7, 13, .9)): loft([(.036, 0), (.030, .012), (0, .022)], ('crema', 'rosa_claro')[i % 2], (x, y, 0), 1, .8, 2, 18, rib=.12, ribn=8, rot=(0, 0, r.uniform(0, 6)))
    return p
def nieve():
    p = fondo('nieve', 'blanco', .9, .55); r = rnd_(5)
    for i, (x, y) in enumerate(esparce(40, 4, .3)): ball(r.uniform(.03, .07), (x, y, -.012), 'nieve', (1.6, 1.2, .42), sub=2, rot=(0, 0, r.uniform(0, 6)))
    for i, (x, y) in enumerate(esparce(16, 9, .5)): ball(.010, (x, y, .006), 'hielo', sub=1)
    return p
def placas(p, lado, semilla, gap, mats, alto=.014, bisel=.005, corre=.13):
    """Suelo partido en placas irregulares (celdas de Voronoi) que empalman al repetirse."""
    r = rnd_(semilla); S = [(-N/2+(i+.5)*N/lado+r.uniform(-corre, corre), -N/2+(j+.5)*N/lado+r.uniform(-corre, corre)) for i in range(lado) for j in range(lado)]
    W = [(x+i*N, y+j*N) for x, y in S for i in (-1, 0, 1) for j in (-1, 0, 1) if abs(x+i*N) < N/2+1 and abs(y+j*N) < N/2+1]
    for i, c in enumerate(S):
        Q = [(c[0]-1, c[1]-1), (c[0]+1, c[1]-1), (c[0]+1, c[1]+1), (c[0]-1, c[1]+1)]
        for q in W:
            dx, dy = q[0]-c[0], q[1]-c[1]; L = math.hypot(dx, dy)
            if L < 1e-6 or L > 1.3: continue
            d = lambda v: ((v[0]-c[0])*dx+(v[1]-c[1])*dy)/L-(L/2-gap); R = []
            for a, b in zip(Q, Q[1:]+Q[:1]):
                da, db = d(a), d(b)
                if da <= 0: R.append(a)
                if da*db < 0: t = da/(da-db); R.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))
            Q = R
        plate(Q, alto, (0, 0, .001), r.choice(mats), bevel=bisel)
    return r
def seco():
    p = fondo('barro_osc', 'tierra', 1, 0); r = placas(p, 11, 11, .0135, ('yeso_osc', 'yeso_osc', 'arena', 'yeso_osc', 'arena', 'barro_claro'))
    for i, (x, y) in enumerate(esparce(14, 3, .6)): rock(r.uniform(.014, .030), (x, y, .016), 'piedra', i)
    return p
def sal():
    """Costra de sal: placas claras con el borde levantado y granos sueltos."""
    p = fondo('blanco', 'blanco', 1, 0); r = placas(p, 7, 5, .030, ('hueso', 'abedul', 'hueso', 'abedul', 'blanco'), .008, .003, .17)
    for i, (x, y) in enumerate(esparce(46, 4, .28)): a = r.uniform(.016, .040); g = grp('grano', (x, y, .006), rot=(r.uniform(-.5, .5), r.uniform(-.5, .5), r.uniform(0, 1.5))); box((a, a, a), (0, 0, -a*.3), ('blanco', 'rosa_claro', 'blanco')[i % 3], a*.1, parent=g)
    return p
def ceniza():
    """Suelo del bosque quemado: ceniza, carbones y alguna brasa."""
    p = fondo('piedra_osc', 'piedra', 1.5, .55); r = rnd_(8)
    for i, (x, y) in enumerate(esparce(85, 3, .20)): rock(r.uniform(.012, .036), (x, y, .004), ('hollin', 'piedra_osc', 'hollin', 'piedra')[i % 4], i, (1.2, 1, .7))
    for i, (x, y) in enumerate(esparce(16, 9, .5)): a = r.uniform(0, 6.28); L = r.uniform(.06, .13); tube([(x-math.cos(a)*L, y-math.sin(a)*L, .008), (x, y, .016), (x+math.cos(a)*L, y+math.sin(a)*L, .008)], [.008, .014, .006], ('hollin', 'madera_osc')[i % 2], seg=6, n=2)
    for i, (x, y) in enumerate(esparce(11, 21, .8)): rock(.018, (x, y, .006), 'brasa', i); [rock(.016, (x+dx, y+dy, .004), 'hollin', i+j) for j, (dx, dy) in enumerate(((.03, .01), (-.02, .025), (.0, -.03)))]
    return p
def lava():
    """Piso del cráter: losas negras con brasa en las juntas."""
    p = fondo('brasa', 'brasa_fuerte', 1.3, 0); r = placas(p, 8, 17, .0175, ('hollin', 'hollin', 'obsidiana', 'hollin'), .030, .008, .20)
    for i, (x, y) in enumerate(esparce(40, 4, .3)): rock(r.uniform(.014, .034), (x, y, .030), ('hollin', 'piedra_osc', 'piedra')[i % 3], i)
    return p
# color medio de cada textura: el mismo que tienen las casillas sueltas, para que convivan con los edificios
MEDIO = {'pasto': (142, 200, 78), 'florido': (146, 200, 86), 'tierra': (158, 108, 76), 'arena': (244, 220, 156), 'nieve': (226, 239, 250), 'seco': (226, 198, 148), 'losa': (226, 146, 104), 'camino': (212, 198, 174), 'cultivo': (134, 92, 66), 'mosaico': (212, 224, 210), 'sal': (240, 230, 228), 'ceniza': (134, 122, 118)}
def tono(im, id):
    if id not in MEDIO: return im
    a = np.array(im).astype(np.float32); g = np.array(MEDIO[id])/a.mean((0, 1)); a = a*g; hi = a > 238; a[hi] = 238+(a[hi]-238)*.4; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
SUAVES = {'pasto': pasto, 'florido': lambda: pasto(150), 'tierra': tierra, 'arena': arena, 'nieve': nieve, 'seco': seco, 'sal': sal, 'ceniza': ceniza, 'lava': lava}

def mosaico():
    suelo('yeso'); [box((.235, .235, .012), (x, y, 0), ('turquesa', 'crema', 'indigo', 'crema')[(i+j*2) % 4 if (i+j) % 2 == 0 else 1], .006) for i, x in enumerate((-.375, -.125, .125, .375)) for j, y in enumerate((-.375, -.125, .125, .375))]
    [loft([(.055, 0), (.05, .006)], 'oro', (x, y, .012), p=1.2, seg=16) for x in (-.25, .25) for y in (-.25, .25)]
def empedrado():
    """Piedras irregulares: las de un borde siguen en la casilla vecina."""
    suelo('tierra_osc'); r = rnd_(8); n = 4; S = [((i+.5)/n-.5+r.uniform(-.055, .055)+(.06 if j % 2 else -.06), (j+.5)/n-.5+r.uniform(-.05, .05)) for i in range(n) for j in range(n)]; W = [(x+i, y+j) for x, y in S for i in (-1, 0, 1) for j in (-1, 0, 1)]
    for i, c in enumerate(W):
        if abs(c[0]) > .75 or abs(c[1]) > .75: continue
        Q = [(c[0]-1, c[1]-1), (c[0]+1, c[1]-1), (c[0]+1, c[1]+1), (c[0]-1, c[1]+1)]
        for q in [(x+a, y+b) for x, y in S for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2)]:
            dx, dy = q[0]-c[0], q[1]-c[1]; L = math.hypot(dx, dy)
            if L < 1e-6 or L > .8: continue
            d = lambda v: ((v[0]-c[0])*dx+(v[1]-c[1])*dy)/L-(L/2-.014); R = []
            for a, b in zip(Q, Q[1:]+Q[:1]):
                da, db = d(a), d(b)
                if da <= 0: R.append(a)
                if da*db < 0: t = da/(da-db); R.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))
            Q = R
        plate(Q, .030, (0, 0, .0), ('piedra_clara', 'yeso', 'piedra', 'yeso_osc', 'piedra_clara')[(i//9*5) % 5], bevel=.014)
DUROS = {'losa': t_losa, 'camino': empedrado, 'cultivo': t_cultivo, 'mosaico': mosaico}

def suave(id, out):
    new_scene(); setup_render(40, threads=1, shadow=False, umbral=.04); bpy.context.scene.view_settings.exposure = -.7; p = SUAVES[id](); repetir(p); f = f'{out}/_{id}.png'
    render(f, bounds=(-N*128, -N*64, N*128, N*64), shadow=False); tono(enderezar(f, N, T), id).save(f'{out}/{id}.png'); os.remove(f); print('OK', id, flush=True)
def duro(id, out):
    """Una casilla rodeada de copias, para que el borde quede igual al centro."""
    new_scene(); setup_render(24, threads=1, shadow=False, umbral=.05); bpy.context.scene.view_settings.exposure = -.5; DUROS[id](); bpy.context.view_layer.update(); L = [o for o in bpy.data.objects if o.type == 'MESH']; sc = bpy.context.scene
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if not (i or j) or id == 'camino': continue
            for o in L:
                q = bpy.data.objects.new('copia', o.data); sc.collection.objects.link(q); q.matrix_world = Matrix.Translation((i, j, 0)) @ o.matrix_world
                for md in o.modifiers: n = q.modifiers.new(md.name, md.type); [setattr(n, a, getattr(md, a)) for a in ('width', 'segments', 'limit_method', 'angle_limit') if hasattr(md, a)]
    f = f'{out}/_{id}.png'; render(f, bounds=(-128, -64, 128, 64), k=4, shadow=False); tono(enderezar(f, 1, 256), id).save(f'{out}/{id}.png'); os.remove(f); print('OK', id, flush=True)

def ruido(out, t=256):
    """R: ruido grande, G: ruido fino, B: red de luz bajo el agua. Todo se repite."""
    r = np.random.default_rng(7)
    def perlin(f):
        g = r.uniform(0, TAU, (f, f)); u = np.arange(t)/t*f; X, Y = np.meshgrid(u, u); i, j = X.astype(int), Y.astype(int); fx, fy = X-i, Y-j; s = lambda v: v*v*v*(v*(v*6-15)+10)
        d = lambda a, b: np.cos(g[(j+b) % f, (i+a) % f])*(fx-a)+np.sin(g[(j+b) % f, (i+a) % f])*(fy-b); a = d(0, 0)*(1-s(fx))+d(1, 0)*s(fx); b = d(0, 1)*(1-s(fx))+d(1, 1)*s(fx); return a*(1-s(fy))+b*s(fy)
    fbm = lambda f, n: sum(perlin(f*2**k)/2**k for k in range(n)); norma = lambda a: np.clip((a-a.mean())/(a.std()*5)+.5, 0, 1)
    P = r.uniform(0, 1, (34, 2)); Q = np.concatenate([P+np.array((i, j)) for i in (-1, 0, 1) for j in (-1, 0, 1)]); u = (np.arange(t)+.5)/t; X, Y = np.meshgrid(u, u); D = np.sort(np.sqrt((X[..., None]-Q[:, 0])**2+(Y[..., None]-Q[:, 1])**2), -1); red = np.clip(1-(D[..., 1]-D[..., 0])/.050, 0, 1)**1.6
    Image.fromarray((np.stack([norma(fbm(4, 4)), norma(fbm(11, 3)), red], -1)*255).astype(np.uint8)).save(f'{out}/ruido.png'); print('OK ruido', flush=True)

if __name__ == '__main__':
    out = f'{sys.argv[1]}/suelo'; os.makedirs(out, exist_ok=True); ids = sys.argv[2:] or [*SUAVES, *DUROS, 'ruido']
    for i in ids: suave(i, out) if i in SUAVES else duro(i, out) if i in DUROS else ruido(out)
