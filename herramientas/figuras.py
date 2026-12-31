"""Personajes, enemigos y animales con articulaciones (grupos) para animarlos."""
from edificios import *
from dragones import SPECIES, build, crystal, flame, huevo

# ---------------------------------------------------------------- persona
def persona(piel='piel2', ropa='equipo', cinto='cuero', bota='madera_osc', manga=None, falda=False, s=1.0):
    g = grp('cuerpo'); g.scale = (s,)*3; manga = manga or ropa; G = {'g': g}
    for k, q in (('d', -1), ('i', 1)):
        p = G['p'+k] = grp('pierna_'+k, (q*.088, 0, .27), g); tube([(0, 0, 0), (q*.004, 0, -.13), (q*.004, -.01, -.21)], [.066, .056, .052], cinto if bota != 'piedra' else 'cuero', seg=12, parent=p); ball(.072, (q*.004, -.034, -.222), bota, (.92, 1.35, .74), parent=p)
        b = G['b'+k] = grp('brazo_'+k, (q*.150, 0, .475), g); tube([(0, 0, 0), (q*.068, -.030, -.085), (q*.070, -.115, -.120)], [.054, .046, .038], manga, parent=b, seg=12); ball(.046, (q*.070, -.145, -.120), piel, parent=b, sub=2)
    z0 = .10 if falda else .19; loft(dens([(.13, z0), (.20 if falda else .182, z0+.02), (.168, .31), (.145, .42), (.125, .51), (.06, .555)], 3), ropa, seg=32, parent=g, sy=.88); R = lambda z: .180-.055*(z-.21) if not falda else .20-.1*(z-.12)
    greca(R, z0+.025, .055, 14, 'crema', g, sy=.88, out=.004); ring(.166, .018, (0, 0, .315), cinto, parent=g, seg=28, sy=.88); ball(.034, (0, -.156, .315), 'cobre', parent=g, sub=2)
    h = G['h'] = grp('cabeza', (0, -.012, .665), g); ball(.172, (0, 0, 0), piel, (1, .95, .94), parent=h); ball(.034, (0, -.170, -.028), piel, (1.1, 1, .9), parent=h, sub=2)
    for q in (-1, 1): ball(.026, (q*.064, -.150, .014), 'negro', (1, .6, 1.4), parent=h, sub=2); ball(.0085, (q*.064-.007, -.168, .028), 'blanco', parent=h, sub=1); ball(.036, (q*.168, .005, -.012), piel, parent=h, sub=2); ball(.030, (q*.098, -.132, -.045), 'rosa', (1, .35, .7), parent=h, sub=2, rot=(0, 0, q*.6))
    return G
def casco_olla(h, m='barro', m2='crema', asa=True):
    q = grp('casco', (0, .015, .055), h, (-.24, 0, 0)); loft([(.170, 0), (.196, .004), (.194, .024), (.176, .035), (.172, .085), (.135, .145), (.06, .185), (.030, .195), (.045, .225), (.030, .250), (0, .255)], m, seg=32, parent=q); greca(lambda z: .1755-.10*(z-.04), .042, .038, 14, m2, q, out=.004)
    if asa: [ring(.030, .010, (s*.196, 0, .055), m, (math.pi/2, 0, 0), seg=12, parent=q) for s in (-1, 1)]
def pelo(h, m='pelo', kind=0):
    if kind == 0: loft([(.178, -.02), (.182, .03), (.165, .10), (.115, .155), (0, .185)], m, (0, .022, .012), rot=(-.32, 0, 0), seg=28, parent=h)
    elif kind == 1: pelo(h, m, 0); ball(.075, (0, .08, .185), m, parent=h); ring(.045, .014, (0, .062, .145), 'tela_roja', (-.5, 0, 0), seg=16, parent=h)
    else: pelo(h, m, 0); [([ball(.040-.003*i, (s*(.165+.012*i), -.015-.012*i, -.055-.055*i), m, parent=h, sub=2) for i in range(4)], ball(.020, (s*.212, -.06, -.265), 'tela_roja', parent=h, sub=2)) for s in (-1, 1)]
def escudo(b, m='mostaza', r=.17, m2='cobre', x=.115): q = grp('escudo', (x, -.150, -.10), b, (0, 0, .55)); loft([(r*1.0, -.01), (r*1.04, 0), (r, .02), (r*.6, .045), (r*.2, .055)], m, rot=ARR, seg=36, parent=q); ring(r*.98, .014, (0, -.005, 0), m2, ARR, parent=q, seg=36); greca_plana(q, r*.80, 12, 'crema', -.036); loft([(.050, 0), (.058, .012), (.03, .035), (0, .042)], m2, (0, -.048, 0), rot=ARR, seg=18, parent=q)
def greca_plana(g, r, n, m, y): [plate([(r*.72*math.sin(a-.17), r*.72*math.cos(a-.17)), (r*.72*math.sin(a+.17), r*.72*math.cos(a+.17)), (r*math.sin(a), r*math.cos(a))], .008, (0, y, 0), m, ARR, g, 0) for a in [TAU*i/n for i in range(n)]]
def en_mano(b, k=-1): return grp('mano', (k*.070, -.145, -.120), b)

def aldeano():
    G = persona('piel2', 'tela_crema', manga='tela_crema'); h = G['h']; pelo(h, 'pelo'); q = grp('sombrero', (0, .035, .095), h, (-.42, 0, 0)); loft([(.225, 0), (.235, .008), (.225, .018), (.125, .035), (.115, .10), (.07, .135), (0, .14)], 'paja', seg=32, parent=q, rib=.02, ribn=28); ring(.122, .012, (0, 0, .042), 'equipo', parent=q, seg=24)
    ring(.10, .034, (0, -.01, .525), 'equipo', parent=G['g'], seg=24, sy=.95); m = en_mano(G['bd']); cyl(.015, .82, (0, 0, -.36), 'madera_clara', seg=8, parent=m); box((.04, .17, .035), (0, -.055, .42), 'hierro', .008, parent=m); box((.10, .025, .10), (0, -.135, .345), 'hierro', .008, parent=m)
def aldeana():
    G = persona('piel1', 'tela_mostaza', falda=True, manga='tela_crema'); pelo(G['h'], 'pelo', 2); q = grp('panuelo', (0, .02, .03), G['h'], (-.35, 0, 0)); loft([(.186, 0), (.190, .03), (.172, .10), (.115, .16), (0, .19)], 'equipo', seg=30, parent=q); greca(lambda z: .188-.05*z, .012, .04, 14, 'crema', q, out=.004)
    q = grp('canasta', (0, -.235, .345), G['g']); loft(dens([(.08, 0), (.115, .05), (.12, .10), (.105, .10)], 3), 'paja', seg=24, parent=q, rib=.04, ribn=20); [ball(.036, (math.cos(a)*.052, math.sin(a)*.052, .108), m, parent=q, sub=2) for a, m in ((0, 'naranja'), (1.6, 'fruta_roja'), (3.1, 'naranja'), (4.7, 'hoja_clara'))]; [setattr(G[k], 'rotation_euler', (-.35, 0, s*.55)) for k, s in (('bd', 1), ('bi', -1))]
def lancero(): G = persona('piel3'); casco_olla(G['h']); m = en_mano(G['bd']); cyl(.015, .98, (0, 0, -.40), 'madera_clara', seg=8, parent=m); loft([(.018, 0), (.046, .04), (.028, .12), (0, .20)], 'acero', (0, 0, .56), sy=.38, seg=12, parent=m, smooth=False); ring(.022, .010, (0, 0, .56), 'tela_roja', parent=m, seg=12); escudo(G['bi'])
def arquera():
    G = persona('piel1', 'tela_verde', manga='tela_crema'); pelo(G['h'], 'pelo_rojo', 1); ring(.176, .017, (0, .004, .062), 'equipo', (-.18, 0, 0), parent=G['h'], seg=30); sheet(lambda u, v: Vector((.165+.03*u, .03+.10*u, .08+.20*u+(v-.5)*.055*math.sin(math.pi*min(1, u+.15)))), 6, 3, 'tela_roja', parent=G['h'], thick=.008)
    m = en_mano(G['bi'], 1); P = [(0, -.02, -.25), (0, -.10, -.17), (0, -.045, .04), (0, -.10, .25), (0, -.02, .33)]; tube(P, [.008, .016, .020, .016, .008], 'madera', seg=8, parent=m); tube([P[0], P[-1]], [.004, .004], 'crema', seg=4, n=1, parent=m); ring(.022, .012, (0, -.045, 0), 'cobre', parent=m, seg=10)
    q = grp('carcaj', (.05, .165, .30), G['g'], (.0, .35, 0)); cyl(.055, .26, (0, 0, 0), 'cuero', seg=14, parent=q); [(cyl(.006, .14, (x, y, .20), 'madera_clara', seg=5, parent=q), ball(.018, (x, y, .345), m_, (.4, 1, 1.7), parent=q, sub=1)) for x, y, m_ in ((-.02, -.02, 'tela_roja'), (.02, 0, 'tela_crema'), (0, .025, 'tela_roja'), (-.028, .015, 'tela_crema'))]
def espadachina():
    G = persona('piel2', 'equipo'); pelo(G['h'], 'pelo', 1); ring(.178, .020, (0, .004, .058), 'cobre', (-.18, 0, 0), parent=G['h'], seg=30); loft(dens([(.150, .345), (.166, .38), (.152, .47), (.10, .535)], 3), 'cobre', seg=30, sy=.92, parent=G['g']); [ball(.070, (s*.165, 0, .49), 'cobre', (1, 1, .72), parent=G['g']) for s in (-1, 1)]
    m = grp('espada', (0, 0, 0), en_mano(G['bd']), (.55, 0, 0)); plate([(-.030, 0), (.030, 0), (.040, .30), (0, .40), (-.030, .32)], .016, (0, .008, .05), 'acero', ARR, m, .005); box((.13, .035, .028), (0, 0, .030), 'oro', .008, parent=m); cyl(.017, .10, (0, 0, -.06), 'cuero', seg=8, parent=m); escudo(G['bi'], 'turquesa', .15); q = grp('perilla', (.115, -.150, -.10), G['bi'], (0, 0, .55)); loft([(.02, 0), (.045, .03), (.035, .055), (0, .065)], 'cobre', (0, -.07, 0), rot=ARR, seg=16, parent=q)
def ollero():
    G = persona('piel3', 'tela_ciruela', manga='tela_crema', bota='cuero'); h = G['h']; [ball(.034, (s*.050, -.168, -.062), 'pelo_gris', (1.5, .7, .62), (0, s*.35, 0), h, 2) for s in (-1, 1)]; ring(.176, .013, (0, .004, .075), 'cuero', (-.12, 0, 0), parent=h, seg=30); [(ring(.040, .013, (s*.052, -.150, .098), 'cobre', (math.pi/2-.35, 0, s*.25), parent=h, seg=18), cyl(.036, .008, (s*.052, -.148, .098), 'luz_azul', rot=(math.pi/2-.35, 0, s*.25), seg=16, parent=h)) for s in (-1, 1)]
    q = grp('mochila', (0, .20, .36), G['g']); box((.26, .13, .25), (0, 0, -.13), 'madera', .02, parent=q); [olla_bomba((x, 0, .10), .46, q) for x in (-.070, .070)]; box((.045, .30, .03), (-.10, -.14, .10), 'cuero', .008, parent=q); box((.045, .30, .03), (.10, -.14, .10), 'cuero', .008, parent=q); m = en_mano(G['bd']); olla_bomba((0, -.05, .0), .74, m).name = 'proyectil'; loft(dens([(.145, .22), (.18, .235), (.17, .31)], 3), 'cuero', parent=G['g'], seg=26, sy=.9)
def maga():
    G = persona('piel4', 'tela_ciruela', falda=True); h = G['h']; pelo(h, 'pelo_gris'); q = grp('tocado', (0, .03, .085), h, (-.34, 0, 0)); loft([(.165, 0), (.178, .012), (.165, .035), (.10, .13), (.062, .25), (.050, .30), (.082, .345), (.075, .355), (.045, .33)], 'turquesa', seg=30, parent=q); franja(lambda z: .172-.7*(z-.02), .035, .085, 'mostaza', q, seg=30); cyl(.052, .01, (0, 0, .335), 'luz_lila', seg=16, parent=q); [blob(r, (x, 0, z), 'jaca_claro', .2, seed=i, parent=q, sub=2) for i, (x, z, r) in enumerate(((0, .385, .036), (.03, .445, .030), (.01, .50, .022)))]
    m = en_mano(G['bd']); cyl(.015, .84, (0, 0, -.38), 'madera_osc', seg=8, parent=m); tube([(0, 0, .45), (0, -.04, .52), (0, -.11, .52), (0, -.13, .46)], [.014]*4, 'cobre', seg=7, parent=m); c = grp('incensario', (0, -.13, .40), m); ball(.058, (0, 0, 0), 'cobre', parent=c); [ball(.016, (math.cos(a)*.054, math.sin(a)*.054, .0), 'luz_lila', parent=c, sub=2) for a in [TAU*i/7 for i in range(7)]]; [blob(.030-.004*i, (.01*i, -.0, .085+.055*i), 'jaca_claro', .2, seed=i, sub=2, parent=c) for i in range(3)]
def curandera():
    G = persona('piel3', 'tela_crema', falda=True, manga='tela_crema'); pelo(G['h'], 'pelo_gris', 1); loft(dens([(.215, .34), (.225, .37), (.17, .46), (.10, .545)], 3), 'tela_verde', seg=30, sy=.90, parent=G['g']); greca(lambda z: .226-.55*(z-.37), .372, .05, 16, 'crema', G['g'], sy=.90, out=.004); [leafball(.045, (s*.12, -.07, .13), V_, 12, .042, 2, parent=G['h']) for s in (-1, 1)]; [ball(.020, (s*.12, -.115, .14), 'rosa', parent=G['h'], sub=2) for s in (-1, 1)]
    m = en_mano(G['bd']); tube([(0, 0, -.38), (.01, 0, .05), (-.01, 0, .42)], [.016, .015, .017], 'madera', seg=8, parent=m); leafball(.095, (-.01, 0, .50), V_, 44, .055, 4, parent=m); ball(.050, (-.01, -.075, .52), 'luz_verde', parent=m); q = grp('bolso', (.17, -.02, .26), G['g']); ball(.072, (0, 0, 0), 'cuero', (.7, 1, 1), parent=q); leafball(.045, (0, 0, .070), V_, 14, .04, 5, parent=q)
V_ = ('hoja_osc', 'hoja', 'hoja_clara')

# ---------------------------------------------------------------- cuadrúpedos
def patas(g, x, yd, yt, z, r, m, pie, L=None, sep=.0):
    for n, sx, y in (('dd', -1, yd), ('di', 1, yd), ('td', -1, yt), ('ti', 1, yt)):
        p = grp('pata_'+n, (sx*x, y, z), g); tube([(0, 0, .02), (sx*sep, .012, -z*.5), (sx*sep, 0, -z+.045)], [r*1.35, r, r*.92], m, seg=10, parent=p); loft([(r*1.05, 0), (r*1.12, .02), (r*.95, .055)], pie, (sx*sep, -.010, -z), seg=14, sy=1.15, parent=p)
def ojos(h, x, y, z, r, yaw=.5, m='negro'):
    for s in (-1, 1): ball(r, (s*x, y, z), m, (.8, .6, 1.2), (0, 0, s*yaw), h, 2); ball(r*.33, (s*x-.2*r, y-r*.55, z+r*.45), 'blanco', parent=h, sub=1)
def armadillo_(g0=None):
    g = grp('cuerpo', (0, 0, 0), g0); loft(dens([(0, -.40), (.12, -.36), (.23, -.20), (.27, 0), (.24, .20), (.14, .36), (0, .42)], 3), 'cuero', (0, 0, .33), rot=(-math.pi/2, 0, 0), sy=.80, seg=28, parent=g)
    n = 9
    for i in range(n): u = (i+.5)/n; y = -.30+.62*u; r = .30*math.sin(math.pi*(.14+.74*u))**.6; q = grp('placa', (0, y, .335), g, (.30*(u-.45), 0, 0)); a0 = -.10; sheet(lambda a, v: Vector((math.cos(a0+(math.pi-2*a0)*a)*(r+.018*v), -.052+.105*v, math.sin(a0+(math.pi-2*a0)*a)*(r*.88+.018*v))), 22, 2, [('barro', 'barro_claro')[i % 2], 'mostaza'], parent=q, thick=.022, stripes=(lambda a, j: 1 if a % 5 == 2 and j == 1 else 0) if i % 2 == 0 else None)
    patas(g, .17, -.20, .20, .24, .050, 'cuero', 'madera_osc'); h = grp('cabeza', (0, -.36, .35), g); tube([(0, .08, .02), (0, -.06, .03), (0, -.20, -.03), (0, -.30, -.07)], [.10, .115, .075, .040], 'barro_claro', seg=16, parent=h); ball(.024, (0, -.325, -.072), 'negro', parent=h, sub=2); ojos(h, .076, -.115, .055, .024, .9); [loft([(.0, 0), (.040, .04), (.035, .10), (0, .15)], 'cuero', (s*.065, .03, .10), sy=.45, rot=(-.35, s*.30, 0), seg=12, parent=h) for s in (-1, 1)]; sheet(lambda a, v: Vector((math.cos(math.pi*a)*.105, -.09+.13*v, .05+math.sin(math.pi*a)*.085)), 12, 2, 'barro', parent=h, thick=.02)
    c = grp('cola', (0, .40, .30), g); tube([(0, 0, 0), (0, .16, -.06), (.03, .32, -.12), (.08, .44, -.13)], [.075, .055, .035, .012], 'barro', seg=12, parent=c); [ring(.066-.014*i, .010, (.004*i*i, .06+.09*i, -.020-.034*i), 'barro_claro', (math.pi/2+.35, 0, 0), seg=16, parent=c) for i in range(4)]; return g
def armadillo(): armadillo_()
def jinete():
    g = armadillo_(); g.scale = (1.15,)*3; box((.26, .26, .05), (0, -.01, .60), 'equipo', .02, parent=g); [sheet(lambda u, v: Vector((s*(.12+.17*math.sin(u*1.5)), -.13+.24*v, .635-.30*u*u-.02)), 6, 4, ['equipo', 'mostaza'], parent=g, thick=.014, stripes=lambda i, j: 1 if i == 5 else 0) for s in (-1, 1)]
    r = root(); G = persona('piel1', 'tela_roja'); G['g'].name = 'jinete'; G['g'].parent = g; G['g'].location = (0, 0, .50); G['g'].scale = (.84,)*3; [setattr(G[k], 'rotation_euler', (-.55, s*-.75, 0)) for k, s in (('pd', -1), ('pi', 1))]; [setattr(G[k], 'name', 'fija_'+k) for k in ('pd', 'pi')]; casco_olla(G['h'], 'cobre', 'mostaza', False); m = grp('lanza', (0, 0, 0), en_mano(G['bd']), (.95, 0, 0)); cyl(.016, 1.10, (0, 0, -.42), 'madera_clara', seg=8, parent=m); loft([(.05, 0), (.055, .02), (.012, .17), (0, .18)], 'acero', (0, 0, .67), seg=12, parent=m); sheet(lambda u, v: Vector((0, .02+.22*u, .62-.13*v*(1-u)+.02*math.sin(u*6)-.045*u)), 8, 3, 'mostaza', parent=m, thick=.010); escudo(G['bi'], 'indigo', .14); tube([(-.02, -.18, .40), (-.03, -.42, .12), (-.02, -.50, .05)], [.008]*3, 'cuero', seg=5, parent=G['g'])
def cucharon_u(): g, W, b = catapulta(); g.name = 'cuerpo'; b.name = 'cuchara'; next(c for c in b.children if c.name.startswith('olla')).name = 'proyectil'; [setattr(w, 'name', f'rueda_{i}') for i, w in enumerate(W)]
def golem():
    g = grp('cuerpo'); P = dens([(.17, 0), (.29, .10), (.33, .28), (.27, .46), (.17, .54), (.20, .58), (.15, .58)], 4); loft(P, 'barro', (0, 0, .24), seg=40, parent=g, sy=.92); R = rad(P[:22]); franja(R, .30, .38, 'yeso', g, (0, 0, .24), seg=40, sy=.92); greca(R, .31, .06, 18, 'barro_osc', g, (0, 0, .24), sy=.92, out=.008); q = grp('boca', (0, -.292, .345), g, (.06, 0, 0)); plate(arco(.24, .20), .03, (0, .03, -.03), 'cobre', ARR, q, .01); plate(arco(.17, .145), .012, (0, -.004, -.012), 'brasa', ARR, q, .003); [cyl(.009, .125, (x, -.022, -.010), 'cobre', parent=q, seg=6) for x in (-.045, 0, .045)]
    h = grp('cabeza', (0, -.02, .86), g); loft(dens([(.13, 0), (.185, .06), (.175, .16), (.12, .22)], 3), 'barro_claro', seg=30, parent=h, sy=.95); [ball(.032, (s*.070, -.160, .10), 'brasa_fuerte', (1, .5, 1.1), parent=h, sub=2) for s in (-1, 1)]; box((.23, .05, .035), (0, -.160, .145), 'barro_osc', .01, parent=h); tapa(.17, .20, 'turquesa', p=2, tiers=2, h=.12, ribn=14, seg=48, parent=h)
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.30, 0, .66), g); ball(.125, (0, 0, 0), 'turquesa', (1, 1, .9), parent=b); tube([(s*.02, 0, -.03), (s*.10, -.02, -.20), (s*.09, -.06, -.36)], [.082, .092, .115], 'barro', seg=16, parent=b); ring(.105, .018, (s*.095, -.045, -.29), 'cobre', (.18, 0, 0), parent=b, seg=22); ball(.128, (s*.09, -.075, -.42), 'barro_claro', (1, 1.05, .92), parent=b); [ball(.044, (s*.09+x, -.185, -.44), 'barro_claro', parent=b, sub=2) for x in (-.07, 0, .07)]
        p = grp('pierna_'+k, (s*.145, 0, .27), g); tube([(0, 0, 0), (0, 0, -.12), (0, -.01, -.18)], [.105, .10, .11], 'barro_osc', seg=14, parent=p); loft([(.13, 0), (.14, .03), (.115, .10)], 'barro', (0, -.025, -.27), sy=1.2, seg=22, parent=p)

# ---------------------------------------------------------------- los Resecos (enemigos): máscaras de barro agrietado
def mascara(h, loc, s=1.0, m='yeso', ojo='brasa', rot=(0, 0, 0), cuernos=False, m2='granate'):
    q = grp('mascara', loc, h, rot); q.scale = (s,)*3; P = [(.135*math.sin(t)*(1 if math.cos(t) > 0 else 1-.42*abs(math.cos(t))**1.5), .02+.165*math.cos(t)) for t in [TAU*i/40 for i in range(40)]]; bm = bmesh.new(); n = 5; rings = []
    for k in range(n+1): f = math.cos(math.pi/2*k/n*.92); d = -.075*math.sin(math.pi/2*k/n*.92); rings.append([bm.verts.new((x*f, d, z*f+.01*(1-f))) for x, z in P])
    for a, b in zip(rings, rings[1:]): [bm.faces.new((a[i], a[(i+1) % 40], b[(i+1) % 40], b[i])) for i in range(40)]
    bm.faces.new(rings[-1]); bm.faces.new(rings[0][::-1]); link(bm, m, parent=q)
    for s_ in (-1, 1): plate([(-.036, -.006), (.004, -.022), (.036, .012), (.030, .026), (-.030, .016)] if s_ < 0 else [(.036, -.006), (.030, .016), (-.030, .026), (-.036, .012), (-.004, -.022)], .012, (-s_*-.052, -.060, .045), ojo, ARR, q, 0); plate([(-.012, 0), (.012, 0), (0, -.050)], .010, (s_*.056, -.062, .018), m2, ARR, q, 0)
    [box((.012, .02, .030), (x, -.066, -.078+abs(x)*.25), 'hollin', .002, parent=q) for x in (-.036, -.012, .012, .036)]; tube([(.03, -.074, .165), (.045, -.080, .125), (.022, -.084, .098), (.036, -.084, .075)], [.003, .006, .005, .002], 'hollin', seg=5, parent=q); tube([(-.09, -.052, -.02), (-.066, -.066, -.045), (-.078, -.060, -.075)], [.003, .005, .002], 'hollin', seg=5, parent=q); plate([(-.022, .10), (.022, .10), (0, .150)], .008, (0, -.076, 0), m2, ARR, q, 0)
    return q
def espinas(P, r, n, m='hueso', L=.06, parent=None, seed=0, rr=.012, zmin=-.3):
    rnd = random.Random(seed); C = spline(P, 8)
    for i in range(n):
        j = rnd.randrange(1, len(C)-1); t = (C[j+1]-C[j-1]).normalized(); d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(zmin, 1))); d = (d-t*d.dot(t)).normalized(); q = r(j/(len(C)-1)) if callable(r) else r; spike(C[j]+d*q*.9, C[j]+d*(q+L), rr, m, parent, seg=5)
def cardoncho():
    g = grp('cuerpo'); B = [(0, 0, .16), (0, 0, .40), (0, 0, .72), (0, 0, .92)]; tube(B, [.17, .195, .185, .14], 'cactus', seg=20, n=6, parent=g); espinas(B, .185, 46, L=.045, parent=g, rr=.008); [tube([(math.cos(a)*.17, math.sin(a)*.17, .20), (math.cos(a)*.198, math.sin(a)*.198, .45), (math.cos(a)*.185, math.sin(a)*.185, .75), (math.cos(a)*.10, math.sin(a)*.10, .97)], [.010, .016, .015, .008], 'cactus_osc', seg=5, parent=g) for a in [TAU*i/10 for i in range(10)]]
    [ball(.034, (math.cos(a)*.05, math.sin(a)*.05, 1.02), 'rosa', (1, 1, .7), parent=g, sub=2) for a in [TAU*i/6 for i in range(6)]]; ball(.030, (0, 0, 1.035), 'mostaza', parent=g, sub=2); h = grp('cabeza', (0, -.165, .76), g); mascara(h, (0, 0, 0), 1.0, 'yeso'); loft(dens([(.265, .30), (.285, .33), (.24, .46), (.19, .57)], 3), 'tela_roja', seg=36, parent=g, rib=.04, ribn=12); greca(lambda z: .280-.40*(z-.34), .345, .07, 14, 'mostaza', g, out=.010)
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.20, 0, .56), g); P = [(0, 0, 0), (s*.13, -.02, -.02), (s*.17, -.08, .06), (s*.17, -.12, .15)] if s > 0 else [(0, 0, 0), (s*.12, -.03, -.04), (s*.15, -.13, -.03)]; tube(P, [.062, .066, .064, .050][:len(P)], 'cactus', seg=12, parent=b); espinas(P, .060, 10, L=.035, parent=b, rr=.007, seed=2); p = grp('pierna_'+k, (s*.095, 0, .20), g); tube([(0, 0, 0), (0, 0, -.12)], [.075, .070], 'cactus_osc', seg=12, parent=p, n=2); ball(.082, (0, -.03, -.155), 'madera_osc', (1, 1.3, .62), parent=p)
        if s < 0: m = grp('garrote', (s*.15, -.16, -.02), b, (.45, 0, 0)); tube([(0, 0, -.12), (0, 0, .14), (0, 0, .36), (0, 0, .46)], [.024, .034, .070, .055], 'madera', seg=10, parent=m); espinas([(0, 0, .22), (0, 0, .32), (0, 0, .42), (0, 0, .46)], .06, 12, 'hierro', .05, m, 3, .014)
def bestia(cuerpo, radios, m, alto, pata_r, pie, cab, x=.13): g = grp('cuerpo'); tube(cuerpo, radios, m, seg=18, n=6, parent=g); patas(g, x, cuerpo[-1][1]+.05, cuerpo[0][1]-.04, alto, pata_r, m, pie); h = grp('cabeza', cab, g); return g, h
def espinajo():
    C = [(0, .30, .36), (0, .08, .42), (0, -.18, .40)]; g, h = bestia(C, [.19, .245, .215], 'madera_osc', .28, .060, 'hollin', (0, -.30, .40), .15); rnd = random.Random(2)
    for i in range(80): u = rnd.random(); a = rnd.uniform(.25, math.pi-.25); y = .36-.60*u; r = .235*math.sin(math.pi*(.20+.62*u))**.5; d = Vector((math.cos(a), .55, math.sin(a))).normalized(); c = Vector((math.cos(a)*r, y, .40+math.sin(a)*r*.95)); spike(c-d*.02, c+d*rnd.uniform(.10, .17), .016, ('hueso', 'barro_claro', 'madera')[i % 3], g, seg=5)
    tube([(0, .10, .0), (0, -.06, .0), (0, -.20, -.04), (0, -.27, -.05)], [.15, .165, .10, .075], 'madera', seg=16, parent=h); mascara(h, (0, -.105, .055), .98, 'yeso', rot=(-.50, 0, 0)); [spike((s*.075, -.20, -.07), (s*.145, -.30, .06), .026, 'hueso', h, bend=(s*.03, -.02, -.03)) for s in (-1, 1)]; [ball(.016, (s*.026, -.313, -.045), 'hollin', parent=h, sub=2) for s in (-1, 1)]; [loft([(0, 0), (.05, .04), (.035, .09), (0, .14)], 'madera_osc', (s*.12, .02, .11), sy=.4, rot=(-.1, s*.6, 0), seg=10, parent=h) for s in (-1, 1)]; c = grp('cola', (0, .46, .40), g); tube([(0, 0, 0), (0, .06, .05), (.03, .08, .10), (.0, .06, .14)], [.022, .018, .015, .008], 'madera_osc', seg=7, parent=c)
def zarzalobo():
    C = [(0, .32, .48), (0, .06, .47), (0, -.22, .51)]; g, h = bestia(C, [.125, .115, .155], 'hoja_osc', .42, .038, 'madera_osc', (0, -.36, .64), .095); rnd = random.Random(3)
    for k in range(7): ph = TAU*k/7; P = [Vector((math.cos(ph+i*1.0)*(.135+.030*math.sin(i)), .36-.10*i, .485+math.sin(ph+i*1.0)*(.135+.030*math.sin(i)))) for i in range(7)]; tube(P, [.012, .022, .024, .024, .024, .022, .012], ('madera', 'madera_osc', 'cactus_osc')[k % 3], seg=6, parent=g); espinas(P, .020, 7, 'hueso', .050, g, k, .009, -1)
    tube([(0, -.24, .52), (0, -.32, .59), (0, -.38, .65)], [.13, .115, .10], 'hoja_osc', seg=14, parent=g); [leafball(.075, (x, y, z), V_, 24, .065, i, parent=g) for i, (x, y, z) in enumerate(((0, -.18, .66), (0, -.02, .61), (0, .16, .60)))]; tube([(0, .06, .02), (0, -.06, .02), (0, -.20, -.03), (0, -.29, -.05)], [.10, .115, .068, .045], 'madera_osc', seg=14, parent=h); ball(.028, (0, -.325, -.045), 'hollin', parent=h, sub=2); mascara(h, (0, -.085, .070), .82, 'yeso', 'luz_verde', (-.45, 0, 0), m2='indigo'); [loft([(.0, 0), (.042, .03), (.030, .11), (0, .19)], 'cactus_osc', (s*.075, .03, .09), sy=.4, rot=(-.15, s*.28, 0), seg=10, parent=h) for s in (-1, 1)]
    c = grp('cola', (0, .40, .50), g); P = [(0, 0, 0), (0, .16, .05), (.02, .30, .16), (.04, .38, .30)]; tube(P, [.030, .036, .030, .012], 'madera', seg=8, parent=c); [leafball(.060-.006*i, q, V_, 18, .060, i, parent=c) for i, q in enumerate(spline(P, 3)[3:])]
def polvorin():
    g = grp('cuerpo'); n = 9
    for i in range(n): u = i/(n-1); r = .05+.27*u**1.25; q = grp(f'giro_{i}', (.035*math.sin(i*1.1), .035*math.cos(i*1.1), .05+.70*u), g, (.10*math.sin(i), .10*math.cos(i*1.3), i*.8)); [tube([(math.cos(a0+k*.42)*r*(1-.02*k), math.sin(a0+k*.42)*r*(1-.02*k), .010*k) for k in range(8)], [(.008, .008)]+[(.022+.016*u, .040+.020*u)]*6+[(.006, .006)], ('arena', 'yeso_osc', 'barro_claro')[(i+w) % 3], seg=7, n=3, parent=q) for w, a0 in enumerate((0, 2.1, 4.2))]
    blob(.20, (0, 0, .66), 'arena', .2, seed=2, scale=(1, 1, .8), parent=g); h = grp('cabeza', (0, -.42, .60), g); mascara(h, (0, 0, 0), 1.25, 'barro_claro', 'luz_azul', (-.10, 0, 0), m2='yeso'); [rock(.030, (math.cos(a)*.40, math.sin(a)*.40, z), 'piedra', i, parent=g) for i, (a, z) in enumerate(((.2, .5), (1.6, .75), (3.2, .42), (4.4, .30), (5.6, .82)))]
    for k, s in (('d', -1), ('i', 1)): b = grp('brazo_'+k, (s*.36, -.06, .62), g); [blob(r, (s*x, -y, z), 'arena', .2, seed=i, sub=2, parent=b) for i, (x, y, z, r) in enumerate(((0, 0, 0, .050), (.05, .07, .015, .064), (.06, .15, .045, .082)))]
def pedrusco():
    g = grp('cuerpo'); rock(.36, (0, .03, .64), 'piedra', 3, (1.15, .92, 1.0), g); rock(.24, (0, .0, .34), 'piedra_osc', 5, (1.1, .95, .9), g); [crystal((x, y, z), (x*1.7, y+.17, z+L), r, m, g) for x, y, z, L, r, m in ((-.13, .16, .80, .34, .065, 'cristal'), (.10, .18, .84, .38, .075, 'jaca_claro'), (.0, .24, .70, .28, .055, 'cristal'), (.22, .14, .74, .22, .045, 'cristal'))]; leafball(.12, (-.16, -.06, .93), ('hoja_osc', 'musgo', 'hoja_clara'), 34, .055, 3, (1.3, 1, .5), g); h = grp('cabeza', (0, -.295, .74), g); mascara(h, (0, 0, 0), 1.20, 'yeso', 'luz_lila', m2='turquesa')
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.38, 0, .78), g); rock(.17, (s*.02, 0, 0), 'piedra_osc', 7, parent=b); rock(.13, (s*.10, -.04, -.21), 'piedra', 8, (1, 1, 1.2), b); rock(.18, (s*.10, -.09, -.44), 'piedra_osc', 9, (1, 1.05, 1), b); ring(.125, .024, (s*.10, -.055, -.29), 'tela_roja', (.2, 0, 0), parent=b, seg=20); p = grp('pierna_'+k, (s*.16, 0, .26), g); rock(.13, (0, 0, -.03), 'piedra', 11, parent=p); rock(.145, (0, -.03, -.17), 'piedra_osc', 12, (1, 1.25, .75), p)
def rey_reseco():
    g = grp('cuerpo'); P = dens([(.34, 0), (.36, .04), (.30, .30), (.235, .58), (.255, .80), (.20, .93), (.12, .99)], 5); loft(P, 'barro_osc', seg=48, parent=g, rib=.05, ribn=11); R = rad(P); greca(lambda z: R(z)*1.02, .05, .14, 16, 'yeso_osc', g, out=.014); rnd = random.Random(4)
    for i in range(16): a = rnd.uniform(3.2, 6.2); z = rnd.uniform(.22, .80); Q = []; [Q.append(Vector((math.cos(a+d)*(R(z+e)*1.02+.006), math.sin(a+d)*(R(z+e)*1.02+.006), z+e))) for d, e in ((0, 0), (rnd.uniform(-.14, .14), .05), (rnd.uniform(-.08, .08), .10), (rnd.uniform(-.16, .16), .15))]; tube(Q, [.004, .009, .008, .003], 'brasa', seg=5, n=3, parent=g)
    ring(.255, .050, (0, .01, .93), 'pelo', parent=g, seg=26); espinas([(math.cos(a)*.25, math.sin(a)*.25+.01, .93) for a in [TAU*i/12 for i in range(13)]], .05, 50, 'madera_osc', .085, g, 3, .013); h = grp('cabeza', (0, -.02, 1.14), g); ball(.185, (0, .02, .02), 'hollin', parent=h); mascara(h, (0, -.145, -.01), 1.45, 'yeso', 'brasa'); ring(.185, .030, (0, .02, .145), 'oro', (-.12, 0, 0), parent=h, seg=30)
    for i in range(9):
        a = TAU*i/9; b = Vector((math.cos(a)*.18, math.sin(a)*.18+.02, .15)); d = Vector((math.cos(a)*.35, math.sin(a)*.35, 1)).normalized(); L = .30 if i % 2 else .22; tube([b, b+d*L*.55+Vector((rnd.uniform(-.03, .03), rnd.uniform(-.03, .03), 0)), b+d*L], [.024, .016, .004], 'madera_osc', seg=6, parent=h); tube([b+d*L*.5, b+d*L*.7+Vector((d.y, -d.x, .2))*.22], [.012, .003], 'madera_osc', seg=5, n=1, parent=h); ball(.022, b+Vector((math.cos(a)*.025, math.sin(a)*.025, -.0)), 'gema', parent=h, sub=2)
    for k, s in (('d', -1), ('i', 1)):
        b = grp('brazo_'+k, (s*.24, 0, .84), g); tube([(0, 0, 0), (s*.12, -.03, -.14), (s*.14, -.15, -.18)], [.085, .075, .085], 'barro_osc', seg=14, parent=b); ball(.055, (s*.14, -.20, -.18), 'hollin', parent=b)
        if s < 0: m = grp('baston', (s*.14, -.21, -.18), b); tube([(0, 0, -.62), (.02, 0, -.2), (-.01, 0, .20), (.0, 0, .52)], [.020, .024, .024, .030], 'madera_osc', seg=8, parent=m); [tube([(0, 0, .46), (math.cos(a)*.10, math.sin(a)*.10, .58), (math.cos(a)*.045, math.sin(a)*.045, .74)], [.022, .018, .004], 'madera_osc', seg=6, parent=m) for a in (.4, 2.0, 3.6, 5.2)]; ball(.062, (0, 0, .61), 'brasa', parent=m)

# ---------------------------------------------------------------- animales
def gallina():
    g = grp('cuerpo'); g.scale = (.80,)*3; blob(.155, (0, .02, .22), 'lana', .05, seed=1, scale=(.88, 1.12, .92), parent=g); h = grp('cabeza', (0, -.13, .36), g); tube([(0, .05, -.09), (0, .0, .02)], [.092, .070], 'lana', seg=14, parent=h, n=3); ball(.078, (0, -.012, .045), 'lana', parent=h); spike((0, -.075, .035), (0, -.145, .022), .026, 'mostaza', h); [ball(.026, (0, -.045+.035*i, .118+.010*(i == 1)), 'fruta_roja', (.6, 1, 1.2), parent=h, sub=2) for i in range(3)]; ball(.022, (0, -.090, -.012), 'fruta_roja', (.7, .8, 1.3), parent=h, sub=2); ojos(h, .050, -.062, .055, .013, .6)
    for k, s in (('d', -1), ('i', 1)): b = grp('brazo_'+k, (s*.125, .0, .25), g); blob(.092, (0, .03, -.02), 'yeso', .06, seed=2, scale=(.34, 1.05, .72), parent=b); p = grp('pierna_'+k, (s*.052, .02, .11), g); cyl(.012, .10, (0, 0, -.105), 'mostaza', seg=7, parent=p); [spike((0, 0, -.100), (x, -.065, -.106), .010, 'mostaza', p, seg=5) for x in (-.035, 0, .035)]
    c = grp('cola', (0, .16, .28), g); [sheet(lambda u, v: Vector(((i-1.5)*.030+(v-.5)*.01, .02+.11*u, .11*u+(v-.5)*.085*math.sin(math.pi*min(1, u+.2)))), 5, 3, ('lana', 'yeso')[i % 2], parent=c, thick=.018) for i in range(4)]
def llama():
    g = grp('cuerpo'); [blob(r, q, 'lana', .10, 2.4, i, parent=g) for i, (q, r) in enumerate((((0, .20, .52), .20), ((0, .02, .53), .205), ((0, -.16, .54), .195), ((0, .10, .60), .17), ((0, -.08, .61), .16)))]; patas(g, .105, -.18, .22, .40, .044, 'lana', 'madera_osc'); q = grp('cuello', (0, -.25, .58), g); [blob(.105-.008*i, (0, -.030*i, .075*i), 'lana', .10, 2.4, i, parent=q, sub=2) for i in range(6)]; h = grp('cabeza', (0, -.17, .46), q); tube([(0, .05, .0), (0, -.05, .01), (0, -.15, -.025), (0, -.19, -.03)], [.080, .088, .060, .042], 'yeso', seg=16, parent=h); blob(.078, (0, .01, .075), 'lana', .2, seed=3, parent=h, sub=2); ball(.018, (0, -.215, -.012), 'hollin', (1.3, .6, .8), parent=h, sub=2); ojos(h, .066, -.078, .032, .020, .85); [loft([(0, 0), (.026, .03), (.022, .10), (0, .15)], 'yeso', (s*.055, .02, .075), sy=.5, rot=(-.1, s*.22, 0), seg=10, parent=h) for s in (-1, 1)]
    sheet(lambda u, v: Vector((math.cos(math.pi*u)*.225, -.13+.27*v, .56+math.sin(math.pi*u)*.215)), 18, 8, ['tela_roja', 'mostaza', 'turquesa', 'crema'], parent=g, thick=.020, stripes=lambda i, j: 1 if j in (0, 7) else 2 if i % 6 in (0, 1) else 0); [ball(.022, (s*.105, -.045+.0*i-.03*i, .12*0+.10*0+.02), m, parent=q, sub=2) for i, m in enumerate(('tela_roja', 'mostaza')) for s in (-1, 1)]; ring(.112, .018, (0, -.05, .13), 'tela_roja', (.30, 0, 0), parent=q, seg=22); c = grp('cola', (0, .38, .60), g); blob(.070, (0, .02, 0), 'lana', .2, seed=5, scale=(.8, .9, 1.3), parent=c, sub=2)
def cerdito():
    C = [(0, .22, .24), (0, .04, .27), (0, -.16, .26)]; g, h = bestia(C, [.145, .185, .165], 'rosa', .17, .046, 'ciruela', (0, -.25, .30), .10); ball(.145, (0, -.02, .0), 'rosa', (1, .92, .92), parent=h); cyl(.058, .055, (0, -.125, -.025), 'rosa_claro', rot=ARR, seg=20, parent=h); [ball(.012, (s*.020, -.182, -.022), 'ciruela', (.8, .5, 1.2), parent=h, sub=2) for s in (-1, 1)]; ojos(h, .068, -.115, .040, .018, .5); [plate([(-.045, 0), (.045, 0), (.02, .085), (0, .10)], .018, (s*.080, -.03, .095), 'rosa', (math.pi/2+.55, 0, s*.5), h, .008) for s in (-1, 1)]; c = grp('cola', (0, .305, .28), g); tube([(math.cos(a)*.028, .012*i, math.sin(a)*.028+.01) for i, a in enumerate([.8*k for k in range(9)])], [.014]*8+[.006], 'rosa', seg=6, parent=c); [ball(r, q, 'ciruela', (1, 1, .3), parent=g, rot=rt, sub=2) for q, r, rt in (((.115, .10, .385), .055, (0, .75, 0)), ((-.05, -.10, .430), .045, (0, -.3, 0)))]

GENTE = {k: (n, 1, f) for k, n, f in (('aldeano', 'Aldeano', aldeano), ('aldeana', 'Aldeana', aldeana), ('lancero', 'Lancero', lancero), ('arquera', 'Arquera', arquera), ('espadachina', 'Espadachina de tapa y sable', espadachina), ('jinete', 'Jinete de armadillo', jinete), ('ollero', 'Ollero bombardero', ollero), ('maga', 'Maga del humo', maga), ('curandera', 'Curandera', curandera), ('cucharon', 'Cucharón de asedio', cucharon_u), ('golem', 'Gólem de barro', golem))}
RESECOS = {k: (n, 1, f) for k, n, f in (('cardoncho', 'Cardoncho', cardoncho), ('espinajo', 'Espinajo', espinajo), ('zarzalobo', 'Zarzalobo', zarzalobo), ('polvorin', 'Polvorín', polvorin), ('pedrusco', 'Pedrusco', pedrusco), ('rey_reseco', 'Rey Reseco (jefe)', rey_reseco))}
ANIMALES = {k: (n, 1, f) for k, n, f in (('gallina', 'Gallina', gallina), ('llama', 'Llama', llama), ('cerdito', 'Cerdito', cerdito), ('armadillo', 'Armadillo', armadillo))}
ESPECIE = {'hornalla': ('Hornalla', 'fuego'), 'nenufaria': ('Nenufaria', 'agua'), 'papalote': ('Papalote', 'viento'), 'cerroverde': ('Cerroverde', 'tierra'), 'carambara': ('Carámbara', 'hielo'), 'candil': ('Candil', 'luz'),
    'vaporina': ('Vaporina', 'vapor'), 'estelaria': ('Estelaria', 'cielo'), 'morrena': ('Morrena', 'glaciar'), 'obsidiana': ('Obsidiana', 'lava'), 'arcillon': ('Arcillón', 'origen')}
DRAGONES = {f'{s}_{e}': (f'{n}, {l}', c, (lambda s=s, e=e: huevo(s) if e == 'huevo' else build(s, e == 'cria'))) for s, (n, _) in ESPECIE.items() for e, l, c in (('huevo', 'huevo', 1), ('cria', 'cría', 1), ('adulto', 'adulto', 2))}

# ---------------------------------------------------------------- animación: posa los grupos en el instante t (0..1)
def reposo():
    for o in bpy.data.objects:
        if o.type == 'EMPTY': o['r0'] = tuple(o.rotation_euler); o['l0'] = tuple(o.location); o['s0'] = tuple(o.scale)
def posar(anim, t):
    O = bpy.data.objects; s1, c1 = math.sin(TAU*t), math.cos(TAU*t); s2 = math.sin(2*TAU*t)
    def r(n, x=0, y=0, z=0):
        o = O.get(n)
        if o: a = o['r0']; o.rotation_euler = (a[0]+x, a[1]+y, a[2]+z)
    def l(n, x=0, y=0, z=0):
        o = O.get(n)
        if o: a = o['l0']; o.location = (a[0]+x, a[1]+y, a[2]+z)
    for o in O:
        if o.type == 'EMPTY' and 'r0' in o: o.rotation_euler = o['r0']; o.location = o['l0']; o.scale = o['s0']
    cuad = O.get('pata_dd') is not None; A = {'d': 1, 'i': -1}
    if anim == 'vuelo':
        l('dragon', z=.42+.05*c1); k = .50*s1+.12; r('ala_d', y=k); r('ala_i', y=-k); [r('pata_'+n, .55+.10*s1) for n in ('dd', 'di')]; [r('pata_'+n, .85+.10*s1) for n in ('td', 'ti')]; r('cola', -.10*c1, 0, .10*s1); r('cuello', .05*c1); r('cabeza', -.05*c1)
    elif anim == 'camina':
        l('cuerpo', z=.018*abs(s1)); l('dragon', z=.018*abs(s1))
        for k, q in A.items(): r('pierna_'+k, .62*q*s1); r('brazo_'+k, -.32*q*s1)
        for n, q in (('dd', 1), ('ti', 1), ('di', -1), ('td', -1)): r('pata_'+n, .42*q*s1)
        r('cabeza', 0, 0, .05*s1); r('cola', 0, 0, .18*s1); r('cuello', .04*s2); r('ala_d', y=.10*s1); r('ala_i', y=-.10*s1); r('cuerpo', 0, .035*s1 if not cuad else 0, 0)
        if 'aire' in O: k = .62*s1+.10; l('aire', z=.045*c1); r('ala_d', y=k); r('ala_i', y=-k)      # el cuervo no camina
        for i in range(4): r(f'rueda_{i}', 0, 0, -TAU/6*t)
        for i in range(9): r(f'giro_{i}', 0, 0, TAU/3*t)
        for n, q in (('remo_d', 1), ('remo_i', -1)): r(n, 0, .20*q*c1, .42*q*s1)      # los barcos: remos y vela
        if 'vela' in O: O['vela'].scale = (1, 1+.16*s1, 1)
    elif anim == 'ataca':
        flota = 'remo_d' in O or 'vela' in O
        g = [0, -1.15, -1.45, .55, .30, .10][int(t*6) % 6]; b = [0, .05, .10, -.12, -.08, -.03][int(t*6) % 6]; r('brazo_d', g); r('brazo2_d', g); r('cuerpo', -b*(.25 if flota else 1.2)); l('cuerpo', y=b*(.2 if flota else .6)); r('brazo_i', -.25 if g < 0 else .1); r('brazo2_i', -.25 if g < 0 else .1); r('cuchara', [0, .10, .16, -1.25, -.95, -.40][int(t*6) % 6]*-1)
        if 'proyectil' in O and int(t*6) % 6 > 2: O['proyectil'].scale = (1e-4,)*3      # ya lo soltó: desde el cuadro 4 lo dibuja el juego
        if cuad: r('cabeza', [0, .25, .35, -.45, -.25, -.1][int(t*6) % 6]*1.0); l('cabeza', y=[0, .03, .05, -.09, -.05, -.02][int(t*6) % 6])
        r('cuello', [0, -.20, -.28, .35, .25, .10][int(t*6) % 6])
        if 'aire' in O: q = int(t*6) % 6; k = .62*s1+.10; r('ala_d', y=k); r('ala_i', y=-k); l('aire', y=[0, .05, .09, -.12, -.07, -.02][q], z=[0, .07, .12, -.18, -.12, -.04][q])
        for i in range(9): r(f'giro_{i}', 0, 0, TAU/3*t*2)
