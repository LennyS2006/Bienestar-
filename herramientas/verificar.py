"""Revisa que el paquete esté completo y utilizable.  python verificar.py [arte]"""
import sys, json, struct, os
import numpy as np
from PIL import Image
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arte')
C = json.load(open(f'{D}/catalogo.json')); mal = []; anchas = []; n = dict(sprites=0, hojas=0, modelos=0, atlas=0)
def alfa(p): return np.asarray(Image.open(p).convert('RGBA'))[..., 3]
def suelo(j, b):
    """Altura del punto más bajo del modelo en su pose de reposo."""
    def verts(k): a = j['accessors'][k]; v = j['bufferViews'][a['bufferView']]; return np.ndarray((a['count'], 3), '<f4', b, v.get('byteOffset', 0)+a.get('byteOffset', 0), (v.get('byteStride', 12), 4))
    def baja(i, M):
        d = j['nodes'][i]; x, y, z, w = d.get('rotation', (0, 0, 0, 1)); T = np.eye(4); T[:3, 3] = d.get('translation', (0, 0, 0))
        T[:3, :3] = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])*d.get('scale', (1, 1, 1)); M = M @ T
        L = [(verts(q['attributes']['POSITION']) @ M[1, :3]).min()+M[1, 3] for q in j['meshes'][d['mesh']]['primitives']] if 'mesh' in d else []
        return min(L+[baja(h, M) for h in d.get('children', [])], default=9)
    return min(baja(i, np.eye(4)) for i in j['scenes'][0]['nodes'])
def nota(ok, *t):
    if not ok: mal.append(' '.join(map(str, t)))
for p in C['piezas']:
    s, i = p['sprite'], p['id']; a = alfa(f"{D}/sprites/hd/{s['archivo']}"); b = alfa(f"{D}/sprites/sd/{s['archivo']}"); n['sprites'] += 1
    nota(a.shape == (s['alto'], s['ancho']), i, 'medida HD'); nota(b.shape == (s['alto']//2, s['ancho']//2), i, 'medida SD'); nota((a > 0).any(), i, 'vacío')
    nota(max(a[0].max(), a[-1].max(), a[:, 0].max(), a[:, -1].max()) < 16, i, 'recortado en el borde'); x, y = s['ancla']; nota(0 <= x <= s['ancho'] and 0 <= y <= s['alto'], i, 'ancla fuera')
    if p['categoria'] == 'terreno' and not i.startswith('bloque'):      # el rombo debe quedar lleno para que no haya costuras
        yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]; nota(a[abs(xx+.5-x)/128+abs(yy+.5-y)/64 <= .995].min() == 255, i, 'rombo con huecos')
    if 'modelo' in p:
        g = open(f"{D}/modelos/{p['modelo']['archivo']}", 'rb').read(); n['modelos'] += 1; nota(g[:4] == b'glTF' and struct.unpack('<I', g[8:12])[0] == len(g), i, 'GLB roto'); t = struct.unpack('<I', g[12:16])[0]; j = json.loads(g[20:20+t]); A = j.get('animations', []); nota({q['name'] for q in j.get('animations', [])} == set(p['animaciones']), i, 'animaciones del GLB', [q['name'] for q in j.get('animations', [])])
        nota(len({tuple(sorted((c['target']['node'], c['target']['path']) for c in q['channels'])) for q in A}) < 2, i, 'las animaciones no mueven las mismas articulaciones'); y = suelo(j, g[28+t:]); nota(not A or abs(y) < .08 or i == 'cuervo_hollin', i, f'reposa a {y:.2f} del suelo')
        nota(all(abs(sum(j['accessors'][m['attributes']['POSITION']]['max'])) < 50 for q in j['meshes'] for m in q['primitives']), i, 'GLB con medidas raras')
    for k, h in p['animaciones'].items():
        w, t = h['cuadro']; a = alfa(f"{D}/animaciones/hd/{h['archivo']}"); n['hojas'] += 1; nota(a.shape == (t*4, w*h['cuadros']), i, k, 'medida de hoja'); z = Image.open(f"{D}/animaciones/sd/{h['archivo']}").size; nota(z == (a.shape[1]//2, a.shape[0]//2) and max(z) <= 4096 and max(a.shape) <= 8192, i, k, 'tamaño de hoja', a.shape, z); max(a.shape) > 4096 and anchas.append(f'{i}_{k}')
        for f in range(4):
            for c in range(h['cuadros']): q = a[f*t:(f+1)*t, c*w:(c+1)*w]; nota((q > 200).sum() > 200, i, k, 'cuadro vacío', f, c); nota(max(q[0].max(), q[-1].max(), q[:, 0].max(), q[:, -1].max()) < 40, i, k, 'se sale del cuadro', f, c)
fr = {}
for f in sorted(os.listdir(f'{D}/atlas')):
    if f.endswith('.json'): j = json.load(open(f'{D}/atlas/{f}')); im = Image.open(f"{D}/atlas/{j['meta']['image']}"); n['atlas'] += 1; [nota(q['frame']['x']+q['frame']['w'] <= im.width and q['frame']['y']+q['frame']['h'] <= im.height, k, 'fuera del atlas') for k, q in j['frames'].items()]; fr |= j['frames']
nota(set(fr) == {p['id'] for p in C['piezas'] if p['categoria'] != 'terreno'}, 'atlas incompleto')
print(len(C['piezas']), 'piezas', n); print('Hojas HD de más de 4096 px (usa SD en teléfonos):', ', '.join(anchas) or 'ninguna'); print('\n'.join('MAL: '+m for m in mal) or 'Todo en orden'); sys.exit(bool(mal))
