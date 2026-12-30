"""Dragones cocidos en el horno: seis especies, tres edades (huevo, cría, adulto)."""
from taller import *

def eye(h, x, y, z, r, lid, iris='mostaza', yaw=.62, mood=.35, pupil=(.42, .55, .95), lid_h=.46):
    """Ojo con iris, pupila, brillo y párpado. mood: caída del párpado hacia dentro."""
    s = 1 if x > 0 else -1; g = grp('ojo', (x, y, z), h, (0, 0, s*yaw))
    ball(r, (0, 0, 0), 'blanco', parent=g); ball(r*.74, (0, -r*.36, -r*.02), iris, parent=g); ball(r*.60, (0, -r*.84, -r*.02), 'negro', (pupil[0]*1.6, pupil[1], pupil[2]), parent=g)
    ball(r*.19, (-r*.20, -r*1.10, r*.30), 'blanco', parent=g, sub=2)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r*1.13)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(0, 0, r*lid_h), plane_no=(0, 0, -1), clear_outer=True)
    link(bm, lid, (0, 0, 0), (.12, s*mood, 0), g)

def foot(x, y, m, claw, s=1.0, parent=None, z=.05):
    g = grp('pie', (x, y, z), parent); ball(.095*s, (0, 0, .005), m, (1, 1.3, .68), parent=g)
    for d in (-1, 0, 1): spike((d*.05*s, -.09*s, .0), (d*.066*s, -.185*s, -.035), .028*s, claw, g, seg=7)

def batwing(g, s, bone, memb, S=(0, 0, 0), E=(.26, .12, .30), W=(.52, .0, .62), tips=((1.06, .08, 1.02), (1.18, .18, .50), (.92, .28, .04)), B=(.04, .38, -.12), scal=.16, sag=.05, stripe=True, claw='hueso'):
    f = lambda q: Vector((q[0]*s, q[1], q[2])); S, E, W, B = map(f, (S, E, W, B)); T = [f(t) for t in tips]
    tube([S, E, W], [.062, .045, .034], bone, parent=g, seg=8)
    for t in T: m_ = (W+t)/2+Vector((0, -.02, .05)); tube([W, m_, t], [.030, .020, .008], bone, parent=g, seg=6)
    if claw: spike(W, W+Vector((s*.02, -.07, .10)), .024, claw, g, seg=6)
    nrm = (T[0]-W).cross(T[-1]-W).normalized()
    def panel(o1, t1, o2, t2, base):
        def fn(u, v):
            a = o1.lerp(t1, u) if base else W.lerp(t1, u); b = o2.lerp(t2, u); p = a.lerp(b, v); c = o1.lerp(o2, v)
            k = math.sin(math.pi*v); p = p.lerp(c, scal*k*u); return p+nrm*sag*k*u+Vector((0, 0, .04*math.sin(math.pi*u)*(1-v if t1 is T[0] else 1)))
        sheet(fn, 8, 8, list(memb), parent=g, thick=.012, stripes=(lambda i, j: 1 if i >= 6 else 0) if stripe else None)
    for a, b in zip(T, T[1:]): panel(W, a, W, b, False)
    def last(u, v):
        a = W.lerp(T[-1], u); c = E.lerp(S, v*2-1) if v > .5 else W.lerp(E, v*2); e = T[-1].lerp(B, v); p = c.lerp(e, u); return p.lerp(c, scal*.9*math.sin(math.pi*v)*u)+nrm*sag*math.sin(math.pi*v)*u
    sheet(last, 8, 10, list(memb), parent=g, thick=.012, stripes=(lambda i, j: 1 if i >= 6 else 0) if stripe else None)

def flame(loc, s, parent=None, c1='brasa', c2='brasa_fuerte'):
    """Llama: tres lenguas con el corazón más claro."""
    g = grp('llama', loc, parent); marca('fuego_lila' if c1 == 'luz_lila' else 'fuego', (0, 0, 0), g, s)
    for x, k, bend, m, y in ((0, 1, .16, c1, 0), (-.40, .60, -.12, c1, .05), (.42, .66, .20, c1, .02), (.02, .58, .10, c2, -.42), (-.26, .34, -.05, c2, -.36)):
        tube([(x*s, y*s, 0), (x*s, y*s, .42*s*k), ((x+bend)*s, y*s, 1.05*s*k), ((x-bend*.3)*s, y*s, 1.95*s*k)], [.26*s*k, .60*s*k, .36*s*k, .01*s], m, seg=12, n=5, parent=g)

def chimney(loc, s, rot, parent, m='barro_osc'):
    g = grp('chimenea', loc, parent, rot)
    loft([(.055*s, 0), (.075*s, .10*s), (.050*s, .22*s), (.080*s, .28*s), (.078*s, .31*s), (.050*s, .31*s), (.045*s, .24*s)], m, parent=g, seg=16)
    cyl(.05*s, .02*s, (0, 0, .272*s), 'brasa_fuerte', parent=g, seg=12)

def crystal(a, b, r, m='hielo', parent=None, n=6):
    """Cristal: prisma con punta."""
    a, b = Vector(a), Vector(b); d = b-a; q = d.to_track_quat('Z', 'Y').to_euler(); L = d.length
    return loft([(r*.55, 0), (r, L*.18), (r*.86, L*.66), (0, L)], m, a, seg=n, rot=q, parent=parent, smooth=False)

def moth(g, s, big=1.0, col=('ciruela', 'mostaza'), glow='luz_lila'):
    """Ala de polilla: dos lóbulos con ojo luminoso."""
    for (c, rx, ry, tilt, k) in (((.52, .10, .42), .52, .40, .55, 0), ((.40, .30, .02), .34, .30, -.35, 1)):
        c = Vector(c)*big; rx *= big; ry *= big; ax = Vector((math.cos(tilt)*s, .22, math.sin(tilt))).normalized(); ay = Vector((-math.sin(tilt)*s*.55, .60, math.cos(tilt)*.75)).normalized(); c.x *= s; nr = ax.cross(ay).normalized(); nr = nr if nr.y < 0 else -nr
        def fn(u, v):
            a = TAU*v; q = u*(1+.05*math.cos(a*7)); w = 1+.18*math.cos(a); return c+ax*rx*q*math.cos(a)*w+ay*ry*q*math.sin(a)*w+nr*.05*(1-u*u)
        sheet(fn, 7, 42, [col[0], col[1]], parent=g, thick=.014, stripes=lambda i, j: 1 if i == 5 else 0)
        for rr, mm, o in ((.30, 'crema', .072), (.20, 'indigo_osc', .084), (.11, glow, .096)):
            e = c+ax*rx*.28; q = nr.to_track_quat('Z', 'Y').to_euler(); cyl(rx*rr, .012, e+nr*(o-.012), mm, rot=q, parent=g, seg=24)
        tube([(0, 0, 0), c*.5+Vector((0, 0, .05)), c], [.04, .026, .012], 'ciruela_osc', parent=g, seg=7)

def pad(g, c, r, nrm, ang, parent=None, m='pino_claro', m2='hoja', edge='ceibo_osc'):
    """Hoja de nenúfar: disco con muesca, borde levantado y nervios."""
    c = Vector(c); nr = Vector(nrm).normalized(); q = nr.to_track_quat('Z', 'Y'); h = grp('hoja', c, g, q.to_euler())
    def fn(u, v):
        a = ang+.20+(TAU-.40)*v; return Vector((r*u*math.cos(a), r*u*math.sin(a), r*.22*u**3-r*.05*u+.01*math.cos(a*9)*u))
    sheet(fn, 12, 40, [m, edge], parent=h, thick=.018, stripes=lambda i, j: 1 if i == 11 else 0)
    for k in range(9):
        a = ang+.35+(TAU-.7)*k/8; tube([(0, 0, .012), (r*.45*math.cos(a), r*.45*math.sin(a), .012), (r*.86*math.cos(a), r*.86*math.sin(a), r*.125)], [.008, .006, .003], m2, parent=h, seg=5, n=3)

def petals(loc, n, L, w, open_, m, parent, rot=(0, 0, 0), ph=0):
    g = grp('flor', loc, parent, rot)
    for i in range(n):
        a = TAU*i/n+ph; h = grp('petalo', (0, 0, 0), g, (0, 0, a))
        sheet(lambda u, v: Vector((L*math.sin(open_*u)*u+.02, w*math.sin(math.pi*min(.97, u**.75))*(v-.5)*2, L*u*math.cos(open_*u)-abs(v-.5)*.0+w*.5*abs(v-.5)*math.sin(math.pi*u))), 7, 4, m, parent=h, thick=.012)
    return g

# ---------------------------------------------------------------- constructor común
BASE = dict(skin='barro', belly='mostaza', claw='hueso', iris='mostaza', body=[(0, .46, .50), (0, .10, .50), (0, -.26, .60)], br=[(.25, .25), (.33, .31), (.27, .29)],
    neck=[(0, -.24, .66), (0, -.46, .92), (0, -.50, 1.18), (0, -.56, 1.36)], nr=[.25, .17, .14, .14],
    tail=[(0, .48, .50), (.03, .88, .36), (.18, 1.18, .20), (.46, 1.32, .15), (.74, 1.24, .26)], tr=[.23, .165, .11, .07, .035],
    head=1.14, legs=1.0, shoulder=(.17, -.10, .80), mood=.35, bw=.36)

def pivots():
    r = root(); return r

def build(sp, baby=False):
    D = {**BASE, **SPECIES[sp]}; g = grp('dragon'); sk, be, cl = D['skin'], D['belly'], D['claw']
    body, br, neck, nr, tail, tr = ([*D[k]] for k in ('body', 'br', 'neck', 'nr', 'tail', 'tr')); hs = D['head']; ls = D['legs']
    if baby:
        body = [(0, .26, .30), (0, .02, .30), (0, -.18, .36)]; br = [(.19, .19), (.235, .23), (.20, .21)]
        neck = [(0, -.14, .40), (0, -.22, .52), (0, -.24, .60)]; nr = [.18, .14, .13]
        k = .50; b0 = Vector(tail[0]); tail = [tuple(Vector((0, .28, .29))+(Vector(q)-b0)*k) for q in tail]; tail = [(x, y, max(z, .07)) for x, y, z in tail]; tr = [q*.66 for q in tr]
        hs *= 1.22; ls *= .80
    tube(body, br, sk, seg=24, n=7, belly=be, bw=D['bw'], parent=g)
    # placas del vientre
    c = grp('cola', tail[0], g); T = [Vector(q)-Vector(tail[0]) for q in tail]
    tube(T, tr, sk, seg=18, n=7, belly=be, bw=D['bw'], parent=c)
    k = grp('cuello', neck[0], g); N = [Vector(q)-Vector(neck[0]) for q in neck]
    tube(N, nr, sk, seg=18, n=6, belly=be, bw=D['bw'], up=(0, 1, .35), parent=k)
    h = grp('cabeza', N[-1], k); h.scale = (hs,)*3
    q = .74 if baby else 1
    tube([(0, .17, .0), (0, .03, .035), (0, -.14*q, .012), (0, -.31*q, -.012), (0, -.40*q, -.02)], [(.09, .09), (.195, .175), (.175, .14), (.135, .10), (.10, .07)], sk, seg=20, n=5, parent=h, p=2.3)
    tube([(0, .0, -.075), (0, -.18*q, -.105), (0, -.345*q, -.098)], [(.13, .05), (.125, .045), (.085, .032)], be, seg=16, n=5, parent=h)
    for s in (-1, 1):
        ball(.021, (s*.055, -.425*q-.004, .028), 'negro', (1, .6, .8), parent=h, sub=2); ball(.038, (s*.058, -.395*q, .032), sk, (1, 1.1, .7), parent=h, sub=2)
        e = .090 if baby else .078; eye(h, s*(.112 if baby else .142), -.112 if baby else -.105, .080 if baby else .088, e, sk, D['iris'], mood=(-.12 if baby else D['mood']), lid_h=(.90 if baby else .46), yaw=(.45 if baby else .62), pupil=(.50, .55, 1.05) if baby else (.42, .55, .95))
        ball(.07, (s*.155, -.02, -.055), sk, (.7, 1.2, .8), parent=h, sub=2)
    # patas
    by = .82 if baby else 1; hx, fx = (.17, .165) if baby else (.25, .235)
    if D.get('flipper'):
        for s in (-1, 1):
            for (x, y, r) in ((fx, body[2][1]+.06, -.5), (hx, body[0][1]-.05, .35)):
                q = grp('pata', (s*x*.8, y, body[1][2]*.62), g); sheet(lambda u, v: Vector((s*(u*.40*ls+.0), (v-.5)*.30*ls*math.sin(math.pi*min(1, .22+u*.72))+r*u*.28*ls, -u*(body[1][2]*.62-.03)-.0+.03*math.sin(math.pi*v))), 8, 6, [sk, 'turquesa_osc'], parent=q, thick=.05, stripes=lambda i, j: 1 if i > 6 else 0)
    else:
        for s in (-1, 1):
            y = body[0][1]-.04; z = body[0][2]; q = grp('pata_t'+('d' if s < 0 else 'i'), (s*hx, y, z-.08), g)
            ball(.185*ls, (0, 0, 0), sk, (.66, 1.05, 1.15), parent=q); L = z-.08
            tube([(s*.03, .02, -.08*ls), (s*.05, .11*ls, -L*.62), (s*.05, .02, -L+.06)], [.10*ls, .070*ls, .062*ls], sk, parent=q, seg=12); foot(s*.05, -.05*ls, sk, cl, ls, q, -L+.05)
            y = body[2][1]+.08; q = grp('pata_d'+('d' if s < 0 else 'i'), (s*fx, y, body[2][2]-.08), g); L = body[2][2]-.08
            ball(.125*ls, (0, 0, 0), sk, (.75, 1, 1.25), parent=q)
            tube([(s*.01, 0, -.04), (s*.045, .05*ls, -L*.55), (s*.045, -.03, -L+.06)], [.095*ls, .064*ls, .058*ls], sk, parent=q, seg=12); foot(s*.045, -.09*ls, sk, cl, ls, q, -L+.05)
    sh = Vector(D['shoulder']) if not baby else Vector((.13, -.04, .47)); W = {}
    for s in (-1, 1):
        w = grp('ala_'+('d' if s < 0 else 'i'), (sh.x*s, sh.y, sh.z), g); w.scale = (.46,)*3 if baby else (1,)*3; W[s] = w
    ctx = dict(g=g, h=h, k=k, c=c, W=W, T=T, tr=tr, N=N, nr=nr, body=body, br=br, baby=baby, D=D); D['extra'](ctx); return ctx

def ridge(P, R, n, fn, lo=0, hi=1, up=(0, 0, 1), par=None):
    """Llama fn(punto, normal, i, n, parent) sobre el lomo de un tubo."""
    C = spline(P, 8); Q = spline([Vector((r if isinstance(r, (int, float)) else r[1], 0, 0)) for r in R], 8)
    for i in range(n):
        f = lo+(hi-lo)*(i/(n-1) if n > 1 else 0); j = min(len(C)-2, int(f*(len(C)-1))); t = (C[j+1]-C[j]).normalized(); u = Vector(up); u = (u-t*u.dot(t)).normalized(); fn(C[j]+u*Q[j].x*.94, u, i, n, par)

# ---------------------------------------------------------------- especies
def fan(g, s, k=1.0):
    """Ala de abanico plegado, de las que avivan el fuego."""
    P0 = Vector((s*.10, .03, .10)); n = 9; tube([(0, 0, 0), P0], [.06, .045], 'cobre', parent=g, seg=8); ball(.06, P0, 'cobre', parent=g)
    d = lambda f: Vector((s*math.cos(-.28+1.85*f), .10-.06*f, math.sin(-.28+1.85*f)))
    L = lambda f: (1.02+.10*math.sin(math.pi*f))*k
    fold = lambda f: .045*(1-4*abs((f*(n-1)) % 1-.5))
    sheet(lambda u, v: P0+d(v)*(.24+(L(v)-.24)*u)+Vector((0, fold(v)*u, 0)), 8, (n-1)*4, ['granate', 'mostaza', 'crema'], parent=g, thick=.012, stripes=lambda i, j: {7: 2, 5: 1}.get(i, 0))
    for i in range(n):
        f = i/(n-1); q = P0+d(f)*L(f)*1.03+Vector((0, fold(f)-.02, 0)); tube([P0, P0.lerp(q, .5), q], [.020, .017, .010], 'cobre', parent=g, seg=6, n=1); ball(.022, q, 'cobre', parent=g, sub=1)

def x_hornalla(c):
    h, b, g = c['h'], c['baby'], c['g']; k = .68 if b else 1
    for s in (-1, 1):
        chimney((s*.10, .05, .12), .85 if b else 1.15, (-.45, s*.42, 0), h, 'barro'); fan(c['W'][s], s); ball(.05, (s*.165, .03, -.02), 'cobre', (.5, 1, 1), parent=h)
    def f(p, u, i, n, par):
        q = (u+Vector((0, .30, 0))).normalized(); chimney(p-u*.03, (1.35-.35*abs(i-1))*(.6 if b else 1), q.to_track_quat('Z', 'Y').to_euler(), par, 'barro')
    ridge(c['body'], c['br'], 2 if b else 3, f, .10, .82, par=g)
    # aros de cobre del horno
    for P, R, fs, par in ((c['body'], c['br'], (.22, .62), g), (c['T'], c['tr'], (.10, .32, .54, .76), c['c']), (c['N'], c['nr'], (.40, .75), c['k'])):
        C = spline(P, 8); Q = spline([Vector((*(r if isinstance(r, tuple) else (r, r)), 0)) for r in R], 8)
        for f_ in fs:
            j = min(len(C)-2, int(f_*(len(C)-1))); t = (C[j+1]-C[j]).normalized(); ring(Q[j].x*1.005, .016*k, C[j], 'cobre', t.to_track_quat('Z', 'Y').to_euler(), parent=par, seg=32)
    # boca de fuego en el pecho
    y, z = c['body'][2][1], c['body'][2][2]; r = c['br'][2][0]; m = grp('boca', (0, y-r*(.86 if b else .93), z-r*.42), g, (.42, 0, 0)); R_ = (math.pi/2, 0, 0); w = r*1.12
    arch = lambda w, hh: [(-w/2, 0), (w/2, 0)]+[(w/2*math.cos(math.pi*i/12), hh-w/2+w/2*math.sin(math.pi*i/12)) for i in range(13)]
    plate(arch(w*1.28, w*1.16), .09*k, (0, .03*k, -.02*k), 'cobre', R_, m, .012); plate(arch(w, w), .02, (0, -.052*k, 0), 'brasa', R_, m, .004)
    flame((-.05*k, -.075*k, .02*k), .055*k, m, 'brasa_fuerte', 'brasa_fuerte'); flame((.055*k, -.075*k, .02*k), .042*k, m, 'brasa_fuerte', 'brasa_fuerte')
    for i in (-1, 0, 1): cyl(.011*k, w*(.97 if i == 0 else .86), (i*w*.27, -.085*k, 0), 'cobre', parent=m, seg=7)
    # cola: campana de cobre
    e = Vector(c['T'][-1]); q = grp('campana', e+Vector((0, 0, .02)), c['c'], (.15, .5, 0)); loft([(.02, .17), (.05, .165), (.065, .10), (.085, .04), (.125, 0), (.115, -.01), (.06, .01)][::-1], 'cobre', (0, 0, -.12), parent=q, seg=20, scale=k*1.15); ball(.032*k, (0, 0, -.14*k), 'brasa_fuerte', parent=q, sub=2)
    rnd = random.Random(4); P = spline(c['body'], 8); R = spline([Vector((*q, 0)) for q in c['br']], 8)
    for i in range(16):
        j = rnd.randrange(2, len(P)-2); s = rnd.choice((-1, 1)); a = rnd.uniform(-.1, .85); d_ = Vector((s*math.cos(a), 0, math.sin(a))); q = P[j]+Vector((d_.x*R[j].x, 0, d_.z*R[j].y))
        t = Vector((0, rnd.uniform(-1, 1), rnd.uniform(-1, 1))); t = (t-d_*t.dot(d_)).normalized()*rnd.uniform(.03, .06)*k; tube([q-t, q+d_*.006+Vector((0, .012, .008)), q+t], [.004, .010*k, .004], 'brasa', parent=g, seg=5, n=2)

def x_nenufaria(c):
    h, b = c['h'], c['baby']
    for s in (-1, 1):
        w = c['W'][s]
        for q, r, n_, a in (((.55, .04, .46), .44, (s*.10, -.75, .75), 1.2), ((.52, .46, .10), .32, (s*.35, -.45, .95), 2.2)):
            q = Vector((q[0]*s, q[1], q[2])); tube([(0, 0, 0), q*.55+Vector((0, .05, -.02)), q], [.05, .032, .022], 'hoja_osc', parent=w, seg=8); pad(w, q, r, n_, a if s > 0 else math.pi-a)
        sheet(lambda u, v: Vector((s*(.15+.20*u), .06+.16*u+(v-.5)*.12*(1-u*.4), .02+(v-.5)*.28*(1-u*.55)+.10*u)), 5, 4, ['rosa', 'rosa_claro'], parent=h, thick=.014, stripes=lambda i, j: 1 if i > 3 else 0)
    k = .8 if b else 1.15
    petals((0, .06, .15), 8, .20*k, .055*k, 1.05, 'rosa', h, (-.35, 0, 0)); petals((0, .06, .165), 6, .15*k, .042*k, .55, 'rosa_claro', h, (-.35, 0, 0), .4); ball(.035*k, (0, .075, .20), 'mostaza', parent=h, sub=2)
    def f(p, u, i, n, par):
        z = .15*(1-.55*i/n)*(.55 if b else 1); sheet(lambda a, v: p-u*.02+Vector((0, (a-.5)*z*1.3+v*z*.6, 0))+u*z*v*math.sin(math.pi*(.12+a*.76)), 5, 3, ['turquesa_osc', 'rosa'], parent=par, thick=.014, stripes=lambda i_, j: 1 if j == 2 else 0)
    ridge(c['body'], c['br'], 3 if b else 4, f, .0, .9, par=c['g']); ridge(c['T'], c['tr'], 4 if b else 5, f, .1, .75, par=c['c'])
    e = c['T'][-1]; k = .5 if b else 1
    for a in (-.75, 0, .75): sheet(lambda u, v: e+Vector((math.cos(a*.9)*.40*u*k, (v-.5)*.16*math.sin(math.pi*min(1, .1+u*.86))*k-.05*u*k, (math.sin(a)*.36*u+.05*u)*k)), 6, 4, ['rosa', 'rosa_claro'], parent=c['c'], thick=.014, stripes=lambda i, j: 1 if i > 4 else 0)

PAPEL = ('ceibo_claro', 'celeste', 'mostaza', 'esmeralda')

def x_papalote(c):
    """Cometa de papel y caña: alas y golilla en rombo, banderines en el lomo y mono_s en la cola."""
    h, b, g = c['h'], c['baby'], c['g']
    def cometa(A, B, C_, D_, M, par, r=1.0, orden=(0, 1, 2, 3)):
        for (p, q), i in zip(((A, B), (B, C_), (C_, D_), (D_, A)), orden):
            sheet(lambda u, v: M.lerp(p.lerp(q, v), u)+Vector((0, .05*r*math.sin(math.pi*u)*math.sin(math.pi*v), 0)), 6, 6, [PAPEL[i], 'crema'], parent=par, thick=.012, stripes=lambda i_, j: 1 if i_ == 4 else 0)
        for p, q in ((A, C_), (B, D_)): tube([p, M, q], [.022*r, .026*r, .016*r], 'madera_clara', parent=par, seg=7)
    def cintas(q, s, par, r=1.0):
        for i in range(3): tube([q+Vector((0, 0, -.02))*r, q+Vector((s*.05*(i-1), .10, -.16))*r, q+Vector((s*(.09*(i-1)+.04), .13, -.32))*r], [.012, .012, .006], PAPEL[i], parent=par, seg=5)
    for s in (-1, 1):
        w = c['W'][s]; A, B, C_, D_ = (Vector((s*x, y, z)) for x, y, z in ((.03, .02, .02), (.58, .02, .86), (1.28, .16, .56), (.70, .24, -.06)))
        cometa(A, B, C_, D_, A.lerp(C_, .46)+Vector((0, -.03, .03)), w); cintas(C_, s, w)
        for p in (B, C_, D_): ball(.032, p, 'cobre', parent=w, sub=2)
    k = .86 if b else 1.0; T, I, D_, O = (Vector(q)*k for q in ((0, .24, .60), (-.48, .19, .15), (0, .06, -.06), (.48, .19, .15)))
    cometa(I, T, O, D_, Vector((0, .13, .17))*k, h, .8, (1, 0, 2, 3))
    for q in (I, T, O): ball(.028, q, 'cobre', parent=h, sub=2)
    for s, q in ((-1, I), (1, O)): cintas(q, s, h, .62)
    def mono_(p, u, i, n, par):
        z = (.12 if not b else .07)*(1-.25*i/n); q = p-u*.03
        for s in (-1, 1): sheet(lambda a, v: q+Vector((s*z*1.35*a, 0, (v-.5)*z*1.5*a+z*.10))+Vector((0, -.02*a, 0)), 4, 3, PAPEL[i % 4], parent=par, thick=.016)
        ball(z*.30, q+Vector((0, 0, z*.1)), 'cobre', parent=par, sub=2)
    ridge(c['T'], c['tr'], 4 if b else 6, mono_, .30, .97, par=c['c'])
    def banderin(p, u, i, n, par): z = .10*(.6 if b else 1); sheet(lambda a, v: p-u*.02+Vector((0, a*z*1.6, 0))+u*z*1.2*(1-a)*v, 4, 3, PAPEL[(i+1) % 4], parent=par, thick=.016)
    ridge(c['body'], c['br'], 3 if b else 4, banderin, .05, .9, par=g)
    # rombos de papel pegados a los costados
    P = spline(c['body'], 8); R = spline([Vector((*q, 0)) for q in c['br']], 8); m = len(P)-1
    def en(L, t): t = max(0, min(.9999, t))*m; j = int(t); return L[j].lerp(L[j+1], t-j)
    for s in (-1, 1):
        for i, (t, a) in enumerate(((.16, .30), (.36, .72), (.50, .02), (.66, .62), (.84, .12))):
            def fn(u, v, t=t, a=a):
                q = t+.085*(u+v-1); f = a+.30*(u-v); r = en(R, q); return en(P, q)+Vector((s*math.cos(f)*r.x*1.02, 0, math.sin(f)*r.y*1.02))
            sheet(fn, 5, 5, PAPEL[(i+(s > 0)) % 4], parent=g, thick=.008)

def x_cerroverde(c):
    h, g, b = c['h'], c['g'], c['baby']; k = .60 if b else 1; B = Vector(c['body'][1])
    for s in (-1, 1): w = c['W'][s]; w.name = 'ala_vacia'
    z0 = B.z+(.10 if b else .16)
    n = 2 if b else 3; z = z0+(.02 if b else .06); y0 = B.y+.04*k
    for i in range(n):
        f = 1-i*.27; hh = (.17 if i == 0 else .13)*k; loft([(.40*k*f*1.02, 0), (.40*k*f*1.03, .015), (.40*k*f, .03), (.385*k*f, hh)], ('barro_claro', 'yeso_osc', 'barro_claro')[i], (0, y0+.03*i*k, z), sx=.98, sy=1.34, p=2.6, seg=44, parent=g)
        loft([(.40*k*f, 0), (.405*k*f, .015), (.39*k*f, .035), (0, .04)], 'pasto_claro', (0, y0+.03*i*k, z+hh), sx=.98, sy=1.34, p=2.6, seg=44, parent=g)
        C = contour(.40*k*(f-.10), .40*k*(f-.10)*1.40, 2.6, 13-3*i)
        if i < n-1:
            for j, (x, y) in enumerate(C):
                q = (x, y+y0+.03*i*k, z+hh+.05*k)
                if (i+j) % 3 == 0: ball(.030*k, q, ('naranja', 'fruta_roja')[i % 2], parent=g, sub=2)
                else: leafball(.045*k, q, ('hoja_osc', ('hoja', 'trigo')[i % 2], ('hoja_clara', 'trigo')[i % 2]), 14, .042*k, j, parent=g)
        z += hh+.02
    H = grp('casita', (0, y0+.06*k, z+.015*k), g); H.scale = (k*1.1,)*3
    if b: tube([(0, 0, 0), (.01, 0, .10), (0, 0, .17)], [.016, .013, .01], 'hoja', parent=H, seg=7); [sheet(lambda u, v: Vector((s_*.15*u, (v-.5)*.11*math.sin(math.pi*min(1, .05+u*.93)), .17+.09*math.sin(u*2.4))), 6, 4, 'hoja_clara', parent=H, thick=.014) for s_ in (-1, 1)]
    else:
        loft([(.085, 0), (.095, .05), (.082, .13)], 'yeso', p=4, seg=28, parent=H); loft([(.13, 0), (.135, .012), (.10, .05), (.055, .09), (.02, .125), (.03, .14), (.022, .16), (0, .165)], 'turquesa', (0, 0, .12), p=4, seg=56, rib=.05, ribn=20, parent=H)
        box((.05, .02, .08), (0, -.088, 0), 'madera', .004, parent=H); box((.02, .035, .035), (.086, 0, .055), 'ventana', .003, parent=H)
    for s in (-1, 1):
        spike((s*.15, .06, .06), (s*.36, -.10, .20), .065, 'hueso', h, bend=(s*.05, .10, -.02)); leafball(.07, (s*.10, .07, .13), ('hoja_osc', 'musgo', 'hoja_clara'), 40, .05, 3, parent=h)
        for i, (y, z) in enumerate(((.30, .46), (.02, .44), (-.22, .52))): y *= k; z = z*k+(.02 if b else 0); rock(.10*k, (s*(.38 if i != 2 else .29)*k, y, z), ('piedra_osc', 'piedra_osc', 'piedra_osc')[i], 10+i, (.6, 1.1, 1), g)
    spike((0, -.30*(.74 if b else 1), .07), (0, -.44*(.80 if b else 1), .22), .055, 'hueso', h, bend=(0, -.02, -.02))
    e = c['T'][-1]; rock(.15*k, e, 'piedra_osc', 7, (1.1, 1, .95), c['c'], 12)
    for a in range(5): t = TAU*a/5; d = Vector((math.cos(t), math.sin(t)*.7, .35)); spike(e+d*.10*k, e+d*.24*k, .045*k, 'hueso', c['c'])

def x_carambara(c):
    h, b = c['h'], c['baby']; k = .62 if b else 1
    for s in (-1, 1):
        w = c['W'][s]; S = Vector((0, 0, 0)); W_ = Vector((s*.42, .04, .46)); tube([S, (s*.20, .13, .24), W_], [.06, .045, .05], 'hielo_osc', parent=w, seg=8)
        for i, (x, y, z, r) in enumerate(((.92, .02, 1.22, .085), (1.20, .10, .84, .09), (1.16, .18, .44, .085), (.90, .26, .10, .075))):
            q = Vector((s*x, y, z)); d = q-W_; u = d.normalized(); v = u.cross(Vector((0, 1, .25))).normalized(); n_ = u.cross(v); L = d.length
            bm = bmesh.new(); pr = [(.0, .3), (.30, 1.0), (.62, .82), (1.0, 0)]; top = []; bot = []; mid = [bm.verts.new(W_+u*L*a+n_*(.035 if 0 < a < 1 else 0)) for a, _ in pr]; bk = [bm.verts.new(W_+u*L*a-n_*(.035 if 0 < a < 1 else 0)) for a, _ in pr[1:3]]
            for a, r_ in pr[:3]: top.append(bm.verts.new(W_+u*L*a+v*r*1.55*r_)); bot.append(bm.verts.new(W_+u*L*a-v*r*1.55*r_))
            for e in (top, bot):
                for a in range(2): bm.faces.new((e[a], e[a+1], mid[a+1], mid[a])); bm.faces.new((e[a], e[a+1], bk[a], mid[0]) if a == 0 else (e[a], e[a+1], bk[1], bk[0]))
                bm.faces.new((e[2], mid[3], mid[2])); bm.faces.new((e[2], mid[3], bk[1]))
            link(bm, ('hielo', 'hielo_osc')[i % 2], parent=w, smooth=False)
        crystal((s*.09, .05, .12), (s*.17, .26, .42), .042, 'hielo', h); crystal((s*.15, .05, .06), (s*.32, .22, .20), .034, 'hielo_osc', h); crystal((s*.05, -.02, .16), (s*.07, .06, .36), .03, 'hielo_osc', h)
    for i, (x, y) in enumerate(((0, -.30), (-.05, -.24), (.05, -.24), (0, -.18), (-.08, -.14), (.08, -.14))): crystal((x, y, -.12), (x*1.15, y+.02, -.30+.03*(i % 3)), .022, 'hielo', h, 5)
    def f(p, u, i, n, par):
        z = (.32-.05*abs(i-1.5))*k*(1 if n < 6 else .8-.09*i); q = Vector((0, .45, 0)); crystal(p-u*.05, p+(u+q).normalized()*z, .055*k*(1 if n < 6 else 1-.10*i), ('hielo', 'hielo_osc')[i % 2], par)
        if n < 6:
            for s in (-1, 1): crystal(p-u*.05, p+(u+q+Vector((s*.7, 0, 0))).normalized()*z*.62, .036*k, 'hielo_osc', par)
    ridge(c['body'], c['br'], 3 if b else 4, f, .02, .92, par=c['g']); ridge(c['T'], c['tr'], 6, f, .10, .80, par=c['c'])
    e = c['T'][-1]
    for a in range(6): t = TAU*a/6; d = Vector((math.cos(t)*.75+.4, math.sin(t)*.75, .45)).normalized(); crystal(e, e+d*.26*k, .045*k, ('hielo', 'hielo_osc')[a % 2], c['c'])

def x_candil(c):
    h, b = c['h'], c['baby']
    for s in (-1, 1):
        moth(c['W'][s], s, 1.0); P = [(s*.07, .02, .15), (s*.13, -.06, .36), (s*.24, -.20, .50)]; tube(P, [.018, .014, .009], 'ciruela_osc', parent=h, seg=6); C = spline(P, 6)
        for i in range(3, len(C), 1):
            for q in (-1, 1): tube([C[i], C[i]+Vector((s*q*.055*(1-i/len(C)*.4), .035, .01))], [.008, .003], 'mostaza', parent=h, seg=4, n=1)
        ball(.032, P[-1], 'luz_lila', parent=h, sub=2); spike((s*.16, .10, .06), (s*.27, .24, .13), .05, 'ciruela_osc', h)
    p = c['N'][1]*.55; r = c['nr'][0]
    for i in range(15 if b else 22):
        a = TAU*i/(15 if b else 22); d = Vector((math.cos(a), math.sin(a)*.8, -.18)); blob(r*.40, p+d*r*.88+Vector((0, .0, .02*math.sin(i*2.2)-.4*r*math.sin(-a)*.5)), 'lana', .25, seed=i, scale=(1, 1, .9), sub=2, parent=c['k'])
    rnd = random.Random(3); P = spline(c['body'], 8); R = spline([Vector((*q, 0)) for q in c['br']], 8)
    for i in range(14):
        j = 2+i % (len(P)-4); s = (-1, 1)[i % 2]; a = rnd.uniform(.15, 1.0); ball(rnd.uniform(.016, .028)*(.8 if b else 1), P[j]+Vector((s*math.cos(a)*R[j].x, 0, math.sin(a)*R[j].y)), 'luz_lila', parent=c['g'], sub=2)
    e = c['T'][-1]; k = .55 if b else 1; L = grp('farol', e+Vector((.02*k, 0, -.03*k)), c['c']); L.scale = (k,)*3
    tube([(0, 0, .03), (0, 0, -.05)], [.010, .010], 'cobre', parent=L, seg=6, n=1); loft([(.10, 0), (.085, .02), (.04, .055), (.018, .07), (0, .08)], 'cobre', (0, 0, -.12), parent=L, seg=8, smooth=False); ball(.075, (0, 0, -.205), 'luz_lila', (1, 1, 1.1), parent=L); cyl(.075, .025, (0, 0, -.31), 'cobre', parent=L, seg=8)
    for i in range(6): a = TAU*i/6; tube([(.082*math.cos(a), .082*math.sin(a), -.12), (.10*math.cos(a), .10*math.sin(a), -.20), (.07*math.cos(a), .07*math.sin(a), -.29)], [.008]*3, 'cobre', parent=L, seg=5, n=2)

SPECIES = {
    'hornalla': dict(skin='hollin', belly='barro', iris='brasa_fuerte', claw='cobre', extra=x_hornalla, br=[(.27, .27), (.36, .34), (.30, .32)], legs=1.08, tail=[(0, .48, .50), (.03, .88, .36), (.18, 1.18, .24), (.44, 1.32, .30), (.66, 1.26, .50)]),
    'nenufaria': dict(skin='turquesa', belly='crema', iris='rosa', extra=x_nenufaria, flipper=True, mood=.12, neck=[(0, -.24, .56), (0, -.52, .80), (0, -.46, 1.14), (0, -.50, 1.44), (0, -.60, 1.56)], nr=[.24, .16, .115, .105, .12],
        body=[(0, .46, .34), (0, .10, .36), (0, -.24, .46)], br=[(.25, .22), (.33, .28), (.27, .27)], shoulder=(.18, -.02, .60), tail=[(0, .48, .34), (.04, .90, .22), (.22, 1.18, .12), (.50, 1.24, .16), (.70, 1.14, .34)]),
    'papalote': dict(skin='abedul', belly='celeste', iris='esmeralda', claw='madera_clara', extra=x_papalote, br=[(.18, .18), (.23, .22), (.21, .23)], nr=[.19, .13, .105, .115], legs=.82, mood=.2, tr=[.16, .10, .07, .05, .035, .02],
        neck=[(0, -.24, .68), (0, -.48, .94), (0, -.48, 1.24), (0, -.56, 1.42)], body=[(0, .42, .54), (0, .08, .54), (0, -.26, .64)], tail=[(0, .44, .54), (.02, .84, .46), (.16, 1.18, .60), (.44, 1.28, .92), (.70, 1.16, 1.10), (.92, 1.12, .94)]),
    'cerroverde': dict(skin='piedra', belly='piedra_clara', iris='hoja_clara', claw='hueso', extra=x_cerroverde, br=[(.33, .29), (.42, .34), (.35, .32)], body=[(0, .44, .42), (0, .08, .42), (0, -.30, .46)], neck=[(0, -.34, .50), (0, -.56, .60), (0, -.68, .72)], nr=[.29, .21, .18],
        head=1.18, legs=1.32, mood=.25, tail=[(0, .48, .42), (.05, .86, .28), (.24, 1.10, .19), (.50, 1.18, .19)], tr=[.27, .18, .12, .09]),
    'carambara': dict(skin='hielo', belly='nieve', iris='hielo_osc', claw='hielo_osc', extra=x_carambara, mood=.42),
    'candil': dict(skin='ciruela', belly='rosa_claro', iris='luz_lila', extra=x_candil, mood=.15, tr=[.21, .13, .085, .05, .032, .022], br=[(.23, .23), (.29, .28), (.25, .27)],
        tail=[(0, .48, .50), (.02, .90, .40), (.14, 1.22, .56), (.32, 1.32, .98), (.56, 1.18, 1.16), (.74, 1.02, 1.02)]),
}

def huevo(sp):
    """Huevo-vasija pintado, sobre un nido de paja."""
    D = {**BASE, **SPECIES[sp]}; g = grp('huevo'); z0 = .045
    prof = [(0, 0), (.13, .015), (.20, .07), (.255, .18), (.265, .28), (.235, .42), (.165, .55), (.08, .625), (0, .645)]
    P = spline([(r, 0, z) for r, z in prof], 5); P = [(max(0, q.x), q.z) for q in P]; P[0] = (0, 0); P[-1] = (0, .645); q = grp('cascaron', (0, 0, z0), g, (.10, -.08, 0))
    base = {'cerroverde': 'piedra_clara', 'carambara': 'nieve', 'candil': 'ciruela', 'papalote': 'abedul'}.get(sp, D['skin']); loft(P, base, parent=q, seg=40)
    R = lambda z: next(a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]+1e-9) for a, b in zip(P, P[1:]) if a[1] <= z <= b[1]+1e-9)
    def dot(a, z, r, m, n=20, sq=1, out=.0): c = Vector((math.cos(a)*(R(z)+out), math.sin(a)*(R(z)+out), z)); nr = Vector((math.cos(a), math.sin(a), (R(z-.02)-R(z+.02))/.04)).normalized(); return cyl(r, .014, c-nr*.004, m, rot=nr.to_track_quat('Z', 'Y').to_euler(), parent=q, seg=n)
    def belt(z, m, t=.012): ring(R(z), t, (0, 0, z), m, parent=q, seg=40)
    if sp == 'hornalla':
        belt(.17, 'cobre', .016); belt(.40, 'cobre', .016); rnd = random.Random(8)
        for i in range(9):
            a = TAU*i/9; pts = [Vector((math.cos(a+d)*(R(z)+.002), math.sin(a+d)*(R(z)+.002), z)) for d, z in ((0, .19), (.16, .245), (-.05, .31), (.10, .385))]; tube(pts, [.010, .013, .013, .008], 'brasa', parent=q, seg=5, n=2)
        chimney((0, 0, .60), .9, (0, 0, 0), q, 'barro')
    elif sp == 'nenufaria':
        for i in range(7): dot(TAU*i/7, .15+.03*(i % 2), .055, 'hoja'); dot(TAU*i/7+.45, .33, .032, 'rosa'); dot(TAU*i/7+.45, .33, .014, 'mostaza', out=.006)
        belt(.235, 'crema', .010); petals((0, 0, .60), 8, .15, .042, 1.05, 'rosa', q); petals((0, 0, .61), 6, .11, .032, .5, 'rosa_claro', q, ph=.4)
    elif sp == 'papalote':
        for i in range(16):
            a0, a1 = TAU*i/16, TAU*(i+1)/16; m_ = PAPEL[i % 4]; sheet(lambda u, v: Vector((math.cos(a0+(a1-a0)*u), math.sin(a0+(a1-a0)*u), 0))*(R(.16+.24*(.5+(v-.5)*(1-abs(2*u-1))))+.003)+Vector((0, 0, .16+.24*(.5+(v-.5)*(1-abs(2*u-1))))), 6, 6, m_, parent=q, thick=.006)
        belt(.13, 'madera_clara', .010); belt(.43, 'madera_clara', .010)
        for s in (-1, 1): sheet(lambda u, v: Vector((s*.13*u, 0, .64+(v-.5)*.15*u+.03*u)), 4, 3, 'ceibo_claro', parent=q, thick=.016)
        ball(.03, (0, 0, .645), 'cobre', parent=q, sub=2)
    elif sp == 'cerroverde':
        leafball(.20, (0, 0, .50), ('hoja_osc', 'hoja', 'hoja_clara'), 130, .06, 2, (1, 1, .78), q, .12, .5)
        for i in range(8): rock(.055, (math.cos(TAU*i/8)*.235, math.sin(TAU*i/8)*.235, .15+.05*(i % 2)), ('piedra', 'piedra_osc')[i % 2], i, parent=q)
        for i in range(3): loft([(.075*(1-i*.25), 0), (.02, .085), (0, .10)], ('pino', 'pino', 'pino_claro')[i], (0, 0, .66+.055*i), parent=q, seg=9, smooth=False)
    elif sp == 'carambara':
        for i in range(12):
            a = TAU*i/12; z = .14+.17*(i % 2); d = Vector((math.cos(a), math.sin(a), 0)); crystal(d*(R(z)-.03)+Vector((0, 0, z)), d*(R(z)+.10)+Vector((0, 0, z+.13)), .034, ('hielo', 'hielo_osc')[i % 2], q)
        for i in range(5): a = TAU*i/5; d = Vector((math.cos(a)*.45, math.sin(a)*.45, 1)); crystal((0, 0, .57), Vector((0, 0, .57))+d*.17, .032, ('hielo', 'hielo_osc')[i % 2], q)
        belt(.24, 'hielo_osc', .008)
    else:
        for i in range(6): a = TAU*i/6+.3; dot(a, .28, .078, 'crema', 24); dot(a, .28, .054, 'indigo_osc', 24, out=.005); dot(a, .28, .028, 'luz_lila', 24, out=.010); dot(a+.52, .43, .022, 'luz_lila'); dot(a+.52, .13, .026, 'mostaza')
        belt(.075, 'mostaza', .010); loft([(.09, 0), (.075, .02), (.03, .05), (.02, .08), (0, .085)], 'cobre', (0, 0, .605), parent=q, seg=16)
    nido(g, .30)
    return g

def nido(g, r, h=.09, n=90, seed=1):
    rnd = random.Random(seed); ring(r, h*.62, (0, 0, h*.55), 'paja', parent=g, seg=30); cyl(r, .05, (0, 0, 0), 'paja', parent=g, seg=30)
    for i in range(n):
        a = TAU*i/n+rnd.uniform(-.1, .1); q = Vector((math.cos(a), math.sin(a), 0))*(r+rnd.uniform(-.045, .06)); t = Vector((-math.sin(a), math.cos(a), 0)); d = (t+Vector((math.cos(a), math.sin(a), 0))*rnd.uniform(-.5, .5)+Vector((0, 0, rnd.uniform(-.28, .28))))*rnd.uniform(.08, .15); z = Vector((0, 0, h*rnd.uniform(.35, 1.25)))
        tube([q+z-d, q+z, q+z+d], [.007, .010, .005], ('paja', 'madera_clara', 'trigo')[i % 3], parent=g, seg=4, n=1)
