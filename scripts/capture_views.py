import http.server
import json
import os
import socketserver
import threading
from playwright.sync_api import sync_playwright

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(PROJ, "dist")
OUT = os.path.join(PROJ, "renders", os.environ.get("RENDER_TAG", "v6"))
os.makedirs(OUT, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST, **kwargs)

    def log_message(self, format, *args):
        pass


class QuietServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = 64


def start_server():
    httpd = QuietServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


SHOTS = [
    ("00_avenue_wet_sunset", "avenue", "sunset", None),
    ("01_overview_sunset", "overview", "sunset", None),
    ("02_overview_day", "overview", "day", None),
    ("03_west_gate_sunset", "west_gate", "sunset", None),
    ("04_west_gate_day", "west_gate", "day", None),
    ("05_library_pond_day", "library", "day", None),
    ("06_library_sunset", "library", "sunset", None),
    ("07_zhuiguang_day", "zhuiguang", "day", None),
    ("08_xiangyang_14f_day", "xiangyang", "day", None),
    ("09_qiushi_plaza_day", None, "day", ([-58, 42, 118], [16, 2, 72])),
    ("10_jinshuo_bridge_sunset", "jinshuo", "sunset", None),
    ("11_jinshuo_bridge_day", "jinshuo", "day", None),
    ("12_tennis_airdome_day", "air_dome", "day", None),
    ("13_track_day", "track", "day", None),
    ("14_zhuimeng_day", "zhuimeng", "day", None),
    ("15_interchange_day", "interchange", "day", None),
    ("16_topdown_sat_2026", None, "day", ([3.4, 1120, 126.7], [3.4, 0, 126.6])),
    ("17_library_night", "library", "night", None),
]


def main():
    httpd, port = start_server()
    url = f"http://127.0.0.1:{port}/index.html"
    errors = []
    report = {"shots": {}, "walkTest": {}, "stats": {}, "errors": []}

    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="chrome",
            headless=True,
            args=[
                "--use-gl=angle",
                "--use-angle=d3d11",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--enable-unsafe-swiftshader",
            ],
        )
        ctx = browser.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)

        page.goto(url, wait_until="load", timeout=60000)
        page.wait_for_function("() => window.__CAMPUS__ && window.__CAMPUS__.ready === true", timeout=60000)
        page.wait_for_timeout(1600)

        for name, preset, mood, custom in SHOTS:
            page.evaluate("(m) => window.__CAMPUS__.setMood(m)", mood)
            page.wait_for_timeout(200)
            if preset:
                page.evaluate("(id) => window.__CAMPUS__.setPreset(id)", preset)
            else:
                page.evaluate("() => { const c = document.querySelector('.place-card'); if (c) c.hidden = true; document.querySelectorAll('.hud-presets button').forEach(b => b.classList.remove('active')); }")
                pos, tgt = custom
                page.evaluate("([p,t]) => window.__CAMPUS__.setPose(p, t)", [pos, tgt])
            hide = name in ("16_topdown_sat_2026", "00_avenue_wet_sunset")
            page.evaluate("(h) => window.__CAMPUS__.hideUi(h)", hide)
            page.wait_for_timeout(450)
            page.screenshot(path=os.path.join(OUT, f"{name}.png"))
            st = page.evaluate("() => window.__CAMPUS__.getStats()")
            report["shots"][name] = st
            print(f"Captured {name}.png => calls={st['drawCalls']} tris={st['triangles']} fps={st['fps']}")

        # First-person walk + collision test
        page.evaluate("() => { window.__CAMPUS__.hideUi(false); window.__CAMPUS__.setMood('sunset'); window.__CAMPUS__.setPreset('avenue'); window.__CAMPUS__.setMode('walk'); }")
        p0 = page.evaluate("() => window.__CAMPUS__.walkStep(0, 0)")
        p1 = page.evaluate("() => window.__CAMPUS__.walkStep(10, 0)")
        p2 = page.evaluate("() => window.__CAMPUS__.walkStep(10, 3)")
        col = page.evaluate("() => window.__CAMPUS__.testCollision()")
        page.wait_for_timeout(350)
        page.screenshot(path=os.path.join(OUT, "18_walk_fpv.png"))
        report["walkTest"] = {"start": p0, "afterFwd": p1, "afterStrafe": p2, "collision": col}
        print("Walk test:", report["walkTest"])

        # Motion delta verification (wind sway + water ripples + drifting clouds + live traffic)
        page.evaluate("() => { window.__CAMPUS__.setMode('orbit'); window.__CAMPUS__.setPreset('west_gate'); window.__CAMPUS__.setMood('sunset'); }")
        page.wait_for_timeout(200)
        f0 = os.path.join(OUT, "20_motion_t0.png")
        f1 = os.path.join(OUT, "21_motion_t1.png")
        page.screenshot(path=f0)
        page.wait_for_timeout(1400)
        page.screenshot(path=f1)
        try:
            import numpy as np
            from PIL import Image
            a0 = np.array(Image.open(f0), dtype=np.float32)
            a1 = np.array(Image.open(f1), dtype=np.float32)
            diff = float(np.abs(a1 - a0).mean())
            changed_pct = float((np.abs(a1 - a0).max(axis=-1) > 4.0).mean() * 100.0)
            report["motionCheck"] = {"meanAbsDiff": round(diff, 4), "changedPixelsPct": round(changed_pct, 3)}
            print("Motion check:", report["motionCheck"])
        except Exception as exc:
            report["motionCheck"] = {"error": str(exc)}

        # Mobile 390px + emblem check
        emblem_ok = page.evaluate("() => { const img = document.querySelector('.hud-brand img'); return !!(img && img.complete && img.naturalWidth > 0); }")
        report["emblemLoaded"] = emblem_ok
        page.set_viewport_size({"width": 390, "height": 844})
        page.evaluate("() => { window.__CAMPUS__.setMode('orbit'); window.__CAMPUS__.setPreset('library'); window.__CAMPUS__.setMood('sunset'); }")
        page.wait_for_timeout(450)
        page.screenshot(path=os.path.join(OUT, "19_mobile_390.png"))
        report["shots"]["19_mobile_390"] = page.evaluate("() => window.__CAMPUS__.getStats()")
        report["stats"] = report["shots"]["19_mobile_390"]
        report["errors"] = errors
        ctx.close()
        browser.close()

    httpd.shutdown()
    with open(os.path.join(OUT, "report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"DONE tag={os.path.basename(OUT)} errors={len(errors)}")
    for e in errors[:10]:
        print("  ERR:", e)


if __name__ == "__main__":
    main()
