#!/usr/bin/env python3
"""
Look at the built pages the way a reader sees them, and make the link-preview pictures.

    python3 shots.py pages <slug|tab|home> <outdir>   full-page screenshots, desktop and phone
    python3 shots.py cover <slug>                     notes/<slug>/cover.png, 1200 x 630

Rules
 R1. Pages are served from the site folder, so paths behave as on GitHub Pages.
 R2. Fonts and the maths stylesheet come from node_modules, so no network is needed.
 R3. Stop with an error if a page logs a script error, has an image that did not load,
     or is wider than the screen.

Needs: pip install playwright, a Chrome or Chromium, and "npm install" in this folder.
"""
import functools, http.server, os, re, shutil, sys, threading
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
MODULES = os.path.join(HERE, "node_modules")
PORT = 8137
FONTS = [("Libre Caslon Text", "libre-caslon-text", (400, 700)), ("Source Sans 3", "source-sans-3", (400, 500, 600, 700))]


def font_css():
    css = ""
    for family, folder, weights in FONTS:
        for w in weights:
            for style in ("normal", "italic"):
                f = f"@fontsource/{folder}/files/{folder}-latin-{w}-{style}.woff2"
                if os.path.exists(os.path.join(MODULES, f)):
                    css += f"@font-face{{font-family:'{family}';font-weight:{w};font-style:{style};src:url(http://localhost:{PORT}/notes-build/node_modules/{f})}}"
    return css


def route(r):                                                                       # R2
    url, cors = r.request.url, {"Access-Control-Allow-Origin": "*"}
    if "fonts.googleapis.com" in url:
        return r.fulfill(body=font_css(), content_type="text/css", headers=cors)
    m = re.search(r"/KaTeX/[\d.]+/(.*)", url)
    if m:
        return r.fulfill(path=os.path.join(MODULES, "katex/dist", m.group(1)), headers=cors,
                         content_type="text/css" if url.endswith("css") else "font/woff2")
    return r.continue_() if url.startswith(("http://localhost", "data:")) else r.abort()


def serve():                                                                        # R1
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    server = http.server.ThreadingHTTPServer(("localhost", PORT), functools.partial(Quiet, directory=SITE))
    threading.Thread(target=server.serve_forever, daemon=True).start()


def open_page(browser, path, width, height=900):
    page = browser.new_page(viewport={"width": width, "height": height})
    page.route("**/*", route)
    page.errors = []
    page.on("pageerror", lambda e: page.errors.append(str(e)))
    page.goto(f"http://localhost:{PORT}/{path}", wait_until="load")
    page.evaluate("document.querySelectorAll('img').forEach(i => i.loading = 'eager')")
    page.wait_for_timeout(900)
    return page


def check(page, name, width):                                                       # R3
    broken = page.evaluate("[...document.images].filter(i => i.id !== 'zoom-img' && i.offsetParent && !i.naturalWidth).map(i => i.src)")
    wide = page.evaluate("document.documentElement.scrollWidth")
    problems = page.errors + [f"image not loaded: {b}" for b in broken] + ([f"page is {wide}px wide on a {width}px screen"] if wide > width else [])
    if problems:
        sys.exit(f"{name} at {width}px: " + "; ".join(problems))


def main():
    if len(sys.argv) < 3 or sys.argv[1] not in ("pages", "cover"):
        sys.exit(__doc__)
    mode, what = sys.argv[1:3]
    serve()
    with sync_playwright() as p:
        exe = next((x for x in map(shutil.which, ("google-chrome", "chromium", "chrome")) if x), None)
        browser = p.chromium.launch(executable_path=exe, args=["--no-sandbox"])
        if mode == "cover":
            page = open_page(browser, "notes/", 1200, 630)
            src = open(os.path.join(SITE, "notes", what, "source/post.md"), encoding="utf8").read()
            title, source = (re.search(rf'^{k}: "(.*)"$', src, re.M).group(1) for k in ("card_title", "card_source"))
            card = os.popen(f"cd '{HERE}' && node -e \"import('../notes/{what}/source/drawings.mjs').then(m=>process.stdout.write(m.default.card()))\"").read()
            page.set_content(f"""<style>{font_css()}
              *{{box-sizing:border-box}}body{{margin:0;width:1200px;height:630px;background:#faf7f2;display:grid;grid-template-columns:1fr 1.05fr;gap:56px;align-items:center;padding:0 64px;font-family:'Source Sans 3'}}
              h1{{font:400 56px/1.14 'Libre Caslon Text';letter-spacing:-.015em;color:#2a2320;margin:0 0 22px;text-wrap:balance}}p{{font-size:25px;line-height:1.4;color:#6f645c;margin:0}}
              p+p{{color:#7a1f1f;font-weight:600;margin-top:34px}}svg{{width:100%;height:auto}}</style>
              <div><h1>{title}</h1><p>{source}</p><p>Paper notes by Chen Zhang</p></div>{card}""", wait_until="load")
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(SITE, "notes", what, "cover.png"))
        else:
            out = sys.argv[3]
            os.makedirs(out, exist_ok=True)
            path = {"home": "index.html", "tab": "notes/"}.get(what, f"notes/{what}/")
            for width, step in ((1100, 3000), (390, 4600)):
                page = open_page(browser, path, width)
                check(page, what, width)
                height = page.evaluate("document.documentElement.scrollHeight")
                page.add_style_tag(content=".topbar{position:static!important}")
                for i, y in enumerate(range(0, height, step)):
                    page.screenshot(path=os.path.join(out, f"{what}-{width}-{i:02d}.jpg"), type="jpeg", quality=80, full_page=True,
                                    clip={"x": 0, "y": y, "width": width, "height": min(step, height - y)})
                print(f"{what} at {width}px: {height}px tall, no problems")
        browser.close()


if __name__ == "__main__":
    main()
