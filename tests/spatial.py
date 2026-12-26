"""Render the six spatial games offline, with and without WebGL, using temporary profiles."""
from pathlib import Path
from time import monotonic
import argparse
import os
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FLAGS = ["--disable-background-networking", "--disable-component-update"]
RENDER = """([id, quality, theme, mode]) => {
    const R = Island, original = R.scene;
    if (R.round) R.round.stop();
    R.pref.quality = quality; R.pref.theme = theme; R.render();
    let scene;
    // Observe the real camera during launch. No renderer or physics methods are mocked.
    R.scene = c => (scene = original(c));
    try { R.launch(R.game(id), mode, 2); }
    finally { R.scene = original; }
    const view = document.querySelector('.world'), overlay = document.querySelector('.game-canvas');
    const a = view.getBoundingClientRect(), b = overlay.getBoundingClientRect();
    const aligned = ['width','height','x','y'].every(k => Math.abs(a[k]-b[k]) <= 1);
    const w = view.width, h = view.height, cpu = view.dataset.renderer === 'software';
    function pixels() {
        if (cpu) return view.getContext('2d').getImageData(0,0,w,h).data;
        const gl = view.getContext('webgl'), p = new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
        if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL readback');
        return p;
    }
    R.round.redraw();
    const frame = pixels(), colors = new Set();
    let opaque = 0;
    for (let i = 0; i < frame.length; i += 116) if (frame[i+3]) {
        opaque++; colors.add((frame[i]<<16)+(frame[i+1]<<8)+frame[i+2]);
    }
    const sample = scene.project(.53,0,4.35);
    const hit = scene.ground(sample.x,sample.y);
    const error = hit && Math.hypot(hit.x-.53,hit.z-4.35);
    // Overlapping primitives must use depth, independent of submission order.
    let depth = true;
    for (const reverse of [false,true]) {
        scene.begin([0,0,-5],[0,0,0],52,'#050517');
        const near = () => scene.ball(0,0,0,.62,.62,.62,0x00ff00,12,1);
        const far = () => scene.box(0,0,2,5,4,.2,0xff0000,1);
        if (reverse) { near(); far(); } else { far(); near(); }
        scene.end();
        const p = pixels(), center = (Math.floor(h/2)*w+Math.floor(w/2))*4;
        depth = depth && p[center+1] > 245 && p[center] < 8;
    }
    R.round.redraw();
    return {aligned, w, h, cpu, colors:colors.size, coverage:opaque*116/frame.length, error, depth};
}"""


def wait(page, expression):
    # Poll on the test side. The packaged app intentionally forbids unsafe-eval.
    deadline = monotonic() + 15
    while not page.evaluate(expression):
        if monotonic() > deadline:
            raise AssertionError(expression)
        page.wait_for_timeout(70)


def check(pw, exe, entry, force_cpu):
    browser = pw.chromium.launch(executable_path=exe, headless=True,
                                 args=FLAGS + (["--disable-webgl"] if force_cpu else []))
    try:
        context = browser.new_context(offline=True, has_touch=True, locale="zh-CN",
                                      viewport={"width": 1280, "height": 720})
        page = context.new_page()
        errors, remote = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("request", lambda r: remote.append(r.url) if r.url.startswith(("http:", "https:", "ws:", "wss:")) else None)
        page.goto(entry.as_uri())
        games = page.evaluate("Island.catalog.filter(g => g.spatial).map(g => [g.id, g.duo ? 2 : 1])")
        assert len(games) == 6
        seen, count = set(), 0
        for quality, theme in [(1, "light"), (2, "dark"), (3, "light")]:
            for game, mode in games:
                result = page.evaluate(RENDER, [game, quality, theme, mode])
                assert result["aligned"] and result["depth"], (game, result)
                assert result["error"] is not None and result["error"] < 1e-7, (game, result)
                assert result["colors"] > 8 and result["coverage"] > .022, (game, result)
                if force_cpu:
                    assert result["cpu"], (game, result)
                if quality == 1:
                    assert result["w"] <= (520 if result["cpu"] else 800), (game, result)
                seen.add("CPU" if result["cpu"] else "WebGL")
                count += 1
        loss = False
        if "WebGL" in seen:
            page.evaluate("Island.launch(Island.game('marble'), 1, 0)")
            page.wait_for_selector(".world[data-renderer=webgl]")
            wait(page, "Island.round.active() && Island.round.time > .06")
            loss = page.evaluate("""() => {
                const gl = document.querySelector('.world').getContext('webgl');
                const ext = gl.getExtension('WEBGL_lose_context');
                if (!ext) return false;
                window.beforeLoss = Island.round.time; ext.loseContext(); return true;
            }""")
            if loss:
                page.wait_for_selector(".world[data-renderer=software]")
                wait(page, "Island.round.active() && Island.round.time > beforeLoss + .2")
                assert page.locator(".world").count() == 1
                assert not page.evaluate("Island.book.recent.length")
        # A cancelled shot or an interrupted drag must never turn into a roll.
        page.evaluate("Island.launch(Island.game('bowl'), 1, 0)")
        field = page.locator(".game-canvas").bounding_box()
        x, y = field["x"] + field["width"]*.5, field["y"] + field["height"]*.52
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x-36, y+19)
        page.keyboard.press("Escape")
        page.mouse.up()
        page.locator('[data-do="resume"]').click()
        wait(page, "Island.round.time > 2.2")
        assert page.locator(".hud-left").inner_text().startswith("0")
        # Single-contact touch input. Roll to the middle, checking the actual score.
        cdp = context.new_cdp_session(page)
        for name, points in [("touchStart", [{"x": x-80, "y": y, "id": 1}]),
                             ("touchMove", [{"x": x, "y": y, "id": 1}]), ("touchEnd", [])]:
            cdp.send("Input.dispatchTouchEvent", {"type": name, "touchPoints": points})
        wait(page, "parseInt(document.querySelector('.hud-left').textContent) > 0")
        page.evaluate("Island.round.stop()")
        assert page.locator(".world").count() == 0
        assert not remote and not errors, (remote, errors)
        print(entry.name, browser.version, "+".join(sorted(seen)), count, "renders OK",
              "· depth · projection · touch · pause · context loss", "OK" if loss else "n/a")
    finally:
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", default=os.environ.get("BROWSER_EXE"))
    parser.add_argument("path", nargs="?", default="dist/Recess-Island.html")
    args = parser.parse_args()
    with sync_playwright() as pw:
        for force_cpu in [False, True]:
            check(pw, args.browser, (ROOT / args.path).resolve(), force_cpu)
