"""Offline tests against file://, using a disposable Chromium browser profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
DRIVER = (ROOT / "tests" / "playthrough.js").read_text(encoding="utf-8")


def browser_checks(browser, entry):
    session = browser.new_context(offline=True, locale="zh-CN", has_touch=True,
                                  viewport={"width": 1366, "height": 768}, color_scheme="light")
    page = session.new_page()
    page.set_default_timeout(6500)
    errors, remote = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: remote.append(r.url) if r.url.startswith(("http:", "https:", "ws:", "wss:")) else None)
    page.goto(entry.as_uri())

    def button(action, value=None, prefix=""):
        option = f'[data-value="{value}"]' if value is not None else ""
        return page.locator(f'{prefix}[data-do="{action}"]{option}')

    def check_lobby():
        expect(page.locator(".card")).to_have_count(24)
        assert page.evaluate("Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.viewport_size

    check_lobby()
    expect(page.locator("footer")).to_contain_text("Gary_6Stones")
    assert page.evaluate("Object.keys(Island.games).length") == 24
    assert page.evaluate("Island.pref.sound") is False
    button("sound").click()
    assert page.evaluate("Island.pref.sound") is True
    button("sound").click()
    button("full").click()
    page.wait_for_selector(".ico-shrink")
    assert page.evaluate("!!document.fullscreenElement")
    button("full").click()
    page.wait_for_selector(".ico-full")
    assert not page.evaluate("!!document.fullscreenElement")
    button("category", "space").tap()
    expect(page.locator(".card")).to_have_count(6)
    expect(page.locator(".spatial-tag")).to_have_count(6)
    button("tiers").click()
    button("tier", "2").tap()
    expect(page.locator(".card-name")).to_have_text("积木侦探")
    button("tiers").click()
    button("tier", "0").tap()
    button("category", "duo").tap()
    expect(page.locator(".card")).to_have_count(11)
    button("tiers").click()
    button("tier", "3").tap()
    expect(page.locator(".card")).to_have_count(3)
    button("random").click()
    assert page.locator("#dialog-title").inner_text() in {"海风气垫球", "星港保龄球", "海岛高尔夫"}
    expect(button("mode", "2")).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Escape")
    button("tab", "home", "nav ").click()
    button("heart", "hockey").tap()
    button("theme").click()
    button("lang").click()
    button("settings").click()
    button("quality", 1).click()
    button("reduced").click()
    button("lowMenu").click()
    button("idle", 5).click()
    button("close").first.click()
    page.reload()
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    expect(page.locator("html")).to_have_attribute("lang", "en")
    expect(page.locator("footer")).to_contain_text("Gary_6Stones")
    expected = {"lang": "en", "sound": False, "theme": "dark", "quality": 1,
                "reduced": True, "lowMenu": True, "idle": 5, "hearts": ["hockey"]}
    assert page.evaluate("Island.pref") == expected
    assert page.evaluate("document.querySelector('.mast').getBoundingClientRect().bottom >= innerHeight - 2")
    button("tab", "hearts").click()
    expect(page.locator(".card")).to_have_count(1)
    button("heart", "hockey").click()
    expect(page.locator(".card")).to_have_count(0)
    button("tab", "home", "nav ").click()
    button("settings").click()
    button("quality", 0).click()
    button("idle", 0).click()
    button("lowMenu").click()
    button("reduced").click()
    button("appearance", "auto").click()
    button("close").first.click()
    expect(page.locator("html")).to_have_attribute("data-theme", "light")
    page.emulate_media(color_scheme="dark")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    page.emulate_media(color_scheme="light")
    expect(page.locator("html")).to_have_attribute("data-theme", "light")

    for lang in ["en", "zh-CN"]:
        if page.locator("html").get_attribute("lang") != lang:
            button("lang").click()
        for width, height in [(3840,2160), (1920,1080), (1366,768), (1280,720), (1024,768),
                              (960,600), (800,600), (768,1024), (390,844), (360,740)]:
            page.set_viewport_size({"width": width, "height": height})
            page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
            check_lobby()
            checks = page.evaluate("""() => {
                const $ = s => document.querySelector(s).getBoundingClientRect();
                const width = document.documentElement.clientWidth;
                const overflow = [...document.querySelectorAll('.launch,.card-content,.filters button,.mast button')]
                  .filter(e => e.scrollWidth > e.clientWidth + 2).map(e => e.textContent.trim());
                return { ratio: $('.shelf').width / width, overflow,
                    nav: $('.mast').bottom <= $('.banner').top,
                    aligned: [...document.querySelectorAll('.card')].every(e => e.getBoundingClientRect().right <= width + 1) };
            }""")
            assert .79 < checks["ratio"] <= 1 and checks["nav"] and checks["aligned"] and not checks["overflow"], (lang, width, checks)
    page.set_viewport_size({"width": 3840, "height": 2160})
    page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    assert page.evaluate("""() => {
      Island.launch(Island.game('math'), 2, 2);
      const lanes = Array.from(document.querySelectorAll('.lane'));
      for (const sum of document.querySelectorAll('.sum')) {
        sum.classList.add('long');
        sum.textContent = '144 ÷ 12 + 19 = ?';
      }
      const fits = lanes.every(lane => lane.scrollWidth <= lane.clientWidth + 1);
      Island.round.stop();
      return fits;
    }"""), "4K expressions overlap"
    page.set_viewport_size({"width": 1280, "height": 720})

    # Physical input events via CDP, two persistent contacts on the same frame.
    touch = session.new_cdp_session(page)

    def dispatch(kind, points):
        touch.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})

    def begin(game_id, mode=1):
        button("pick", game_id).click()
        if mode == 2:
            button("mode", 2).tap()
        button("begin").tap()
        page.wait_for_selector(".countdown", state="hidden")
        assert page.evaluate("Island.round.active()")

    def leave():
        button("lobby", prefix="#play ").click()
        button("exit").tap()

    begin("math", 2)
    positions = page.evaluate("""() => Array.from(document.querySelectorAll('.lane'), (el, id) => {
        const [a,op,b] = el.querySelector('.sum').textContent.split(' ');
        const solution = op === '+' ? +a + +b : +a - +b;
        const r = [...el.querySelectorAll('.answer')].find(e => +e.textContent.slice(1) === solution).getBoundingClientRect();
        return { x:r.x+r.width/2, y:r.y+r.height/2, id:id+1 };
    })""")
    dispatch("touchStart", positions)
    dispatch("touchEnd", [])
    for side in [".hud-left", ".hud-right"]:
        expect(page.locator(side)).to_contain_text("10")
    page.keyboard.press("Escape")
    assert page.evaluate("Island.round.state()") == "paused"
    button("lobby", prefix="#layer ").click()
    button("cancelExit").click()
    button("resume").click()
    page.wait_for_selector(".countdown", state="hidden")
    leave()
    assert not page.evaluate("Island.book.recent.length")

    begin("hockey", 2)
    box = page.locator("canvas").bounding_box()

    def contacts(left, right):
        return [{"x": box["x"] + box["width"] * fraction,
                 "y": box["y"] + box["height"] * .3, "id": i+1}
                for i, fraction in enumerate([left, right])]

    dispatch("touchStart", contacts(.16, .84))
    dispatch("touchMove", contacts(.85, .15))
    page.wait_for_timeout(350)
    checks = page.evaluate("""() => {
      const el = document.querySelector('canvas'), ctx = el.getContext('2d');
      const rgb = x => Array.from(ctx.getImageData(el.width*x, el.height*.30, 1, 1).data);
      const left = rgb(.46), right = rgb(.54);
      return {left,right};
    }""")
    assert checks["left"][2] > checks["left"][0] and checks["right"][0] > checks["right"][2], checks
    dispatch("touchEnd", [])
    leave()
    begin("numbers", 2)
    first_numbers = page.evaluate("""() => Array.from(document.querySelectorAll('.rush-grid'), (grid, id) => {
        const el = Array.from(grid.children).find(b => b.textContent === '1');
        const r = el.getBoundingClientRect();
        return {x:r.x+r.width/2, y:r.y+r.height/2, id:id+1};
    })""")
    dispatch("touchStart", first_numbers)
    dispatch("touchEnd", [])
    expect(page.locator(".rush-num.found")).to_have_count(2)
    leave()
    begin("four", 2)
    for column in [0, 1, 0, 1, 0, 1]:
        page.locator(".reef-col").nth(column).tap()
    page.keyboard.press("1")
    expect(page.locator(".winning")).to_have_count(4)
    button("review").click()
    button("pause").click()
    button("exit").click()
    page.evaluate("localStorage.removeItem('recess-island:scores:1')")
    page.reload()
    begin("five", 2)
    squares = page.locator(".five .tile")
    for n in [0,13,1,14,2,15,3,16,4]:
        squares.nth(n).tap()
    expect(page.locator(".winning")).to_have_count(5)
    button("review").click()
    button("pause").click()
    button("again").click()
    page.keyboard.press("Space")
    expect(page.locator(".black")).to_have_count(1)
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    assert page.evaluate("Island.round.state()") == "paused"
    button("lobby", prefix="#layer ").click()
    button("exit").click()
    page.reload()
    one_round = page.evaluate("Island.book")
    assert one_round["recent"] == [{"key":"five.2.0", "a":1, "b":0}]
    button("tab", "scores").click()
    with TemporaryDirectory() as tmp:
        saved = Path(tmp) / "scores.json"
        with page.expect_download() as download:
            button("export").click()
        download.value.save_as(saved)
        assert json.loads(saved.read_text(encoding="utf8")) == one_round
        button("erase").click()
        button("close").first.click()
        assert page.evaluate("Island.book") == one_round
        button("erase").click()
        button("clear").click()
        expect(page.locator(".result-row")).to_have_count(0)
        page.locator("#import-file").set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b'{"version":1}'})
        expect(page.locator("#notice")).to_contain_text("无法读取")
        page.locator("#import-file").set_input_files(saved)
        button("restore").click()
        page.reload()
        assert page.evaluate("Island.book") == one_round
    # Simulate an inactivity timeout without using the teacher's keyboard.
    page.evaluate("""() => {
        Island.pref.idle = 3;
        Island.launch(Island.game('pairs'), 1, 0);
        const later = performance.now() + 181000;
        Object.defineProperty(performance, 'now', { value: () => later, configurable:true });
    }""")
    page.wait_for_selector("#play", state="hidden")
    page.evaluate("delete performance.now")
    assert page.evaluate("Island.book") == one_round
    page.evaluate("localStorage.clear()")
    page.reload()
    results = page.evaluate(DRIVER)
    assert results["combinations"] == 99
    assert len(results["completed"]) == 42
    assert len({r["key"].split(".")[0] for r in results["completed"]}) == 24
    page.reload()
    assert page.evaluate("Island.book.recent") == list(reversed(results["completed"]))
    button("tab", "scores").click()
    button("list", "recent").click()
    expect(page.locator(".result-row")).to_have_count(len(results["completed"]))
    button("lang").click()
    assert not page.evaluate(r"/[\u3400-\u9fff]/u.test(document.querySelector('.results').innerText)")
    # A damaged value arriving mid-round must survive until an explicit restore.
    page.evaluate("Island.launch(Island.game('four'), 2, 0)")
    page.evaluate("localStorage.setItem('recess-island:scores:1', '{broken')")
    for key in "1212121":
        page.keyboard.press(key)
    expect(page.locator("#layer .warning")).to_be_visible()
    assert page.evaluate("localStorage.getItem('recess-island:scores:1')") == "{broken"
    page.reload()
    expect(page.locator(".warning")).to_be_visible()
    assert page.evaluate("localStorage.getItem('recess-island:scores:1')") == "{broken"
    page.add_init_script("Object.defineProperty(window, 'localStorage', { get(){throw new Error('Storage blocked');} });")
    page.reload()
    expect(page.locator(".warning")).to_be_visible()
    begin("pairs")
    page.locator(".tile").first.tap()
    expect(page.locator(".flipped")).to_have_count(1)
    leave()
    assert not errors, errors
    assert not remote, remote
    session.close()
    print(entry.name, "OK · offline · 2 locales × 10 viewports · multi-touch · keyboard · storage ·",
          results["combinations"], "configurations ·", len(results["completed"]), "completed rounds")
    print(json.dumps(results["rates"], ensure_ascii=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", default=os.environ.get("BROWSER_EXE"))
    parser.add_argument("paths", nargs="*", default=["index.html", "dist/Recess-Island.html"])
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.browser, headless=True,
                                     args=["--disable-background-networking", "--disable-component-update"])
        print("Chromium", browser.version)
        try:
            for path in args.paths:
                browser_checks(browser, (ROOT / path).resolve())
        finally:
            browser.close()
