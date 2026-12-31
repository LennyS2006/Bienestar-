"""Caballería y barcos del duelo de aldeas. Todos miran hacia -Y, como el resto de la gente."""
from figuras import *

# ---------------------------------------------------------------- caballos
def cabeza_caballo(q, m, crin, hocico, lista=True, freno='cuero'):
    """Cuello y cabeza: q es el grupo del cuello, apoyado en la cruz."""
    tube([(0, .075, -.08), (0, -.045, .08), (0, -.125, .24), (0, -.150, .345)], [(.118, .155), (.090, .122), (.074, .100), (.066, .082)], m, seg=20, parent=q); h = grp('cabeza', (0, -.160, .375), q)
    tube([(0, .060, .010), (0, -.025, .018), (0, -.125, -.050), (0, -.205, -.110)], [(.060, .066), (.080, .086), (.062, .066), (.052, .054)], m, seg=20, parent=h); ball(.060, (0, -.222, -.122), hocico, (1.0, .92, .92), parent=h); [ball(.011, (s*.025, -.272, -.108), 'hollin', parent=h, sub=2) for s in (-1, 1)]; tube([(-.040, -.262, -.146), (0, -.280, -.150), (.040, -.262, -.146)], [.004, .006, .004], 'hollin', seg=5, parent=h)
    ojos(h, .073, -.066, .030, .021, 1.0); [loft([(0, 0), (.026, .02), (.022, .07), (0, .115)], m, (s*.040, .030, .070), sy=.5, rot=(-.12, s*.20, 0), seg=12, parent=h) for s in (-1, 1)]
    if lista: ball(.030, (0, -.112, .020), 'crema', (.72, 2.3, .50), (.62, 0, 0), h, 2)
    [ball(.052-.003*abs(i-3), (0, .118-.022*i-.0016*i*i, -.02+.066*i), crin, (.52, 1.05, 1.15), (.35, 0, 0), q, 2) for i in range(7)]; ball(.044, (0, -.005, .098), crin, (.75, 1.5, .8), (.55, 0, 0), h, 2); ball(.030, (0, -.060, .080), crin, (.7, 1.5, .8), (.75, 0, 0), h, 2)
    if freno: ring(.062, .009, (0, -.165, -.082), freno, (math.pi/2-.62, 0, 0), seg=20, parent=h); ring(.084, .009, (0, -.010, .012), freno, (.10, 0, 0), seg=22, parent=h); [ball(.013, (s*.064, -.160, -.090), 'cobre', parent=h, sub=2) for s in (-1, 1)]
    return h
def caballo_(m='cuero', crin='crema', media='crema', pie='madera_osc', hocico='barro_claro', g0=None, lista=True):
    g = grp('cuerpo', (0, 0, 0), g0); tube([(0, .36, .600), (0, .22, .625), (0, .02, .605), (0, -.18, .620), (0, -.31, .625)], [(.100, .115), (.168, .178), (.152, .166), (.166, .180), (.095, .120)], m, seg=24, n=6, parent=g)
    for n, sx, y in (('dd', -1, -.205), ('di', 1, -.205), ('td', -1, .235), ('ti', 1, .235)):
        p = grp('pata_'+n, (sx*.100, y, .50), g); k = -.012 if y < 0 else .036; tube([(0, 0, .05), (0, k*.3, -.13), (0, k, -.25), (0, 0, -.42)], [.084, .062, .041, .037], m, seg=14, parent=p); loft([(.040, 0), (.047, .012), (.044, .085), (.034, .105)], media, (0, 0, -.452), seg=16, parent=p); loft([(.052, 0), (.055, .015), (.043, .058)], pie, (0, -.008, -.50), seg=16, sy=1.14, parent=p)
    q = grp('cuello', (0, -.235, .665), g); h = cabeza_caballo(q, m, crin, hocico, lista); c = grp('cola', (0, .385, .660), g); tube([(0, -.02, -.01), (0, .075, .010), (0, .135, -.110), (.01, .120, -.300)], [.026, .052, .062, .010], crin, seg=14, parent=c)
    return g, q, h
def montado(g, G, z=.640, s=.80, y=.02, abre=.80):
    """Sienta a una persona: abre las piernas y les cambia el nombre para que no caminen solas."""
    G['g'].name = 'jinete'; G['g'].parent = g; G['g'].location = (0, y, z); G['g'].scale = (s,)*3
    for k, q in (('pd', -1), ('pi', 1)): G[k].rotation_euler = (-.50, q*-abre, 0); G[k].name = 'fija_'+k
def silla(g, m='equipo', m2='mostaza', largo=.30, cae=.30):
    """Manta sobre el lomo, con su borde, y la silla."""
    X = lambda u: (.030+.168*math.sin(min(1, u*1.35)*math.pi/2)); Z = lambda u: .792-.045*u-cae*max(0, u-.28)**1.15
    for s in (-1, 1): sheet(lambda u, v: Vector((s*X(u), -.145+largo*v+.02*u*(v-.5), Z(u))), 9, 6, [m, m2], parent=g, thick=.016, stripes=lambda i, j: 1 if i == 8 or j in (0, 5) else 0)
    box((.17, .23, .045), (0, .015, .785), 'cuero', .02, parent=g); box((.15, .035, .075), (0, .130, .800), 'cuero', .015, parent=g); ball(.026, (0, -.110, .835), 'cobre', parent=g, sub=2)
def riendas(g, mano): [tube([(s*.062, -.545, .945), (s*.105, -.380, .930), (s*.050, -.150, mano)], [.007]*3, 'cuero', seg=5, parent=g) for s in (-1, 1)]

def explorador():
    """El que descubre el mapa: caballo liviano, gorro con pluma y un banderín."""
    r = root(); g, q, h = caballo_('madera', 'crema', 'crema', 'hollin', 'madera_clara'); silla(g); G = persona('piel2', 'tela_crema', manga='tela_crema'); montado(g, G); H = G['h']
    pelo(H, 'pelo'); c = grp('gorro', (0, .030, .078), H, (-.34, 0, 0)); loft([(.184, 0), (.200, .012), (.192, .036), (.176, .040), (.168, .095), (.120, .150), (0, .168)], 'cuero', seg=32, parent=c); ring(.184, .012, (0, 0, .040), 'mostaza', parent=c, seg=28); sheet(lambda u, v: Vector((.165+.035*math.sin(u*2.4), .03+.10*u, .055+.30*u+(v-.5)*.085*math.sin(math.pi*min(1, u+.12)))), 9, 4, 'equipo', parent=c, thick=.010)
    capa = lambda u, v: Vector(((v-.5)*(.24+.24*u), .115+.10*u+.050*math.sin(u*3), .525-.38*u-.03*abs(2*v-1))); sheet(capa, 9, 8, ['equipo', 'mostaza'], parent=G['g'], thick=.016, stripes=lambda i, j: 1 if i == 8 else 0); ring(.098, .032, (0, -.010, .520), 'equipo', parent=G['g'], seg=24, sy=.95)
    m = grp('lanza', (0, 0, 0), en_mano(G['bd']), (.30, 0, 0)); cyl(.014, 1.02, (0, 0, -.34), 'madera_clara', seg=8, parent=m); loft([(.016, 0), (.036, .03), (.020, .10), (0, .16)], 'acero', (0, 0, .67), sy=.42, seg=12, parent=m, smooth=False); sheet(lambda u, v: Vector((.012*math.sin(u*6), .015+.26*u, .64-.15*v*(1-.75*u)-.045*u)), 8, 3, ['equipo', 'mostaza'], parent=m, thick=.010, stripes=lambda i, j: 1 if j == 1 else 0)
    G['bi'].rotation_euler = (-.30, 0, -.25); riendas(g, .985)

def caballero():
    """Caballería pesada: caballo oscuro con gualdrapa y testera, y jinete acorazado."""
    g, q, h = caballo_('madera_osc', 'hollin', 'yeso_osc', 'hollin', 'cuero', lista=False); g.scale = (1.10,)*3
    P = dens([(1.00, .285), (.985, .40), (.955, .55), (.86, .70), (.60, .790), (.20, .815)], 4); E = lambda z: rad(P)(z); loft(P, 'equipo', sx=.236, sy=.415, p=2.7, seg=56, parent=g, loc=(0, .025, 0)); franja(E, .288, .335, 'oro', g, (0, .025, 0), 2.7, .236, .415, 56, .012); greca(E, .345, .085, 26, 'mostaza', g, (0, .025, 0), 2.7, .236, .415, out=.018)
    tube([(0, .075, -.055), (0, -.045, .08), (0, -.118, .215)], [(.140, .180), (.112, .146), (.094, .122)], 'equipo', seg=22, parent=q); ring(.098, .015, (0, -.118, .215), 'oro', (.95, 0, 0), seg=24, parent=q, sy=1.18)
    plate([(-.044, -.085), (.044, -.085), (.058, .020), (.050, .110), (0, .145), (-.050, .110), (-.058, .020)], .020, (0, -.150, .000), 'acero', (math.pi/2-.95, 0, 0), h, .006); ball(.020, (0, -.095, .062), 'oro', parent=h, sub=2); [tube([(0, -.030, .085), (s*.020, .0, .17), (s*.030, .050, .215)], [.020, .024, .006], 'tela_roja', seg=9, parent=h) for s in (-.6, .6)]
    box((.19, .24, .050), (0, .015, .800), 'cuero', .02, parent=g); box((.18, .040, .115), (0, .145, .805), 'cobre', .015, parent=g); G = persona('piel1', 'hierro', cinto='cuero', manga='hierro'); montado(g, G, .690, .80, abre=1.12); H = G['h']; B = G['g']
    loft(dens([(.152, .335), (.170, .37), (.158, .47), (.108, .54)], 3), 'acero', seg=32, sy=.92, parent=B); franja(rad(dens([(.152, .335), (.170, .37), (.158, .47), (.108, .54)], 3)), .375, .425, 'equipo', B, (0, 0, 0), 2, 1, .92, 32, .006); [ball(.082, (s*.170, 0, .492), 'acero', (1, 1, .74), parent=B) for s in (-1, 1)]; [ring(.080, .011, (s*.172, 0, .478), 'oro', (0, s*.25, 0), seg=20, parent=B) for s in (-1, 1)]
    c = grp('yelmo', (0, .012, -.015), H, (-.10, 0, 0)); loft(dens([(.182, -.075), (.192, -.02), (.190, .055), (.160, .135), (.085, .195), (0, .212)], 4), 'acero', seg=36, parent=c); ring(.192, .014, (0, 0, .040), 'oro', parent=c, seg=32); box((.225, .050, .040), (0, -.172, -.005), 'hollin', .012, parent=c); box((.030, .060, .150), (0, -.176, -.075), 'oro', .010, parent=c); sheet(lambda u, v: Vector((.0, -.10+.40*u, .195+.13*math.sin(math.pi*min(1, u*1.05))**.7*(1-v)-.21*u*u)), 12, 4, 'tela_roja', parent=c, thick=.045)
    m = grp('lanza', (0, 0, 0), en_mano(G['bd']), (.92, 0, 0)); cyl(.020, 1.28, (0, 0, -.46), 'madera_clara', seg=10, parent=m); loft([(.075, 0), (.080, .02), (.030, .16), (.022, .17)], 'oro', (0, 0, .06), seg=18, parent=m); loft([(.020, 0), (.048, .04), (.026, .13), (0, .22)], 'acero', (0, 0, .80), sy=.45, seg=12, parent=m, smooth=False); sheet(lambda u, v: Vector((.012*math.sin(u*6), .02+.25*u, .76-.14*v*(1-u)-.04*u)), 8, 3, 'mostaza', parent=m, thick=.010)
    e = grp('escudo', (.118, -.155, -.10), G['bi'], (0, 0, .55)); K = [(-.155, .13), (-.155, -.02), (-.10, -.135), (0, -.205), (.10, -.135), (.155, -.02), (.155, .13), (0, .165)]; plate([(x*1.10, y*1.10) for x, y in K], .024, (0, .010, 0), 'oro', ARR, e, .006); plate(K, .026, (0, -.006, 0), 'equipo', ARR, e, .006); loft(dens([(.040, -.09), (.075, -.045), (.070, .02), (.034, .055), (.050, .08)], 3), 'crema', (0, -.032, 0), sy=.30, seg=18, parent=e); riendas(g, .985)

# ---------------------------------------------------------------- barcos
def casco(g, L, B, H, tablas, proa=.42, popa=.72, sube=.16, filo='crema', hondo=.55):
    """Casco abierto que termina en la línea del agua. L largo, B media manga, H alto en el medio. Devuelve la media manga y la altura de la borda."""
    def b(u): return B*(max(0, u)/proa)**.62 if u < proa else B*(1-.42*((u-popa)/(1-popa))**2) if u > popa else B
    def h(u): return H+sube*abs(2*u-1)**2.4*(1.35 if u < .5 else 1)
    Y = lambda u: -L/2+L*u; f = lambda v: abs(2*v-1)      # 1 en la borda, 0 en la quilla
    def P(u, v):
        k = f(v); s = -1 if v < .5 else 1; q = max(0, (k-.30)/.70); return Vector((s*b(u)*(.80*min(1, k/.30)**.5 if q == 0 else .80+.20*q**.7), Y(u)+(.10*L*(1-q)*(1-u/.18) if u < .18 else 0), h(u)*q))
    n = len(tablas); sheet(P, 26, 20, list(dict.fromkeys(tablas)), parent=g, thick=.034, stripes=lambda i, j: list(dict.fromkeys(tablas)).index(tablas[min(n-1, int(abs(j-9.5)/10*n))]))
    sheet(lambda u, v: Vector(((v-.5)*2*b(.11+.875*u)*.93, Y(.11+.875*u), H*hondo+.3*(h(.11+.875*u)-H))), 18, 6, ['madera_clara', 'madera'], parent=g, thick=.02, stripes=lambda i, j: i % 2)
    bm = bmesh.new(); V = [bm.verts.new(P(1, .5+(j-12)/24*.999)+Vector((0, -.012, 0))) for j in range(25)]; bm.faces.new(V); link(bm, tablas[0], parent=g, smooth=False)      # la tabla de popa
    for s in (-1, 1): tube([(s*b(u), Y(u), h(u)+.008) for u in [.004+.992*i/16 for i in range(17)]], [.026]*17, filo, seg=8, n=2, parent=g)
    tube([(-b(1), Y(1), h(1)+.008), (0, Y(1), h(1)+.020), (b(1), Y(1), h(1)+.008)], [.026]*3, filo, seg=8, parent=g)
    K = [(s*(b(u)*.86+.030), Y(u)+(.06*L*(1-u/.18) if u < .18 else 0)) for s, U in ((-1, range(0, 17)), (1, range(16, -1, -1))) for u in [i/16 for i in U]]; tube([(x, y, .012) for x, y in K]+[(*K[0], .012)], [.017]*(len(K)+1), 'espuma', seg=6, n=1, parent=g)
    return b, h, Y
def estela(g, L, B):
    """Olitas que abre la proa."""
    for s in (-1, 1): tube([(s*.04, -L/2-.05, .010), (s*(B+.06), -L*.22, .010), (s*(B+.17), L*.10, .010)], [.008, .015, .004], 'espuma', seg=6, parent=g)
def remo(g, n, x, y, z, s, L=.62):
    q = grp(n, (x, y, z), g, (0, s*.52, 0)); tube([(-s*.16, 0, 0), (s*L*.72, 0, 0)], [.013, .013], 'madera_clara', seg=7, n=1, parent=q); plate([(0, -.030), (.20, -.045), (.22, 0), (.20, .045), (0, .030)], .016, (s*L*.66, 0, -.008), 'madera_clara', (0, 0, 0 if s > 0 else math.pi), q, .004); return q
def a_bordo(g, G, loc, s, n=''):
    """Una persona parada en la cubierta: el barco la mece, no camina."""
    G['g'].name = 'tripulante'; G['g'].parent = g; G['g'].location = loc; G['g'].scale = (s,)*3
    for k in ('pd', 'pi'): G[k].name = 'fija_'+k
    for k in ('bd', 'bi'): G[k].name = f"brazo{n}_{k[1]}"
def pez(loc, L, m='naranja', rot=(0, 0, 0), parent=None, m2='crema'):
    """Pez de barro esmaltado, mira hacia -Y."""
    q = grp('pez', loc, parent, rot); q.scale = (L,)*3; tube([(0, -.50, 0), (0, -.30, .01), (0, .02, .01), (0, .32, 0), (0, .42, 0)], [(.03, .05), (.15, .20), (.17, .235), (.07, .10), (.04, .07)], m, seg=14, n=5, parent=q, belly=m2, bw=.36); plate([(0, 0), (.20, .19), (.13, 0), (.20, -.19)], .05, (.025, .40, 0), m, (math.pi/2, 0, math.pi/2), q, .01); plate([(-.16, 0), (.12, 0), (.06, .15)], .04, (.02, .0, .20), m, (math.pi/2, 0, math.pi/2), q, .01); [ball(.045, (s*.125, -.30, .05), 'negro', parent=q, sub=1) for s in (-1, 1)]; return q

def barca():
    """Barca de pesca: un pescador con su caña y el canasto."""
    g = grp('cuerpo'); L, B = 1.30, .285; b, h, Y = casco(g, L, B, .22, ('turquesa', 'turquesa', 'crema', 'madera')); estela(g, L, B); [box((2*b(u)*.93, .10, .032), (0, Y(u), .205), 'madera_clara', .008, parent=g) for u in (.30, .80)]
    G = persona('piel3', 'tela_crema', manga='tela_crema'); a_bordo(g, G, (0, .16, .10), .74); H = G['h']; pelo(H, 'pelo'); q = grp('sombrero', (0, .030, .095), H, (-.34, 0, 0)); loft([(.250, 0), (.262, .008), (.250, .018), (.135, .045), (.115, .11), (.06, .15), (0, .155)], 'paja', seg=32, parent=q, rib=.02, ribn=28); ring(.130, .013, (0, 0, .050), 'equipo', parent=q, seg=24); ring(.10, .034, (0, -.01, .525), 'equipo', parent=G['g'], seg=24, sy=.95)
    m = grp('cana', (0, 0, 0), en_mano(G['bd']), (.85, 0, 0)); tube([(0, 0, -.22), (0, .005, .40), (0, -.05, .92)], [.017, .013, .006], 'madera_osc', seg=7, parent=m); tube([(0, -.05, .92), (0, -.40, .52)], [.004, .004], 'crema', seg=4, n=1, parent=m); ball(.028, (0, -.40, .50), 'fruta_roja', parent=m, sub=2); G['bi'].rotation_euler = (-.45, 0, -.30)
    q = grp('canasta', (.02, -.24, .125), g); loft(dens([(.105, 0), (.145, .06), (.150, .115), (.130, .115)], 3), 'paja', seg=24, parent=q, rib=.04, ribn=20); [pez((x, y, .135), .26, c, (.2, 0, r), q) for x, y, r, c in ((-.045, 0, .5, 'naranja'), (.045, .02, -.6, 'celeste'), (0, -.03, 2.2, 'naranja'))]
    remo(g, 'remo_d', -b(.52)*.98, Y(.52), .235, -1, .58); remo(g, 'remo_i', b(.52)*.98, Y(.52), .235, 1, .58); cyl(.014, .40, (0, Y(.965), .24), 'madera_osc', seg=7, parent=g); sheet(lambda u, v: Vector((.012*math.sin(u*6), Y(.965)+.20*u, .62-.13*v*(1-.6*u)-.02*u)), 7, 3, 'equipo', parent=g, thick=.010)

def balsa():
    """Barcaza para llevar gente: ancha, con baranda y vela grande."""
    g = grp('cuerpo'); L, B = 1.86, .43; b, h, Y = casco(g, L, B, .25, ('madera_clara', 'equipo', 'equipo', 'madera_osc'), .34, .80, .15, 'madera_osc', .52); estela(g, L, B)
    cyl(.034, 1.32, (0, .10, .12), 'madera_osc', seg=12, parent=g); [tube([(-.50, .08, z), (0, .08, z+.02), (.50, .08, z)], [.016, .022, .016], 'madera', seg=8, parent=g) for z in (1.36, .72)]; ball(.045, (0, .10, 1.46), 'oro', parent=g, sub=2)
    V = grp('vela', (0, .06, 1.35), g); sheet(lambda u, v: Vector(((u-.5)*(.94+.06*math.sin(math.pi*v)), -.17*math.sin(math.pi*v)*(1-.35*abs(2*u-1)**2), -.62*v)), 14, 10, ['crema', 'equipo'], parent=V, thick=.016, stripes=lambda i, j: 1 if (i//2) % 2 else 0)
    for s in (-1, 1): [cyl(.013, .17, (s*b(u)*.97, Y(u), h(u)), 'madera_osc', seg=7, parent=g) for u in (.28, .44, .60, .76, .90)]; tube([(s*b(u)*.97, Y(u), h(u)+.17) for u in (.28, .44, .60, .76, .90)], [.012]*5, 'madera_clara', seg=6, parent=g)
    [tube([(s*.42, Y(.80), h(.80)), (0, .10, 1.40)], [.005]*2, 'paja', seg=4, n=1, parent=g) for s in (-1, 1)]; box((2*b(.22)*.86, .11, .035), (0, Y(.22), .23), 'madera', .008, parent=g); box((2*b(.62)*.90, .11, .035), (0, Y(.62), .23), 'madera', .008, parent=g); saco((-.24, Y(.40), .15), .85, g, 'tela_crema', 2); barril((.25, Y(.38), .15), .80, g); caja((-.22, Y(.76), .15), .72, g, .2)
    G = persona('piel1', 'equipo', manga='tela_crema'); a_bordo(g, G, (.02, Y(.875), .16), .66); H = G['h']; pelo(H, 'pelo'); ring(.178, .022, (0, .004, .058), 'tela_roja', (-.18, 0, 0), parent=H, seg=30); G['bd'].rotation_euler = (-.35, 0, 0); G['bi'].rotation_euler = (-.35, 0, 0); q = grp('timon', (0, Y(.985), .40), g, (-.55, 0, 0)); tube([(0, 0, -.40), (0, 0, .30)], [.018, .014], 'madera_clara', seg=7, n=1, parent=q); plate([(-.05, -.40), (.05, -.40), (.035, -.18), (-.035, -.18)], .02, (0, .01, 0), 'madera_clara', ARR, q, .004)

def galera():
    """Barco de guerra: espolón, escudos en la borda y dos arqueras."""
    g = grp('cuerpo'); L, B = 2.02, .335; b, h, Y = casco(g, L, B, .28, ('equipo', 'oro', 'madera', 'madera_osc'), .40, .74, .26, 'oro', .62); estela(g, L, B); spike((0, Y(.03), .10), (0, Y(0)-.24, .13), .060, 'cobre', g); [ring(r, .014, (0, y, .115), 'oro', ARR, seg=16, parent=g) for r, y in ((.058, Y(0)-.02), (.040, Y(0)-.11))]
    t = grp('mascaron', (0, Y(.012), h(0)+.02), g); tube([(0, .10, -.10), (0, -.02, .06), (0, -.03, .20), (0, -.12, .28)], [.055, .050, .045, .050], 'equipo', seg=12, parent=t); tube([(0, -.09, .28), (0, -.19, .25), (0, -.27, .20)], [.055, .048, .026], 'equipo', seg=12, parent=t); [ball(.016, (s*.045, -.16, .285), 'brasa_fuerte', parent=t, sub=2) for s in (-1, 1)]; [spike((s*.030, -.08, .315), (s*.055, .02, .42), .018, 'oro', t) for s in (-1, 1)]
    tube([(0, Y(1), h(1)-.12), (0, Y(1)+.07, h(1)+.06), (0, Y(1)+.08, h(1)+.22), (0, Y(1)-.01, h(1)+.33), (0, Y(1)-.10, h(1)+.27)], [.056, .052, .044, .032, .012], 'equipo', seg=12, parent=g)
    for s in (-1, 1):
        for i, u in enumerate((.34, .44, .54, .64, .74)): e = grp('rodela', (s*(b(u)+.022), Y(u), h(u)-.035), g, (0, 0, s*math.pi/2)); loft([(.088, -.006), (.092, 0), (.085, .014), (.045, .030), (0, .036)], ('mostaza', 'crema')[i % 2], rot=ARR, seg=22, parent=e); ring(.088, .010, (0, -.004, 0), 'cobre', ARR, seg=22, parent=e); ball(.024, (0, -.036, 0), 'equipo', parent=e, sub=2)
    cyl(.034, 1.34, (0, .04, .14), 'madera_osc', seg=12, parent=g); tube([(-.46, .02, 1.36), (0, .02, 1.39), (.46, .02, 1.36)], [.015, .022, .015], 'madera', seg=8, parent=g); V = grp('vela', (0, .0, 1.36), g); sheet(lambda u, v: Vector(((u-.5)*(.88-.10*v), -.17*math.sin(math.pi*v)*(1-.35*abs(2*u-1)**2), -.58*v)), 12, 10, ['equipo', 'crema', 'oro'], parent=V, thick=.016, stripes=lambda i, j: 2 if j == 9 else 1 if 3 <= j <= 6 and 3 <= i <= 8 and (i+j) % 2 else 0)
    ball(.045, (0, .04, 1.50), 'oro', parent=g, sub=2); sheet(lambda u, v: Vector((.02*math.sin(u*6), .05+.34*u, 1.60-.11*v*(1-u)-.03*u)), 8, 3, 'equipo', parent=g, thick=.010); cyl(.010, .14, (0, .04, 1.50), 'madera_osc', seg=6, parent=g)
    for n, y, p, c in (('', Y(.245), 'piel1', 'pelo_rojo'), ('2', Y(.80), 'piel3', 'pelo')):
        G = persona(p, 'equipo', manga='tela_crema'); a_bordo(g, G, (0, y, .20), .66, n); pelo(G['h'], c, 1); ring(.178, .018, (0, .004, .062), 'mostaza', (-.18, 0, 0), parent=G['h'], seg=30); G['bi'].rotation_euler = (-.80, 0, -.15); m = en_mano(G['bi'], 1); P = [(0, -.02, -.25), (0, -.10, -.17), (0, -.045, .04), (0, -.10, .25), (0, -.02, .33)]; q = grp('arco', (0, 0, 0), m, (.80, 0, 0)); tube(P, [.010, .018, .022, .018, .010], 'madera_osc', seg=8, parent=q); tube([P[0], P[-1]], [.005, .005], 'crema', seg=4, n=1, parent=q)

GENTE.update({k: (n, 1, f) for k, n, f in (('explorador', 'Explorador a caballo', explorador), ('caballero', 'Caballero', caballero), ('barca', 'Barca de pesca', barca), ('balsa', 'Barcaza', balsa), ('galera', 'Barco de guerra', galera))})
