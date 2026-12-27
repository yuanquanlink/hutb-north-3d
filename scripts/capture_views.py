import http.server
import json
import os
import socketserver
import threading
import time
from playwright.sync_api import sync_playwright

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(PROJ, "dist")
OUT = os.path.join(PROJ, "renders", os.environ.get("RENDER_TAG", "v1"))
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
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


SHOTS = [
    ("01_overview_day", "overview", "day", None),
    ("02_aerial_match_day", "aerial_match", "day", None),
    ("03_west_gate_day", "west_gate", "day", None),
    ("04_library_pond_day", "library", "day", None),
    ("05_zhuiguang_day", "zhuiguang", "day", None),
    ("06_jinshuo_bridge_day", "jinshuo", "day", None),
    ("07_track_day", "track", "day", None),
    ("08_zhuimeng_day", "zhuimeng", "day", None),
    ("09_interchange_day", "interchange", "day", None),
    ("10_topdown_sat_check", None, "day", ([128.9, 980, 132.1], [128.9, 0, 132.0])),
    ("11_overview_sunset", "overview", "sunset", None),
    ("12_library_night", "library", "night", None),
]


def main():
    httpd, port = start_server()
    url = f"http://127.0.0.1:{port}/index.html"
    errors = []
    report = {"shots": {}, "walkTest": {}, "stats": {}, "errors": []}

    with sync_playwright() as p:
        # 优先使用系统 Chrome 硬件/ANGLE WebGL2 渲染（RTX 5060），若无则自动回退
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

        page.goto(url, wait_until="load", timeout=45000)
        page.wait_for_function("() => window.__CAMPUS__ && window.__CAMPUS__.ready === true", timeout=30000)
        page.wait_for_timeout(1400)

        for name, preset, mood, custom in SHOTS:
            page.evaluate("(m) => window.__CAMPUS__.setMood(m)", mood)
            page.wait_for_timeout(200)
            if preset:
                page.evaluate("(id) => window.__CAMPUS__.setPreset(id)", preset)
            else:
                pos, tgt = custom
                page.evaluate("([p,t]) => window.__CAMPUS__.setPose(p, t)", [pos, tgt])
            # 隐藏 UI 仅用于 topdown 对照图
            page.evaluate("(h) => window.__CAMPUS__.hideUi(h)", name == "10_topdown_sat_check")
            page.wait_for_timeout(450)
            fp = os.path.join(OUT, f"{name}.png")
            page.screenshot(path=fp)
            st = page.evaluate("() => window.__CAMPUS__.getStats()")
            report["shots"][name] = st
            print(f"Captured {name}.png => calls={st['drawCalls']} tris={st['triangles']} fps={st['fps']}")

        # 实测第一人称漫游与碰撞边界
        page.evaluate("() => { window.__CAMPUS__.hideUi(false); window.__CAMPUS__.setMood('day'); window.__CAMPUS__.setMode('walk'); }")
        p0 = page.evaluate("() => window.__CAMPUS__.walkStep(0, 0)")
        p1 = page.evaluate("() => window.__CAMPUS__.walkStep(12, 0)")
        p2 = page.evaluate("() => window.__CAMPUS__.walkStep(12, 4)")
        col = page.evaluate("() => window.__CAMPUS__.testCollision()")
        page.wait_for_timeout(350)
        page.screenshot(path=os.path.join(OUT, "13_walk_fpv.png"))
        report["walkTest"] = {"start": p0, "afterFwd": p1, "afterStrafe": p2, "collision": col}
        print("Walk test:", report["walkTest"])

        # 动态帧间验证（在西大门视角同时验证车流、流云与水波连续运动）
        page.evaluate("() => { window.__CAMPUS__.setMode('orbit'); window.__CAMPUS__.setPreset('west_gate'); }")
        page.wait_for_timeout(200)
        f0 = os.path.join(OUT, "15_motion_t0.png")
        f1 = os.path.join(OUT, "16_motion_t1.png")
        page.screenshot(path=f0)
        page.wait_for_timeout(1600)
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

        # 移动端 390px 界面适配 + 校徽加载校验
        emblem_ok = page.evaluate("() => { const img = document.querySelector('.hud-brand img'); return !!(img && img.complete && img.naturalWidth > 0); }")
        report["emblemLoaded"] = emblem_ok
        page.set_viewport_size({"width": 390, "height": 844})
        page.evaluate("() => { window.__CAMPUS__.setMode('orbit'); window.__CAMPUS__.setPreset('library'); }")
        page.wait_for_timeout(450)
        page.screenshot(path=os.path.join(OUT, "14_mobile_390.png"))
        report["shots"]["14_mobile_390"] = page.evaluate("() => window.__CAMPUS__.getStats()")

        report["stats"] = page.evaluate("() => window.__CAMPUS__.getStats()")
        report["errors"] = errors
        ctx.close()
        browser.close()

    httpd.shutdown()
    with open(os.path.join(OUT, "report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"DONE tag={os.path.basename(OUT)} errors={len(errors)}")
    if errors:
        for e in errors[:10]:
            print("  ERR:", e)


if __name__ == "__main__":
    main()
