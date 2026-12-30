"""Produce el paquete: sprites HD, retratos, hojas de animación y modelos GLB.

  python producir.py fijo  SALIDA id...     sprite HD + GLB (+ retrato si es figura)
  python producir.py anim  SALIDA id:anim   hoja 6 columnas x 4 filas (SO, SE, NE, NO)
Con «todo» en lugar de ids lista lo que hay.
"""
import sys, json, os
from figuras import *
from naturaleza import NATURALEZA, DECO, TERRENO, ICONOS

CAT = {'edificios': EDIFICIOS, 'naturaleza': NATURALEZA, 'decoracion': DECO, 'terreno': TERRENO, 'iconos': ICONOS, 'dragones': DRAGONES, 'gente': GENTE, 'resecos': RESECOS, 'animales': ANIMALES}
TODO = {k: (c, *v) for c, R in CAT.items() for k, v in R.items()}
DIRS = ('SO', 'SE', 'NE', 'NO')          # hacia dónde mira en pantalla
N = 6                                      # cuadros por ciclo
FPS = {'camina': 10, 'vuelo': 8, 'ataca': 10}

def anims(id):
    c = TODO[id][0]
    if c == 'dragones': return [] if id.endswith('huevo') else ['camina', 'vuelo', 'ataca'] if id.endswith('adulto') else ['camina', 'vuelo']
    return {'gente': ['camina', 'ataca'], 'resecos': ['camina', 'ataca'], 'animales': ['camina']}.get(c, [])

def grabar_anims(lista):
    """Una pista NLA por animación en cada articulación; el exportador las une por nombre."""
    s = bpy.context.scene; s.render.fps = 24; reposo(); E = [o for o in bpy.data.objects if o.type == 'EMPTY' and o is not root()]
    for a in lista:
        n = 6 if a == 'ataca' else 12; paso = 24/FPS[a]*N/n; usados = {}
        for i in range(n+1):
            posar(a, (i % n)/n)
            for o in E: usados.setdefault(o, []).append((1+i*paso, tuple(o.rotation_euler), tuple(o.location)))
        for o, K in usados.items():
            if all(k[1:] == K[0][1:] for k in K): continue
            o.animation_data_create(); o.animation_data.action = bpy.data.actions.new(f'{a}_{o.name}')
            for f, r, l in K: o.rotation_euler, o.location = r, l; o.keyframe_insert('rotation_euler', frame=f); o.keyframe_insert('location', frame=f)
            ac, sl = o.animation_data.action, o.animation_data.action_slot; t = o.animation_data.nla_tracks.new(); t.name = a; st = t.strips.new(a, 1, ac); st.action_slot = sl; o.animation_data.action = None; t.mute = False
    posar('nada', 0)

def glb(path, lista):
    if lista: grabar_anims(lista)
    keep = []
    for m in bpy.data.materials:      # colores planos: el ruido de los materiales solo vive en los sprites
        b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
        for n in ('Base Color', 'Normal'):
            for l in list(b.inputs[n].links) if b else []: keep.append((m, l.from_socket, b.inputs[n])); m.node_tree.links.remove(l)
        if b and PAL[m.name.split('.')[0]][1].startswith('glow'): b.inputs['Base Color'].default_value = lin(PAL[m.name.split('.')[0]][0])
    dg = bpy.context.evaluated_depsgraph_get(); tris = 0
    for o in bpy.data.objects: o.select_set(False)
    def sel(o):
        nonlocal tris
        o.select_set(True)
        if o.type == 'MESH': e = o.evaluated_get(dg); e.data.calc_loop_triangles(); tris += len(e.data.loop_triangles)
        for c in o.children: sel(c)
    sel(root())
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_animations=bool(lista), export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=True)
    return tris

def fijo(out, id):
    c, nom, cas, fn = TODO[id]; plano = c in ('terreno', 'iconos'); new_scene(); setup_render(32, threads=1, shadow=not plano); fn(); fusionar()
    for d in ('hd', 'meta', 'retratos', 'modelos'): os.makedirs(f'{out}/{d}/{c}', exist_ok=True)
    r = render(f'{out}/hd/{c}/{id}.png', shadow=not plano); M = dict(id=id, nombre=nom, categoria=c, casillas=cas, **r)
    if c in ('gente', 'resecos', 'animales', 'dragones'):
        render(f'{out}/retratos/{c}/{id}.png', k=1.4 if id.endswith('adulto') else 2.2)
    if c != 'terreno': M['triangulos'] = glb(f'{out}/modelos/{c}/{id}.glb', anims(id))
    M['animaciones'] = anims(id); json.dump(M, open(f'{out}/meta/{c}/{id}.json', 'w'), ensure_ascii=False); print('OK', id, M.get('triangulos'), flush=True)

def anim(out, spec):
    """Las 24 poses se colocan en cuadrícula y salen en un solo render."""
    id, a = spec.split(':'); c, nom, cas, fn = TODO[id]; new_scene(); setup_render(16, threads=1, umbral=.10); fn(); fusionar(); reposo(); R = root(); sc = bpy.context.scene
    for d in ('hojas', 'meta_anim'): os.makedirs(f'{out}/{d}/{c}', exist_ok=True)
    piezas = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith('piso_sombra')]; poses, B, suelo = {}, None, []
    for d in range(4):
        for f in range(N):
            posar(a, f/N); R.rotation_euler = (0, 0, math.pi/2*d); bpy.context.view_layer.update(); b = screen_bounds(5, 1.0); poses[d, f] = [(o, o.matrix_world.copy()) for o in piezas]; suelo.append((d, f, nubes()))
            B = b if B is None else (min(B[0], b[0]), min(B[1], b[1]), max(B[2], b[2]), max(B[3], b[3]))
    x0, y0 = math.floor(B[0]), math.floor(B[1]); w, h = (math.ceil((v)/2)*2 for v in (B[2]-x0, B[3]-y0))
    for (d, f), L in poses.items():      # se desplaza sobre el piso: derecha y arriba en pantalla
        T = Matrix.Translation(RIGHT*(f*w/PPU)+Vector((-1, 1, 0)).normalized()*((3-d)*h/PPU/math.sin(ELEV)))
        for o, m in L: q = bpy.data.objects.new('copia', o.data); sc.collection.objects.link(q); q.matrix_world = T @ m
    for o in piezas: o.hide_render = True
    piso([W+np.array(RIGHT*(f*w/PPU)+Vector((-1, 1, 0)).normalized()*((3-d)*h/PPU/math.sin(ELEV))) for d, f, W in suelo])
    render(f'{out}/hojas/{c}/{id}_{a}.png', bounds=(x0, y0, x0+w*N, y0+h*4)); json.dump(dict(id=id, anim=a, categoria=c, cuadros=N, fps=FPS[a], filas=DIRS, w=w, h=h, ax=-x0, ay=h+y0), open(f'{out}/meta_anim/{c}/{id}_{a}.json', 'w')); print('OK', spec, w, h, flush=True)

if __name__ == '__main__':
    modo, out, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
    if ids == ['todo']: print('\n'.join(TODO if modo == 'fijo' else [f'{k}:{a}' for k in TODO for a in anims(k)])); sys.exit()
    for i in ids:
        try: (fijo if modo == 'fijo' else anim)(out, i)
        except Exception as e: import traceback; print('FALLO', i, repr(e), traceback.format_exc().splitlines()[-4:], flush=True)
