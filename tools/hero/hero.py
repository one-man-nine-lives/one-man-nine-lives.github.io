#!/usr/bin/env python3
"""The Why window's picture: me at the laptop, Casper washing beside it.

From hero-original.webp (the picture as it was) this makes
  images/hero.webp   the still: no glasses, Casper's middle front paw drawn properly
  images/hero.svg    the same picture animated: I type, blink and nod a little; Casper licks his
                     paw (his head dips with each lick, the tongue flicks), then reaches up and wipes
                     it over his ear and down his cheek, and goes back to licking.
The animation moves cut-out parts of the picture itself (SMIL in one SVG); nothing is redrawn.

  python3 -I tools/hero/hero.py [--preview DIR]    (needs Pillow, numpy and scipy)
"""
import base64, io, math, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = pathlib.Path(__file__).resolve().parent
SITE = HERE.parent.parent
INK = (30, 15, 52)
BG = np.array([253, 244, 226.])
WHITE = np.array([253, 253, 253.])
SHADE = np.array([240, 233, 224.])
H = W = 1024
yy, xx = np.mgrid[0:H, 0:W]


def poly(points):
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).polygon(points, fill=255)
    return np.array(m) > 0


def disk(cx, cy, r):
    return np.hypot(xx - cx, yy - cy) <= r


# ---------- the still --------------------------------------------------------------------------

def no_glasses(a):
    lum = a.mean(axis=2)
    region = disk(324, 359, 31.5) | disk(386, 361, 31.5)
    region |= (xx >= 345) & (xx <= 366) & (yy >= 349) & (yy <= 366)
    region |= (xx >= 264) & (xx <= 302) & (yy >= 345) & (yy <= 361)
    region &= yy >= 333
    keep = np.zeros_like(region)
    for x0, x1 in ((312, 338), (368, 390)):                       # eyes and lid lines
        keep |= (xx >= x0) & (xx <= x1) & (yy >= 354) & (yy <= 370) & (lum < 120)
    keep |= (xx >= 360) & (xx <= 370) & (yy >= 377) & (yy <= 396) & (lum < 150)   # the nose
    keep |= (yy >= 388) & (lum < 70) & (xx < 345)                 # the top of the beard
    m = region & ~keep
    skin = np.array([251, 180, 148.])
    fill = np.where((xx < 386)[..., None], skin, BG)
    a[m] = fill[m]


def front_paw(a):
    # the coat between the front legs had a pale box in it: one smooth shade instead
    for y in range(776, 842):
        for x in range(668, 752):
            if a[y, x].mean() < 120 and not (690 <= x <= 697 and y >= 826):
                continue
            v = min(1, max(0, (y - 782) / 30)); hb = min(1, max(0, (x - 698) / 18))
            a[y, x] = (WHITE * hb + SHADE * (1 - hb)) * (1 - v) + SHADE * v
    img = Image.fromarray(a.astype(np.uint8))
    S = 4; L = Image.new("RGBA", (100 * S, 60 * S), (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    ox, oy = 686, 800
    P = lambda x, y: ((x - ox) * S, (y - oy) * S)
    d.chord([P(692, 823), P(752, 869)], 180, 360, fill=tuple(int(v) for v in SHADE) + (255,), outline=INK + (255,), width=4 * S)
    for tx in (712, 731):
        d.line([P(tx, 837), P(tx, 845)], fill=INK + (255,), width=3 * S)
    L = L.resize((100, 60), Image.LANCZOS)
    img.paste(L, (ox, oy), L)
    return np.array(img).astype(float)


# ---------- colour classes ---------------------------------------------------------------------

def classes(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = (abs(r - 253) < 9) & (abs(g - 244) < 11) & (abs(b - 226) < 15)
    red = (r > g + 55) & (r > b + 55) & (g < 130)          # scarf and tongue, not the pink ears or pads
    red &= ~((xx >= 638) & (xx <= 666) & (yy >= 476) & (yy <= 498))   # nor his nose
    return bg, red


# ---------- the moving parts -------------------------------------------------------------------
# Each part: an RGBA cut of the still, the pivot it turns about, and what the base shows once it is cut out.

ARM = [(528, 500), (548, 484), (585, 486), (604, 500), (611, 526), (615, 560), (622, 600), (630, 640),
       (636, 684), (600, 692), (588, 650), (568, 592), (552, 548), (530, 522)]
HEAD = [(576, 458), (598, 440), (612, 376), (662, 372), (704, 410), (734, 372), (770, 376), (796, 460),
        (800, 520), (770, 526), (740, 540), (700, 556), (660, 552), (628, 548), (612, 536), (608, 500), (590, 496)]
TONGUE = [(588, 498), (664, 498), (664, 542), (588, 542)]
SCARF = [(600, 520), (830, 500), (830, 700), (600, 700)]
LAPTOP = [(430, 676), (672, 676), (672, 700), (650, 760), (620, 846), (410, 846)]
MANHEAD = [(180, 205), (450, 205), (450, 440), (420, 462), (380, 476), (330, 472), (300, 466), (268, 452),
           (250, 420), (226, 412), (200, 400), (184, 360)]
HAND = [(292, 758), (432, 758), (432, 818), (292, 818)]


def fill_holes(mask):
    """The mask with every hole filled (pale pixels inside a part, like the white round his pads)."""
    from scipy.ndimage import binary_fill_holes
    return binary_fill_holes(mask)


def grow(mask, n):
    return np.array(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(n))) > 0


def cut(a, mask):
    """An RGBA layer of the masked pixels. Its outer ring of anti-aliased pixels (blends of the part and
    the cream background) fades by how close each is to the cream, so no pale fringe moves with it."""
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[..., :3] = a.astype(np.uint8)
    inner = np.array(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))) > 0
    ring = mask & ~inner
    near = np.clip(np.linalg.norm(a - BG, axis=2) / 70, 0, 1)
    alpha = np.where(ring, near, mask.astype(float))
    rgba[..., 3] = (alpha * 255).astype(np.uint8)
    ys, xs = np.where(mask)
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    return Image.fromarray(rgba).crop(box), box


def build(a):
    bg, red = classes(a)
    base = a.copy()
    parts = {}

    # Casper's raised leg, from the paw down behind the laptop; drawn on past the laptop's top so it can rise
    pads = red & (a[..., 1] > 125) & (xx < 598) & (yy < 552)
    arm = poly(ARM) & ~bg & (~red | pads)
    arm &= ~(yy < 486) & ~((xx > 594) & (yy < 506)) & ~((xx > 584) & (yy < 497)) & (yy < 671)
    arm = fill_holes(arm)                   # the whiskers stay on his face
    leg = a.copy()
    lm = arm.copy()
    for y in range(669, 760):                    # carry the forearm on downward along its slant, outline and all
        s = round((y - 668) * 0.32)
        for x in range(590, 650):
            if lm[668, x] and x + s < W:
                leg[y, x + s] = a[668, x]; lm[y, x + s] = True
    parts["arm"] = cut(leg, lm)

    # his head without the tongue: where the tongue was, white fur inside his face, nothing outside it
    head = fill_holes(poly(HEAD) & ~bg & ~red & ~arm) & ~red & ~arm
    head = grow(head, 3) & poly(HEAD) & ~bg & ~red & ~arm
    tongue = poly(TONGUE) & red
    tongue = np.array(Image.fromarray((tongue * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 0
    tongue &= poly(TONGUE) & ~arm
    h = a.copy()
    inside = tongue & (xx >= 612)
    h[inside] = WHITE
    hm = (head & ~tongue) | inside
    # close his mouth where the tongue used to come out
    parts["head"] = cut(h, hm)
    parts["tongue"] = cut(a, tongue)
    parts["scarf"] = cut(a, poly(SCARF) & red)
    parts["laptop"] = cut(a, poly(LAPTOP) & ~bg & ~red & (yy >= 676) & ~((xx > 600) & (yy < 690) & (a.mean(axis=2) > 245)))

    # the base without them: cream round his head, white fur under it, his chest where the leg was
    base[head | tongue] = BG
    neck = poly([(620, 500), (790, 490), (800, 560), (620, 570)])
    base[(head | tongue) & neck] = WHITE
    base[arm] = BG
    chest = poly([(606, 560), (640, 540), (700, 700), (626, 700), (612, 600)])
    base[arm & chest] = WHITE
    img = Image.fromarray(base.astype(np.uint8))
    S = 4; L = Image.new("RGBA", (80 * S, 160 * S), (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    ox, oy = 580, 540
    P = lambda x, y: ((x - ox) * S, (y - oy) * S)
    d.line([P(609, 560), P(612, 600), P(618, 640), P(626, 684)], fill=INK + (255,), width=5 * S, joint="curve")
    L = L.resize((80, 160), Image.LANCZOS)
    img.paste(L, (ox, oy), L)
    base = np.array(img).astype(float)

    # my head (hair, face, ear, beard) turns on my neck; under it, cream, my neck and the scarf
    lum = a.mean(axis=2)
    skin = (a[..., 0] > 200) & (a[..., 1] > 140) & (a[..., 1] < 205) & (a[..., 2] > 110) & (a[..., 2] < 180)
    dark = lum < 90
    mh = poly(MANHEAD) & (skin | dark) & ~((yy > 405) & (xx < 262) & skin)
    mh = grow(mh, 3) & poly(MANHEAD) & ~bg & ~((yy > 405) & (xx < 262) & skin)   # and its anti-aliased edge
    parts["manhead"] = cut(a, mh)
    under = mh.copy()
    base[under] = BG
    base[under & (yy > 400) & (xx < 330)] = np.array([224, 140, 108.])
    base[under & (yy > 430) & (xx >= 330)] = a[470, 360]
    parts["hand"] = cut(a, poly(HAND) & ~bg & (skin | dark) & ~((yy > 806) & ~skin))
    return base, parts


# ---------- timing -----------------------------------------------------------------------------
LOOP = 9.0
# Casper: (seconds, head turn, head drop, leg turn, leg rise, tongue out)
CAT = []
t = 0.0
for i in range(5):
    CAT += [(t, 0, 0, 0, 0, 1), (t + 0.3, -4, 3, -2, 4, 0)]
    t += 0.6
CAT += [(t, 0, 0, 0, 0, 0)]
t += 0.6
for i in range(2):
    CAT += [(t, -10, 14, 15.5, 50, 0), (t + 0.5, -8, 10, 8, 22, 0)]
    t += 1.0
CAT += [(t, -10, 14, 15.5, 50, 0), (t + 0.6, 0, 0, 0, 0, 1)]
t += 0.9
while t + 0.6 <= LOOP:
    CAT += [(t, 0, 0, 0, 0, 1), (t + 0.3, -4, 3, -2, 4, 0)]
    t += 0.6
CAT += [(LOOP, 0, 0, 0, 0, 1)]
CAT.sort(key=lambda k: k[0])
HEAD_PIVOT = (690, 560)
LEG_PIVOT = (612, 700)
# me: nod (6 s), blink (7 s), type
NOD = [(0, 0, 0), (1.2, 1.2, 2), (2.7, -0.4, 0), (3.6, 0.8, 1.5), (4.8, -0.3, 0), (6, 0, 0)]
MY_NECK = (300, 460)
BLINK = [(0, 1), (2.8, 1), (2.82, 0), (2.95, 1), (5.9, 1), (5.92, 0), (6.02, 1), (6.12, 0), (6.22, 1), (7, 1)]


def uri(im, lossless=False):
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=88, method=6, lossless=lossless)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()


def image(part, parts):
    im, (x0, y0, x1, y1) = parts[part]
    return f'<image x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" href="{uri(im)}"/>'


def anim_t(kind, values, times, dur, additive=False):
    return (f'<animateTransform attributeName="transform" type="{kind}" dur="{dur}s" repeatCount="indefinite" '
            f'keyTimes="{";".join(f"{x / dur:.4f}" for x in times)}" values="{";".join(values)}" calcMode="spline" '
            f'keySplines="{";".join(["0.45 0 0.55 1"] * (len(times) - 1))}"{" additive=\"sum\"" if additive else ""}/>')


def svg(base, parts):
    T = [k[0] for k in CAT]
    head_r = [f"{k[1]} {HEAD_PIVOT[0]} {HEAD_PIVOT[1]}" for k in CAT]
    head_t = [f"0 {k[2]}" for k in CAT]
    leg_r = [f"{k[3]} {LEG_PIVOT[0]} {LEG_PIVOT[1]}" for k in CAT]
    leg_t = [f"0 {-k[4]}" for k in CAT]
    tongue = ";".join(str(k[5]) for k in CAT)
    tk = ";".join(f"{x / LOOP:.4f}" for x in T)
    head_group = lambda inner: (f'<g>{anim_t("translate", head_t, T, LOOP)}<g>{anim_t("rotate", head_r, T, LOOP)}{inner}</g></g>')
    nod_r = [f"{n[1]} {MY_NECK[0]} {MY_NECK[1]}" for n in NOD]
    nod_t = [f"0 {n[2]}" for n in NOD]
    lids = ";".join(str(1 - b[1]) for b in BLINK)
    bt = ";".join(f"{b[0] / 7:.4f}" for b in BLINK)
    skin = "#FBB494"
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<title>Me typing on a laptop; beside it Casper washes: licks his paw, wipes it over his ear</title>
<image width="1024" height="1024" href="{uri(Image.fromarray(base.astype(np.uint8)))}"/>
<g>{anim_t("translate", nod_t, [n[0] for n in NOD], 6)}<g>{anim_t("rotate", nod_r, [n[0] for n in NOD], 6)}
  {image("manhead", parts)}
  <g opacity="0"><animate attributeName="opacity" dur="7s" repeatCount="indefinite" calcMode="discrete" keyTimes="{bt}" values="{lids}"/>
    <ellipse cx="327" cy="364" rx="12" ry="8" fill="{skin}"/><ellipse cx="380" cy="364" rx="10" ry="8" fill="{skin}"/>
    <path d="M316 365 Q327 370 338 365 M371 365 Q380 369 389 365" fill="none" stroke="#1E0F34" stroke-width="3" stroke-linecap="round"/>
  </g>
</g></g>
<g>{"".join(f'<animateTransform attributeName="transform" type="translate" dur="{d}s" repeatCount="indefinite" keyTimes="0;0.25;0.5;1" values="0 0;0 -3;0 0;0 0"/>' for d in [0.42])}{image("hand", parts)}</g>
{head_group(image("head", parts))}
{image("scarf", parts)}
<g>{anim_t("translate", leg_t, T, LOOP)}<g>{anim_t("rotate", leg_r, T, LOOP)}{image("arm", parts)}</g></g>
{head_group(f'<g opacity="1"><animate attributeName="opacity" dur="{LOOP}s" repeatCount="indefinite" calcMode="discrete" keyTimes="{tk}" values="{tongue}"/>{image("tongue", parts)}</g>')}
{image("laptop", parts)}
</svg>
'''


# ---------- a preview, frame by frame, with the same timing ------------------------------------

def at(keys, t, i):
    for a, b in zip(keys, keys[1:]):
        if a[0] <= t <= b[0]:
            u = (t - a[0]) / max(1e-6, b[0] - a[0]); u = u * u * (3 - 2 * u)
            return a[i] + (b[i] - a[i]) * u
    return keys[-1][i]


def place(canvas, part, parts, rot=0, pivot=(0, 0), dx=0, dy=0, alpha=1.0):
    im, (x0, y0, x1, y1) = parts[part]
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0)); layer.paste(im, (x0, y0))
    if rot:
        layer = layer.rotate(-rot, resample=Image.BICUBIC, center=pivot)
    if dx or dy:
        layer = layer.transform((W, H), Image.AFFINE, (1, 0, -dx, 0, 1, -dy), resample=Image.BICUBIC)
    if alpha < 1:
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * alpha)))
    canvas.alpha_composite(layer)


def frame(base, parts, t):
    c = Image.fromarray(base.astype(np.uint8)).convert("RGBA")
    nt = t % 6
    place(c, "manhead", parts, at(NOD, nt, 1), MY_NECK, 0, at(NOD, nt, 2))
    place(c, "hand", parts, dy=-3 if (t % 0.42) < 0.21 else 0)
    ct = t % LOOP
    hr, hd, lr, lu = (at(CAT, ct, i) for i in (1, 2, 3, 4))
    tongue = next(k[5] for k in reversed(CAT) if k[0] <= ct)
    place(c, "head", parts, hr, HEAD_PIVOT, 0, hd)
    place(c, "scarf", parts)
    place(c, "arm", parts, lr, LEG_PIVOT, 0, -lu)
    if tongue:
        place(c, "tongue", parts, hr, HEAD_PIVOT, 0, hd)
    place(c, "laptop", parts)
    return c


def main():
    a = np.array(Image.open(HERE / "hero-original.webp").convert("RGB")).astype(float)
    no_glasses(a)
    a = front_paw(a)
    Image.fromarray(a.astype(np.uint8)).save(SITE / "images/hero.webp", quality=90, method=6)
    base, parts = build(a)
    (SITE / "images/hero.svg").write_text(svg(base, parts))
    if "--preview" in sys.argv:
        out = pathlib.Path(sys.argv[sys.argv.index("--preview") + 1]); out.mkdir(parents=True, exist_ok=True)
        Image.fromarray(base.astype(np.uint8)).save(out / "base.png")
        shots = [0.0, 0.3, 3.3, 3.8, 4.3, 5.3, 6.2]
        fr = [frame(base, parts, t).convert("RGB").crop((150, 180, 880, 870)).resize((365, 345)) for t in shots]
        sheet = Image.new("RGB", (365 * 4, 345 * 2), "white")
        for i, f in enumerate(fr):
            sheet.paste(f, (365 * (i % 4), 345 * (i // 4)))
        sheet.save(out / "frames.png")
        for t in (3.3, 0.3):
            frame(base, parts, t).convert("RGB").crop((500, 340, 840, 720)).resize((680, 760)).save(out / f"cat-{t}.png")
    print("hero.webp", (SITE / "images/hero.webp").stat().st_size // 1024, "KB; hero.svg", (SITE / "images/hero.svg").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
