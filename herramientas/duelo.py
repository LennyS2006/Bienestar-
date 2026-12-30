"""Piezas del duelo de aldeas. Van en su propia lámina: el juego las baja recién al entrar a un duelo."""
from edificios import *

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

DUELO = {'castillo': ('Castillo', 4, castillo)}
