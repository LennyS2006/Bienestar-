"""Piezas del duelo de aldeas. Van en su propia lámina: el juego las baja recién al entrar a un duelo."""
from edificios import *
from monturas import caballo_, cabeza_caballo, pez

def torreon(loc, r, h, techo='turquesa', cara=0, flag=True, ventanas=2):
    """Torre gruesa de esquina: zócalo de piedra, corona de almenas y tapa en punta."""
    P = dens([(r*1.18, 0), (r*1.10, h*.10), (r*.94, h*.45), (r*.92, h*.80), (r*1.02, h*.90)], 5); loft(P, 'piedra_clara', loc, seg=44); R = rad(P)
    franja(R, h*.16, h*.30, techo, None, loc, seg=44); greca(R, h*.175, h*.095, 14, 'crema', None, loc, out=.010); franja(R, h*.70, h*.745, 'oro', None, loc, seg=44, out=.012)
    loft([(r*.98, 0), (r*1.26, h*.06), (r*1.28, h*.075), (r*1.28, h*.13), (r*1.12, h*.13)], 'piedra', (loc[0], loc[1], loc[2]+h*.87), seg=44)
    for i in range(10): a = TAU*(i+.5)/10; box((r*.40, r*.22, r*.34), (loc[0]+math.cos(a)*r*1.17, loc[1]+math.sin(a)*r*1.17, loc[2]+h*.99), 'piedra_clara', .02, rot=(0, 0, a+math.pi/2))
    loft([(r*.80, 0), (r*.80, h*.20)], 'yeso', (loc[0], loc[1], loc[2]+h*.97), seg=36); z = tapa(r*1.16, loc[2]+h*1.15, techo, h=r*1.55, p=2, loc=(loc[0], loc[1]), tiers=3, ribn=20, seg=60, km='oro')
    for i in range(ventanas):
        a = cara+i*math.pi/2
        for zz, q in ((.53, .085), (.36, .060)): g = grp('saetera', (loc[0]+math.sin(a)*R(h*zz)*.985, loc[1]-math.cos(a)*R(h*zz)*.985, loc[2]+h*zz), rot=(0, 0, a)); plate(arco(q*1.9, q*3.4), .04, (0, 0, -q*1.5), 'piedra', ARR, g, .010); plate(arco(q*1.05, q*2.5), .02, (0, -.032, -q*1.1), 'ventana', ARR, g, .003)
    if flag: bandera((loc[0], loc[1], z+.10), .52, w=.36)
    return z

def castillo():
    """El castillo del duelo: murallas de piedra, cuatro torreones y una torre mayor con forma de tinaja."""
    base(4, 'piedra', .10, 'yeso_osc'); z0 = .09; T = 'turquesa'
    # el cuerpo de murallas, con su adarve
    W = 1.42; P = [(W*1.05, 0), (W*1.03, .10), (W*.985, .22), (W*.965, 1.02), (W*1.01, 1.10), (W*1.01, 1.18), (W*.93, 1.18)]; loft(P, 'piedra_clara', (0, 0, z0), p=9, seg=96); R = rad(P)
    franja(R, .30, .52, T, None, (0, 0, z0), 9, seg=96); greca(R, .325, .16, 44, 'crema', None, (0, 0, z0), 9, out=.012); franja(R, .86, .91, 'oro', None, (0, 0, z0), 9, seg=96, out=.010); almenas(W*.955, z0+1.17, 36, 'piedra_clara', (0, 0), 9, .145)
    rnd = random.Random(12)
    for i in range(34):      # sillares sueltos que asoman en la piedra
        c, z = rnd.uniform(-1.0, 1.0), rnd.uniform(.12, .98)
        if .26 < z < .56 or .80 < z < .95: continue
        s = (rnd.uniform(.14, .24), .02, rnd.uniform(.07, .11)); lado = i % 2; box(s if not lado else (.02, s[0], s[2]), (c, -R(z)-.002, z0+z) if not lado else (R(z)+.002, c, z0+z), ('piedra', 'yeso_osc', 'piedra')[i % 3], .008)
    # la torre mayor
    k = (0, .16, z0+1.16); Q = dens([(.74, 0), (.86, .18), (.90, .42), (.80, .82), (.66, 1.02), (.70, 1.12), (.78, 1.16)], 5); loft(Q, 'yeso', k, seg=64); RT = rad([q for q in Q if q[1] < 1.1])
    franja(RT, .12, .22, 'oro', None, k, seg=64, out=.008); franja(RT, .50, .74, T, None, k, seg=64); greca(RT, .525, .18, 20, 'crema', None, k, out=.010); greca(RT, .26, .15, 24, 'barro', None, k, out=.008)
    zt = tapa(1.02, k[2]+1.13, T, h=.86, p=2, loc=(k[0], k[1]), tiers=3, ribn=30, seg=96, km='oro', knob=1.25); ring(1.03, .030, (k[0], k[1], k[2]+1.145), 'oro', seg=72)
    for a in (0, math.pi/2, -.72, .72+math.pi/2): ventana((k[0]+math.sin(a)*RT(.34)*.99, k[1]-math.cos(a)*RT(.34)*.99, k[2]+.36), a, .105)
    bandera((k[0], k[1], zt+.16), .86, w=.56)
    # torreones: los de atrás un poco más altos
    for x, y, h, c in ((1.30, 1.30, 1.92, math.pi/2), (-1.30, 1.30, 1.92, 0), (1.30, -1.30, 1.62, 0), (-1.30, -1.30, 1.62, 0)): torreon((x, y, z0), .37, h, T, c, True, 2 if x > 0 and y < 0 else 1)
    # el portón, con su puente y sus telas
    y = -W*.985; plate(arco(.98, 1.06), .16, (0, y+.02, z0), 'piedra', ARR, None, .03); plate(arco(.72, .86), .05, (0, y-.13, z0), 'madera', ARR, None, .012)
    for x in (-.24, -.08, .08, .24): box((.022, .02, .70-.9*x*x), (x, y-.185, z0+.02), 'madera_osc', .003)
    for z in (.20, .46): box((.70, .022, .045), (0, y-.190, z0+z), 'hierro', .006)
    for i in range(9): x = -.30+.075*i; box((.020, .022, .13), (x, y-.20, z0+.80-1.4*x*x), 'hierro', .003)
    for s in (-1, 1): ball(.030, (s*.07, y-.215, z0+.40), 'oro', sub=2); aplique((s*.62, y-.03, z0+.78), 0, 1.35); colgante((s*.86, y-.02, z0+1.04), 0, .27, .74)
    g = grp('escudo', (0, y-.17, z0+1.13)); cyl(.17, .05, (0, 0, 0), 'oro', rot=ARR, seg=30, parent=g); cyl(.125, .06, (0, 0, 0), T, rot=ARR, seg=30, parent=g); loft(dens([(.030, -.065), (.062, -.03), (.060, .02), (.030, .05), (.044, .07)], 3), 'crema', (0, -.075, 0), sy=.35, seg=18, parent=g)
    for i in range(3): box((.74, .115, .05), (0, y-.24-.12*i, .080), ('madera_clara', 'madera')[i % 2], .010)
    for yy in (-.62, .62): colgante((W*.99, yy, z0+1.04), math.pi/2, .27, .74)
    ventana((W*.985, 0, z0+.70), math.pi/2, .12)
    maceta((-.62, -1.76, .09), .85, 'rosa', 3); maceta((.64, -1.74, .09), .85, 'mostaza', 5); barril((1.76, -.30, .09), .9); caja((1.74, .10, .09), .8, rot=.2)

def herradura(loc, rot=0, s=1.0, m='oro', parent=None):
    g = grp('herradura', loc, parent, (0, 0, rot)); a = [math.pi*(-.28+1.56*i/14) for i in range(15)]; tube([(math.cos(q)*.115*s, -.02, math.sin(q)*.135*s) for q in a], [(.030*s, .020*s)]*15, m, seg=8, n=2, parent=g); [ball(.011*s, (math.cos(a[i])*.115*s, -.045*s, math.sin(a[i])*.135*s), 'madera_osc', parent=g, sub=1) for i in (1, 4, 10, 13)]
def fardo(x, y, z=.05, rot=0): g = grp('fardo', (x, y, z), rot=(0, 0, rot)); loft([(.17, 0), (.185, .03), (.185, .20), (.16, .23)], 'paja', (0, 0, 0), 1.35, .85, 5, 28, parent=g); [ring(.186, .008, (0, 0, zz), 'tela_roja', p=5, sx=1.36, sy=.86, parent=g) for zz in (.07, .16)]

def caballeriza():
    """Cuartel de caballería: establo largo con dos boxes, y un corral con un caballo ensillado."""
    base(3, 'tierra', .05, 'arena'); T = 'turquesa'; c = (-.20, .58); muro(.80, .80, (*c, .04), 'yeso', sx=1.42, sy=.98, p=6, banda='barro', gr='crema', n=34); z = tapa(.98, .83, T, h=.62, loc=c, sx=1.40, sy=1.0, tiers=2, km='oro'); y = c[1]-.80*.98
    for x, m, crin in ((-.88, 'cuero', 'crema'), (-.12, 'hollin', 'yeso_osc')):      # los boxes, cada uno con su caballo asomado
        boca((x, y+.02, .05), 0, .50, .70, 'hollin', 'madera', prof=.06); box((.52, .05, .30), (x, y-.075, .06), 'madera_clara', .012); [box((.05, .02, .28), (x+q, y-.105, .07), 'madera', .006) for q in (-.20, 0, .20)]; q = grp('asoma', (x+.02, y+.02, .25), rot=(.16, 0, .12)); q.scale = (.90,)*3; cabeza_caballo(q, m, crin, 'barro_claro' if m == 'cuero' else 'cuero', m != 'cuero')
    herradura((.40, y-.03, .60), 0, 1.25); colgante((.72, y+.02, .84), 0, .22, .54); [ventana((c[0]+.80*1.42*.985, c[1]+q, .52), math.pi/2, .11) for q in (-.34, .34)]; colgante((c[0]+.80*1.42*1.0, c[1], .84), math.pi/2, .22, .54)
    # el corral del frente
    cerca((-1.42, -1.42), (-.30, -1.42), 3, h=.36); cerca((.42, -1.42), (1.42, -1.42), 3, h=.36); cerca((1.42, -1.42), (1.42, -.38), 3, h=.36); cerca((-1.42, -1.42), (-1.42, -.30), 3, h=.36)
    for x in (-.30, .42): cyl(.050, 1.02, (x, -1.42, 0), 'madera_osc', seg=10); ball(.055, (x, -1.42, 1.05), 'oro', sub=2)
    tube([(-.30, -1.42, .92), (.06, -1.42, 1.00), (.42, -1.42, .92)], [.040]*3, 'madera_osc', seg=9); herradura((.06, -1.45, .84), 0, .92)
    g, q, h = caballo_('madera', 'crema', 'crema', 'hollin', 'madera_clara'); g.location = (.74, -.86, .05); g.rotation_euler = (0, 0, .62); g.scale = (.96,)*3; from monturas import silla; silla(g)
    fardo(-1.10, -.62, rot=.1); fardo(-.72, -.60, rot=-.12); fardo(-.92, -.61, .28, .05); b = grp('bebedero', (1.22, .62, .05)); box((.26, .74, .20), (0, 0, 0), 'madera', .02, taper=1.12, parent=b); box((.24, .70, .02), (0, 0, .192), 'agua', .004, parent=b); barril((-1.22, -1.14, .05), .95); saco((-.92, -1.20, .05), 1.0, seed=3); bandera((1.26, 1.26, .05), 1.45); marca('luz', (.40, y-.10, .55), s=.5)
    rnd = random.Random(6); [tube([(x, y_, .055), (x+.12*math.cos(a), y_+.12*math.sin(a), .065)], [.006, .004], 'paja', seg=4, n=1) for x, y_, a in [(rnd.uniform(-1.2, 1.2), rnd.uniform(-1.3, -.3), rnd.uniform(0, 6)) for _ in range(34)]]

def muelle():
    """Muelle sobre pilotes: va entero en el agua, así que no lleva piso."""
    T = 'turquesa'
    for x in (-.80, 0, .80):
        for y in (-.80, 0, .80): cyl(.062, .52 if (abs(x)+abs(y)) > 1 else .30, (x, y, -.02), 'madera_osc', seg=12); (loft([(.074, 0), (.080, .015), (.060, .05), (0, .06)], 'crema', (x, y, .50), seg=14) if abs(x)+abs(y) > 1 else None); ring(.088, .010, (x, y, .012), 'espuma', seg=18)
    [box((1.86, .075, .06), (0, y, .20), 'madera', .012) for y in (-.72, 0, .72)]
    for i in range(14): box((.118, 1.84+.05*((i*3) % 4)/3, .045), (-.858+.132*i, .0, .255), ('madera_clara', 'madera_clara', 'madera')[i*2 % 3], .008, rot=(0, 0, .012*((i*5) % 3-1)))
    # la casilla, con su techo de tapa
    c = (-.24, .30); muro(.42, .52, (*c, .29), 'yeso', n=16, seg=52, banda='barro'); tapa(.60, .80, T, h=.42, loc=c, tiers=2, seg=80, km='oro'); puerta((c[0]+.02, c[1]-.405, .30), 0, .22, .38); ventana((c[0]+.415, c[1], .62), math.pi/2, .08); bandera((c[0], c[1], 1.36), .44, w=.32)
    # la grúa, con la red colgada
    g = grp('grua', (.60, -.44, .29), rot=(0, 0, -.5)); cyl(.045, .78, (0, 0, 0), 'madera_osc', seg=10, parent=g); tube([(0, .20, .70), (0, -.18, .80), (0, -.62, .86)], [.030, .032, .022], 'madera', seg=9, parent=g); tube([(0, 0, .36), (0, -.34, .80)], [.022]*2, 'madera_osc', seg=7, n=1, parent=g); tube([(0, -.58, .86), (0, -.58, .50)], [.008]*2, 'paja', seg=5, n=1, parent=g); q = grp('red', (0, -.58, .30), g); loft(dens([(0, 0), (.10, .03), (.14, .10), (.10, .17), (.02, .22)], 3), 'paja', seg=20, rib=.10, ribn=9, parent=q); [pez((math.cos(a)*.075, math.sin(a)*.075, .15), .17, m, (.5, .3, a), q) for a, m in ((.6, 'naranja'), (2.4, 'celeste'), (4.6, 'naranja'))]
    # cosas del muelle
    barril((-.72, -.52, .30), .85); barril((-.52, -.70, .30), .75); k = caja((-.16, -.68, .30), .80, rot=.25); [pez((-.16+x, -.68+y, .53), .20, m, (0, 0, a), None) for x, y, a, m in ((-.05, .02, .4, 'naranja'), (.05, -.02, -.5, 'celeste'), (0, .05, 1.8, 'naranja'))]; ring(.10, .030, (.22, .02, .315), 'paja', seg=20); ring(.065, .028, (.22, .02, .345), 'paja', seg=18)
    f = grp('farol', (.80, .80, .50)); cyl(.014, .34, (0, 0, 0), 'cobre', seg=6, parent=f); ball(.050, (0, 0, .38), 'brasa_fuerte', parent=f, sub=2); marca('luz', (.80, .80, .70), s=.6); [ring(r, .007, (x, y, .010), 'espuma', seg=24, sy=.8) for x, y, r in ((.98, -.30, .10), (-.98, .30, .12), (.30, -1.0, .10))]

def cardumen():
    """Peces: donde se ven, se puede pescar."""
    arco_ = lambda x, y, r, a0, a1, t: tube([(x+math.cos(a0+(a1-a0)*i/12)*r, y+math.sin(a0+(a1-a0)*i/12)*r*.86, .010) for i in range(13)], [.003]+[t]*11+[.003], 'espuma', seg=6, n=2)
    [arco_(*q) for q in ((0, 0, .47, .3, 2.0, .013), (0, 0, .46, 2.7, 4.3, .012), (0, 0, .47, 4.9, 6.1, .013), (.03, .02, .30, 1.2, 2.9, .010), (.03, .02, .29, 3.9, 5.6, .011))]
    for x, y, a in ((-.24, -.20, .5), (.10, .27, .8), (.31, .00, .4), (-.33, .16, .7), (.04, -.32, .6)): q = pez((x, y, .004), .30, 'indigo_osc', (0, math.pi/2, a), None, 'indigo'); q.scale = (.03, .30, .30)
    for k, (x, y, a, m, L) in enumerate(((-.06, -.08, .55, 'naranja', .40), (.20, .10, .85, 'celeste', .34), (-.24, .10, .30, 'naranja', .32))):
        g = grp('salta', (x, y, 0), rot=(0, 0, a)); p = pez((0, 0, 0), L, m, (0, 0, 0), g)
        def fn(n, p=p, k=k, L=L): t = (n/CICLO+k/3) % 1; f = min(1, t/.62); p.location = (0, .20-.40*f, -.06+.34*math.sin(math.pi*f) if t < .62 else -.4); p.rotation_euler = (1.9*(.5-f), 0, 0); p.scale = (L,)*3 if t < .62 else (1e-4,)*3
        mueve(g, fn); fn(0)

DUELO = {'castillo': ('Castillo', 4, castillo), 'caballeriza': ('Cuartel de caballería', 3, caballeriza), 'muelle': ('Muelle', 2, muelle), 'cardumen': ('Peces', 1, cardumen)}
