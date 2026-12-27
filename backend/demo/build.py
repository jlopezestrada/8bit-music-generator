"""
Builds the public demo: the web player with the generator inside, so it needs no server.

Run it with "python -m demo.build" in the backend folder.
"""
import hashlib
import json
import re
import shutil
from importlib.util import find_spec
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from app.composer import MIN_SECONDS
from app.options import list_options

DEMO_DIR = Path(__file__).parent
BACKEND_DIR = DEMO_DIR.parent
SITE_DIR = DEMO_DIR / "site"
MAX_SECONDS = 180 # longer pieces need more memory than some phones have

# The Python packages that Pyodide does not get by itself. mido uses packaging.
PACKAGES = ["app", "mido", "packaging"]

def build(site: Path = SITE_DIR):
    """
    Write the files of the demo, replacing those of an earlier build.

    Args:
        site (Path): Folder for the files.
    """
    shutil.rmtree(site, ignore_errors=True)
    shutil.copytree(BACKEND_DIR / "web", site)
    for name in ("generator.js", "worker.js", "mp3.js"):
        shutil.copy(DEMO_DIR / name, site)
    options = list_options() | {"seconds": [MIN_SECONDS, MAX_SECONDS]}
    (site / "options.json").write_text(json.dumps(options))

    with ZipFile(site / "python.zip", "w", ZIP_DEFLATED) as archive:
        archive.write(DEMO_DIR / "browser.py", "demo/browser.py")
        for package in PACKAGES:
            folder = Path(find_spec(package).submodule_search_locations[0])
            for path in sorted(folder.rglob("*.py")):
                archive.write(path, Path(package) / path.relative_to(folder))

    _write_service_worker(site)

def _write_service_worker(site: Path):
    """
    Write the script that keeps the demo in the browser, with the list of its files. The game
    is not in the list because it is large, so only those who open it keep it.
    """
    paths = [path for path in sorted(site.rglob("*")) if path.is_file() and path.relative_to(site).parts[0] != "game"]
    version = hashlib.sha256()
    for path in paths:
        # The ZIP file has the time of each file inside, which changes in every copy of the code.
        version.update(path.read_bytes() if path.suffix != ".zip" else _contents(path))
    files = ["./", *(path.relative_to(site).as_posix() for path in paths)]
    script = (DEMO_DIR / "sw.js").read_text()
    for name, value in (("VERSION", version.hexdigest()[:12]), ("FILES", files)):
        script = re.sub(rf"^const {name} = .*;$", lambda _: f"const {name} = {json.dumps(value)};", script, count=1, flags=re.M)
    (site / "sw.js").write_text(script)

def _contents(path: Path) -> bytes:
    with ZipFile(path) as archive:
        return b"".join(archive.read(name) for name in archive.namelist())

if __name__ == "__main__":
    build()
    print(f"Saved to {SITE_DIR}")
