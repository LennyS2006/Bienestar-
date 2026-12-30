"""Edificios: muros de vasija, tapas esmaltadas y perillas de cobre."""
from taller import *
from dragones import flame, SPECIES, huevo, crystal, nido, estrella, build

NV = 1      # nivel del edificio que se está modelando: 1, 2 o 3
def nivel(fn, n):
    """El mismo constructor, con el nivel n."""
    def hacer():
        global NV; NV = n
        try: fn()
        finally: NV = 1
    return hacer
POR = lambda a, b, c: (a, b, c)[NV-1]

# ---------------------------------------------------------------- piezas comunes
def dens(P, n=5):
    Q = spline([(r, 0, z) for r, z in P], n); Q = [(max(0, q.x), q.z) for q in Q]; return Q
def rad(P):
    def R(z):
        for a, b in zip(P, P[1:]):
            if min(a[1], b[1]) <= z <= max(a[1], b[1]) and abs(b[1]-a[1]) > 1e-6: return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])
        return P[-1][0]
    return R

def greca(R, z, h, n, m, parent=None, loc=(0, 0, 0), p=2, sx=1, sy=1, out=.006, inv=False):
    """Triángulos pintados que siguen la curva del muro."""
    bm = bmesh.new(); K = 24; C = contour(sx, sy, p, n*K); N = n*K; J = 4
    def at(i, zz):
        k = math.floor(i); t = i-k; a, b = C[k % N], C[(k+1) % N]; r = R(zz)+out; return Vector(((a[0]+(b[0]-a[0])*t)*r, (a[1]+(b[1]-a[1])*t)*r, zz))
    for i in range(n):
        filas = []
        for j in range(J+1):
            f = j/J; w = K*.5*(1-f); zz = z+h*(f if not inv else 1-f); c = i*K+K/2
            filas.append([bm.verts.new(at(c-w+2*w*q/4, zz)) for q in range(5)] if j < J else [bm.verts.new(at(c, zz))])
        for a, b in zip(filas, filas[1:]):
            for q in range(4): bm.faces.new((a[q], a[q+1], b[q+1], b[q]) if len(b) > 1 else (a[q], a[q+1], b[0]))
    bm.normal_update()
    for f in bm.faces:
        c = f.calc_center_median()
        if f.normal.dot(Vector((c.x, c.y, 0))) < 0: f.normal_flip()
    return link(bm, m, loc, (0, 0, 0), parent, smooth=False, recalc=False)

def franja(R, z0, z1, m, parent=None, loc=(0, 0, 0), p=2, sx=1, sy=1, seg=56, out=.004):
    n = 5; return loft([(R(z0)-.02, z0)]+[(R(z0+(z1-z0)*i/n)+out, z0+(z1-z0)*i/n) for i in range(n+1)]+[(R(z1)-.02, z1)], m, loc, sx, sy, p, seg, parent=parent)

def muro(w, h, loc=(0, 0, 0), m='yeso', p=5, sx=1, sy=1, parent=None, banda='barro', gr='crema', n=24, seg=64):
    P = dens([(w*.93, 0), (w, h*.30), (w*1.01, h*.52), (w*.97, h*.82), (w*.90, h)], 4); loft(P, m, loc, sx, sy, p, seg, parent=parent); R = rad(P)
    if banda: franja(R, h*.20, h*.44, banda, parent, loc, p, sx, sy, seg)
    if gr: greca(R, h*.225, h*.17, n, gr, parent, loc, p, sx, sy, .008)
    if NV > 1 and banda and h > .6: franja(R, h*.86, h*.93, POR('', banda, 'oro'), parent, loc, p, sx, sy, seg, .006)
    return R

def perilla(loc, s=1, m='cobre', parent=None):
    return loft([(.11*s, 0), (.09*s, .05*s), (.17*s, .11*s), (.19*s, .17*s), (.13*s, .24*s), (.03*s, .29*s), (0, .30*s)], m, loc, seg=20, parent=parent)

def tapa(w, z, m, h=None, p=5, loc=(0, 0), tiers=3, sx=1, sy=1, knob=1.0, ribn=None, parent=None, km='cobre', seg=112, filo=True):
    """Techo-tapa en gradas. Con el nivel gana un filete en el alero y una perilla más rica."""
    h = h or w*.78
    if NV > 1 and filo:
        C = contour(w*1.015*sx, w*1.015*sy, p, 72); tube([(*q, 0) for q in C]+[(*C[0], 0)], [.026 if w > .5 else .018]*73, POR('', 'crema', 'oro'), seg=6, n=1, loc=(*loc, z+.012), parent=parent)
        if NV == 3:
            tiers = min(4, tiers+1); h *= 1.06; km = 'oro'; knob *= 1.12
            for q in contour(w*.985*sx, w*.985*sy, p, max(8, int(w*(sx+sy)*9))): ball(.028 if w > .5 else .02, (loc[0]+q[0], loc[1]+q[1], z-.035), 'oro', (1, 1, 1.35), parent=parent, sub=2)
    prof = [(w*.90, 0), (w, 0), (w*1.02, .035)]
    for i in range(tiers):
        a, b = i/tiers, (i+1)/tiers; r0, r1 = w*(1-a*.82), w*(1-b*.82); z0, z1 = .035+h*a**.9, .035+h*b**.9
        if i: prof += [(r0*1.05, z0-.03), (r0*1.06, z0+.01)]
        prof += [(r0*.93+r1*.07, z0+(z1-z0)*.28), (r0*.5+r1*.5, z0+(z1-z0)*.66), (r1, z1-.005)]
    zt = .035+h; prof += [(w*.14, zt+.02), (w*.08, zt+.04)]
    loft(prof, m, (*loc, z), sx, sy, p, seg, rib=.03, ribn=ribn or max(16, int(34*w*(sx+sy)/2)), parent=parent)
    if knob: perilla((*loc, z+zt+.01), knob*min(1, .35+w*.65), km, parent)
    return z+zt

ARR = (math.pi/2, 0, 0)
def arco(w, h, n=12): r = w/2; return [(-r, 0), (r, 0)]+[(r*math.cos(math.pi*i/n), h-r+r*math.sin(math.pi*i/n)) for i in range(n+1)]
def puerta(loc, rot=0, w=.34, h=.56, m='madera', marco='yeso_osc', parent=None, doble=False):
    g = grp('puerta', loc, parent, (0, 0, rot)); plate(arco(w+.12, h+.07), .07, (0, 0, 0), marco, ARR, g, .015); plate(arco(w, h), .03, (0, -.065, 0), m, ARR, g, .008)
    for x in ((-.3, 0, .3) if doble else (-.18, .18)): box((.012, .012, h*(.92 if x == 0 else .78)), (x*w, -.098, .02), 'madera_osc', .002, parent=g)
    for x in ((-.07, .07) if doble else (.28,)): ball(.025, (x*w if not doble else x, -.115, h*.42), 'cobre', parent=g, sub=2)
    if NV > 1 and h > .36: aplique((w*.5+.13, -.02, h*.78), 0, 1.0 if h > .45 else .8, g)
    if NV == 3 and h > .36:
        sheet(lambda u, v: Vector(((u-.5)*(w+.30), -.02-.26*v, h+.20-.13*v**1.5-.04*abs(2*u-1)**2)), 8, 6, ['equipo', 'oro'], parent=g, thick=.02, stripes=lambda i, j: 1 if j == 5 or i in (0, 7) else 0); [tube([(x*(w+.18)/2, .0, h-.10), (x*(w+.18)/2, -.20, h+.10)], [.012, .012], 'cobre', seg=5, n=1, parent=g) for x in (-1, 1)]
    return g
def boca(loc, rot=0, w=.5, h=.6, m='brasa', marco='barro_osc', parent=None, prof=.12):
    g = grp('boca', loc, parent, (0, 0, rot)); plate(arco(w*1.36, h*1.18), prof, (0, 0, 0), marco, ARR, g, .02); plate(arco(w, h), .02, (0, -prof+.005, 0), m, ARR, g, .004); return g
def ventana(loc, rot=0, r=.13, m='ventana', marco='madera', parent=None):
    g = grp('ventana', loc, parent, (0, 0, rot)); ring(r, .032, (0, -.02, 0), marco, ARR, parent=g); cyl(r, .02, (0, .005, 0), m, rot=ARR, parent=g)
    box((.02, .03, r*1.9), (0, -.02, -r*.95), marco, .004, parent=g); box((r*1.9, .03, .02), (0, -.02, -.01), marco, .004, parent=g)
    if NV > 1 and r >= .10: jardinera((0, -.03, -r-.09), 0, r*2.5, parent=g, seed=int(abs(loc[0]*31+loc[1]*17+loc[2]*7)))
    return g
def base(n, m='piedra_clara', h=.08, top=None, lamparas=None):
    """Plataforma. Nivel 2: canto de piedra con mosaico. Nivel 3: mosaico fino con oro y faroles en las esquinas."""
    w = n/2; loft([(w-.09, 0), (w-.05, .025), (w-.05, h-.02), (w-.08, h)], m if NV == 1 or m.startswith('piedra') else 'piedra', p=7, seg=72)
    if top: loft([(w-.16, 0), (w-.17, .012)], top, (0, 0, h-.004), p=7, seg=72)
    elif NV > 1 and not m.startswith('piedra'): loft([(w-.16, 0), (w-.17, .012)], m, (0, 0, h-.004), p=7, seg=72)
    if NV > 1:
        k = int((8*w-1.2)/.155); C = contour(w-.118, w-.118, 7, k)
        for i, (x, y) in enumerate(C):
            a, b = C[(i+1) % k], C[i-1]; box((.118, .070, .012), (x, y, h-.003), POR('', ('turquesa', 'crema'), ('turquesa', 'oro', 'indigo', 'oro'))[i % POR(1, 2, 4)], .003, rot=(0, 0, math.atan2(a[1]-b[1], a[0]-b[0])))
    if NV == 3:
        for x, y in (lamparas if lamparas is not None else ((-1, -1), (1, -1), (1, 1))): farolito((x*(w-.20), y*(w-.20), h-.01), .40 if n < 3 else .50)
def farolito(loc, h=.45, parent=None, s=1.0):
    """Farol de cobre sobre un poste corto."""
    g = grp('farolito', loc, parent); loft([(.055*s, 0), (.06*s, .02*s), (.022*s, .06*s), (.018*s, h*.8), (.034*s, h*.84), (.02*s, h*.88)], 'cobre', seg=12, parent=g); ball(.056*s, (0, 0, h*.88+.055*s), 'brasa_fuerte', (1, 1, 1.1), parent=g, sub=2); loft([(.066*s, 0), (.07*s, .008*s), (.035*s, .04*s), (.012*s, .055*s), (.016*s, .072*s), (0, .082*s)], 'cobre', (0, 0, h*.88+.105*s), seg=14, parent=g)
    marca('luz', (0, 0, h), g, .8); return g
def aplique(loc, rot=0, s=1.0, parent=None):
    """Farol de pared."""
    g = grp('aplique', loc, parent, (0, 0, rot)); tube([(0, .02, .05*s), (0, -.06*s, .09*s), (0, -.10*s, .05*s)], [.010*s]*3, 'cobre', seg=5, parent=g); ball(.040*s, (0, -.10*s, 0), 'brasa_fuerte', (1, 1, 1.15), parent=g, sub=2); loft([(.050*s, 0), (.03*s, .03*s), (0, .045*s)], 'cobre', (0, -.10*s, .035*s), seg=12, parent=g); marca('luz', (0, -.1*s, -.1), g, .55)
def jardinera(loc, rot=0, w=.30, flor=('rosa', 'mostaza'), parent=None, seed=1):
    """Cajón con flores, para ventanas y balcones."""
    g = grp('jardinera', loc, parent, (0, 0, rot)); box((w, .10, .07), (0, -.055, 0), 'madera_clara', .01, parent=g); rnd = random.Random(seed); n = max(3, int(w/.065))
    for i in range(n): x = (i+.5)/n*w-w/2; leafball(.050, (x, -.06, .095), ('hoja_osc', 'hoja', 'hoja_clara'), 12, .04, seed+i, parent=g); ball(.022, (x+rnd.uniform(-.02, .02), -.10, .115+rnd.uniform(-.01, .02)), flor[i % len(flor)], parent=g, sub=2); ball(.018, (x+rnd.uniform(-.03, .03), -.06, .145), flor[(i+1) % len(flor)], parent=g, sub=2)
def enredadera(pts, seed=1, flor='rosa', r=.062, parent=None):
    """Hiedra con flores que trepa por los puntos dados."""
    rnd = random.Random(seed); C = spline(pts, 5); tube(pts, [.014]*len(pts), 'madera_osc', seg=5, parent=parent)
    for i, c in enumerate(C):
        q = c+Vector((rnd.uniform(-.03, .03), rnd.uniform(-.03, .01), rnd.uniform(-.02, .03))); leafball(r*rnd.uniform(.8, 1.2), q, ('hoja_osc', 'hoja', 'hoja_clara'), 14, .046, seed+i, parent=parent)
        if i % 2: ball(.021, q+Vector((rnd.uniform(-.03, .03), -r, rnd.uniform(0, .04))), flor, sub=2, parent=parent)
def guirnalda(a, b, n=9, cae=.16, luces=True, ms=('tela_roja', 'tela_mostaza', 'tela_azul', 'tela_crema', 'tela_verde'), parent=None):
    """Cordel entre dos puntos, con luces o banderines."""
    a, b = Vector(a), Vector(b); f = lambda t: a.lerp(b, t)-Vector((0, 0, cae*4*t*(1-t))); tube([f(i/8) for i in range(9)], [.006]*9, 'madera_osc', seg=5, n=1, parent=parent); rot = math.atan2(b.y-a.y, b.x-a.x)
    for i in range(n):
        q = f((i+.5)/n)
        if luces: ball(.024, q-Vector((0, 0, .028)), 'brasa_fuerte', parent=parent, sub=2)
        else: plate([(-.055, 0), (.055, 0), (0, -.11)], .008, q, ms[i % len(ms)], (math.pi/2, 0, rot), parent, 0)
def mastil(loc, h=.5, parent=None, w=.30, m='equipo'): bandera(loc, h, m, w, parent)
def torrecilla(loc, r=.24, h=.7, m='yeso', techo='turquesa', banda='barro', gr='crema', rot=0, ventanas=1, flag=False, parent=None):
    """Torre redonda con su tapa, para las esquinas."""
    P = dens([(r*1.02, 0), (r*1.06, h*.25), (r*.92, h*.75), (r*1.05, h)], 4); loft(P, m, loc, seg=36, parent=parent); R = rad(P); franja(R, h*.18, h*.42, banda, parent, loc, seg=36); greca(R, h*.20, h*.18, 12, gr, parent, loc, out=.007)
    z = tapa(r*1.42, loc[2]+h-.01, techo, h=r*1.15, p=2, loc=(loc[0], loc[1]), tiers=2, ribn=18, seg=54, parent=parent, knob=1)
    for i in range(ventanas): a = rot+i*math.pi/2; ventana((loc[0]+math.sin(a)*r*.96, loc[1]-math.cos(a)*r*.96, loc[2]+h*.66), a, .065, parent=parent)
    if flag: bandera((loc[0], loc[1], z+.10), .42, w=.28, parent=parent)
    return z
def buhardilla(loc, rot=0, w=.30, h=.26, techo='turquesa', parent=None):
    """Ventana que sale del techo."""
    g = grp('buhardilla', loc, parent, (0, 0, rot)); box((w, .40, h), (0, .14, 0), 'yeso', .015, parent=g); ventana((0, -.062, h*.52), 0, w*.27, parent=g)
    sheet(lambda u, v: Vector(((u-.5)*w*1.42, -.12+.52*v, h+.13-.17*abs(2*u-1)**1.3)), 10, 3, techo, parent=g, thick=.03); ball(.030, (0, -.12, h+.15), 'oro' if NV == 3 else 'cobre', parent=g, sub=2)
def balcon(loc, rot=0, w=.46, parent=None):
    g = grp('balcon', loc, parent, (0, 0, rot)); box((w, .20, .04), (0, -.10, 0), 'madera', .01, parent=g); box((w, .025, .03), (0, -.19, .17), 'madera_clara', .006, parent=g); n = max(3, int(w/.09))
    for i in range(n+1): box((.022, .022, .15), (-w/2+w*i/n, -.19, .03), 'madera_clara', .004, parent=g)
    jardinera((0, -.19, .02), 0, w*.86, parent=g, seed=int(w*50))
def chimenea(loc, s=1.0, parent=None, m='barro'):
    loft([(.09*s, 0), (.10*s, .28*s), (.075*s, .40*s), (.11*s, .46*s), (.10*s, .48*s), (.06*s, .47*s), (.05*s, .40*s)], m, loc, seg=20, parent=parent); marca('humo', (loc[0], loc[1], loc[2]+.52*s), parent, .6*s)
def vasija(loc, s=1, m='barro', kind=0, parent=None, banda=None, tapaM=None):
    P = {0: [(.07, 0), (.12, .08), (.13, .16), (.09, .25), (.065, .29), (.09, .33), (.075, .33), (.05, .28)], 1: [(.09, 0), (.15, .07), (.16, .14), (.12, .20), (.13, .22), (.105, .22), (.09, .17)], 2: [(.05, 0), (.075, .10), (.10, .24), (.09, .34), (.045, .42), (.06, .47), (.045, .47), (.03, .42)]}[kind]
    P = dens([(r*s, z*s) for r, z in P], 3); loft(P, m, loc, seg=20, parent=parent)
    if banda: Q = [q for q in P[:13]]; franja(rad(Q), .09*s, .15*s, banda, parent, loc, seg=20, out=.003)
    if tapaM: loft([(.10*s, 0), (.11*s, .015*s), (.06*s, .06*s), (.02*s, .07*s), (.03*s, .10*s), (0, .11*s)], tapaM, (loc[0], loc[1], loc[2]+P[-3][1]), seg=18, parent=parent)
def maceta(loc, s=1, flor=None, seed=1, parent=None):
    vasija(loc, .8*s, 'barro', 1, parent); leafball(.12*s, (loc[0], loc[1], loc[2]+.24*s), ('hoja_osc', 'hoja', 'hoja_clara'), 34, .065*s, seed, parent=parent)
    if flor:
        rnd = random.Random(seed)
        for i in range(7): a = rnd.uniform(0, TAU); q = rnd.uniform(.03, .12)*s; ball(.022*s, (loc[0]+math.cos(a)*q, loc[1]+math.sin(a)*q, loc[2]+.24*s+math.sqrt(max(0, .0169*s*s-q*q))), flor, parent=parent, sub=2)
def barril(loc, s=1, parent=None, rot=(0, 0, 0)):
    g = grp('barril', loc, parent, rot); loft(dens([(.10*s, 0), (.13*s, .10*s), (.135*s, .15*s), (.13*s, .20*s), (.10*s, .30*s)], 3), 'madera', seg=16, parent=g); [ring(r*s, .010*s, (0, 0, z*s), 'cobre', parent=g, seg=16) for z, r in ((.06, .121), (.24, .121))]; cyl(.088*s, .012, (0, 0, .298*s), 'madera_clara', parent=g, seg=16); return g
def caja(loc, s=1, parent=None, rot=0):
    g = grp('caja', loc, parent, (0, 0, rot)); a = .26*s; box((a*.94, a*.94, a*.94), (0, 0, .008), 'madera_clara', .01, parent=g)
    for x in (-1, 1):
        for y in (-1, 1): box((.045*s, .045*s, a), (x*(a/2-.015*s), y*(a/2-.015*s), 0), 'madera', .006, parent=g)
        for z in (0, a-.045*s): box((a, .045*s, .045*s), (0, x*(a/2-.015*s), z), 'madera', .006, parent=g); box((.045*s, a, .045*s), (x*(a/2-.015*s), 0, z), 'madera', .006, parent=g)
    return g
def saco(loc, s=1, parent=None, m='tela_crema', seed=0):
    blob(.12*s, (loc[0], loc[1], loc[2]+.10*s), m, .12, seed=seed, scale=(1, .9, .95), sub=2, parent=parent); loft([(.03*s, 0), (.025*s, .03*s), (.055*s, .075*s), (.02*s, .07*s)], m, (loc[0], loc[1], loc[2]+.19*s), seg=10, parent=parent); ring(.030*s, .009*s, (loc[0], loc[1], loc[2]+.215*s), 'tela_roja', seg=10, parent=parent)
def tronco(a, b, r=.07, m='madera', parent=None):
    a, b = Vector(a), Vector(b); d = b-a; q = d.to_track_quat('Z', 'Y').to_euler(); g = grp('tronco', a, parent, q); cyl(r, d.length, (0, 0, 0), m, parent=g, seg=14)
    for z in (-.004, d.length-.008): cyl(r*.80, .012, (0, 0, z), 'madera_clara', parent=g, seg=14); cyl(r*.40, .016, (0, 0, z-.002), 'madera', parent=g, seg=12)
def poste(x, y, h, r=.05, m='madera', z=0, parent=None): cyl(r, h, (x, y, z), m, seg=10, parent=parent); cyl(r*1.35, .05, (x, y, z), 'piedra', seg=10, parent=parent)
def ondea(g, hacer):
    """Tela con viento: una malla por cuadro, y solo se ve la que toca. hacer(grupo, fase)."""
    Q = []
    for k in range(CICLO): q = grp('tela', (0, 0, 0), g); hacer(q, TAU*k/CICLO); Q.append(q)
    def ver(k):
        for i, q in enumerate(Q): q.scale = (1,)*3 if i == k % CICLO else (1e-4,)*3
    for q in Q: mueve(q, lambda k: None)
    MUEVE[-1] = (Q[-1], ver); ver(0)
def bandera(loc, h=.9, m='equipo', w=.42, parent=None, m2='mostaza', dir=(1, .25)):
    g = grp('bandera', loc, parent); cyl(.022, h, (0, 0, 0), 'madera_osc', seg=8, parent=g); ball(.04, (0, 0, h+.01), 'cobre', parent=g, sub=2)
    d = Vector((dir[0], dir[1], 0)).normalized(); nr = Vector((-d.y, d.x, 0))
    ondea(g, lambda q, f: sheet(lambda u, v: d*(w*u)+nr*(.05*math.sin(u*6-f)*u)+Vector((0, 0, h-.05-.27*v-.04*u+.012*u*math.sin(u*5-f+.8))), 10, 6, [m, m2], parent=q, thick=.012, stripes=lambda i, j: 1 if j in (0, 5) or i == 9 else 0))
def colgante(loc, rot=0, w=.22, h=.5, m='equipo', m2='mostaza', parent=None):
    g = grp('colgante', loc, parent, (0, 0, rot)); cyl(.014, w*1.3, (-w*.65, -.02, 0), 'madera_osc', rot=(0, math.pi/2, 0), seg=8, parent=g)
    ondea(g, lambda q, f: sheet(lambda u, v: Vector(((u-.5)*w+.010*v*math.sin(f), -.03-.012*math.sin(v*5-f)-.016*v*(1+math.sin(v*2.2-f)), -h*v*(1-.22*abs(2*u-1)*(1 if v > .99 else v)))), 6, 8, [m, m2], parent=q, thick=.010, stripes=lambda i, j: 1 if i in (0, 5) or j == 1 else 0))
def humo(loc, s=1, n=5, parent=None, m='yeso', lean=.5):
    """El humo lo hace el juego; aquí solo queda anotado de dónde sale."""
    marca('humo_lila' if m == 'jaca_claro' else 'humo', loc, parent, s)
def escalera(loc, h, rot=0, lean=.25, parent=None, w=.18):
    g = grp('escalera', loc, parent, (0, 0, rot))
    for s in (-1, 1): tube([(s*w/2, 0, 0), (s*w/2, lean, h)], [.018, .018], 'madera_clara', parent=g, seg=6, n=1)
    n = int(h/.12)
    for i in range(1, n): f = i/n; tube([(-w/2, lean*f, h*f), (w/2, lean*f, h*f)], [.013, .013], 'madera', parent=g, seg=6, n=1)
def adoquin(x, y, n, ex, ey, seed=0, m=('piedra_clara', 'piedra')):
    rnd = random.Random(seed)
    for i in range(n): loft([(.09, 0), (.095, .012), (.08, .024)], m[i % 2], (x+rnd.uniform(-ex, ex), y+rnd.uniform(-ey, ey), 0), rnd.uniform(.7, 1.2), rnd.uniform(.6, 1), 3, 14)

# ---------------------------------------------------------------- centro del pueblo
def gran_tinaja(nv):
    base(4, 'piedra_clara', .10, 'yeso_osc'); k = (1.0, 1.12, 1.24, 1.29, 1.34)[nv-1]; P = dens([(r*k, z*k) for r, z in ((.86, 0), (1.10, .22), (1.26, .66), (1.22, 1.10), (.98, 1.46), (.78, 1.62), (.80, 1.70), (.94, 1.75), (.94, 1.80), (.70, 1.80))], 5)
    c = (.12, .12, .09); M = ('barro', 'barro', 'yeso', 'yeso', 'crema')[nv-1]; loft(P, M, c, seg=72); Q = [q for q in P if q[1] < 1.6*k]; R = rad(Q)
    b1, b2 = {1: ('yeso', 'mostaza'), 2: ('yeso', 'mostaza'), 3: ('turquesa', 'granate'), 4: ('indigo', 'mostaza'), 5: ('granate', 'turquesa')}[nv]
    if nv == 1: franja(R, .62*k, .80*k, b1, None, c, seg=72); greca(R, .64*k, .13*k, 26, 'barro_osc', None, c, out=.009)
    else:
        franja(R, .56*k, .86*k, b1, None, c, seg=72); greca(R, .575*k, .13*k, 26, 'barro_osc' if nv == 2 else 'crema', None, c, out=.009); greca(R, .715*k, .13*k, 26, b2, None, c, out=.009, inv=True)
        franja(R, 1.22*k, 1.32*k, b2, None, c, seg=72)
        for i in range(16): a = TAU*i/16; r = R(1.07*k)+.004; ball(.045, (c[0]+math.cos(a)*r, c[1]+math.sin(a)*r, c[2]+1.07*k), {2: 'mostaza', 3: 'oro', 4: 'cristal', 5: 'gema'}[nv], (.5, .5, 1) if nv < 4 else (.75, .75, 1.3), parent=None, sub=2)
    tapa(1.12*k, c[2]+1.79*k, ('mostaza', 'turquesa', 'granate', 'indigo', 'oro')[nv-1], h=.62*k, p=2, loc=(c[0], c[1]), tiers=(2, 3, 3, 4, 4)[nv-1], ribn=40, knob=1.35 if nv < 5 else 0, km='cobre' if nv < 3 else 'oro')
    r = R(.30*k); puerta((c[0], c[1]-r-.01, .09), 0, .52, .80, doble=True, marco='yeso_osc' if nv < 3 else 'oro')
    for i in range(3): loft([(.52-.10*i, 0), (.53-.10*i, .03), (.51-.10*i, .055)], 'piedra', (c[0], c[1]-r-.10, .09+.05*i), 1, .72, 4, 30)
    for a in ((-.55, .30) if nv == 1 else (-.62, -.12, .38)): t = a; q = R(1.0*k); ventana((c[0]+math.cos(t)*q*.985, c[1]+math.sin(t)*q*.985, c[2]+1.0*k if nv == 1 else c[2]+1.0*k), t+math.pi/2, .13*k)
    ventana((c[0]-.0, c[1]-R(1.12*k)*.985, c[2]+1.10*k), 0, .15*k)
    w_ = 1.42 if nv < 4 else 1.48; W = [(-w_, -w_), (w_, -w_), (w_, w_), (-w_, w_)]
    if nv == 1:
        for (x, y), i in zip(W[:2], range(2)): vasija((x, y, .08), 1.6, 'barro', i, banda='yeso', tapaM='mostaza')
        maceta((-.75, -1.55, .08), 1.1, 'rosa', 2); maceta((1.55, -.6, .08), 1.1, 'mostaza', 3); bandera((1.5, .2, .08), 1.5)
    else:
        for i, (x, y) in enumerate(W):
            s = (.0, .0, .78, 1.0, 1.10, 1.16)[nv]; te = {2: 'turquesa', 3: 'granate', 4: 'indigo', 5: 'turquesa'}[nv]; p = dens([(r_*s, z*s) for r_, z in ((.30, 0), (.40, .20), (.42, .50), (.30, .92), (.24, 1.02), (.30, 1.08), (.22, 1.08))], 4); loft(p, 'yeso' if nv in (2, 5) else 'barro', (x, y, .08), seg=36); r_ = rad(p[:-6]); franja(r_, .34*s, .54*s, 'barro' if nv == 2 else 'granate' if nv == 5 else 'crema', None, (x, y, .08), seg=36); greca(r_, .36*s, .14*s, 12, 'crema' if nv in (2, 5) else te, None, (x, y, .08), out=.008)
            tapa(.42*s, .08+1.07*s, te, h=.36*s, p=2, loc=(x, y), tiers=2, ribn=20, km='cobre' if nv == 2 else 'oro', seg=60)
            if i < 3: ventana((x+(.0 if i != 2 else .40*s), y-(.415*s if i != 2 else 0), .08+.68*s), 0 if i != 2 else math.pi/2, .075)
        colgante((c[0]-.52*k, c[1]-1.10*k, 1.02*k), -.42, .24, .62); colgante((c[0]+.52*k, c[1]-1.10*k, 1.02*k), .42, .24, .62)
        maceta((-.62, -1.62, .08), 1.0, 'rosa', 2); maceta((.86, -1.62, .08), 1.0, 'rosa', 3)
        if nv >= 3:
            for x, y in ((1.62, .05), (1.62, -.55)): maceta((x, y, .08), 1, 'mostaza', int(x*10+y*9))
        if nv == 3: bandera((c[0], c[1], 3.28), .62, w=.40)
        if nv == 4:      # corona de cristales alrededor de la tapa y un cristal grande que flota
            for i in range(10): a = TAU*i/10+.2; d = Vector((math.cos(a), math.sin(a), 0)); crystal(d*1.38+Vector((c[0], c[1], c[2]+1.80*k)), d*1.60+Vector((c[0], c[1], c[2]+(2.16 if i % 2 else 2.02)*k)), .075, ('cristal', 'hielo')[i % 2])
            g = grp('flota', (c[0], c[1], 3.86)); loft([(0, -.30), (.15, -.02), (.15, .05), (0, .40)], 'cristal', seg=6, smooth=False, parent=g); ring(.24, .018, (0, 0, .01), 'oro', (.25, .1, 0), parent=g, seg=36); mueve(g, lambda k_, g=g: setattr(g, 'location', (c[0], c[1], 3.86+.07*math.sin(TAU*k_/CICLO)))); marca('luz', (c[0], c[1], 3.5), s=1.6); marca('brillo', (c[0], c[1], 3.7), s=1.0)
        if nv == 5:      # un dragón de esmalte enroscado en la tapa, con la brasa eterna arriba
            P = [Vector((c[0]+math.cos(a)*r, c[1]+math.sin(a)*r, z)) for a, r, z in [(2.6+t*7.4, (1.62-.72*t)*(1 if t > .06 else .96), 2.30+1.18*t+.05*math.sin(t*20)) for t in [i/26 for i in range(27)]]]; R_ = [.03+.155*math.sin(math.pi*min(1, .06+i/26*.86))**.7 for i in range(27)]; tube(P, R_, 'turquesa', seg=16, n=3, belly='crema')
            for i in range(2, 26): u = Vector((P[i].x-c[0], P[i].y-c[1], 0)).normalized(); spike(P[i]+Vector((0, 0, R_[i]*.8))+u*R_[i]*.3, P[i]+Vector((0, 0, R_[i]*.8+.17))+u*(R_[i]*.3+.05), .045, 'oro', seg=7)
            e = P[-1]; d = (P[-1]-P[-2]); d.z = 0; d.normalize(); h = grp('dragon_h', e+d*.10+Vector((0, 0, .06)), rot=(0, 0, math.atan2(d.x, -d.y))); ball(.22, (0, 0, .02), 'turquesa', (.95, 1.05, .85), parent=h); tube([(0, -.05, .0), (0, -.26, -.03), (0, -.40, -.04)], [(.17, .13), (.135, .095), (.10, .070)], 'turquesa', seg=16, parent=h); [(ball(.055, (s*.13, -.13, .11), 'brasa_fuerte', parent=h, sub=2), ball(.026, (s*.145, -.175, .115), 'negro', parent=h, sub=2), spike((s*.10, .08, .14), (s*.24, .40, .32), .055, 'oro', h, 9, (0, .05, .06)), ball(.022, (s*.05, -.45, .0), 'negro', parent=h, sub=1), tube([(s*.09, -.38, -.05), (s*.22, -.50, .02), (s*.30, -.44, .14)], [.016, .012, .004], 'oro', seg=6, parent=h)) for s in (-1, 1)]
            q = c[2]+1.79*k+.62*k+.03; loft([(.20, 0), (.24, .03), (.14, .10), (.13, .16), (.30, .30), (.33, .36), (.27, .35)], 'cobre', (c[0], c[1], q), seg=28); cyl(.27, .02, (c[0], c[1], q+.31), 'brasa', seg=24); [flame((c[0]+x, c[1]+y, q+.31), s) for x, y, s in ((0, 0, .24), (-.12, .03, .14), (.12, -.05, .15))]; marca('luz', (c[0], c[1], q+.4), s=2.0)

# ---------------------------------------------------------------- viviendas
def choza():
    k = POR(1, 1.07, 1.14); loft([(.42, 0), (.44, .02), (.42, .05)], POR('piedra', 'piedra_clara', 'piedra_clara'), seg=36); P = dens([(.33*k, 0), (.38*k, .16*k), (.37*k, .36*k), (.30*k, .52*k)], 5); loft(P, POR('barro_claro', 'barro_claro', 'yeso'), (0, 0, .04), seg=44); R = rad(P); franja(R, .20*k, .30*k, POR('yeso', 'turquesa', 'granate'), None, (0, 0, .04), seg=44); greca(R, .21*k, .08*k, 14, POR('barro_osc', 'crema', 'mostaza'), None, (0, 0, .04), out=.007)
    if NV > 1:
        for i in range(26): a = TAU*i/26; box((.075, .045, .012), (math.cos(a)*.405, math.sin(a)*.405, .045), POR('', ('turquesa', 'crema'), ('oro', 'indigo'))[i % 2], .003, rot=(0, 0, a+math.pi/2))
    puerta((-.02, -.375*k, .04), 0, .22, .38); ventana((.355*k, .02, .36*k), math.pi/2, .07*k); z = .53*k
    if NV < 3:
        loft([(.42, 0), (.46, .0), (.45, .04), (.30, .20), (.14, .36), (.05, .44), (0, .46)], 'paja', (0, 0, z), seg=64, rib=.06, ribn=32); ring(.23, .018, (0, 0, z+.285), 'tela_roja', seg=28)
        if NV == 1: vasija((0, 0, z+.40), .5, 'barro', 1)
        else: loft([(.26, 0), (.29, .0), (.28, .03), (.12, .17), (0, .22)], 'paja', (0, 0, z+.27), seg=48, rib=.06, ribn=24); perilla((0, 0, z+.46), .52)
    else:
        t = tapa(.47, z, 'mostaza', h=.42, p=2, tiers=2, ribn=22, seg=66); bandera((0, 0, t+.10), .36, w=.24); enredadera([(.20, -.34, .06), (.30, -.27, .26), (.33, -.20, .48)], 3, r=.05)
    vasija((-.36, -.36, 0), .7, 'barro', 0)
    if NV > 1: maceta((.30, -.40, 0), .62, 'rosa', 4)
def casa():
    base(2, 'piedra', .08)
    if NV < 3:
        muro(.70, .88, (0, 0, .07), n=28); puerta((-.10, -.715, .08)); ventana((.40, -.70, .66), 0, .10); ventana((.70, -.05, .64), math.pi/2, .10 if NV == 1 else .12); tapa(.95, .92, 'turquesa'); chimenea((.42, .30, 1.26))
        if NV == 2: buhardilla((-.06, -.68, 1.08)); buhardilla((.68, .02, 1.08), math.pi/2); enredadera([(-.66, -.74, .08), (-.64, -.72, .42), (-.58, -.72, .74), (-.44, -.74, .88)], 2)
    else:      # dos pisos, con balcón
        muro(.74, .84, (0, 0, .07), n=28); puerta((-.10, -.755, .08)); ventana((.42, -.74, .62), 0, .11); ventana((.74, -.05, .62), math.pi/2, .13); tapa(.98, .87, 'turquesa', h=.36, tiers=2, knob=0); muro(.52, .62, (0, .02, 1.12), n=22, banda='granate'); tapa(.76, 1.72, 'turquesa', h=.56, tiers=2, loc=(0, .02)); chimenea((.34, .30, 2.02))
        ventana((-.02, -.505, 1.50), 0, .12); ventana((.525, .04, 1.50), math.pi/2, .12); balcon((-.02, -.50, 1.18), 0, .62); enredadera([(.74, -.70, .08), (.75, -.72, .44), (.70, -.76, .80)], 2); enredadera([(-.72, -.74, .08), (-.72, -.74, .44), (-.62, -.78, .80)], 6, 'mostaza')
    maceta((-.62, -.86, .07), .9, 'rosa', 3); vasija((.80, -.80, .07), .75, 'barro', 0, banda='yeso') if NV < 3 else maceta((.52, -.90, .07), .9, 'mostaza', 5)
def casona():
    base(3, 'piedra', .08, 'yeso_osc'); muro(.82, 1.0, (-.38, .20, .07), n=30); muro(.62, .72, (.72, -.18, .07), 'barro_claro', banda='yeso', gr='barro_osc', n=24); tapa(1.08, 1.04, 'ciruela', loc=(-.38, .20)); tapa(.80, .77, 'mostaza', loc=(.72, -.18), tiers=2)
    puerta((-.62, -.64, .08), 0, .38, .62); ventana((-.05, -.625, .72), 0, .11); ventana((-.95, -.605, .78), 0, .09); ventana((.72, -.81, .52), 0, .12); ventana((1.345, -.18, .50), math.pi/2, .12); ventana((.46, .48, .82), math.pi/2, .10)
    chimenea((.02, .62, 1.42), 1.15)
    for x, y, f in ((-1.22, -.92, 'rosa'), (-.18, -.98, 'mostaza'), (1.18, -1.12, 'rosa')): maceta((x, y, .07), 1, f, int(x*7+9))
    barril((1.22, .85, .07), 1.1); vasija((1.20, .52, .07), .9, 'barro', 0, banda='yeso')
    tube([(.18, -1.25, .07), (.18, -1.25, .95)], [.02, .02], 'madera_osc', seg=6); tube([(-1.32, -1.25, .07), (-1.32, -1.25, .95)], [.02, .02], 'madera_osc', seg=6); tube([(-1.32, -1.25, .92), (-.57, -1.25, .80), (.18, -1.25, .92)], [.006]*3, 'madera_osc', seg=5)
    for i, m in enumerate(('tela_crema', 'tela_roja', 'tela_mostaza', 'tela_azul')): x = -1.08+.30*i; z = .92-.12*(1-((x+.57)/.75)**2); ondea(grp('ropa'), lambda q, f: sheet(lambda u, v: Vector((x+(u-.5)*.22, -1.25+.02*math.sin(v*4+i-f)-.035*v*(1+math.sin(f+i)), z-.30*v)), 4, 6, m, thick=.01, parent=q))
    if NV > 1: buhardilla((-.62, -.72, 1.22), techo='mostaza'); buhardilla((-.14, -.72, 1.22), techo='mostaza'); enredadera([(.06, -.80, .08), (.07, -.82, .40), (.10, -.80, .70)], 4); guirnalda((-1.32, -1.25, .94), (-1.30, 1.1, 1.15), 9)
    if NV == 3: torrecilla((1.02, .98, .07), .34, 1.62, 'yeso', 'ciruela', 'mostaza', 'granate', 0, 2, True); balcon((-.38, -.64, .98), 0, .60); torrecilla((-1.12, 1.05, .07), .26, 1.55, 'yeso', 'ciruela', 'mostaza', 'granate', 0, 1)
# ---------------------------------------------------------------- producción
def cerca(a, b, n, parent=None, h=.26, m='madera_clara'):
    a, b = Vector((*a, 0)), Vector((*b, 0))
    for i in range(n+1): q = a.lerp(b, i/n); box((.05, .05, h), (q.x, q.y, 0), 'madera', .01, parent=parent, taper=.8)
    for z in (h*.45, h*.80): tube([a+Vector((0, 0, z)), b+Vector((0, 0, z))], [.017, .017], m, parent=parent, seg=6, n=1)
def maiz(x, y, z, s=1, seed=0):
    rnd = random.Random(seed); cyl(.014*s, .46*s, (x, y, z), 'hoja', seg=6)
    for i in range(5):
        a = rnd.uniform(0, TAU); zz = z+(.08+.07*i)*s; d = Vector((math.cos(a), math.sin(a), 0)); n = Vector((-d.y, d.x, 0)); L = .20*s; sheet(lambda u, v: Vector((x, y, zz))+d*L*u+n*(v-.5)*.055*s*math.sin(math.pi*min(1, .15+u*.85))+Vector((0, 0, .16*s*math.sin(u*2.6))), 5, 2, ('hoja', 'hoja_clara')[i % 2], thick=.006)
    loft([(.018*s, 0), (.030*s, .04*s), (.024*s, .10*s), (0, .14*s)], 'trigo', (x+.03*s, y-.03*s, z+.26*s), seg=9, rot=(.2, .3, 0)); spike((x, y, z+.44*s), (x+.02, y, z+.58*s), .012*s, 'trigo', seg=5)
def huerta():
    base(3, 'tierra_osc', .05, 'tierra')
    for r in range(4):
        x = -1.02+.48*r; loft([(.17, 0), (.165, .04), (.10, .085), (0, .09)], 'tierra', (x, -.32, .045), 1, 5.6, 2.6, 40)
        for i in range(6):
            y = -1.10+.31*i
            if r in (0, 2): maiz(x, y, .12, 1, r*10+i)
            elif r == 1: leafball(.10, (x, y, .17), ('pino', 'hoja', 'hoja_clara'), 22, .07, i, parent=None); ball(.062, (x+.05, y-.07, .16), 'naranja', (1, 1, .8), sub=2)
            else: leafball(.105, (x, y, .19), ('hoja_osc', 'hoja', 'hoja_clara'), 28, .06, i+3); [ball(.026, (x+.07*math.cos(k*2.1), y-.07*abs(math.sin(k*2.1)), .22+.03*k), 'fruta_roja', sub=2) for k in range(3)]
    muro(.40, .56, (.92, .92, .04), n=16, seg=48); tapa(.58, .59, 'mostaza', loc=(.92, .92), tiers=2); puerta((.88, .515, .05), 0, .24, .38)
    cerca((-1.42, -1.42), (1.42, -1.42), 7); cerca((1.42, -1.42), (1.42, .35), 4); cerca((-1.42, -1.42), (-1.42, 1.42), 7); cerca((-1.42, 1.42), (.45, 1.42), 4)
    for i, (x, y) in enumerate(((1.12, -.75), (1.16, -1.02), (.98, -.92))): saco((x, y, .04), .9, seed=i)
    vasija((1.12, .12, .04), .9, 'turquesa', 0)
    if NV > 1:
        for x in (-1.26, -.78, -.30, .18, .60): box((.035, 1.92 if x < .5 else 1.36, .13), (x, -.38 if x < .5 else -.66, .04), 'madera_clara', .008)
        g = grp('espanta', (.98, -.28, .04)); cyl(.026, .74, (0, 0, 0), 'madera', seg=8, parent=g); tube([(-.24, 0, .50), (.24, 0, .52)], [.02, .02], 'madera', parent=g, seg=6, n=1); loft([(.10, .28), (.13, .36), (.09, .54), (.03, .57)], 'tela_azul', sy=.6, seg=16, parent=g); ball(.085, (0, 0, .66), 'paja', parent=g); loft([(.15, 0), (.16, .012), (.075, .03), (.06, .10), (0, .12)], 'tela_roja', (0, 0, .70), seg=20, parent=g)
        box((.16, 2.6, .03), (.76, -.05, .045), 'agua', .006); [box((.03, 2.6, .07), (.76+.09*q, -.05, .04), 'piedra_clara', .008) for q in (-1, 1)]
        [(blob(.13, (x, y, .13), 'naranja', .06, seed=i, scale=(1.15, 1.15, .82), sub=2), cyl(.018, .07, (x, y, .22), 'hoja_osc', seg=6)) for i, (x, y) in enumerate(((1.16, .22), (1.22, .0)))]
    if NV == 3:
        for y in (-1.18, -.42, .34, 1.10): tube([(-1.30, y, .04), (-1.30, y, .86), (-1.02, y, 1.10), (-.62, y, 1.10), (-.34, y, .86), (-.34, y, .10)], [.026]*6, 'madera_clara', seg=7, n=3)
        for x in (-1.12, -.82, -.52): tube([(x, -1.24, 1.10), (x, 1.16, 1.10)], [.016, .016], 'madera', seg=6, n=1)
        rnd = random.Random(8); [(leafball(.13, (rnd.uniform(-1.18, -.46), y, 1.12), ('hoja_osc', 'hoja', 'hoja_clara'), 30, .06, i), [ball(.034, (rnd.uniform(-1.1, -.5), y+rnd.uniform(-.1, .1), .97-.045*k), 'ciruela', sub=2) for k in range(3)]) for i, y in enumerate([-1.15+.21*q for q in range(12)])]
def molino():
    k = POR(1, 1.10, 1.24); base(2, 'piedra', .08); P = dens([(.62, 0), (.64, .20*k), (.55, .70*k), (.47, 1.25*k), (.42, 1.52*k)], 5); loft(P, 'yeso', (0, 0, .07), seg=56); R = rad(P); franja(R, .22, .44, POR('barro', 'barro', 'indigo'), None, (0, 0, .07)); greca(R, .24, .16, 20, POR('crema', 'crema', 'mostaza'), None, (0, 0, .07), out=.009); franja(R, 1.28*k, 1.40*k, 'turquesa', None, (0, 0, .07))
    puerta((-.05, -.635, .08), 0, .32, .54); ventana((.545, .0, .86), math.pi/2, .10); t = tapa(.60, .05+1.52*k, 'mostaza', p=2, tiers=2, ribn=26, h=.50); zc = 1.355*k
    if NV > 1:      # galería alrededor
        zg = .80*k; loft([(R(zg)-.02, 0), (R(zg)+.20, .0), (R(zg)+.20, .035), (R(zg)-.02, .035)], 'madera', (0, 0, zg+.05), seg=48); rg = R(zg)+.18; ring(rg, .014, (0, 0, zg+.24), 'madera_clara', seg=40); [cyl(.013, .17, (rg*math.cos(a), rg*math.sin(a), zg+.08), 'madera_clara', seg=6) for a in [TAU*i/20 for i in range(20)]]
        enredadera([(.40, -.52, .08), (.44, -.46, .40), (.42, -.40, .74)], 5)
    if NV == 3: bandera((0, 0, t+.13), .44, w=.32); ventana((.50, .0, 1.22), math.pi/2, .075)
    tube([(0, -.30, zc-.05), (0, -.78, zc+.01)], [.05, .045], 'madera_osc', seg=10, n=1); g = grp('aspas', (0, -.76-.05*(NV-1), zc), rot=(-.10, .32, 0)); gira(g, POR(.8, .95, 1.1)); g.scale = (POR(1, 1.08, 1.18),)*3; loft([(.10, 0), (.10, .05), (.05, .10), (0, .11)], POR('cobre', 'cobre', 'oro'), (0, .0, 0), rot=ARR, seg=18, parent=g)
    for i in range(4):
        q = grp('aspa', (0, 0, 0), g, (0, math.pi/2*i, 0)); tube([(0, -.03, 0), (0, -.03, .92)], [.024, .014], 'madera', parent=q, seg=7, n=1)
        sheet(lambda u, v: Vector((.03+.27*v*math.sin(math.pi*min(1, .22+u*.70))*1.0, -.035+.05*v*u, .16+.76*u)), 8, 5, ['tela_crema', POR('tela_roja', 'equipo', 'tela_mostaza')], parent=q, thick=.010, stripes=lambda a, b: 1 if a in (2, 5) or (NV == 3 and b == 4) else 0)
        for z in (.34, .54, .74): tube([(0, -.032, z), (.27*math.sin(math.pi*(.22+(z-.16)/.76*.70)), -.005, z)], [.010, .007], 'madera', parent=q, seg=5, n=1)
        if NV == 3: ball(.03, (0, -.03, .94), 'oro', parent=q, sub=2)
    saco((.72, -.70, .07), 1.1); saco((.80, -.42, .07), .95, seed=2); vasija((-.76, -.74, .07), .8, 'barro', 1)
def aserradero():
    base(3, 'tierra', .05); [poste(x, y, 1.02, .055, z=.04) for x in (-1.0, .45) for y in (-.35, 1.05)]; tapa(1.02, 1.03, 'esmeralda', h=.62, loc=(-.27, .35), sx=1, sy=1, p=6)
    box((.40, 1.7, .07), (-.27, .10, .42), 'madera_clara', .015); [box((.07, .07, .40), (-.27+x, y, .04), 'madera', .01) for x in (-.15, .15) for y in (-.62, .82)]
    g = grp('sierra', (-.27, -.18, .50), rot=(0, math.pi/2, 0)); plate([((.31 if i % 2 else .265)*math.cos(TAU*i/36), (.31 if i % 2 else .265)*math.sin(TAU*i/36)) for i in range(36)], .022, (0, 0, -.011), 'acero', parent=g, bevel=0); cyl(.07, .05, (0, 0, -.025), 'cobre', parent=g, seg=14)
    tronco((-.42, .05, .57), (-.42, .95, .57), .085)
    for i, (y, z) in enumerate(((-1.15, .13), (-.96, .13), (-.77, .13), (-1.055, .295), (-.865, .295), (-.96, .46))): tronco((.42+.03*(i % 2), y, z), (1.36, y, z), .092)
    for i in range(5): box((.26, .95, .04), (1.05, .55, .05+.047*i), ('madera_clara', 'madera')[i % 2], .006, rot=(0, 0, .02*(i % 3-1)))
    box((.30, .30, .24), (-1.05, -1.02, .04), 'madera', .02); ring(0.001, .001, (0, 0, 0), 'madera'); a = grp('hacha', (-1.05, -1.02, .28), rot=(0, .5, .3)); cyl(.016, .42, (0, 0, 0), 'madera_clara', parent=a, seg=8); box((.17, .03, .10), (.05, 0, .01), 'acero', .008, parent=a)
    rnd = random.Random(3); [box((.05, .03, .012), (-.27+rnd.uniform(-.5, .5), -.75+rnd.uniform(-.35, .2), .05), 'madera_clara', .002, rot=(0, 0, rnd.uniform(0, 3))) for _ in range(26)]
    marca('aserrin', (-.27, -.18, .74))
    if NV > 1:
        for i in range(4): box((.24, .90, .04), (.74, .55, .05+.047*i), ('madera', 'madera_clara')[i % 2], .006, rot=(0, 0, .02*(i % 2)))
        g = grp('grua', (1.16, -.30, .05)); cyl(.045, 1.25, (0, 0, 0), 'madera_osc', seg=10, parent=g); tube([(0, .10, 1.02), (0, -.02, 1.24), (-.10, -.62, 1.40)], [.03, .036, .024], 'madera', seg=8, n=1, parent=g); tube([(-.10, -.62, 1.40), (-.10, -.62, .92)], [.007, .007], 'paja', seg=5, n=1, parent=g); tronco((-.42, -.62, .84), (.20, -.62, .84), .085, parent=g); [aplique((-1.0, -.36, .92), 0, 1.1), aplique((.45, -.36, .92), 0, 1.1)]
    if NV == 3:
        muro(.40, .92, (.95, 1.02, .04), 'yeso', n=16, seg=48, banda='esmeralda'); tapa(.60, .94, 'esmeralda', loc=(.95, 1.02), tiers=2); chimenea((1.06, 1.12, 1.30), .9); ventana((1.352, 1.02, .58), math.pi/2, .10); bandera((-1.28, -.62, .05), 1.45)
def carro_mina(g, m='oro', rot=0):
    q = grp('vagoneta', g, rot=(0, 0, rot)); box((.34, .46, .24), (0, 0, .09), 'hierro', .02, taper=1.14, parent=q); box((.30, .42, .02), (0, 0, .325), 'hollin', .004, parent=q)
    for x in (-1, 1):
        for y in (-.13, .13): cyl(.07, .035, (x*.165-(.017), y, .07), 'madera_osc', rot=(0, math.pi/2, 0), seg=14, parent=q)
    rnd = random.Random(2); [rock(.075, (rnd.uniform(-.11, .11), rnd.uniform(-.15, .15), .36+rnd.uniform(0, .05)), m, i, parent=q) for i in range(9)]
def mina():
    base(3, 'tierra', .05); [rock(r, (x, y, z), m, s, (1, 1, sz)) for r, x, y, z, m, s, sz in ((.98, .05, .50, .35, 'piedra', 1, 1.05), (.62, -.82, .62, .22, 'piedra_osc', 2, 1), (.60, .92, .52, .20, 'piedra_osc', 4, 1.1), (.46, .55, -.02, .20, 'piedra', 5, 1), (.42, -.62, .02, .18, 'piedra', 6, 1), (.40, .15, .75, 1.10, 'piedra_osc', 7, .8), (.26, 1.18, -.30, .10, 'piedra', 8, 1))]
    plate(arco(.62, .74), .03, (-.05, -.36, .05), 'hollin', ARR); [box((.11, .13, .76), (-.05+s*.37, -.42, .04), 'madera', .02) for s in (-1, 1)]; box((1.02, .16, .13), (-.05, -.43, .78), 'madera_osc', .02); perilla((-.05, -.43, .91), .5)
    box((.10, .10, .14), (.30, -.53, .60), 'brasa_fuerte', .02); box((.14, .14, .03), (.30, -.53, .735), 'cobre', .01)
    for s in (-1, 1): box((.035, 1.05, .035), (-.05+s*.145, -.92, .075), 'hierro', .006)
    for i in range(6): box((.44, .07, .03), (-.05, -1.38+.18*i, .05), 'madera', .006)
    carro_mina((-.05, -.98, .10)); rnd = random.Random(5)
    for x, y, z, s in ((.52, -.42, .52, 1), (.98, .0, .55, .8), (-.86, .08, .56, .9), (.42, .02, 1.02, .9), (-.38, -.02, 1.02, .8), (1.18, .28, .72, .7)): [rock(.062*s*rnd.uniform(.8, 1.4), (x+rnd.uniform(-.09, .09), y+rnd.uniform(-.05, .05), z+rnd.uniform(-.08, .08)), 'oro', i) for i in range(6)]
    barril((-1.12, -.85, .05), 1); caja((-1.14, -1.18, .05), .9, rot=.3)
    if NV > 1:
        [tube([(-.05+s*.62, -.52, .04), (-.05+s*.16, -.46, 1.72)], [.040, .032], 'madera', seg=8, n=1) for s in (-1, 1)]; box((.62, .10, .09), (-.05, -.46, 1.56), 'madera_osc', .015); g = grp('polea', (-.05, -.60, 1.60)); gira(g, 1.6); ring(.17, .032, (0, 0, 0), 'madera_clara', ARR, parent=g, seg=26); cyl(.05, .07, (0, .035, 0), 'cobre', rot=ARR, seg=12, parent=g); [box((.03, .03, .30), (0, 0, -.15), 'madera', .006, rot=(0, a, 0), parent=grp('radio', (0, 0, 0), g, (0, a, 0))) for a in (0, math.pi/3, -math.pi/3)]
        tube([(.115, -.60, 1.60), (.115, -.72, .42)], [.007, .007], 'paja', seg=5, n=1); carro_mina((.86, -.98, .05), rot=.5); aplique((-.42, -.50, .70), 0, 1.2); aplique((.34, -.50, .70), 0, 1.2)
        rnd = random.Random(9); [[rock(.085*rnd.uniform(.8, 1.4), (x+rnd.uniform(-.1, .1), y+rnd.uniform(-.05, .05), z+rnd.uniform(-.09, .09)), 'oro', i+20) for i in range(5)] for x, y, z in ((.72, -.30, .30), (-1.05, .10, .30), (.95, .32, 1.02))]
    if NV == 3:
        muro(.38, .62, (-1.02, .95, .04), 'yeso', n=14, seg=44, banda='mostaza', gr='barro_osc'); tapa(.56, .64, 'mostaza', loc=(-1.02, .95), tiers=2); [crystal_oro((x, y, z), a, s) for x, y, z, a, s in ((.42, .10, 1.32, .5, 1.3), (.98, .52, .92, 1.1, 1.0), (-.52, .30, 1.18, -.7, 1.1))]; bandera((.55, .60, 1.55), .60, w=.36)
def crystal_oro(loc, a=0, s=1.0):
    """Racimo de oro puro que asoma de la roca."""
    for i, (dx, dy, h) in enumerate(((0, 0, .42), (.10, -.05, .28), (-.10, -.03, .30), (.02, -.11, .22))): d = Vector((dx*1.6+.25*math.sin(a), dy*1.4, 1)).normalized(); b = Vector(loc)+Vector((dx, dy, -.08))*s; tube([b, b+d*h*.75*s, b+d*h*s], [.065*s, .055*s, .004], 'oro', seg=6, n=1)
def cantera():
    base(3, 'arena', .05); rnd = random.Random(2)
    for i, (x, y, z, w, d, h) in enumerate(((.10, 1.0, 0, 2.5, .75, .95), (1.08, .30, 0, .62, 1.4, .70), (-.98, .62, 0, .72, .85, .62), (.40, .95, .9, 1.35, .62, .42), (-.35, .55, 0, .85, .5, .38))): box((w, d, h), (x, y, .04+z), ('piedra_clara', 'piedra', 'piedra', 'piedra', 'piedra_clara')[i], .035, taper=.97)
    for i in range(16): x, y = rnd.uniform(-1.0, 1.2), rnd.uniform(-.1, .9); box((rnd.uniform(.2, .34), rnd.uniform(.2, .3), rnd.uniform(.16, .26)), (x, y+.1, .05), ('piedra', 'piedra_clara', 'piedra_osc')[i % 3], .02, rot=(0, 0, rnd.uniform(-.2, .2)))
    for x, y, z in ((-.98, -.80, 0), (-.62, -.82, 0), (-.80, -.80, .27), (-.98, -1.14, 0), (-.62, -1.16, 0)): box((.33, .30, .26), (x, y, .05+z), 'piedra_clara', .025)
    g = grp('grua', (.55, -.55, .05), rot=(0, 0, .5))
    for a in range(3): t = TAU*a/3; tube([(math.cos(t)*.34, math.sin(t)*.34, 0), (0, 0, 1.10)], [.035, .03], 'madera', parent=g, seg=7, n=1)
    tube([(-.42, .15, .86), (.0, 0, 1.12), (.62, -.22, 1.46)], [.03, .042, .025], 'madera_osc', parent=g, seg=8, n=1); cyl(.07, .05, (.60, -.24, 1.42), 'cobre', rot=ARR, seg=16, parent=g); tube([(.60, -.215, 1.36), (.60, -.215, .72)], [.008, .008], 'paja', parent=g, seg=5, n=1); box((.28, .26, .22), (.60, -.215, .50), 'piedra_clara', .02, parent=g); [box((.30, .03, .235), (.60, -.215+s*.05, .493), 'paja', .004, parent=g) for s in (-1, 1)]; rock(.13, (-.42, .15, .80), 'piedra_osc', 3, parent=g)
    marca('polvo', (.55, .2, .5)); p = grp('pico', (.02, -1.05, .05), rot=(.5, 1.1, .3)); cyl(.018, .48, (0, 0, 0), 'madera_clara', parent=p, seg=8); tube([(-.19, 0, .42), (0, 0, .47), (.19, 0, .42)], [.008, .024, .008], 'acero', parent=p, seg=7); caja((1.12, -1.12, .05), .9, rot=.2)
    if NV > 1:
        [box((.33, .30, .26), (x, y, .05+z), 'piedra_clara', .025) for x, y, z in ((-.98, -.80, .27), (-.80, -1.15, .27), (-.80, -.98, .54))]; aplique((-.98, .16, .62), 0, 1.3)
        g = grp('columna', (-.18, -1.12, .05)); [loft([(.17, 0), (.18, .03), (.14, .08), (.13, .62), (.17, .70), (.18, .74), (.15, .76)], 'piedra_clara', (x, 0, 0), seg=20, rib=.05, ribn=10, parent=g) for x in (0,)]; ring(.145, .02, (0, 0, .10), 'turquesa', seg=24, parent=g); ring(.15, .02, (0, 0, .66), 'turquesa', seg=24, parent=g)
    if NV == 3:      # la gran cara tallada en la roca
        g = grp('cara', (-.40, .16, .06)); box((.86, .10, 1.18), (0, 0, 0), 'piedra_clara', .05, parent=g); [box((.24, .05, .09), (x, -.06, .72), 'turquesa', .02, parent=g) for x in (-.20, .20)]; [ball(.05, (x, -.09, .70), 'oro', parent=g, sub=2) for x in (-.20, .20)]; box((.13, .13, .34), (0, -.06, .42), 'piedra', .03, taper=.6, parent=g); box((.42, .06, .08), (0, -.06, .24), 'granate', .02, parent=g); box((.94, .16, .14), (0, 0, 1.12), 'piedra', .03, parent=g); [box((.10, .06, .10), (-.36+.18*i, -.06, 1.14), ('turquesa', 'oro')[i % 2], .012, parent=g) for i in range(5)]
        bandera((-.42, 1.05, 1.0), .70, w=.38)
def granero():
    base(2, 'tierra', .05); [(loft([(.12, 0), (.09, .10), (.07, .30), (.14, .34), (.13, .37)], 'piedra', (x, y, .04), seg=16)) for x in (-.55, .55) for y in (-.55, .55)]; box((1.44, 1.44, .08), (0, 0, .41), 'madera_osc', .02)
    muro(.66, .66, (0, 0, .48), 'madera_clara', banda='tela_mostaza', gr='madera_osc', n=24); [box((.06, .06, .66), (sx*.60, sy*.60, .48), 'madera', .01) for sx in (-1, 1) for sy in (-1, 1)]; tapa(.92, 1.12, 'barro', tiers=2, h=.55); puerta((-.08, -.665, .50), 0, .32, .50, m='madera_osc'); escalera((-.08, -1.02, .04), .50, 0, .26, w=.24); ventana((.66, 0, .86), math.pi/2, .10)
    saco((.62, -.84, .05), 1); saco((.84, -.66, .05), .9, seed=2); vasija((-.70, -.86, .05), .85, 'barro', 0, banda='yeso', tapaM='mostaza'); vasija((.0, -.30, .05), .8, 'barro', 1)
    if NV > 1: torrecilla((.72, .66, .04), .26, 1.34, 'yeso', 'barro', 'mostaza', 'granate', 0, 0); buhardilla((-.04, -.62, 1.30), techo='barro'); aplique((.24, -.67, .92), 0, 1.0)
    if NV == 3: torrecilla((-.76, .62, .04), .24, 1.18, 'yeso', 'barro', 'mostaza', 'granate', 0, 1, True); [(blob(.12, (x, y, .13), 'naranja', .06, seed=i, scale=(1.15, 1.15, .82), sub=2), cyl(.018, .07, (x, y, .22), 'hoja_osc', seg=6)) for i, (x, y) in enumerate(((.34, -.88), (.12, -.92)))]
def toldo(x, y, w, d, h, m, parent=None, rot=0):
    g = grp('puesto', (x, y, .05), parent, (0, 0, rot)); [cyl(.024, h if sy < 0 else h+.22, (sx*w/2, sy*d/2, 0), 'madera_osc', seg=8, parent=g) for sx in (-1, 1) for sy in (-1, 1)]
    n = 10; sheet(lambda u, v: Vector(((u-.5)*w*1.16, -d*.72+v*d*1.34, h+.27*v-.05*math.sin(math.pi*v)-(.0))), n, 8, [m, 'tela_crema'], parent=g, thick=.014, stripes=lambda i, j: i % 2)
    for i in range(n): X = (i+.5)/n-.5; plate([(-w*.058, 0), (w*.058, 0)]+[(w*.058*math.cos(math.pi+math.pi*k/6), .09*math.sin(math.pi+math.pi*k/6)) for k in range(5, 0, -1)], .012, (X*w*1.16, -d*.72, h), (m, 'tela_crema')[i % 2], ARR, g, 0)
    box((w*1.02, d*.62, .06), (0, -d*.06, .30), 'madera_clara', .012, parent=g); box((w*.96, d*.54, .30), (0, -d*.06, 0), 'madera', .012, parent=g); return g
def mercado():
    base(3, 'piedra_clara', .05, 'yeso_osc'); A = toldo(-.72, .15, .95, .70, .78, 'tela_roja'); B = toldo(.66, .48, .95, .70, .78, 'tela_azul'); C = toldo(.72, -.80, .85, .62, .72, 'tela_verde'); rnd = random.Random(1)
    for g, ms in ((A, ('naranja', 'fruta_roja', 'mostaza')), (C, ('hoja_clara', 'ciruela', 'naranja'))):
        for i, m in enumerate(ms): box((.24, .30, .05), (-.29+.29*i, -.05, .36), 'madera_osc', .008, parent=g); [ball(.042, (-.29+.29*i+rnd.uniform(-.08, .08), -.05+rnd.uniform(-.11, .11), .435+.03*(k > 6)), m, parent=g, sub=2) for k in range(11)]
    for i in range(4): vasija((-.33+.22*i, -.06, .36), .62, ('turquesa', 'mostaza', 'granate', 'indigo')[i], (0, 1, 2, 0)[i], B, banda='crema')
    vasija((-.62, -.98, .05), 1.3, 'barro', 0, banda='yeso', tapaM='turquesa'); vasija((-.98, -.88, .05), 1, 'yeso', 2); vasija((-.78, -1.26, .05), .8, 'turquesa', 1); caja((0, -.62, .05), .85, rot=.2); saco((.05, -1.10, .05), 1.05, seed=4); saco((-.18, -1.26, .05), .9, seed=5); barril((1.28, -.12, .05), .95)
    for a, b in (((-1.30, -1.32), (1.32, -1.32)),):
        for x in (a[0], b[0]): cyl(.022, 1.25, (x, -1.32, .04), 'madera_osc', seg=8); ball(.04, (x, -1.32, 1.30), 'cobre', sub=2)
        f = lambda t: Vector((a[0]+(b[0]-a[0])*t, -1.32, 1.24-.70*t*(1-t))); tube([f(i/10) for i in range(11)], [.006]*11, 'madera_osc', seg=5, n=1)
        for i in range(13): q = f((i+.5)/13); plate([(-.075, 0), (.075, 0), (0, -.15)], .010, q, ('tela_roja', 'tela_mostaza', 'tela_azul', 'tela_crema', 'tela_verde')[i % 5], ARR, bevel=0)
    if NV > 1:
        loft(dens([(.26, 0), (.30, .06), (.26, .16), (.10, .20), (.07, .42), (.20, .50), (.21, .53), (.16, .52)], 3), 'piedra_clara', (-.02, -.18, .05), seg=30); cyl(.23, .02, (-.02, -.18, .20), 'agua', seg=28); marca('agua', (-.02, -.18, .62)); guirnalda((-1.30, -1.32, 1.22), (-1.20, .62, 1.10), 11); guirnalda((1.32, -1.32, 1.22), (1.24, .92, 1.05), 11); toldo(-.02, 1.05, .95, .60, .80, 'tela_mostaza')
    if NV == 3:
        [cyl(.035, 1.52, (-.02+x, -.18+y, .05), 'madera', seg=10) for x in (-.42, .42) for y in (-.42, .42)]; tapa(.66, 1.55, 'granate', h=.42, loc=(-.02, -.18), tiers=2); bandera((-.02, -.18, 2.12), .46, w=.32); [aplique((-.02+x, -.61, 1.40), 0, 1.1) for x in (-.42, .42)]
def cocina():
    base(2, 'piedra_clara', .06, 'yeso_osc'); [poste(x, y, 1.12, .05, z=.05) for x in (-.74, .74) for y in (-.62, .74)]; tapa(.96, 1.14, 'granate', tiers=2, h=.52, loc=(0, .06))
    P = dens([(.16, 0), (.36, .10), (.42, .28), (.34, .46), (.30, .50), (.36, .55), (.33, .55), (.27, .48)], 4); [tronco((math.cos(a)*.36, .05+math.sin(a)*.36, .09), (math.cos(a)*.06, .05+math.sin(a)*.06, .13), .05) for a in (0.2, 1.4, 2.7, 3.9, 5.2)]; [flame((math.cos(a)*.24, .05+math.sin(a)*.24, .10), .06) for a in (4.0, 4.9, 5.8, .4)]
    loft(P, 'hollin', (0, .05, .22), seg=36); franja(rad(P[:16]), .22, .32, 'cobre', None, (0, .05, .22), seg=36); cyl(.29, .02, (0, .05, .71), 'naranja', seg=30); [ball(.04, (math.cos(i*2.2)*.16, .05+math.sin(i*2.2)*.16, .735), ('trigo', 'hoja_clara', 'fruta_roja')[i % 3], sub=2) for i in range(7)]; tube([(.08, .0, .70), (.22, -.12, 1.02)], [.018, .018], 'madera_clara', seg=7, n=1)
    box((.70, .24, .05), (-.36, -.80, .28), 'madera_clara', .012); [box((.05, .18, .24), (-.36+s*.27, -.80, .05), 'madera', .01) for s in (-1, 1)]; [vasija((-.58+.22*i, -.80, .33), .42, ('turquesa', 'mostaza', 'barro')[i], 1) for i in range(3)]; saco((.66, -.78, .05), .95); vasija((.86, -.42, .05), .8, 'barro', 0, banda='yeso')
    if NV > 1:
        g = grp('horno_pan', (.52, .42, .05)); loft(dens([(.30, 0), (.33, .10), (.28, .26), (.12, .38), (0, .40)], 4), 'barro_claro', seg=32, parent=g); boca((0, -.30, .03), 0, .20, .20, 'brasa', 'barro_osc', g, prof=.05); flame((0, -.33, .05), .035, g); chimenea((.10, .10, .32), .8, g); [aplique((s_*.74, -.64, 1.0), 0, 1.0) for s_ in (-1, 1)]
    if NV == 3:
        tapa(.52, 1.70, 'granate', tiers=2, h=.34, loc=(0, .06)); guirnalda((-.74, -.66, 1.10), (.74, -.66, 1.10), 9, .12); box((.24, .70, .05), (.80, .0, .28), 'madera_clara', .012); [box((.18, .05, .24), (.80, s_*.27, .05), 'madera', .01) for s_ in (-1, 1)]; [vasija((.80, -.22+.22*i, .33), .42, ('granate', 'indigo', 'mostaza')[i], 1) for i in range(3)]
# ---------------------------------------------------------------- militar
def almenas(R, z, n, m, loc, p=5, s=.13, r=.0):
    C = contour(1, 1, p, n)
    for x, y in C: a = math.atan2(y, x); box((s, s, s*1.1), (loc[0]+x*(R+r), loc[1]+y*(R+r), z), m, .02, rot=(0, 0, a if p == 2 else 0))
def maniqui(x, y, rot=0):
    g = grp('maniqui', (x, y, .05), rot=(0, 0, rot)); cyl(.03, .5, (0, 0, 0), 'madera', seg=8, parent=g); loft([(.06, .18), (.11, .24), (.12, .36), (.08, .46), (.03, .48)], 'paja', seg=14, parent=g); tube([(-.20, 0, .40), (.20, 0, .40)], [.025, .025], 'madera_clara', seg=7, n=1, parent=g); vasija((0, 0, .47), .72, 'barro', 1, g); ring(.115, .012, (0, 0, .30), 'tela_roja', seg=14, parent=g)
def cuartel():
    base(3, 'piedra_clara', .08, 'arena'); loft([(.98, 0), (1.0, .10), (.94, .95), (.99, 1.0), (.99, 1.06), (.92, 1.06)], 'barro_claro', (-.18, .30, .07), p=6, seg=72); R = lambda z: .985-.045*z; franja(R, .30, .52, 'granate', None, (-.18, .30, .07), 6, seg=72); greca(R, .325, .17, 32, 'crema', None, (-.18, .30, .07), 6, out=.010)
    almenas(.93, 1.12, 20, 'barro', (-.18, .30), 6); muro(.52, .55, (-.18, .30, 1.10), 'yeso', n=20, banda=None, gr=None); tapa(.74, 1.64, 'granate', loc=(-.18, .30), tiers=2); puerta((-.18, -.675, .08), 0, .50, .72, doble=True, marco='piedra'); [colgante((-.18+s*.62, -.68, 1.02), 0, .24, .62) for s in (-1, 1)]; [ventana((.80, .30+s*.42, .78), math.pi/2, .10) for s in (-1, 1)]; ventana((-.18, -.215, 1.42), 0, .10); ventana((.335, .30, 1.42), math.pi/2, .10)
    maniqui(1.12, -.45, .5); maniqui(1.12, -1.02, .3); g = grp('armero', (-1.10, -1.05, .05)); box((.62, .05, .05), (0, 0, .34), 'madera', .01, parent=g); [box((.05, .05, .40), (s*.30, 0, 0), 'madera_osc', .01, parent=g) for s in (-1, 1)]
    for i in range(4): x = -.20+.135*i; tube([(x, -.09, 0), (x, .02, .74)], [.013, .013], 'madera_clara', parent=g, seg=6, n=1); loft([(.012, 0), (.030, .03), (.018, .09), (0, .14)], 'acero', (x, .02, .73), sy=.4, seg=8, parent=g)
    bandera((1.22, 1.20, .07), 1.5)
    if NV > 1:
        for x, y in ((-1.12, -.62), (.76, -.62)): torrecilla((x, y, .07), .24, 1.36, 'barro_claro', 'granate', 'yeso', 'granate', 0, 1, NV == 3)
    if NV == 3:
        torrecilla((.78, 1.18, .07), .24, 1.44, 'barro_claro', 'granate', 'yeso', 'granate', math.pi/2, 1, True); bandera((-.18, .30, 2.40), .56, w=.40); g = grp('escudo', (-.18, -.70, 1.00)); cyl(.17, .04, (0, 0, 0), 'oro', rot=ARR, seg=28, parent=g); cyl(.12, .05, (0, 0, 0), 'granate', rot=ARR, seg=28, parent=g); [box((.035, .04, .26), (0, -.05, -.13), 'acero', .008, parent=grp('esp', (0, 0, 0), g, (0, a, 0))) for a in (-.7, .7)]
def diana(x, y, rot=0, s=1):
    g = grp('diana', (x, y, .05), rot=(-.18, 0, rot)); g.scale = (s,)*3; [tube([(q*.20, .02, 0), (0, .06, .62)], [.022, .02], 'madera', parent=g, seg=6, n=1) for q in (-1, 1)]; tube([(0, .32, 0), (0, .06, .62)], [.022, .02], 'madera', parent=g, seg=6, n=1)
    for i, m in enumerate(('paja', 'tela_crema', 'tela_roja', 'tela_crema', 'tela_roja')): cyl((.27, .25, .18, .115, .055)[i], .07 if i == 0 else .012, (0, (.03 if i == 0 else -.036-.007*i), .40), m, rot=ARR, seg=28, parent=g)
    tube([(.05, -.06, .44), (.10, -.36, .52)], [.008, .008], 'madera_clara', parent=g, seg=5, n=1); [sheet(lambda u, v: Vector((.092+.035*(v-.5)*2*(k == 0), -.30-.07*u, .505+.012*u+.035*(v-.5)*2*(k == 1))), 1, 2, 'tela_roja', parent=g, thick=.004) for k in (0, 1)]
def tiro():
    base(3, 'pasto', .05); muro(.52, .70, (-.72, .82, .04), 'yeso', n=20, seg=56, banda='esmeralda'); tapa(.74, .73, 'esmeralda', loc=(-.72, .82), tiers=2); puerta((-.72, .285, .05), 0, .28, .46); ventana((-.185, .82, .48), math.pi/2, .09)
    diana(.42, .85, .0); diana(1.06, .60, .15); diana(.95, -.18, .10, .85); [loft([(.17, 0), (.185, .03), (.185, .20), (.16, .23)], 'paja', (x, y, .05+z), 1.35, .85, 5, 28) for x, y, z in ((-1.05, -.20, 0), (-.62, -.22, 0), (-.84, -.20, .23))]; [ring(.18, .008, (x, y, z), 'tela_roja', p=5, sx=1.37, sy=.87) for x, y, z in ((-1.05, -.20, .16), (-.62, -.22, .16), (-.84, -.20, .39))]
    g = grp('arcos', (-.95, -1.02, .05)); box((.58, .05, .05), (0, 0, .42), 'madera', .01, parent=g); [box((.05, .05, .48), (s*.28, 0, 0), 'madera_osc', .01, parent=g) for s in (-1, 1)]; [(tube([(x, -.05, .10), (x+.10, -.06, .32), (x, -.05, .56)], [.008, .018, .008], 'madera_clara', parent=g, seg=6), tube([(x, -.05, .10), (x, -.05, .56)], [.003, .003], 'tela_crema', parent=g, seg=4, n=1)) for x in (-.20, 0, .18)]
    barril((-.42, -1.05, .05), 1); [(tube([(-.42+.05*math.cos(i*1.9), -1.05+.05*math.sin(i*1.9), .25), (-.42+.08*math.cos(i*1.9), -1.05+.08*math.sin(i*1.9), .56)], [.007, .007], 'madera_clara', seg=5, n=1), ball(.02, (-.42+.08*math.cos(i*1.9), -1.05+.08*math.sin(i*1.9), .56), ('tela_roja', 'tela_crema')[i % 2], (1, .3, 2), sub=1)) for i in range(7)]; cerca((.10, -1.40), (1.42, -1.40), 3); bandera((-1.32, 1.25, .05), 1.3)
    if NV > 1:
        g = grp('tarima', (-.72, -.22, .05)); diana(.12, 1.18, -.1, .9); aplique((-.48, .29, .62), 0, 1.1); guirnalda((-1.32, 1.25, 1.10), (1.30, 1.10, .92), 13, .22, False); cyl(.022, .92, (1.30, 1.10, .04), 'madera_osc', seg=8)
    if NV == 3:
        torrecilla((.30, 1.14, .04), .30, 1.25, 'yeso', 'esmeralda', 'esmeralda', 'crema', 0, 2, True); buhardilla((-.74, .30, .98), techo='esmeralda', w=.26, h=.22)
def corral():
    base(3, 'tierra', .05, 'arena'); muro(.62, .66, (-.70, .72, .04), 'barro_claro', n=22, banda='yeso', gr='barro_osc'); tapa(.90, .69, 'indigo', loc=(-.70, .72), tiers=2); boca((-.70, .09, .05), 0, .50, .50, 'hollin', 'madera', prof=.05); ventana((-.06, .72, .48), math.pi/2, .10)
    cerca((-1.42, -1.42), (-.35, -1.42), 3, h=.36); cerca((.35, -1.42), (1.42, -1.42), 3, h=.36); cerca((1.42, -1.42), (1.42, 1.42), 7, h=.36); cerca((-1.42, -1.42), (-1.42, .05), 4, h=.36); cerca((.05, 1.42), (1.42, 1.42), 4, h=.36); [(cyl(.045, .62, (x, -1.42, .0), 'madera_osc', seg=10), perilla((x, -1.42, .60), .32)) for x in (-.35, .35)]
    g = grp('bebedero', (.95, .72, .05)); box((.30, .82, .20), (0, 0, 0), 'madera', .02, taper=1.12, parent=g); box((.28, .78, .02), (0, 0, .192), 'agua', .004, parent=g); loft([(.17, 0), (.185, .03), (.185, .20), (.16, .23)], 'paja', (.98, -.30, .05), 1.35, .85, 5, 28); loft([(.17, 0), (.185, .03), (.185, .20), (.16, .23)], 'paja', (1.02, -.64, .05), 1.35, .85, 5, 28); rnd = random.Random(4); [tube([(x, y, .055), (x+.12*math.cos(a), y+.12*math.sin(a), .065)], [.006, .004], 'paja', seg=4, n=1) for x, y, a in [(rnd.uniform(-.9, .7), rnd.uniform(-1.1, -.1), rnd.uniform(0, 6)) for _ in range(40)]]
    for i in range(3): q = (-1.12+.0*i, -.55+.30*i-.2, .05); loft([(.10, 0), (.13, .05), (.125, .10), (.08, .15), (0, .17)], ('madera_osc', 'cuero', 'madera')[i], q, 1, 1.2, seg=18, rib=.04, ribn=9)
    if NV > 1: aplique((-.98, .08, .60), 0, 1.1); aplique((-.42, .08, .60), 0, 1.1); [(loft([(.12, 0), (.13, .03), (.10, .10), (.09, .52), (.13, .58), (.13, .62)], 'yeso', (x, -1.42, 0), p=4, seg=28), perilla((x, -1.42, .62), .55)) for x in (-.35, .35)]; buhardilla((-.72, .14, .92), techo='indigo', w=.26, h=.22)
    if NV == 3:
        tube([(-.35, -1.42, .80), (-.22, -1.42, 1.12), (0, -1.42, 1.24), (.22, -1.42, 1.12), (.35, -1.42, .80)], [.045]*5, 'madera_osc', seg=9); g = grp('emblema', (0, -1.45, 1.22)); cyl(.15, .05, (0, 0, 0), 'oro', rot=ARR, seg=26, parent=g); loft(dens([(.02, 0), (.09, .02), (.10, .06), (.05, .10), (0, .11)], 3), 'indigo', (0, -.03, 0), rot=ARR, seg=20, rib=.06, ribn=9, parent=g); torrecilla((.92, 1.12, .04), .26, .92, 'yeso', 'indigo', 'indigo', 'mostaza', 0, 1, True)
def fragua():
    base(2, 'piedra', .08); muro(.52, .92, (-.26, .28, .07), 'piedra_clara', p=4, banda='hollin', gr='brasa', n=18); tapa(.72, .97, 'indigo', loc=(-.26, .28), tiers=2, knob=0); loft(dens([(.20, 0), (.22, .30), (.17, .62), (.15, .70), (.21, .78), (.20, .82), (.13, .81)], 4), 'barro', (-.26, .28, 1.42), seg=28); cyl(.13, .02, (-.26, .28, 2.20), 'brasa'); humo((-.26, .28, 2.34), .8, 3, m='piedra_clara'); boca((-.26, -.245, .08), 0, .38, .46, 'brasa', 'barro_osc', prof=.10); flame((-.32, -.37, .10), .075); flame((-.20, -.37, .10), .055)
    [poste(x, y, .78, .04, z=.06) for x, y in ((.84, -.60), (.84, .72))]; sheet(lambda u, v: Vector((.18+.78*u, -.70+1.56*v, 1.02-.17*u-.03*math.sin(math.pi*u))), 6, 10, ['tela_roja', 'tela_crema'], thick=.02, stripes=lambda i, j: j % 2)
    cyl(.15, .22, (.52, -.22, .07), 'madera', seg=16); g = grp('yunque', (.52, -.22, .29), rot=(0, 0, .5)); box((.16, .12, .05), (0, 0, 0), 'hierro', .01, parent=g); box((.10, .08, .07), (0, 0, .04), 'hierro', .01, parent=g); box((.26, .13, .06), (0, 0, .10), 'hierro', .012, parent=g); spike((.12, 0, .13), (.27, 0, .145), .045, 'hierro', g); m = grp('martillo', (.0, -.01, .19), g, (0, 1.35, .8)); cyl(.013, .26, (0, 0, 0), 'madera_clara', parent=m, seg=7); box((.09, .055, .055), (0, 0, .22), 'acero', .008, parent=m)
    barril((.72, -.78, .07), .95); cyl(.10, .02, (.72, -.78, .345), 'agua', seg=16); [tube([(.66+.05*i, .60, .07), (.72+.05*i, .74, .72)], [.012, .012], ('acero', 'cobre', 'hierro')[i], seg=5, n=1) for i in range(3)]; caja((-.78, -.78, .07), .8, rot=.2); [rock(.05, (-.78+x, -.78+y, .30), 'hollin', i) for i, (x, y) in enumerate(((0, 0), (.06, .04), (-.06, .03), (.02, -.06), (-.03, .07)))]
    if NV > 1: chimenea((.14, .62, 1.10), 1.2); aplique((.24, -.25, .74), 0, 1.0); g = grp('escudos', (.27, .28, .56), rot=(0, 0, math.pi/2)); [(cyl(.10, .03, (x, -.02, 0), m, rot=ARR, seg=22, parent=g), cyl(.04, .045, (x, -.02, 0), 'oro', rot=ARR, seg=14, parent=g)) for x, m in ((-.14, 'granate'), (.14, 'equipo'))]
    if NV == 3:
        g = grp('crisol', (.44, .30, .07)); loft(dens([(.13, 0), (.19, .10), (.20, .26), (.17, .30)], 3), 'hollin', seg=26, parent=g); cyl(.165, .02, (0, 0, .28), 'brasa', seg=24, parent=g); marca('fuego', (0, 0, .30), g, .10); ring(.20, .018, (0, 0, .24), 'oro', seg=26, parent=g); bandera((-.80, .82, .06), 1.55); tapa(.40, 1.52, 'indigo', h=.10, tiers=1, knob=0, loc=(-.26, .28), p=2)
def torre_vigia():
    k = POR(1, 1.14, 1.28); f = POR('turquesa', 'turquesa', 'granate'); loft([(.44, 0), (.46, .02), (.44, .07)], POR('piedra', 'piedra_clara', 'piedra_clara'), p=4, seg=40); P = dens([(.36, 0), (.37, .20), (.29, .80*k), (.25, 1.35*k), (.27, 1.50*k)], 5); loft(P, 'yeso', (0, 0, .06), p=3, seg=48); R = rad(P); franja(R, .22, .42, 'barro', None, (0, 0, .06), 3, seg=48); greca(R, .24, .15, 14, 'crema', None, (0, 0, .06), 3, out=.008); z = 1.50*k
    if NV > 1: franja(R, 1.02*k, 1.14*k, f, None, (0, 0, .06), 3, seg=48); greca(R, 1.03*k, .09*k, 12, POR('', 'crema', 'oro'), None, (0, 0, .06), 3, out=.008); [box((.075, .05, .012), (math.cos(a)*.42*1.02, math.sin(a)*.42*1.02, .062), (f, 'crema')[i % 2], .003, rot=(0, 0, a+math.pi/2)) for i, a in enumerate([TAU*j/24 for j in range(24)])]
    loft([(.27, 0), (.40, .10), (.42, .13), (.42, .17), (.38, .17)], 'barro', (0, 0, z), p=3, seg=40); [cyl(.022, .42, (x*.33, y*.33, z+.16), 'madera', seg=8) for x in (-1, 1) for y in (-1, 1)]; [tube([(a*.34, b*.34, z+.34), (c*.34, d*.34, z+.34)], [.016]*2, 'madera_clara', seg=6, n=1) for a, b, c, d in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1))]
    t = tapa(.50, z+.56, f, p=3, tiers=2, h=.42, seg=80); puerta((-.01, -.365, .07), 0, .22, .40); ventana((.0, -.29, .98), 0, .07); ventana((.295, 0, .98), math.pi/2, .07); ball(.07, (0, 0, z+.36), 'brasa_fuerte', sub=2); marca('luz', (0, 0, z+.30), s=1.1); loft([(.09, 0), (.10, .02), (.06, .05)], 'cobre', (0, 0, z+.20), seg=14); colgante((.41, 0, z+.08), math.pi/2, .18, .42)
    if NV > 1: colgante((0, -.41, z+.08), 0, .18, .42); enredadera([(.28, -.30, .06), (.30, -.25, .34), (.26, -.22, .66)], 4, r=.05)
    if NV == 3: bandera((0, 0, t+.10), .46, w=.30)
def cucharon(g, s=1.0, ang=.55, bomba=True):
    """Cucharón gigante que lanza ollas."""
    q = grp('brazo', (0, 0, 0), g, (ang, 0, 0)); tube([(0, -.42*s, 0), (0, .1*s, 0), (0, .72*s, .0)], [.035*s, .045*s, .030*s], 'madera_clara', parent=q, seg=9); loft(dens([(.05*s, 0), (.15*s, .05*s), (.19*s, .14*s), (.20*s, .17*s), (.17*s, .17*s), (.12*s, .08*s)], 3), 'cobre', (0, .84*s, -.05*s), parent=q, seg=24)
    if bomba: olla_bomba((0, .84*s, .04*s), .95*s, q)
    rock(.15*s, (0, -.46*s, -.04*s), 'piedra_osc', 3, parent=q); return q
def olla_bomba(loc, s=1, parent=None):
    g = grp('olla', loc, parent); loft(dens([(.05*s, 0), (.13*s, .06*s), (.14*s, .13*s), (.09*s, .22*s), (.06*s, .24*s), (.08*s, .27*s), (.05*s, .27*s)], 3), 'hollin', seg=20, parent=g); ring(.142*s, .010*s, (0, 0, .11*s), 'cobre', seg=20, parent=g); tube([(0, 0, .26*s), (.03*s, 0, .33*s), (.02*s, .02*s, .39*s)], [.012*s]*3, 'paja', parent=g, seg=6); ball(.03*s, (.02*s, .02*s, .41*s), 'brasa_fuerte', parent=g, sub=2); return g
def torre_ollas():
    base(2, 'piedra', .08); loft([(.74, 0), (.76, .06), (.64, .90), (.72, 1.02), (.76, 1.06), (.76, 1.16), (.70, 1.16)], 'barro_claro', (0, 0, .07), p=5, seg=64); R = lambda z: .765-.14*z; franja(R, .24, .50, 'indigo', None, (0, 0, .07), 5, seg=64); greca(R, .265, .20, 24, 'mostaza', None, (0, 0, .07), 5, out=.010); almenas(.70, 1.22, 16, 'barro', (0, 0), 5, .13); puerta((-.05, -.745, .08), 0, .32, .52); ventana((.70, 0, .72), math.pi/2, .09)
    g = grp('maquina', (0, 0, 1.24), rot=(0, 0, .35)); [box((.07, .70, .08), (s*.20, 0, 0), 'madera', .012, parent=g) for s in (-1, 1)]; [tube([(s*.20, y, .05), (s*.18, 0, .44)], [.035, .03], 'madera_osc', parent=g, seg=7, n=1) for s in (-1, 1) for y in (-.28, .28)]; tube([(-.24, 0, .44), (.24, 0, .44)], [.032, .032], 'cobre', parent=g, seg=10, n=1); q = cucharon(g, .82, -.42); q.location = (0, 0, .44)
    [olla_bomba((x, y, .07), .8) for x, y in ((.80, -.80), (.60, -.86), (.86, -.56))]; olla_bomba((.72, -.72, .26), .8); colgante((-.42, -.735, 1.02), 0, .22, .5)
    if NV > 1:
        for x, y in ((.66, -.66),) if NV == 2 else ((.66, -.66), (-.66, -.66), (.66, .66)): torrecilla((x, y, .40), .17, .92, 'barro_claro', 'indigo', 'mostaza', 'indigo', 0, 0)
        colgante((.36, -.735, 1.02), 0, .22, .5)
    if NV == 3: bandera((-.58, .58, 1.22), .86, w=.36); ring(.80, .022, (0, 0, 1.20), 'oro', p=5, seg=96)
def muralla(tipo):
    TJ, MU, FR = POR('turquesa', 'indigo', 'granate'), POR('barro_claro', 'barro_claro', 'piedra_clara'), POR('yeso', 'mostaza', 'oro'); alza = POR(0, .06, .12); hm = .58+alza
    def lienzo(L, ax):
        s = (L, .34) if ax == 'x' else (.34, L); box((s[0], s[1], .12), (0, 0, 0), 'piedra', .02); box((s[0], s[1]*.84 if ax == 'x' else s[1], hm) if ax == 'x' else (s[0]*.84, s[1], hm), (0, 0, .11), MU, .015); f = lambda sg, z=.30, h=.14, m='yeso': box((L, .012, h), (0, sg*.146, z), m, .003) if ax == 'x' else box((.012, L, h), (sg*.146, 0, z), m, .003); f(1); f(-1)
        if NV > 1: f(1, .60+alza, .04, FR); f(-1, .60+alza, .04, FR)
        n = int(L*6)
        for i in range(n):
            for sg in (-1, 1): c = (-L/2+(i+.5)*L/n); plate([(-.075, 0), (.075, 0), (0, .10)], .008, (c, sg*.156, .315) if ax == 'x' else (sg*.156, c, .315), POR('barro_osc', 'granate', 'indigo'), ARR if ax == 'x' else (math.pi/2, 0, math.pi/2), bevel=0)
        for i in range(n): c = -L/2+(i+.5)*L/n; loft([(.075, 0), (.082, .0), (.082, .03), (.05, .075), (0, .09)], TJ, (c, 0, .69+alza) if ax == 'x' else (0, c, .69+alza), *((1, 2.5) if ax == 'x' else (2.5, 1)), 3, 24)
        if NV == 3: [ball(.034, ((-L/2+(i+.5)*L/n*2, 0, .80+alza) if ax == 'x' else (0, -L/2+(i+.5)*L/n*2, .80+alza)), 'oro', sub=2) for i in range(n//2)]
    def torre(x, y, h=.92):
        h += alza*1.4; loft([(.24, 0), (.25, .04), (.21, .20), (.20, h-.12), (.25, h-.04), (.25, h)], POR('yeso', 'yeso', 'piedra_clara'), (x, y, 0), p=4, seg=36); franja(lambda z: .212, .30, .44, POR('barro', 'granate', 'indigo'), None, (x, y, 0), 4, seg=36); greca(lambda z: .212, .315, .10, 12, 'crema', None, (x, y, 0), 4, out=.010); tapa(.30, h-.01, TJ, p=4, tiers=2, h=.24, loc=(x, y), ribn=16, seg=56)
        if NV > 1: aplique((x, y-.215, h*.74), 0, .9)
    if tipo in 'xy': lienzo(1.0, tipo)
    elif tipo == 'torre': torre(0, 0, 1.0)
    else:
        for s in (-1, 1): torre(s*1.18, 0, 1.30)
        box((1.95, .34, .24), (0, 0, .98), 'barro_claro', .02); [loft([(.075, 0), (.082, .0), (.082, .03), (.05, .075), (0, .09)], 'turquesa', (-.90+.163*i, 0, 1.21), 1, 2.5, 3, 24) for i in range(12)]; box((1.95, .30, .05), (0, 0, 0), 'piedra', .01)
        for s in (-1, 1): g = grp('hoja_puerta', (s*.96, -.02, .05), rot=(0, 0, s*.0)); box((.94, .08, .92), (-s*.48, 0, 0), 'madera', .015, parent=g); [box((.92, .10, .06), (-s*.48, 0, z), 'cobre', .01, parent=g) for z in (.15, .68)]; [box((.012, .09, .90), (-s*(.12+.18*i), 0, .01), 'madera_osc', .002, parent=g) for i in range(5)]; ring(.06, .012, (-s*.86, -.06, .45), 'cobre', ARR, seg=16, parent=g)
        colgante((0, -.18, 1.16), 0, .30, .40)
# ---------------------------------------------------------------- saber y magia
def horno_dragones():
    base(4, 'piedra', .10, 'yeso_osc'); c = (.18, .25, .09); P = dens([(1.36, 0), (1.42, .25), (1.32, .78), (1.02, 1.28), (.60, 1.62), (.36, 1.74)], 6); loft(P, 'barro', c, seg=80); R = rad(P)
    for j, z in enumerate((.18, .42, .66, .90, 1.12, 1.32)): n = 34-3*j; r = R(z+.06); [box((TAU*r/n*.90, .05, .17), (c[0]+math.cos(a)*(r-.012), c[1]+math.sin(a)*(r-.012), c[2]+z), ('barro', 'barro_claro', 'barro_osc')[(i*7+j*3) % 5 % 3], .015, rot=(-(R(z)-R(z+.12))/.12*.8, 0, a+math.pi/2)) for i in range(n) for a in (TAU*(i+.5*(j % 2))/n,)]
    loft(dens([(.38, 0), (.40, .20), (.28, .52), (.26, .60), (.36, .70), (.35, .75), (.22, .74)], 4), 'barro_osc', (c[0], c[1], c[2]+1.66), seg=32); ring(.30, .03, (c[0], c[1], c[2]+2.16), 'cobre'); cyl(.23, .02, (c[0], c[1], c[2]+2.38), 'brasa_fuerte'); humo((c[0], c[1], 2.62), 1.2, 3, m='piedra_clara')
    r = R(.4); boca((c[0]-.02, c[1]-r+.02, .10), 0, .92, .98, 'brasa', 'piedra', prof=.26); [flame((c[0]-.02+x, c[1]-r-.26, .13), s) for x, s in ((-.26, .13), (0, .18), (.24, .14))]; plate(arco(1.40, 1.30), .10, (c[0]-.02, c[1]-r+.04, .10), 'cobre', ARR, bevel=.02)
    q = grp('huevo_central', (c[0]-.02, c[1]-r-.36, .16)); H = dens([(0, 0), (.13, .015), (.20, .07), (.255, .18), (.265, .28), (.235, .42), (.165, .55), (.08, .625), (0, .645)], 4); H[0] = (0, 0); H[-1] = (0, .645); loft(H, 'crema', parent=q, seg=36, scale=.92); franja(rad(H), .20, .36, 'turquesa', q, (0, 0, 0), seg=36, out=.0).scale = (.94,)*3
    for (x, y), m, b in zip(((-1.50, -1.40), (-1.55, -.72), (1.42, -1.50), (1.66, -.78)), ('hollin', 'turquesa', 'indigo', 'ciruela'), ('brasa', 'rosa', 'mostaza', 'luz_lila')):
        loft([(.24, 0), (.25, .03), (.19, .10), (.18, .34), (.25, .42), (.25, .46)], 'piedra_clara', (x, y, .09), p=4, seg=30); e = loft(H, m, (x, y, .54), seg=30, scale=.72); franja(rad(H), .22, .32, b, None, (x, y, .54), seg=30, out=.004).scale = (.72,)*3
    [ball(.05, (c[0]+math.cos(a)*(R(1.56)+.01), c[1]+math.sin(a)*(R(1.56)+.01), c[2]+1.56), 'cobre', sub=2) for a in [TAU*i/14 for i in range(14)]]; [tronco((1.35+.0*i, .55+.19*(i % 4), .19+.16*(i//4)+(.0)), (1.88, .55+.19*(i % 4), .19+.16*(i//4)), .085) for i in range(7)]
    if NV > 1:
        [ring(R(z)+.02, .035, (c[0], c[1], c[2]+z), m, seg=80) for z, m in ((.60, POR('', 'turquesa', 'oro')), (1.10, POR('', 'mostaza', 'granate')))]; [ball(.055, (c[0]+math.cos(a)*(R(.85)+.02), c[1]+math.sin(a)*(R(.85)+.02), c[2]+.85), ('turquesa', 'mostaza')[i % 2] if NV == 2 else ('oro', 'gema')[i % 2], sub=2) for i, a in enumerate([TAU*j/20 for j in range(20)])]
        for s_ in (-1, 1): spike((c[0]-.02+s_*.42, c[1]-r-.02, 1.22), (c[0]-.02+s_*.98, c[1]-r-.22, 1.86), .13, 'hueso', bend=(s_*.16, 0, -.10), seg=12)      # cuernos sobre la boca
        [(ball(.13, (c[0]-.02+s_*.30, c[1]-r-.10, 1.52), 'brasa_fuerte', (1, .7, 1.1)), ring(.14, .03, (c[0]-.02+s_*.30, c[1]-r-.13, 1.52), POR('', 'cobre', 'oro'), ARR, seg=24)) for s_ in (-1, 1)]
    if NV == 3:
        for a in (-.9, .15, 1.2): x, y = c[0]+math.cos(a)*1.16, c[1]+math.sin(a)*1.16; loft(dens([(.16, 0), (.17, .16), (.12, .36), (.17, .44), (.16, .48), (.10, .47)], 4), 'barro_osc', (x, y, c[2]+.98), seg=24); ring(.15, .02, (x, y, c[2]+1.32), 'oro', seg=24); marca('humo', (x, y, c[2]+1.55), s=.7)
        for i in range(5): f = i/4; spike((c[0]-.02, c[1]-R(1.28+f*.34)+.10*f, c[2]+1.30+f*.30), (c[0]-.02, c[1]-R(1.28+f*.34)-.16+.06*f, c[2]+1.62+f*.34), .085-.01*i, 'oro', seg=10)
def santuario():
    [loft([(w, 0), (w+.02, .02), (w+.02, .12), (w-.02, .14)], m, (0, 0, z), p=p, seg=56) for w, z, m, p in ((.90, 0, 'piedra', 6), (.74, .13, 'piedra_clara', 6), (.58, .26, 'piedra', 6))]; [box((.40-.0*i, .17, .13), (0, -.84+.17*i, .0+.13*i), 'yeso_osc', .02) for i in range(3)]
    P = dens([(.20, 0), (.30, .06), (.46, .30), (.48, .52), (.36, .76), (.26, .84), (.32, .90), (.26, .90)], 5); loft(P, 'ciruela', (0, 0, .39), seg=56); R = rad(P[:28]); [ring(r+.004, .018, (0, 0, .39+z), 'cobre', seg=44) for z, r in ((.12, R(.12)), (.66, R(.66)))]
    for i in range(10):
        for z, s, o in ((.46, 1, 0), (.27, .6, .5)): a = TAU*(i+o)/10; r = R(z); nr = Vector((math.cos(a), math.sin(a), 0)); cyl(.070*s, .02, nr*(r-.008)+Vector((0, 0, .39+z)), 'luz_lila', rot=nr.to_track_quat('Z', 'Y').to_euler(), seg=6)
    loft([(.34, 0), (.38, .01), (.36, .06), (.22, .22), (.10, .36), (.06, .42)], 'ciruela_osc', (0, 0, 1.29), seg=48, rib=.04, ribn=18); [cyl(.03, .02, (math.cos(a)*.245, math.sin(a)*.245, 1.485), 'luz_lila', rot=(Vector((math.cos(a), math.sin(a), .9))).to_track_quat('Z', 'Y').to_euler(), seg=6) for a in [TAU*i/9 for i in range(9)]]; perilla((0, 0, 1.70), .72); humo((0, 0, 2.02), .85, 4, m='jaca_claro', lean=.7)
    for x, y in ((-.74, -.74), (.74, -.74), (.74, .74)): loft([(.09, 0), (.10, .03), (.05, .08), (.045, .34), (.11, .42), (.12, .46), (.09, .46)], 'cobre', (x, y, .13), seg=16); flame((x, y, .56), .075, c1='luz_lila', c2='blanco')
    if NV > 1:
        for i in range(POR(0, 3, 5)):      # cristales que flotan alrededor
            g = grp('flota', (0, 0, 0)); a0 = TAU*i/POR(1, 3, 5)
            def lleva(k, g=g, a0=a0): a = a0+TAU*k/CICLO/POR(1, 3, 5); g.location = (math.cos(a)*.86, math.sin(a)*.86, 1.02+.08*math.sin(a*2+TAU*k/CICLO))
            loft([(0, -.15), (.065, 0), (.065, .03), (0, .20)], 'luz_lila' if i % 2 else 'cristal', seg=6, smooth=False, parent=g); mueve(g, lleva); lleva(0)
        flame((-.74, .74, .56), .075, c1='luz_lila', c2='blanco'); loft([(.09, 0), (.10, .03), (.05, .08), (.045, .34), (.11, .42), (.12, .46), (.09, .46)], 'cobre', (-.74, .74, .13), seg=16)
    if NV == 3: [ring(r_+.02, .024, (0, 0, .39+z), 'oro', seg=48) for z, r_ in ((.36, R(.36)), (.02, .28))]; [spike((math.cos(a)*.36, math.sin(a)*.36, 1.30), (math.cos(a)*.62, math.sin(a)*.62, 1.66), .05, 'oro', bend=(math.cos(a)*.08, math.sin(a)*.08, -.08)) for a in [TAU*i/6+.26 for i in range(6)]]
def curanderia():
    base(2, 'piedra', .08); muro(.58, .74, (-.16, .18, .07), 'yeso', p=3, n=20, banda='esmeralda'); tapa(.82, .78, 'esmeralda', loc=(-.16, .18), p=3, tiers=3, h=.70); puerta((-.24, -.415, .08), 0, .30, .50); ventana((.425, .18, .54), math.pi/2, .11)
    g = grp('invernadero', (.60, -.52, .07)); loft([(.33, 0), (.34, .02), (.34, .16), (.31, .18)], 'barro', p=4, seg=36, parent=g); cyl(.29, .02, (0, 0, .165), 'tierra', p=4, seg=30, parent=g); [tube([(.31*math.cos(a), .31*math.sin(a), .17), (.27*math.cos(a), .27*math.sin(a), .42), (0, 0, .58)], [.012]*3, 'cobre', parent=g, seg=6) for a in [TAU*i/8 for i in range(8)]]; ring(.29, .012, (0, 0, .36), 'cobre', parent=g); ball(.035, (0, 0, .60), 'cobre', parent=g, sub=2); [leafball(.08, (x, y, .24), ('pino', 'hoja', 'hoja_clara'), 22, .055, i, parent=g) for i, (x, y) in enumerate(((-.12, -.12), (.12, -.10), (0, .10)))]; [ball(.03, (x, y, .33), m, parent=g, sub=2) for x, y, m in ((-.12, -.14, 'luz_verde'), (.13, -.12, 'rosa'), (.02, .06, 'luz_verde'))]
    for i in range(7): x = -.66+.17*i; [tube([(x, -.50, .73), (x+.02*k, -.52, .55)], [.012, .022], ('hoja', 'jaca', 'hoja_clara', 'ceibo_claro')[i % 4], seg=5, n=1) for k in (-1, 0, 1)] if abs(i-2.5) > 1 else None
    vasija((-.80, -.72, .07), .85, 'esmeralda', 0, banda='crema'); vasija((-.58, -.84, .07), .6, 'yeso', 1); maceta((.86, .62, .07), 1, 'rosa', 5); maceta((-.86, -.38, .07), .8, 'jaca_claro', 6)
    if NV > 1: buhardilla((-.18, -.46, 1.02), techo='esmeralda', w=.26, h=.22); enredadera([(.34, -.42, .08), (.36, -.40, .40), (.30, -.46, .74)], 4, 'jaca_claro'); chimenea((.14, .44, 1.24), .9)
    if NV == 3: torrecilla((.66, .64, .07), .27, 1.12, 'yeso', 'esmeralda', 'esmeralda', 'crema', 0, 2, True); leafball(.17, (-.74, .74, .62), ('ceibo_osc', 'ceibo', 'ceibo_claro'), 60, .06, 3); cyl(.035, .52, (-.74, .74, .05), 'madera', seg=8)
def observatorio():
    base(2, 'piedra_clara', .08); muro(.66, .82, (0, 0, .07), 'yeso', p=2, n=22, banda='indigo', gr='mostaza'); loft([(.70, 0), (.74, .02), (.74, .08), (.70, .10)], 'cobre', (0, 0, .87), seg=56); loft([(.70*math.cos(a), .70*math.sin(a)) for a in [math.pi/2*i/12 for i in range(13)]], 'indigo', (0, 0, .96), seg=64); rnd = random.Random(6)
    for i in range(34): a, e = rnd.uniform(0, TAU), rnd.uniform(.08, 1.2); d = Vector((math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e))); s = rnd.choice((.014, .02, .03)); cyl(s, .012, d*.697+Vector((0, 0, .96)), ('brasa_fuerte', 'crema')[i % 2], rot=d.to_track_quat('Z', 'Y').to_euler(), seg=5 if s > .015 else 8)
    g = grp('telescopio', (0, 0, 1.18), rot=(.0, 0, .12)); D = Vector((.12, -1, .62)).normalized(); q = D.to_track_quat('Z', 'Y').to_euler(); loft([(.13, .30), (.13, .72), (.155, .73), (.155, .78), (.17, .80), (.17, 1.06), (.19, 1.07), (.19, 1.13), (.16, 1.13)], 'cobre', rot=q, parent=g, seg=24); cyl(.155, .02, D*1.115, 'luz_azul', rot=q, seg=24, parent=g)
    puerta((-.08, -.675, .08), 0, .32, .54); ventana((.665, -.02, .60), math.pi/2, .11); perilla((0, 0, 1.64), .5); maceta((.62, -.78, .07), .9, 'mostaza', 4); ball(.10, (-.72, -.72, .42), 'celeste'); loft([(.10, 0), (.05, .05), (.03, .22), (.07, .27)], 'cobre', (-.72, -.72, .06), seg=14); ring(.13, .010, (-.72, -.72, .42), 'cobre', (.5, .3, 0))
    if NV > 1:
        g = grp('esfera', (.74, .74, .06)); loft([(.12, 0), (.06, .06), (.04, .34), (.09, .40)], 'cobre', seg=16, parent=g); q = grp('aros', (0, 0, .66), g, (0, .4, 0)); gira(q, .7); [ring(.24, .014, (0, 0, 0), POR('', 'cobre', 'oro'), r_, seg=36, parent=q) for r_ in (ARR, (math.pi/2, .9, 0), (math.pi/2, -.9, 0))]; ball(.085, (0, 0, 0), 'luz_azul', parent=q); marca('luz', (0, 0, .5), g, .7)
    if NV == 3: torrecilla((-.76, .70, .07), .24, 1.30, 'yeso', 'indigo', 'indigo', 'mostaza', 0, 1, True); [ball(.035, (math.cos(a)*.735, math.sin(a)*.735, .985), 'oro', sub=2) for a in [TAU*i/22 for i in range(22)]]
def taller_asedio():
    base(3, 'tierra', .05, 'yeso_osc'); [poste(x, y, 1.12, .06, z=.04) for x in (-1.12, .30) for y in (-.10, 1.18)]; tapa(1.06, 1.12, 'barro', h=.60, loc=(-.41, .54), p=6, tiers=2); box((.9, .42, .06), (-.62, .84, .42), 'madera_clara', .012); [box((.06, .06, .40), (-.62+x, .84+y, .04), 'madera', .01) for x in (-.38, .38) for y in (-.14, .14)]; [engrane((-.85+.40*i, .84, .50+.0*i), .13-.03*i, ('cobre', 'hierro')[i % 2]) for i in range(3)]
    catapulta((.62, -.62, .05), .95, .5); engrane((-1.02, -.55, .32), .30, 'cobre', (math.pi/2-.25, 0, .3)); [tube([(-.30+.10*i, -1.12, .10), (-.30+.10*i, -.28, .10)], [.045, .045], 'madera_clara', seg=8, n=1) for i in range(4)]; caja((1.18, .62, .05), 1.0, rot=.1); caja((1.16, .96, .05), .9, rot=-.2); caja((1.18, .74, .32), .8, rot=.4); [olla_bomba((x, y, .05), .85) for x, y in ((-1.05, -1.12), (-.82, -1.20), (-.92, -.96))]
    if NV > 1:
        g = grp('reloj', (-.41, -.545, 1.28)); gira(g, .5); P = []
        for i in range(12):
            for f, k in ((.0, .82), (.22, .82), (.32, 1), (.68, 1), (.78, .82)): a = TAU*(i+f)/12; P.append((.26*k*math.cos(a), .26*k*math.sin(a)))
        plate(P, .06, (0, 0, 0), 'cobre', ARR, g, .006); cyl(.11, .09, (0, .01, 0), 'madera_osc', rot=ARR, seg=16, parent=g); [cyl(.03, .07, (.17*math.cos(a), 0, .17*math.sin(a)), 'oro' if NV == 3 else 'hierro', rot=ARR, seg=10, parent=g) for a in [TAU*i/6 for i in range(6)]]
        aplique((-1.12, -.17, 1.0), 0, 1.1); aplique((.30, -.17, 1.0), 0, 1.1); tronco((.55, 1.22, .13), (1.30, 1.22, .13), .09); tronco((.55, 1.04, .13), (1.30, 1.04, .13), .09)
    if NV == 3: torrecilla((.92, 1.08, .20), .30, 1.42, 'yeso', 'barro', 'barro', 'crema', 0, 2, True); chimenea((-.05, 1.02, 1.62), 1.2)
def engrane(loc, r, m='cobre', rot=(0, 0, 0), n=10, parent=None):
    P = []
    for i in range(n):
        for f, k in ((.0, .80), (.22, .80), (.32, 1), (.68, 1), (.78, .80)): a = TAU*(i+f)/n; P.append((r*k*math.cos(a), r*k*math.sin(a)))
    g = grp('engrane', loc, parent, rot); plate(P, r*.28, (0, 0, 0), m, parent=g, bevel=.006); cyl(r*.42, r*.36, (0, 0, -.0), 'madera_osc', parent=g, seg=16); return g
def rueda(g, x, y, z, r, s=1):
    q = grp('rueda', (x, y, z), g, (0, math.pi/2, 0)); ring(r*.88, r*.13, (0, 0, 0), 'madera', parent=q, seg=22); cyl(r*.24, r*.34, (0, 0, -r*.17), 'cobre', parent=q, seg=12); [tube([(0, 0, 0), (r*.86*math.cos(a), r*.86*math.sin(a), 0)], [r*.075]*2, 'madera_clara', parent=q, seg=6, n=1) for a in [TAU*i/6 for i in range(6)]]; return q
def catapulta(loc=(0, 0, 0), s=1, rot=0, ang=-.45, bomba=True, parent=None):
    g = grp('catapulta', loc, parent, (0, 0, rot)); g.scale = (s,)*3; W = [rueda(g, x, y, .19, .19) for x in (-.36, .36) for y in (-.34, .36)]; [box((.09, 1.10, .10), (x, 0, .22), 'madera', .015, parent=g) for x in (-.24, .24)]; [box((.56, .09, .09), (0, y, .225), 'madera_osc', .015, parent=g) for y in (-.46, 0, .46)]
    [tube([(sx*.24, y, .30), (sx*.21, -.05, .78)], [.045, .036], 'madera_osc', parent=g, seg=8, n=1) for sx in (-1, 1) for y in (-.34, .26)]; tube([(-.28, -.05, .78), (.28, -.05, .78)], [.036]*2, 'cobre', parent=g, seg=10, n=1); b = cucharon(g, .95, ang, bomba); b.location = (0, -.05, .78); colgante((.0, -.52, .33), 0, .30, .22, parent=g); return g, W, b

# ---------------------------------------------------------------- estados y agua
def obra():
    base(2, 'tierra', .05); loft([(.62, 0), (.665, .20), (.67, .36), (.66, .42), (.58, .42), (.56, .10)], 'yeso', (0, 0, .05), p=5, seg=64); rnd = random.Random(4); C = contour(.62, .62, 5, 22); [box((.13, .13, .10), (x, y, .47), ('barro', 'barro_claro')[i % 2], .015, rot=(0, 0, rnd.uniform(-.1, .1))) for i, (x, y) in enumerate(C) if i % 4 != 1]; [box((.13, .13, .10), (x, y, .57), 'barro', .015) for i, (x, y) in enumerate(C) if i in (4, 6, 7, 8, 14, 15)]
    P = [(-.86, -.86), (.86, -.86), (.86, .86), (-.86, .86)]; [cyl(.028, 1.35, (x, y, .02), 'madera_clara', seg=8) for x, y in P]; [cyl(.028, 1.35, (x, y, .02), 'madera_clara', seg=8) for x, y in ((0, -.86), (.86, 0))]
    for a, b in ((0, 1), (1, 2)):
        for z in (.62, 1.18): tube([(*P[a], z), (*P[b], z)], [.022]*2, 'madera', seg=7, n=1)
    box((1.80, .24, .035), (0, -.86, .645), 'madera_clara', .008); box((.24, 1.80, .035), (.86, 0, .645), 'madera', .008); tube([(-.86, -.88, .06), (0, -.88, 1.15)], [.018]*2, 'madera', seg=6, n=1); escalera((.40, -1.0, .0), .66, 0, .06); [box((.15, .09, .07), (-.62+.16*(i % 3), -.62+.0*i, .06+.075*(i//3)), ('barro', 'barro_osc')[i % 2], .010) for i in range(0)]; vasija((-.45, -.86, .68), .5, 'barro', 1); [box((.15, .10, .07), (.30+.0*i+.17*(i % 2), -.86, .68+.075*(i//2)), 'barro', .010) for i in range(4)]
    bandera((.86, .86, 1.36), .40, 'tela_mostaza', .28); saco((-.80, -.55+.0, .05), .0001)
def ruina():
    base(2, 'tierra', .05); bm_z = dens([(.62, 0), (.68, .16), (.69, .34), (.68, .50)], 4); C = contour(1, 1, 5, 44); rnd = random.Random(9); H = [.50*max(.12, .5+.5*math.sin(i*.42+.8)+rnd.uniform(-.18, .18)) for i in range(44)]
    sheet(lambda u, v: Vector((C[int(round(u*44)) % 44][0]*(.62+.08*math.sin(1.5*v)), C[int(round(u*44)) % 44][1]*(.62+.08*math.sin(1.5*v)), .05+v*(H[int(round(u*44)) % 44]+.10))), 44, 5, ['yeso', 'barro'], thick=.10, stripes=lambda i, j: 1 if j == 1 else 0)
    for i in range(26): a, r = rnd.uniform(0, TAU), rnd.uniform(.05, .85); rock(rnd.uniform(.05, .13), (math.cos(a)*r, math.sin(a)*r, .07), ('yeso', 'barro', 'barro_claro', 'turquesa', 'piedra')[i % 5], i, (1, 1, .6))
    for i in range(7): a = rnd.uniform(0, TAU); q = (math.cos(a)*.5, math.sin(a)*.5, .10); g = grp('teja', q, rot=(rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), a)); sheet(lambda u, v: Vector((.34*(u-.5), .30*(v-.5)*(1-.4*u), .06*math.cos((v-.5)*3))), 5, 5, 'turquesa', parent=g, thick=.03)
    tronco((-.55, -.35, .12), (.28, -.62, .42), .045); tronco((.20, .55, .10), (.62, -.15, .50), .045); [leafball(.09, (x, y, .10), ('hoja_osc', 'musgo', 'hoja'), 22, .06, i) for i, (x, y) in enumerate(((-.78, -.66), (.80, -.30), (.70, .74)))]; perilla((.42, -.80, .06), .7)
def embarcadero():
    loft([(.97, 0), (.99, .01), (.98, .02)], 'agua', p=12, seg=64); [(cyl(.05, .50, (x, y, -.02), 'madera_osc', seg=10), cyl(.055, .04, (x, y, .47), 'yeso', seg=10)) for x in (-.62, .10) for y in (-.82, -.05, .78)]
    for i in range(13): box((.86, .125, .045), (-.26, -.84+.136*i, .24), ('madera_clara', 'madera')[i % 3 == 0], .008, rot=(0, 0, .015*((i*5) % 3-1)))
    g = grp('barca', (.62, -.10, .06), rot=(0, 0, .06)); mueve(g, lambda k, g=g: (setattr(g, 'location', (.62, -.10+.02*math.cos(TAU*k/CICLO), .06+.022*math.sin(TAU*k/CICLO))), setattr(g, 'rotation_euler', (.035*math.cos(TAU*k/CICLO), .05*math.sin(TAU*k/CICLO), .06)))); sheet(lambda u, v: Vector((.24*math.sin(math.pi*(.06+.88*u))**.7*math.cos(math.pi*(v-1)), -.62+1.24*u, .22-.21*math.sin(math.pi*v)*math.sin(math.pi*(.08+.84*u))**.5+.12*abs(2*u-1)**2.5)), 16, 10, ['turquesa', 'crema'], parent=g, thick=.03, stripes=lambda i, j: 1 if j in (1, 8) else 0); [box((.40, .10, .03), (0, y, .17), 'madera_clara', .008, parent=g) for y in (-.18, .20)]; cyl(.018, .62, (0, .0, .16), 'madera', seg=7, parent=g); sheet(lambda u, v: Vector((.02+.06*math.sin(math.pi*u), .02+.34*u*(1-v), .32+.42*v)), 6, 6, 'tela_mostaza', parent=g, thick=.01)
    (caja((-.42, .50, .285), .8, rot=.2) if NV < 3 else None); barril((-.10, .58, .285), .75) if NV < 3 else None; vasija((-.46, -.55, .285), .6, 'barro', 0, banda='yeso'); f = grp('farol', (.10, -.82, .50)); cyl(.012, .30, (0, 0, 0), 'cobre', seg=6, parent=f); ball(.045, (0, 0, .33), 'brasa_fuerte', parent=f, sub=2); [ring(r, .006, (x, y, .02), 'espuma', seg=24) for x, y, r in ((.62, -.80, .10), (.80, .72, .13), (-.80, -.40, .08))]
    if NV > 1: farolito((-.62, -.82, .49), .34); farolito((.10, .78, .49), .34); caja((-.12, .26, .285), .7, rot=-.3); saco((-.52, .10, .285), .9, seed=3); marca('luz', (.10, -.82, .60), s=.7)
    if NV == 3: muro(.26, .46, (-.36, .50, .28), 'yeso', n=12, seg=44, banda='indigo'); tapa(.40, .75, 'indigo', h=.34, loc=(-.36, .50), tiers=2); puerta((-.36, .235, .285), 0, .18, .32); bandera((-.36, .50, 1.18), .40, w=.28)
EDIFICIOS = {  # id: (nombre, casillas, constructor)
    'centro_1': ('Gran Tinaja, nivel 1', 4, lambda: gran_tinaja(1)), 'centro_2': ('Gran Tinaja, nivel 2', 4, lambda: gran_tinaja(2)), 'centro_3': ('Gran Tinaja, nivel 3', 4, lambda: gran_tinaja(3)), 'centro_4': ('Gran Tinaja, nivel 4', 4, lambda: gran_tinaja(4)), 'centro_5': ('Gran Tinaja, nivel 5', 4, lambda: gran_tinaja(5)),
    'choza': ('Choza de barro', 1, choza), 'casa': ('Casa', 2, casa), 'casona': ('Casona', 3, casona),
    'huerta': ('Huerta', 3, huerta), 'molino': ('Molino de viento', 2, molino), 'aserradero': ('Aserradero', 3, aserradero), 'mina': ('Mina de oro', 3, mina), 'cantera': ('Cantera', 3, cantera), 'granero': ('Granero', 2, granero), 'mercado': ('Mercado', 3, mercado), 'cocina': ('Cocina común', 2, cocina), 'embarcadero': ('Embarcadero', 2, embarcadero),
    'cuartel': ('Cuartel', 3, cuartel), 'tiro': ('Campo de tiro', 3, tiro), 'corral': ('Corral de armadillos', 3, corral), 'fragua': ('Fragua', 2, fragua), 'taller': ('Taller de asedio', 3, taller_asedio), 'torre_vigia': ('Torre de vigía', 1, torre_vigia), 'torre_ollas': ('Torre lanzaollas', 2, torre_ollas),
    'muralla_x': ('Muralla, tramo este', 1, lambda: muralla('x')), 'muralla_y': ('Muralla, tramo norte', 1, lambda: muralla('y')), 'muralla_torre': ('Muralla, torreta', 1, lambda: muralla('torre')), 'muralla_puerta': ('Muralla, portón', 3, lambda: muralla('puerta')),
    'horno': ('Horno de dragones', 4, horno_dragones), 'santuario': ('Santuario del humo', 2, santuario), 'curanderia': ('Curandería', 2, curanderia), 'observatorio': ('Observatorio', 2, observatorio),
    'obra': ('En construcción', 2, obra), 'ruina': ('Ruina', 2, ruina),
}
MEJORABLES = ('choza', 'casa', 'casona', 'huerta', 'molino', 'aserradero', 'mina', 'cantera', 'granero', 'mercado', 'cocina', 'embarcadero', 'cuartel', 'tiro', 'corral', 'fragua', 'taller', 'torre_vigia', 'torre_ollas', 'muralla_x', 'muralla_y', 'muralla_torre', 'horno', 'santuario', 'curanderia', 'observatorio')
for _i in MEJORABLES:
    for _n in (2, 3): EDIFICIOS[f'{_i}_{_n}'] = (f'{EDIFICIOS[_i][0]}, nivel {_n}', EDIFICIOS[_i][1], nivel(EDIFICIOS[_i][2], _n))
