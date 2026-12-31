"""Muros y puertas de los duelos, de madera y de piedra: un dibujo para cada forma de unirse con los de al lado.

  python muros.py ../arte/muros [pieza...]      deja un PNG por pieza (HD, sin sombra) y muros.json con las anclas

Los nombres son «empalizada_5», «muro_10p», «puerta_m_x», «puerta_p_y_a»: el número suma los lados con los que se une
(1 hacia +x, 2 hacia +y, 4 hacia −x, 8 hacia −y), la «p» es un tramo derecho con poste y la «a», la puerta abierta.
La sombra la dibuja el juego: así no se pisa con la del tramo vecino.
"""
import sys, json, os
from edificios import *

LADOS = {1: (1, 0), 2: (0, 1), 4: (-1, 0), 8: (0, -1)}
T = 'turquesa'
MAZOS = {'empalizada': 'puerta_m', 'muro': 'puerta_p'}

def tramo(bit, nombre):
    """Media casilla de muro, desde el medio hasta el borde. Se modela hacia +x y se gira."""
    dx, dy = LADOS[bit]; return grp(nombre, rot=(0, 0, math.atan2(dy, dx)))

def estacas(bit):
    g = tramo(bit, 'estacas'); rnd = random.Random(31+bit)
    for i in range(3):
        t = (i+.5)/6; h = .74+(.05, -.03, .02)[i]+rnd.uniform(-.02, .02); loft([(.080, 0), (.086, .05), (.079, h*.76), (.004, h)], ('madera', 'madera_clara', 'madera')[(i+bit) % 3], (t, rnd.uniform(-.012, .012), 0), seg=12, smooth=False, parent=g)
    for s in (-1, 1):
        for z in (.20, .50): box((.5, .030, .052), (.25, s*.093, z), 'madera_osc', .008, parent=g)
        box((.5, .014, .10), (.25, s*.090, .345), T, .003, parent=g); [plate([(-.030, 0), (.030, 0), (0, .058)], .006, (.0625+.125*i, s*.0985, .362), 'crema', ARR, g, 0) for i in range(4)]
    for z in (.20, .50): ring(.088, .013, (.25, 0, z+.026), 'paja', p=5, sx=.98, sy=1.18, parent=g, seg=20)

def poste_m():
    loft([(.150, 0), (.158, .05), (.128, .12), (.120, .82), (.140, .86), (.140, .90)], 'madera_osc', seg=18); [ring(.128, .014, (0, 0, z), 'paja', seg=20) for z in (.30, .335, .60, .635)]; franja(lambda z: .124, .41, .53, T, None, seg=24, out=.006)
    tapa(.19, .89, T, p=2, tiers=2, h=.17, ribn=10, seg=40, knob=.62)

def sillares(bit):
    g = tramo(bit, 'sillares'); rnd = random.Random(7+bit)
    box((.5, .40, .11), (.25, 0, 0), 'piedra', .014, parent=g); box((.5, .30, .60), (.25, 0, .10), 'piedra_clara', .004, parent=g); box((.5, .37, .055), (.25, 0, .69), 'piedra', .010, parent=g)
    for s in (-1, 1):
        for j, z in enumerate((.125, .245, .365)):
            for i in range(3):
                a, b = max(0, (i-.5*(j % 2))/5*1.0), min(.5, (i+1-.5*(j % 2))/5*1.0)
                if b-a > .05 and rnd.random() < .72: box((b-a-.016, .014, .100), ((a+b)/2, s*.152, z), ('piedra', 'yeso_osc', 'piedra_clara')[rnd.randrange(3)], .006, parent=g)
        box((.5, .014, .115), (.25, s*.152, .505), T, .003, parent=g); [plate([(-.034, 0), (.034, 0), (0, .066)], .006, (.0625+.125*i, s*.161, .527), 'crema', ARR, g, 0) for i in range(4)]
        [box((.135, .105, .135), (.125+.25*i, s*.128, .735), 'piedra_clara', .014, parent=g) for i in range(2)]

def pilar(h=.92, w=.235, x=0, y=0):
    loft([(w*1.18, 0), (w*1.20, .05), (w*1.0, .13), (w*.96, h-.12), (w*1.10, h-.04), (w*1.10, h)], 'piedra_clara', (x, y, 0), p=6, seg=40); franja(lambda z: w*.975, .50, .62, T, None, (x, y, 0), 6, seg=40, out=.006); greca(lambda z: w*.975, .515, .08, 12, 'crema', None, (x, y, 0), 6, out=.013)
    tapa(w*1.30, h-.01, T, p=4, tiers=2, h=.21, loc=(x, y), ribn=14, seg=52, knob=.8)

def muro_(mat, lados, poste=False):
    B = [b for b in LADOS if lados & b]; [(estacas if mat == 'empalizada' else sillares)(b) for b in B]
    if poste or lados not in (5, 10): (poste_m if mat == 'empalizada' else pilar)()

def hojas(g, abierta, alto, m, herraje, cruz):
    """Las dos hojas de la puerta, con los goznes en los postes. Abiertas quedan contra el lado de atrás."""
    for s in (-1, 1):
        q = grp('hoja_puerta', (s*.335, 0, .03), g, (0, 0, -s*(1.36 if abierta else 0))); w = .325; box((w, .050, alto), (-s*w/2, 0, 0), m, .008, parent=q)
        for f in (-1, 1):
            [box((.010, .008, alto*.96), (-s*w*(i+.5)/4-s*.0, f*.027, .012), 'madera_osc', .002, parent=q) for i in range(1, 4)]; [box((w*.98, .014, .045), (-s*w/2, f*.030, z), herraje, .005, parent=q) for z in (alto*.16, alto*.74)]
            if cruz: tube([(-s*.03, f*.034, alto*.20), (-s*(w-.03), f*.034, alto*.76)], [.016]*2, herraje, seg=6, n=1, parent=q)
            ring(.030, .008, (-s*(w-.055), f*.042, alto*.46), 'cobre', ARR, seg=14, parent=q)

def puerta_(mat, eje, abierta):
    g = grp('puerta_de_muro', rot=(0, 0, 0 if eje == 'x' else math.pi/2))
    if mat == 'empalizada':
        for s in (-1, 1): loft([(.112, 0), (.118, .05), (.092, .12), (.086, 1.16), (.004, 1.32)], 'madera_osc', (s*.415, 0, 0), seg=14, smooth=False, parent=g); [ring(.094, .013, (s*.415, 0, z), 'paja', seg=18, parent=g) for z in (.30, .335, .90, .935)]; box((.05, .15, .62), (s*.485, 0, .02), 'madera', .01, parent=g)
        tube([(-.50, 0, 1.02), (0, 0, 1.05), (.50, 0, 1.02)], [.062]*3, 'madera', seg=12, parent=g); tube([(-.40, 0, .88), (.40, 0, .88)], [.034]*2, 'madera_osc', seg=9, n=1, parent=g); hojas(g, abierta, .78, 'madera_clara', 'madera_osc', True)
        [colgante((0, f*.062, 1.03), 0 if f < 0 else math.pi, .22, .24, T, 'crema', g) for f in (-1, 1)]
    else:
        for s in (-1, 1): loft([(.150, 0), (.152, .05), (.128, .12), (.124, 1.02), (.140, 1.08), (.140, 1.14)], 'piedra_clara', (s*.415, 0, 0), .88, 1.5, 6, 34, parent=g); franja(lambda z: .126, .50, .62, T, g, (s*.415, 0, 0), 6, .88, 1.5, seg=34, out=.006)
        box((.86, .30, .20), (0, 0, .92), 'piedra_clara', .012, parent=g); box((.98, .40, .055), (0, 0, 1.11), 'piedra', .010, parent=g); [box((.012, .312, .16), (x, 0, .94), 'piedra', .003, parent=g) for x in (-.21, -.07, .07, .21)]
        [loft([(.066, 0), (.074, 0), (.074, .028), (.046, .070), (0, .084)], T, (-.42+.14*i, 0, 1.165), 1, 2.65, 3, 22, parent=g) for i in range(7)]; box((.66, .34, .035), (0, 0, 0), 'piedra', .006, parent=g); hojas(g, abierta, .86, 'madera', 'hierro', False)
        for f in (-1, 1): q = grp('escudo', (0, f*.165, 1.02), g, (0, 0, 0 if f < 0 else math.pi)); cyl(.092, .03, (0, 0, 0), 'oro', rot=ARR, seg=26, parent=q); cyl(.066, .04, (0, 0, 0), T, rot=ARR, seg=26, parent=q)

PIEZAS = {}
for mat, pta in MAZOS.items():
    for lados in range(16): PIEZAS[f'{mat}_{lados}'] = lambda m=mat, l=lados: muro_(m, l)
    for lados in (5, 10): PIEZAS[f'{mat}_{lados}p'] = lambda m=mat, l=lados: muro_(m, l, True)
    for eje in 'xy':
        for a in (False, True): PIEZAS[f'{pta}_{eje}{"_a" if a else ""}'] = lambda m=mat, e=eje, a=a: puerta_(m, e, a)

if __name__ == '__main__':
    out, ids = sys.argv[1], sys.argv[2:] or list(PIEZAS); os.makedirs(out, exist_ok=True)
    for i in ids:
        new_scene(); setup_render(40, threads=1, shadow=False); PIEZAS[i](); fusionar(); r = render(f'{out}/{i}.png', shadow=False); json.dump(r, open(f'{out}/{i}.json', 'w')); print('OK', i, r, flush=True)
