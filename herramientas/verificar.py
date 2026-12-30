"""Revisa que el paquete esté completo y utilizable.  python verificar.py [arte]"""
import sys, json, struct, os
import numpy as np
from PIL import Image
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arte')
C = json.load(open(f'{D}/catalogo.json')); mal = []; n = dict(sprites=0, hojas=0, modelos=0, atlas=0)
def alfa(p): return np.asarray(Image.open(p).convert('RGBA'))[..., 3]
def nota(ok, *t):
    if not ok: mal.append(' '.join(map(str, t)))
for p in C['piezas']:
    s, i = p['sprite'], p['id']; a = alfa(f"{D}/sprites/hd/{s['archivo']}"); b = alfa(f"{D}/sprites/sd/{s['archivo']}"); n['sprites'] += 1
    nota(a.shape == (s['alto'], s['ancho']), i, 'medida HD'); nota(b.shape == (s['alto']//2, s['ancho']//2), i, 'medida SD'); nota((a > 0).any(), i, 'vacío')
    nota(max(a[0].max(), a[-1].max(), a[:, 0].max(), a[:, -1].max()) < 16, i, 'recortado en el borde'); x, y = s['ancla']; nota(0 <= x <= s['ancho'] and 0 <= y <= s['alto'], i, 'ancla fuera')
    if p['categoria'] == 'terreno' and not i.startswith('bloque'):      # el rombo debe quedar lleno para que no haya costuras
        yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]; nota(a[abs(xx+.5-x)/128+abs(yy+.5-y)/64 <= .995].min() == 255, i, 'rombo con huecos')
    if 'modelo' in p:
        g = open(f"{D}/modelos/{p['modelo']['archivo']}", 'rb').read(); n['modelos'] += 1; nota(g[:4] == b'glTF' and struct.unpack('<I', g[8:12])[0] == len(g), i, 'GLB roto'); j = json.loads(g[20:20+struct.unpack('<I', g[12:16])[0]]); nota({q['name'] for q in j.get('animations', [])} == set(p['animaciones']), i, 'animaciones del GLB', [q['name'] for q in j.get('animations', [])])
        nota(all(abs(sum(j['accessors'][m['attributes']['POSITION']]['max'])) < 50 for q in j['meshes'] for m in q['primitives']), i, 'GLB con medidas raras')
    for k, h in p['animaciones'].items():
        w, t = h['cuadro']; a = alfa(f"{D}/animaciones/hd/{h['archivo']}"); n['hojas'] += 1; nota(a.shape == (t*4, w*h['cuadros']), i, k, 'medida de hoja'); nota(max(a.shape) <= 4096, i, k, 'hoja mayor que 4096', a.shape)
        for f in range(4):
            for c in range(h['cuadros']): q = a[f*t:(f+1)*t, c*w:(c+1)*w]; nota((q > 200).sum() > 200, i, k, 'cuadro vacío', f, c); nota(max(q[0].max(), q[-1].max(), q[:, 0].max(), q[:, -1].max()) < 40, i, k, 'se sale del cuadro', f, c)
fr = {}
for f in sorted(os.listdir(f'{D}/atlas')):
    if f.endswith('.json'): j = json.load(open(f'{D}/atlas/{f}')); im = Image.open(f"{D}/atlas/{j['meta']['image']}"); n['atlas'] += 1; [nota(q['frame']['x']+q['frame']['w'] <= im.width and q['frame']['y']+q['frame']['h'] <= im.height, k, 'fuera del atlas') for k, q in j['frames'].items()]; fr |= j['frames']
nota(set(fr) == {p['id'] for p in C['piezas'] if p['categoria'] != 'terreno'}, 'atlas incompleto')
print(len(C['piezas']), 'piezas', n); print('\n'.join('MAL: '+m for m in mal) or 'Todo en orden'); sys.exit(bool(mal))
