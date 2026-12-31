"""El ícono anterior, la cría de Hornalla de cerca. El de ahora lo hace marca.py; de aquí queda el de un solo color (monochrome).

  python icono.py foto  SALIDA.png [lado]     render con fondo transparente
  python icono.py app   FOTO.png PROYECTO     escribe los recursos de Android y del navegador
"""
import os, sys

def foto(out, lado=1024):
    from figuras import DRAGONES
    from taller import bpy, Vector, fusionar, limpiar, new_scene, root, setup_render
    new_scene(); cam = setup_render(48, shadow=False, umbral=.03); DRAGONES['hornalla_cria'][-1](); fusionar()
    s = bpy.context.scene; mira = Vector((.0, -.12, .535)); cam.data.type = 'PERSP'; cam.data.lens = 74
    cam.location = Vector((.62, -3.2, .92)); cam.rotation_euler = (mira-cam.location).to_track_quat('-Z', 'Y').to_euler()
    d = bpy.data.lights.new('brasa', 'POINT'); d.energy = 26; d.color = (1, .42, .12); d.shadow_soft_size = .5
    o = bpy.data.objects.new('brasa', d); o.location = (-1.0, .75, .55); s.collection.objects.link(o)
    s.render.resolution_x = s.render.resolution_y = lado; s.render.resolution_percentage = 100; s.render.filepath = out
    bpy.ops.render.render(write_still=True); limpiar(out); print('OK', out)

def fondo(n):
    """Brasa al centro, barro en los bordes y unos rayos suaves."""
    import numpy as np
    from PIL import Image
    y, x = np.mgrid[0:n, 0:n]; dx, dy = x/n-.5, y/n-.47; r = np.hypot(dx, dy)/.62; a = np.arctan2(dy, dx)
    P = np.array([(255, 214, 118), (240, 150, 58), (200, 88, 40), (140, 56, 28)], float); t = np.clip(r, 0, .999)*3; i = t.astype(int); f = (t-i)[..., None]
    c = P[i]*(1-f)+P[np.minimum(i+1, 3)]*f; rayo = (np.sin(a*12) > 0)[..., None]*np.clip(r-.12, 0, .5)[..., None]
    return Image.fromarray(np.clip(c+rayo*26, 0, 255).astype('uint8'), 'RGB')

def capa(im, n, ancho=.70, cx=.5, cy=.48, cara=(.49, .43)):
    """La foto dentro de un cuadrado de n píxeles, con la cara en el centro."""
    from PIL import Image
    k = ancho*n/(.86*im.width); q = im.resize((round(im.width*k),)*2, Image.LANCZOS); c = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    c.paste(q, (round(cx*n-cara[0]*q.width), round(cy*n-cara[1]*q.height)), q); return c

def app(ruta, proyecto):
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    im = Image.open(ruta).convert('RGBA'); res = f'{proyecto}/android/app/src/main/res'
    a = np.asarray(im).astype(float); luz = (a[..., :3]*[.3, .59, .11]).sum(-1)/255       # para los íconos de un solo color
    mono = np.dstack([np.zeros_like(a[..., :3]), a[..., 3]*(1-.72*np.clip((luz-.22)/.35, 0, 1))]).astype('uint8'); mono = Image.fromarray(mono, 'RGBA')
    for d, k in dict(mdpi=1, hdpi=1.5, xhdpi=2, xxhdpi=3, xxxhdpi=4).items():
        n = int(108*k); os.makedirs(f'{res}/mipmap-{d}', exist_ok=True)
        capa(im, n, .62).save(f'{res}/mipmap-{d}/ic_launcher_foreground.png', optimize=True); capa(mono, n, .60).save(f'{res}/mipmap-{d}/ic_launcher_monochrome.png', optimize=True)
        fondo(n).save(f'{res}/mipmap-{d}/ic_launcher_background.png', optimize=True)
        # en la pantalla de arranque Android recorta el ícono en un círculo de dos tercios
        m = int(288*k); capa(im, m, .56, cy=.5).save(f'{res}/mipmap-{d}/arranque.png', optimize=True)
    def entero(n, radio=0):
        g = fondo(n*2).convert('RGBA'); f = capa(im, n*2, .94, cy=.50); s = Image.new('RGBA', g.size, (60, 22, 8, 0)); s.putalpha(f.getchannel('A').filter(ImageFilter.GaussianBlur(n*.03)).point(lambda v: v*.45)); g.alpha_composite(s, (0, round(n*.03))); g.alpha_composite(f)
        if radio: q = Image.new('L', g.size, 0); ImageDraw.Draw(q).rounded_rectangle((0, 0, *g.size), n*2*radio, fill=255); g.putalpha(q)
        return g.resize((n, n), Image.LANCZOS)
    os.makedirs(f'{proyecto}/tienda', exist_ok=True); entero(512).convert('RGB').save(f'{proyecto}/tienda/icono-512.png', optimize=True)
    entero(192, .22).save(f'{proyecto}/public/icono.png', optimize=True); print('OK')

if __name__ == '__main__':
    modo, *r = sys.argv[1:]
    foto(r[0], int(r[1]) if len(r) > 1 else 1024) if modo == 'foto' else app(*r)
