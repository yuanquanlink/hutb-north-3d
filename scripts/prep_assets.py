import json
import math
import os
import shutil
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(PROJ, "public")
TEX = os.path.join(PUB, "textures")
PHO = os.path.join(PUB, "photos")
SAT_SRC = os.environ.get("HUTB_SAT_SRC", "")
SAT_META = os.environ.get("HUTB_SAT_META", "")
OLD = os.environ.get("HUTB_REF_DIR", "")
EMBLEM = os.environ.get("HUTB_EMBLEM", os.path.join(PUB, "hutb-emblem.png"))

os.makedirs(TEX, exist_ok=True)
os.makedirs(PHO, exist_ok=True)
os.makedirs(os.path.join(PUB, "sat"), exist_ok=True)

# 1. Copy ONLY verified North Campus photos (explicitly excluding South Campus mix-ins: 89984, 89980, 98440, 89988)
PHOTO_MAP = {
    "aerial.jpg": os.path.join(OLD, "references", "航拍北校区.jpg"),
    "library.jpg": os.path.join(OLD, "references", "北校区图书馆.jpg"),
    "sculpture.jpg": os.path.join(OLD, "references", "北校区中心花园雕塑.jpg"),
    "zhuiguang.jpg": os.path.join(OLD, "references", "北校区追光楼.jpg"),
    "zhuiguang_aerial.jpg": os.path.join(OLD, "v3-dorm-official", "89982.jpg"),
    "west_gate.jpg": os.path.join(OLD, "v3-gate", "98438.jpg"),
    "library_stone.jpg": os.path.join(OLD, "v3-gate", "98439.jpg"),
    "jinshuo.jpg": os.path.join(OLD, "references", "北校区金梭湖景观带.jpg"),
    "track.jpg": os.path.join(OLD, "references", "北校区田径场.jpg"),
    "teaching.jpg": os.path.join(OLD, "references", "北校区教学楼.jpg"),
    "zhuimeng.jpg": os.path.join(OLD, "v3-dorm-official", "89979.jpg"),
    "cuiwei.jpg": os.path.join(OLD, "v3-dorm-official", "89981.jpg"),
    "rainbow.jpg": os.path.join(OLD, "references", "北校区彩虹书院.jpg"),
    "wenjin.jpg": os.path.join(OLD, "references", "北校区问津书吧.jpg"),
    "boxue.jpg": os.path.join(OLD, "boxue.jpeg"),
    "library_back.jpg": os.path.join(OLD, "duxing.jpeg"),
    "park_trail.jpg": os.path.join(OLD, "v3-dorm-official", "89991.jpg"),
}
for dst_name, src in PHOTO_MAP.items():
    if os.path.exists(src):
        im = Image.open(src).convert("RGB")
        im.thumbnail((960, 720), Image.LANCZOS)
        im.save(os.path.join(PHO, dst_name), quality=84, optimize=True)
print(f"Copied {len(PHOTO_MAP)} verified North Campus photos.")

# 2. Color-grade satellite basemap for natural sunlit ground blending (not muddy brown!)
meta = json.load(open(SAT_META, encoding="utf-8"))
sat = Image.open(SAT_SRC).convert("RGB")
sat_arr = np.asarray(sat).astype(np.float32) / 255.0
# Mild haze removal + richer subtropical greens + crisp daylight neutral white balance
sat_arr = np.clip((sat_arr - 0.06) * 1.14, 0.0, 1.0)
sat_arr[..., 1] = np.clip(sat_arr[..., 1] * 1.05, 0.0, 1.0)
sat_arr[..., 2] = np.clip(sat_arr[..., 2] * 0.96 + 0.015, 0.0, 1.0)
sat_pil = Image.fromarray((sat_arr * 255).astype(np.uint8), "RGB")
sat_pil = ImageEnhance.Color(sat_pil).enhance(1.18)
sat_pil = ImageEnhance.Sharpness(sat_pil).enhance(1.25)
sat_pil.resize((2048, int(2048 * sat.height / sat.width)), Image.LANCZOS).save(
    os.path.join(PUB, "sat", "north_sat18.jpg"), quality=86, optimize=True
)
# Also store satellite calibration metadata (origin = central red-wave pond px=906.8, 644.7)
sat_info = {
    "mpp": meta["meters_per_pixel"],
    "origPx": [906.8, 644.7],
    "rawW": meta["px_w"],
    "rawH": meta["px_h"],
    "worldW": meta["px_w"] * meta["meters_per_pixel"],
    "worldH": meta["px_h"] * meta["meters_per_pixel"],
    "centerX": (meta["px_w"] * 0.5 - 906.8) * meta["meters_per_pixel"],
    "centerZ": (meta["px_h"] * 0.5 - 644.7) * meta["meters_per_pixel"],
}
json.dump(sat_info, open(os.path.join(PUB, "sat", "meta.json"), "w", encoding="utf-8"), indent=2)
print("Saved color-graded satellite ground texture:", sat_info)

# Helper: find Windows Chinese fonts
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
SERIF_B = [r"C:\Windows\Fonts\simsunb.ttf", r"C:\Windows\Fonts\STSONG.TTF", r"C:\Windows\Fonts\simsun.ttc", r"C:\Windows\Fonts\msyhbd.ttc"]

# Helper: seamless noise field (tileable via periodic harmonics)
def tileable_fbm(size, octaves=(4, 8, 16, 32), weights=(0.45, 0.28, 0.17, 0.10), seed=42):
    rng = np.random.default_rng(seed)
    acc = np.zeros((size, size), dtype=np.float32)
    for freq, w in zip(octaves, weights):
        grid = rng.random((freq, freq)).astype(np.float32)
        # Upsample with circular wrap
        pad = np.pad(grid, 1, mode="wrap")
        up = cv2.resize(pad, (size + 2 * max(1, size // freq), size + 2 * max(1, size // freq)), interpolation=cv2.INTER_CUBIC)
        off = max(1, size // freq)
        crop = cv2.resize(up[off:-off, off:-off], (size, size), interpolation=cv2.INTER_LINEAR)
        acc += crop * w
    acc = (acc - acc.min()) / max(1e-5, acc.max() - acc.min())
    return acc

def height_to_normal(height_map, strength=2.5):
    dx = (np.roll(height_map, -1, axis=1) - np.roll(height_map, 1, axis=1)) * strength
    dy = (np.roll(height_map, -1, axis=0) - np.roll(height_map, 1, axis=0)) * strength
    dz = np.ones_like(height_map)
    norm = np.sqrt(dx * dx + dy * dy + dz * dz)
    rgb = np.stack([(-dx / norm * 0.5 + 0.5), (-dy / norm * 0.5 + 0.5), (dz / norm * 0.5 + 0.5)], axis=-1)
    return (np.clip(rgb, 0, 1) * 255).astype(np.uint8)

def save_rgb(arr, name):
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB").save(os.path.join(TEX, name), optimize=True)

# 3. Seamless terracotta ceramic tile PBR (追光楼 / 博学楼 / 追梦公寓 / 西大门)
S = 512
n1 = tileable_fbm(S, (4, 8, 16, 32), seed=11)
n2 = tileable_fbm(S, (8, 16, 64), (0.4, 0.35, 0.25), seed=17)
yy, xx = np.mgrid[0:S, 0:S]
rows, cols = 16, 8
brick_h = S // rows
brick_w = S // cols
row_id = yy // brick_h
x_shift = (xx + (row_id % 2) * (brick_w // 2)) % S
mortar = ((yy % brick_h) < 2) | ((x_shift % brick_w) < 2)
cell_id = (row_id * 31 + (x_shift // brick_w) * 17) % 100
cell_var = ((np.sin(cell_id * 12.9898) * 43758.5453) % 1.0 - 0.5) * 0.08
base_r = np.clip(0.67 + cell_var + (n1 - 0.5) * 0.09, 0.42, 0.85)
base_g = np.clip(0.28 + cell_var * 0.6 + (n1 - 0.5) * 0.06, 0.16, 0.45)
base_b = np.clip(0.18 + cell_var * 0.4 + (n2 - 0.5) * 0.04, 0.09, 0.32)
rgb = np.stack([base_r, base_g, base_b], axis=-1)
rgb[mortar] = [0.74, 0.68, 0.62]
save_rgb(rgb * 255, "terracotta_albedo.jpg")
h_tile = (1.0 - mortar.astype(np.float32)) * (0.75 + 0.25 * n2)
save_rgb(height_to_normal(h_tile, 4.2), "terracotta_normal.png")
rough = np.where(mortar, 0.88, np.clip(0.56 + (n2 - 0.5) * 0.22, 0.36, 0.78))
save_rgb(np.stack([rough, rough, rough], axis=-1) * 255, "terracotta_rough.jpg")

# 4. Seamless light grey aluminum / ceramic facade panels (图书馆 / 教学楼)
n_p = tileable_fbm(S, (4, 8, 16, 32), seed=23)
seam = ((yy % 64) < 2) | ((xx % 128) < 2)
tone = np.clip(0.84 + (n_p - 0.5) * 0.06, 0.72, 0.92)
panel = np.stack([tone * 0.98, tone * 0.99, tone * 1.01], axis=-1)
panel[seam] *= 0.64
save_rgb(panel * 255, "panel_grey_albedo.jpg")
save_rgb(height_to_normal(1.0 - seam.astype(np.float32) * 0.8, 3.0), "panel_grey_normal.png")

# 5. Seamless granite paving (秋实广场 / 步道)
n_g = tileable_fbm(S, (6, 12, 24, 48), (0.35, 0.3, 0.2, 0.15), seed=31)
n_gs = tileable_fbm(S, (16, 64, 128), (0.3, 0.3, 0.4), seed=37)
p_seam = ((yy % 64) < 2) | (((xx + ((yy // 64) % 2) * 32) % 64) < 2)
pv = ((yy // 64) * 19 + (((xx + ((yy // 64) % 2) * 32) % S) // 64) * 7) % 13
pv = (pv - 6) * 0.009
gr = np.clip(0.81 + pv + (n_g - 0.5) * 0.08 + (n_gs - 0.5) * 0.07, 0.55, 0.92)
gran = np.stack([gr * 1.02, gr * 0.99, gr * 0.93], axis=-1)
gran[p_seam] *= 0.72
save_rgb(gran * 255, "granite_albedo.jpg")
save_rgb(height_to_normal((1.0 - p_seam.astype(np.float32) * 0.7) * (0.85 + 0.15 * n_gs), 3.4), "granite_normal.png")

# 6. Seamless Changsha subtropical asphalt PBR
n_a = tileable_fbm(S, (4, 8, 24, 64), (0.35, 0.25, 0.2, 0.2), seed=43)
n_as = tileable_fbm(S, (32, 64, 128), (0.3, 0.35, 0.35), seed=47)
av = np.clip(0.24 + (n_a - 0.5) * 0.11 + (n_as - 0.5) * 0.09, 0.13, 0.38)
save_rgb(np.stack([av, av * 1.01, av * 1.04], axis=-1) * 255, "asphalt_albedo.jpg")
save_rgb(height_to_normal(n_as, 2.8), "asphalt_normal.png")

# 7. Lush grass meadow PBR
n_gr1 = tileable_fbm(S, (4, 8, 16, 32), seed=53)
n_gr2 = tileable_fbm(S, (24, 64, 128), (0.3, 0.35, 0.35), seed=59)
grass = np.stack([
    np.clip(0.27 + (n_gr1 - 0.5) * 0.16 + (n_gr2 - 0.5) * 0.08, 0.14, 0.48),
    np.clip(0.45 + (n_gr1 - 0.5) * 0.18 + (n_gr2 - 0.5) * 0.10, 0.25, 0.64),
    np.clip(0.16 + (n_gr1 - 0.5) * 0.10 + (n_gr2 - 0.5) * 0.05, 0.08, 0.30),
], axis=-1)
save_rgb(grass * 255, "grass_albedo.jpg")
save_rgb(height_to_normal(n_gr2, 3.2), "grass_normal.png")

# 8. Tartan running track texture + lane lines (1024x512)
tw, th = 1024, 512
n_tk = tileable_fbm(512, (8, 24, 64), (0.3, 0.35, 0.35), seed=67)
n_tk = cv2.resize(n_tk, (tw, th))
tk = np.stack([
    np.clip(0.73 + (n_tk - 0.5) * 0.09, 0.56, 0.84),
    np.clip(0.31 + (n_tk - 0.5) * 0.06, 0.20, 0.42),
    np.clip(0.22 + (n_tk - 0.5) * 0.05, 0.14, 0.32),
], axis=-1)
tk_im = Image.fromarray((tk * 255).astype(np.uint8), "RGB")
dr = ImageDraw.Draw(tk_im)
# 8 lanes drawn along X
for i in range(9):
    y = int(14 + i * ((th - 28) / 8))
    dr.line([(0, y), (tw, y)], fill=(242, 240, 234), width=3)
tk_im.save(os.path.join(TEX, "track_albedo.jpg"), quality=88)

# 9. Water normal map (seamless 512)
nw1 = tileable_fbm(512, (4, 8, 16, 32), (0.4, 0.3, 0.2, 0.1), seed=71)
nw2 = tileable_fbm(512, (8, 24, 48, 96), (0.3, 0.3, 0.25, 0.15), seed=79)
save_rgb(height_to_normal(nw1 * 0.6 + nw2 * 0.4, 3.6), "water_normal.png")

# 10. Signage & Monument textures (using REAL Windows Chinese fonts + REAL HUTB emblem!)
# 10a. West gate stone wall: [emblem] 湖南工商大学
gw, gh = 1536, 256
gate_n = cv2.resize(tileable_fbm(512, (4, 12, 32), (0.4, 0.35, 0.25), seed=83), (gw, gh))
g_base = np.stack([
    np.clip(0.84 + (gate_n - 0.5) * 0.08, 0.72, 0.92),
    np.clip(0.82 + (gate_n - 0.5) * 0.08, 0.70, 0.90),
    np.clip(0.77 + (gate_n - 0.5) * 0.08, 0.65, 0.86),
], axis=-1)
g_im = Image.fromarray((g_base * 255).astype(np.uint8), "RGB")
g_dr = ImageDraw.Draw(g_im)
if os.path.exists(EMBLEM):
    emb = Image.open(EMBLEM).convert("RGBA").resize((148, 148), Image.LANCZOS)
    g_im.paste(emb, (195, 54), emb)
font_gate = load_font(CALLIG, 168)
g_dr.text((385, 42), "湖南工商大学", font=font_gate, fill=(142, 26, 28))
g_im.save(os.path.join(TEX, "gate_sign.jpg"), quality=92)

# 10b. West gate side wall mottos ("至诚至信" / "为实为新")
for fn, line1, line2 in [("gate_motto_l.png", "至诚", "至信"), ("gate_motto_r.png", "为实", "为新")]:
    mw, mh = 512, 512
    m_im = Image.new("RGB", (mw, mh), (233, 229, 222))
    md = ImageDraw.Draw(m_im)
    fm = load_font(CALLIG, 126)
    md.text((120, 118), line1, font=fm, fill=(142, 26, 28))
    md.text((140, 266), line2, font=fm, fill=(142, 26, 28))
    m_im.save(os.path.join(TEX, fn))

# 10c. Motto stone in front of library: "厚德 博学 笃行 自强"
sw, sh = 1280, 512
sn = cv2.resize(tileable_fbm(512, (4, 16, 48), (0.5, 0.3, 0.2), seed=89), (sw, sh))
yy_s, xx_s = np.mgrid[0:sh, 0:sw]
strata = 0.5 + 0.5 * np.sin((yy_s / 13.0) + sn * 5.0)
st_v = np.clip(0.56 + (strata - 0.5) * 0.22 + (sn - 0.5) * 0.14, 0.34, 0.80)
st_im = Image.fromarray((np.stack([st_v, st_v * 1.01, st_v * 1.03], axis=-1) * 255).astype(np.uint8), "RGB")
st_dr = ImageDraw.Draw(st_im)
fm2 = load_font(CALLIG, 124)
# subtle carved shadow
st_dr.text((112, 184), "厚德  博学  笃行  自强", font=fm2, fill=(38, 12, 12))
st_dr.text((108, 180), "厚德  博学  笃行  自强", font=fm2, fill=(168, 22, 24))
st_im.save(os.path.join(TEX, "motto_stone.jpg"), quality=90)
save_rgb(height_to_normal(strata * 0.65 + sn * 0.35, 3.8), "motto_stone_normal.png")

# 10d. Zhuimeng Student Apartment sign
zm = Image.new("RGB", (1024, 256), (132, 42, 34))
zd = ImageDraw.Draw(zm)
zd.line([(122, 56), (122, 198)], fill=(246, 242, 236), width=8)
zd.text((148, 56), "追梦学生公寓", font=load_font(SANS_B, 118), fill=(248, 244, 238))
zd.text((152, 188), "ZHUIMENG STUDENT APARTMENT", font=load_font(SANS_B, 30), fill=(238, 222, 214))
zm.save(os.path.join(TEX, "zhuimeng_sign.jpg"), quality=90)

# 10e. Cuiwei Park entrance wall ("PARK 翠微公园")
cw_im = Image.new("RGB", (1280, 256), (206, 186, 162))
cd = ImageDraw.Draw(cw_im)
for y_row in range(0, 256, 42):
    cd.line([(0, y_row), (1280, y_row)], fill=(172, 152, 130), width=3)
cd.text((70, 56), "PARK", font=load_font(SANS_B, 142), fill=(250, 248, 244))
cd.text((540, 126), "翠微公园", font=load_font(SERIF_B, 72), fill=(238, 236, 230))
cw_im.save(os.path.join(TEX, "cuiwei_wall.jpg"), quality=90)

# 10f. Bark texture
n_b = tileable_fbm(512, (4, 12, 32, 64), (0.3, 0.3, 0.25, 0.15), seed=97)
yy_b, xx_b = np.mgrid[0:512, 0:512]
furrows = 0.5 + 0.5 * np.sin((xx_b / 5.5) + n_b * 7.5)
bk = np.stack([
    np.clip(0.28 + (furrows - 0.5) * 0.13 + (n_b - 0.5) * 0.08, 0.14, 0.44),
    np.clip(0.23 + (furrows - 0.5) * 0.11 + (n_b - 0.5) * 0.06, 0.11, 0.36),
    np.clip(0.18 + (furrows - 0.5) * 0.09 + (n_b - 0.5) * 0.05, 0.08, 0.28),
], axis=-1)
save_rgb(bk * 255, "bark_albedo.jpg")

# 11. Alpha-cutout realistic botanical leaf cluster cards (NO lollipop spheres!)
def make_leaf_card(filename, palette, leaf_count=110, style="camphor", seed=101):
    rng = np.random.default_rng(seed)
    L = 512
    im = Image.new("RGBA", (L, L), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    # Draw fine twigs radiating from bottom-center / center
    cx, cy = L * 0.5, L * 0.55
    for _ in range(9):
        ang = rng.uniform(-math.pi * 0.9, -math.pi * 0.1) if style == "willow" else rng.uniform(0, 2 * math.pi)
        ln = rng.uniform(90, 195)
        x2, y2 = cx + math.cos(ang) * ln, cy + math.sin(ang) * ln
        dr.line([(cx, cy), (x2, y2)], fill=(78, 62, 44, 235), width=int(rng.integers(3, 6)))
    # Draw dense overlapping pointed leaves with natural shade gradient
    for _ in range(leaf_count):
        if style == "willow":
            rx = rng.uniform(80, 432)
            ry = rng.uniform(40, 470)
            dist = abs(rx - 256) / 180.0
            if dist > 0.95: continue
            ang = math.pi * 0.5 + rng.uniform(-0.28, 0.28)
            lw = rng.uniform(16, 26)
            ll = rng.uniform(42, 68)
        else:
            r = math.sqrt(rng.random()) * 212
            th = rng.uniform(0, 2 * math.pi)
            rx = 256 + math.cos(th) * r * rng.uniform(0.82, 1.05)
            ry = 256 + math.sin(th) * r * rng.uniform(0.78, 1.02)
            ang = th + rng.uniform(-0.9, 0.9)
            lw = rng.uniform(22, 40) if style != "ginkgo" else rng.uniform(26, 44)
            ll = rng.uniform(34, 62) if style != "ginkgo" else rng.uniform(28, 42)
        col = palette[int(rng.integers(0, len(palette)))]
        # Ambient darkening toward center-bottom for volumetric self-shadowing
        shade = 0.72 + 0.34 * ((1.0 - ry / L) * 0.7 + 0.3 * (math.hypot(rx - 256, ry - 256) / 220.0))
        shade = max(0.58, min(1.18, shade))
        c = (int(min(255, col[0] * shade)), int(min(255, col[1] * shade)), int(min(255, col[2] * shade)), 255)
        cos_a, sin_a = math.cos(ang), math.sin(ang)
        if style == "ginkgo":
            # Fan-shaped leaf
            pts = [
                (rx - cos_a * ll * 0.5, ry - sin_a * ll * 0.5),
                (rx + cos_a * ll * 0.45 - sin_a * lw * 0.58, ry + sin_a * ll * 0.45 + cos_a * lw * 0.58),
                (rx + cos_a * ll * 0.60, ry + sin_a * ll * 0.60),
                (rx + cos_a * ll * 0.45 + sin_a * lw * 0.58, ry + sin_a * ll * 0.45 - cos_a * lw * 0.58),
            ]
        else:
            # Almond / lanceolate leaf
            pts = [
                (rx - cos_a * ll * 0.52, ry - sin_a * ll * 0.52),
                (rx - sin_a * lw * 0.5, ry + cos_a * lw * 0.5),
                (rx + cos_a * ll * 0.52, ry + sin_a * ll * 0.52),
                (rx + sin_a * lw * 0.5, ry - cos_a * lw * 0.5),
            ]
        dr.polygon(pts, fill=c)
        # Subtle midrib vein
        vein = (min(255, c[0] + 22), min(255, c[1] + 28), min(255, c[2] + 10), 210)
        dr.line([pts[0], pts[2]], fill=vein, width=1)
    im.save(os.path.join(TEX, filename), optimize=True)

make_leaf_card("leaf_camphor.png", [(56, 108, 42), (72, 128, 46), (48, 92, 36), (86, 140, 52), (62, 114, 38)], leaf_count=140, style="camphor", seed=101)
make_leaf_card("leaf_ginkgo.png", [(198, 174, 46), (218, 192, 54), (178, 152, 38), (228, 206, 68), (156, 144, 48)], leaf_count=125, style="ginkgo", seed=107)
make_leaf_card("leaf_willow.png", [(94, 148, 52), (112, 166, 60), (76, 128, 46), (124, 172, 68)], leaf_count=145, style="willow", seed=113)
make_leaf_card("leaf_shrub.png", [(64, 118, 44), (82, 134, 48), (48, 96, 36), (186, 62, 86), (168, 42, 74)], leaf_count=115, style="camphor", seed=127)

# 12. Subtle radial sky cloud puffs for overhead realism
n_cl = tileable_fbm(512, (2, 4, 8, 16, 32), (0.38, 0.28, 0.18, 0.10, 0.06), seed=131)
cl = np.clip((n_cl - 0.44) * 2.2, 0.0, 1.0)
Image.fromarray((np.stack([np.ones_like(cl), np.ones_like(cl), np.ones_like(cl), cl], axis=-1) * 255).astype(np.uint8), "RGBA").save(
    os.path.join(TEX, "clouds.png"), optimize=True
)

# 13. Copy school emblem for UI header
if os.path.exists(EMBLEM):
    shutil.copy2(EMBLEM, os.path.join(PUB, "hutb-emblem.png"))

print("All PBR textures, signage, botanical foliage cards, and satellite ground prepared cleanly!")
