"""
Builds the public demo: the web player with the generator inside, so it needs no server.

Run it with "python -m demo.build" in the backend folder.
"""
import json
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

if __name__ == "__main__":
    build()
    print(f"Saved to {SITE_DIR}")
