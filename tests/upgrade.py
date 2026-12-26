"""Cold-start upgrade with a disposable, local file and test profile, never the user's browser."""
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
import argparse
import json
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def check(pw, browser, previous, current):
    with TemporaryDirectory() as d:
        folder = Path(d)
        path, backup = folder / "Recess-Island.html", folder / "backup.json"
        remote, errors = [], []

        def open_copy(file, fresh=False):
            copyfile(file, path)
            context = pw.chromium.launch_persistent_context(
                user_data_dir=folder / ("fresh" if fresh else "profile"), executable_path=browser,
                headless=True, offline=True, locale="zh-CN", color_scheme="light",
                viewport={"width": 1366, "height": 768}, accept_downloads=True,
                args=["--disable-background-networking", "--disable-component-update"])
            page = context.pages[0]
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("request", lambda r: remote.append(r.url) if r.url.startswith(("http:", "https:", "ws:", "wss:")) else None)
            page.goto(path.as_uri())
            return context, page

        context, page = open_copy(previous)
        expect(page.locator(".card")).to_have_count(12)
        page.locator('[data-do="heart"][data-value="pairs"]').click()
        page.locator('[data-do="theme"]').click()
        page.locator('[data-do="lang"]').click()
        prefs = page.evaluate("Island.pref")
        assert prefs["lang"] == "en" and prefs["theme"] == "dark" and prefs["hearts"] == ["pairs"]
        page.evaluate("Island.launch(Island.game('five'), 2, 0)")
        for i in [0, 13, 1, 14, 2, 15, 3, 16, 4]:
            page.locator(".five .tile").nth(i).click()
        old = page.evaluate("Island.book")
        assert old["recent"] == [{"key": "five.2.0", "a": 1, "b": 0}]
        page.locator('[data-do="exit"]').click()
        page.locator('[data-do="tab"][data-value="scores"]').click()
        with page.expect_download() as download:
            page.locator('[data-do="export"]').click()
        download.value.save_as(backup)
        assert json.loads(backup.read_text(encoding="utf-8")) == old
        context.close()

        context, page = open_copy(current)
        expect(page.locator(".card")).to_have_count(24)
        assert page.evaluate("Island.pref") == prefs
        assert page.evaluate("Island.book") == old
        page.evaluate("Island.launch(Island.game('four'), 2, 0)")
        for key in "1212121":
            page.keyboard.press(key)
        records = page.evaluate("Island.book")
        assert records["recent"] == [{"key": "four.2.0", "a": 1, "b": 0}, *old["recent"]]
        context.close()

        context, page = open_copy(current)
        assert page.evaluate("Island.book") == records
        assert page.evaluate("Island.pref") == prefs
        assert set(page.evaluate("Object.keys(localStorage)")) == {"recess-island:scores:1", "recess-island:preferences:1"}
        context.close()

        context, page = open_copy(current, fresh=True)
        assert not page.evaluate("Island.book.recent")
        page.locator('[data-do="tab"][data-value="scores"]').click()
        page.locator("#import-file").set_input_files(backup)
        page.locator('[data-do="restore"]').click()
        page.reload()
        assert page.evaluate("Island.book") == old
        assert not page.evaluate("Island.pref.hearts")
        assert not errors and not remote, (errors, remote)
        context.close()
        print("1.0 → 1.1 OK · cold-start preferences · old and new scores · backup import into clean profile")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", default=os.environ.get("BROWSER_EXE"))
    parser.add_argument("previous", type=Path, help="Original v1.0.0 HTML")
    parser.add_argument("current", nargs="?", type=Path, default=ROOT / "dist" / "Recess-Island.html")
    args = parser.parse_args()
    with sync_playwright() as pw:
        check(pw, args.browser, args.previous, args.current)
