"""Small modelling kit for the shop: every primitive makes its own flat charts, so one list of rectangles serves texture, edge wear and light bake.
A chart carries: vertices, normals, triangles, coordinates c in units inside a rectangle (cw, ch), material, tint. No downloads, only numpy."""
import math
import numpy as np

MATS = ['lacquer', 'wood', 'metal', 'iron', 'marble', 'glaze', 'card', 'label', 'cloth', 'straw', 'plaster', 'tin', 'floor', 'dial', 'jewel', 'sky', 'glass', 'dark']
MAT = {m: i for i, m in enumerate(MATS)}


def hsh(i, k=0):
    x = math.sin(i * 127.1 + k * 311.7) * 43758.5453
    return x - math.floor(x)


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def T(x=0, y=0, z=0):
    m = np.eye(4); m[:3, 3] = (x, y, z); return m


def R(axis, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a); m = np.eye(4)
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    m[i, i] = c; m[j, j] = c; m[i, j] = -s; m[j, i] = s; return m


def S(x, y=None, z=None):
    return np.diag([x, x if y is None else y, x if z is None else z, 1.0])


def unit(v):
    v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Proto:
    def __init__(self, name, density=1.0):
        self.name, self.density, self.charts, self.M = name, density, [], np.eye(4)

    def add(self, v, n, f, c, cw, ch, mat, tint, var=0, seed=None, edge=0):
        v, n = np.asarray(v, float), np.asarray(n, float); M = self.M
        v = v @ M[:3, :3].T + M[:3, 3]; n = unit(n @ np.linalg.inv(M[:3, :3])); f = np.asarray(f, int)
        if np.linalg.det(M[:3, :3]) < 0: f = f[:, ::-1]
        self.charts.append(dict(v=v, n=n, f=f, c=np.asarray(c, float), cw=max(cw, 1e-3), ch=max(ch, 1e-3), mat=MAT[mat], tint=rgb(tint) if isinstance(tint, str) else tint, var=var + 2 * edge, seed=hsh(len(self.charts), 3) if seed is None else seed))
        return self

    def at(self, M):
        self.M = M; return self

    # flat rectangle: origin o, edges ax, ay (normal = ax x ay), nx * ny cells
    def quad(self, o, ax, ay, mat, tint, nx=1, ny=1, **k):
        o, ax, ay = map(lambda q: np.asarray(q, float), (o, ax, ay)); w, h = np.linalg.norm(ax), np.linalg.norm(ay); n = unit(np.cross(ax, ay))
        v, c, f = [], [], []
        for j in range(ny + 1):
            for i in range(nx + 1): v.append(o + ax * i / nx + ay * j / ny); c.append((w * i / nx, h * j / ny))
        for j in range(ny):
            for i in range(nx): a = j * (nx + 1) + i; f += [(a, a + 1, a + nx + 2), (a, a + nx + 2, a + nx + 1)]
        return self.add(v, [n] * len(v), f, c, w, h, mat, tint, **k)

    # bevelled box. c = centre, s = size, b = bevel, skip = faces nobody sees ('-z' etc.)
    def box(self, c, s, mat, tint, b=0.02, skip=(), **k):
        c, s = np.asarray(c, float), np.asarray(s, float); b = min(b, s.min() * .45); h = s / 2
        for ax in range(3):
            for sg in (1, -1):
                if ('+' if sg > 0 else '-') + 'xyz'[ax] in skip: continue
                u, w = ((1, 2), (2, 0), (0, 1))[ax]
                fl = 1
                e = np.eye(3); nn = e[ax] * sg
                if np.dot(np.cross(e[u], e[w]), nn) < 0: fl = -1
                gu, gw = [-h[u], -h[u] + b, h[u] - b, h[u]], [-h[w], -h[w] + b, h[w] - b, h[w]]; v, n, cc = [], [], []
                for j in range(4):
                    for i in range(4):
                        p = np.zeros(3); p[ax] = h[ax] * sg; p[u] = gu[i]; p[w] = gw[j]; q = nn.copy(); m = 0
                        if i in (0, 3): q += e[u] * (1 if i else -1); m += 1
                        if j in (0, 3): q += e[w] * (1 if j else -1); m += 1
                        if m:                                                       # the rim sits on the middle of the bevel
                            d = b * (.293 if m == 1 else .423); p[ax] -= sg * d
                            if i in (0, 3): p[u] -= d * (1 if i else -1)
                            if j in (0, 3): p[w] -= d * (1 if j else -1)
                        v.append(p + c); n.append(unit(q)); cc.append((gu[i] + h[u], gw[j] + h[w]))
                f = []
                for j in range(3):
                    for i in range(3): a = j * 4 + i; f += [(a, a + 1, a + 5), (a, a + 5, a + 4)]
                f = np.array(f); f = f if fl > 0 else f[:, ::-1]
                self.add(v, n, f, cc, s[u], s[w], mat, tint, edge=1, **k)
        return self

    # surface of revolution around y. prof = [(r, y), ...] from bottom to top (outside). crease = angle that stays sharp
    def lathe(self, prof, mat, tint, seg=20, crease=40, a0=0, a1=360, flip=False, wob=None, **k):
        P = np.asarray(prof, float); d = np.diff(P, axis=0); L = np.linalg.norm(d, axis=1); keep = L > 1e-6
        P = P[np.concatenate([[True], keep])]; d = np.diff(P, axis=0); L = np.linalg.norm(d, axis=1); nn = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]
        rows, s = [], 0.0
        for i in range(len(P)):
            if i == 0: rows.append((P[0], nn[0], 0.0)); s = 0
            elif i == len(P) - 1: s += L[-1]; rows.append((P[-1], nn[-1], s))
            else:
                s += L[i - 1]
                if np.dot(nn[i - 1], nn[i]) > math.cos(math.radians(crease)): m = unit(nn[i - 1] + nn[i]); rows.append((P[i], m, s))
                else: rows.append((P[i], nn[i - 1], s)); rows.append((P[i], nn[i], s))
        rm = P[:, 0].max(); per = math.radians(a1 - a0) * rm; v, n, c, f = [], [], [], []
        for (p, m, s) in rows:
            for j in range(seg + 1):
                a = math.radians(a0 + (a1 - a0) * j / seg); r = p[0] * (1 if wob is None else wob(a, p[1])); v.append((r * math.sin(a), p[1], r * math.cos(a))); n.append((m[0] * math.sin(a), m[1], m[0] * math.cos(a))); c.append((per * j / seg, s))
        for i in range(len(rows) - 1):
            if abs(rows[i][2] - rows[i + 1][2]) < 1e-9: continue
            for j in range(seg):
                a = i * (seg + 1) + j; b = a + seg + 1
                if rows[i][0][0] > 1e-6: f.append((a, a + 1, b + 1))
                if rows[i + 1][0][0] > 1e-6: f.append((a, b + 1, b))
        n, f = np.array(n), np.array(f)
        if flip: n = -n; f = f[:, ::-1]
        return self.add(v, n, f, c, per, s, mat, tint, **k)

    # round bar along a path
    def tube(self, pts, r, mat, tint, seg=8, closed=False, caps=False, rad=None, **k):
        P = np.asarray(pts, float); N = len(P); tan = np.zeros_like(P)
        for i in range(N):
            a, b = (P[(i - 1) % N], P[(i + 1) % N]) if closed else (P[max(i - 1, 0)], P[min(i + 1, N - 1)]); tan[i] = unit(b - a)
        up = np.array([0, 1, 0.]) if abs(tan[0][1]) < .9 else np.array([1., 0, 0]); x = unit(np.cross(up, tan[0])); fr = []
        for i in range(N): x = unit(x - tan[i] * np.dot(x, tan[i])); fr.append((x, np.cross(tan[i], x)))
        rows = list(range(N)) + ([0] if closed else []); v, n, c, f, s = [], [], [], [], 0.0; per = 2 * math.pi * r
        for q, i in enumerate(rows):
            if q: s += np.linalg.norm(P[i] - P[rows[q - 1]])
            rr = r if rad is None else r * rad(q / (len(rows) - 1))
            for j in range(seg + 1): a = 2 * math.pi * j / seg; d = fr[i][0] * math.cos(a) + fr[i][1] * math.sin(a); v.append(P[i] + d * rr); n.append(d); c.append((s, per * j / seg))
        for i in range(len(rows) - 1):
            for j in range(seg): a = i * (seg + 1) + j; b = a + seg + 1; f += [(a, b + 1, b), (a, a + 1, b + 1)]
        f = np.array(f)[:, ::-1]
        g = np.asarray(v); t = f[0]; fn = np.cross(g[t[1]] - g[t[0]], g[t[2]] - g[t[0]])
        if np.dot(fn, np.asarray(n)[t[0]]) < 0: f = f[:, ::-1]
        self.add(v, n, f, c, max(s, 1e-3), per, mat, tint, **k)
        if caps and not closed:
            for i, sg in ((0, -1), (N - 1, 1)):
                rr = r if rad is None else r * rad(i / (N - 1)); vv = [P[i]] + [P[i] + (fr[i][0] * math.cos(2 * math.pi * j / seg) + fr[i][1] * math.sin(2 * math.pi * j / seg)) * rr for j in range(seg)]
                ff = [(0, 1 + j, 1 + (j + 1) % seg) if sg > 0 else (0, 1 + (j + 1) % seg, 1 + j) for j in range(seg)]
                self.add(vv, [tan[i] * sg] * (seg + 1), ff, [(rr, rr)] + [(rr + rr * math.cos(2 * math.pi * j / seg), rr + rr * math.sin(2 * math.pi * j / seg)) for j in range(seg)], 2 * rr, 2 * rr, mat, tint, **k)
        return self

    # straight moulding: profile [(z, y), ...] listed so that the outside is on the left when walking it, pulled along x from x0 to x1
    def mould(self, prof, x0, x1, mat, tint, crease=35, **k):
        P = np.asarray(prof, float); d = np.diff(P, axis=0); L = np.linalg.norm(d, axis=1); nn = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]; rows, s = [], 0
        for i in range(len(P)):
            if i: s += L[i - 1]
            if i == 0: rows.append((P[0], nn[0], 0))
            elif i == len(P) - 1: rows.append((P[i], nn[-1], s))
            elif np.dot(nn[i - 1], nn[i]) > math.cos(math.radians(crease)): rows.append((P[i], unit(nn[i - 1] + nn[i]), s))
            else: rows += [(P[i], nn[i - 1], s), (P[i], nn[i], s)]
        v, n, c, f = [], [], [], []
        for (p, m, q) in rows:
            for x in (x0, x1): v.append((x, p[1], p[0])); n.append((0, m[1], m[0])); c.append((x - x0, q))
        for i in range(len(rows) - 1):
            if rows[i][2] != rows[i + 1][2]: a = 2 * i; f += [(a, a + 1, a + 3), (a, a + 3, a + 2)]
        return self.add(v, n, f, c, x1 - x0, s, mat, tint, **k)

    # flat outline [(x, y)] with thickness t along z, soft edge b
    def slab(self, poly, t, mat, tint, b=0.012, back=False, **k):
        import mathutils
        P = np.asarray(poly, float); N = len(P)
        if np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]) < 0: P = P[::-1]
        e = unit(np.roll(P, -1, 0) - P); no = np.stack([e[:, 1], -e[:, 0]], 1); vn = unit(no + np.roll(no, 1, 0)); Q = P - vn * b; lo, hi = P.min(0), P.max(0)
        tri = mathutils.geometry.tessellate_polygon([[mathutils.Vector((p[0], p[1], 0)) for p in Q]])
        for sg in ((1, -1) if back else (1,)):
            f = []
            for a, bb, c in tri:
                cr = (Q[bb][0] - Q[a][0]) * (Q[c][1] - Q[a][1]) - (Q[bb][1] - Q[a][1]) * (Q[c][0] - Q[a][0]); f.append((a, bb, c) if cr * sg > 0 else (a, c, bb))
            self.add([(p[0], p[1], sg * t / 2) for p in Q], [(0, 0, sg)] * N, f, Q - lo, *(hi - lo), mat, tint, edge=1, **k)
        v, n, c, f, s = [], [], [], [], 0; rows = [(Q, t / 2, .7), (P, t / 2 - b, 0.15), (P, -t / 2 + b, -.15), (Q, -t / 2, -.7)]
        for i in range(N + 1):
            if i: s += np.linalg.norm(P[i % N] - P[i - 1])
            for (A, z, m) in rows: v.append((*A[i % N], z)); n.append((*vn[i % N], m)); c.append((s, t / 2 - z))
        for i in range(N):
            for j in range(3): a = i * 4 + j; f += [(a, a + 1, a + 5), (a, a + 5, a + 4)]
        return self.add(v, n, f, c, s, t, mat, tint, **k)

    def layout(self, dens):
        """Packs the charts of this part. Returns size and per chart (x, y, w, h) in texels."""
        dd = dens * self.density; sz = []
        for c in self.charts:
            w, h = c['cw'] * dd, c['ch'] * dd; sz.append((int(min(max(3, math.ceil(w)), 1500)), int(min(max(3, math.ceil(h)), 1500))))
        area = sum((w + 2) * (h + 2) for w, h in sz); W = int(min(2040, max(max((w for w, h in sz), default=0) + 2, math.sqrt(area) * 1.08))); out = [None] * len(sz); x = y = row = 0
        for i in sorted(range(len(sz)), key=lambda i: (-sz[i][1], -sz[i][0])):
            w, h = sz[i]
            if x + w + 2 > W: x = 0; y += row; row = 0
            out[i] = (x + 1, y + 1, w, h); x += w + 2; row = max(row, h + 2)
        return W, y + row, out


def shelf_pack(sizes, W):
    """Places rectangles in rows, best row first. Returns positions and height."""
    rows, pos, H = [], [None] * len(sizes), 0
    for i in sorted(range(len(sizes)), key=lambda i: (-sizes[i][1], -sizes[i][0])):
        w, h = sizes[i]; best = None
        for r in rows:
            if r[2] + w <= W and h <= r[1] and (best is None or r[1] < best[1]): best = r
            if best is not None and best[1] <= h * 1.1: break
        if best is None: best = [H, h, 0]; rows.append(best); H += h
        pos[i] = (best[2], best[0]); best[2] += w
    return pos, H
