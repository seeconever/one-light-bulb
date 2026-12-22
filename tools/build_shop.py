"""Builds the lamp shop and bakes its light. Run: blender -b --factory-startup --python tools/build_shop.py -- [--size 4096] [--spp 128] [--geo]   (--geo: only counts, no bake)
  assets/shop/shop.bin   parts + placements, gzip (the page unfolds them)      assets/shop/dusk.webp, lamps.webp   light of the two states, coded as (E / pi / range) ^ 0.4
  assets/shop/probe.bin  light in the air of the room for everything that moves: six directions on a grid, both states"""
import gzip, json, math, os, subprocess, sys, time
import numpy as np
import bpy
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import shop_model
from shop_kit import MATS, MAT, shelf_pack

ROOT = os.path.dirname(HERE); OUT = os.path.join(ROOT, 'assets', 'shop'); args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda k, d: type(d)(args[args.index('--' + k) + 1]) if '--' + k in args else d
SIZE, SPP, GEO = opt('size', 4096), opt('spp', 128), '--geo' in args
WORK = opt('work', os.path.join(os.environ.get('TEMP', '/tmp'), 'one-light-bulb', 'shop')); os.makedirs(WORK, exist_ok=True); os.makedirs(OUT, exist_ok=True); T0 = time.time()
say = lambda *a: print('[shop]', f'{time.time() - T0:6.1f}s', *a, flush=True)

js = "import('./src/shop/spots.js').then(async m => { const t = await import('./src/timeline.js'); const u = {}; for (const [w, n] of [['left', 7], ['back', 10], ['counter', 8], ['front', 6]]) u[w] = Array.from({ length: n }, (_, c) => m.drawerU(w, c)); process.stdout.write(JSON.stringify({ PLAN: m.PLAN, OPENINGS: m.OPENINGS, SUN_DIR: m.SUN_DIR, LAMP_HOOKS: m.LAMP_HOOKS, SHELF_SPOTS: m.SHELF_SPOTS, DOORS: m.DOORS, DRAWER: m.DRAWER, CRATES: m.CRATES, POST_Z: m.POST_Z, POST_X: m.POST_X, SOCKET: t.SOCKET, drawerU: u })); })"
spots = json.loads(subprocess.run(['node', '--input-type=module', '-e', js], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
sh = shop_model.Shop(spots); shop_model.build(sh); names = list(sh.P); say(len(names), 'parts', len(sh.placed), 'placements')

# ---- light map: every placement gets its own copy of the part's rectangles. Find the finest scale that fits
used = {}
for q in sh.placed: used.setdefault(q['p'], 0); used[q['p']] += 1
names = [n for n in names if n in used]; is_glass = {n: all(c['mat'] == MAT['glass'] for c in sh.P[n].charts) for n in names}
lit = [i for i, q in enumerate(sh.placed) if not is_glass[q['p']]]
def fit(dens):
    lay = {n: sh.P[n].layout(dens) for n in names if not is_glass[n]}; pos, H = shelf_pack([(lay[sh.placed[i]['p']][0], lay[sh.placed[i]['p']][1]) for i in lit], SIZE); return lay, pos, H
lo, hi = 4.0, 80.0
for _ in range(9):
    mid = (lo + hi) / 2; H = fit(mid)[2]; lo, hi = (mid, hi) if H <= SIZE else (lo, mid)
DENS = lo; lay, pos, H = fit(DENS); offs = {i: p for i, p in zip(lit, pos)}; say(f'{DENS:.1f} texels per unit, height {H} of {SIZE}')

# ---- write the parts
geo = {}
for n in names:
    P = sh.P[n]; V, N, C, K, F, tab, b = [], [], [], [], [], [], 0
    for k, c in enumerate(P.charts):
        m = len(c['v']); V.append(c['v']); N.append(c['n']); C.append(np.clip(c['c'] / (c['cw'], c['ch']), 0, 1)); K.append(np.full(m, k)); F.append(c['f'] + b); b += m
        r = (0, 0, 1, 1) if is_glass[n] else lay[n][2][k]; tab.append((c['cw'], c['ch'], *r, c['mat'], *c['tint'], c['var'], c['seed']))
    geo[n] = dict(v=np.concatenate(V), n=np.concatenate(N), c=np.concatenate(C), k=np.concatenate(K), f=np.concatenate(F), t=np.array(tab, float))
blob, head = bytearray(), dict(size=SIZE, density=DENS, mats=MATS, protos=[], groups=[])
def put(a):
    a = np.ascontiguousarray(a)
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
for n in names:
    g = geo[n]; lo_, hi_ = g['v'].min(0), g['v'].max(0); ext = np.maximum(hi_ - lo_, 1e-4); nv = len(g['v'])
    head['protos'].append(dict(name=n, nv=nv, nf=len(g['f']), nc=len(g['t']), lo=[round(float(x), 5) for x in lo_], ext=[round(float(x), 5) for x in ext], glass=int(is_glass[n]),
        v=put(np.round((g['v'] - lo_) / ext * 65535).astype('<u2')), n=put(np.round(np.clip(g['n'], -1, 1) * 127).astype('i1')), c=put(np.round(g['c'] * 65535).astype('<u2')), k=put(g['k'].astype('<u2')), f=put(g['f'].astype('<u2' if nv < 65536 else '<u4')), t=put(g['t'].astype('<f4'))))
groups = sorted({q['g'] for q in sh.placed}); idx = {n: i for i, n in enumerate(names)}
head['groups'] = groups; head['count'] = len(sh.placed)
head['pm'] = put(np.array([q['M'][:3].flatten() for q in sh.placed], '<f4')); head['pi'] = put(np.array([(idx[q['p']], *(offs.get(i, (0, 0))), groups.index(q['g']), q['door'] + 1, 0 if q['tint'] is None else 1) for i, q in enumerate(sh.placed)], '<u2')); head['pt'] = put(np.array([(*(q['tint'] or (0, 0, 0)), int(q['seed'] * 255) & 255) for q in sh.placed], 'u1'))
hj = json.dumps(head, separators=(',', ':')).encode(); hj += b' ' * (-len(hj) % 4); raw = len(hj).to_bytes(4, 'little') + hj + bytes(blob); packed = gzip.compress(raw, 9, mtime=0)
tris = sum(len(geo[q['p']]['f']) for q in sh.placed); verts = sum(len(geo[q['p']]['v']) for q in sh.placed); say(f'shop.bin {len(packed) / 1e6:.2f} MB, {tris / 1e6:.2f} M triangles, {verts / 1e6:.2f} M vertices')
if GEO: sys.exit(0)                                                               # parts and light belong together, so nothing is published without a bake
STAGE = os.path.join(WORK, 'stage'); os.makedirs(STAGE, exist_ok=True); open(os.path.join(STAGE, 'shop.bin'), 'wb').write(packed)

# ---------------------------------------------------------------- the bake
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
ALB = dict(metal=.55, iron=1.0, glaze=.9, jewel=.5)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles
try:
    pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'OPTIX'; pf.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in pf.devices]; cy.device = 'GPU'
except Exception as e: say('cpu', e)
cy.samples = SPP; cy.use_adaptive_sampling = False; cy.diffuse_bounces = 5; cy.max_bounces = 6; cy.sample_clamp_indirect = 6; cy.use_light_tree = True; sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0

def mesh_from(items, name, shift=None):                                      # the sky discs behind the openings stay out, light must come in
    V, N, UV, A, F, b = [], [], [], [], [], 0
    for i in items:
        q = sh.placed[i]; g = geo[q['p']]; t = g['t'][g['k']]; M = q['M']; v = g['v'] @ M[:3, :3].T + M[:3, 3]; v = v + shift[i] if shift else v; n = g['n'] @ np.linalg.inv(M[:3, :3]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); f = g['f'][:, ::-1] if np.linalg.det(M[:3, :3]) < 0 else g['f']
        ox, oy = offs[i]; uv = np.stack([(ox + t[:, 2] + .5 + g['c'][:, 0] * (t[:, 4] - 1)) / SIZE, (oy + t[:, 3] + .5 + g['c'][:, 1] * (t[:, 5] - 1)) / SIZE], 1)
        tint = t[:, 7:10].copy()
        if q['tint'] is not None: tint[t[:, 10].astype(int) % 2 == 1] = q['tint']
        a = lin(tint / 255) * np.array([ALB.get(m, 1) for m in MATS])[t[:, 6].astype(int)][:, None]; a[t[:, 6] == MAT['sky']] = 0; V.append(v); N.append(n); UV.append(uv); A.append(a); F.append(f[t[f[:, 0], 6] != MAT['sky']] + b); b += len(v)
    V, N, UV, A, F = map(np.concatenate, (V, N, UV, A, F)); return mesh(name, V, N, F, UV, A)

def mesh(name, V, N, F, UV, A):
    me = bpy.data.meshes.new(name); m = len(F); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype('f4')[:, [0, 2, 1]].ravel() * np.tile([1, -1, 1], len(V))); me.loops.add(m * 3); me.loops.foreach_set('vertex_index', F.astype('i4').ravel()); me.polygons.add(m); me.polygons.foreach_set('loop_start', np.arange(0, m * 3, 3, dtype='i4')); me.polygons.foreach_set('use_smooth', np.ones(m, bool))
    me.uv_layers.new(name='LM').data.foreach_set('uv', UV.astype('f4')[F.ravel()].ravel()); ca = me.color_attributes.new('alb', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([A, np.ones((len(A), 1))], 1).astype('f4').ravel()); me.update(); me.validate()
    nb = N.astype('f4')[:, [0, 2, 1]] * (1, -1, 1); 
    try: me.normals_split_custom_set_from_vertices(nb.tolist())
    except Exception as e: say('normals', e)
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); ob.data.materials.append(MATL); return ob

MATL = bpy.data.materials.new('m'); MATL.use_nodes = True; nt = MATL.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); d_ = nt.nodes.new('ShaderNodeBsdfDiffuse'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'alb'; nt.links.new(at.outputs[0], d_.inputs[0]); nt.links.new(d_.outputs[0], o_.inputs[0]); tex = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tex; tex.select = True
B3 = lambda p: (p[0], -p[2], p[1])                                              # shop space -> Blender space
doors = [i for i in lit if sh.placed[i]['door'] >= 0]; dset = set(doors); room = mesh_from([i for i in lit if i not in dset], 'room'); shut = mesh_from(doors, 'shut')
nrm = {i: sh.placed[i]['M'][:3, 2] * spots['DRAWER']['open'] * .9 for i in doors}; opened = mesh_from(doors, 'opened', nrm); say('meshes')

# probes: tiny cubes, one texel block per face
GX, GY_, GZ = 15, 12, 12; lo3, hi3 = np.array([-12.2, .45, -9.0]), np.array([12.2, 20.2, 10.2]); K = 4; PN = GX * GY_ * GZ; PW = GX * 6 * (K + 2); PH = GY_ * GZ * (K + 2); pv, pn, pf_, puv = [], [], [], []
dirs = [np.eye(3)[a] * s for a in range(3) for s in (1, -1)]
for z in range(GZ):
    for y in range(GY_):
        for x in range(GX):
            c = lo3 + (hi3 - lo3) * (np.array([x, y, z]) / (GX - 1, GY_ - 1, GZ - 1))
            for k, n in enumerate(dirs):
                u = np.roll(np.abs(n), 1); w = np.cross(n, u); b = len(pv); e = .03; pv += [c + n * e + (u * i + w * j) * e for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; pn += [n] * 4; pf_ += [(b, b + 1, b + 2), (b, b + 2, b + 3)]; X, Y = (x * 6 + k) * (K + 2) + 1, (z * GY_ + y) * (K + 2) + 1; puv += [((X + i * K) / PW, (Y + j * K) / PH) for i, j in ((0, 0), (1, 0), (1, 1), (0, 1))]
pv, pn, pf_, puv = map(np.array, (pv, pn, pf_, puv)); probe = mesh('probe', pv, pn, pf_, puv, np.full((len(pv), 3), .5)); probe.visible_diffuse = False; probe.visible_shadow = False; probe.visible_transmission = False

lights = []
def lamp(kind, loc, color, power, **k):
    l = bpy.data.lights.new('l', kind); l.color = color; l.energy = power; ob = bpy.data.objects.new('l', l); ob.location = B3(loc); sc.collection.objects.link(ob)
    aim = k.pop('aim', None); [setattr(l, a, v) for a, v in k.items()]
    if aim is not None:
        import mathutils; ob.rotation_euler = mathutils.Vector(B3(aim)).to_track_quat('-Z', 'Y').to_euler()
    lights.append(ob); return ob
def clear():
    for ob in lights: bpy.data.objects.remove(ob)
    lights.clear()

def bake(what, passes, w, h, obs, res=None):
    img = bpy.data.images.new('b', w, h, alpha=False, float_buffer=True); tex.image = img
    bpy.ops.object.select_all(action='DESELECT')
    for i, (ob, hide) in enumerate(obs):
        for o2 in (room, shut, opened, probe): o2.hide_render = o2 in hide or (o2 is probe and ob is not probe); o2.select_set(False)
        ob.hide_render = False; ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, margin=2 if ob is not probe else 0, margin_type='EXTEND', use_clear=(i == 0))
    a = np.empty(w * h * 4, 'f4'); img.pixels.foreach_get(a); bpy.data.images.remove(img); say('bake', what, passes, w); return a.reshape(h, w, 4)[:, :, :3].copy()

def both(what, passes):
    m = bake(what, passes, SIZE, SIZE, [(room, (opened,)), (opened, (shut,))]); p = bake(what + ' air', passes, PW, PH, [(probe, (opened,))]); q = np.zeros((GZ, GY_, GX, 6, 3), 'f4')
    for k in range(6):
        for i in range(K):
            for j in range(K): q[..., k, :] += p[(np.arange(GZ)[:, None, None] * GY_ + np.arange(GY_)[None, :, None]) * (K + 2) + 1 + j, (np.arange(GX)[None, None, :] * 6 + k) * (K + 2) + 1 + i] / K / K
    return m, q

P = spots['PLAN']; WY = P['winY']; D = np.array(spots['SUN_DIR'])
def wall_pt(o, d=.05): return ((-13 + d, WY, o['u']), (1, 0, 0)) if o['wall'] == 'left' else ((o['u'], WY, -10 + d), (0, 0, 1))
ALL = {'DIRECT', 'INDIRECT'}; dusk_c, sun_c = (.42, .72, .95), (1.0, .50, .18)
# dusk 1: blue sky through the openings, a soft teal veil from above and from the shop front, so that forms read
for o in spots['OPENINGS']: p, n = wall_pt(o); lamp('AREA', p, (.36, .72, 1.0), 900 * (.5 + .5 * o['k']), shape='DISK', size=2.0, aim=(n[0], -.75, n[2]))
lamp('AREA', (0, 19.6, .5), dusk_c, 2300, shape='RECTANGLE', size=18, size_y=14, aim=(0, -1, 0)); lamp('AREA', (0, 10.5, 9.5), (.42, .74, .86), 1500, shape='RECTANGLE', size=20, size_y=13, aim=(0, -.35, -1)); lamp('AREA', (-9.5, 9.2, 2), (1.0, .62, .34), 320, shape='RECTANGLE', size=2, size_y=14, aim=(.6, -1, 0))
dusk, pdusk = both('dusk', ALL); clear()
# dusk 2: only the bounced part of the sun; the beams themselves are live. Each opening has a pane that lets through its own share
import mathutils
panes = []
for o in spots['OPENINGS']:
    p, n = wall_pt(o, -.3); m = bpy.data.materials.new('pane'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); q = t.nodes.new('ShaderNodeBsdfTransparent'); q.inputs[0].default_value = (*[o['k']] * 3, 1); t.links.new(q.outputs[0], t.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=2.6, location=B3(p)); ob = bpy.context.object; ob.rotation_euler = mathutils.Vector(B3(n)).to_track_quat('Z', 'Y').to_euler(); ob.data.materials.append(m); panes.append(ob)
cy.transparent_max_bounces = 8; SUN_E = 34.0; lamp('SUN', (0, 30, 0), sun_c, SUN_E, aim=tuple(D), angle=.02)
a_, b_ = both('sun', {'INDIRECT'}); clear(); dusk += a_; pdusk += b_; [bpy.data.objects.remove(o) for o in panes]
# lamps on: one light at every lamp point, in its own colour, plus the glow of the big bulb
hexl = lambda h: lin(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.)
for h in spots['LAMP_HOOKS'] + spots['SHELF_SPOTS']:
    c = hexl(h['hex']); c = (c / c.max()) ** 2.1; c = c / (c @ (.3, .55, .15)) ** .6; k = {'rail': 14, 'gallery': 420, 'arm': 130}.get(h.get('kind'), 150) * (h['r'] / .5) ** 1.1; x_, y_, z_ = h['lamp']; near = min(13 - abs(x_), z_ + 10)
    if h.get('kind') == 'rail': k *= 7 if y_ > 13 and near < 3.2 else 1                      # those close to the pale upper wall paint it
    lamp('POINT', h['lamp'], tuple(c / c.max()), k * c.max(), shadow_soft_size=.12)
    if h.get('kind') == 'rail' and y_ < 14.5: lamp('SPOT', h['lamp'], tuple((c / c.max()) ** 1.35), 70 * y_ ** 1.7 * c.max() ** .5, shadow_soft_size=.18, spot_size=math.radians(58), spot_blend=.75, aim=(0, -1, 0))      # shades throw a pool of colour on the floor
s = spots['SOCKET']; lamp('POINT', (0, s['y'] - .7, 0), (1, .72, .40), 120, shadow_soft_size=.3)
on, pon = both('lamps', ALL); clear()
np.savez(os.path.join(WORK, f'bake_{SIZE}.npz'), dusk=dusk.astype('f2'), on=on.astype('f2'), pdusk=pdusk, pon=pon); say('raw saved')

# ---- clean the noise: guides are world normals and a colour per rectangle, so light does not leak from one rectangle to the next
def guides():
    g, c = np.zeros((SIZE, SIZE, 3), 'f4'), np.zeros((SIZE, SIZE, 3), 'f4'); r = np.random.default_rng(1)
    for i in lit:
        q = sh.placed[i]; e = geo[q['p']]; ox, oy = offs[i]; first = np.unique(e['k'], return_index=True)[1]; N = e['n'][first] @ np.linalg.inv(q['M'][:3, :3]); N /= np.linalg.norm(N, axis=1, keepdims=True); col = r.random((len(N), 3)) * .8 + .1
        for t, n, cc in zip(e['t'], N, col): x, y, w, h = int(ox + t[2]) - 1, int(oy + t[3]) - 1, int(t[4]) + 2, int(t[5]) + 2; g[y:y + h, x:x + w] = n; c[y:y + h, x:x + w] = cc
    return g, c

def denoise(img, nor, alb):
    h, w = img.shape[:2]; r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; g = bpy.data.node_groups.new('dn', 'CompositorNodeTree'); sc.compositing_node_group = g; src = []
    for n, a in (('col', img), ('nor', nor), ('alb', alb)):
        im = bpy.data.images.new(n, w, h, alpha=False, float_buffer=True); im.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1), 'f4')], 2).astype('f4').ravel()); im.update(); fn = os.path.join(WORK, n + '.exr'); im.filepath_raw = fn; im.file_format = 'OPEN_EXR'; im.save(); bpy.data.images.remove(im); nd = g.nodes.new('CompositorNodeImage'); nd.image = bpy.data.images.load(fn); nd.image.colorspace_settings.name = 'Non-Color'; src.append(nd)
    dn = g.nodes.new('CompositorNodeDenoise')
    for s_, name in zip(src, ('Image', 'Normal', 'Albedo')): g.links.new(s_.outputs[0], dn.inputs[name])
    g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); out = g.nodes.new('NodeGroupOutput'); g.links.new(dn.outputs[0], out.inputs[0])
    if not sc.camera: cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    for o in bpy.data.objects: o.hide_render = True
    r.engine = 'BLENDER_WORKBENCH'; r.use_compositing = True; r.image_settings.media_type = 'IMAGE' if hasattr(r.image_settings, 'media_type') else None; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; r.filepath = os.path.join(WORK, 'dn_out.exr'); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(r.filepath, check_existing=False); im.colorspace_settings.name = 'Non-Color'; a = np.empty(w * h * 4, 'f4'); im.pixels.foreach_get(a); bpy.data.images.remove(im); sc.compositing_node_group = None; return np.maximum(a.reshape(h, w, 4)[:, :, :3], 0)

def save(a, name, rng):
    h, w = a.shape[:2]; v = np.clip(a / rng, 0, 1) ** .4; im = bpy.data.images.new(name, w, h, alpha=False); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.concatenate([v[::-1], np.ones((h, w, 1), 'f4')], 2).astype('f4').ravel()); r = sc.render; f = r.image_settings; f.file_format = 'WEBP'; f.color_mode = 'RGB'; f.quality = opt('quality', 88); sc.view_settings.view_transform = 'Raw'; meta['check'][name] = [float(x) for x in v[32::64, 32::64].mean((0, 1))]; p = os.path.join(STAGE, name + '.webp'); im.save_render(p, scene=sc); bpy.data.images.remove(im); say(p, os.path.getsize(p) / 1e6)

gn, gc = guides(); meta = dict(size=SIZE, dusk=float(np.percentile(dusk[::7, ::7], 99.8)) * 1.3, on=float(np.percentile(on[::7, ::7], 99.8)) * 1.3, check={}, grid=[GX, GY_, GZ], lo=lo3.tolist(), hi=hi3.tolist())
for a, n in ((dusk, 'dusk'), (on, 'lamps')): save(denoise(a, gn, gc), n, meta['dusk' if n == 'dusk' else 'on']); say(n, 'mean', a.mean(), 'range', meta)
# grid points that sit inside furniture take the light of their neighbours
def heal(q):
    l = q.sum((3, 4)); bad = l < np.median(l) * .06
    for _ in range(3):
        acc, n = np.zeros_like(q), np.zeros(q.shape[:3] + (1, 1), 'f4'); ok = ~bad
        for ax in range(3):
            for s_ in (1, -1):
                m = np.roll(ok, s_, ax); e = [slice(None)] * 3; e[ax] = 0 if s_ > 0 else -1; m[tuple(e)] = False; acc += np.roll(q, s_, ax) * m[..., None, None]; n += m[..., None, None]
        fix = bad & (n[..., 0, 0] > 0); q[fix] = (acc / np.maximum(n, 1))[fix]; bad &= ~fix
    return q
A = np.stack([heal(pdusk), heal(pon)]); A = A.transpose(0, 4, 1, 2, 3, 5); buf = np.ones(A.shape[:-1] + (4,), '<f2'); buf[..., :3] = A; open(os.path.join(STAGE, 'probe.bin'), 'wb').write(gzip.compress(buf.tobytes(), 9, mtime=0)); 
# all five files change in one moment; the page compares their sizes with light.json and refuses a mixed set
FILES = ['shop.bin', 'dusk.webp', 'lamps.webp', 'probe.bin']; meta['files'] = {n: os.path.getsize(os.path.join(STAGE, n)) for n in FILES}
with open(os.path.join(STAGE, 'light.json'), 'w') as fh: json.dump(meta, fh)
import shutil
for n in FILES + ['light.json']: shutil.copyfile(os.path.join(STAGE, n), os.path.join(OUT, n + '.new'))
for n in FILES + ['light.json']: os.replace(os.path.join(OUT, n + '.new'), os.path.join(OUT, n))
say('done')
