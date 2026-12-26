"""Build a portable HTML and a classroom ZIP, then verify the exact bytes."""
from hashlib import sha256
from pathlib import Path
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
HTML = DIST / "Recess-Island.html"
ZIP = DIST / "Recess-Island-offline.zip"

subprocess.run(["node", "tools/build.cjs"], cwd=ROOT, check=True)
guide = (ROOT / "docs" / "START-HERE.txt").read_text(encoding="utf-8")
payload = {
    HTML.name: HTML.read_bytes(),
    "START-HERE.txt": guide.replace("\n", "\r\n").encode("utf-8-sig"),
}
with ZipFile(ZIP, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
    for filename, data in payload.items():
        archive.writestr(filename, data)
with ZipFile(ZIP) as archive:
    assert archive.testzip() is None
    assert archive.namelist() == list(payload)
    for filename, data in payload.items():
        assert archive.read(filename) == data
checks = "".join(f"{sha256(f.read_bytes()).hexdigest()}  {f.name}\n" for f in (HTML, ZIP))
(DIST / "SHA256SUMS.txt").write_bytes(checks.encode("ascii"))
print(checks, end="")
