"""La ruleta de dragones de la tienda: el disco que gira, el marco quieto con sus luces y la uña que marca.

  python ruleta.py ../arte/ruleta [parte...]      deja disco.png, marco.png y aguja.png, cuadrados y con el mismo centro

El orden de los casilleros, desde arriba y en el sentido del reloj, es el de RULETA en
juego/src/datos/tropas.ts: si cambia uno, cambia el otro.
"""
import sys, tempfile
from producir import *
from novedades import frente
from PIL import Image, ImageFilter

GAJOS = (('arcillon', 'turquesa'), ('hornalla', 'mostaza'), ('cerroverde', 'esmeralda'), ('papalote', 'celeste'), ('nenufaria', 'rosa'), ('hornalla', 'mostaza'),
         ('candil', 'crema'), ('cerroverde', 'esmeralda'), ('papalote', 'celeste'), ('hornalla', 'mostaza'), ('carambara', 'indigo'), ('nenufaria', 'rosa'))
R = 1.74      # radio del disco
LADO = 728    # píxeles de cada imagen
CLAROS = ('mostaza', 'crema', 'celeste', 'rosa')

def curva(r, a, b, n): return [(r*math.sin(a+(b-a)*i/n), r*math.cos(a+(b-a)*i/n)) for i in range(n+1)]
def aro(P, m, g, seg=180):
    """Torno de un perfil cerrado: un anillo, sin tapas."""
    bm = bmesh.new(); V = [[bm.verts.new((r*math.cos(TAU*i/seg), r*math.sin(TAU*i/seg), z)) for i in range(seg)] for r, z in P]
    for a, b in zip(V, V[1:]+V[:1]): [bm.faces.new((a[i], a[(i+1) % seg], b[(i+1) % seg], b[i])) for i in range(seg)]
    return link(bm, m, rot=ARR, parent=g)

def disco():
    """Cada casillero es una teja esmaltada con su guarda de triángulos."""
    g = frente(); paso = TAU/len(GAJOS); junta = .014; cyl(R*1.012, .06, (0, .06, 0), 'yeso', rot=ARR, parent=g, seg=160)
    for i, (_, m) in enumerate(GAJOS):
        a = paso*i; q = lambda r: paso/2-junta/r; plate(curva(R*.965, a-q(R*.965), a+q(R*.965), 14)+curva(R*.20, a+q(R*.20), a-q(R*.20), 3), .07, (0, .02, 0), m, ARR, g, .022)
        for k in range(5):
            b = a+paso*(k-2)/5.4; plate([(R*.920*math.sin(b-.036), R*.920*math.cos(b-.036)), (R*.862*math.sin(b), R*.862*math.cos(b)), (R*.920*math.sin(b+.036), R*.920*math.cos(b+.036))], .012, (0, -.048, 0), 'barro_osc' if m in CLAROS else 'crema', ARR, g, .003)
    # el del Arcillón lleva un filo de oro
    q = paso/2-junta/R-.035; tube([(x, -.055, z) for x, z in curva(R*.940, -q, q, 8)], [.014]*9, 'oro', seg=7, n=2, parent=g)
    for s in (-1, 1): tube([(math.sin(s*q)*R*.940, -.055, math.cos(s*q)*R*.940), (math.sin(s*(q-.05))*R*.30, -.055, math.cos(s*(q-.05))*R*.30)], [.014, .010], 'oro', seg=7, n=3, parent=g)

def marco():
    g = frente(); W = R; N = 24
    aro([(W*.970, -.02), (W*.974, .07), (W*.992, .120), (W*1.020, .148), (W*1.050, .155), (W*1.080, .140), (W*1.102, .10), (W*1.112, .04), (W*1.108, -.03), (W*1.07, -.08), (W*1.0, -.08)], 'barro', g); ring(W*.976, .022, (0, -.055, 0), 'cobre', ARR, parent=g, seg=160)
    for i in range(N):
        a = TAU*(i+.5)/N; x, z = math.sin(a)*W*1.046, math.cos(a)*W*1.046
        if i % 2 == 0: cyl(.052, .03, (x, -.137, z), 'cobre', rot=ARR, parent=g, seg=18); ball(.036, (x, -.174, z), 'brasa_fuerte', (1, .7, 1), parent=g, sub=2)
        else: cyl(.030, .022, (x, -.142, z), 'crema', rot=ARR, parent=g, seg=14)
    # la tapa del medio, con su brasa
    loft([(.34, .02), (.345, .06), (.30, .13), (.22, .16), (.205, .15), (.19, .15), (.10, .20), (0, .215)], 'barro_osc', rot=ARR, parent=g, seg=56); ring(.325, .020, (0, -.075, 0), 'cobre', ARR, parent=g, seg=48)
    q = grp('brasa', (0, -.16, 0), g); loft([(0, -.17), (.125, .02), (.125, .05), (.075, .115), (0, .125)], 'gema', parent=q, seg=8, smooth=False); loft([(0, -.085), (.062, .02), (.04, .06), (0, .065)], 'brasa_fuerte', (0, -.075, 0), parent=q, seg=8, smooth=False)

def aguja():
    """Una uña de dragón que baja del aro."""
    g = frente(); q = grp('u', (0, -.20, R*1.046), g); spike((0, 0, .06), (0, -.01, -.44), .170, 'hueso', q, 18, (0, -.05, 0), tip=.014)
    loft([(.12, -.06), (.195, -.04), (.205, .045), (.155, .13), (.06, .175), (0, .18)], 'granate', (0, 0, .0), parent=q, seg=34); ring(.196, .025, (0, 0, -.02), 'oro', parent=q, seg=34); ball(.055, (0, -.195, .040), 'oro', parent=q, sub=2)

def crias(im, tmp):
    """Pega a los dragones chicos en sus casilleros, con un borde claro como el de una figurita."""
    D = {}
    for e in dict.fromkeys(e for e, _ in GAJOS):
        new_scene(); setup_render(32, shadow=False); TODO[f'{e}_cria'][3](); fusionar(); reposo(); f = f'{tmp}/{e}.png'; render(f, k=1.6, shadow=False); D[e] = Image.open(f).convert('RGBA')
    c = LADO/2; r = R*PPU*.605
    for i, (e, _) in enumerate(GAJOS):
        q = D[e]; q = q.crop(q.getbbox()); k = min(128/q.width, 116/q.height); q = q.resize((round(q.width*k), round(q.height*k)), Image.LANCZOS); h = Image.new('RGBA', (190, 190)); h.alpha_composite(q, ((190-q.width)//2, (190-q.height)//2)); a = 360/len(GAJOS)*i
        h = h.rotate(-a, resample=Image.BICUBIC); s = h.getchannel('A').filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(.9)); p = (round(c+math.sin(math.radians(a))*r-95), round(c-math.cos(math.radians(a))*r-95))
        som = Image.new('RGBA', h.size, (43, 26, 20, 0)); som.putalpha(s.filter(ImageFilter.GaussianBlur(4)).point(lambda v: v*.45)); im.alpha_composite(som, (p[0], p[1]+3)); borde = Image.new('RGBA', h.size, (255, 248, 230, 0)); borde.putalpha(s); im.alpha_composite(borde, p); im.alpha_composite(h, p)
    return im

if __name__ == '__main__':
    sal = sys.argv[1]; os.makedirs(sal, exist_ok=True); m = LADO/2
    for n, f in (('disco', disco), ('marco', marco), ('aguja', aguja)):
        if len(sys.argv) > 2 and n not in sys.argv[2:]: continue
        new_scene(); setup_render(48, shadow=False); f(); fusionar(); print(n, [round(v) for v in screen_bounds(0)], flush=True); render(f'{sal}/{n}.png', bounds=(-m, -m, m, m), shadow=False)
        if n == 'disco':
            with tempfile.TemporaryDirectory() as t: crias(Image.open(f'{sal}/disco.png').convert('RGBA'), t).save(f'{sal}/disco.png')
