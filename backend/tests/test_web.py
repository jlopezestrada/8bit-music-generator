import json
import re
import struct
from pathlib import Path

import pytest

WEB_DIR = Path(__file__).parent.parent / "web"
PAGES = sorted(path.name for path in WEB_DIR.glob("*.html"))

@pytest.mark.parametrize("page", PAGES)
def test_links_of_the_pages(page):
    """
    Test that every file and page that a page links to exists.
    """
    text = (WEB_DIR / page).read_text()
    links = re.findall(r'(?:href|src)="([^"#:]+)"', text)
    assert "manifest.webmanifest" in links and "style.css" in links
    for link in links:
        assert (WEB_DIR / link).exists() or link == "docs", link

def test_app_icons():
    """
    Test that the icons of the app have the size that its manifest says.
    """
    manifest = json.loads((WEB_DIR / "manifest.webmanifest").read_text())
    for icon in manifest["icons"]:
        header = (WEB_DIR / icon["src"]).read_bytes()[:24]
        assert "x".join(map(str, struct.unpack(">2I", header[16:]))) == icon["sizes"]
    for page in (manifest["start_url"], *(shortcut["url"] for shortcut in manifest["shortcuts"])):
        assert page in PAGES
