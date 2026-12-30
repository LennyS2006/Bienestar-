"""Fortalezas de los Resecos: máscaras, espinas y barro robado. Se dibujan aparte: solo las usan los asaltos."""
from figuras import *

def zocalo(n, m='barro_osc', seed=1, brasa=True):
    """Tierra levantada y cuarteada donde se asienta la pieza."""
    w = n/2-.07; loft([(w, 0), (w-.02, .05), (w-.12, .085)], m, p=4, seg=60, rib=.035, ribn=17); rnd = random.Random(seed); C = contour(w-.03, w-.03, 4, 9*n)
    for i, (x, y) in enumerate(C):
        if i % 3 == seed % 3: rock(rnd.uniform(.06, .115), (x*rnd.uniform(.90, 1.02), y*rnd.uniform(.90, 1.02), .05), (m, 'hollin', 'barro')[i % 3 if i % 2 else 0], i+seed)
    if brasa:
        for i in range(3*n):
            a = TAU*i/(3*n)+rnd.uniform(-.2, .2); r0, r1 = (w-.16)*.55, w-.06; P = [Vector((math.cos(a+d)*r, math.sin(a+d)*r, .088-.030*(r > w-.10))) for d, r in ((0, r0), (.10, r0+(r1-r0)*.35), (-.04, r0+(r1-r0)*.7), (.06, r1))]; tube(P, [.004, .016, .014, .004], 'brasa', seg=6, n=2)
def cuerno(a, b, r=.10, m='hueso', bend=(0, 0, .10), parent=None): spike(a, b, r, m, parent, 12, bend); a, b = Vector(a), Vector(b); [ring(r*(1-t)*1.02, r*.12, a.lerp(b, t)+Vector(bend)*(4*t*(1-t))*.5, 'cobre', (b-a).to_track_quat('Z', 'Y').to_euler(), 16, parent) for t in (.10, .22)]
def raiz(P, r, parent=None, m='madera_osc', n=10, seed=1): tube(P, [r*(1-.72*i/(len(P)-1)) for i in range(len(P))], m, seg=9, parent=parent); espinas(P, lambda f: r*(1-.72*f), n, 'hueso', r*.95, parent, seed, r*.20, -.2)
def puntas(R, z, n, L, m='hueso', loc=(0, 0, 0), out=.5, r=.03, parent=None, a0=0): [spike(Vector(loc)+Vector((math.cos(a)*R, math.sin(a)*R, z)), Vector(loc)+Vector((math.cos(a)*(R+L*out), math.sin(a)*(R+L*out), z+L)), r, m, parent, 7) for a in [a0+TAU*i/n for i in range(n)]]
def grietas_(P, R, n, seed=1, m='brasa', loc=(0, 0, 0), k=1.0, parent=None):
    rnd = random.Random(seed)
    for i in range(n):
        a, z = TAU*i/n+rnd.uniform(-.2, .2), rnd.uniform(*P); Q = []
        for d, e in ((0, 0), (rnd.uniform(-.16, .16), .06), (rnd.uniform(-.08, .08), .13), (rnd.uniform(-.18, .18), .20)): zz = min(P[1]+.1, z+e*k); Q.append(Vector(loc)+Vector((math.cos(a+d)*(R(zz)+.004), math.sin(a+d)*(R(zz)+.004), zz)))
        tube(Q, [.005*k, .014*k, .012*k, .004*k], m, seg=6, n=2, parent=parent)
def trapo(loc, rot=0, w=.26, h=.42, m='tela_roja', m2='hollin'): colgante(loc, rot, w, h, m, m2)

def r_corazon():
    """La Vasija Rota: tinaja robada que late con la sequía adentro. Es lo que hay que derribar."""
    zocalo(3, seed=2); P = dens([(.52, 0), (.78, .16), (.92, .50), (.88, .88), (.70, 1.18), (.60, 1.32), (.70, 1.42), (.78, 1.45), (.66, 1.45), (.60, 1.34)], 5); z = (0, .06, .07); loft(P, 'barro', z, seg=64); R = rad(P[:30]); franja(R, .40, .72, 'granate', None, z, seg=64); greca(R, .415, .13, 22, 'hollin', None, z, out=.010); greca(R, .570, .13, 22, 'crema', None, z, out=.010, inv=True); grietas_((.06, 1.06), R, 17, 4, 'brasa', z, 1.7); cyl(.615, .03, (0, .06, 1.43), 'brasa', seg=36); [rock(.075, (math.cos(a)*.74, .06+math.sin(a)*.74, 1.50), ('barro', 'barro_osc')[i % 2], i, (1.2, 1.2, .8)) for i, a in enumerate((.4, .7, 2.2, 3.4, 3.7, 5.3))]; marca('fuego', (0, .06, 1.52), s=.42); flame((-.14, .02, 1.45), .17); flame((.17, .10, 1.45), .20); flame((.02, -.16, 1.45), .15)
    mascara(root(), (0, -.90, .66), 3.0, 'yeso', 'brasa_fuerte', m2='granate')
    for s in (-1, 1): cuerno((s*.36, -.72, 1.02), (s*.98, -.98, 1.72), .15, bend=(s*.22, 0, -.06)); raiz([(s*1.22, -.50, .03), (s*1.12, -.62, .60), (s*.86, -.46, 1.04), (s*.62, -.10, 1.40)], .13, seed=3+s, n=14); raiz([(s*1.10, .98, .03), (s*1.16, .62, .66), (s*.92, .34, 1.12), (s*.60, .20, 1.46)], .12, seed=7+s, n=12)
    for a, h, s in ((-2.55, .72, .8), (-.58, .72, .8), (.75, .80, .8)): x, y = math.cos(a)*1.28, math.sin(a)*1.20; cyl(.040, h, (x, y, .05), 'madera_osc', seg=9); mascara(root(), (x, y-.045, h+.12), s, 'yeso_osc', 'brasa_fuerte', (0, 0, .25), m2='hollin'); puntas(.05, h+.20, 5, .17, 'hueso', (x, y+.03, 0), .45, .018)
def r_torre():
    """Torre de espinas."""
    zocalo(2, seed=3); P = dens([(.58, 0), (.50, .28), (.38, .80), (.40, 1.30), (.52, 1.48), (.50, 1.55)], 5); z = (0, 0, .07); loft(P, 'barro_osc', z, p=2.6, seg=48, rib=.05, ribn=9); R = rad(P)
    for i in range(7): a = TAU*i/7; raiz([(math.cos(a+t*1.1)*(R(1.5*t)+.05), math.sin(a+t*1.1)*(R(1.5*t)+.05), .06+1.5*t) for t in (0, .25, .5, .75, 1)], .062, seed=i, n=7)
    grietas_((.15, 1.05), lambda z: R(z)+.012, 11, 5, 'brasa', z, 1.3); mascara(root(), (0, -.455, .80), 1.75, 'yeso', 'brasa_fuerte', (.10, 0, 0), m2='granate'); loft([(.50, 0), (.62, .05), (.62, .13), (.54, .13)], 'hollin', (0, 0, 1.58), seg=40); puntas(.56, 1.66, 12, .34, 'hueso', out=.42, r=.050); ball(.20, (0, 0, 1.78), 'brasa_fuerte', (1, 1, 1.1)); [spike((math.cos(a)*.16, math.sin(a)*.16, 1.66), (math.cos(a)*.05, math.sin(a)*.05, 2.12), .050, 'hollin', bend=(math.cos(a)*.16, math.sin(a)*.16, 0)) for a in [TAU*i/5+.3 for i in range(5)]]; marca('luz', (0, 0, 1.70), s=1.3); trapo((.46, -.02, 1.52), math.pi/2, .22, .50)
def r_escupidor():
    """Olla ladeada que escupe brea encendida lejos."""
    zocalo(2, seed=4); g = grp('olla', (0, .04, .52), rot=(.62, 0, .0)); P = dens([(0, -.42), (.30, -.38), (.52, -.12), (.50, .18), (.36, .38), (.33, .46), (.46, .56), (.46, .62), (.37, .61), (.33, .52)], 5); loft(P, 'hollin', seg=52, parent=g); R = rad([q for q in P if q[1] > -.3][:22]); franja(R, -.06, .16, 'granate', g, seg=52); greca(R, -.05, .17, 16, 'mostaza', g, out=.010); cyl(.345, .02, (0, 0, .555), 'brasa', parent=g, seg=30); [flame((x, y, .58), s, g) for x, y, s in ((-.12, .0, .13), (.12, .06, .15), (0, -.13, .11))]; puntas(.42, .60, 9, .20, 'hueso', out=.75, r=.036, parent=g)
    for s in (-1, 1): raiz([(s*.78, -.10, .04), (s*.72, .02, .42), (s*.50, .06, .62)], .11, seed=4+s, n=8); box((.12, .70, .16), (s*.42, .06, .08), 'madera_osc', .02, (0, 0, s*.12)); cyl(.10, .14, (s*.50+(.07 if s < 0 else -.07), .04, .53), 'cobre', rot=(0, math.pi/2, 0), seg=18)
    mascara(root(), (0, -.70, .30), 1.25, 'yeso_osc', 'brasa', (-.35, 0, 0), m2='hollin'); [blob(.095, (x, y, .13), 'hollin', .2, seed=i, sub=2) for i, (x, y) in enumerate(((.70, -.66), (.52, -.74), (.74, -.46), (.62, -.60)))]; blob(.09, (.63, -.62, .27), 'brasa', .2, seed=8, sub=2); marca('humo', (0, -.30, 1.25), s=.9)
def r_nido():
    """Nido de ramas de donde salen más Resecos."""
    zocalo(2, 'tierra_osc', 5, False); rnd = random.Random(4)
    for k in range(3):
        r, z = (.66-.07*k), .16+.17*k
        for i in range(22): a = TAU*i/22+rnd.uniform(-.1, .1)+k*.14; d = Vector((-math.sin(a), math.cos(a), rnd.uniform(-.25, .35)))*rnd.uniform(.20, .32); c = Vector((math.cos(a)*r, math.sin(a)*r, z+rnd.uniform(-.05, .05))); tube([c-d, c+Vector((math.cos(a), math.sin(a), 0))*.05, c+d], [.018, .036, .008], ('madera_osc', 'madera', 'hollin', 'paja')[i % 4], seg=6, n=2)
    [spike((math.cos(a)*.62, math.sin(a)*.62, .30), (math.cos(a)*1.0, math.sin(a)*1.0, .82), .055, 'hueso', bend=(math.cos(a)*.10, math.sin(a)*.10, -.10)) for a in [TAU*i/9+.2 for i in range(9)]]; cyl(.52, .02, (0, 0, .34), 'tierra_osc', seg=30); H = dens([(0, 0), (.13, .02), (.20, .09), (.22, .22), (.16, .38), (0, .46)], 4)
    for x, y, m, a, k in ((-.20, -.14, 'yeso_osc', .10, 1.0), (.22, -.12, 'barro_claro', -.12, .92), (.0, .20, 'yeso_osc', .05, 1.12)): q = grp('huevo', (x, y, .34), rot=(.05, a, 0)); q.scale = (k,)*3; loft(H, m, parent=q, seg=26); grietas_((.05, .26), rad(H[1:-1]), 5, int(x*50)+9, 'brasa', k=1.0, parent=q); franja(rad(H[1:-1]), .25, .29, 'granate', q, seg=26)
    mascara(root(), (0, -.80, .36), 1.35, 'yeso', 'brasa_fuerte', (-.22, 0, 0), m2='indigo')
def r_almacen():
    """Botín amontonado bajo un toldo de huesos."""
    zocalo(2, seed=6, brasa=False); [cuerno((x*.72, y*.72, .05), (x*.26, y*.26, 1.42), .085, bend=(x*.26, y*.26, 0)) for x in (-1, 1) for y in (-1, 1)]; sheet(lambda u, v: Vector(((u-.5)*1.5, (v-.5)*1.5, 1.20-.62*(abs(2*u-1)**2.2+abs(2*v-1)**2.2)*.5+.02*math.sin(u*19)*math.sin(v*17))), 18, 18, ['tela_roja', 'hollin'], thick=.018, stripes=lambda i, j: 1 if (i//3) % 2 == 0 and i not in (0, 17) else 0); rnd = random.Random(3)
    [rock(rnd.uniform(.05, .085), (x*.9, y*.9, .13+.30*max(0, 1-math.hypot(x, y)/.42)), 'oro', i) for i, (x, y) in enumerate([(rnd.uniform(-.40, .40), rnd.uniform(-.40, .40)) for _ in range(44)])]; caja((-.62, -.58, .07), 1.15, rot=.2); barril((.62, -.60, .07), 1.15); vasija((.30, -.74, .07), .95, 'turquesa', 0, banda='crema'); vasija((-.26, -.78, .07), .75, 'barro', 1); saco((-.72, -.16, .07), 1.3, seed=2); mascara(root(), (0, -.50, 1.02), 1.15, 'yeso', 'brasa_fuerte', (-.55, 0, 0), m2='granate')
def r_choza():
    """Choza de cuero y espinas."""
    zocalo(2, 'tierra_osc', 7, False); P = dens([(.62, 0), (.64, .20), (.50, .62), (.24, 1.02), (.09, 1.22)], 5); loft(P, 'cuero', (0, .04, .06), p=2.4, seg=48, rib=.05, ribn=8); R = rad(P); franja(R, .16, .24, 'granate', None, (0, .04, .06), 2.4, seg=48, out=.030); [spike((math.cos(a)*.62, .04+math.sin(a)*.62, .06), (math.cos(a)*-.07, .04+math.sin(a)*-.07, 1.62), .045, 'madera_osc', bend=(math.cos(a)*.18, math.sin(a)*.18, 0)) for a in [TAU*i/8+.2 for i in range(8)]]
    boca((0, -.60, .06), 0, .36, .50, 'negro', 'hueso', prof=.10); mascara(root(), (0, -.60, .86), 1.15, 'yeso_osc', 'brasa_fuerte', (-.42, 0, 0), m2='granate'); [cuerno((s*.30, -.70, .06), (s*.12, -.78, .76), .070, bend=(s*.16, 0, 0)) for s in (-1, 1)]; [tube([(x+.02, .01, .60), (x, 0, .54)], [.01, .01], 'hueso', seg=5, n=1) for x in (0,) if False]; q = [(-.78, -.66), (-.86, -.50), (.74, -.70)]; [rock(.09, (x, y, .08), ('piedra_osc', 'hollin')[i % 2], i) for i, (x, y) in enumerate(q)]; flame((-.72, -.72, .08), .09); marca('humo', (0, .04, 1.62), s=.6)
def r_totem():
    """Tótem que marea a quien se acerca."""
    zocalo(1, seed=8, brasa=False); [loft([(w, 0), (w*1.08, .03), (w*.94, h-.03), (w*.80, h)], m, (0, 0, z), p=3, seg=28) for w, h, z, m in ((.27, .34, .06, 'madera_osc'), (.23, .34, .40, 'hollin'), (.19, .34, .74, 'madera_osc'))]; mascara(root(), (0, -.255, .24), .95, 'yeso', 'luz_lila', m2='ciruela'); mascara(root(), (0, -.215, .58), .85, 'yeso_osc', 'luz_lila', m2='granate'); mascara(root(), (0, -.180, .92), .78, 'yeso', 'luz_lila', m2='ciruela'); [cuerno((s*.12, 0, 1.0), (s*.42, -.03, 1.42), .065, bend=(s*.12, 0, -.04)) for s in (-1, 1)]; flame((0, 0, 1.08), .13, c1='luz_lila', c2='blanco'); [ring(r, .016, (0, 0, z), 'cobre', seg=26, p=3) for r, z in ((.275, .40), (.235, .74))]
def r_muro(tipo):
    """Empalizada de estacas y barro."""
    rnd = random.Random({'x': 3, 'y': 5, 'torre': 7}[tipo])
    if tipo in 'xy':
        eje = (lambda t, d=0: (t, d)) if tipo == 'x' else (lambda t, d=0: (d, t)); box((1.0, .34, .22) if tipo == 'x' else (.34, 1.0, .22), (0, 0, 0), 'barro_osc', .03)
        for i in range(6): t = -.5+(i+.5)/6; h = rnd.uniform(.70, .92); x, y = eje(t, rnd.uniform(-.03, .03)); loft([(.088, 0), (.082, h*.72), (.002, h)], ('madera_osc', 'madera', 'hollin')[i % 3], (x, y, .10), seg=9, smooth=False)
        for z in (.36, .60): tube([(*eje(t, s*.095+.012*math.sin(t*14)), z+.02*math.sin(t*9)) for s in (-1,) for t in [-.5+j/8 for j in range(9)]], [.026]*9, 'paja', seg=7, n=1); tube([(*eje(t, .095+.012*math.sin(t*14)), z+.02*math.sin(t*9)) for t in [-.5+j/8 for j in range(9)]], [.026]*9, 'paja', seg=7, n=1)
        for s in (-1, 1):
            for t in (-.25, .25): a, b = eje(t, s*.14), eje(t+.05, s*.40); spike((*a, .16), (*b, .46), .034, 'hueso')
    else:
        loft([(.30, 0), (.31, .05), (.24, .20), (.225, .84), (.29, .96), (.29, 1.02)], 'barro_osc', p=3, seg=32, rib=.04, ribn=8); mascara(root(), (0, -.235, .56), 1.0, 'yeso', 'brasa_fuerte', m2='granate'); puntas(.24, .98, 7, .32, 'hueso', out=.30, r=.045); grietas_((.12, .60), lambda z: .238, 6, 4); ball(.11, (0, 0, 1.08), 'brasa'); marca('luz', (0, 0, 1.0), s=.7)
def r_escombro():
    """Lo que queda cuando una pieza cae."""
    zocalo(2, 'barro_osc', 9, False); rnd = random.Random(5); [rock(rnd.uniform(.07, .19), (math.cos(a)*r, math.sin(a)*r, .10+.16*max(0, 1-r/.5)), ('barro_osc', 'barro', 'hollin', 'piedra_osc', 'granate')[i % 5], i) for i, (a, r) in enumerate([(rnd.uniform(0, TAU), .72*math.sqrt(rnd.random())) for _ in range(34)])]; [tronco((x0, y0, .12), (x1, y1, z), .05, 'madera_osc') for x0, y0, x1, y1, z in ((-.62, -.30, .10, -.52, .42), (.30, .50, .66, -.10, .38), (-.40, .52, -.70, .10, .30))]; mascara(root(), (.12, -.38, .36), 1.3, 'yeso_osc', 'hollin', (-1.05, .35, .5), m2='hollin'); [spike((x, y, .10), (x+dx, y+dy, .44), .04, 'hueso') for x, y, dx, dy in ((-.24, .20, -.12, .05), (.46, .30, .12, .06), (.0, .58, .03, .14))]; marca('humo', (0, 0, .40), s=.7)

FORTALEZA = {k: (n, c, f) for k, n, c, f in (
    ('r_corazon', 'La Vasija Rota', 3, r_corazon), ('r_torre', 'Torre de espinas', 2, r_torre), ('r_escupidor', 'Escupidor de brea', 2, r_escupidor), ('r_nido', 'Nido de ramas', 2, r_nido), ('r_almacen', 'Botín', 2, r_almacen), ('r_choza', 'Choza de cuero', 2, r_choza), ('r_totem', 'Tótem mareador', 1, r_totem),
    ('r_muro_x', 'Empalizada, tramo este', 1, lambda: r_muro('x')), ('r_muro_y', 'Empalizada, tramo norte', 1, lambda: r_muro('y')), ('r_muro_torre', 'Empalizada, esquina', 1, lambda: r_muro('torre')), ('r_escombro', 'Escombros', 2, r_escombro))}
