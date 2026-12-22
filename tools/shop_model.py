"""Everything that stands in the shop, as parts (Proto) and placements. One wall system, many different bays, one bag of props that all belong to light."""
import math
import numpy as np
from shop_kit import Proto, T, R, S, hsh, rgb, unit

TEAL, TEAL2, DEEP, MINT = '#1f6057', '#2a6f63', '#143c37', '#8fc3ab'
OAK, HONEY, WALNUT = '#ad7a45', '#b57f47', '#6d4426'
BRASS, COPPER, STEEL, IRON, IVORY = '#d9a441', '#d07a48', '#b9bdb8', '#2b3331', '#e4dac2'
CLOTH = ['#c23b2e', '#e0a22e', '#1f8f8a', '#e9dcc0', '#7a3f8c', '#3d6fb0', '#d9632f', '#6f9b3a', '#b8476a', '#2f2a2a']
CARD = ['#c9a87a', '#d9cdb0', '#9fb8a4', '#b5563c', '#5d8f8c', '#d8b25a', '#a9774f']
ENAMEL = ['#1f7f78', '#e9e2cf', '#c5402f', '#e2a93a', '#37547a', '#7fb79f']


class Shop:
    def __init__(self, spots):
        self.sp, self.P, self.placed, self.doors, self.group = spots, {}, [], [], 'room'

    def proto(self, name, make, density=1.0):
        if name not in self.P: p = Proto(name, density); make(p); self.P[name] = p
        return self.P[name]

    def put(self, name, M, tint=None, seed=None, group=None, door=-1):
        self.placed.append(dict(p=name, M=np.asarray(M, float), tint=rgb(tint) if isinstance(tint, str) else tint, seed=hsh(len(self.placed), 9) if seed is None else seed, g=group or self.group, door=door))

    def one(self, name, make, M=None, density=1.0, **k):
        self.proto(name, make, density); self.put(name, np.eye(4) if M is None else M, **k)


# ---------------------------------------------------------------- hardware and drawers
def label_holder(p, x, y, z, w=.26, h=.13):
    for (cx, cy, sx, sy) in ((0, h / 2, w, .022), (0, -h / 2, w, .022), (-w / 2, 0, .022, h), (w / 2, 0, .022, h)): p.box((x + cx, y + cy, z + .010), (sx, sy, .02), 'metal', BRASS, b=.006, skip=('-z',))
    p.quad((x - w / 2, y - h / 2, z + .006), (w, 0, 0), (0, h, 0), 'label', '#f3ead2')
    for s in (-1, 1): p.at(T(x + s * (w / 2 + .022), y, z) @ R('x', 90)).lathe([(.018, 0), (.016, .008), (0, .012)], 'metal', BRASS, seg=6); p.at(np.eye(4))


def knob(p, x, y, z, r=.045, mat='metal', tint=BRASS): p.at(T(x, y, z) @ R('x', 90)).lathe([(r * .95, 0), (r * .9, .012), (r * .42, .02), (r * .4, .05), (r * .9, .065), (r, .085), (r * .8, .108), (0, .118)], mat, tint, seg=12); p.at(np.eye(4))


def cup_pull(p, x, y, z, w=.34, h=.13):
    N, M = 10, 5; v, n, c, f = [], [], [], []
    for j in range(M + 1):
        b = math.pi / 2 * j / M
        for i in range(N + 1):
            a = math.pi * i / N; d = np.array((math.cos(a) * math.cos(b) * w / 2, math.sin(b) * h, math.sin(a) * math.cos(b) * .10)); v.append(d + (x, y - h * .4, z)); n.append(unit(d / np.array((w * w / 4, h * h, .01)))); c.append((w * i / N * 1.2, h * j / M * 1.3))
    for j in range(M):
        for i in range(N): a = j * (N + 1) + i; f += [(a, a + N + 2, a + 1), (a, a + N + 1, a + N + 2)]
    p.add(v, n, f, c, w * 1.2, h * 1.3, 'metal', BRASS); p.box((x, y + h * .66, z + .008), (w * 1.12, .045, .016), 'metal', BRASS, b=.006, skip=('-z',))


def front(p, w, h, mat, tint, frame=.05):
    p.box((0, h / 2, .03), (w, h, .06), mat, tint, b=.014, skip=('-z',), var=1)
    if frame:
        for (cx, cy, sx, sy) in ((0, h - frame, w - .06, .035), (0, frame, w - .06, .035), (-w / 2 + frame, h / 2, .035, h - 2 * frame - .03), (w / 2 - frame, h / 2, .035, h - 2 * frame - .03)): p.box((cx, cy, .064), (sx, sy, .022), mat, tint, b=.009, skip=('-z',), var=1)


def drawer_s(p, m='lacquer', t=TEAL): front(p, .64, .44, m, t, .045); label_holder(p, 0, .30, .062, .25, .12); knob(p, 0, .135, .06, .042)
def drawer_m(p, m='lacquer', t=TEAL): front(p, 1.32, .44, m, t, .045); label_holder(p, 0, .30, .062, .30, .12); [knob(p, x, .19, .06, .045) for x in (-.36, .36)]
def drawer_t(p, m='lacquer', t=TEAL): front(p, .30, .44, m, t, 0); label_holder(p, 0, .31, .062, .17, .11); knob(p, 0, .14, .06, .034)


def drawer_big(p, h, mat='lacquer', tint=TEAL):
    w, d = 1.46, 1.35; front(p, w, h, mat, tint, .075); label_holder(p, 0, h * .68, .062, .42, .20); cup_pull(p, 0, h * .36, .058, .42, .15)
    for s in (-1, 1): p.box((s * (w / 2 - .09), h * .45, -d / 2), (.07, h * .8, d), 'wood', '#c79a63', b=.012, skip=('+z',))
    p.box((0, h * .42, -1.09), (w - .2, h * .74, .05), 'wood', '#c79a63', b=.01, skip=('-y', '-z')); p.box((0, .08, -d / 2), (w - .2, .05, d), 'wood', '#c79a63', b=.01, skip=('-y', '+z')); p.quad((-w / 2 + .1, .09, -.002), (w - .2, 0, 0), (0, h * .8, 0), 'wood', '#c79a63'); p.quad((w / 2 - .1, .09, -.001), (-(w - .2), 0, 0), (0, h * .8, 0), 'wood', '#c79a63')


# ---------------------------------------------------------------- props: local origin = middle of the foot, front = +z
def glass_bulb(p, r=.17, tint='#ffffff'):
    p.lathe([(0, -r), (r * .5, -r * .866), (r * .87, -r * .5), (r, 0), (r * .92, r * .42), (r * .66, r * .86), (r * .42, r * 1.25), (r * .36, r * 1.6)], 'glass', tint, seg=14, crease=80)


def bulb_cap(p, r=.17): p.lathe([(r * .37, r * 1.45), (r * .40, r * 1.5), (r * .36, r * 1.6), (r * .41, r * 1.7), (r * .36, r * 1.8), (r * .41, r * 1.9), (r * .36, r * 2.0), (r * .40, r * 2.1), (r * .2, r * 2.25), (r * .12, r * 2.3), (0, r * 2.32)], 'metal', BRASS, seg=12, crease=60)


def filament(p, r=.17):
    p.tube([(-r * .1, r * 1.5, 0), (-r * .12, r * .4, 0), (-r * .45, r * .1, 0)], .006, 'metal', STEEL, seg=4); p.tube([(r * .1, r * 1.5, 0), (r * .12, r * .4, 0), (r * .45, r * .1, 0)], .006, 'metal', STEEL, seg=4)
    p.tube([(r * (-.45 + .9 * i / 24), r * (.1 + .06 * math.cos(i * 3.14)), r * .06 * math.sin(i * 1.57)) for i in range(25)], .005, 'metal', COPPER, seg=3)


def straw_nest(p, w, d, h, n=60, s=1):
    N = 12; v, nn, c, f = [], [], [], []
    H = lambda i, j: h * (.55 + .45 * math.sin(i * 1.7 + s) * math.cos(j * 2.1 + s * 2)) * (1 - .5 * max(abs(i / N * 2 - 1), abs(j / N * 2 - 1)) ** 4)
    for j in range(N + 1):
        for i in range(N + 1): v.append((-w / 2 + w * i / N, H(i, j), -d / 2 + d * j / N)); gx, gz = (H(i + .5, j) - H(i - .5, j)) * N / w, (H(i, j + .5) - H(i, j - .5)) * N / d; nn.append(unit((-gx, 1, -gz))); c.append((w * i / N, d * j / N))
    for j in range(N):
        for i in range(N): a = j * (N + 1) + i; f += [(a, a + N + 2, a + 1), (a, a + N + 1, a + N + 2)]
    p.add(v, nn, f, c, w, d, 'straw', '#d8b35e')
    for q in range(n):
        x, z, a, l = (hsh(q, s) - .5) * w * 1.02, (hsh(q, s + 1) - .5) * d * 1.02, hsh(q, s + 2) * 6.28, .16 + .26 * hsh(q, s + 3); y = h * .55; b = hsh(q, s + 4) * .16
        p.tube([(x - math.cos(a) * l / 2, y - .02, z - math.sin(a) * l / 2), (x, y + b, z), (x + math.cos(a) * l / 2, y + .01 + b * .3, z + math.sin(a) * l / 2)], .009, 'straw', '#e2c274', seg=3)


def crate_boards(p, w, h, d, tint='#b58a55', rows=3):
    bh = h / rows
    for i in range(rows):
        y = bh * (i + .5)
        for s in (-1, 1):
            p.box((0, y, s * d / 2), (w, bh - .035, .05), 'wood', tint, b=.012); p.box((s * w / 2, y, 0), (.05, bh - .035, d - .06), 'wood', tint, b=.012)
    for sx in (-1, 1):
        for sz in (-1, 1): p.box((sx * (w / 2 - .06), h / 2 + .01, sz * (d / 2 - .055)), (.09, h + .02, .07), 'wood', tint, b=.012)
    p.quad((-w / 2, .04, d / 2), (w, 0, 0), (0, 0, -d), 'wood', tint)


def bulb_tray(p, cols=3, s=0):
    w, d, h = 1.15, .72, .30; crate_boards(p, w, h, d, rows=1); p.at(T(0, .1, 0)); straw_nest(p, w - .08, d - .08, .2, 34, s + 2); p.at(np.eye(4))
def tray_bulbs(sh, M, s):
    for i in range(3):
        for j in range(2): r = .8 + .35 * hsh(i * 7 + j, s); sh.bulb(M @ T((i - 1) * .36 + .03 * hsh(i, s + 3), .37 + .04 * hsh(j, s), (j - .5) * .30) @ R('y', hsh(i + j * 3, s + 1) * 360) @ R('z', 60 + 60 * hsh(i + 5 * j, s + 2)) @ S(r), i + j + int(s * 10))


def spool(p, r=.36, h=.46, core=.27, wood='#c08c50'):
    p.lathe([(0, 0), (r * .98, 0), (r, .012), (r, .05), (r * .98, .062), (core, .066)], 'wood', wood, seg=22); p.lathe([(core, h - .066), (r * .98, h - .062), (r, h - .05), (r, h - .012), (r * .98, h), (.07, h), (.06, h - .05), (0, h - .05)], 'wood', wood, seg=22)
    m = [(core * 1.0, .066)]; n = 7
    for i in range(n):
        y0, y1 = .066 + (h - .132) * i / n, .066 + (h - .132) * (i + 1) / n; q = core + (r - core) * .62; m += [(q - .012, y0 + .004), (q, (y0 + y1) / 2), (q - .012, y1 - .004)]
    p.lathe(m + [(core, h - .066)], 'cloth', '#c23b2e', seg=22, crease=70, var=1)
    p.tube([(r * .75, h * .5, r * .42), (r * .95, h * .3, r * .6), (r * 1.02, h * .06, r * .75), (r * 1.25, .02, r * .9)], .022, 'cloth', '#c23b2e', seg=6, var=1)


def insulator(p, big=1):
    k = big; skirt = lambda y, r=.225: [(.125, y), (r - .01, y + .012), (r, y + .035), (r - .02, y + .075), (.14, y + .115), (.125, y + .13)]
    p.lathe([(a_ * k, b_ * k) for a_, b_ in [(0, 0), (.15, 0), (.16, .02), (.15, .06), (.125, .08)] + skirt(.14) + skirt(.30) + skirt(.46) + [(.13, .62), (.135, .66), (.10, .70), (0, .705)]], 'glaze', IVORY, seg=20, crease=50, var=1)
    p.lathe([(a_ * k, b_ * k) for a_, b_ in [(.045, .70), (.045, .74), (.075, .745), (.075, .785), (.03, .79), (.03, .83), (0, .835)]], 'metal', BRASS, seg=10)
def knob_ins(p): p.lathe([(0, 0), (.13, 0), (.14, .03), (.09, .08), (.09, .13), (.14, .18), (.135, .22), (.05, .235), (0, .235)], 'glaze', IVORY, seg=16, crease=50, var=1)


def box_stack(p, kind):
    B = {0: [(0, 0, .62, .34, .5, 0), (.03, .34, .56, .26, .46, 6), (-.02, .60, .5, .2, .4, -5)], 1: [(0, 0, .44, .62, .42, 0)], 2: [(-.2, 0, .36, .36, .4, 2), (.2, 0, .36, .36, .4, -3), (0, .36, .36, .36, .4, 8)], 3: [(0, 0, .9, .24, .5, 0), (.04, .24, .86, .24, .48, -2)]}[kind]
    for i, (x, y, w, h, d, a) in enumerate(B):
        p.at(T(x, y, 0) @ R('y', a)); t = CARD[(i * 3 + kind * 2) % len(CARD)]; v = 1 if i == 0 else 0; p.box((0, h / 2, 0), (w, h, d), 'card', t, b=.012, skip=('-y',), var=v); p.box((0, h - .05, 0), (w + .016, .1, d + .016), 'card', t, b=.008, skip=('-y',), var=v); p.quad((-w * .3, h * .22, d / 2 + .002), (w * .6, 0, 0), (0, h * .42, 0), 'label', '#efe4c8')
    p.at(np.eye(4))


def tin_can(p, r=.17, h=.42):
    p.lathe([(0, 0), (r, 0), (r + .008, .012), (r, .024), (r, h - .10), (r + .008, h - .09), (r + .01, h - .012), (r, h), (r * .4, h + .004), (.02, h + .012), (0, h + .012)], 'glaze', '#1f7f78', seg=20, crease=50, var=1); p.lathe([(r + .003, h * .22), (r + .003, h * .62)], 'label', '#f0e6cc', seg=20)


def coil(p, tint=COPPER, mat='metal', n=5):
    for i in range(n): p.at(T(.012 * math.sin(i * 2.3), .035 + .055 * i, .012 * math.cos(i * 1.9)) @ R('y', i * 40) @ R('x', 3 * math.sin(i * 5))).tube([(math.sin(a * math.pi / 12) * .27, 0, math.cos(a * math.pi / 12) * .27) for a in range(24)], .034, mat, tint, seg=7, closed=True, var=1 if mat == 'cloth' else 0)
    p.at(np.eye(4)); [p.at(T(math.sin(a) * .27, .035 + .0275 * (n - 1), math.cos(a) * .27) @ R('y', math.degrees(a)) @ R('x', 0)).tube([(0, math.sin(b) * (.05 + .03 * n), math.cos(b) * .06) for b in np.linspace(0, 6.28, 9)[:-1]], .012, 'cloth', '#e9dcc0', seg=5, closed=True) for a in (.4, 2.5, 4.6)]; p.at(np.eye(4))


def shades(p, n=3, r=.36):
    for i in range(n):
        y = i * .10; p.lathe([(r, y), (r + .012, y + .012), (r * .96, y + .05), (r * .72, y + .19), (r * .42, y + .30), (r * .2, y + .36), (r * .19, y + .42), (0, y + .43)] if i == n - 1 else [(r, y), (r + .012, y + .012), (r * .96, y + .05), (r * .8, y + .15)], 'glaze', '#1f7f78', seg=24, crease=35, var=1)
    p.lathe([(r * .7, .19 + (n - 1) * .1), (r, (n - 1) * .1)][::-1], 'glaze', IVORY, seg=24, flip=True)


def globe(p, r=.27): p.lathe([(.12, 0), (.13, .05)] + [(r * math.sin(a), r * 1.02 + .02 - r * math.cos(a)) for a in np.linspace(.48, 3.14, 12)], 'glaze', '#f6efdd', seg=22, crease=60, var=1)


def meter(p):
    p.box((0, .28, 0), (.62, .56, .26), 'wood', WALNUT, b=.03, skip=('-y',)); p.at(T(0, .30, .13) @ R('x', 90)).lathe([(.25, 0), (.255, .05), (.24, .07), (.215, .07), (.205, .045)], 'metal', BRASS, seg=26); p.at(np.eye(4)); p.quad((-.205, .095, .175), (.41, 0, 0), (0, .41, 0), 'dial', '#f4ecd6'); [p.at(T(x, .56, .03)).lathe([(.03, 0), (.03, .05), (.05, .055), (.05, .1), (0, .11)], 'metal', BRASS, seg=10) for x in (-.18, .18)]; p.at(np.eye(4))


def bell(p):
    p.box((0, .05, 0), (.46, .1, .8), 'wood', WALNUT, b=.02, skip=('-y',)); p.at(T(0, .1, -.12)).lathe([(.05, 0), (.05, .06), (.23, .07), (.24, .09), (.20, .19), (.11, .26), (.03, .285), (.03, .32), (0, .325)], 'metal', BRASS, seg=22, crease=45)
    for x in (-.09, .09): p.at(T(x, .19, .22) @ R('x', 90) @ T(0, -.13, 0)).lathe([(0, 0), (.075, 0), (.075, .02), (.06, .025), (.06, .235), (.075, .24), (.075, .26), (0, .26)], 'metal', COPPER, seg=14)
    p.at(np.eye(4))


def transformer(p):
    for x in (-.24, .24): p.box((x, .36, 0), (.14, .72, .3), 'iron', IRON, b=.02)
    for y in (.07, .65): p.box((0, y, 0), (.62, .14, .3), 'iron', IRON, b=.02)
    p.at(T(-.24, .16, 0)).lathe([(.10, 0), (.2, 0)] + [(.2 + .012 * (i % 2), .02 + .36 * i / 15) for i in range(16)] + [(.10, .4)], 'metal', COPPER, seg=18, crease=80); p.at(T(.24, .16, 0)).lathe([(.10, 0), (.2, 0)] + [(.2 + .012 * (i % 2), .02 + .36 * i / 15) for i in range(16)] + [(.10, .4)], 'cloth', '#1f8f8a', seg=18, crease=80, var=1); p.at(np.eye(4))


def jar(p): p.lathe([(0, .0), (.16, .0), (.165, .02), (.165, .30), (.1, .34), (0, .35)], 'glaze', '#caa04a', seg=16, var=1); p.lathe([(.17, .47), (.185, .475), (.185, .55), (.17, .56), (.03, .565), (.03, .6), (0, .61)], 'metal', BRASS, seg=18)
def jar_glass(p): p.lathe([(.17, 0), (.185, .02), (.19, .06), (.19, .40), (.17, .47)], 'glass', '#dff5ea', seg=18, crease=80)


def knife_switch(p, k=1, up=1):
    p.box((0, 0, .03), (.42 * k, .9 * k, .06), 'marble', '#e8e6dc', b=.012, skip=('-z',)) if k < 1 else None
    for x in (-.13 * k, .13 * k):
        for y in (-.32 * k, .1 * k): p.box((x, y, .075), (.07, .1, .10), 'metal', COPPER, b=.01); p.at(T(x, y - .0, .125) @ R('x', 90)).lathe([(.035, 0), (.035, .02), (0, .03)], 'metal', BRASS, seg=6); p.at(np.eye(4))
    p.at(T(0, -.32 * k, .11) @ R('x', 0 if up else 68))
    for x in (-.13 * k, .13 * k): p.box((x, .28 * k, 0), (.028, .62 * k, .06), 'metal', COPPER, b=.006)
    p.box((0, .58 * k, .01), (.36 * k, .07, .07), 'dark', '#1d1a18', b=.02); p.at(p.M @ T(0, .6 * k, .03) @ R('x', 40)).lathe([(.03, 0), (.028, .1), (.055, .14), (.06, .24), (.04, .31), (0, .33)], 'dark', '#1d1a18', seg=12, crease=50); p.at(np.eye(4))


def dial(p, r=.4):
    p.at(R('x', 90)).lathe([(r * 1.02, 0), (r * 1.06, .03), (r * 1.06, .10), (r * 1.0, .14), (r * .9, .145), (r * .86, .11)], 'metal', BRASS, seg=30); p.at(np.eye(4)); p.quad((-r * .87, -r * .87, .06), (r * 1.74, 0, 0), (0, r * 1.74, 0), 'dial', '#f4ecd6')


def fuse(p): p.box((0, 0, .06), (.2, .34, .12), 'glaze', IVORY, b=.03, skip=('-z',)); [p.at(T(0, y, .12) @ R('x', 90)).lathe([(.04, 0), (.04, .02), (0, .03)], 'metal', BRASS, seg=8) for y in (-.12, .12)]; p.at(np.eye(4))
def pilot(p): p.at(R('x', 90)).lathe([(.09, 0), (.095, .04), (.07, .06)], 'metal', BRASS, seg=16); p.lathe([(.066, .045), (.06, .085), (.035, .115), (0, .125)], 'jewel', '#ff4a30', seg=14, crease=80, var=1); p.at(np.eye(4))


# tools
def pliers(p):
    for s in (-1, 1): p.tube([(0, .03, 0), (s * .05, .03, .1), (s * .10, .03, .26), (s * .09, .03, .5)], .026, 'dark', '#a83224', seg=7, caps=True); p.box((s * .028, .03, -.1), (.045, .05, .2), 'metal', STEEL, b=.012)
    p.lathe([(0, 0), (.06, 0), (.06, .06), (0, .065)], 'metal', STEEL, seg=12)
def driver(p): p.at(T(0, .045, 0) @ R('x', 90)).lathe([(0, -.34), (.03, -.34), (.045, -.31), (.045, -.12), (.03, -.08), (.015, -.07), (.014, .28), (.022, .33), (0, .35)], 'wood', '#a5402c', seg=10, crease=50); p.at(np.eye(4))


# ---------------------------------------------------------------- the shop
def build(sh):
    P = sh.sp['PLAN']; x0, x1, z0, z1, H = -13, 13, -10, 11, 21; D1, D2, BT, UT, GY = P['baseDepth'], P['upperDepth'], P['baseTop'], P['upperTop'], P['galY']
    WALL = {'left': T(x0, 0, 0) @ R('y', 90), 'back': T(0, 0, z0), 'right': T(x1, 0, 0) @ R('y', -90), 'front': T(0, 0, z1) @ R('y', 180)}
    U = {'left': lambda z: -z, 'back': lambda x: x, 'right': lambda z: z, 'front': lambda x: -x}

    for n, mk in dict(dr_s=drawer_s, dr_m=drawer_m, dr_t=drawer_t).items(): sh.proto(n, mk, .85); sh.proto(n.replace('dr', 'dw'), lambda p, mk=mk: mk(p, 'wood', HONEY), .85)
    BH = sh.sp['DRAWER']['h']; BY = sh.sp['DRAWER']['y']
    for r in range(3): sh.proto(f'big{r}', lambda p, r=r: drawer_big(p, BH[r])); sh.proto(f'oak{r}', lambda p, r=r: drawer_big(p, BH[r], 'wood', HONEY))
    pr = dict(tray0=lambda p: bulb_tray(p, s=0), tray1=lambda p: bulb_tray(p, s=5), spool=spool, spool2=lambda p: spool(p, .27, .62, .17, '#8a5a30'), spool3=lambda p: spool(p, .46, .34, .3, '#d2a468'), ins=insulator, ins2=lambda p: insulator(p, 1.45), kins=knob_ins, bx0=lambda p: box_stack(p, 0), bx1=lambda p: box_stack(p, 1), bx2=lambda p: box_stack(p, 2), bx3=lambda p: box_stack(p, 3), can=tin_can, can2=lambda p: tin_can(p, .24, .30), coil=coil, coilc=lambda p: coil(p, '#c23b2e', 'cloth', 4), shades=shades, shade1=lambda p: shades(p, 1, .44), globe=globe, globe2=lambda p: globe(p, .36), meter=meter, bell=bell, trafo=transformer, jar=jar, ksw=lambda p: knife_switch(p, 1, 1), kswo=lambda p: knife_switch(p, 1, 0), dial=dial, dial2=lambda p: dial(p, .3), fuse=fuse, pilot=pilot, pliers=pliers, driver=driver)
    for n, mk in pr.items(): sh.proto(n, mk, .72)
    for n, mk in dict(g_bulb=glass_bulb, g_jar=jar_glass).items(): sh.proto(n, mk)
    sh.proto('cap', lambda p: (bulb_cap(p), filament(p)), .6)
    sh.bulb = lambda M, s=0: (sh.put('g_bulb', M, tint=['#ffffff', '#ffffff', '#ffd9a0', '#ffffff', '#cfeee6'][int(s) % 5]), sh.put('cap', M))

    WID = dict(tray0=1.2, tray1=1.2, spool=.8, spool2=.62, spool3=1.0, ins=.58, ins2=.84, kins=.32, bx0=.72, bx1=.52, bx2=.84, bx3=1.0, can=.4, can2=.54, coil=.68, coilc=.68, shades=.8, shade1=.95, globe=.6, globe2=.78, meter=.7, bell=.56, trafo=.74, jar=.44)
    HGT = dict(spool2=.62, ins2=1.2, bx0=.8, bx2=.72, shades=.63, globe2=.78, trafo=.72, bx1=.62, ins=.84, bx3=.48, spool=.46)
    LIKE = ['spool', 'tray0', 'ins', 'can', 'bx0', 'spool2', 'globe', 'tray1', 'coil', 'bx1', 'shades', 'jar', 'spool', 'kins', 'bx2', 'meter', 'can2', 'ins2', 'coilc', 'bell', 'globe2', 'spool3', 'bx3', 'trafo', 'jar', 'tray0', 'spool', 'spool2']

    def prop(n, M, s, k=1.0):
        t = None
        if n.startswith('spool') or n in ('coilc', 'trafo'): t = CLOTH[int(hsh(s, 41) * len(CLOTH))]
        elif n in ('ins', 'ins2', 'kins'): t = [IVORY, IVORY, '#f4efe2', '#7a4a2c', '#a9cbb5', IVORY][int(hsh(s, 42) * 6)]
        elif n in ('can', 'can2', 'shades', 'shade1'): t = ENAMEL[int(hsh(s, 43) * len(ENAMEL))]
        elif n.startswith('bx'): t = CARD[int(hsh(s, 44) * len(CARD))]
        elif n.startswith('globe'): t = ['#f6efdd', '#f6efdd', '#f3c9b8', '#cfe6d8', '#f1dfa6'][int(hsh(s, 45) * 5)]
        elif n == 'jar': t = ['#caa04a', '#8d9290', '#b4683c', '#5a8f86', '#d8cfb8'][int(hsh(s, 46) * 5)]
        M = M @ S(k); sh.put(n, M, tint=t)
        if n.startswith('tray'): tray_bulbs(sh, M, s * .37 % 9)
        if n == 'jar': sh.put('g_jar', M)

    def shelf(W, ua, ub, y, d, room, s, deep=.55):
        """Fills one shelf board. Neighbours differ, gaps differ, some things stand in front of others."""
        u = ua + .06 + .12 * hsh(s, 1); i = 0; run = None
        while u < ub - .3 and i < 40:
            n = run if run and hsh(s * 7 + i, 2) < .45 else LIKE[int(hsh(s * 13 + i, 3) * len(LIKE))]; w = WID[n]; k = min(1, room / (HGT.get(n, .5) + .06)); i += 1
            if u + w * k > ub: 
                run = None; u += .12; continue
            prop(n, W @ T(u + w * k / 2, y, d + (hsh(s + i, 4) - .5) * max(0, deep - .5)) @ R('y', (hsh(s + i, 5) - .5) * (26 if n[:2] != 'bx' else 12)), s * 31 + i, k); u += w * k + .01 + (.09 * hsh(s + i, 6) ** 2); run = n if n[:4] in ('spoo', 'ins', 'can', 'kins', 'jar', 'glob') else None

    def frame(p, w, h, d, back, rows=(), vert=()):
        """Open carcass: back, sides, face frame, shelf boards at rows, uprights at vert."""
        p.quad((-w / 2, 0, .06), (w, 0, 0), (0, h, 0), 'lacquer', back)
        for s in (-1, 1): p.quad((s * (w / 2 - .10), 0, d if s < 0 else .06), (0, 0, (d - .06) * s), (0, h, 0), 'lacquer', back)
        for s in (-1, 1): p.box((s * (w / 2 - .08), h / 2, d - .02), (.16, h, .10), 'lacquer', TEAL, b=.014, skip=('-z', '-y', '+y'), var=1)
        p.box((0, h - .07, d - .02), (w - .32, .14, .096), 'lacquer', TEAL, b=.012, skip=('-z',), var=1); p.box((0, .05, d - .02), (w - .32, .10, .096), 'lacquer', TEAL, b=.012, skip=('-z',), var=1); p.quad((-w / 2 + .1, .1, d - .05), (w - .2, 0, 0), (0, 0, -d + .1), 'wood', '#94683a'); p.quad((-w / 2 + .1, h - .14, .06), (w - .2, 0, 0), (0, 0, d - .1), 'lacquer', back)
        for y in rows: p.box((0, y - .035, d / 2), (w - .2, .07, d - .09), 'wood', '#a87843', b=.012, skip=('-x', '+x', '-z')); p.box((0, y - .035, d - .035), (w - .3, .05, .012), 'metal', BRASS, b=.004, skip=('-z', '-x', '+x'))
        for x in vert: p.box((x, h / 2, d / 2 + .02), (.06, h - .2, d - .08), 'lacquer', TEAL, b=.01, skip=('-z', '-y', '+y'), var=1)

    def bay(W, u, w, y, h, d, kind, s):
        """One upper bay between two pilasters."""
        M = W @ T(u, y, 0); tag = f'{w:.2f}_{h:.2f}_{d:.2f}'; lac = [TEAL, TEAL, '#1c5a54', '#24685f', '#205f50'][int(hsh(s, 11) * 5)]
        nh = .485; inner = w - .32
        wood = hsh(s, 19) < .42; pre, front_c = ('dw_', '#a8733c') if wood else ('dr_', lac)
        def grid(ya, yb):
            """Rows of drawers that always fill the width and the height."""
            rows = max(1, round((yb - ya) / nh)); rh = (yb - ya) / rows
            for r in range(rows):
                mode = hsh(s * 5 + r, 12); kd = 's' if mode < .62 else 'm' if mode < .84 else 't'; c0 = dict(s=.665, m=1.35, t=.335)[kd]; n = max(1, round(inner / c0)); cw = inner / n; yy = ya + r * rh
                for c in range(n):
                    aj = hsh(s * 17 + r * 5 + c, 13); out = 0 if aj < .90 else (.05 + .30 * hsh(s + c, 14)); b = hsh(s * 3 + r * 11 + c, 15); t = np.clip(np.array(rgb(front_c)) * (.82 + .36 * b) + (np.array((8, 4, -6)) * (hsh(c + r, s) - .5)), 0, 255); X = M @ T(-inner / 2 + (c + .5) * cw, yy, d - .02 + out)
                    sh.put(pre + kd, X @ R('y', (hsh(s + c, r + 16) - .5) * .8) @ S(cw / c0, rh / nh, 1), tint=tuple(int(v) for v in t))
                    if out > .04: sh.one(f'dbody_{kd}', lambda p: p.box((0, .20, -.25), (c0 - .08, .34, .5), 'wood', '#c79a63', b=.01, skip=('-z', '+z', '-y')), X @ S(cw / c0, rh / nh, 1))
        if kind == 'draw':
            sh.one(f'plate{tag}', lambda p: (p.quad((-w / 2, 0, d - .05), (w, 0, 0), (0, h, 0), 'lacquer', DEEP), [p.box((sx * (w / 2 - .08), h / 2, d - .02), (.16, h, .10), 'lacquer', TEAL, b=.014, skip=('-z', '-y', '+y'), var=1) for sx in (-1, 1)]), M, tint=lac)
            grid(.03, h - .03)
        elif kind == 'shelf':
            n = max(2, round(h / 1.12)); rows = [h * (i / n) + .02 for i in range(1, n)]; back = ['#2f7d6f', '#22645c', '#3f8f7c'][int(hsh(s, 17) * 3)]
            sh.one(f'open{tag}_{back}', lambda p: frame(p, w, h, d, back, rows), M, tint=lac)
            for i, yy in enumerate([.1] + rows): shelf(M, -inner / 2, inner / 2, yy, d * .52, h / n - .22, s * 9 + i, d - .12)
        elif kind == 'mixed':
            k = 4 if h > 3.6 else 3; hh = k * nh + .06; back = '#3a8876'
            sh.one(f'mix{tag}', lambda p: (p.quad((-w / 2, 0, d - .05), (w, 0, 0), (0, hh, 0), 'lacquer', DEEP), [p.box((sx * (w / 2 - .08), hh / 2, d - .02), (.16, hh, .10), 'lacquer', TEAL, b=.014, skip=('-z', '-y', '+y'), var=1) for sx in (-1, 1)]), M, tint=lac); grid(.04, hh - .02)
            h2 = h - hh; n = max(1, round(h2 / 1.15)); rows = [h2 * i / n + .02 for i in range(1, n)]; M2 = M @ T(0, hh, 0); sh.one(f'mixo{tag}', lambda p: frame(p, w, h2, d, back, rows), M2, tint=lac)
            for i, yy in enumerate([.1] + rows): shelf(M2, -inner / 2, inner / 2, yy, d * .52, h2 / n - .22, s * 9 + i + 5, d - .12)
        elif kind == 'holes':                                                # square holes, each with one spool lying on its side or a box
            nx, ny = max(3, round(inner / .92)), max(3, round(h / .92)); cw, ch = inner / nx, (h - .24) / ny
            sh.one(f'hole{tag}', lambda p: frame(p, w, h, d, '#2b7568', [.1 + ch * i + .035 for i in range(1, ny)], [-inner / 2 + cw * i for i in range(1, nx)]), M, tint=lac)
            for i in range(nx):
                for j in range(ny):
                    q = hsh(s * 7 + i * 5 + j * 11, 18); X = M @ T(-inner / 2 + cw * (i + .5), .1 + ch * j + .035, d * .5); k = min(cw, ch) / .92
                    if q < .56: rr = [('spool', .36, .46), ('spool3', .46, .34)][int(q * 100) % 2]; r = rr[1] * min(1, (min(cw, ch) - .14) / 2 / rr[1]); f = r / rr[1]; prop(rr[0], X @ T(rr[2] / 2 * f, r, .08) @ R('x', 360 * q * 7) @ R('z', 90), s * 3 + i * 7 + j, f)
                    elif q < .72: prop('globe', X, s + i * 3 + j, .95 * k)
                    elif q < .86: prop('can2', X @ T(0, 0, .05), s + i + j * 9, k)
                    elif q < .95: prop('kins', X @ T(-.15, 0, .1), s, 1.1 * k); prop('kins', X @ T(.17, 0, .12), s + 2, 1.1 * k); prop('kins', X @ T(0, 0, -.12), s + 4, 1.1 * k)

    def base(W, ua, ub, cols, wall, y0=0):
        """Deep lower cabinets: plinth, frame, big drawers, oak ledge."""
        L = ub - ua; n = f'base_{wall}_{ua:.1f}'; front_mat = 'wood' if wall == 'counter' else 'lacquer'; tint = HONEY if wall == 'counter' else TEAL; d = D1 if wall != 'counter' else 0
        def mk(p):
            p.quad((ua, 0, d - .05), (L, 0, 0), (0, BT - .2, 0), 'lacquer' if front_mat == 'lacquer' else 'wood', DEEP if front_mat == 'lacquer' else '#4a2c17')
            p.mould([(d + .05, 0), (d + .05, .26), (d + .03, .32), (d - .02, .36)], ua, ub, front_mat, tint)
            p.mould([(d - .02, BT - .30), (d + .04, BT - .26), (d + .06, BT - .20)], ua, ub, front_mat, tint)
            if wall != 'counter': p.mould([(d + .02, BT - .2), (d + .15, BT - .19), (d + .18, BT - .16), (d + .18, BT - .05), (d + .14, BT), (0, BT)], ua, ub, 'wood', OAK); 
        sh.one(n, mk, W)
        if wall != 'counter': sh.one(n + 'e', lambda p: (p.quad((ua, 0, 0), (0, 0, d), (0, BT - .1, 0), 'lacquer', TEAL), p.quad((ub, 0, d), (0, 0, -d), (0, BT - .1, 0), 'lacquer', TEAL)), W)
        dyn = {(q['wall'], q['col'], q['row']): q['id'] for q in sh.sp['DOORS'] if q['kind'] == 'drawer'}
        for ci, u in cols:
            for r in range(3):
                s = ci * 7 + r * 3 + len(wall); t = tuple(int(v) for v in np.clip(np.array(rgb(tint)) * (.86 + .28 * hsh(s, 15)), 0, 255)); sh.put(('oak' if wall == 'counter' else 'big') + str(r), W @ T(u, BY[r] - .03, d - .0), tint=t, door=dyn.get((wall, ci, r), -1))
        edges = sorted([u - .775 for _, u in cols] + [u + .775 for _, u in cols])
        for e in sorted({round(e, 1) for e in edges}): sh.one(f'stile_{front_mat}', lambda p: p.box((0, (BT - .3 + .3) / 2, 0), (.08, BT - .62, .08), front_mat, tint, b=.012, skip=('-z', '-y', '+y')), W @ T(e, 0, d))

    pil = lambda p, h, d: (p.box((0, h / 2, d / 2 + .06), (.30, h, d + .12), 'lacquer', TEAL2, b=.02, skip=('-z', '-y', '+y')), p.box((0, h / 2, d + .125), (.16, h - .7, .03), 'lacquer', TEAL, b=.012, skip=('-z',)), p.box((0, .16, d / 2 + .09), (.38, .32, d + .16), 'lacquer', TEAL2, b=.02, skip=('-z', '-y')), p.box((0, h - .14, d / 2 + .1), (.40, .28, d + .18), 'lacquer', TEAL2, b=.03, skip=('-z', '+y')), p.box((0, h - .34, d / 2 + .08), (.35, .05, d + .14), 'metal', BRASS, b=.01, skip=('-z',)))

    def upper(W, ua, ub, y, h, d, kinds, s):
        n = len(kinds); w = (ub - ua - .30) / n - .30; tag = f'pil{h:.2f}_{d:.2f}'
        for i in range(n + 1): sh.one(tag, lambda p: pil(p, h, d), W @ T(ua + .15 + i * (w + .30), y, 0))
        for i, k in enumerate(kinds): bay(W, ua + .30 + w / 2 + i * (w + .30), w, y, h, d, k, s + i * 3)
        sh.one(f'cor{ua:.1f}{y:.0f}{s}', lambda p: p.mould([(d + .10, y + h - .02), (d + .13, y + h + .05), (d + .20, y + h + .09), (d + .20, y + h + .13), (d + .30, y + h + .26), (d + .33, y + h + .28), (d + .33, y + h + .36), (0, y + h + .36)], ua, ub, 'wood', '#8a5a33'), W)

    d_u = sh.sp['drawerU']; UY = BT + .02; UH = UT - UY - .30
    # ---- left wall. World z runs from -10 to 11; local u = -z
    sh.group = 'left'; W = WALL['left']; base(W, -10.9, 9.98, [(c, -d_u['left'][c]) for c in range(7)] + [(7 + i, -(3.75 + i * 1.55)) for i in range(5)], 'left')
    upper(W, -11, 8.0, UY, UH, D2, ['mixed', 'shelf', 'draw', 'mixed', 'holes', 'draw'], 100)
    # ---- back wall, with the switchboard in the middle
    sh.group = 'back'; W = WALL['back']; base(W, -10.98, -3.2, [(c, d_u['back'][c]) for c in range(5)], 'back'); base(W, 3.2, 12.9, [(c, d_u['back'][c]) for c in range(5, 10)] + [(10, 11.75)], 'back')
    upper(W, -11.86, -3.2, UY, UH, D2, ['holes', 'draw', 'mixed'], 140); upper(W, 3.2, 11.86, UY, UH, D2, ['mixed', 'draw', 'shelf'], 160)
    # ---- right wall behind the counter
    sh.group = 'right'; W = WALL['right']; base(W, -8, 10.98, [(20 + i, -7.1 + i * 1.55) for i in range(12)], 'right'); upper(W, -8.86, 10.98, UY, UH, D2, ['shelf', 'holes', 'mixed', 'shelf', 'draw', 'shelf'], 180)
    # ---- front wall: the shop door (closed shutters) between cabinets
    sh.group = 'front'; W = WALL['front']; base(W, 3.0, 11, [(c, -d_u['front'][c]) for c in range(3)], 'front'); base(W, -11, -3.2, [(c, -d_u['front'][c]) for c in range(3, 6)], 'front'); upper(W, 3.0, 11.8, UY, UH, D2, ['draw', 'mixed', 'shelf'], 200); upper(W, -11.8, -3.0, UY, UH, D2, ['mixed', 'holes', 'draw'], 220)
    def door(p):
        for s in (-1, 1):
            p.box((s * 1.28, 4.2, .28), (2.44, 8.3, .18), 'lacquer', TEAL, b=.03, skip=('-z',)); 
            for y, h in ((1.4, 1.9), (3.4, 1.4)): p.box((s * 1.28, y, .39), (1.7, h, .08), 'lacquer', TEAL2, b=.05, skip=('-z',))
            for i in range(13): p.at(T(s * 1.28, 4.6 + i * .27, .40) @ R('x', 28)).box((0, 0, 0), (1.8, .28, .035), 'lacquer', TEAL2, b=.01)
            p.at(T(s * .22, 3.9, .38)).lathe([(.05, 0), (.05, .1), (.13, .12), (.15, .2), (.1, .27), (0, .29)], 'metal', BRASS, seg=16); p.at(np.eye(4))
        for x in (-2.75, 2.75): p.box((x, 4.4, .2), (.5, 8.8, .4), 'lacquer', TEAL2, b=.04, skip=('-z',))
        p.box((0, 8.65, .22), (6, .5, .46), 'lacquer', TEAL2, b=.05, skip=('-z',))
    sh.one('door', door, W)

    # ---- marble switchboard, middle of the back wall
    sh.group = 'back'; W = WALL['back']; zf = 1.34
    def board(p):
        p.box((0, 1.3, .8), (6.3, 2.1, 1.6), 'lacquer', TEAL2, b=.04, skip=('-z', '-y')); [p.box((x, 1.36, 1.62), (1.9, 1.55, .07), 'lacquer', TEAL, b=.04, skip=('-z',)) for x in (-2.05, 0, 2.05)]
        p.mould([(1.66, 0), (1.66, .24), (1.62, .3)], -3.15, 3.15, 'lacquer', TEAL2); p.mould([(1.6, 2.3), (1.74, 2.34), (1.76, 2.38), (1.76, 2.48), (1.72, 2.52), (0, 2.52)], -3.17, 3.17, 'wood', OAK)
        for x in (-2.05, 0, 2.05): p.box((x, 5.35, zf - .11), (1.96, 5.3, .2), 'marble', '#d3d5c8', b=.03, skip=('-z',))
        for x in (-3.1, -1.025, 1.025, 3.1): p.box((x, 5.4, zf - .08), (.12, 5.7, .26), 'metal', BRASS, b=.02, skip=('-z',))
        p.box((0, 8.12, zf - .06), (6.4, .2, .34), 'metal', BRASS, b=.03, skip=('-z',)); p.quad((-3.2, 2.5, .9), (6.4, 0, 0), (0, 6, 0), 'dark', '#201c1a')
        for x in (-2.05, 0, 2.05):
            for y in (2.86, 7.84):
                for s in (-1, 1): p.at(T(x + s * .86, y, zf - .01) @ R('x', 90)).lathe([(.05, 0), (.05, .02), (.02, .05), (0, .05)], 'metal', BRASS, seg=10); p.at(np.eye(4))
        for x in np.linspace(-2.7, 2.7, 10):                                  # copper bars between the switches
            p.box((x, 4.98, zf + .03), (.09, 1.2, .05), 'metal', COPPER, b=.012, skip=('-z',))
        for y in (5.62, 4.3): p.box((0, y, zf + .055), (5.9, .10, .05), 'metal', COPPER, b=.012)
        poly = [(-3.3, 0), (3.3, 0), (3.3, .22)] + [(3.0 * math.cos(a), .22 + .62 * math.sin(a)) for a in np.linspace(0, math.pi, 25)] + [(-3.3, .22)]
        p.at(T(0, 8.22, zf - .10)).slab(poly, .3, 'lacquer', TEAL2, b=.03); p.at(np.eye(4))
    sh.one('board', board, W)
    for i, x in enumerate((-2.05, 0, 2.05)):
        for j in range(3): sh.put('ksw' if hsh(i * 3 + j, 71) < .55 else 'kswo', W @ T(x + (j - 1) * .6, 3.55, zf))
        for j in range(2): sh.put('ksw' if (i + j) % 2 else 'kswo', W @ T(x + (j - .5) * .9, 5.0, zf))
        if i != 1: [sh.put('dial', W @ T(x + s * .47, 6.75, zf)) for s in (-1, 1)]
        for j in range(5): sh.put('pilot', W @ T(x + (j - 2) * .34, 7.52 if i != 1 else 5.92, zf), tint=['#ff4a30', '#ffb02e', '#3fe0a0', '#ff4a30', '#4fc8ff'][(i * 2 + j) % 5])
        for j in range(6): sh.put('fuse', W @ T(x + (j - 2.5) * .29, 2.86, zf)) if j not in (0, 5) else None
    sh.one('bigdial', lambda p: dial(p, .82), W @ T(0, 7.05, zf)); sh.one('pedi', lambda p: dial(p, .27), W @ T(0, 8.60, zf + .04))

    # ---- gallery: slab, brackets, planks, balustrade, second row of cabinets
    gd = P['galDepth']; th = P['galThick']
    def slab(p, L0, L1, ):
        p.quad((L0, GY - th, 0), (L1 - L0, 0, 0), (0, 0, gd), 'wood', '#5d8f7f'); n = 6
        for i in range(n): p.quad((L0, GY, gd * (i + 1) / n), (L1 - L0, 0, 0), (0, 0, -gd / n), 'wood', '#a9753f')
        p.mould([(gd - .10, GY - th - .06), (gd, GY - th - .04), (gd + .03, GY - th + .04), (gd + .03, GY - .22), (gd + .08, GY - .18), (gd + .08, GY - .10), (gd + .11, GY - .07), (gd + .11, GY + .03), (gd + .06, GY + .06), (gd - .2, GY + .06)], L0, L1, 'wood', '#8a5a33')
        p.box(((L0 + L1) / 2, GY - .30, gd + .035), (L1 - L0, .045, .03), 'metal', BRASS, b=.01, skip=('-z', '-x', '+x'))
        for i in range(int((L1 - L0) / 1.03) + 1): p.box((L0 + .4 + i * 1.03, GY - th - .10, gd / 2), (.16, .2, gd), 'wood', '#4f8072', b=.02, skip=('+y', '-z'))
    def bracket(p):
        c = lambda cx, cy, r, a, b, n=14: [(0, cy + r * math.sin(t), cx + r * math.cos(t)) for t in np.linspace(math.radians(a), math.radians(b), n)]
        p.box((0, -.05, 1.3), (.13, .1, 2.6), 'iron', IRON, b=.02); p.box((0, -1.0, .06), (.16, 2.0, .12), 'iron', IRON, b=.02); p.tube(c(2.5, -2.0, 1.95, 90, 180, 18), .055, 'iron', IRON, seg=8); p.tube([(0, -.55 + (.38 - .03 * a) * math.sin(a), .62 + (.38 - .03 * a) * math.cos(a)) for a in np.linspace(0, 9.5, 34)], .035, 'iron', IRON, seg=6); p.tube([(0, -.32 + (.2 - .018 * a) * math.sin(a), 1.35 + (.2 - .018 * a) * math.cos(a)) for a in np.linspace(0, 8, 26)], .028, 'iron', IRON, seg=6); p.at(T(0, -.12, 2.45)).lathe([(0, -.26), (.05, -.22), (.09, -.14), (.06, -.06), (.10, -.02), (.10, .04)], 'metal', BRASS, seg=12); p.at(np.eye(4))
    def post(p): p.lathe([(.17, .04), (.17, .12), (.10, .2), (.075, .5), (.10, .56), (.075, .62), (.065, 1.9), (.10, 1.98), (.075, 2.06), (.09, 2.45)], 'iron', IRON, seg=16); p.lathe([(.12, 2.52), (.13, 2.60), (.06, 2.66), (.06, 2.72), (.15, 2.80), (.18, 2.92), (.14, 3.05), (.05, 3.13), (0, 3.15)], 'metal', BRASS, seg=18, crease=50)
    def baluster(p):
        p.lathe([(.03, .06), (.03, .5), (.06, .56), (.03, .62), (.028, 1.6), (.06, 1.66), (.03, 1.72), (.03, 2.42)], 'iron', IRON, seg=8)
        for s in (-1, 1):
            p.tube([(s * (.16 - .13 * math.cos(a) * (1 - a / 14)), 1.12 + .42 * math.sin(a / 2 - 1.57) + .03 * math.sin(a * 2), 0) for a in np.linspace(0, 6.28, 22)], .02, 'iron', IRON, seg=6)
            p.tube([(s * (.15 + (.10 - .009 * a) * math.cos(a)), 2.05 + (.10 - .009 * a) * math.sin(a), 0) for a in np.linspace(0, 8, 22)], .017, 'iron', IRON, seg=6); p.tube([(s * (.15 + (.10 - .009 * a) * math.cos(a)), .34 + (.10 - .009 * a) * math.sin(a), 0) for a in np.linspace(0, 8, 22)], .017, 'iron', IRON, seg=6)
        p.at(T(0, 1.13, .02) @ R('x', 90)).lathe([(.055, -.05), (.055, 0), (.03, .03), (0, .035)], 'metal', BRASS, seg=10); p.at(np.eye(4))
    sh.proto('bracket', bracket, .7); sh.proto('post', post); sh.proto('bal', baluster, .6)
    def rail(W, L0, L1, posts):
        sh.one(f'hand{L0:.1f}{L1:.1f}{sh.group}', lambda p: (p.mould([(-.06, 2.48), (.06, 2.48), (.11, 2.54), (.12, 2.60), (.08, 2.68), (0, 2.71), (-.08, 2.68), (-.12, 2.60), (-.11, 2.54), (-.06, 2.48)], L0, L1, 'wood', HONEY), p.box(((L0 + L1) / 2, 2.44, 0), (L1 - L0, .06, .08), 'iron', IRON, b=.01), p.box(((L0 + L1) / 2, .12, 0), (L1 - L0, .07, .07), 'iron', IRON, b=.01), p.box(((L0 + L1) / 2, 1.88, 0), (L1 - L0, .035, .035), 'iron', IRON, b=.008)), W @ T(0, GY, gd - .02))
        for x in posts: sh.put('post', W @ T(x, GY, gd - .02)); sh.put('bracket', W @ T(x, GY - th - .06, 1.32) @ S(1, .58, .52))
        e = [L0] + sorted(posts) + [L1]
        for a, b in zip(e[:-1], e[1:]):
            n = max(1, round((b - a) / .62)); [sh.put('bal', W @ T(a + (b - a) * (i + .5) / n, GY, gd - .02)) for i in range(n)] if b - a > .5 else None
    gu, gh = P['gUpperDepth'], P['gUpperTop'] - GY - .36
    PZ, PX = sh.sp['POST_Z'], sh.sp['POST_X']
    sh.group = 'left'; W = WALL['left']; sh.one('slabL', lambda p: slab(p, -11, 10), W); rail(W, -8.2, 7.2, [-z for z in PZ]); upper(W, -10.9, 8.96, GY, gh, gu, ['draw', 'shelf', 'mixed', 'draw', 'shelf', 'draw', 'mixed'], 300)
    sh.group = 'right'; W = WALL['right']; sh.one('slabR', lambda p: slab(p, -10, 11), W); rail(W, -7.2, 8.2, PZ); upper(W, -8.96, 10.9, GY, gh, gu, ['mixed', 'draw', 'shelf', 'draw', 'mixed', 'shelf', 'draw'], 330)
    sh.group = 'back'; W = WALL['back']; sh.one('slabB', lambda p: slab(p, -10.2, 10.2), W); rail(W, -10.2, 10.2, PX); upper(W, -11.96, 11.96, GY, gh, gu, ['draw', 'mixed', 'draw', 'shelf', 'mixed', 'draw', 'shelf', 'draw'], 360)
    sh.group = 'front'; W = WALL['front']; sh.one('slabF', lambda p: slab(p, -10.2, 10.2), W); rail(W, -10.2, 10.2, PX); upper(W, -11.96, 11.96, GY, gh, gu, ['shelf', 'draw', 'mixed', 'draw', 'draw', 'mixed', 'draw', 'shelf'], 390)

    # ---- walls above, round openings, ceiling
    WY, WR = P['winY'], P['winR']; MIN = '#c4d4bd'
    def holes(p, u0, u1, y0, y1, cs):
        cu = lambda u, y: (u - u0, y - y0); v, n, c, f = [], [], [], []
        def q(a, b): i = len(v); [(v.append((x, y, 0)), n.append((0, 0, 1)), c.append(cu(x, y))) for x, y in ((a, y0), (b, y0), (b, y1), (a, y1))]; f.extend([(i, i + 1, i + 2), (i, i + 2, i + 3)])
        e = u0
        for x in cs:
            a, b = x - 1.4, x + 1.4; q(e, a); e = b; N = 48; i0 = len(v)
            for i in range(N + 1):
                t = 2 * math.pi * i / N + math.pi / 4; dx, dy = math.cos(t), math.sin(t); k = min(1.4 / max(abs(dx), 1e-6), ((y1 - WY) if dy > 0 else (WY - y0)) / max(abs(dy), 1e-6))
                for r in (WR, k): X, Y = x + dx * r, WY + dy * r; v.append((X, Y, 0)); n.append((0, 0, 1)); c.append(cu(X, Y))
            for i in range(N): a_ = i0 + 2 * i; f.extend([(a_, a_ + 1, a_ + 3), (a_, a_ + 3, a_ + 2)])
            for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):                # square corners of the cell
                X, Y = x + sx * 1.4, (y1 if sy > 0 else y0); pts = []
                for i in range(N + 1):
                    vv = v[i0 + 2 * i + 1]; 
                    if (vv[0] - x) * sx > 0 and (vv[1] - WY) * sy > 0: pts.append(vv)
                i = len(v); [(v.append((*w, 0)), n.append((0, 0, 1)), c.append(cu(*w))) for w in [(X, Y)] + [(w[0], w[1]) for w in pts]]
                f.extend([(i, i + k, i + k + 1) for k in range(1, len(pts))])
        q(e, u1); p.add(v, n, f, c, u1 - u0, y1 - y0, 'plaster', MIN)
    def oculus(p):
        p.at(R('x', 90)).lathe([(WR, -.55), (WR, 0)], 'plaster', '#d8dcc8', seg=40, flip=True); p.lathe([(WR - .02, -.02), (WR - .02, .07), (WR + .05, .11), (WR + .15, .10), (WR + .20, .05), (WR + .20, 0)][::-1], 'metal', BRASS, seg=44, crease=50)
        p.lathe([(WR - .07, -.30), (WR - .07, -.22), (WR, -.22)], 'iron', IRON, seg=36); p.at(np.eye(4))
        for a in range(4): p.at(T(0, 0, -.26) @ R('z', 45 * a)).box((0, 0, 0), (.05, 2 * WR, .06), 'iron', IRON, b=.01, skip=('-y', '+y'))
        p.at(T(0, 0, -.26)).tube([(math.cos(a) * .42, math.sin(a) * .42, 0) for a in np.linspace(0, 6.283, 25)[:-1]], .03, 'iron', IRON, seg=6, closed=True); p.at(T(0, 0, -.6)).quad((-WR, -WR, 0), (2 * WR, 0, 0), (0, 2 * WR, 0), 'sky', '#ffffff'); p.at(np.eye(4))
    sh.proto('oculus', oculus, .8); y15 = P['gUpperTop'] - .4
    for wall, a, b in (('left', -11, 10), ('back', -13, 13), ('right', -10, 11), ('front', -13, 13)):
        sh.group = wall; cs = sorted(U[wall](o['u']) for o in sh.sp['OPENINGS'] if o['wall'] == wall)
        sh.one('wall_' + wall, lambda p: (holes(p, a, b, y15, H, cs), p.mould([(0, 20.1), (.06, 20.12), (.10, 20.2), (.16, 20.24), (.22, 20.4), (.34, 20.55), (.40, 20.7), (.40, 20.8), (.46, 21)], a, b, 'plaster', '#e3dfc6')), WALL[wall], density=.8)
        for i, o in enumerate(q for q in sh.sp['OPENINGS'] if q['wall'] == wall): sh.put('oculus', WALL[wall] @ T(U[wall](o['u']), WY, 0), tint=(int(255 * min(1, o['k'])), 0, 0), seed=o['k'])
        L = b - a; sh.one('low_' + wall, lambda p: p.quad((a, 0, .02), (L, 0, 0), (0, y15, 0), 'lacquer', DEEP), WALL[wall], density=.25)
    sh.group = 'ceil'; sh.one('tin', lambda p: p.quad((x0, H, z0), (26, 0, 0), (0, 0, 21), 'tin', '#c9d2ba'), density=.8)
    for i, z in enumerate((-8.2, -4.4, -2.0, 3.2, 7.0)):
        sh.one('beam', lambda p: (p.box((0, 20.66, 0), (26, .68, .5), 'wood', '#5f3d22', b=.04, skip=('+y', '-x', '+x')), p.box((0, 20.36, 0), (26, .10, .62), 'wood', '#5f3d22', b=.03, skip=('-x', '+x'))), T(0, 0, z), density=.7)
    RY = P['railY']
    def lamp_rail(p):
        p.tube([(0, RY, -9.9), (0, RY, 10.9)], .05, 'iron', '#3a4340', seg=8)
        for z in (-8.2, -4.4, -2.0, 3.2, 7.0): p.box((0, RY + .15, z), (.07, .36, .10), 'metal', BRASS, b=.012); p.at(T(0, RY, z) @ R('x', 90)).lathe([(.05, -.09), (.085, -.08), (.085, .08), (.05, .09)], 'metal', BRASS, seg=10); p.at(np.eye(4))
    sh.proto('lrail', lamp_rail, .6)
    for k in range(-9, 10): sh.put('lrail', T(k * P['railStep'], 0, 0))
    sh.proto('hook', lambda p: (p.tube([(0, .02 + .075 * math.cos(a), .075 * math.sin(a)) for a in np.linspace(-2.6, 2.6, 10)], .014, 'metal', BRASS, seg=5), p.at(T(0, -.055, 0)).lathe([(0, -.20), (.05, -.19), (.085, -.13), (.085, -.08), (.045, -.05), (.075, -.02), (.05, .01), (0, .015)], 'glaze', IVORY, seg=10, crease=60), p.at(np.eye(4))), .6)
    for h in sh.sp['LAMP_HOOKS']:
        if h['kind'] == 'rail': sh.put('hook', T(h['hook'][0], RY, h['hook'][2]))
        if h['kind'] == 'gallery': sh.one('grose', lambda p: p.lathe([(.05, -.12), (.10, -.10), (.17, -.04), (.18, 0)], 'metal', BRASS, seg=14), T(*h['hook']), density=.6)
    for k in range(-9, 10):                                                   # cloth wire runs along the rails, sagging between clips
        if hsh(k, 51) < .15: continue
        c = CLOTH[int(hsh(k, 52) * 10)]; pts = []; n = 64
        for i in range(n + 1): z = -9.6 + 20.2 * i / n; pts.append((k * 1.3 + .06 * math.sin(z * 1.3 + k), RY + .10 + .06 * math.sin(z * 2.1 + k * 2) - .05, z))
        sh.one(f'wire{k}', lambda p: p.tube(pts, .03, 'cloth', c, seg=5), density=.5)
    for j, z in enumerate((-6.3, -3.2, .6, 5.1, 8.8)):                         # and across, in long swags
        pts = [(x, 20.15 - .32 * abs(math.sin((x + 13) * math.pi / 2.6 + j)) ** 1.5 * (1 if abs(x) > 1 or j != 2 else .2), z + .25 * math.sin(x * .7 + j)) for x in np.linspace(-12.8, 12.8, 120)]; sh.one(f'swag{j}', lambda p: p.tube(pts, .035, 'cloth', CLOTH[(j * 3 + 1) % 10], seg=5), density=.5)
    sh.one('rose', lambda p: p.at(T(0, H, 0)).lathe([(.16, -.62), (.3, -.60), (.36, -.5), (.34, -.4), (.55, -.36), (.62, -.28), (.6, -.2), (1.0, -.17), (1.12, -.1), (1.12, -.04), (1.7, -.02), (1.78, 0)], 'plaster', '#e3dfc6', seg=60, crease=30, wob=lambda a, y: 1 + (.045 * math.cos(a * 12) if y < H - .15 else .02 * math.cos(a * 24))))

    # ---- floor
    sh.group = 'floor'; sh.one('floor', lambda p: p.quad((x0, 0, z1), (26, 0, 0), (0, 0, -21), 'floor', '#d8dcc4'), density=1.15)

    # ---- the long counter
    sh.group = 'counter'; C = P['counter']; cx, cl = (C['x0'] + C['x1']) / 2, C['z1'] - C['z0']; W = T(C['x0'] + .16, 0, 0) @ R('y', -90); cz = (C['z0'] + C['z1']) / 2
    base(W, C['z0'] + .12, C['z1'] - .12, [(c, d_u['counter'][c]) for c in range(8)], 'counter')
    def counter(p):
        w, l = C['x1'] - C['x0'], cl; n = 5
        for i in range(n): p.box((C['x0'] + w * (i + .5) / n, 3.91, cz), (w / n - .006, .18, l), 'wood', OAK, b=.02 if i in (0, n - 1) else .008, skip=() if i in (0, n - 1) else ('-y',))
        p.box((C['x0'] + .20, 4.0, cz), (.05, .012, l - .3), 'metal', BRASS, b=.004, skip=('-y',))
        for z, s in ((C['z0'] + .12, -1), (C['z1'] - .12, 1)): p.box((cx + .1, 1.9, z - s * .05), (w - .42, 3.8, .1), 'wood', HONEY, b=.02); p.box((cx + .1, 1.95, z), (w - 1.1, 2.7, .08), 'wood', '#a86f35', b=.04)
        p.box((C['x1'] - .2, 1.9, cz), (.08, 3.8, l - .3), 'wood', WALNUT, b=.02); p.at(T(0, 0, 0)).tube([(C['x0'] - .28, .62, C['z0'] + .3), (C['x0'] - .28, .62, C['z1'] - .3)], .055, 'metal', BRASS, seg=12, caps=True)
        for i in range(5): z = C['z0'] + .5 + (l - 1) * i / 4; p.tube([(C['x0'] - .28, .62, z), (C['x0'] - .15, .5, z), (C['x0'] + .15, .5, z)], .035, 'metal', BRASS, seg=8)
    sh.one('counter', counter)
    def reels(p):                                                             # wire by the yard: six reels on one iron bar
        for x in (-1.0, 1.0): p.box((x, .55, 0), (.07, 1.1, .1), 'iron', IRON, b=.015); p.box((x, .04, 0), (.12, .08, .7), 'iron', IRON, b=.02)
        p.tube([(-1.1, .75, 0), (1.1, .75, 0)], .03, 'metal', BRASS, seg=8, caps=True)
    sh.proto('reels', reels, .8); sh.put('reels', T(9.1, 4, 2.85) @ R('y', -90))
    for i in range(5): sh.put('spool3', T(9.1, 4.75, 2.85) @ R('y', -90) @ T(-.8 + i * .385, 0, 0) @ R('x', hsh(i, 3) * 300) @ R('z', -90) @ S(.95, .95, .95) @ T(0, -.17, 0), tint=CLOTH[[0, 1, 2, 5, 4][i]])
    face = lambda x, z, a=0, y=4.0: T(x, y, z) @ R('y', -90 + a)
    for n, x, z, a, s in (('tray0', 9.0, -5.2, 6, 1), ('bell', 8.35, -5.35, 20, 3), ('meter', 9.3, .45, -12, 5), ('ins', 8.4, .35, 0, 6), ('ins', 8.75, .1, 0, 7), ('kins', 8.2, .75, 0, 8), ('coilc', 8.4, 2.65, 0, 9), ('spool', 8.3, 4.35, 30, 12), ('can', 9.6, 3.6, 0, 15), ('bx1', 9.55, -7.0, 12, 16), ('globe2', 8.35, -7.0, 0, 18), ('bx3', 9.6, -4.5, 90, 11), ('spool2', 9.55, -1.75, 0, 21), ('spool2', 9.5, -2.4, 20, 23), ('driver', 8.2, -.2, 60, 1), ('pliers', 8.15, 1.4, 120, 1)): prop(n, face(x, z, a), s)
    sh.bulb(face(8.05, 3.55) @ T(0, .14, 0) @ R('z', 78) @ S(.85), 0); sh.bulb(face(8.3, 3.25) @ T(0, .14, 0) @ R('y', 70) @ R('z', 100) @ S(.8), 2)

    # ---- the workbench: a vice, a half-made lamp, tools on a rack
    sh.group = 'bench'; B = P['bench']; bx, bz, bw, bl = (B['x0'] + B['x1']) / 2, (B['z0'] + B['z1']) / 2, B['x1'] - B['x0'], B['z1'] - B['z0']; BTOP = B['top']
    def bench(p):
        for i in range(4): p.box((B['x0'] + bw * (i + .5) / 4, BTOP - .13, bz), (bw / 4 - .008, .26, bl), 'wood', '#9d6c3a', b=.02)
        for x in (B['x0'] + .3, B['x1'] - .3):
            for z in (B['z0'] + .3, B['z1'] - .3): p.box((x, (BTOP - .26) / 2, z), (.32, BTOP - .26, .32), 'wood', '#8a5c30', b=.03, skip=('+y',))
        for x in (B['x0'] + .3, B['x1'] - .3): p.box((x, .8, bz), (.14, .3, bl - .9), 'wood', '#8a5c30', b=.02)
        p.box((bx, .98, bz), (bw - .5, .07, bl - .7), 'wood', '#9d6c3a', b=.015); p.box((B['x1'] - .2, BTOP - .48, bz), (.1, .44, bl - .9), 'wood', '#8a5c30', b=.02)
    sh.one('bench', bench)
    def vice(p): p.box((0, .12, 0), (.5, .24, .4), 'iron', '#2f5a55', b=.05); p.box((.0, .42, -.12), (.62, .4, .16), 'iron', '#2f5a55', b=.04); p.box((0, .42, .28), (.62, .4, .14), 'iron', '#2f5a55', b=.04); [p.box((0, .56, z), (.6, .12, .03), 'metal', STEEL, b=.006) for z in (-.03, .195)]; p.at(T(0, .3, .3) @ R('x', 90)).lathe([(.05, 0), (.05, .34), (.09, .35), (.09, .46), (0, .47)], 'metal', STEEL, seg=12); p.at(np.eye(4)); p.tube([(-.36, .30, .70), (.36, .30, .70)], .025, 'metal', STEEL, seg=8, caps=True)
    sh.one('vice', vice, T(-8.95, BTOP, 5.4) @ R('y', 90))
    bench_p = lambda x, z, a, n, s, y=BTOP, k=1.0: prop(n, T(x, y, z) @ R('y', a), s, k)
    for a in ((-9.2, 6.4, 70, 'pliers', 1), (-9.0, 6.9, 110, 'driver', 2), (-9.35, 7.2, 100, 'driver', 3), (-9.3, 4.2, 30, 'coil', 4), (-10.5, 5.6, 80, 'trafo', 5), (-10.4, 6.5, 95, 'spool', 6), (-9.0, 8.2, 60, 'shade1', 7), (-10.4, 5.0, 0, 'jar', 8), (-9.55, 5.0, 0, 'can', 9), (-10.6, 7.05, 0, 'can2', 10), (-9.7, 6.75, 0, 'kins', 11)): bench_p(*a)
    for a in ((-10.3, 4.6, 90, 'bx3', 12), (-9.5, 5.7, 80, 'tray1', 13), (-10.2, 6.9, 100, 'spool3', 14), (-9.4, 7.7, 70, 'bx2', 15)): bench_p(*a, y=1.02)
    sh.bulb(T(-9.05, BTOP + .15, 7.55) @ R('y', 30) @ R('z', 82), 1)

    # ---- crates with straw and bulbs, drums, ladders, things on the gallery and on top
    sh.group = 'mid'
    for i, c in enumerate(sh.sp['CRATES']):
        w, h = c['w'], c['h']; M = T(*c['p']) @ R('y', math.degrees(c['ry']))
        if c.get('box'): sh.one('carton', lambda p: ([p.box((s * w / 2, h / 2, 0), (.04, h, w), 'card', '#c39c68', b=.01) for s in (-1, 1)], [p.box((0, h / 2, s * w / 2), (w, h, .04), 'card', '#c39c68', b=.01) for s in (-1, 1)], p.quad((-w / 2, .03, w / 2), (w, 0, 0), (0, 0, -w), 'card', '#a88452'), [p.at(T(s * w / 2, h, 0) @ R('z', -s * 118)).box((0, .32, 0), (.03, .66, w - .06), 'card', '#c9a470', b=.008) for s in (-1, 1)], p.at(np.eye(4)), p.quad((-.4, .3, w / 2 + .024), (.8, 0, 0), (0, .45, 0), 'label', '#efe4c8')), M)
        else:
            sh.one(f'crate{i}', lambda p: (crate_boards(p, w, h, w * .8, ['#b58a55', '#a87c48', '#c2996a'][i % 3], 3 if h > 1.2 else 2), p.at(T(0, h * .52, 0)), straw_nest(p, w - .12, w * .8 - .12, .3, 90, i + 3), p.at(np.eye(4)), p.quad((-.34, h * .36, w * .4 + .027), (.68, 0, 0), (0, .36, 0), 'label', '#e2cfa4')), M)
            for j in range(4): sh.bulb(M @ T((j % 2 - .5) * w * .48 + .1 * hsh(j, i), h * .52 + .36, (j // 2 - .5) * w * .36) @ R('y', 77 * j + 30 * i) @ R('z', 60 + 50 * hsh(j, i + 4)) @ S(1.25), j + i)
            for j in range(7):
                a = hsh(j, i + 60) * 6.28; q = w * .62 + .35 * hsh(j, i + 61); X = np.array(c['p']) + (math.cos(a) * q, 0, math.sin(a) * q)
                if math.hypot(X[0], X[2]) > 7.55: sh.one(f'stray{j % 3}', lambda p, j=j: p.tube([(-.16, .012, .02), (0, .02 + .03 * (j % 3), 0), (.17, .014, .03 * (j % 3))], .009, 'straw', '#e2c274', seg=3), T(*X) @ R('y', a * 90))
    def drum(p, r=1.15, h=1.3):
        p.lathe([(.16, 0), (r, 0), (r + .02, .02), (r + .02, .12), (r, .14), (.6, .14)], 'wood', '#a87c48', seg=36); p.lathe([(.6, h - .14), (r, h - .14), (r + .02, h - .12), (r + .02, h - .02), (r, h), (.16, h)], 'wood', '#b98a52', seg=36); p.lathe([(.16, h), (.16, 0)], 'dark', '#1a1512', seg=16, flip=False)
        m = []; n = 9
        for i in range(n): y0 = .14 + (h - .28) * i / n; k = (h - .28) / n; m += [(.86, y0 + .01), (.9, y0 + k / 2), (.86, y0 + k - .01)]
        p.lathe(m, 'cloth', '#c23b2e', seg=36, crease=80, var=1); [p.at(T(math.sin(a) * r * .8, h, math.cos(a) * r * .8)).lathe([(.06, 0), (.06, .03), (0, .04)], 'iron', IRON, seg=6) for a in np.linspace(0, 6.28, 7)[:-1]]; p.at(np.eye(4))
    sh.proto('drum', drum); sh.put('drum', T(11.3, 0, 9.6) @ R('y', 40), tint='#e0a22e'); sh.put('drum', T(-11.6, GY, 9.6) @ S(.6), tint='#1f8f8a'); sh.put('drum', T(11.55, GY, -8.3) @ S(.62), tint='#c23b2e')
    def ladder(p, L=9.45, w=1.34):
        for s in (-1, 1): p.box((s * w / 2, L / 2, 0), (.10, L, .24), 'wood', HONEY, b=.03); p.at(T(s * w / 2, .1, .02) @ R('z', 90)).lathe([(0, -.05), (.15, -.05), (.16, -.03), (.16, .03), (.15, .05), (0, .05)], 'iron', IRON, seg=16); p.at(np.eye(4)); p.tube([(s * w / 2, L - .5, -.1), (s * w / 2, L - .15, -.2), (s * w / 2, L - .1, -.42), (s * w / 2, L - .28, -.5)], .035, 'metal', BRASS, seg=8, caps=True)
        for i in range(12): y = .7 + i * .74; p.box((0, y, 0), (w - .06, .07, .22), 'wood', '#a9743a', b=.02); p.box((0, y + .036, .02), (w * .7, .006, .16), 'metal', BRASS, b=.002, skip=('-y',)) if i % 4 == 0 else None
    sh.proto('ladder', ladder); a = math.degrees(math.atan2(2.05, 9.2)); sh.group = 'left'; sh.put('ladder', T(-9.75, .06, -2.45) @ R('y', 90) @ R('x', -a))
    sh.one('ladrail', lambda p: p.tube([(-12.0, 9.05, 9.6), (-12.0, 9.05, -8.2)], .04, 'metal', BRASS, seg=8), T(.42, 0, 0))
    sh.group = 'right'; sh.put('ladder', T(10.9, GY + .06, 1.4) @ R('y', -90) @ R('x', -9) @ S(1, .52, 1))
    sh.group = 'mid'
    for i, (n, x, y, z, a, k) in enumerate((('bx0', -12.4, 15.0, -6.4, 90, 1.3), ('globe2', -12.4, 15.0, -2.3, 90, 1.3), ('bx2', -12.4, 15.0, 3.0, 95, 1.4), ('shades', -12.4, 15.0, 5.2, 90, 1.2), ('coilc', -12.4, 15.0, 8.3, 90, 1.2), ('ins2', -12.4, 15.0, -.4, 90, 1.2), ('bx3', 12.4, 15.0, -5.4, -90, 1.3), ('shades', 12.4, 15.0, -1.3, -90, 1.2), ('globe2', 12.4, 15.0, 2.5, -90, 1.2), ('spool3', 12.4, 15.0, 6.2, -90, 1.2), ('spool', -9.0, 15.0, -9.4, 0, 1.3), ('bx0', -2.8, 15.0, -9.4, 5, 1.3), ('ins2', -.4, 15.0, -9.4, 0, 1.2), ('globe2', 3.2, 15.0, -9.4, 0, 1.2), ('bx2', 5.2, 15.0, -9.4, -6, 1.3), ('coil', 8.6, 15.0, -9.4, 0, 1.2), ('shades', 10.6, 15.0, -9.4, 0, 1.2),
            ('bx3', -11.3, GY + .02, -7.9, 40, 1.6), ('spool', -11.2, GY + .02, 8.2, 20, 1.5), ('bx0', 11.2, GY + .02, 8.6, -70, 1.6), ('tray0', 4.6, GY + .02, -8.6, 10, 1.1), ('spool2', -4.6, GY + .02, -8.7, 0, 1.4), ('meter', 8.2, GY + .02, -8.7, 0, 1.3),
            ('ins2', -11.4, 4.0, -5.4, 90, .85), ('spool', -11.4, 4.0, -8.6, 90, .8), ('meter', -11.45, 4.0, -1.5, 90, .9), ('jar', -11.4, 4.0, 1.4, 90, 1), ('can', -11.4, 4.0, 3.4, 90, 1), ('spool2', -8.0, 4.0, -8.45, 0, 1), ('kins', -7.4, 4.0, -8.4, 0, 1.2), ('kins', -7.05, 4.0, -8.35, 0, 1.2), ('coil', 5.6, 4.0, -8.45, 0, .9), ('bell', 8.0, 4.0, -8.45, 0, .9), ('ins', 3.6, 4.0, -8.45, 0, 1), ('can2', 10.6, 4.0, -8.45, 0, 1), ('jar', -5.3, 4.0, -8.45, 0, 1), ('tray1', -1.8, 2.52, -8.5, 0, .72), ('spool', 1.9, 2.52, -8.5, 0, .7), ('coilc', 2.6, 2.52, -8.45, 0, .7), ('ins', .7, 2.52, -8.45, 0, .7), ('ins', 1.15, 2.52, -8.45, 0, .7))): prop(n, T(x, y, z) @ R('y', a), i * 7 + 3, k)
