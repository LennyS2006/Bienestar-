"""Árboles, plantas, rocas, decoración, terreno e iconos."""
from edificios import *

def tronco_arbol(h, r, m='madera', lean=0, roots=5, seed=1):
    tube([(0, 0, -.02), (lean*.3, 0, h*.3), (lean*.7, .01, h*.7), (lean, 0, h)], [r, r*.66, r*.52, r*.42], m, seg=12); rnd = random.Random(seed)
    for a in range(roots): t = TAU*a/roots+rnd.uniform(-.3, .3); tube([(0, 0, r*.5), (math.cos(t)*r*.8, math.sin(t)*r*.8, r*.28), (math.cos(t)*r*1.6, math.sin(t)*r*1.6, -.01)], [r*.42, r*.30, r*.08], m, seg=7)
def copa(L, mats, dens_=420, size=.10, base_=(0, 0, .55), rama='madera', scale=(1, 1, 1), droop=.25):
    for i, (x, y, z, r) in enumerate(L): tube([base_, (x*.5, y*.5, (z+base_[2])/2), (x, y, z)], [.05, .04, .03], rama, seg=6); leafball(r, (x, y, z), mats, int(dens_*r), size, i+1, scale, droop=droop)
V = ('hoja_osc', 'hoja', 'hoja_clara')
def roble(): tronco_arbol(.8, .16); copa([(0, 0, 1.18, .44), (-.34, -.1, .98, .30), (.33, .08, 1.0, .32), (.06, -.32, .94, .29), (-.05, .32, 1.02, .30), (.02, -.02, 1.52, .28)], V)
def pino(s=1, nieve=False):
    tronco_arbol(.4, .10); rnd = random.Random(2)
    for i in range(5):
        r = (.50-.085*i); z = .28+.27*i; loft([(r*.6, .05), (r, 0), (r*.98, .03), (r*.45, .24), (.06, .40)], 'pino_osc', (0, 0, z), seg=22, rib=.16, ribn=11); n = 26-4*i
        for k in range(n): a = TAU*k/n+rnd.uniform(-.1, .1); q = r*rnd.uniform(.80, 1.02); c = Vector((math.cos(a)*q, math.sin(a)*q, z+.05)); d = Vector((math.cos(a), math.sin(a), -.75)).normalized(); spike(c-d*.12+Vector((0, 0, .06)), c+d*.06, .035, ('pino', 'pino_claro')[(k+i) % 2] if not nieve or k % 3 else 'nieve', seg=5)
        if nieve: loft([(r*.55, .0), (r*.60, .02), (r*.32, .14), (.05, .27)], 'nieve', (0, 0, z+.15), seg=22, rib=.18, ribn=9)
    spike((0, 0, 1.60), (0, 0, 1.92), .09, 'nieve' if nieve else 'pino_claro', seg=8)
def pino_nevado(): pino(nieve=True)
def abedul():
    tube([(0, 0, -.02), (.03, 0, .5), (-.02, 0, 1.0), (.02, 0, 1.5)], [.085, .068, .055, .035], 'abedul', seg=12); rnd = random.Random(3)
    for i in range(15): z = .06+.075*i; a = rnd.uniform(-2.4, .9); r = .083-.028*z; tube([(math.cos(a+d)*r+.02*math.sin(z*3), math.sin(a+d)*r, z) for d in (-.55, 0, .55)], [.004, .013, .004], 'hollin', seg=5, n=2)
    copa([(0, 0, 1.36, .34), (-.22, .02, 1.10, .24), (.24, -.04, 1.16, .25), (.02, -.02, 1.70, .23), (.0, .2, 1.22, .22)], ('sauce_osc', 'sauce', 'trigo'), 520, .075, (0, 0, .85), 'abedul')
def palmera():
    P = [(0, 0, -.02), (.06, 0, .5), (.16, -.02, 1.0), (.32, -.04, 1.45)]; tube(P, [.12, .085, .072, .06], 'madera_clara', seg=12); C = spline(P, 6); [ring(.088-.0018*i, .012, c, 'madera', seg=14) for i, c in enumerate(C[1:-1])]; T = Vector(P[-1])
    for i in range(10):
        a = TAU*i/10+.2; d = Vector((math.cos(a), math.sin(a), 0)); n = Vector((-d.y, d.x, 0)); L = .78+.08*(i % 3); up_ = .34 if i % 2 else .12
        f = lambda u: T+d*L*u+Vector((0, 0, up_*math.sin(u*2.2)-.52*u*u)); tube([f(k/6) for k in range(7)], [.018, .016, .014, .011, .008, .006, .003], 'hoja_osc', seg=5, n=2)
        for s in (-1, 1): sheet(lambda u, v: f(.06+.94*u)+n*s*v*(.19*math.sin(math.pi*min(1, .12+u*.86))*(.55+.45*abs(math.cos(u*22))))+Vector((0, 0, -.11*v*v)), 24, 2, ('hoja', 'hoja_clara')[i % 2], thick=.006)
    [ball(.058, T+Vector((math.cos(a)*.09, math.sin(a)*.09, -.07)), 'madera_osc') for a in (3.6, 4.6, 5.6, .4)]
def sauce():
    tronco_arbol(.9, .17, seed=3); tube([(0, 0, .8), (-.2, -.05, 1.05), (-.34, -.05, 1.2)], [.07, .05, .03], 'madera', seg=8); leafball(.46, (0, 0, 1.30), ('sauce_osc', 'sauce', 'sauce_claro'), 220, .10, 4, (1.15, 1.15, .72)); rnd = random.Random(5)
    for i in range(40):
        a = TAU*i/40+rnd.uniform(-.06, .06); r = rnd.uniform(.44, .60); L = rnd.uniform(.55, .95); c = Vector((math.cos(a)*r, math.sin(a)*r, 1.30)); o = Vector((math.cos(a), math.sin(a), 0)); P = [c-o*.12+Vector((0, 0, .08)), c+o*.05, c+o*.09+Vector((0, 0, -L*.5)), c+o*.05+Vector((0, 0, -L))]; tube(P, [.012, .010, .008, .004], 'sauce_osc', seg=4, n=3); m = ('sauce', 'sauce_claro')[i % 2]
        S_ = spline(P[1:], 6)
        for j, q in enumerate(S_): n = Vector((-o.y, o.x, 0))*(1 if j % 2 else -1); sheet(lambda u, v: q+n*u*.085+o*.02*u+Vector((0, 0, -.075*u+(v-.5)*.045*math.sin(math.pi*min(1, u+.1)))), 2, 2, m, thick=.004)
def jacaranda(): tronco_arbol(.7, .13, 'madera_osc', seed=4); copa([(-.30, 0, 1.08, .30), (.32, .05, 1.12, .32), (0, -.28, 1.04, .27), (.02, .28, 1.12, .29), (0, 0, 1.36, .34)], ('jaca_osc', 'jaca', 'jaca_claro'), 520, .078, (0, 0, .5), 'madera_osc', (1, 1, .82)); rnd = random.Random(1); [ball(.022, (math.cos(a)*r, math.sin(a)*r, .012), ('jaca', 'jaca_claro')[i % 2], (1, 1, .35), sub=1) for i, (a, r) in enumerate([(rnd.uniform(0, 6.28), rnd.uniform(.18, .58)) for _ in range(34)])]
def ceibo(): tronco_arbol(.72, .15, seed=6); copa([(-.30, -.05, 1.0, .29), (.31, .02, 1.02, .30), (.02, -.28, .98, .27), (0, .27, 1.05, .28), (0, 0, 1.32, .35)], ('ceibo_osc', 'ceibo', 'ceibo_claro'), 500, .080, (0, 0, .5))
def otono(): tronco_arbol(.78, .15, seed=7); copa([(0, 0, 1.15, .42), (-.32, -.08, .96, .28), (.32, .06, .98, .30), (.05, -.30, .92, .27), (0, .02, 1.48, .26)], ('otono_osc', 'otono', 'otono_claro')); rnd = random.Random(2); [ball(.030, (math.cos(a)*r, math.sin(a)*r, .012), ('otono', 'otono_claro', 'otono_osc')[i % 3], (1, .7, .3), (0, 0, a), sub=1) for i, (a, r) in enumerate([(rnd.uniform(0, 6.28), rnd.uniform(.2, .6)) for _ in range(26)])]
def naranjo():
    tronco_arbol(.62, .12, seed=8); L = [(0, 0, 1.0, .40), (-.24, -.12, .88, .26), (.24, -.05, .90, .27), (0, .2, .95, .26)]; copa(L, ('pino_osc', 'pino', 'hoja'), 460, .085, (0, 0, .45)); rnd = random.Random(4)
    for i in range(17): a = rnd.uniform(-2.9, 1.1); e = rnd.uniform(-.5, .9); ball(.052, (math.cos(a)*math.cos(e)*.45, math.sin(a)*math.cos(e)*.45, .96+math.sin(e)*.40), 'naranja', sub=2)
def cipres(): tronco_arbol(.25, .08); leafball(.30, (0, 0, 1.02), ('pino_osc', 'pino', 'pino_claro'), 420, .072, 3, (.88, .88, 2.9), amp=.12, droop=-.2)
def seco():
    tronco_arbol(.8, .14, 'madera_osc', .04, seed=9); rnd = random.Random(7)
    def rama(p, d, L, r, n):
        q = p+d*L; tube([p, (p+q)/2+Vector((rnd.uniform(-.05, .05), rnd.uniform(-.05, .05), .03)), q], [r, r*.75, r*.5], 'madera_osc', seg=7, n=3)
        if n: [rama(q, (d+Vector((rnd.uniform(-.8, .8), rnd.uniform(-.8, .8), rnd.uniform(-.1, .6)))).normalized(), L*.68, r*.55, n-1) for _ in range(2)]
    for a in range(5): t = TAU*a/5+.3; rama(Vector((.03, 0, .52+.07*a)), Vector((math.cos(t), math.sin(t), .75)).normalized(), .36, .05, 2)
def hongo():
    marca('esporas', (0, 0, .75))
    for x, y, s, m in ((0, 0, 1, 'ciruela'), (.32, -.22, .5, 'turquesa'), (-.28, -.26, .38, 'mostaza')):
        g = grp('hongo', (x, y, 0)); g.scale = (s,)*3; loft(dens([(.13, 0), (.15, .08), (.09, .30), (.085, .55)], 4), 'yeso', seg=20, parent=g); loft([(.10, .56), (.36, .50), (.40, .52), (.38, .62), (.27, .78), (.12, .86), (0, .88)], m, seg=36, parent=g); loft([(.34, .515), (.10, .545)], 'hueso', seg=36, parent=g, rib=.02, ribn=36)
        [ring(r, .014, (0, 0, z), 'crema', parent=g, seg=36) for r, z in ((.365, .645), (.262, .783), (.125, .858))]; [ball(.020, (math.cos(a)*.325, math.sin(a)*.325, .722), 'crema', (1, 1, .6), parent=g, sub=2) for a in [TAU*i/11 for i in range(11)]]
def cactus():
    def seg_(P, r): tube(P, r, 'cactus', seg=14, n=5); C = spline(P, 5); [[spike(c+d*r[0]*.92, c+d*(r[0]+.055), .008, 'hueso', seg=4) for d in [Vector((math.cos(a), math.sin(a), 0)) for a in (3.6, 4.5, 5.4, .3)]] for c in C[1:-1:2]]
    seg_([(0, 0, -.02), (0, 0, .5), (0, 0, 1.0)], [.15, .15, .13]); seg_([(.05, 0, .42), (.30, 0, .45), (.33, 0, .62), (.33, 0, .82)], [.07, .085, .085, .075]); seg_([(-.05, 0, .58), (-.27, -.02, .60), (-.30, -.02, .74), (-.30, -.02, .90)], [.06, .075, .075, .065])
    for q, s in (((0, 0, 1.07), 1), ((.33, 0, .87), .75), ((-.30, -.02, .945), .7)): [ball(.032*s, (q[0]+math.cos(a)*.045*s, q[1]+math.sin(a)*.045*s, q[2]), 'rosa', (1, 1, .7), sub=2) for a in [TAU*i/6 for i in range(6)]]; ball(.028*s, (q[0], q[1], q[2]+.015), 'mostaza', sub=2)
    rock(.10, (.25, -.25, .03), 'piedra_clara', 2); rock(.07, (-.22, -.22, .02), 'piedra', 3)
def arbusto(): [leafball(r, (x, y, z), V, int(520*r), .08, i) for i, (x, y, z, r) in enumerate(((0, 0, .20, .24), (-.22, -.06, .15, .18), (.22, -.03, .16, .19)))]
def bayas(): arbusto(); rnd = random.Random(3); [ball(.034, (x+math.cos(a)*r*1.0, y+math.sin(a)*r*1.0, z+h), 'fruta_roja', sub=2) for x, y, z, r, a, h in [(*rnd.choice(((0, 0, .20, .24), (-.22, -.06, .15, .18), (.22, -.03, .16, .19))), rnd.uniform(-2.8, 1.0), rnd.uniform(-.02, .08)) for _ in range(20)]]
def flor(x, y, h, m, c='mostaza', s=1):
    tube([(x, y, 0), (x+.01, y, h*.6), (x, y, h)], [.009, .008, .007], 'hoja', seg=5, n=2); [ball(.030*s, (x+math.cos(a)*.036*s, y+math.sin(a)*.036*s, h), m, (1, 1, .45), sub=2) for a in [TAU*i/6 for i in range(6)]]; ball(.026*s, (x, y, h+.010), c, sub=2)
def flores_(ms, seed):
    rnd = random.Random(seed)
    for i in range(13): a, r = rnd.uniform(0, TAU), .36*math.sqrt(rnd.random()); flor(math.cos(a)*r, math.sin(a)*r, rnd.uniform(.12, .26), ms[i % len(ms)], s=rnd.uniform(.9, 1.25))
    for i in range(20): a, r = rnd.uniform(0, TAU), .40*math.sqrt(rnd.random()); mata(math.cos(a)*r, math.sin(a)*r, .10, 'hoja', 3, i)
def mata(x, y, h, m='hoja', n=5, seed=0): rnd = random.Random(seed); [tube([(x, y, 0), (x+math.cos(a)*h*.2, y+math.sin(a)*h*.2, h*.6), (x+math.cos(a)*h*.55, y+math.sin(a)*h*.55, h*rnd.uniform(.85, 1.1))], [.012, .009, .002], m, seg=4, n=2) for a in [rnd.uniform(0, TAU) for _ in range(n)]]
def flores_a(): flores_(('rosa', 'blanco', 'jaca_claro'), 2)
def flores_b(): flores_(('mostaza', 'ceibo_claro', 'crema'), 5)
def juncos():
    rnd = random.Random(2)
    for i in range(15):
        a, r = rnd.uniform(0, TAU), .28*math.sqrt(rnd.random()); x, y = math.cos(a)*r, math.sin(a)*r; h = rnd.uniform(.45, .80); tube([(x, y, 0), (x*1.1, y*1.1, h*.5), (x*1.3, y*1.3, h)], [.012, .010, .008], 'sauce_osc', seg=5, n=2)
        if i % 2: cyl(.026, .15, (x*1.3, y*1.3, h-.03), 'madera_osc', seg=10); spike((x*1.3, y*1.3, h+.11), (x*1.32, y*1.32, h+.20), .007, 'paja', seg=4)
    [mata(math.cos(a)*.18, math.sin(a)*.18, .42, ('sauce', 'sauce_claro')[int(a) % 2], 7, int(a*9)) for a in (0, 1.2, 2.5, 3.8, 5)]
def tocon(): tronco_arbol(.20, .17, roots=6); cyl(.150, .10, (0, 0, .15), 'madera'); [cyl(.128*k, .012+.002*i, (0, 0, .243), m, seg=24) for i, (k, m) in enumerate(((1, 'madera_clara'), (.72, 'madera'), (.62, 'madera_clara'), (.34, 'madera'), (.24, 'madera_clara')))]; [(loft([(.05, 0), (.06, .02), (.03, .05), (0, .06)], 'granate', (x, y, z), seg=14), cyl(.02, z, (x, y, 0), 'yeso', seg=8)) for x, y, z in ((.22, -.12, .08), (.28, -.03, .05))]
def lena(): [tronco((-.34+.02*(i % 2), y, z), (.34, y, z), .085) for i, (y, z) in enumerate(((-.19, .085), (0, .085), (.19, .085), (-.095, .24), (.095, .24), (0, .39)))]
def roca_a(): rock(.24, (0, 0, .12), 'piedra', 1); rock(.13, (.22, -.14, .06), 'piedra_clara', 2); mata(-.18, -.16, .14)
def roca_b(): rock(.42, (0, .05, .22), 'piedra', 3, (1, 1, 1)); rock(.30, (-.32, -.12, .13), 'piedra_osc', 4); rock(.20, (.30, -.24, .08), 'piedra_clara', 5); leafball(.13, (.02, .02, .50), ('hoja_osc', 'musgo', 'hoja_clara'), 40, .06, 2, (1.2, 1.2, .5)); mata(.10, -.36, .16)
def veta_oro(): roca_b_base(); rnd = random.Random(2); [rock(rnd.uniform(.055, .10), (math.cos(a)*r, math.sin(a)*r-.02, z), 'oro', i) for i, (a, r, z) in enumerate([(rnd.uniform(-2.6, .9), rnd.uniform(.28, .38), rnd.uniform(.10, .42)) for _ in range(15)])]; [rock(.07, (x, y, .04), 'oro', i+20) for i, (x, y) in enumerate(((.38, -.36), (-.10, -.44), (.28, -.44)))]
def roca_b_base(): rock(.42, (0, .05, .22), 'piedra_osc', 3, (1, 1, 1)); rock(.28, (-.30, -.08, .12), 'piedra', 4); rock(.24, (.28, -.12, .10), 'piedra', 6)
def veta_cristal():
    marca('brillo', (0, 0, .55)); rock(.34, (0, .02, .06), 'piedra_osc', 3, (1.2, 1.2, .6)); [crystal((x*.5, y*.5, .05), (x*1.3, y*1.3, h), r, m) for x, y, h, r, m in ((0, .02, .95, .13, 'cristal'), (-.24, -.04, .66, .10, 'jaca_claro'), (.24, .0, .72, .105, 'cristal'), (.10, -.26, .50, .085, 'jaca_claro'), (-.14, -.26, .40, .07, 'cristal'), (.34, -.20, .34, .06, 'jaca_claro'), (-.38, -.16, .30, .055, 'cristal'))]
from dragones import crystal
def barro_fresco():
    loft([(.44, 0), (.46, .02), (.40, .07), (.30, .09)], 'barro_osc', seg=40, rib=.08, ribn=7); [blob(r, (x, y, z), m, .16, seed=i, scale=(1.1, 1, .75), sub=3) for i, (x, y, z, r, m) in enumerate(((0, .04, .16, .22, 'barro'), (-.18, -.12, .12, .14, 'barro_claro'), (.19, -.08, .12, .15, 'barro')))]; g = grp('pala', (.10, -.02, .22), rot=(.5, .35, 0)); cyl(.017, .55, (0, 0, .08), 'madera_clara', seg=8, parent=g); loft([(.0, -.10), (.06, -.05), (.075, .06), (.03, .12)], 'cobre', sy=.18, seg=14, parent=g)

# ---------------------------------------------------------------- decoración
def pozo():
    loft([(.30, 0), (.31, .30), (.33, .33), (.33, .38), (.25, .38), (.24, .10)], 'piedra', seg=36); franja(lambda z: .307, .12, .22, 'turquesa', seg=36); cyl(.24, .02, (0, 0, .24), 'agua', seg=30); [cyl(.026, .62, (s*.27, 0, .34), 'madera', seg=8) for s in (-1, 1)]; tube([(-.30, 0, .78), (.30, 0, .78)], [.022]*2, 'madera_osc', seg=8, n=1); tapa(.40, .93, 'mostaza', p=4, tiers=2, h=.30, seg=72); tube([(.03, 0, .78), (.03, 0, .52)], [.006]*2, 'paja', seg=4, n=1); loft([(.05, 0), (.07, .11), (.06, .11)], 'madera_clara', (.03, 0, .41), seg=12)
def fuente():
    marca('agua', (0, 0, .82)); loft([(.86, 0), (.90, .03), (.90, .22), (.94, .25), (.94, .30), (.80, .30), (.78, .14)], 'piedra_clara', seg=56); franja(lambda z: .902, .06, .19, 'turquesa', seg=56); greca(lambda z: .902, .07, .11, 26, 'crema', out=.010); cyl(.80, .02, (0, 0, .22), 'agua', seg=48); loft(dens([(.16, .2), (.10, .34), (.09, .55), (.14, .66), (.42, .74), (.46, .80), (.40, .80), (.30, .76)], 3), 'barro', seg=40); cyl(.38, .02, (0, 0, .775), 'agua', seg=36); loft(dens([(.06, .78), (.05, 1.0), (.16, 1.08), (.20, 1.13), (.16, 1.13)], 3), 'turquesa', seg=28); ball(.06, (0, 0, 1.17), 'espuma', sub=2)
    for i in range(8): a = TAU*i/8; d = Vector((math.cos(a), math.sin(a), 0)); tube([d*.42+Vector((0, 0, .80)), d*.54+Vector((0, 0, .78)), d*.62+Vector((0, 0, .50)), d*.64+Vector((0, 0, .23))], [.018, .020, .018, .022], 'espuma', seg=6); ring(.06, .008, d*.64+Vector((0, 0, .24)), 'espuma', seg=14)
def farol(): marca('luz', (0, 0, .98), s=1.5); loft([(.09, 0), (.10, .03), (.04, .10), (.028, .20), (.026, .80), (.05, .84), (.03, .88)], 'cobre', seg=16); ball(.10, (0, 0, .98), 'brasa_fuerte', (1, 1, 1.1)); [tube([(math.cos(a)*.06, math.sin(a)*.06, .87), (math.cos(a)*.115, math.sin(a)*.115, .98), (math.cos(a)*.06, math.sin(a)*.06, 1.09)], [.009]*3, 'cobre', seg=5, n=3) for a in [TAU*i/6 for i in range(6)]]; loft([(.12, 0), (.13, .01), (.07, .07), (.02, .10), (.03, .13), (0, .15)], 'cobre', (0, 0, 1.08), seg=18)
def banco(): [box((.70, .10, .035), (0, -.10+.115*i, .20), 'madera_clara', .008) for i in range(3)]; [box((.70, .03, .09), (0, .165, .30+.12*i), 'madera_clara', .008) for i in range(2)]; [loft([(.05, 0), (.07, .06), (.05, .20)], 'barro', (s*.26, y, 0), seg=14) for s in (-1, 1) for y in (-.08, .10)]; [box((.05, .035, .34), (s*.26, .185, .18), 'madera', .008) for s in (-1, 1)]
def estatua():
    [loft([(w, 0), (w+.02, .02), (w, h)], m, (0, 0, z), p=5, seg=44) for w, h, m, z in ((.40, .14, 'piedra', 0), (.30, .26, 'piedra_clara', .13))]; loft(dens([(.10, 0), (.24, .12), (.27, .30), (.20, .48), (.12, .56), (.17, .64), (.12, .64)], 4), 'cobre', (0, 0, .39), seg=36); P = [(.30*math.cos(a), .30*math.sin(a), .44+.075*i) for i, a in enumerate([4.2-.62*k for k in range(10)])]; tube(P, [.015, .03, .045, .055, .06, .06, .058, .052, .046, .044], 'turquesa', seg=10); e = Vector(P[-1]); d = (Vector(P[-1])-Vector(P[-2])).normalized(); ball(.075, e+d*.05, 'turquesa', (.9, .9, .85)); ball(.05, e+d*.12+Vector((0, 0, -.01)), 'turquesa'); [spike(e+Vector((0, 0, .05)), e-d*.12+Vector((s*.05, s*.02, .16)), .018, 'mostaza') for s in (-1, 1)]; [ball(.014, e+d*.09+Vector((d.y*s*.05, -d.x*s*.05, .045)), 'brasa_fuerte', sub=2) for s in (-1, 1)]; box((.24, .02, .10), (0, -.31, .20), 'oro', .008)
def estandarte(): loft([(.12, 0), (.13, .05), (.06, .09)], 'piedra', p=4, seg=20); cyl(.022, 1.35, (0, 0, .06), 'madera_osc', seg=8); perilla((0, 0, 1.40), .34); colgante((0, -.02, 1.30), 0, .34, .72)
def carreta():
    g = grp('carreta', (0, 0, 0), rot=(0, 0, 0)); rueda(g, -.27, .10, .22, .22); rueda(g, .27, .10, .22, .22); box((.46, .80, .05), (0, .04, .24), 'madera', .012, parent=g); [box((.03, .80, .17), (s*.225, .04, .28), 'madera_clara', .01, parent=g) for s in (-1, 1)]; [box((.44, .03, .17), (0, y, .28), 'madera_clara', .01, parent=g) for y in (-.35, .43)]; [tube([(s*.15, -.34, .27), (s*.13, -.85, .20)], [.022, .018], 'madera_osc', parent=g, seg=7, n=1) for s in (-1, 1)]; rnd = random.Random(3); [ball(.075, (rnd.uniform(-.14, .14), rnd.uniform(-.24, .32), .33+rnd.uniform(0, .12)), 'naranja', (1, 1, .8), parent=g, sub=2) for i in range(20)]; cyl(.03, .20, (0, -.72, 0), 'madera_osc', seg=8, parent=g)
def d_barril(): barril((0, 0, 0), 1.25)
def d_caja(): caja((-.06, 0, 0), 1.15, rot=.15); caja((.22, -.20, 0), .75, rot=-.3)
def fogata():
    [rock(.075, (math.cos(a)*.26, math.sin(a)*.26, .03), ('piedra', 'piedra_osc', 'piedra_clara')[i % 3], i) for i, a in enumerate([TAU*k/10 for k in range(10)])]; [tronco((math.cos(a)*.19, math.sin(a)*.19, .03), (math.cos(a)*-.02, math.sin(a)*-.02, .25), .035) for a in [TAU*k/5+.2 for k in range(5)]]; flame((0, 0, .06), .15); flame((.09, -.05, .05), .085); flame((-.09, -.04, .05), .09)
def cartel(): cyl(.03, .72, (0, 0, 0), 'madera', seg=8); plate([(-.26, 0), (.18, 0), (.29, .085), (.18, .17), (-.26, .17)], .035, (0, -.03, .46), 'madera_clara', ARR, bevel=.01); plate([(.22, 0), (-.14, 0), (-.24, .07), (-.14, .14), (.22, .14)], .035, (0, -.03, .27), 'mostaza', ARR, bevel=.01); [box((.24, .008, .018), (-.05, -.068, z), 'madera_osc', .002) for z in (.52, .57)]; box((.18, .008, .018), (.05, -.068, .33), 'madera_osc', .002); perilla((0, 0, .71), .28)
def cerca_x(): cerca((-.5, 0), (.5, 0), 3, h=.34)
def cerca_y(): cerca((0, -.5), (0, .5), 3, h=.34)
def puente():
    f = lambda u: .10+.26*math.sin(math.pi*u)
    for i in range(15): u = (i+.5)/15; sl = math.atan(.26*math.pi*math.cos(math.pi*u)/2); box((.72, .125, .045), (0, -1+2*u, f(u)), ('madera_clara', 'madera')[i % 4 == 0], .008, rot=(sl, 0, 0))
    for s in (-1, 1):
        tube([(s*.33, -1+2*k/8, f(k/8)-.03) for k in range(9)], [.045]*9, 'madera_osc', seg=8, n=3); [(cyl(.03, .36, (s*.35, y, f((y+1)/2)-.02), 'madera_osc', seg=8), ball(.04, (s*.35, y, f((y+1)/2)+.35), 'cobre', sub=2)) for y in (-.92, -.46, 0, .46, .92)]; tube([(s*.35, -.92+1.84*k/8, f(.04+.92*k/8)+.28) for k in range(9)], [.016]*9, 'paja', seg=6, n=3); [box((.18, .18, .16), (s*.32, y, 0), 'piedra', .02) for y in (-.92, .92)]
def macetas(): maceta((-.18, .06, 0), 1.25, 'rosa', 2); maceta((.17, -.04, 0), 1.0, 'mostaza', 5); vasija((-.02, -.26, 0), .75, 'turquesa', 0, banda='crema'); vasija((.28, .24, 0), .9, 'barro', 2)
def arco_flores():
    [(cyl(.04, .95, (s*.46, 0, 0), 'madera', seg=10), vasija((s*.46, -.0, 0), .95, 'barro', 1)) for s in (-1, 1)]; P = [(.46*math.cos(a), 0, .95+.46*math.sin(a)) for a in [math.pi*i/10 for i in range(11)]]; tube(P, [.035]*11, 'madera', seg=8, n=2)
    L = [Vector((s*.46, 0, .30+.16*i)) for s in (-1, 1) for i in range(4)]+[Vector(p) for p in P]; rnd = random.Random(4)
    for i, c in enumerate(L): leafball(.11, c, V, 44, .055, i); [ball(.030, c+Vector((rnd.uniform(-.10, .10), -.085-rnd.uniform(0, .03), rnd.uniform(-.08, .09))), ('rosa', 'rosa_claro', 'ceibo_claro')[k], sub=2) for k in range(3)]
def espantapajaros():
    cyl(.028, .95, (0, 0, 0), 'madera', seg=8); tube([(-.34, 0, .66), (.34, 0, .66)], [.022]*2, 'madera_clara', seg=7, n=1); loft([(.15, .34), (.17, .38), (.13, .60), (.07, .72)], 'tela_azul', seg=20); box((.10, .01, .10), (-.03, -.145, .42), 'tela_mostaza', .002); [tube([(s*.08, 0, .67), (s*.30, 0, .655)], [.055, .05], 'tela_azul', seg=10, n=1) for s in (-1, 1)]; [spike((s*.31, 0, .655), (s*(.42), .03*k, .655+.04*k), .014, 'paja', seg=4) for s in (-1, 1) for k in (-1, 0, 1)]; [spike((math.cos(a)*.12, math.sin(a)*.12, .36), (math.cos(a)*.17, math.sin(a)*.17, .24), .014, 'paja', seg=4) for a in [TAU*k/12 for k in range(12)]]
    vasija((0, 0, .72), 1.08, 'barro', 1); [cyl(.018, .01, (s*.055, -.172, .82), 'hollin', rot=ARR, seg=10) for s in (-1, 1)]; tube([(-.05, -.165, .775), (0, -.176, .762), (.05, -.165, .775)], [.007]*3, 'hollin', seg=5); loft([(.24, 0), (.25, .012), (.13, .035), (.11, .13), (.05, .20), (0, .21)], 'paja', (0, .01, .94), seg=26, rib=.03, ribn=20)
def totem():
    z = 0
    for r, h, m, b in ((.26, .30, 'barro', 'crema'), (.21, .27, 'turquesa', 'mostaza'), (.17, .24, 'mostaza', 'granate')):
        P = dens([(r*.72, 0), (r, h*.42), (r*.96, h*.68), (r*.66, h)], 4); loft(P, m, (0, 0, z), seg=32); R = rad(P); franja(R, h*.40, h*.58, b, None, (0, 0, z), seg=32); [(ball(.030, (s*r*.42, -r*.88, z+h*.76), 'blanco', (1, .6, 1), sub=2), ball(.016, (s*r*.42, -r*.88-.018, z+h*.76), 'negro', (1, .6, 1), sub=2)) for s in (-1, 1)]; box((r*.6, .02, .035), (0, -r*.93, z+h*.18), 'hollin', .004); z += h-.01
    [sheet(lambda u, v: Vector((s*(.10+.26*u), .02, z-.10+.20*u+(v-.5)*.15*(1-.5*u))), 4, 3, 'granate', thick=.03) for s in (-1, 1)]; tapa(.17, z-.01, 'granate', p=2, tiers=2, h=.14, ribn=12, seg=40)

NATURALEZA = {k: (n, 1, f) for k, n, f in (('roble', 'Roble', roble), ('pino', 'Pino', pino), ('pino_nevado', 'Pino nevado', pino_nevado), ('abedul', 'Abedul', abedul), ('palmera', 'Palmera', palmera), ('sauce', 'Sauce llorón', sauce), ('jacaranda', 'Jacarandá', jacaranda), ('ceibo', 'Ceibo rojo', ceibo), ('otono', 'Árbol de otoño', otono), ('naranjo', 'Naranjo', naranjo), ('cipres', 'Ciprés', cipres), ('arbol_seco', 'Árbol seco', seco), ('hongo', 'Hongos gigantes', hongo), ('cactus', 'Cactus en flor', cactus), ('arbusto', 'Arbusto', arbusto), ('bayas', 'Arbusto de bayas', bayas), ('flores_a', 'Flores rosadas', flores_a), ('flores_b', 'Flores doradas', flores_b), ('juncos', 'Juncos', juncos), ('tocon', 'Tocón', tocon), ('lena', 'Leña apilada', lena), ('roca_a', 'Roca chica', roca_a), ('roca_b', 'Roca grande', roca_b), ('veta_oro', 'Veta de oro', veta_oro), ('veta_cristal', 'Veta de cristal', veta_cristal), ('barro_fresco', 'Yacimiento de barro', barro_fresco))}
DECO = {k: (n, c, f) for k, n, c, f in (('pozo', 'Pozo', 1, pozo), ('fuente', 'Fuente', 2, fuente), ('farol', 'Farol', 1, farol), ('banco', 'Banco', 1, banco), ('estatua', 'Estatua del dragón enroscado', 1, estatua), ('estandarte', 'Estandarte', 1, estandarte), ('carreta', 'Carreta de calabazas', 1, carreta), ('barril', 'Barril', 1, d_barril), ('caja', 'Cajas', 1, d_caja), ('fogata', 'Fogata', 1, fogata), ('cartel', 'Cartel', 1, cartel), ('cerca_x', 'Cerca, tramo este', 1, cerca_x), ('cerca_y', 'Cerca, tramo norte', 1, cerca_y), ('puente', 'Puente', 2, puente), ('macetas', 'Macetas', 1, macetas), ('arco_flores', 'Arco de flores', 1, arco_flores), ('espantapajaros', 'Espantapájaros', 1, espantapajaros), ('totem', 'Tótem de vasijas', 1, totem))}

# ---------------------------------------------------------------- terreno (losas planas de una casilla, sin sombra)
def suelo(m, alto=0):
    e = .5+2.0/PPU
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=e); link(bm, m, smooth=False)
    if alto: box((1, 1, alto), (0, 0, -alto-.004), 'tierra', .0001); [rock(random.Random(i).uniform(.04, .08), (x, y, z), 'piedra', i) for i, (x, y, z) in enumerate(((-.2, -.5, -.25), (.25, -.5, -.38), (.5, .1, -.2), (.5, -.25, -.40), (.5, .35, -.36)))]
def pinta(ms, n, seed, s=(.05, .12), lim=.36, sx=1.0, h=.004):
    rnd = random.Random(seed)
    for i in range(n): r = rnd.uniform(*s); loft([(r, 0), (r*.9, h)], ms[i % len(ms)], (rnd.uniform(-lim, lim), rnd.uniform(-lim, lim), 0), sx, 1, 2, 16, rib=.2, ribn=5, rot=(0, 0, rnd.uniform(0, 6)))
def t_pasto(v):
    suelo('pasto'); rnd = random.Random(v)
    if v: [mata(rnd.uniform(-.36, .36), rnd.uniform(-.36, .36), rnd.uniform(.05, .08), ('pasto_claro', 'pasto_osc')[i % 2], 4, i+v*9) for i in range(12)]
    if v == 2: [flor(rnd.uniform(-.34, .34), rnd.uniform(-.34, .34), .06, ('blanco', 'rosa', 'mostaza')[i % 3], 'mostaza', .62) for i in range(7)]
def t_tierra(): suelo('tierra'); pinta(('tierra_osc', 'barro_osc'), 7, 2, (.03, .07)); [rock(.022, (x, y, .005), 'piedra', i) for i, (x, y) in enumerate(((-.2, .1), (.25, -.2), (.05, .3), (-.3, -.28)))]
def t_camino():
    suelo('yeso_osc'); n = 4
    for i in range(n):
        for j in range(n): rnd = random.Random(i*7+j); o = .125*(j % 2)-.0625; x = ((i+.5)/n-.5+o); a = 1/n*.43; loft([(a, -.01), (a, .012), (a*.86, .022)], ('piedra_clara', 'piedra', 'yeso')[rnd.randrange(3)], (x, (j+.5)/n-.5, 0), 1 if abs(x) < .4 else .74, 1, 4, 22) if abs(x)+a*(1 if abs(x) < .4 else .74) < .51 else None
def t_losa(): suelo('yeso_osc'); [(box((.485, .485, .014), (x, y, 0), ('barro', 'barro_claro')[(x > 0) ^ (y > 0)], .008), loft([(.09, 0), (.085, .006)], 'crema', (x, y, .013), p=1.2, seg=16)) for x in (-.25, .25) for y in (-.25, .25)]
def t_arena(): suelo('arena'); [tube([(-.36+.05*i % .1, -.32+.16*i, .0), (-.1, -.29+.16*i, .004), (.12, -.34+.16*i, .004), (.36, -.31+.16*i, .0)], [(.006, .004), (.014, .008), (.014, .008), (.006, .004)], 'yeso_osc', seg=5) for i in range(5)]
def t_agua(m='agua'): suelo(m); [tube([(x-L, y, .0), (x-L*.4, y+.025, .002), (x+L*.4, y-.015, .002), (x+L, y+.01, .0)], [(.003, .003), (.011, .004), (.011, .004), (.003, .003)], 'espuma', seg=5) for x, y, L in ((-.16, .22, .14), (.20, .02, .12), (-.10, -.20, .10), (.24, -.30, .09))]
def t_nieve(): suelo('nieve'); pinta(('hielo',), 4, 3, (.03, .06), h=.002); [ball(.05, (x, y, -.01), 'nieve', (1.6, 1.2, .5), sub=2) for x, y in ((-.22, .18), (.2, -.12), (.05, .30), (-.18, -.26))]
def t_seco():
    """Barro seco: placas irregulares (Voronoi) que llegan al borde para que empalmen con la vecina."""
    suelo('barro_osc'); rnd = random.Random(11); n = 4; e = .5+2.0/PPU; gap = .011
    S_ = [((i+.5)/n-.5+rnd.uniform(-.085, .085), (j+.5)/n-.5+rnd.uniform(-.085, .085)) for i in range(n) for j in range(n)]
    for i, p in enumerate(S_):
        Q = [(-e, -e), (e, -e), (e, e), (-e, e)]
        for j, q in enumerate(S_):
            if i == j: continue
            dx, dy = q[0]-p[0], q[1]-p[1]; L = math.hypot(dx, dy); d = lambda v: ((v[0]-p[0])*dx+(v[1]-p[1])*dy)/L-(L/2-gap); R = []
            for a, b in zip(Q, Q[1:]+Q[:1]):
                da, db = d(a), d(b)
                if da <= 0: R.append(a)
                if da*db < 0: t = da/(da-db); R.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))
            Q = R
        plate(Q, .010, (0, 0, .001), ('yeso_osc', 'arena', 'yeso_osc')[i % 3], bevel=.003)
def t_cultivo(): suelo('tierra_osc'); [loft([(.095, -.02), (.09, .02), (.05, .05), (0, .055)], 'tierra', (-.375+.25*i, 0, 0), 1, 5.1, 6, 30) for i in range(4)]
def bloque(m): suelo(m, .55); m == 'pasto' and [mata(x, y, .07, 'pasto_claro', 4, i) for i, (x, y) in enumerate(((-.3, .2), (.1, -.2), (.3, .3), (-.1, .0)))]
TERRENO = {k: (n, 1, f) for k, n, f in (('pasto_1', 'Pasto liso', lambda: t_pasto(0)), ('pasto_2', 'Pasto con matas', lambda: t_pasto(1)), ('pasto_3', 'Pasto florido', lambda: t_pasto(2)), ('tierra', 'Tierra', t_tierra), ('camino', 'Camino empedrado', t_camino), ('losa', 'Losa de barro', t_losa), ('arena', 'Arena', t_arena), ('agua', 'Agua', t_agua), ('agua_honda', 'Agua honda', lambda: t_agua('agua_osc')), ('nieve', 'Nieve', t_nieve), ('seco', 'Suelo agrietado', t_seco), ('cultivo', 'Tierra de cultivo', t_cultivo), ('bloque_pasto', 'Bloque de pasto', lambda: bloque('pasto')), ('bloque_arena', 'Bloque de arena', lambda: bloque('arena')), ('bloque_nieve', 'Bloque de nieve', lambda: bloque('nieve')))}

# ---------------------------------------------------------------- iconos (de frente a la cámara, sin sombra)
def frente(): return grp('icono', rot=(-ELEV, 0, math.pi/4))
def moneda(g, x=0, y=0, z=0, r=.3): q = grp('moneda', (x, y, z), g); loft([(r*.92, 0), (r, .02), (r, .06), (r*.92, .08), (r*.80, .08), (r*.78, .062)], 'oro', rot=ARR, parent=q, seg=36); cyl(r*.80, .07, (0, 0, 0), 'mostaza', rot=ARR, parent=q, seg=36); loft([(r*.18, -r*.40), (r*.40, -r*.12), (r*.36, r*.12), (r*.18, r*.26), (r*.27, r*.38)], 'oro', (0, -.075, 0), sy=.10, parent=q, seg=20)
def i_moneda(): g = frente(); moneda(g, .12, .08, .08, .26); moneda(g, -.08, -.08, -.05, .30)
def i_madera(): g = frente(); h = grp('l', rot=(.35, 0, .5), parent=g); [tronco((-.36, y, z), (.36, y, z), .13, parent=h) for y, z in ((-.13, -.13), (.13, -.13), (0, .10))]
def i_piedra(): g = frente(); rock(.27, (-.08, 0, .02), 'piedra', 3, (1, 1, .95), g); rock(.17, (.22, -.10, -.10), 'piedra_clara', 5, parent=g); rock(.12, (-.27, -.16, -.15), 'piedra_osc', 6, parent=g)
def i_comida():
    g = frente(); loft(dens([(.12, -.28), (.32, -.14), (.36, .02), (.33, .02), (.28, -.06)], 3), 'turquesa', parent=g, seg=36); [ball(.105, p, m, parent=g) for p, m in (((-.16, -.05, .08), 'fruta_roja'), ((.05, -.12, .09), 'naranja'), ((.19, .02, .09), 'fruta_roja'), ((-.02, .10, .12), 'naranja'))]; loft([(.03, 0), (.065, .10), (.05, .24), (0, .32)], 'trigo', (.06, .06, .12), rot=(0, .35, 0), parent=g, seg=12); loft([(.03, 0), (.065, .10), (.05, .24), (0, .32)], 'trigo', (-.10, .08, .12), rot=(0, -.3, 0), parent=g, seg=12)
def i_barro(): g = frente(); blob(.29, (0, 0, -.06), 'barro', .14, seed=2, scale=(1.15, 1, .80), parent=g); blob(.15, (.14, -.14, .14), 'barro_claro', .12, seed=4, parent=g); blob(.11, (-.24, -.18, -.16), 'barro_osc', .12, seed=6, parent=g)
def i_brasa(): g = frente(); loft([(0, -.36), (.27, .04), (.27, .10), (.16, .24), (0, .26)], 'gema', parent=g, seg=8, smooth=False); loft([(0, -.18), (.13, .04), (.08, .12), (0, .13)], 'brasa_fuerte', (0, -.14, 0), parent=g, seg=8, smooth=False)
def i_humo(): g = frente(); vasija((0, 0, -.36), 1.05, 'ciruela', 1, g, 'mostaza'); [blob(r, p, m, .2, seed=i, parent=g) for i, (p, r, m) in enumerate((((-.02, -.04, .02), .13, 'jaca'), ((.11, -.04, .16), .11, 'jaca_claro'), ((.02, -.04, .29), .08, 'jaca_claro')))]
def estrella(g, r, m, loc=(0, 0, 0), h=.10): P = [((r if i % 2 == 0 else r*.52)*math.sin(TAU*i/10), (r if i % 2 == 0 else r*.52)*math.cos(TAU*i/10)) for i in range(10)]; plate(P, h, (loc[0], loc[1]+h/2, loc[2]), m, ARR, g, .03)
def i_estrella(): g = frente(); estrella(g, .38, 'mostaza', h=.14); estrella(g, .22, 'crema', (0, -.05, 0), .08)
def i_corazon():
    g = frente(); P = [(.36*math.sin(t)**3, .36*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/16) for t in [TAU*i/48 for i in range(48)]]; bm = bmesh.new(); n = 6; rings = []
    for k in range(n+1): f = math.cos(math.pi/2*k/n); d = -.17*math.sin(math.pi/2*k/n); rings.append([bm.verts.new((x*(.25+.75*f), d, z*(.25+.75*f)+.02*(1-f))) for x, z in P])
    for a, b in zip(rings, rings[1:]): [bm.faces.new((a[i], a[(i+1) % 48], b[(i+1) % 48], b[i])) for i in range(48)]
    bm.faces.new(rings[-1]); bm.faces.new(rings[0][::-1]); link(bm, 'granate', parent=g); ball(.05, (-.15, -.155, .17), 'blanco', (1.2, .3, .8), parent=g, rot=(0, .6, 0))
def i_poblacion():
    g = frente()
    for x, y, s, m, p in ((.17, .14, .85, 'tela_mostaza', 'piel3'), (-.10, -.05, 1.05, 'equipo', 'piel2')): loft([(.20*s, -.34), (.22*s, -.28), (.17*s, -.10), (.09*s, .0)], m, (x, y, 0), parent=g, seg=26, sy=.7); ball(.155*s, (x, y, .12*s), p, parent=g); loft([(.165*s, 0), (.17*s, .02), (.13*s, .10*s), (.05*s, .15*s), (.05*s, .19*s), (0, .2*s)], 'barro' if m == 'equipo' else 'pelo', (x, y, .15*s), parent=g, seg=26); [ball(.018*s, (x+q*.055*s, y-.147*s, .115*s), 'negro', parent=g, sub=2) for q in (-1, 1)]
def i_reloj(): g = frente(); [loft([(.22, 0), (.23, .02), (.21, .05)], 'madera', (0, 0, z), parent=g, seg=30) for z in (-.36, .31)]; loft(dens([(.16, -.31), (.17, -.22), (.03, 0), (.17, .22), (.16, .31)], 5), 'hielo', parent=g, seg=28); loft([(.17, -.31), (.172, -.24), (.03, -.09), (0, -.08)], 'mostaza', parent=g, seg=28, scale=1.02); [tube([(math.cos(a)*.20, math.sin(a)*.20, -.32), (math.cos(a)*.20, math.sin(a)*.20, .33)], [.016]*2, 'cobre', parent=g, seg=7, n=1) for a in (.6, 2.5, 3.9, 5.5)]
def i_cofre():
    g = frente(); q = grp('c', (0, 0, -.30), g, (0, 0, .25)); box((.62, .42, .30), (0, 0, 0), 'madera', .02, parent=q); H = [(.21*math.cos(math.pi*i/12), .21*math.sin(math.pi*i/12)) for i in range(13)]; t = grp('t', (0, .0, .30), q); plate(H, .62, (-.31, 0, 0), 'madera_clara', (math.pi/2, 0, math.pi/2), t, .012); [(plate([(x*1.06, y*1.06) for x, y in H], .07, (s*.24-.035, 0, 0), 'cobre', (math.pi/2, 0, math.pi/2), t, .01), box((.07, .45, .30), (s*.24, 0, 0), 'cobre', .01, parent=q)) for s in (-1, 1)]; box((.64, .44, .05), (0, 0, .275), 'cobre', .01, parent=q); box((.13, .05, .15), (0, -.22, .22), 'oro', .012, parent=q); ball(.025, (0, -.25, .30), 'hollin', parent=q, sub=2)
def i_ataque():
    g = frente()
    for s in (-1, 1): q = grp('e', (0, .05*s, 0), g, (0, s*.72, 0)); plate([(-.055, 0), (.055, 0), (.05, .52), (0, .62), (-.05, .52)], .035, (0, .017, -.16), 'acero', ARR, q, .012); box((.24, .07, .055), (0, 0, -.20), 'oro', .015, parent=q); cyl(.032, .15, (0, 0, -.35), 'cuero', parent=q, seg=10); ball(.045, (0, 0, -.37), 'granate', parent=q, sub=2)
def i_defensa(): g = frente(); loft([(.36, -.02), (.38, .0), (.36, .045), (.24, .10), (.10, .13)], 'turquesa', rot=ARR, parent=g, seg=44); ring(.365, .028, (0, -.02, 0), 'cobre', ARR, parent=g, seg=44); [plate([(-.05, .16), (.05, .16), (0, .30)], .02, (0, -.108, 0), 'crema', (math.pi/2, TAU*i/10, 0), g, 0) for i in range(10)]; loft([(.10, 0), (.12, .03), (.07, .08), (0, .10)], 'cobre', (0, -.11, 0), rot=ARR, parent=g, seg=24)
def i_construir(): g = frente(); q = grp('m', (0, 0, 0), g, (0, .65, 0)); cyl(.045, .62, (0, 0, -.38), 'madera_clara', parent=q, seg=12); box((.40, .19, .20), (0, 0, .15), 'hierro', .035, parent=q); [box((.05, .21, .22), (s*.12, 0, .14), 'cobre', .015, parent=q) for s in (-1, 1)]
def i_mapa(): g = frente(); q = grp('m', (0, 0, 0), g, (.0, -.10, .15)); f = lambda x: .06*(1 if int((x+.5)*4) % 2 else -1)*abs(((x+.5)*4 % 1)-.5)*2; sheet(lambda u, v: Vector((.72*(u-.5), .07*math.sin(u*TAU*1.5), .52*(v-.5))), 24, 8, ['yeso', 'barro_claro'], parent=q, thick=.02, stripes=lambda i, j: 1 if j in (0, 7) or i in (0, 23) else 0); [ball(.020, (-.24+.075*i, -.03+.07*math.sin(((-.24+.075*i)/.72+.5)*TAU*1.5)-.0, -.10+.05*math.sin(i*1.3)+.02*i), 'granate', parent=q, sub=2) for i in range(6)]; [box((.14, .02, .035), (.20, -.02+.07*math.sin((.20/.72+.5)*TAU*1.5), .10), 'granate', .005, rot=(0, a, 0), parent=q) for a in (.8, -.8)]
def i_llave(): g = frente(); q = grp('k', (0, 0, 0), g, (0, .6, 0)); ring(.13, .045, (0, 0, .22), 'oro', ARR, parent=q); cyl(.042, .50, (0, 0, -.40), 'oro', parent=q, seg=14); [box((.14, .06, .06), (.08, 0, z), 'oro', .012, parent=q) for z in (-.38, -.25)]; ball(.055, (0, 0, .22), 'gema', parent=q, sub=2)
def i_ajustes(): g = frente(); engrane((0, .05, 0), .36, 'cobre', ARR, 9, g); cyl(.15, .13, (0, .05, 0), 'turquesa', rot=ARR, parent=g, seg=26)
def i_huevo(): g = frente(); H = dens([(0, 0), (.13, .015), (.20, .07), (.255, .18), (.265, .28), (.235, .42), (.165, .55), (.08, .625), (0, .645)], 4); H[0] = (0, 0); H[-1] = (0, .645); q = grp('h', (0, 0, -.34), g); loft(H, 'turquesa', parent=q, seg=36); franja(rad(H), .18, .36, 'crema', q, seg=44); greca(rad(H), .19, .16, 12, 'granate', q, out=.009)
def i_flecha(): g = frente(); q = grp('f', (0, 0, 0), g, (0, .9, 0)); cyl(.022, .62, (0, 0, -.34), 'madera_clara', parent=q, seg=9); loft([(.0, 0), (.07, .02), (0, .17)], 'acero', (0, 0, .27), sy=.35, parent=q, seg=10, smooth=False); [sheet(lambda u, v: Vector((s*.085*u, 0, -.33+.17*v-.05*u)), 3, 3, 'tela_roja', parent=q, thick=.014) for s in (-1, 1)]
def i_olla(): g = frente(); olla_bomba((0, 0, -.34), 1.75, g)
def i_fuego(): g = frente(); flame((0, 0, -.32), .37, g)
ICONOS = {k: (n, 0, f) for k, n, f in (('i_moneda', 'Oro', i_moneda), ('i_madera', 'Madera', i_madera), ('i_piedra', 'Piedra', i_piedra), ('i_comida', 'Comida', i_comida), ('i_barro', 'Barro', i_barro), ('i_brasa', 'Brasa (moneda especial)', i_brasa), ('i_humo', 'Humo mágico', i_humo), ('i_estrella', 'Experiencia', i_estrella), ('i_corazon', 'Vida', i_corazon), ('i_poblacion', 'Población', i_poblacion), ('i_reloj', 'Tiempo', i_reloj), ('i_cofre', 'Cofre', i_cofre), ('i_ataque', 'Ataque', i_ataque), ('i_defensa', 'Defensa', i_defensa), ('i_construir', 'Construir', i_construir), ('i_mapa', 'Mapa', i_mapa), ('i_llave', 'Llave', i_llave), ('i_ajustes', 'Ajustes', i_ajustes), ('i_huevo', 'Huevo de dragón', i_huevo), ('i_flecha', 'Flecha', i_flecha), ('i_olla', 'Olla explosiva', i_olla), ('i_fuego', 'Fuego', i_fuego))}
