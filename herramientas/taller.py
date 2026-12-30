"""Taller: biblioteca de modelado y render del paquete Barro y Brasa.

Todo se modela por código con Blender (módulo `bpy`). 1 unidad = 1 casilla.
Cámara dimétrica 2:1: una casilla mide TILE x TILE/2 píxeles en HD.
El frente de cada pieza mira hacia -Y (abajo a la izquierda en pantalla).
"""
import math, random, os, json
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, noise

TILE = 256                       # ancho en píxeles de una casilla (HD)
PPU = TILE / math.sqrt(2)        # píxeles por unidad de mundo
TAU = math.tau

# --------------------------------------------------------------- paleta
# nombre: (color, acabado)
PAL = {
    # barro y yeso
    'barro': ('#C4633B', 'clay'), 'barro_osc': ('#8E3F27', 'clay'), 'barro_claro': ('#DE8E5C', 'clay'),
    'yeso': ('#F2DFBE', 'clay'), 'yeso_osc': ('#D9BD93', 'clay'), 'hollin': ('#3A2A2A', 'clay'),
    # esmaltes
    'turquesa': ('#159A94', 'glaze'), 'turquesa_osc': ('#0C6A70', 'glaze'),
    'ciruela': ('#7C2B5C', 'glaze'), 'ciruela_osc': ('#521A42', 'glaze'),
    'mostaza': ('#E8A41E', 'glaze'), 'esmeralda': ('#2C8F5E', 'glaze'), 'celeste': ('#6FC3DD', 'glaze'), 'indigo': ('#2B3F87', 'glaze'), 'indigo_osc': ('#1B2858', 'glaze'),
    'granate': ('#B02A30', 'glaze'), 'crema': ('#FBEBCB', 'glaze'), 'obsidiana': ('#2A2133', 'glaze'),
    # madera, metal, piedra
    'madera': ('#8A5530', 'wood'), 'madera_osc': ('#5A3420', 'wood'), 'madera_clara': ('#C08A50', 'wood'),
    'cobre': ('#C9703C', 'metal'), 'hierro': ('#7D8794', 'metal'), 'oro': ('#F6BC2C', 'metal'),
    'acero': ('#C4CCD6', 'metal'),
    'piedra': ('#9A938B', 'stone'), 'piedra_osc': ('#6C6660', 'stone'), 'piedra_clara': ('#C4BBAE', 'stone'),
    # vegetación y suelo
    'hoja': ('#5E9E32', 'leaf'), 'hoja_osc': ('#3A7230', 'leaf'), 'hoja_clara': ('#96C23E', 'leaf'),
    'pino': ('#2C6B4A', 'leaf'), 'pino_osc': ('#1D4C3A', 'leaf'), 'pino_claro': ('#4C9560', 'leaf'),
    'otono': ('#E07B24', 'leaf'), 'otono_osc': ('#B9441F', 'leaf'), 'otono_claro': ('#F3B235', 'leaf'),
    'jaca': ('#8D62C9', 'leaf'), 'jaca_osc': ('#6440A0', 'leaf'), 'jaca_claro': ('#B893E6', 'leaf'),
    'ceibo': ('#DB3B3F', 'leaf'), 'ceibo_osc': ('#A32233', 'leaf'), 'ceibo_claro': ('#F36E5C', 'leaf'),
    'sauce': ('#86AE4A', 'leaf'), 'sauce_osc': ('#5F8A3C', 'leaf'), 'sauce_claro': ('#B4CF6B', 'leaf'),
    'trigo': ('#EBC04A', 'leaf'), 'tierra': ('#8B5A38', 'soil'), 'tierra_osc': ('#65402A', 'soil'),
    'pasto': ('#7DB13C', 'soil'), 'pasto_osc': ('#649A34', 'soil'), 'pasto_claro': ('#9CC752', 'soil'),
    'arena': ('#EBCB8C', 'soil'), 'nieve': ('#BFD2E0', 'soil'), 'musgo': ('#6E9A35', 'leaf'),
    'abedul': ('#EFE9DC', 'clay'), 'cactus': ('#4B9A62', 'leaf'), 'cactus_osc': ('#33764D', 'leaf'),
    # telas y piel
    'tela_roja': ('#C93A36', 'cloth'), 'tela_crema': ('#F6E7C8', 'cloth'), 'tela_azul': ('#2F6FB5', 'cloth'),
    'tela_mostaza': ('#EBAA2B', 'cloth'), 'tela_verde': ('#3E8A5B', 'cloth'), 'tela_ciruela': ('#8A3A70', 'cloth'),
    'equipo': ('#1E8FA8', 'cloth'),          # color de bando: cámbialo para aliados y enemigos
    'cuero': ('#83502F', 'cloth'), 'paja': ('#E3BF68', 'cloth'), 'lana': ('#F4EEE2', 'cloth'),
    'piel1': ('#D99A6C', 'skin'), 'piel2': ('#A8683F', 'skin'), 'piel3': ('#7A4A30', 'skin'), 'piel4': ('#EDBE95', 'skin'),
    'pelo': ('#3B2522', 'cloth'), 'pelo_rojo': ('#A8482A', 'cloth'), 'pelo_gris': ('#C9C4BE', 'cloth'),
    # luz
    'brasa': ('#FF7A1F', 'glow'), 'brasa_fuerte': ('#FFC04A', 'glow'), 'ventana': ('#FFC961', 'glowsoft'),
    'luz_azul': ('#66E4FF', 'glow'), 'luz_lila': ('#D59BFF', 'glow'), 'luz_verde': ('#B8FF7A', 'glow'),
    # varios
    'agua': ('#2FA7C4', 'water'), 'agua_osc': ('#1C7FA6', 'water'), 'espuma': ('#D9F4F4', 'clay'),
    'negro': ('#1C1518', 'glaze'), 'blanco': ('#FFFFFF', 'glaze'), 'hueso': ('#F4E7CF', 'clay'),
    'hielo': ('#A9E2F5', 'crystal'), 'hielo_osc': ('#5CB4DD', 'crystal'), 'gema': ('#FF5A3C', 'crystal'),
    'cristal': ('#8D7BFF', 'crystal'), 'rosa': ('#F28BAA', 'glaze'), 'rosa_claro': ('#FBC3CF', 'glaze'),
    'naranja': ('#F58A1F', 'glaze'), 'fruta_roja': ('#D9263A', 'glaze'),
}

def lin(h, k=1.0):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(min(1, ((x/12.92) if x <= .04045 else ((x+.055)/1.055)**2.4)*k) for x in c) + (1.0,)

FIN = {  # rugosidad, metal, barniz, relieve, escala del ruido, contraste del color
    'clay': (.78, 0, .0, .22, 9, .16), 'glaze': (.30, 0, .55, .05, 5, .14), 'wood': (.70, 0, 0, .25, 7, .30),
    'metal': (.34, .85, 0, .06, 8, .12), 'stone': (.88, 0, 0, .35, 6, .28), 'leaf': (.62, 0, .08, .06, 4, .26),
    'soil': (.92, 0, 0, .30, 10, .16), 'cloth': (.85, 0, 0, .12, 22, .10), 'skin': (.55, 0, .12, .03, 6, .06),
    'water': (.10, 0, .6, .10, 3, .22), 'crystal': (.12, 0, .8, .0, 3, .22),
}
_m = {}
def reset_materials(): _m.clear()

def mat(name):
    """Material de la paleta, con variación de color y relieve de pieza hecha a mano."""
    if name in _m: return _m[name]
    hexc, fin = PAL[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; I = b.inputs; col = lin(hexc)
    m.diffuse_color = col; m['color'] = hexc
    I['Base Color'].default_value = col
    if fin in ('glow', 'glowsoft'):
        I['Base Color'].default_value = lin(hexc, .25)
        I['Emission Color'].default_value = col
        I['Emission Strength'].default_value = 1.05 if fin == 'glow' else .85
        I['Roughness'].default_value = .5
    else:
        r, met, coat, bump, sc, var = FIN[fin]
        I['Roughness'].default_value = r; I['Metallic'].default_value = met
        I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .12
        tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = sc; nz.inputs['Detail'].default_value = 2
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
        if fin == 'wood':
            mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (3, 3, .5)
            nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
        rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
        e[0].position, e[1].position = .32, .68
        e[0].color = lin(hexc, 1 - var); e[1].color = lin(hexc, 1 + var)
        nt.links.new(nz.outputs[0], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], I['Base Color'])
        if bump:
            bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02
            nt.links.new(nz.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], I['Normal'])
        if fin == 'crystal':
            I['Emission Color'].default_value = col; I['Emission Strength'].default_value = .22
    _m[name] = m
    return m

# --------------------------------------------------------------- objetos
_cur = {'root': None}
MARCAS, MUEVE, GIRA = [], [], []
def marca(tipo, loc, parent=None, s=1.0):
    """Punto que el juego anima: humo, fuego, luz, chispa, agua..."""
    MARCAS.append((tipo, parent, Vector(loc), s))
def mueve(g, fn):
    """El grupo g se mueve: fn(k) lo pone en el cuadro k de los CICLO que tiene la vuelta."""
    MUEVE.append((g, fn))
def gira(g, vel=1.0):
    """Rueda, engranaje o aspas: el juego la hace girar en su plano XZ, a vel radianes por segundo."""
    GIRA.append((g, vel))
CICLO = 8
def movil(o):
    """¿Está dentro de un grupo que se mueve?"""
    G = {g for g, _ in MUEVE} | {g for g, _ in GIRA}
    while o:
        if o in G: return True
        o = o.parent
    return False

def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True); reset_materials(); MARCAS.clear(); MUEVE.clear(); GIRA.clear()
    r = bpy.data.objects.new('raiz', None); bpy.context.scene.collection.objects.link(r); _cur['root'] = r
    return r
def root(): return _cur['root']

def grp(name, loc=(0, 0, 0), parent=None, rot=(0, 0, 0)):
    """Pivote: agrupa partes para poder girarlas y animarlas."""
    o = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(o)
    o.parent = parent or root(); o.location = loc; o.rotation_euler = rot
    return o

def link(bm, m, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=True, bevel=0, scale=None, sub=0, name='p', recalc=True):
    if recalc: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for x in ([m] if isinstance(m, str) else m): me.materials.append(mat(x))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.parent = parent or root(); o.location = loc; o.rotation_euler = rot
    if scale is not None: o.scale = (scale,)*3 if isinstance(scale, (int, float)) else scale
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .6
    if sub:
        s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = sub
    if smooth: me.shade_smooth()
    return o

def box(size, loc, m, bevel=.025, rot=(0, 0, 0), taper=1.0, parent=None):
    """Caja apoyada en loc (centro de la base)."""
    bm = bmesh.new(); x, y, z = size
    v = [bm.verts.new((sx*x/2*k, sy*y/2*k, h)) for h, k in ((0, 1), (z, taper)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): bm.faces.new([v[i] for i in f])
    return link(bm, m, loc, rot, parent, smooth=False, bevel=min(bevel, min(size)*.4))

def contour(sx, sy, p, seg):
    """Puntos de la superelipse a distancias iguales."""
    if p == 2 and sx == sy: return [(sx*math.cos(TAU*i/seg), sy*math.sin(TAU*i/seg)) for i in range(seg)]
    N = 1440; f = lambda c: math.copysign(abs(c)**(2/p), c)
    P = [(sx*f(math.cos(TAU*i/N)), sy*f(math.sin(TAU*i/N))) for i in range(N+1)]; cum = [0]
    for a, b in zip(P, P[1:]): cum.append(cum[-1]+math.hypot(b[0]-a[0], b[1]-a[1]))
    out, k = [], 0
    for i in range(seg):
        d = cum[-1]*i/seg
        while cum[k+1] < d: k += 1
        t = (d-cum[k])/max(1e-9, cum[k+1]-cum[k]); out.append((P[k][0]+(P[k+1][0]-P[k][0])*t, P[k][1]+(P[k+1][1]-P[k][1])*t))
    return out

def loft(profile, m, loc=(0, 0, 0), sx=1, sy=1, p=2, seg=40, rib=0, ribn=0, rot=(0, 0, 0), parent=None, smooth=True, mats=None, scale=None):
    """Torno: perfil [(radio, z)]. p=2 círculo, p=5 cuadrado redondeado. rib/ribn: gajos.
    mats: función(indice de anillo) -> índice de material."""
    bm = bmesh.new(); rings = []; D = contour(sx, sy, p, seg)
    def pt(i, r):
        k = 1 + (rib*(abs(math.cos(math.pi*ribn*i/seg))-.6) if ribn else 0); return (D[i][0]*r*k, D[i][1]*r*k)
    for r, z in profile:
        if r <= 1e-5: rings.append([bm.verts.new((0, 0, z))])
        else: rings.append([bm.verts.new((*pt(i, r), z)) for i in range(seg)])
    for j, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(seg):
            k = (i+1) % seg
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: f = bm.faces.new((a[0], b[k], b[i]))
            elif len(b) == 1: f = bm.faces.new((a[i], a[k], b[0]))
            else: f = bm.faces.new((a[i], a[k], b[k], b[i]))
            if mats: f.material_index = mats(j)
    if len(rings[0]) > 1: bm.faces.new(rings[0][::-1])
    if len(rings[-1]) > 1: bm.faces.new(rings[-1])
    o = link(bm, m, loc, rot, parent, smooth, scale=scale)
    if smooth:
        o.data.set_sharp_from_angle(angle=.9)
    return o

def cyl(r, h, loc, m, r2=None, seg=20, rot=(0, 0, 0), parent=None, p=2):
    r2 = r if r2 is None else r2; e = min(.02, r*.25, h*.25)
    return loft([(r-e, 0), (r, e), (r2, h-e), (max(r2-e, 0), h)], m, loc, seg=seg, rot=rot, parent=parent, p=p)

def ball(r, loc, m, scale=None, rot=(0, 0, 0), parent=None, sub=3):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    return link(bm, m, loc, rot, parent, scale=scale)

def blob(r, loc, m, amp=.18, freq=1.6, seed=0, scale=(1, 1, 1), sub=3, parent=None, flat=False, rot=(0, 0, 0)):
    """Esfera deformada con ruido: rocas (flat=True), copas, nubes."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    off = Vector((seed*7.13, seed*3.7, seed*1.9))
    for v in bm.verts:
        n = noise.noise(v.co*freq+off)
        v.co = Vector((v.co.x*scale[0], v.co.y*scale[1], v.co.z*scale[2]))*r*(1+amp*n*1.6)
    return link(bm, m, loc, rot, parent, smooth=not flat)

def rock(r, loc, m='piedra', seed=0, scale=(1, 1, .8), parent=None, cuts=9):
    """Roca facetada: esfera recortada por planos."""
    rnd = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    for _ in range(cuts):
        n = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.35, 1))).normalized(); d = r*rnd.uniform(.66, .88)
        for v in bm.verts:
            e = v.co.dot(n)-d
            if e > 0: v.co -= n*e
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=r*.02)
    bmesh.ops.dissolve_limit(bm, angle_limit=.06, verts=bm.verts, edges=bm.edges)
    return link(bm, m, loc, (0, 0, rnd.uniform(0, 6)), parent, smooth=False, bevel=r*.05, scale=scale)

def spline(pts, n):
    """Catmull-Rom por los puntos, n tramos por segmento."""
    P = [Vector(p) for p in pts]; P = [P[0]*2-P[1]]+P+[P[-1]*2-P[-2]]; out = []
    for i in range(1, len(P)-2):
        a, b, c, d = P[i-1:i+3]
        for k in range(n):
            t = k/n; out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return out+[P[-2]]

def tube(pts, radii, m, seg=10, n=4, parent=None, belly=None, up=(0, 0, 1), loc=(0, 0, 0), rot=(0, 0, 0), bw=.32, p=2, scale=None):
    """Tubo por una curva; radii: número o (ancho, alto) por punto. belly: material para la cara inferior."""
    R = [Vector((r, r, 0)) if isinstance(r, (int, float)) else Vector((r[0], r[1], 0)) for r in radii]
    C = spline(pts, n); W = spline(R, n); bm = bmesh.new(); rings = []; up = Vector(up)
    side = None
    for i, c in enumerate(C):
        t = (C[min(i+1, len(C)-1)]-C[max(i-1, 0)]).normalized()
        s = t.cross(up)
        if s.length < .15: s = side if side else t.cross(Vector((0, 1, 0)))
        s = (s-t*s.dot(t)).normalized()
        if side and s.dot(side) < 0: s = -s
        side = s; u = s.cross(t); w, h = max(W[i].x, .002), max(W[i].y, .002)
        if u.dot(up) < 0 and abs(t.dot(up)) < .9: u = -u
        ring = []
        for k in range(seg):
            a = TAU*k/seg; ca, sa = math.cos(a), math.sin(a)
            ring.append(bm.verts.new(c+s*w*math.copysign(abs(ca)**(2/p), ca)+u*h*math.copysign(abs(sa)**(2/p), sa)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            f = bm.faces.new((a[k], a[(k+1) % seg], b[(k+1) % seg], b[k]))
            if belly:
                mid = ((k+.5)/seg-.75+1.5) % 1-.5
                f.material_index = 1 if abs(mid) < bw/2 else 0
    for r, end in ((rings[0], -1), (rings[-1], 1)):
        c = sum((v.co for v in r), Vector())/seg; e = C[0]-C[1] if end < 0 else C[-1]-C[-2]
        w = W[0 if end < 0 else -1].x; tip = bm.verts.new(c+e.normalized()*w*.55)
        for k in range(seg): bm.faces.new((r[k], r[(k+1) % seg], tip))
    return link(bm, [m, belly] if belly else m, loc, rot, parent, scale=scale)

def spike(a, b, r, m, parent=None, seg=8, bend=(0, 0, 0), tip=.004):
    a, b, k = Vector(a), Vector(b), Vector(bend)
    return tube([a, (a+b)/2+k, b], [r, r*.62, tip], m, seg=seg, n=3, parent=parent)

def ring(r, t, loc, m, rot=(0, 0, 0), seg=24, parent=None, p=2, sx=1, sy=1):
    bm = bmesh.new(); V = []
    for i in range(seg):
        a = TAU*i/seg; c, s = math.cos(a), math.sin(a); d = Vector((sx*math.copysign(abs(c)**(2/p), c), sy*math.copysign(abs(s)**(2/p), s), 0))
        V.append([bm.verts.new(d*(r+t*math.cos(TAU*k/8))+Vector((0, 0, t*math.sin(TAU*k/8)))) for k in range(8)])
    for i in range(seg):
        for k in range(8): bm.faces.new((V[i][k], V[(i+1) % seg][k], V[(i+1) % seg][(k+1) % 8], V[i][(k+1) % 8]))
    return link(bm, m, loc, rot, parent)

def plate(poly, h, loc, m, rot=(0, 0, 0), parent=None, bevel=.01, smooth=False):
    """Polígono (x, y) extruido h en z local."""
    bm = bmesh.new(); vs = [bm.verts.new((x, y, 0)) for x, y in poly]; f = bm.faces.new(vs)
    g = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in g['geom']:
        if isinstance(v, bmesh.types.BMVert): v.co.z += h
    return link(bm, m, loc, rot, parent, smooth=smooth, bevel=min(bevel, h*.4))

def sheet(fn, nu, nv, m, parent=None, thick=.012, loc=(0, 0, 0), rot=(0, 0, 0), stripes=None):
    """Superficie fn(u, v) con grosor: velas, banderas, toldos, membranas."""
    bm = bmesh.new(); V = [[bm.verts.new(fn(i/nu, j/nv)) for j in range(nv+1)] for i in range(nu+1)]
    for i in range(nu):
        for j in range(nv):
            q = [V[i][j], V[i+1][j], V[i+1][j+1], V[i][j+1]]
            if len({tuple(round(c, 5) for c in x.co) for x in q}) < 3: continue
            f = bm.faces.new(q)
            if stripes: f.material_index = stripes(i, j)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    o = link(bm, m, loc, rot, parent)
    s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 0
    return o

def leafball(r, loc, mats, n=90, size=.11, seed=0, scale=(1, 1, 1), parent=None, amp=.2, droop=.25):
    """Copa: núcleo oscuro y hojas sueltas orientadas hacia fuera."""
    dark, mid, light = mats; rnd = random.Random(seed); par = parent
    blob(r*.93, loc, dark, amp=amp, seed=seed, scale=scale, sub=2, parent=par)
    bm = bmesh.new(); off = Vector((seed*7.13, seed*3.7, seed*1.9)); ga = math.pi*(3-math.sqrt(5))
    for i in range(n):
        z = 1-2*(i+.5)/n
        if z < -.72: continue
        q = math.sqrt(1-z*z); a = ga*i+rnd.uniform(-.2, .2); d = Vector((q*math.cos(a), q*math.sin(a), z))
        k = r*(1+amp*1.6*noise.noise(d*1.6+off))*rnd.uniform(.93, 1.05); c = Vector((d.x*scale[0], d.y*scale[1], d.z*scale[2]))*k
        t = Vector((-d.y, d.x, 0)); t = t.normalized() if t.length > .05 else Vector((1, 0, 0))
        dn = d.cross(t); dn = dn if dn.z < 0 else -dn
        ang = rnd.uniform(-.7, .7); t2 = t*math.cos(ang)+dn*math.sin(ang); d2 = dn*math.cos(ang)-t*math.sin(ang)
        s = size*rnd.uniform(.75, 1.25); lift = d*s
        pts = [c-d2*s*.7+lift*.1, c-t2*s*.46+lift*.28, c+d2*s*1.25+lift*(.30-droop), c+t2*s*.46+lift*.28, c+lift*.52]
        v = [bm.verts.new(x) for x in pts]; mi = 1 if d.z*.7+rnd.uniform(-.55, .55)+(-d.y-d.x*.3)*.35 > .28 else 0
        for a_, b_ in ((0, 1), (1, 2), (2, 3), (3, 0)):
            f = bm.faces.new((v[a_], v[b_], v[4])); f.material_index = mi
    return link(bm, [mid, light], loc, (0, 0, 0), par, recalc=False)

def zigzag(sx, sy, p, z, h, n, m, parent=None, loc=(0, 0, 0), r=1.0, out=.012):
    """Greca pintada: triángulos alrededor del muro."""
    bm = bmesh.new(); K = 6; C = contour(sx*r, sy*r, p, n*K); N = len(C)
    def at(i, zz):
        q = Vector((*C[i % N], 0)); d = Vector((*C[(i+1) % N], 0))-Vector((*C[(i-1) % N], 0)); nr = Vector((d.y, -d.x, 0)).normalized()
        return q+nr*out+Vector((0, 0, zz))
    for i in range(n):
        lo = [bm.verts.new(at(i*K+k, z)) for k in range(K+1)]; hi = [bm.verts.new(at(i*K+k, z+h*(1-abs(k-K/2)/(K/2)))) for k in range(1, K)]
        up = [lo[0]]+hi+[lo[-1]]
        for k in range(K):
            q = [lo[k], lo[k+1], up[k+1], up[k]]; q = [v for j, v in enumerate(q) if v not in q[:j]]
            if len(q) > 2: bm.faces.new(q)
    return link(bm, m, loc, (0, 0, 0), parent, smooth=False, recalc=False)

def fusionar():
    """Une las mallas de cada articulación en una sola: menos objetos, render más rápido y GLB más liviano."""
    dg = bpy.context.evaluated_depsgraph_get(); G = {}
    for o in bpy.data.objects:
        if o.type == 'MESH' and not o.name.startswith('piso_sombra'): G.setdefault(o.parent, []).append(o)
    for par, L in G.items():
        bm = bmesh.new(); mats = []
        for o in L:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(Matrix.LocRotScale(o.location, o.rotation_euler, o.scale)); mp = []
            for m in o.data.materials:
                if m not in mats: mats.append(m)
                mp.append(mats.index(m))
            ix = [0]*len(me.polygons); me.polygons.foreach_get('material_index', ix); me.polygons.foreach_set('material_index', [mp[min(i, len(mp)-1)] for i in ix]); bm.from_mesh(me); bpy.data.meshes.remove(me)
        nm = bpy.data.meshes.new((par.name if par else 'raiz')+'_malla'); bm.to_mesh(nm); bm.free(); [nm.materials.append(m) for m in mats]
        for o in L: bpy.data.objects.remove(o)
        n = bpy.data.objects.new(nm.name, nm); bpy.context.scene.collection.objects.link(n); n.parent = par
    bpy.context.view_layer.update()

# --------------------------------------------------------------- render
ELEV = math.radians(30)
RIGHT = Vector((1, 1, 0)).normalized()
FWD = Vector((-math.cos(ELEV)/math.sqrt(2), math.cos(ELEV)/math.sqrt(2), -math.sin(ELEV)))
UP = RIGHT.cross(FWD)

def setup_render(samples=40, threads=0, shadow=True, umbral=.05):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'CPU'; c.samples = samples; c.use_denoising = True; c.denoising_quality = 'FAST'; c.denoising_prefilter = 'NONE'; c.use_adaptive_sampling = True; c.adaptive_threshold = umbral; c.adaptive_min_samples = 5
    c.use_fast_gi = True; c.ao_bounces_render = 1; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transparent_max_bounces = 6; c.caustics_reflective = c.caustics_refractive = False
    if threads: s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.render.film_transparent = True; s.render.use_persistent_data = True
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.view_settings.exposure = 0
    im = s.render.image_settings; im.file_format = 'PNG'; im.color_mode = 'RGBA'; im.compression = 20
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
    # cielo: más claro arriba, rebote cálido abajo
    nt = w.node_tree; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); rp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs['Z'], rp.inputs['Fac'])
    rp.color_ramp.elements[0].color = (.50, .36, .27, 1); rp.color_ramp.elements[0].position = .0
    rp.color_ramp.elements[1].color = (.62, .78, 1.0, 1); rp.color_ramp.elements[1].position = .75
    nt.links.new(rp.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = .85
    def sun(name, frm, col, e, ang):
        d = bpy.data.lights.new(name, 'SUN'); d.energy = e; d.color = col; d.angle = ang
        o = bpy.data.objects.new(name, d); s.collection.objects.link(o)
        o.rotation_euler = (-Vector(frm)).to_track_quat('-Z', 'Y').to_euler(); return o
    sun('sol', (-.55, -.85, 1.75), (1, .91, .76), 3.4, .10)
    k = sun('contra', (.4, 1.0, .55), (.60, .74, 1), .9, .5); k.data.use_shadow = False
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam
    cam.data.type = 'ORTHO'; cam.data.clip_end = 200
    cam.rotation_euler = FWD.to_track_quat('-Z', 'Y').to_euler()
    s['sombra'] = bool(shadow)
    return cam

def nubes():
    """Vértices en mundo de cada pieza visible."""
    dg = bpy.context.evaluated_depsgraph_get(); out = []
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or o.hide_render or o.name.startswith('piso_sombra'): continue
        e = o.evaluated_get(dg); co = np.empty(len(e.data.vertices)*3); e.data.vertices.foreach_get('co', co); M = np.array(e.matrix_world); out.append(co.reshape(-1, 3) @ M[:3, :3].T+M[:3, 3])
    return np.concatenate(out)
def sombra(W): z = np.maximum(W[:, 2], 0); return np.stack([W[:, 0]+z*.33, W[:, 1]+z*.51], 1)

def piso(grupos, m=.13):
    """Receptor de sombra recortado a la zona que la necesita (los píxeles vacíos no cuestan)."""
    bm = bmesh.new()
    for W in grupos:
        P = np.concatenate([W[:, :2], sombra(W)]); P = P[np.unique(np.round(P/.03), axis=0, return_index=True)[1]]; an = np.arange(12)*TAU/12
        dirs = np.stack([np.cos(np.arange(64)*TAU/64), np.sin(np.arange(64)*TAU/64)], 1); P = P[np.unique(np.argmax(P @ dirs.T, axis=0))]
        P = (P[:, None]+m*np.stack([np.cos(an), np.sin(an)], 1)[None]).reshape(-1, 2); Q = sorted(map(tuple, P)); H = []
        for seq in (Q, Q[::-1]):
            h = []
            for p in seq:
                while len(h) > 1 and (h[-1][0]-h[-2][0])*(p[1]-h[-2][1])-(h[-1][1]-h[-2][1])*(p[0]-h[-2][0]) <= 1e-9: h.pop()
                h.append(p)
            H += h[:-1]
        bm.faces.new([bm.verts.new((*p, 0)) for p in H])
    me = bpy.data.meshes.new('piso_sombra'); bm.to_mesh(me); bm.free(); g = bpy.data.objects.new('piso_sombra', me); bpy.context.scene.collection.objects.link(g); g.is_shadow_catcher = True; g.visible_glossy = False
    return g

def screen_bounds(pad=10, shadow=0.0):
    """Recuadro en píxeles HD (relativo al origen del mundo) de todo lo modelado."""
    W = nubes(); r, u = np.array(RIGHT), np.array(UP); X, Y = W @ r, W @ u
    if shadow: S = sombra(W); S = np.concatenate([S, S[:, :1]*0], 1); X = np.concatenate([X, S @ r]); Y = np.concatenate([Y, S @ u])
    return X.min()*PPU-pad, Y.min()*PPU-pad, X.max()*PPU+pad, Y.max()*PPU+pad

def limpiar(path, corte=26, hasta=120):
    """Quita el velo casi invisible del borde de la sombra."""
    from PIL import Image
    a = np.array(Image.open(path).convert('RGBA')); al = a[..., 3].astype(np.float32); bajo = (al < hasta) & (a[..., :3].max(-1) < 40); al[bajo] = np.maximum(0, (al[bajo]-corte)*hasta/(hasta-corte)); a[..., 3] = al; a[a[..., 3] == 0] = 0; Image.fromarray(a).save(path)

def render(path, bounds=None, k=1.0, shadow=True, multiple=2):
    """Renderiza y devuelve tamaño y ancla (píxel donde cae el centro de la huella)."""
    s = bpy.context.scene; cam = s.camera; x0, y0, x1, y1 = bounds or screen_bounds(shadow=1.0 if shadow else 0)
    if shadow and s.get('sombra') and 'piso_sombra' not in bpy.data.objects: piso([nubes()])
    x0, y0 = math.floor(x0), math.floor(y0); W = math.ceil((x1-x0)/multiple)*multiple; H = math.ceil((y1-y0)/multiple)*multiple
    cx, cy = (x0+W/2)/PPU, (y0+H/2)/PPU
    cam.location = RIGHT*cx+UP*cy-FWD*60; cam.data.ortho_scale = max(W, H)/PPU
    s.render.resolution_x, s.render.resolution_y = round(W*k), round(H*k); s.render.resolution_percentage = 100
    s.render.filepath = path; bpy.ops.render.render(write_still=True); limpiar(path)
    return dict(w=round(W*k), h=round(H*k), ax=round(-x0*k, 1), ay=round((H+y0)*k, 1))

# --------------------------------------------------------------- pases que usa el juego
def puntos():
    """Marcas proyectadas en la pantalla: (tipo, x, y, escala) en píxeles HD desde el ancla."""
    bpy.context.view_layer.update(); out = []
    for t, par, loc, s in MARCAS:
        p = (par or root()).matrix_world @ loc; out.append([t, round(p.dot(RIGHT)*PPU, 1), round(-p.dot(UP)*PPU, 1), round(s, 3)])
    return out

def solo_quieto():
    """Lo que se mueve deja su sombra pero no se dibuja: va aparte, encima."""
    G = {g for g, _ in GIRA}
    for o in bpy.data.objects:
        if o.type != 'MESH' or not movil(o): continue
        o.visible_camera = False; o.visible_glossy = False; q = o
        while q:      # lo que gira tampoco deja sombra: se vería quieta
            if q in G: o.visible_shadow = o.visible_diffuse = False
            q = q.parent

def solo_movil(ruta, medida):
    """Una tira de CICLO cuadros por cada cosa que se mueve; lo quieto solo tapa. Devuelve los recortes dentro del dibujo completo."""
    from PIL import Image
    s = bpy.context.scene; r = s.render; W, H, ax, ay = medida['w'], medida['h'], medida['ax'], medida['ay']; par = lambda v: int(v)//2*2; out = []
    dentro = lambda o, g: o is not None and (o is g or dentro(o.parent, g)); mallas = [o for o in bpy.data.objects if o.type == 'MESH']; C = {}
    for g, _ in MUEVE: C.setdefault(g.parent if g.name.startswith('tela') else g, []).append(g)      # las telas de un mismo paño van juntas
    grupos = [[o for o in mallas if any(dentro(o, g) for g in L)] for L in C.values()]; todos = {o for G in grupos for o in G}
    for o in mallas:
        if o.name.startswith('piso_sombra'): o.hide_render = True
        elif o not in todos and o.visible_camera: o.is_holdout = True
    for n, G in enumerate(grupos):
        for o in todos: o.visible_camera = o in G
        B = None
        for k in range(CICLO):
            for _, fn in MUEVE: fn(k)
            bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
            for o in G:
                e = o.evaluated_get(dg); c = len(e.data.vertices)
                if not c or max(abs(v) for v in o.matrix_world.to_scale()) < .01: continue
                co = np.empty(c*3); e.data.vertices.foreach_get('co', co); M = np.array(e.matrix_world); P = co.reshape(-1, 3) @ M[:3, :3].T+M[:3, 3]
                X, Y = P @ np.array(RIGHT)*PPU, P @ np.array(UP)*PPU; b = (X.min(), Y.min(), X.max(), Y.max()); B = b if B is None else (min(B[0], b[0]), min(B[1], b[1]), max(B[2], b[2]), max(B[3], b[3]))
        x0, y0 = max(0, par(B[0]+ax-3)), max(0, par(ay-B[3]-3)); x1, y1 = min(W, par(B[2]+ax+5)), min(H, par(ay-B[1]+5))
        r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x0+.5)/W, (x1+.5)/W, (H-y1+.5)/H, (H-y0+.5)/H      # medio píxel de más: Blender corta los decimales
        tira = Image.new('RGBA', ((x1-x0)*CICLO, y1-y0)); path = f'{ruta}{n}.png'
        for k in range(CICLO):
            for _, fn in MUEVE: fn(k)
            bpy.context.view_layer.update(); r.filepath = path; bpy.ops.render.render(write_still=True); im = Image.open(path).convert('RGBA'); assert im.size == (x1-x0, y1-y0), (im.size, x1-x0, y1-y0); tira.paste(im, (k*(x1-x0), 0))
        tira.save(path); out.append([x0, y0, x1-x0, y1-y0])
    r.use_border = r.use_crop_to_border = False
    for o in mallas: o.is_holdout = False; o.hide_render = False
    return out

def solo_luz(path, k=.25, fuerza=7.0):
    """Cuánto ilumina de noche lo que brilla: superficies blancas y nada de sol. Se guarda sobre negro."""
    s = bpy.context.scene; s.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.data.energy = 0
        if o.type == 'MESH': o.visible_camera = True; o.hide_render = o.name.startswith('piso_sombra')
    for m in bpy.data.materials:
        b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
        if not b: continue
        fin = PAL[m.name.split('.')[0]][1]; hexc = PAL[m.name.split('.')[0]][0]
        if fin.startswith('glow'): b.inputs['Emission Strength'].default_value = fuerza
        elif fin == 'crystal': b.inputs['Emission Strength'].default_value = .5
        else:
            for l in list(b.inputs['Base Color'].links): m.node_tree.links.remove(l)
            b.inputs['Base Color'].default_value = (.8, .8, .8, 1); b.inputs['Metallic'].default_value = 0; b.inputs['Coat Weight'].default_value = 0; b.inputs['Roughness'].default_value = 1
    r = s.render; w, h = r.resolution_x, r.resolution_y; r.resolution_x, r.resolution_y = max(1, round(w*k)), max(1, round(h*k)); s.cycles.samples = 96; s.cycles.adaptive_threshold = .02
    r.filepath = path; bpy.ops.render.render(write_still=True); r.resolution_x, r.resolution_y = w, h
    from PIL import Image
    a = np.array(Image.open(path).convert('RGBA')).astype(np.float32); a[..., :3] *= a[..., 3:]/255; Image.fromarray(a[..., :3].astype(np.uint8)).save(path); return int(a[..., :3].max())

def de_frente(path, g, k=1.0):
    """Una rueda vista de frente, para hacerla girar en el juego. Devuelve tamaño y la matriz que la pone en su lugar."""
    s = bpy.context.scene; ver = set()
    def baja(o):
        ver.add(o); [baja(c) for c in o.children]
    baja(g); oculto = [o for o in bpy.data.objects if o.type == 'MESH' and o not in ver and not o.hide_render]
    for o in oculto: o.hide_render = True
    for o in ver: o.visible_camera = True
    bpy.context.view_layer.update(); M = g.matrix_world.copy(); R = M.to_3x3().normalized(); ex, ey, ez = (R @ Vector(v) for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1))); c = M.translation; rad_ = 0; dg = bpy.context.evaluated_depsgraph_get()
    for o in ver:
        if o.type == 'MESH': rad_ = max(rad_, max(math.hypot((p-c).dot(ex), (p-c).dot(ez)) for p in (o.evaluated_get(dg).matrix_world @ v.co for v in o.evaluated_get(dg).data.vertices)))
    lado = math.ceil(rad_*PPU*k+3)*2; cam = s.camera; antes = (cam.location.copy(), cam.rotation_euler.copy(), cam.data.ortho_scale, s.render.resolution_x, s.render.resolution_y)
    cam.matrix_world = Matrix.Translation(c-ey*20) @ Matrix((ex, ez, -ey)).transposed().to_4x4(); cam.data.ortho_scale = lado/PPU/k; s.render.resolution_x = s.render.resolution_y = lado; s.render.filepath = path; bpy.ops.render.render(write_still=True)
    cam.location, cam.rotation_euler, cam.data.ortho_scale, s.render.resolution_x, s.render.resolution_y = antes
    for o in oculto: o.hide_render = False
    A = np.array([[ex.dot(RIGHT), -ez.dot(RIGHT)], [-ex.dot(UP), ez.dot(UP)]]); U, S, Vt = np.linalg.svd(A)
    if np.linalg.det(U) < 0: U[:, 1] *= -1; S[1] *= -1
    if np.linalg.det(Vt) < 0: Vt[1] *= -1; S[1] *= -1
    return dict(lado=lado, x=round(c.dot(RIGHT)*PPU, 1), y=round(-c.dot(UP)*PPU, 1), a=round(math.atan2(U[1, 0], U[0, 0]), 4), sx=round(float(S[0]), 4), sy=round(float(S[1]), 4), b=round(math.atan2(Vt[1, 0], Vt[0, 0]), 4))
