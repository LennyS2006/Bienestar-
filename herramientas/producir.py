"""Produce el paquete: sprites HD, retratos, hojas de animación y modelos GLB.

  python producir.py fijo  SALIDA id...     sprite HD + GLB (+ retrato si es figura)
  python producir.py anim  SALIDA id:anim   hoja 6 columnas x 4 filas (SO, SE, NE, NO)
  python producir.py modelo SALIDA id...    solo el GLB
Con «todo» en lugar de ids lista lo que hay.
"""
import sys, json, os
from figuras import *
from naturaleza import NATURALEZA, DECO, TERRENO, ICONOS
import heroes, novedades, monturas
from fortaleza import FORTALEZA
from duelo import DUELO

CAT = {'edificios': EDIFICIOS, 'naturaleza': NATURALEZA, 'decoracion': DECO, 'terreno': TERRENO, 'iconos': ICONOS, 'fortaleza': FORTALEZA, 'duelo': DUELO, 'dragones': DRAGONES, 'gente': GENTE, 'resecos': RESECOS, 'animales': ANIMALES}
TODO = {k: (c, *v) for c, R in CAT.items() for k, v in R.items()}
DIRS = ('SO', 'SE', 'NE', 'NO')          # hacia dónde mira en pantalla
N = 6                                      # cuadros por ciclo
FPS = {'camina': 10, 'vuelo': 8, 'ataca': 10}

def anims(id):
    c = TODO[id][0]
    if c == 'dragones': return [] if id.endswith('huevo') else ['camina', 'vuelo', 'ataca'] if id.endswith('adulto') else ['camina', 'vuelo']
    if id == 'balsa': return ['camina']      # la barcaza no pelea
    return {'gente': ['camina', 'ataca'], 'resecos': ['camina', 'ataca'], 'animales': ['camina']}.get(c, [])

def grabar_anims(lista):
    """Una pista NLA por animación en cada articulación; el exportador las une por nombre.

    Todas las animaciones graban las mismas articulaciones, para que al pasar de una a otra nada quede a medio mover."""
    s = bpy.context.scene; s.render.fps = 40; bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'; reposo(); G = {}
    pose = lambda o: (tuple(o.rotation_euler), tuple(o.location), tuple(o.scale)); E = [o for o in bpy.data.objects if o.type == 'EMPTY' and o is not root()]; quieto = {o: pose(o) for o in E}
    for a in lista:
        n = dict(camina=12, vuelo=15, ataca=6)[a]; paso = 40/FPS[a]*N/n      # pasos enteros: el ciclo cierra sin tirones
        for i in range(n+1):
            posar(a, i/n)
            for o in E: G.setdefault(o, {}).setdefault(a, []).append((1+i*paso, *pose(o)))
    for o, A in G.items():
        if all(k[1:] == quieto[o] for K in A.values() for k in K): continue
        o.animation_data_create(); escala = any(k[3] != quieto[o][2] for K in A.values() for k in K)
        for a, K in A.items():
            ac = o.animation_data.action = bpy.data.actions.new(f'{a}_{o.name}')
            for f, r, l, e in K:
                o.rotation_euler, o.location, o.scale = r, l, e; o.keyframe_insert('rotation_euler', frame=f); o.keyframe_insert('location', frame=f)
                if escala: o.keyframe_insert('scale', frame=f)
            for fc in ac.layers[0].strips[0].channelbags[0].fcurves:
                if fc.data_path == 'scale': [setattr(k, 'interpolation', 'CONSTANT') for k in fc.keyframe_points]      # aparece y desaparece de golpe
            sl = o.animation_data.action_slot; t = o.animation_data.nla_tracks.new(); t.name = a; st = t.strips.new(a, 1, ac); st.action_slot = sl; st.extrapolation = 'HOLD' if a == 'camina' else 'NOTHING'; o.animation_data.action = None
    posar('nada', 0); s.frame_set(0)      # en el cuadro 0 solo manda «camina», que empieza en la pose quieta: es la de reposo del modelo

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
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_animations=bool(lista), export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=True, export_optimize_animation_keep_anim_object=True, export_anim_slide_to_zero=True)
    return tris

def fijo(out, id):
    c, nom, cas, fn = TODO[id]; plano = c in ('terreno', 'iconos'); new_scene(); setup_render(32, threads=1, shadow=not plano); fn(); fusionar()
    for d in ('hd', 'meta', 'retratos', 'modelos', 'vida'): os.makedirs(f'{out}/{d}/{c}', exist_ok=True)
    r = render(f'{out}/hd/{c}/{id}.png', shadow=not plano); M = dict(id=id, nombre=nom, categoria=c, casillas=cas, **r)
    if c in ('gente', 'resecos', 'animales', 'dragones'):
        render(f'{out}/retratos/{c}/{id}.png', k=1.4 if id.endswith('adulto') else 2.2)
    if c not in ('terreno', 'iconos', 'gente', 'resecos', 'animales', 'dragones'): M['vida'] = vida(f'{out}/vida/{c}/{id}', r)
    if c != 'terreno':
        for o in [o for o in bpy.data.objects if o.type == 'MESH' and max(abs(v) for v in o.matrix_world.to_scale()) < .01]: bpy.data.objects.remove(o)      # los cuadros de las telas que no se ven
        M['triangulos'] = glb(f'{out}/modelos/{c}/{id}.glb', anims(id))
    if 'vida' in M:
        brilla = any(PAL[m.name.split('.')[0]][1] in ('glow', 'glowsoft') or m.name.split('.')[0] == 'cristal' for o in bpy.data.objects if o.type == 'MESH' for m in o.data.materials if m)
        if brilla: M['vida']['luz'] = solo_luz(f'{out}/vida/{c}/{id}_luz.png')
    M['animaciones'] = anims(id); json.dump(M, open(f'{out}/meta/{c}/{id}.json', 'w'), ensure_ascii=False); print('OK', id, M.get('triangulos'), flush=True)

def vida(ruta, r):
    """Capas para el juego: lo quieto, lo que ondea, lo que gira, los puntos con humo o fuego y las luces de noche."""
    V = dict(puntos=puntos()); caja = screen_bounds(shadow=1.0)
    if MUEVE or GIRA:
        ruedas = [(de_frente(f'{ruta}_rueda{i}.png', g), v) for i, (g, v) in enumerate(GIRA)]; solo_quieto(); q = render(f'{ruta}_quieto.png', bounds=caja); assert (q['w'], q['h']) == (r['w'], r['h']); V['quieto'] = True
        if ruedas: V['giros'] = [dict(m, vel=v) for m, v in ruedas]
        if MUEVE: V['mueve'] = solo_movil(f'{ruta}_mueve', r); [fn(0) for _, fn in MUEVE]
    return V

def modelo(out, id):
    """Solo vuelve a exportar el GLB."""
    c, _, _, fn = TODO[id]; new_scene(); setup_render(1, threads=1, shadow=False); fn(); fusionar(); os.makedirs(f'{out}/modelos/{c}', exist_ok=True); print('OK', id, glb(f'{out}/modelos/{c}/{id}.glb', anims(id)), flush=True)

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
    if ids == ['todo']: print('\n'.join(TODO if modo != 'anim' else [f'{k}:{a}' for k in TODO for a in anims(k)])); sys.exit()
    for i in ids:
        try: dict(fijo=fijo, anim=anim, modelo=modelo)[modo](out, i)
        except Exception as e: import traceback; print('FALLO', i, repr(e), traceback.format_exc().splitlines()[-4:], flush=True)
