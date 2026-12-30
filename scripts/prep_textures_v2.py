"""
Generate high-resolution (1024px) photorealistic PBR textures, botanical twig+leaf alpha atlases,
architectural signage, solar-panel rooftops, and wet-surface grain maps for HUTB North Campus 3D.
"""
import math
import os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(PROJ, "public")
TEX = os.path.join(PUB, "textures")
os.makedirs(TEX, exist_ok=True)
EMBLEM = os.path.join(PUB, "hutb-emblem.png")


def load_font(candidates, size):
    for fp in candidates:
        if os.path.exists(fp):
            try:
                return ImageFont.truetype(fp, size)
            except Exception:
                pass
    return ImageFont.load_default()


CALLIG = [r"C:\Windows\Fonts\STXINGKA.TTF", r"C:\Windows\Fonts\STKAITI.TTF", r"C:\Windows\Fonts\simkai.ttf", r"C:\Windows\Fonts\msyhbd.ttc"]
SANS_B = [r"C:\Windows\Fonts\msyhbd.ttc", r"C:\Windows\Fonts\simhei.ttf", r"C:\Windows\Fonts\msyh.ttc"]
SERIF_B = [r"C:\Windows\Fonts\STSONG.TTF", r"C:\Windows\Fonts\simsun.ttc", r"C:\Windows\Fonts\msyhbd.ttc"]


def tileable_fbm(size, octaves=(4, 8, 16, 32, 64), weights=(0.38, 0.26, 0.18, 0.11, 0.07), seed=42):
    rng = np.random.default_rng(seed)
    acc = np.zeros((size, size), dtype=np.float32)
    for freq, w in zip(octaves, weights):
        grid = rng.random((freq, freq)).astype(np.float32)
        pad = np.pad(grid, 2, mode="wrap")
        up = cv2.resize(pad, (size + 4 * max(1, size // freq), size + 4 * max(1, size // freq)), interpolation=cv2.INTER_CUBIC)
        off = 2 * max(1, size // freq)
        crop = cv2.resize(up[off:-off, off:-off], (size, size), interpolation=cv2.INTER_LINEAR)
        acc += crop * w
    acc = (acc - acc.min()) / max(1e-5, acc.max() - acc.min())
    return acc


def height_to_normal(height_map, strength=3.0):
    dx = (np.roll(height_map, -1, axis=1) - np.roll(height_map, 1, axis=1)) * strength
    dy = (np.roll(height_map, -1, axis=0) - np.roll(height_map, 1, axis=0)) * strength
    dz = np.ones_like(height_map)
    norm = np.sqrt(dx * dx + dy * dy + dz * dz)
    rgb = np.stack([(-dx / norm * 0.5 + 0.5), (-dy / norm * 0.5 + 0.5), (dz / norm * 0.5 + 0.5)], axis=-1)
    return (np.clip(rgb, 0, 1) * 255).astype(np.uint8)


def save_rgb(arr, name, q=88):
    path = os.path.join(TEX, name)
    if name.endswith(".jpg"):
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB").save(path, quality=q, optimize=True)
    else:
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB").save(path, optimize=True)


def make_architectural_pbr():
    S = 1024
    yy, xx = np.mgrid[0:S, 0:S]

    # 1. Weathered Terracotta Ceramic Tile (追光楼 / 博学楼 / 博雅公寓)
    n1 = tileable_fbm(S, (4, 8, 16, 32), (0.4, 0.3, 0.2, 0.1), seed=11)
    n2 = tileable_fbm(S, (16, 32, 64, 128), (0.3, 0.3, 0.25, 0.15), seed=17)
    rows, cols = 24, 12
    bh_f, bw_f = S / rows, S / cols
    row_id = np.floor(yy / bh_f).astype(np.int32)
    xs = (xx + (row_id % 2) * (bw_f * 0.5)) % S
    mortar = ((yy % bh_f) < 3.0) | ((xs % bw_f) < 3.0)
    cid = (row_id * 37 + np.floor(xs / bw_f).astype(np.int32) * 19) % 113
    cvar = ((np.sin(cid * 12.9898) * 43758.5453) % 1.0 - 0.5) * 0.085
    # Subtle rain-streak vertical patina
    streak = cv2.GaussianBlur(tileable_fbm(S, (8, 32), (0.6, 0.4), seed=19), (1, 61), 0)
    patina = 1.0 - 0.14 * np.clip(streak - 0.38, 0, 1)
    r = np.clip((0.66 + cvar + (n1 - 0.5) * 0.09) * patina, 0.32, 0.84)
    g = np.clip((0.26 + cvar * 0.55 + (n1 - 0.5) * 0.05) * patina, 0.12, 0.44)
    b = np.clip((0.17 + cvar * 0.35 + (n2 - 0.5) * 0.04) * patina, 0.07, 0.30)
    rgb = np.stack([r, g, b], axis=-1)
    rgb[mortar] = [0.68, 0.63, 0.57]
    rgb[mortar] *= patina[mortar][..., None] * 0.92
    save_rgb(rgb * 255, "terracotta_albedo.jpg", 86)
    h = (1.0 - mortar.astype(np.float32) * 0.82) * (0.72 + 0.28 * n2)
    save_rgb(height_to_normal(h, 4.8), "terracotta_normal.png")
    rough = np.where(mortar, 0.92, np.clip(0.60 + (n2 - 0.5) * 0.24 - 0.08 * (1 - patina), 0.36, 0.84))
    save_rgb(np.stack([rough, rough, rough], axis=-1) * 255, "terracotta_rough.jpg", 82)

    # 2. Terracotta Stucco (追梦学生公寓 - warm terracotta-orange plaster matching zhuimeng.jpg!)
    ns1 = tileable_fbm(S, (4, 8, 16, 64), (0.35, 0.25, 0.2, 0.2), seed=21)
    ns2 = tileable_fbm(S, (32, 64, 128), (0.3, 0.35, 0.35), seed=22)
    sp = 0.94 + 0.06 * (ns1 - 0.5)
    stucco = np.stack([
        np.clip(0.76 * sp + (ns2 - 0.5) * 0.04, 0.55, 0.86),
        np.clip(0.35 * sp + (ns2 - 0.5) * 0.035, 0.24, 0.48),
        np.clip(0.24 * sp + (ns2 - 0.5) * 0.03, 0.14, 0.36),
    ], axis=-1)
    save_rgb(stucco * 255, "terracotta_stucco_albedo.jpg", 86)
    save_rgb(height_to_normal(ns1 * 0.4 + ns2 * 0.6, 2.2), "terracotta_stucco_normal.png")

    # 3. Light Precast Grey Architectural Panel (图书馆 / 笃行楼 / 铭德 / 思齐)
    np1 = tileable_fbm(S, (4, 8, 16, 64), (0.4, 0.25, 0.2, 0.15), seed=23)
    np2 = tileable_fbm(S, (16, 64, 128), (0.3, 0.35, 0.35), seed=29)
    seam = ((yy % 128) < 3) | ((xx % 256) < 3)
    streak_p = cv2.GaussianBlur(tileable_fbm(S, (12, 32), (0.6, 0.4), seed=25), (3, 75), 0)
    tone = np.clip((0.83 + (np1 - 0.5) * 0.07 + (np2 - 0.5) * 0.04) * (1.0 - 0.11 * np.clip(streak_p - 0.4, 0, 1)), 0.62, 0.91)
    panel = np.stack([tone * 0.97, tone * 0.98, tone * 1.00], axis=-1)
    panel[seam] *= 0.58
    save_rgb(panel * 255, "panel_grey_albedo.jpg", 86)
    save_rgb(height_to_normal((1.0 - seam.astype(np.float32) * 0.85) * (0.85 + 0.15 * np2), 3.6), "panel_grey_normal.png")

    # 4. Granite Plaza Stone (soft warm-grey large flagstones with subtle hairline mortar — NO washboard!)
    ng1 = tileable_fbm(S, (4, 8, 16, 32), (0.35, 0.28, 0.22, 0.15), seed=31)
    ng2 = tileable_fbm(S, (32, 64, 128), (0.25, 0.35, 0.40), seed=37)
    p_seam = ((yy % 256) < 3) | (((xx + ((yy // 256) % 2) * 128) % 256) < 3)
    tid_r = yy // 256
    tid_c = ((xx + (tid_r % 2) * 128) % S) // 256
    tv = (((tid_r * 19 + tid_c * 31) * 2654435761) % 100) / 100.0 - 0.5
    gr = np.clip(0.78 + tv * 0.06 + (ng1 - 0.5) * 0.07 + (ng2 - 0.5) * 0.06, 0.56, 0.90)
    gran = np.stack([gr * 1.02, gr * 0.99, gr * 0.94], axis=-1)
    dist_j = np.minimum(np.minimum(yy % 256, 256 - (yy % 256)),
                        np.minimum((xx + (tid_r % 2) * 128) % 256, 256 - ((xx + (tid_r % 2) * 128) % 256)))
    j_ao = np.clip(0.88 + 0.12 * (dist_j / 14.0), 0.88, 1.0)
    gran *= j_ao[..., None]
    gran[p_seam] *= 0.78
    save_rgb(gran * 255, "granite_albedo.jpg", 86)
    save_rgb(height_to_normal((1.0 - p_seam.astype(np.float32) * 0.45) * (0.85 + 0.15 * ng2), 2.2), "granite_normal.png")

    # 5. Red-Brick Eco Paving (追光楼广场 & 图书馆 SE 步道)
    nb1 = tileable_fbm(S, (8, 16, 64), (0.4, 0.35, 0.25), seed=41)
    rb_row = yy // 32
    rb_xs = (xx + (rb_row % 2) * 32) % S
    rb_m = ((yy % 32) < 3) | ((rb_xs % 64) < 3)
    rb_v = ((rb_row * 17 + (rb_xs // 64) * 29) % 17 - 8) * 0.008
    rb = np.stack([
        np.clip(0.68 + rb_v + (nb1 - 0.5) * 0.11, 0.42, 0.80),
        np.clip(0.32 + rb_v * 0.6 + (nb1 - 0.5) * 0.08, 0.18, 0.46),
        np.clip(0.25 + rb_v * 0.5 + (nb1 - 0.5) * 0.06, 0.14, 0.38),
    ], axis=-1)
    rb[rb_m] = [0.46, 0.41, 0.36]
    save_rgb(rb * 255, "red_brick_plaza.jpg", 86)
    save_rgb(height_to_normal((1.0 - rb_m.astype(np.float32) * 0.75) * (0.78 + 0.22 * nb1), 4.2), "red_brick_plaza_normal.png")

    # 6. Realistic weathered Changsha charcoal-grey asphalt (NOT pitch black!)
    na1 = tileable_fbm(S, (4, 8, 24, 64), (0.35, 0.25, 0.2, 0.2), seed=43)
    na2 = tileable_fbm(S, (32, 64, 128, 256), (0.2, 0.25, 0.25, 0.3), seed=47)
    av = np.clip(0.36 + (na1 - 0.5) * 0.11 + (na2 - 0.5) * 0.10, 0.24, 0.50)
    save_rgb(np.stack([av, av * 1.00, av * 1.03], axis=-1) * 255, "asphalt_albedo.jpg", 84)
    save_rgb(height_to_normal(na2, 2.8), "asphalt_normal.png")

    # 7. Rich Multi-Tone Subtropical Lawn Grass (NOT neon plastic green!)
    ngr1 = tileable_fbm(S, (4, 8, 16, 32), (0.4, 0.28, 0.2, 0.12), seed=53)
    ngr2 = tileable_fbm(S, (32, 64, 128, 256), (0.2, 0.25, 0.3, 0.25), seed=59)
    # Warm olive/emerald mix with subtle clover/dry-blade speckles matching aerial Hunan grass
    grass = np.stack([
        np.clip(0.23 + (ngr1 - 0.5) * 0.15 + (ngr2 - 0.5) * 0.09, 0.10, 0.42),
        np.clip(0.36 + (ngr1 - 0.5) * 0.17 + (ngr2 - 0.5) * 0.11, 0.18, 0.54),
        np.clip(0.13 + (ngr1 - 0.5) * 0.09 + (ngr2 - 0.5) * 0.05, 0.06, 0.26),
    ], axis=-1)
    save_rgb(grass * 255, "grass_albedo.jpg", 85)
    save_rgb(height_to_normal(ngr2 * 0.7 + ngr1 * 0.3, 4.4), "grass_normal.png")

    # 8. Rooftop Dark Slate + Photovoltaic Solar Panels (authentic 2026 Google sat18 north/east dorm roofs!)
    roof = np.full((S, S, 3), [0.22, 0.23, 0.25], dtype=np.float32)
    nr = tileable_fbm(S, (6, 16, 64), (0.4, 0.3, 0.3), seed=61)
    roof *= (0.85 + 0.30 * nr)[..., None]
    # Add dark navy solar panel arrays with crisp silver aluminum frames
    for r0 in range(96, S - 96, 180):
        for c0 in range(48, S - 48, 120):
            roof[r0:r0+118, c0:c0+104] = [0.09, 0.13, 0.21]
            # frame & cell lines
            roof[r0:r0+4, c0:c0+104] = [0.62, 0.65, 0.68]
            roof[r0+114:r0+118, c0:c0+104] = [0.62, 0.65, 0.68]
            roof[r0:r0+118, c0:c0+4] = [0.62, 0.65, 0.68]
            roof[r0:r0+118, c0+100:c0+104] = [0.62, 0.65, 0.68]
            for cl in range(26, 100, 26):
                roof[r0:r0+118, c0+cl:c0+cl+2] = [0.34, 0.39, 0.46]
            for rl in range(39, 114, 39):
                roof[r0+rl:r0+rl+2, c0:c0+104] = [0.34, 0.39, 0.46]
    save_rgb(roof * 255, "roof_solar_albedo.jpg", 86)

    # 9. Mahogany Vertical Metal Louver (西大门)
    nm = tileable_fbm(S, (8, 32), (0.6, 0.4), seed=63)
    rib = 0.5 + 0.5 * np.cos(xx / S * 2 * math.pi * 64)
    mah = np.stack([
        np.clip(0.32 + 0.14 * rib + (nm - 0.5) * 0.05, 0.16, 0.54),
        np.clip(0.11 + 0.06 * rib + (nm - 0.5) * 0.03, 0.05, 0.22),
        np.clip(0.08 + 0.04 * rib + (nm - 0.5) * 0.02, 0.04, 0.16),
    ], axis=-1)
    save_rgb(mah * 255, "mahogany_louver.jpg", 88)
    save_rgb(height_to_normal(rib, 5.2), "mahogany_louver_normal.png")

    # 10. Deeply Furrowed Tree Bark (camphor / willow) + Normal
    nb = tileable_fbm(S, (4, 12, 32, 64), (0.3, 0.3, 0.25, 0.15), seed=97)
    fur = 0.5 + 0.5 * np.sin((xx / 7.5) + nb * 9.5)
    bk = np.stack([
        np.clip(0.24 + (fur - 0.5) * 0.14 + (nb - 0.5) * 0.09, 0.10, 0.42),
        np.clip(0.20 + (fur - 0.5) * 0.12 + (nb - 0.5) * 0.07, 0.09, 0.35),
        np.clip(0.16 + (fur - 0.5) * 0.09 + (nb - 0.5) * 0.05, 0.07, 0.27),
    ], axis=-1)
    save_rgb(bk * 255, "bark_albedo.jpg", 86)
    save_rgb(height_to_normal(fur * 0.72 + nb * 0.28, 5.8), "bark_normal.png")

    # 11. Warm Aged Wood Planks (Jinshuo boardwalk / timber bridge / benches)
    nw = tileable_fbm(S, (4, 16, 64), (0.3, 0.35, 0.35), seed=69)
    plank_seam = (yy % 64) < 3
    p_grain = 0.5 + 0.5 * np.sin((yy / 4.2) + nw * 12.0)
    pv = ((yy // 64) * 23 % 11 - 5) * 0.015
    wd = np.stack([
        np.clip(0.42 + pv + (p_grain - 0.5) * 0.08 + (nw - 0.5) * 0.08, 0.20, 0.60),
        np.clip(0.29 + pv * 0.7 + (p_grain - 0.5) * 0.06 + (nw - 0.5) * 0.06, 0.14, 0.44),
        np.clip(0.19 + pv * 0.5 + (p_grain - 0.5) * 0.04 + (nw - 0.5) * 0.05, 0.09, 0.30),
    ], axis=-1)
    wd[plank_seam] *= 0.38
    save_rgb(wd * 255, "wood_albedo.jpg", 86)
    save_rgb(height_to_normal((1.0 - plank_seam.astype(np.float32) * 0.85) * (0.75 + 0.25 * p_grain), 4.0), "wood_normal.png")

    # 12. Carved Marble Stone (Jinshuo arch bridge — slight weathering, subtle block joints)
    nmr = tileable_fbm(S, (4, 12, 32, 64), (0.4, 0.25, 0.2, 0.15), seed=73)
    m_seam = ((yy % 128) < 2) | (((xx + ((yy // 128) % 2) * 128) % 256) < 2)
    mv = np.clip(0.84 + (nmr - 0.5) * 0.09, 0.64, 0.94)
    mr = np.stack([mv * 1.00, mv * 0.99, mv * 0.96], axis=-1)
    mr[m_seam] *= 0.74
    save_rgb(mr * 255, "marble_albedo.jpg", 88)
    save_rgb(height_to_normal((1.0 - m_seam.astype(np.float32) * 0.65) * (0.85 + 0.15 * nmr), 2.8), "marble_normal.png")

    # 13. Tartan Running Track (1024x512 crisp 8-lane)
    tw, th = 1024, 512
    ntk = cv2.resize(tileable_fbm(512, (8, 24, 64), (0.3, 0.35, 0.35), seed=67), (tw, th))
    tk = np.stack([
        np.clip(0.71 + (ntk - 0.5) * 0.09, 0.54, 0.83),
        np.clip(0.28 + (ntk - 0.5) * 0.06, 0.18, 0.40),
        np.clip(0.19 + (ntk - 0.5) * 0.05, 0.12, 0.30),
    ], axis=-1)
    tk_im = Image.fromarray((tk * 255).astype(np.uint8), "RGB")
    dr = ImageDraw.Draw(tk_im)
    for i in range(9):
        y = int(14 + i * ((th - 28) / 8))
        dr.line([(0, y), (tw, y)], fill=(242, 240, 234), width=3)
    tk_im.save(os.path.join(TEX, "track_albedo.jpg"), quality=88)

    # 14. Seamless multi-octave water normal map (1024px for crisp ripples & sun glitter!)
    nw1 = tileable_fbm(S, (4, 8, 16, 32), (0.38, 0.30, 0.20, 0.12), seed=71)
    nw2 = tileable_fbm(S, (16, 32, 64, 128), (0.30, 0.30, 0.25, 0.15), seed=79)
    save_rgb(height_to_normal(nw1 * 0.58 + nw2 * 0.42, 4.4), "water_normal.png")


def make_botanical_atlas(filename, palette, twigs=7, leaves_per_twig=34, style="camphor", seed=101):
    """High-resolution 1024x1024 botanical twig+leaf alpha-cutout card (real twigs + midribbed overlapping leaves)."""
    rng = np.random.default_rng(seed)
    L = 1024
    im = Image.new("RGBA", (L, L), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)

    if style == "willow":
        # Hanging graceful willow drapes with slender brown stems & drooping lanceolate leaves
        for t in range(11):
            bx = rng.uniform(110, 914)
            by = rng.uniform(10, 80)
            pts = [(bx, by)]
            cx, cy = bx, by
            for step in range(14):
                cx += rng.uniform(-16, 16)
                cy += rng.uniform(54, 72)
                pts.append((cx, cy))
                if cy > L - 40:
                    break
            dr.line(pts, fill=(84, 72, 46, 240), width=int(rng.integers(4, 7)))
            for idx in range(len(pts) - 1):
                p0, p1 = pts[idx], pts[idx + 1]
                for sub in range(4):
                    u = sub / 4.0
                    lx = p0[0] + (p1[0] - p0[0]) * u
                    ly = p0[1] + (p1[1] - p0[1]) * u
                    side = -1 if (idx + sub) % 2 == 0 else 1
                    ang = math.pi * 0.5 + side * rng.uniform(0.32, 0.72)
                    ll = rng.uniform(62, 108)
                    lw = rng.uniform(13, 21)
                    col = palette[int(rng.integers(0, len(palette)))]
                    shade = 0.74 + 0.36 * (1.0 - ly / L)
                    c = tuple(int(min(255, max(0, ch * shade))) for ch in col) + (255,)
                    ca, sa = math.cos(ang), math.sin(ang)
                    poly = [
                        (lx, ly),
                        (lx + ca * ll * 0.36 - sa * lw * 0.5, ly + sa * ll * 0.36 + ca * lw * 0.5),
                        (lx + ca * ll, ly + sa * ll),
                        (lx + ca * ll * 0.36 + sa * lw * 0.5, ly + sa * ll * 0.36 - ca * lw * 0.5),
                    ]
                    dr.polygon(poly, fill=c)
    else:
        # Organic branching twig cluster radiating across the ENTIRE canvas for lush airy crowns
        stem_x, stem_y = L * 0.5, L * 0.86
        twig_tips = []
        for t in range(twigs):
            base_ang = -math.pi * 0.5 + (t - (twigs - 1) * 0.5) * (2.25 / max(1, twigs - 1)) + rng.uniform(-0.18, 0.18)
            ln = rng.uniform(360, 620)
            mid_x = stem_x + math.cos(base_ang) * ln * 0.52 + rng.uniform(-45, 45)
            mid_y = max(140, stem_y + math.sin(base_ang) * ln * 0.52 + rng.uniform(-35, 35))
            end_x = max(70, min(L - 70, stem_x + math.cos(base_ang) * ln))
            end_y = max(70, min(L - 90, stem_y + math.sin(base_ang) * ln))
            dr.line([(stem_x, stem_y), (mid_x, mid_y), (end_x, end_y)], fill=(64, 48, 34, 245), width=int(rng.integers(5, 9)))
            twig_tips.append((mid_x, mid_y, base_ang))
            twig_tips.append((end_x, end_y, base_ang))
            for _ in range(2):
                sub_ang = base_ang + rng.choice([-1, 1]) * rng.uniform(0.32, 0.72)
                sln = rng.uniform(110, 210)
                sx2 = max(70, min(L - 70, mid_x + math.cos(sub_ang) * sln))
                sy2 = max(65, min(L - 90, mid_y + math.sin(sub_ang) * sln))
                dr.line([(mid_x, mid_y), (sx2, sy2)], fill=(72, 54, 38, 238), width=4)
                twig_tips.append((sx2, sy2, sub_ang))

        for (tx, ty, bang) in twig_tips:
            for _ in range(leaves_per_twig):
                rad = math.sqrt(rng.random()) * 145
                th = rng.uniform(0, 2 * math.pi)
                lx = tx + math.cos(th) * rad
                ly = ty + math.sin(th) * rad * 0.92
                if lx < 28 or lx > L - 28 or ly < 28 or ly > L - 32:
                    continue
                ang = bang + rng.uniform(-1.55, 1.55)
                col = palette[int(rng.integers(0, len(palette)))]
                dist_edge = math.hypot(lx - L * 0.5, ly - L * 0.45) / (L * 0.5)
                shade = 0.62 + 0.50 * ((1.0 - ly / L) * 0.60 + 0.40 * dist_edge)
                c = tuple(int(min(255, max(0, ch * shade))) for ch in col) + (255,)
                ca, sa = math.cos(ang), math.sin(ang)
                if style == "ginkgo":
                    ll = rng.uniform(42, 68)
                    lw = rng.uniform(48, 78)
                    poly = [
                        (lx - ca * ll * 0.46, ly - sa * ll * 0.46),
                        (lx + ca * ll * 0.30 - sa * lw * 0.54, ly + sa * ll * 0.30 + ca * lw * 0.54),
                        (lx + ca * ll * 0.58 - sa * lw * 0.24, ly + sa * ll * 0.58 + ca * lw * 0.24),
                        (lx + ca * ll * 0.36, ly + sa * ll * 0.36),
                        (lx + ca * ll * 0.58 + sa * lw * 0.24, ly + sa * ll * 0.58 - ca * lw * 0.24),
                        (lx + ca * ll * 0.30 + sa * lw * 0.54, ly + sa * ll * 0.30 - ca * lw * 0.54),
                    ]
                    dr.polygon(poly, fill=c)
                    vein = tuple(min(255, ch + 22) for ch in c[:3]) + (190,)
                    dr.line([poly[0], poly[3]], fill=vein, width=2)
                else:
                    # 10-point soft elliptical botanical camphor leaf (ZERO sharp diamond shards!)
                    ll = rng.uniform(48, 86)
                    lw = rng.uniform(28, 48)
                    poly = []
                    for k in range(10):
                        ta = (k / 10.0) * math.tau
                        px = math.cos(ta) * ll * 0.52
                        taper = 1.0 - 0.35 * max(0.0, math.cos(ta)) ** 2
                        py = math.sin(ta) * lw * 0.50 * taper
                        poly.append((lx + px * ca - py * sa, ly + px * sa + py * ca))
                    dr.polygon(poly, fill=c)
                    vein = tuple(min(255, ch + 20) for ch in c[:3]) + (165,)
                    dr.line([poly[5], poly[0]], fill=vein, width=1)

    # Color bleed RGB into transparent pixels to prevent black mipmap halo fringes in WebGL!
    arr = np.array(im, dtype=np.uint8)
    alpha = arr[..., 3:4]
    rgb_f = arr[..., :3].astype(np.float32)
    mask = (alpha[..., 0] > 0)
    if mask.any():
        mean_col = rgb_f[mask].mean(axis=0)
        rgb_bleed = rgb_f.copy()
        for _ in range(3):
            dil = cv2.dilate(rgb_bleed, np.ones((7, 7), np.uint8))
            rgb_bleed[~mask] = dil[~mask]
        empty = (rgb_bleed.sum(axis=-1) < 1) & (~mask)
        rgb_bleed[empty] = mean_col
        arr[..., :3] = np.clip(rgb_bleed, 0, 255).astype(np.uint8)

    Image.fromarray(arr, "RGBA").save(os.path.join(TEX, filename), optimize=True)


def make_signage():
    # West Gate monument slab
    gw, gh = 1536, 256
    gn = cv2.resize(tileable_fbm(512, (4, 12, 32), (0.4, 0.35, 0.25), seed=83), (gw, gh))
    gb = np.stack([
        np.clip(0.83 + (gn - 0.5) * 0.08, 0.68, 0.92),
        np.clip(0.80 + (gn - 0.5) * 0.08, 0.66, 0.90),
        np.clip(0.75 + (gn - 0.5) * 0.08, 0.62, 0.85),
    ], axis=-1)
    g_im = Image.fromarray((gb * 255).astype(np.uint8), "RGB")
    g_dr = ImageDraw.Draw(g_im)
    if os.path.exists(EMBLEM):
        emb = Image.open(EMBLEM).convert("RGBA").resize((152, 152), Image.LANCZOS)
        g_im.paste(emb, (190, 52), emb)
    g_dr.text((385, 42), "湖南工商大学", font=load_font(CALLIG, 168), fill=(138, 22, 24))
    g_im.save(os.path.join(TEX, "gate_sign.jpg"), quality=92)

    # Gate side mottos
    for fn, l1, l2 in [("gate_motto_l.png", "至诚", "至信"), ("gate_motto_r.png", "为实", "为新")]:
        mi = Image.new("RGB", (512, 512), (232, 228, 220))
        md = ImageDraw.Draw(mi)
        fm = load_font(CALLIG, 128)
        md.text((120, 114), l1, font=fm, fill=(138, 22, 24))
        md.text((138, 266), l2, font=fm, fill=(138, 22, 24))
        mi.save(os.path.join(TEX, fn))

    # Motto stone — crisp pale gneiss granite with subtle organic bedding (NO harsh zebra TV-static!)
    sw, sh = 1280, 512
    sn1 = cv2.resize(tileable_fbm(512, (4, 8, 16), (0.5, 0.3, 0.2), seed=89), (sw, sh))
    sn2 = cv2.resize(tileable_fbm(512, (16, 48, 96), (0.4, 0.35, 0.25), seed=93), (sw, sh))
    yy_s, _ = np.mgrid[0:sh, 0:sw]
    strata = 0.5 + 0.5 * np.sin((yy_s / 34.0) + sn1 * 3.8)
    sv = np.clip(0.76 + (strata - 0.5) * 0.08 + (sn1 - 0.5) * 0.09 + (sn2 - 0.5) * 0.07, 0.58, 0.90)
    si = Image.fromarray((np.stack([sv * 1.00, sv * 1.00, sv * 0.99], axis=-1) * 255).astype(np.uint8), "RGB")
    sdr = ImageDraw.Draw(si)
    fm2 = load_font(CALLIG, 106)
    motto_txt = "厚德  博学  笃行  自强"
    bbox = sdr.textbbox((0, 0), motto_txt, font=fm2)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (sw - tw) // 2 - bbox[0]
    ty = (sh - th) // 2 - bbox[1] + 8
    sdr.text((tx + 4, ty + 4), motto_txt, font=fm2, fill=(44, 14, 14))
    sdr.text((tx, ty), motto_txt, font=fm2, fill=(168, 22, 24))
    si.save(os.path.join(TEX, "motto_stone.jpg"), quality=92)
    save_rgb(height_to_normal(strata * 0.35 + sn2 * 0.65, 2.8), "motto_stone_normal.png")

    # Zhuimeng & Xiangyang signs
    for fn, title, sub in [
        ("zhuimeng_sign.jpg", "追梦学生公寓", "ZHUIMENG STUDENT APARTMENT"),
        ("xiangyang_sign.jpg", "向阳公寓", "XIANGYANG APARTMENT  ·  10#"),
    ]:
        zm = Image.new("RGB", (1024, 256), (124, 38, 30))
        zd = ImageDraw.Draw(zm)
        zd.line([(116, 56), (116, 198)], fill=(246, 242, 236), width=8)
        zd.text((146, 56), title, font=load_font(SANS_B, 118), fill=(248, 244, 238))
        zd.text((150, 188), sub, font=load_font(SANS_B, 28), fill=(238, 220, 212))
        zm.save(os.path.join(TEX, fn), quality=90)

    # Cuiwei Park stone wall
    cw = Image.new("RGB", (1280, 256), (204, 182, 156))
    cd = ImageDraw.Draw(cw)
    for yr in range(0, 256, 42):
        cd.line([(0, yr), (1280, yr)], fill=(162, 140, 116), width=3)
    cd.text((70, 56), "PARK", font=load_font(SANS_B, 142), fill=(250, 248, 244))
    cd.text((540, 126), "翠微公园", font=load_font(SERIF_B, 72), fill=(238, 236, 230))
    cw.save(os.path.join(TEX, "cuiwei_wall.jpg"), quality=90)


if __name__ == "__main__":
    make_architectural_pbr()
    make_botanical_atlas("leaf_camphor.png", [(66, 122, 42), (86, 146, 52), (58, 108, 38), (104, 162, 60), (76, 134, 46)], twigs=8, leaves_per_twig=34, style="camphor", seed=101)
    make_botanical_atlas("leaf_ginkgo.png", [(196, 174, 48), (222, 198, 56), (174, 154, 42), (236, 212, 70), (160, 148, 48)], twigs=8, leaves_per_twig=30, style="ginkgo", seed=107)
    make_botanical_atlas("leaf_willow.png", [(106, 164, 56), (126, 184, 66), (88, 144, 48), (140, 194, 74)], style="willow", seed=113)
    make_botanical_atlas("leaf_shrub.png", [(68, 126, 46), (86, 148, 54), (58, 108, 40), (206, 62, 92), (186, 44, 78)], twigs=7, leaves_per_twig=30, style="camphor", seed=127)
    make_botanical_atlas("leaf_flowers.png", [(198, 44, 88), (218, 66, 118), (178, 32, 68), (212, 48, 44), (82, 138, 48)], twigs=7, leaves_per_twig=34, style="camphor", seed=149)
    make_signage()
    print("ALL 1K PBR TEXTURES, BOTANICAL ATLASES & SIGNAGE GENERATED!")
