"""Héroes, Resecos de las tres regiones nuevas y sus jefes."""
from figuras import *

def en_curva(P, n=6): return spline([Vector(p) for p in P], n)
def pluma(p, d, L, w, m, parent, nr=(0, 1, 0), cae=.0, raya=None):
    """Pluma u hoja: sale de p hacia d, con la punta redondeada."""
    p, d, nr = Vector(p), Vector(d).normalized(), Vector(nr); s = d.cross(nr).normalized(); nr = s.cross(d).normalized()
    sheet(lambda u, v: p+d*L*u+s*(v-.5)*w*math.sin(math.pi*min(.97, .16+u*.80))**.7+nr*(.35*w*abs(v-.5)-.10*L*math.sin(u*2))+Vector((0, 0, -cae*u*u)), 7, 4, [m, raya or m], parent=parent, thick=.010, stripes=lambda i, j: 1 if i > 4 else 0)
def grietas(P, R, n, parent, seed=1, m='brasa', a0=3.0, a1=6.4, k=1.0, sy=1.0):
    """Grietas encendidas sobre un torno: R(z) da el radio entre P = (z0, z1)."""
    rnd = random.Random(seed)
    for _ in range(n):
        a, z = rnd.uniform(a0, a1), rnd.uniform(*P); Q = []
        for d, e in ((0, 0), (rnd.uniform(-.15, .15), .05), (rnd.uniform(-.08, .08), .10), (rnd.uniform(-.18, .18), .15)): zz = min(P[1], z+e*k); Q.append(Vector((math.cos(a+d)*(R(zz)+.004), math.sin(a+d)*(R(zz)+.004)*sy, zz)))
        tube(Q, [.004*k, .010*k, .009*k, .003*k], m, seg=5, n=3, parent=parent)

# ---------------------------------------------------------------- héroes
def yesca():
    """Aprendiza del horno: melena de llama, delantal de cuero y un atizador al rojo."""
    G = persona('piel1', 'tela_mostaza', manga='tela_crema', bota='cuero', s=1.18); g, h = G['g'], G['h']; pelo(h, 'pelo_rojo')
    for i, (x, y, z, dx, dy, dz, r) in enumerate(((0, .01, .13, .02, .06, .33, .085), (-.08, .02, .10, -.10, .08, .22, .072), (.08, .02, .10, .11, .08, .25, .072), (-.03, .10, .08, -.05, .20, .23, .078), (.05, .11, .06, .08, .21, .18, .072), (0, .13, -.02, .01, .27, .08, .072), (-.10, .09, .0, -.18, .17, .08, .056), (.10, .09, .0, .18, .17, .06, .056))):
        a = Vector((x, y, z)); b = a+Vector((dx, dy, dz)); c = Vector((dx*.25, .05, .0)); spike(a, b, r, ('otono', 'pelo_rojo')[i % 2], h, 12, c); spike(a.lerp(b, .62)+c*.45, b+(b-a)*.10, r*.40, 'brasa_fuerte' if i % 3 else 'brasa', h, 8, c*.1)
    ring(.178, .017, (0, .004, .058), 'tela_roja', (-.18, 0, 0), parent=h, seg=30); ball(.030, (.085, -.128, -.050), 'hollin', (1.2, .35, .55), (0, 0, .6), h, 2)
    loft(dens([(.150, .205), (.200, .225), (.186, .31), (.166, .40), (.150, .455)], 3), 'cuero', seg=30, sy=.90, parent=g); [box((.085, .012, .070), (x, -.178, .235), 'madera_osc', .006, parent=g) for x in (-.060, .060)]; ring(.176, .018, (0, 0, .335), 'cobre', parent=g, seg=28, sy=.88)
    ring(.102, .036, (0, -.01, .528), 'tela_roja', parent=g, seg=24, sy=.95); [sheet(lambda u, v, s=s: Vector((s*.05+s*.10*u+(v-.5)*.085, .09+.34*u, .52-.02*u+.045*math.sin(u*5+s))), 9, 3, ['tela_roja', 'mostaza'], parent=g, thick=.012, stripes=lambda i, j: 1 if i == 8 else 0) for s in (-1, 1)]
    for k, s in (('bd', -1), ('bi', 1)): ball(.062, (s*.070, -.142, -.120), 'cuero', parent=G[k], sub=2); ring(.050, .016, (s*.071, -.095, -.112), 'cobre', (1.35, 0, 0), parent=G[k], seg=14)
    m = en_mano(G['bd']); cyl(.015, .92, (0, 0, -.32), 'hierro', seg=9, parent=m); ring(.046, .012, (0, 0, -.355), 'hierro', ARR, seg=16, parent=m); spike((0, 0, .57), (0, 0, .86), .030, 'brasa', m, 8); tube([(0, 0, .60), (0, -.055, .665), (0, -.125, .66), (0, -.150, .585)], [.020, .024, .020, .006], 'brasa_fuerte', seg=8, parent=m); ring(.026, .010, (0, 0, .56), 'cobre', seg=12, parent=m)
    q = en_mano(G['bi'], 1); loft(dens([(.030, -.05), (.072, -.02), (.080, .03), (.060, .06), (.072, .075), (.050, .075)], 3), 'barro', seg=20, parent=q); flame((0, 0, .055), .052, q)

def cantaro():
    """Alfarero enorme que pelea metido en su mejor cántaro."""
    g = grp('cuerpo'); g.scale = (1.20,)*3; P = dens([(.16, 0), (.27, .06), (.345, .22), (.340, .38), (.245, .51), (.215, .56), (.262, .60), (.205, .60)], 4); loft(P, 'barro', (0, 0, .23), seg=44, parent=g, sy=.95); R = rad(P[:24]); z = (0, 0, .23)
    franja(R, .135, .335, 'crema', g, z, sy=.95, seg=44); greca(R, .148, .085, 16, 'turquesa', g, z, sy=.95, out=.008); greca(R, .240, .085, 16, 'granate', g, z, sy=.95, out=.008, inv=True); [ring(R(q)*1.005, .013, (0, 0, .23+q), 'cobre', parent=g, seg=44, sy=.95) for q in (.125, .345)]; ring(.250, .022, (0, 0, .815), 'cobre', parent=g, seg=36, sy=.95)
    tube([(math.cos(a)*(R(q)+.006), math.sin(a)*(R(q)+.006)*.95, .23+q) for a, q in ((5.35, .06), (5.20, .13), (5.42, .20), (5.22, .29), (5.38, .38))], [.004, .009, .009, .008, .003], 'oro', seg=6, parent=g)
    h = grp('cabeza', (0, -.02, .985), g); ball(.178, (0, 0, 0), 'piel2', (1.05, .96, .94), parent=h); ball(.046, (0, -.176, -.022), 'piel2', (1.1, 1, .95), parent=h, sub=2)
    for s in (-1, 1):
        ball(.025, (s*.068, -.158, .022), 'negro', (1, .6, 1.35), parent=h, sub=2); ball(.0085, (s*.068-.007, -.175, .036), 'blanco', parent=h, sub=1); ball(.036, (s*.182, .005, -.012), 'piel2', parent=h, sub=2); ball(.034, (s*.108, -.130, -.045), 'rosa', (1, .35, .7), (0, 0, s*.6), h, 2)
        tube([(s*.012, -.180, -.070), (s*.075, -.185, -.092), (s*.140, -.140, -.070), (s*.185, -.115, -.015)], [.030, .038, .026, .006], 'pelo_gris', seg=9, parent=h); tube([(s*.030, -.172, .066), (s*.070, -.170, .082), (s*.112, -.142, .064)], [.013, .017, .008], 'pelo_gris', seg=7, parent=h)
    tapa(.205, .085, 'mostaza', p=2, tiers=2, h=.14, ribn=14, seg=48, parent=h)
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.300, 0, .690), g); ball(.112, (0, 0, 0), 'tela_roja', (1, 1, .92), parent=b); tube([(s*.03, -.01, -.05), (s*.095, -.045, -.150), (s*.090, -.130, -.190)], [.078, .070, .066], 'piel2', seg=14, parent=b); ring(.074, .020, (s*.066, -.025, -.100), 'crema', (.5, -s*.45, 0), parent=b, seg=18); ball(.076, (s*.088, -.170, -.200), 'piel2', parent=b)
        p = grp('pierna_'+k, (s*.125, 0, .27), g); tube([(0, 0, 0), (0, 0, -.10), (0, -.01, -.17)], [.098, .090, .086], 'tela_crema', seg=14, parent=p); ball(.100, (0, -.040, -.205), 'madera_osc', (.95, 1.35, .66), parent=p)
        if s < 0: m = grp('mazo', (s*.088, -.170, -.200), b, (.30, 0, 0)); cyl(.022, .74, (0, 0, -.22), 'madera_clara', seg=10, parent=m); cyl(.118, .34, (-.17, 0, .50), 'madera', rot=(0, math.pi/2, 0), seg=24, parent=m); [ring(.120, .015, (x, 0, .50), 'cobre', (0, math.pi/2, 0), seg=24, parent=m) for x in (-.115, .115)]
        else: escudo(b, 'turquesa', .275, 'oro', .125); next(q for q in b.children if q.name.startswith('escudo')).location = (.135, -.255, -.17)

def brisa():
    """Arquera de la cumbre: capa de plumas y un arco hecho con una cometa."""
    G = persona('piel3', 'tela_azul', manga='tela_crema', bota='cuero', s=1.16); g, h = G['g'], G['h']; pelo(h, 'pelo'); C = en_curva([(0, .15, .06), (.03, .22, -.06), (.05, .22, -.20), (.09, .20, -.33)], 4); [ball(.052-.0022*i, q, 'pelo', (1, 1, .82), parent=h, sub=2) for i, q in enumerate(C)]; ring(.026, .012, C[-2], 'mostaza', seg=12, parent=h)
    ring(.178, .016, (0, .004, .058), 'mostaza', (-.18, 0, 0), parent=h, seg=30); [pluma((.148+.01*i, .02+.045*i, .085), (.30+.14*i, .30+.10*i, 1-.16*i), .33-.03*i, .078, m, h, (1, -.2, 0), .02, r) for i, (m, r) in enumerate((('turquesa', 'crema'), ('crema', 'granate'), ('mostaza', 'crema')))]
    for f, (z, r, n, L) in enumerate(((.42, .175, 15, .27), (.475, .150, 13, .22), (.525, .118, 11, .17))):
        for i in range(n):
            a = -.52+(math.pi+1.04)*i/(n-1); d = Vector((math.cos(a), math.sin(a)*.95, 0)); pluma(d*r+Vector((0, .0, z)), d*.62+Vector((0, 0, -1)), L, .098, ('lana', 'celeste', 'tela_azul')[(i+f) % 3], g, d, 0, ('celeste', 'tela_azul', 'lana')[(i+f) % 3])
    ball(.032, (0, -.128, .52), 'oro', parent=g, sub=2)
    m = en_mano(G['bi'], 1); P = [(0, .06, -.30), (0, -.13, -.20), (0, -.060, .04), (0, -.15, .30), (0, .04, .50)]; tube(P, [.008, .021, .027, .021, .008], 'madera_clara', seg=9, parent=m); tube([P[0], P[-1]], [.006, .006], 'crema', seg=4, n=1, parent=m); ring(.030, .013, (0, -.062, .02), 'cobre', parent=m, seg=12); C = en_curva(P, 8)
    for (i, j), cs in (((0, 11), ('tela_mostaza', 'tela_roja')), ((21, 32), ('tela_roja', 'tela_mostaza'))):      # dos velitas de cometa, una en cada punta
        def vela(u, v, i=i, j=j): q = C[min(len(C)-1, i+round(v*(j-i)))]; t = (q.z-P[0][2])/(P[-1][2]-P[0][2]); return q.lerp(Vector((0, P[0][1]+(P[-1][1]-P[0][1])*t, q.z)), u)+Vector((.014*math.sin(u*3.1), 0, 0))
        sheet(vela, 5, j-i, list(cs), parent=m, thick=.010, stripes=lambda a, b: 1 if b % 4 == 1 else 0)
    for e, cs in ((P[0], ('tela_roja', 'turquesa')), (P[-1], ('turquesa', 'tela_mostaza'))): [tube([e, Vector(e)+Vector((.02*(2*i-1), .09, .02)), Vector(e)+Vector((.05*(2*i-1), .18, -.03))], [.010, .010, .005], c, seg=5, parent=m) for i, c in enumerate(cs)]
    q = grp('carcaj', (-.05, .165, .28), g, (0, -.35, 0)); cyl(.058, .28, (0, 0, 0), 'cuero', seg=14, parent=q); ring(.058, .010, (0, 0, .25), 'oro', seg=14, parent=q); [(cyl(.006, .15, (x, y, .22), 'madera_clara', seg=5, parent=q), ball(.020, (x, y, .375), m_, (.4, 1, 1.7), parent=q, sub=1)) for x, y, m_ in ((-.02, -.02, 'turquesa'), (.02, 0, 'tela_crema'), (0, .025, 'tela_mostaza'), (-.028, .015, 'turquesa'))]

def grumo():
    """El primer muñeco que hizo Nana Greda. Salió torcido y nunca lo quiso cocer."""
    g = grp('cuerpo'); g.scale = (1.12,)*3; m1, m2 = 'barro_claro', 'barro'; blob(.285, (0, 0, .36), m1, .07, 1.3, 4, (1.02, .92, 1.05), parent=g); blob(.215, (0, -.095, .33), 'yeso_osc', .05, 1.2, 2, (.86, .82, .90), parent=g)
    [ball(r, (x, -.262+abs(x)*.42, z), m2, (1, .30, k), (0, a, 0), g, 2) for x, z, r, k, a in ((0, .315, .052, .9, 0), (-.070, .385, .019, 1.8, -.5), (-.030, .418, .020, 2.0, -.15), (.018, .422, .020, 2.0, .10), (.060, .395, .018, 1.8, .4), (.078, .325, .018, 1.6, 1.1))]
    ring(.185, .048, (0, -.005, .600), 'tela_verde', (.05, 0, 0), parent=g, seg=28, sy=.95); sheet(lambda u, v: Vector((.12+(v-.5)*.10+.02*u, -.175-.035*math.sin(u*2.4), .60-.24*u)), 7, 4, ['tela_verde', 'crema'], parent=g, thick=.022, stripes=lambda i, j: 1 if i in (4, 6) else 0)
    h = grp('cabeza', (0, -.015, .765), g); blob(.205, (0, 0, 0), m1, .06, 1.4, 7, (1.06, .95, .98), parent=h); [ball(.034+.006*(s > 0), (s*.078, -.178, .020), 'hollin', (1, .55, 1.15), parent=h, sub=2) for s in (-1, 1)]; [ball(.011, (s*.078-.011, -.201, .036), 'blanco', parent=h, sub=1) for s in (-1, 1)]; tube([(-.066, -.186, -.055), (-.020, -.202, -.078), (.030, -.200, -.074), (.074, -.180, -.040)], [.006, .012, .012, .006], 'hollin', seg=7, parent=h); [ball(.036, (s*.130, -.142, -.040), 'rosa', (1, .35, .7), (0, 0, s*.6), h, 2) for s in (-1, 1)]; tube([(.055, -.182, .083), (.085, -.176, .100), (.120, -.156, .092)], [.008, .013, .007], m2, seg=6, parent=h)
    tube([(0, .0, .18), (.012, 0, .25), (0, .0, .32)], [.016, .013, .010], 'hoja', seg=7, parent=h); [pluma((0, 0, .31), (s, -.15, .55), .20, .115, 'hoja_clara', h, (0, .3, 1), .05, 'hoja') for s in (-1, 1)]
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.250, 0, .500), g); tube([(0, 0, 0), (s*.085, -.030, -.090), (s*.080, -.125, -.125)], [.075, .070, .078], m1, seg=14, parent=b); blob(.092, (s*.080, -.165, -.125), m1, .06, seed=5, parent=b, sub=2); [ball(.034, (s*.080+x, -.238, -.118), m1, parent=b, sub=2) for x in (-.050, 0, .050)]
        p = grp('pierna_'+k, (s*.115, 0, .17), g); tube([(0, 0, .02), (0, 0, -.08)], [.095, .092], m2, seg=14, parent=p, n=2); ball(.102, (0, -.030, -.105), m2, (1, 1.25, .62), parent=p)
        if s < 0: blob(.090, (s*.080, -.235, -.005), m2, .16, seed=3, sub=2, parent=b).name = 'proyectil'
        else: q = grp('balde', (s*.080, -.190, -.330), b); loft([(.082, 0), (.090, .01), (.112, .165), (.112, .175), (.098, .175), (.094, .150)], 'madera_clara', seg=22, parent=q); [ring(r, .009, (0, 0, z), 'cobre', seg=22, parent=q) for r, z in ((.094, .035), (.108, .135))]; blob(.095, (0, 0, .160), m2, .10, seed=8, scale=(1, 1, .55), sub=2, parent=q); tube([(-.105, 0, .165), (-.075, 0, .245), (0, 0, .270), (.075, 0, .245), (.105, 0, .165)], [.007]*5, 'hierro', seg=5, parent=q)

# ---------------------------------------------------------------- Resecos de La Salina
SAL = ('abedul', 'rosa_claro', 'hueso', 'blanco')
def cubo(q, a, m, parent, rnd, giro=.5):
    """Grano de sal: un cubo torcido con otro encajado."""
    r = (rnd.uniform(-giro, giro), rnd.uniform(-giro, giro), rnd.uniform(0, 1.5)); c = grp('sal', q, parent, r); box((a, a*.96, a), (0, 0, -a/2), m, a*.07, parent=c); box((a*.52, a*.52, a*.52), (a*.34, -a*.30, a*.06), m, a*.05, (.1, .2, .5), parent=c); return c
def salitroso():
    g = grp('cuerpo'); rnd = random.Random(5); [cubo(q, a, SAL[i % 3], g, rnd, .35) for i, (q, a) in enumerate((((0, .03, .42), .34), ((-.12, .02, .60), .26), ((.13, .04, .62), .27), ((0, .08, .76), .26), ((.0, -.06, .56), .28), ((-.20, .10, .45), .16), ((.21, .06, .40), .17), ((.05, .20, .62), .17), ((-.08, .18, .80), .13), ((.15, .10, .84), .12)))]
    h = grp('cabeza', (0, -.215, .72), g); mascara(h, (0, 0, 0), 1.0, 'yeso', 'luz_azul', m2='turquesa'); [cubo(q, a, SAL[(i+1) % 4], h, rnd) for i, (q, a) in enumerate((((0, .09, .19), .13), ((-.10, .08, .13), .10), ((.11, .09, .14), .10)))]
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.255, -.01, .62), g); cubo((s*.03, 0, -.02), .16, 'hueso', b, rnd); cubo((s*.09, -.07, -.15), .14, 'rosa_claro', b, rnd)
        if s < 0:      # la tenaza
            q = grp('tenaza', (s*.10, -.19, -.20), b, (.25, 0, 0)); cubo((0, .02, 0), .20, 'abedul', q, rnd, .2)
            for t in (-1, 1): spike((t*.055, -.05, .0), (t*.045, -.34, .03), .062, 'rosa', q, 6, (t*.085, 0, 0)); spike((t*.045, -.12, .05), (t*.100, -.26, .13), .030, 'rosa_claro', q, 5)
        else: cubo((s*.09, -.17, -.20), .15, 'abedul', b, rnd); [spike((s*.09+x, -.23, -.20), (s*.09+x*1.4, -.33, -.24), .026, 'rosa', b, 5) for x in (-.045, 0, .045)]
        p = grp('pierna_'+k, (s*.115, 0, .27), g); cubo((0, 0, -.06), .15, 'hueso', p, rnd, .2); cubo((0, -.03, -.185), .17, 'abedul', p, rnd, .12)
def garzon():
    """Garza seca hecha de juncos: escupe agujas de sal desde lejos."""
    g = grp('cuerpo'); C = [(0, .30, .70), (0, .06, .78), (0, -.16, .84)]; tube(C, [.085, .165, .120], 'sauce_osc', seg=18, n=6, parent=g); rnd = random.Random(7); L = en_curva(C, 8)
    for i in range(46):
        a = TAU*i/46; r0 = .150+.02*rnd.random(); P = [Vector((math.cos(a)*r0*k, y, .775+.08*(-y+.05)+math.sin(a)*r0*k)) for y, k in ((-.17, .66), (0, 1.02), (.18, .82), (.40+rnd.uniform(0, .12), .42))]; tube(P, [.010, .013, .012, .004], ('paja', 'sauce_claro', 'trigo', 'sauce')[i % 4], seg=5, n=2, parent=g)
    [ring(r, .013, (0, y, z), 'tela_roja', (math.pi/2+.1, 0, 0), seg=26, parent=g) for y, z, r in ((-.09, .815, .158), (.21, .745, .132))]
    k = grp('cuello', (0, -.18, .87), g); tube([(0, .03, -.03), (0, -.13, .11), (0, -.07, .27), (0, -.10, .42)], [.070, .048, .040, .046], 'paja', seg=12, n=6, parent=k); [ring(.050-.004*i, .010, q, ('madera_osc', 'tela_roja')[i % 2], (1.0-.3*i, 0, 0), seg=16, parent=k) for i, q in enumerate(((0, -.09, .07), (0, -.115, .17), (0, -.082, .27)))]
    h = grp('cabeza', (0, -.10, .45), k); ball(.088, (0, .01, .01), 'madera', parent=h, sub=2); mascara(h, (0, -.060, .015), .66, 'yeso', 'luz_azul', (-.35, 0, 0), m2='indigo'); spike((0, -.095, -.045), (0, -.50, -.115), .044, 'madera_osc', h, 8, (0, 0, .015)); spike((0, -.095, -.075), (0, -.40, -.125), .026, 'madera', h, 6); [tube([(x, .04, .07), (x*1.6, .16, .16), (x*2.4, .30, .15)], [.014, .011, .003], m, seg=5, parent=h) for x, m in ((-.035, 'trigo'), (0, 'paja'), (.035, 'trigo'))]
    for n, s in (('d', -1), ('i', 1)):
        w = grp('ala_'+n, (s*.150, -.07, .87), g); [pluma((s*.012*i, .055*i, -.012*i), (s*.10, 1, -.34-.07*i), .50-.045*i, .105, ('sauce_claro', 'paja', 'sauce')[i % 3], w, (s, 0, .2), .04, 'sauce_osc') for i in range(5)]
        p = grp('pierna_'+n, (s*.072, .02, .70), g); tube([(0, 0, .02), (s*.010, .030, -.31), (s*.006, -.010, -.665)], [.030, .017, .013], 'madera_osc', seg=8, parent=p); ball(.027, (s*.010, .030, -.32), 'madera', parent=p, sub=2); [spike((s*.006, -.010, -.665), (s*.006+x, -.115, -.692), .014, 'madera_osc', p, 5) for x in (-.060, 0, .060)]; spike((s*.006, -.01, -.665), (s*.006, .07, -.692), .012, 'madera_osc', p, 5)

# ---------------------------------------------------------------- Resecos del Bosque de Carbón
def tizonero():
    """Tronco a medio quemar. Cuando cae, revienta."""
    g = grp('cuerpo'); B = [(0, 0, .17), (.01, .01, .42), (-.01, 0, .74), (0, .0, .94)]; tube(B, [.185, .205, .190, .165], 'hollin', seg=14, n=6, parent=g); rnd = random.Random(3)
    for i in range(30): a = rnd.uniform(0, TAU); z = rnd.uniform(.22, .84); d = Vector((math.cos(a), math.sin(a), 0)); L = rnd.uniform(.10, .20); tube([d*.192+Vector((0, 0, z)), d*.216+Vector((0, 0, z+L*.5)), d*.196+Vector((0, 0, z+L))], [.010, .026, .008], ('hollin', 'pelo', 'madera_osc')[i % 3], seg=5, parent=g)
    grietas((.24, .90), lambda z: .206, 17, g, 6, 'brasa', 0, TAU, 1.2); cyl(.150, .03, (0, 0, .945), 'brasa', seg=18, parent=g); ring(.158, .026, (0, 0, .955), 'hollin', seg=20, parent=g); flame((0, 0, .965), .135, g); flame((-.08, .02, .965), .075, g); flame((.09, .0, .965), .082, g)
    h = grp('cabeza', (0, -.192, .66), g); mascara(h, (0, 0, 0), 1.0, 'yeso_osc', 'brasa_fuerte', m2='hollin')
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.185, 0, .62), g); P = [(0, 0, 0), (s*.120, -.030, -.040), (s*.165, -.120, -.090), (s*.150, -.220, -.060)]; tube(P, [.058, .050, .044, .034], 'hollin', seg=9, parent=b); [spike((s*.150, -.215, -.060), (s*.150+x, -.330, z), .020, 'brasa', b, 6) for x, z in ((-.055, -.05), (.0, .01), (.055, -.06))]; spike((s*.115, -.03, -.03), (s*.200, .01, .090), .022, 'hollin', b, 6); ball(.020, (s*.203, .012, .097), 'brasa_fuerte', parent=b, sub=2)
        p = grp('pierna_'+k, (s*.090, 0, .22), g); tube([(0, 0, .02), (s*.010, -.005, -.13)], [.082, .070], 'hollin', seg=9, parent=p, n=2); [tube([(s*.010, 0, -.12), (s*.010+math.cos(a)*.07, math.sin(a)*.07, -.185), (s*.010+math.cos(a)*.13, math.sin(a)*.13, -.205)], [.036, .028, .008], 'hollin', seg=6, parent=p) for a in (-2.5, -1.57, -.6, 1.6)]
def cuervo_hollin():
    """Vuela por encima de las murallas."""
    g = grp('cuerpo'); v = grp('aire', (0, 0, .78), g); tube([(0, .24, -.01), (0, .02, .0), (0, -.15, .05)], [.060, .130, .100], 'hollin', seg=16, n=6, parent=v); [pluma((x*.4, .19, .0), (x, 1, -.12), .30, .085, m, v, (0, 0, 1), 0, 'pelo') for x, m in ((-.42, 'hollin'), (-.20, 'indigo_osc'), (0, 'hollin'), (.20, 'indigo_osc'), (.42, 'hollin'))]; rnd = random.Random(2); [pluma((math.cos(a)*.10, -.10+.10*i, .02+math.sin(a)*.10), (math.cos(a)*.5, .8, math.sin(a)*.35), .13, .065, ('hollin', 'pelo')[i % 2], v, (math.cos(a), 0, math.sin(a))) for i in range(3) for a in (.4, 1.1, 1.8, 2.6)]
    h = grp('cabeza', (0, -.21, .10), v); ball(.098, (0, .01, .01), 'hollin', parent=h, sub=2); mascara(h, (0, -.060, .010), .66, 'yeso_osc', 'brasa', (-.15, 0, 0), m2='granate'); spike((0, -.100, -.035), (0, -.300, -.090), .046, 'madera_osc', h, 8, (0, 0, .02)); [pluma((x, .03, .08), (x*3, .8, .9), .15, .040, 'hollin', h, (1, 0, 0)) for x in (-.03, .0, .03)]
    for n, s in (('d', -1), ('i', 1)):
        w = grp('ala_'+n, (s*.095, -.03, .06), v); P = [(0, 0, 0), (s*.20, -.06, .06), (s*.40, .0, .05)]; tube(P, [.042, .034, .018], 'hollin', seg=8, parent=w); C = en_curva(P, 4)
        for i in range(9): f = i/8; q = C[min(8, i)]; pluma(q, (s*(.10+.95*f), .95-.55*f, -.05), .30+.13*math.sin(f*2.4), .098, ('hollin', 'indigo_osc', 'pelo')[i % 3], w, (0, 0, 1), .02, 'brasa' if i % 3 == 0 else 'hollin')
        tube([(s*.05, .05, -.10), (s*.055, .03, -.19)], [.016, .012], 'madera_osc', seg=6, n=2, parent=v); [spike((s*.055, .03, -.19), (s*.055+x, y, -.25), .012, 'hueso', v, 5) for x, y in ((-.03, -.03), (.0, -.04), (.03, -.03), (0, .07))]

# ---------------------------------------------------------------- Resecos del Cráter
def goteo(R, z, n, m, parent, sy=1.0, seed=2, L=.10, r=.030):
    """Esmalte chorreado: gotas que cuelgan de una franja."""
    rnd = random.Random(seed)
    for i in range(n): a = TAU*i/n; l = L*rnd.uniform(.35, 1.2); q = Vector((math.cos(a), math.sin(a)*sy, 0)); tube([q*(R(z)+.002)+Vector((0, 0, z+.03)), q*(R(z-l*.6)+.004)+Vector((0, 0, z-l*.6)), q*(R(z-l)+.002)+Vector((0, 0, z-l))], [r*.9, r*.62, r*.86], m, seg=8, n=3, parent=parent)
def vidriado():
    """Guerrero de loza con esmalte grueso: el primer golpe siempre le resbala."""
    g = grp('cuerpo'); P = dens([(.13, 0), (.20, .05), (.225, .20), (.250, .36), (.205, .47), (.10, .53)], 4); z = (0, 0, .27); loft(P, 'crema', z, seg=36, parent=g, sy=.88); R = rad(P); franja(R, .33, .50, 'esmeralda', g, z, sy=.88, seg=36, out=.012); q = grp('g', z, g); goteo(R, .34, 15, 'esmeralda', q, .88, 3, .13, .034); grietas((.05, .24), R, 9, q, 8, 'madera_osc', 3.2, 6.2, .8, .88); [ball(.105, (s*.225, 0, .715), 'esmeralda', (1, 1, .82), parent=g) for s in (-1, 1)]
    h = grp('cabeza', (0, -.02, .93), g); H = dens([(.115, -.12), (.165, -.04), (.170, .07), (.120, .17), (.080, .23), (.105, .285), (.070, .285)], 4); loft(H, 'ciruela', seg=32, parent=h); ring(.172, .014, (0, 0, .045), 'oro', seg=32, parent=h); goteo(rad(H[:20]), .150, 9, 'mostaza', h, 1, 5, .07, .022); mascara(h, (0, -.118, -.012), .82, 'blanco', 'luz_verde', m2='esmeralda'); [tube([(math.cos(a)*.03, math.sin(a)*.03, .28), (math.cos(a)*.06, math.sin(a)*.06+.05, .40), (math.cos(a)*.10, math.sin(a)*.10+.14, .43)], [.018, .016, .004], 'granate', seg=6, parent=h) for a in (.6, 1.6, 2.6)]
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.235, 0, .67), g); tube([(0, 0, 0), (s*.060, -.025, -.115), (s*.060, -.120, -.160)], [.062, .058, .050], 'crema', seg=13, parent=b); ring(.060, .018, (s*.060, -.075, -.142), 'esmeralda', (1.1, 0, 0), seg=16, parent=b); ball(.060, (s*.060, -.150, -.165), 'ciruela', parent=b, sub=2)
        p = grp('pierna_'+k, (s*.105, 0, .29), g); tube([(0, 0, 0), (0, 0, -.13), (0, -.01, -.21)], [.080, .066, .070], 'crema', seg=13, parent=p); loft([(.090, 0), (.098, .025), (.078, .085)], 'ciruela', (0, -.025, -.29), sy=1.28, seg=20, parent=p)
        if s < 0: m = grp('filo', (s*.060, -.150, -.165), b, (.55, 0, 0)); cyl(.020, .20, (0, 0, -.12), 'cuero', seg=9, parent=m); box((.16, .05, .04), (0, 0, .07), 'oro', .012, parent=m); plate([(-.055, 0), (.050, 0), (.075, .18), (.030, .30), (.058, .42), (-.010, .56), (-.040, .36), (-.070, .20)], .026, (0, .013, .10), 'turquesa', ARR, m, .008); plate([(-.030, .02), (.022, .02), (.035, .17), (.005, .30), (-.030, .20)], .030, (0, .015, .12), 'crema', ARR, m, .004)
        else:
            q = grp('escudo', (s*.115, -.185, -.13), b, (0, 0, .50)); C = [(.175*math.copysign(abs(math.cos(t))**.6, math.cos(t)), .285*math.copysign(abs(math.sin(t))**.6, math.sin(t))) for t in [TAU*i/40 for i in range(40)]]; plate([(x*1.08, y*1.06) for x, y in C], .030, (0, .012, 0), 'oro', ARR, q, .010); plate(C, .040, (0, -.004, 0), 'turquesa', ARR, q, .014); [plate([(-.045, 0), (.045, 0), (0, .075*t)], .012, (x, -.040, t*.10), 'crema', ARR, q, 0) for t in (-1, 1) for x in (-.095, 0, .095)]; loft([(.066, 0), (.074, .015), (.040, .045), (0, .055)], 'oro', (0, -.040, 0), rot=ARR, seg=20, parent=q)
def escoria():
    """Resto de fundición: por fuera costra, por dentro lava. Se parte en dos."""
    g = grp('cuerpo'); blob(.300, (0, .01, .32), 'brasa', .10, 1.5, 3, (1.05, 1, .92), parent=g); rnd = random.Random(8); n = 34; ga = math.pi*(3-math.sqrt(5))
    for i in range(n):
        z = 1-2*(i+.5)/n; q = math.sqrt(1-z*z); d = Vector((q*math.cos(ga*i), q*math.sin(ga*i), z)); c = Vector((d.x*.292, d.y*.280+.01, .32+d.z*.268))
        if d.y < -.72 and abs(d.x) < .55 and d.z > -.2: continue
        rock(rnd.uniform(.078, .108), c, ('hollin', 'piedra_osc', 'hollin')[i % 3], i, (1.12, 1.12, .82), g, 8)
    h = grp('cabeza', (0, -.285, .36), g); mascara(h, (0, 0, 0), 1.05, 'yeso_osc', 'brasa_fuerte', m2='hollin')
    for k, s in (('d', -1), ('i', 1)): b = grp('brazo_'+k, (s*.300, -.02, .34), g); tube([(0, 0, 0), (s*.09, -.05, -.02), (s*.10, -.15, -.05)], [.050, .052, .055], 'brasa', seg=10, parent=b); [rock(r, q, 'hollin', i+40, (1.1, 1.1, 1), b, 8) for i, (q, r) in enumerate((((s*.03, -.01, .02), .075), ((s*.10, -.17, -.05), .092)))]; p = grp('pierna_'+k, (s*.135, 0, .13), g); rock(.115, (0, -.02, -.05), 'hollin', 21, (1.1, 1.25, .75), p, 8)

# ---------------------------------------------------------------- jefes
def tenaza():
    """Tenaza Vieja: cangreja de sal que se mudó a una tinaja robada."""
    g = grp('cuerpo'); g.scale = (1.06,)*3; loft(dens([(0, -.20), (.36, -.15), (.56, 0), (.44, .14), (0, .20)], 4), 'rosa', (0, -.08, .46), sx=1.0, sy=.80, seg=44, parent=g); loft(dens([(.30, .10), (.53, .02), (.50, .10), (.30, .19), (0, .22)], 4), 'abedul', (0, -.08, .46), sy=.80, seg=44, parent=g, rib=.04, ribn=13); rnd = random.Random(4)
    # la tinaja a cuestas, rota y con sal
    q = grp('casa', (0, .20, .58), g, (-.62, .12, 0)); P = dens([(.20, 0), (.42, .12), (.52, .36), (.46, .62), (.30, .80), (.27, .86), (.36, .92), (.28, .92)], 5); loft(P, 'turquesa', seg=48, parent=q); R = rad(P[:32]); franja(R, .27, .47, 'crema', q, seg=48); greca(R, .285, .15, 18, 'granate', q, out=.010); franja(R, .60, .66, 'mostaza', q, seg=48); grietas((.10, .66), R, 9, q, 3, 'hollin', 0, TAU, 1.6); [cubo((math.cos(a)*(R(z)+.01), math.sin(a)*(R(z)+.01), z), s, SAL[i % 4], q, rnd) for i, (a, z, s) in enumerate(((4.9, .16, .15), (5.2, .22, .11), (.3, .52, .16), (.55, .46, .10), (3.5, .50, .15), (3.2, .56, .10), (2.2, .24, .15), (1.4, .60, .14), (4.3, .58, .10)))]; [cubo((math.cos(a)*.20, math.sin(a)*.20, .90), .13, SAL[i % 3], q, rnd) for i, a in enumerate((.4, 1.8, 3.1, 4.4))]
    h = grp('cabeza', (0, -.515, .50), g); mascara(h, (0, 0, 0), 1.30, 'yeso', 'luz_azul', m2='indigo')
    for s in (-1, 1): tube([(s*.12, .06, .13), (s*.17, .0, .28), (s*.19, -.05, .38)], [.034, .028, .026], 'rosa', seg=9, parent=h); ball(.066, (s*.19, -.06, .42), 'abedul', parent=h, sub=2); ball(.046, (s*.19, -.095, .425), 'luz_azul', parent=h, sub=2); ball(.022, (s*.19, -.135, .425), 'negro', parent=h, sub=2)
    for k, s in (('d', -1), ('i', 1)):
        G_ = 1.18 if s < 0 else .86; b = grp('brazo_'+k, (s*.46, -.22, .50), g); tube([(0, 0, 0), (s*.20, -.10, .05), (s*.24, -.28, .10)], [.085, .085, .080], 'rosa', seg=12, parent=b); [spike((s*(.12+.08*i), -.05-.07*i, .09), (s*(.18+.10*i), -.03-.07*i, .22), .034, 'abedul', b, 5) for i in range(2)]
        c = grp('pinza', (s*.23, -.40, .13), b, (.15, 0, -s*.25)); c.scale = (G_,)*3; ball(.185, (0, .0, 0), 'rosa', (1, 1.15, .82), parent=c); [ball(.030, (math.cos(a)*.12, math.sin(a)*.13, .125), 'rosa_claro', parent=c, sub=2) for a in (.5, 1.7, 2.9, 4.2)]
        tube([(s*.09, -.12, .0), (s*.17, -.31, .03), (s*.06, -.50, .02)], [.105, .088, .012], 'rosa', seg=10, parent=c); tube([(-s*.09, -.12, .0), (-s*.15, -.27, .04), (-s*.02, -.42, .04)], [.078, .062, .010], 'abedul', seg=10, parent=c); [spike((s*(.105-.02*i), -.24-.075*i, .02), (s*(.045-.015*i), -.25-.075*i, .03), .026, 'hueso', c, 5) for i in range(3)]
    for n, sx, y in (('dd', -1, -.20), ('di', 1, -.20), ('td', -1, .12), ('ti', 1, .12)):
        p = grp('pata_'+n, (sx*.40, y, .44), g); [tube([(0, dy, 0), (sx*.24, dy*1.7, .12), (sx*.42, dy*2.4, -.12), (sx*.46, dy*2.7, -.42)], [.060, .052, .040, .010], ('rosa', 'ceibo_osc')[i], seg=8, parent=p) for i, dy in enumerate((-.05, .09))]
def carbonero():
    """El Carbonero: carga un horno encendido y no deja que nada vuelva a brotar."""
    g = grp('cuerpo'); g.scale = (1.38,)*3; P = dens([(.27, 0), (.30, .03), (.255, .22), (.245, .40), (.255, .52), (.19, .62), (.10, .66)], 4); loft(P, 'pelo', (0, 0, .15), seg=40, parent=g, sy=.90); R = rad(P); loft(dens([(.262, .02), (.310, .04), (.268, .22), (.250, .36)], 3), 'cuero', (0, -.012, .15), seg=36, sy=.90, parent=g); ring(.262, .026, (0, 0, .53), 'cobre', seg=34, sy=.90, parent=g); [ball(.030, (x, -.225+abs(x)*.25, .65), 'cobre', parent=g, sub=2) for x in (-.10, .10)]
    # horno a la espalda
    q = grp('horno', (0, .30, .40), g); H = dens([(.20, 0), (.27, .10), (.27, .30), (.19, .47), (.10, .54)], 4); loft(H, 'barro_osc', seg=36, parent=q); [ring(rad(H)(z)+.004, .016, (0, 0, z), 'cobre', seg=34, parent=q) for z in (.08, .36)]; loft(dens([(.10, .50), (.11, .62), (.085, .72), (.12, .78), (.10, .78)], 3), 'hollin', seg=22, parent=q); flame((0, 0, .76), .105, q); grietas((.06, .46), rad(H), 12, q, 3, 'brasa', 0, TAU, 1.4); [(ball(.050, (s*.262, .02, .20), 'brasa_fuerte', (.5, 1, 1), parent=q, sub=2), ring(.055, .014, (s*.268, .02, .20), 'cobre', (0, math.pi/2, 0), seg=16, parent=q)) for s in (-1, 1)]; [box((.05, .40, .035), (s*.15, -.22, .34), 'cuero', .008, parent=q) for s in (-1, 1)]
    h = grp('cabeza', (0, -.05, .93), g); ball(.165, (0, .02, 0), 'hollin', parent=h); mascara(h, (0, -.115, .0), 1.12, 'yeso_osc', 'brasa', m2='hollin'); loft([(.300, 0), (.312, .012), (.295, .030), (.180, .050), (.165, .14), (.135, .22), (.10, .24), (0, .245)], 'pelo', (0, .02, .105), rot=(-.10, 0, 0), seg=36, parent=h); ring(.175, .020, (0, .025, .175), 'brasa', (-.10, 0, 0), seg=30, parent=h); [blob(r, (x, y, z), 'pelo_gris', .22, seed=i, sub=2, parent=h) for i, (x, y, z, r) in enumerate(((0, -.150, -.185, .085), (-.085, -.120, -.145, .066), (.085, -.120, -.145, .066), (-.03, -.150, -.275, .060), (.035, -.145, -.265, .058), (0, -.135, -.345, .038)))]
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.255, 0, .69), g); ball(.118, (0, 0, 0), 'pelo', parent=b); tube([(s*.02, 0, -.04), (s*.105, -.040, -.170), (s*.095, -.150, -.225)], [.086, .078, .072], 'pelo', seg=14, parent=b); ring(.078, .022, (s*.098, -.105, -.205), 'cuero', (1.0, 0, 0), seg=18, parent=b); ball(.080, (s*.095, -.190, -.235), 'hollin', parent=b)
        p = grp('pierna_'+k, (s*.120, 0, .24), g); tube([(0, 0, 0), (0, 0, -.15)], [.096, .090], 'hollin', seg=13, parent=p, n=2); ball(.104, (0, -.045, -.180), 'madera_osc', (.95, 1.40, .60), parent=p)
        if s < 0:
            m = grp('pala', (s*.095, -.190, -.235), b, (.20, 0, 0)); cyl(.022, 1.02, (0, 0, -.32), 'madera_osc', seg=10, parent=m); sheet(lambda u, v: Vector(((v-.5)*.30*(1-.22*u**3), -.035-.07*math.sin(math.pi*v)+.03, .66+.36*u)), 7, 8, 'hierro', parent=m, thick=.022); [rock(r, (x, -.070, z), ('hollin', 'brasa')[i % 2], i, parent=m, cuts=7) for i, (x, z, r) in enumerate(((-.06, .74, .060), (.05, .76, .064), (0, .84, .062), (-.065, .87, .046), (.06, .89, .050)))]
        else: q = grp('farol', (s*.095, -.215, -.33), b); cyl(.010, .10, (0, 0, -.02), 'cobre', seg=6, parent=q); loft([(.055, 0), (.065, .02), (.02, .06)], 'cobre', (0, 0, -.05), seg=12, parent=q); ball(.062, (0, 0, -.095), 'brasa_fuerte', parent=q, sub=2); cyl(.060, .02, (0, 0, -.175), 'cobre', seg=12, parent=q)
def grieta_madre():
    """La Grieta Madre: la primera sequía, con cara de máscara y brazos de raíz."""
    g = grp('cuerpo'); rnd = random.Random(9); loft([(.56, 0), (.60, .03), (.42, .10)], 'barro_osc', seg=40, rib=.10, ribn=11, parent=g); cyl(.44, .02, (0, 0, .095), 'brasa', seg=32, parent=g); [rock(rnd.uniform(.09, .16), (math.cos(a)*.52, math.sin(a)*.50, .07), ('barro_osc', 'barro', 'hollin')[i % 3], i, (1.1, 1.1, .9), g) for i, a in enumerate([TAU*k/15 for k in range(15)])]
    for i in range(13):      # cuello de raíces trenzadas
        a = TAU*i/13; P = [Vector((math.cos(a+t*1.5)*(.36-.13*math.sin(t*2.2)), math.sin(a+t*1.5)*(.34-.12*math.sin(t*2.2))+.04*t, .04+1.05*t)) for t in (0, .25, .5, .75, 1)]; tube(P, [.075, .066, .060, .060, .050], ('madera_osc', 'hollin', 'madera')[i % 3], seg=8, parent=g); espinas(P, .062, 4, 'hueso', .075, g, i, .015, -.6)
    ball(.20, (0, .02, .55), 'brasa', (1, 1, 1.9), parent=g); h = grp('cabeza', (0, -.04, 1.42), g); blob(.42, (0, .12, .02), 'barro_osc', .10, seed=3, scale=(1, .82, 1.05), parent=h); m = mascara(h, (0, -.190, -.02), 2.95, 'yeso', 'brasa', m2='granate')
    for P in (((-.24, -.36, .34), (-.17, -.40, .20), (-.23, -.41, .08), (-.17, -.41, -.04)), ((.29, -.33, .22), (.23, -.39, .10), (.30, -.36, -.02)), ((.02, -.42, .46), (.06, -.425, .32), (0, -.425, .24)), ((-.10, -.40, -.20), (-.16, -.37, -.32), (-.10, -.34, -.42)), ((.12, -.40, -.18), (.20, -.35, -.30))): tube(P, [.006]+[.017]*(len(P)-2)+[.005], 'brasa', seg=6, parent=h)
    for i in range(15):      # corona de ramas secas y pedazos de vasija
        a = math.pi*(-.10+1.20*i/14); b = Vector((math.cos(a)*.40, .06, math.sin(a)*.42+.06)); d = Vector((math.cos(a), .12+.10*(i % 2), math.sin(a)*1.05)).normalized(); L = (.46, .30, .38)[i % 3]; tube([b, b+d*L*.5+Vector((rnd.uniform(-.05, .05), 0, rnd.uniform(-.03, .05))), b+d*L], [.042, .028, .005], 'madera_osc', seg=7, parent=h)
        if i % 2: plate([(-.085, 0), (.075, -.02), (.095, .11), (.0, .17), (-.075, .10)], .030, b+d*.02+Vector((0, -.09, 0)), ('turquesa', 'mostaza', 'granate', 'indigo')[i//2 % 4], (math.pi/2, math.pi/2-a, 0), h, .008)
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.34, -.02, .84), g); P = [(0, 0, 0), (s*.34, -.04, .16), (s*.60, -.22, .02), (s*.60, -.46, -.20)]; [tube([Vector(q)+Vector((math.cos(j*2.1)*.045, math.sin(j*2.1)*.045, 0)) for q in P], [.080, .072, .064, .058], ('madera_osc', 'hollin', 'madera')[j], seg=8, parent=b) for j in range(3)]; espinas(P, .095, 15, 'hueso', .085, b, 5, .016, -.6); [tube([(s*.60, -.45, -.20), (s*.60+x, -.62, -.18), (s*.60+x*1.6, -.76, -.36)], [.050, .042, .006], 'hueso' if i % 2 else 'madera_osc', seg=7, parent=b) for i, x in enumerate((-.12, -.04, .05, .13))]; ball(.055, (s*.36, -.10, .16), 'brasa_fuerte', parent=b, sub=2)
    for x, y, z, s, r in ((-.42, -.38, .26, .62, .4), (.44, -.34, .22, .56, -.4), (.02, -.55, .17, .50, 0)): mascara(g, (x, y, z), s, 'yeso_osc', 'brasa_fuerte', (-.25, 0, r), m2='hollin')

# ---------------------------------------------------------------- animales y barco
def carpincho():
    C = [(0, .26, .27), (0, .02, .30), (0, -.20, .31)]; g, h = bestia(C, [.150, .185, .150], 'madera', .17, .046, 'madera_osc', (0, -.30, .40), .10); tube([(0, .06, -.02), (0, -.06, .0), (0, -.17, -.01), (0, -.215, -.015)], [(.105, .115), (.112, .112), (.095, .096), (.080, .080)], 'madera', seg=18, parent=h, p=2.6); ball(.040, (0, -.250, .022), 'madera_osc', (1.35, .5, .9), parent=h, sub=2); [ball(.012, (s*.026, -.268, .030), 'hollin', parent=h, sub=1) for s in (-1, 1)]; tube([(-.040, -.222, -.050), (0, -.246, -.052), (.040, -.222, -.050)], [.004, .006, .004], 'hollin', seg=5, parent=h); ojos(h, .088, -.098, .066, .019, 1.0); [ball(.034, (s*.082, .035, .108), 'madera_osc', (.6, 1, 1), parent=h, sub=2) for s in (-1, 1)]; rnd = random.Random(1)
    for i in range(90): a = rnd.uniform(-.2, math.pi+.2); y = rnd.uniform(-.17, .22); r = .168-.45*(y-.02)**2; c = Vector((math.cos(a)*r, y, .30+math.sin(a)*r)); spike(c, c+Vector((math.cos(a)*.004, .050, math.sin(a)*.002)), .009, ('madera_osc', 'cuero', 'madera_osc')[i % 3], g, 4)
    ball(.052, (0, -.02, .170), 'naranja', parent=h, sub=2); [pluma((0, -.02, .215), (s, 0, .4), .055, .030, 'hoja', h, (0, .2, 1)) for s in (-1, 1)]
def gato():
    C = [(0, .20, .23), (0, .02, .245), (0, -.14, .26)]; g, h = bestia(C, [.085, .098, .092], 'naranja', .17, .028, 'crema', (0, -.21, .37), .055); ball(.105, (0, 0, 0), 'naranja', (1.08, .95, .92), parent=h); ball(.045, (0, -.088, -.028), 'crema', (1.3, .8, .85), parent=h, sub=2); ball(.012, (0, -.127, -.012), 'rosa', parent=h, sub=1); ojos(h, .046, -.086, .018, .018, .35); [plate([(-.036, 0), (.036, 0), (0, .075)], .020, (s*.060, .0, .065), 'naranja', (math.pi/2+.1, s*.22, 0), h, .006) for s in (-1, 1)]; [tube([(s*.035, -.105, -.028+.012*i), (s*.105, -.115, -.030+.022*i)], [.003, .002], 'crema', seg=4, n=1, parent=h) for s in (-1, 1) for i in (-1, 0, 1)]
    [tube([(math.cos(a)*r, y, .245+math.sin(a)*r) for a in (.35, .9, 1.57, 2.24, 2.8)], [.008, .013, .014, .013, .008], 'barro_osc', seg=5, parent=g) for y, r in ((.15, .093), (.06, .099), (-.03, .098))]; ring(.080, .014, (0, .035, -.075), 'turquesa', (.9, 0, 0), seg=18, parent=h); ball(.016, (0, -.045, -.105), 'oro', parent=h, sub=2); c = grp('cola', (0, .27, .27), g); tube([(0, 0, 0), (0, .10, .05), (.02, .14, .17), (.0, .11, .29)], [.026, .026, .025, .016], 'naranja', seg=9, parent=c); ball(.022, (0, .108, .295), 'crema', (1, 1, 1.4), parent=c, sub=2)
def pato():
    g = grp('cuerpo'); loft(dens([(0, -.02), (.12, .0), (.155, .07), (.13, .14), (0, .17)], 3), 'lana', (0, .02, .04), sy=1.35, seg=26, parent=g); [pluma((s*.125, -.06, .13), (s*.12, 1, .12), .25, .13, 'crema', g, (s, 0, .4), 0, 'yeso_osc') for s in (-1, 1)]; pluma((0, .18, .13), (0, .8, .7), .13, .12, 'lana', g, (0, -1, 1)); h = grp('cabeza', (0, -.14, .20), g); tube([(0, .03, -.05), (0, -.01, .03), (0, -.01, .10)], [.062, .050, .055], 'esmeralda', seg=14, parent=h); ball(.074, (0, -.015, .125), 'esmeralda', parent=h); ring(.052, .010, (0, .005, .005), 'crema', (-.2, 0, 0), seg=16, parent=h); loft([(.040, 0), (.036, .05), (.044, .10), (.026, .125), (0, .13)], 'mostaza', (0, -.070, .110), rot=(math.pi/2+.10, 0, 0), sy=.42, seg=16, parent=h); ojos(h, .046, -.052, .145, .013, .7); [ring(r, .006, (0, .02, .012), 'espuma', seg=30, sy=1.3, parent=g) for r in (.17, .23)]
def velero():
    """Barco de mercaderes que da vueltas a la isla."""
    g = grp('cuerpo'); g.scale = (1.5,)*3; hull = lambda u, v: Vector((.30*math.sin(math.pi*(.05+.90*u))**.62*math.cos(math.pi*(v-1)), -.80+1.55*u, .34-.33*math.sin(math.pi*v)**.8*math.sin(math.pi*(.07+.86*u))**.4+.16*abs(2*u-1)**2.6)); sheet(hull, 20, 12, ['madera', 'turquesa', 'crema'], parent=g, thick=.035, stripes=lambda i, j: 2 if j in (0, 11) else 1 if j in (1, 2, 9, 10) else 0); sheet(lambda u, v: Vector(((v-.5)*.52*math.sin(math.pi*(.07+.86*u))**.62, -.72+1.40*u, .24+.10*abs(2*u-1)**3)), 14, 4, 'madera_clara', parent=g, thick=.02)
    cyl(.026, 1.25, (0, .02, .22), 'madera_osc', seg=10, parent=g); tube([(-.02, -.50, .62), (0, .0, .64), (.02, .45, .60)], [.014]*3, 'madera_osc', seg=7, parent=g); tube([(0, -.30, 1.30), (0, .02, 1.34), (0, .30, 1.30)], [.012]*3, 'madera_osc', seg=7, parent=g)
    sheet(lambda u, v: Vector((.16*math.sin(math.pi*u)*math.sin(math.pi*(.15+.7*v)), (-.50+.95*v)*(1-.38*u)+.0, .62+.68*u)), 12, 10, ['crema', 'tela_roja'], parent=g, thick=.014, stripes=lambda i, j: 1 if j in (2, 3, 6, 7) else 0); sheet(lambda u, v: Vector((.06*math.sin(math.pi*u), -.98+.96*u*(1-v)+.44*v*1.0, .48+.76*v*(1-abs(2*u-1)*.0)*(u*.9+.1))), 8, 8, 'tela_mostaza', parent=g, thick=.012)
    tube([(0, -.72, .46), (0, -1.02, .56)], [.018, .010], 'madera_osc', seg=7, n=1, parent=g); tube([(0, -1.0, .56), (0, .02, 1.42)], [.004]*2, 'paja', seg=4, n=1, parent=g); tube([(0, .72, .46), (0, .02, 1.42)], [.004]*2, 'paja', seg=4, n=1, parent=g); sheet(lambda u, v: Vector((.02*math.sin(u*6), .02+.24*u, 1.50-.11*v*(1-u)-.03*u)), 7, 3, 'equipo', parent=g, thick=.010)
    vasija((-.09, .34, .26), .62, 'barro', 0, g, 'crema'); vasija((.09, .42, .26), .55, 'turquesa', 1, g); saco((.02, .18, .25), .62, g, 'tela_crema', 2); caja((-.06, -.24, .25), .52, g, .3); ball(.04, (0, .70, .56), 'brasa_fuerte', parent=g, sub=2); [ring(r, .008, (0, -.02, .012), 'espuma', seg=36, sx=.55, sy=1.0, parent=g) for r in (.62, .74)]

GENTE.update({k: (n, 1, f) for k, n, f in (('yesca', 'Yesca, aprendiza del horno', yesca), ('cantaro', 'Don Cántaro', cantaro), ('brisa', 'Brisa, arquera de la cumbre', brisa), ('grumo', 'Grumo', grumo))})
RESECOS.update({k: (n, 1, f) for k, n, f in (('salitroso', 'Salitroso', salitroso), ('garzon', 'Garzón', garzon), ('tizonero', 'Tizonero', tizonero), ('cuervo_hollin', 'Cuervo de hollín', cuervo_hollin), ('vidriado', 'Vidriado', vidriado), ('escoria', 'Escoria', escoria), ('tenaza', 'Tenaza Vieja (jefa)', tenaza), ('carbonero', 'El Carbonero (jefe)', carbonero), ('grieta_madre', 'La Grieta Madre (jefa)', grieta_madre))})
ANIMALES.update({k: (n, 1, f) for k, n, f in (('carpincho', 'Carpincho', carpincho), ('gato', 'Gato', gato), ('pato', 'Pato', pato), ('velero', 'Velero', velero))})
