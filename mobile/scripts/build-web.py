#!/usr/bin/env python3
"""
Builds the NovaPlay website: the app exported for the web, with a phone frame around it on computers and an
install manifest, written into backend/public so the server's Vercel project serves it at its root
(admin.html, chat.html, download/ and the rest of backend/public stay as they are).

  python3 mobile/scripts/build-web.py

Needs Node + the app's npm packages (npm ci in mobile/). The API is the live server: the app's API_BASE_URL.
"""
import json, os, re, shutil, subprocess, sys
from pathlib import Path
from PIL import Image

MOBILE = Path(__file__).resolve().parent.parent
PUBLIC = MOBILE.parent / "backend" / "public"
TMP = Path("/tmp/novaplay-web-export")
THEME = "#170709"

# What this script owns in backend/public (replaced on every build).
OWNED = ["_expo", "assets", "web-icons", "index.html", "manifest.webmanifest", "favicon.ico", "metadata.json"]

def run(*cmd, cwd=MOBILE):
    print("==>", " ".join(cmd))
    subprocess.run(cmd, cwd=cwd, check=True)

shutil.rmtree(TMP, ignore_errors=True)
# --clear: a bundler cache from an earlier build would keep an old app version (expo-constants is cached with it) in the website.
run("npx", "expo", "export", "-p", "web", "--output-dir", str(TMP), "--clear")

# Vercel leaves every folder named node_modules out of a deployment, and the export puts the icon font and the
# navigation icons under assets/node_modules/: move them to assets/vendor/ and point the bundle there.
nm = TMP / "assets" / "node_modules"
if nm.exists():
    nm.rename(TMP / "assets" / "vendor")
    for js in (TMP / "_expo").rglob("*.js"):
        text = js.read_text()
        if "assets/node_modules/" in text:
            js.write_text(text.replace("assets/node_modules/", "assets/vendor/"))
assert not any("node_modules" in str(f) for f in TMP.rglob("*")), "a node_modules path is left in the export"
assert not any("assets/node_modules" in js.read_text() for js in (TMP / "_expo").rglob("*.js"))

# Icons for the install prompt and the home screen.
icons = TMP / "web-icons"
icons.mkdir()
src = Image.open(MOBILE / "assets" / "icon.png").convert("RGBA")
for size in (192, 512):
    src.resize((size, size), Image.LANCZOS).save(icons / f"icon-{size}.png")
src.resize((180, 180), Image.LANCZOS).save(icons / "apple-touch-icon.png")
# Maskable: full-bleed, the logo inside the safe zone (made by scripts/brand/make-logo-assets.py).
Image.open(MOBILE / "assets" / "brand" / "icon-maskable-512.png").convert("RGBA").save(icons / "icon-maskable-512.png")

(TMP / "manifest.webmanifest").write_text(json.dumps({
    "name": "NovaPlay", "short_name": "NovaPlay", "description": "NovaPlay games in your browser",
    "start_url": "/", "scope": "/", "display": "standalone", "orientation": "any",
    "background_color": THEME, "theme_color": THEME,
    "icons": [
        {"src": "/web-icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "/web-icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "/web-icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
}, indent=2))

# The page: the app's own index.html, plus
#  - on a computer (wide window, top page): the phone frame (web-shell.html) replaces the page, and the app
#    runs inside it (the frame's page is this same index.html, opened inside the iframe, where it is not "top");
#  - on a phone: the app runs full screen, with phone-friendly meta tags and no scrollbars or text selection;
#  - the loading screen (web-boot.html), up at once while the app's code downloads: its style in the head, the screen
#    just before the app's root element. Its pictures are the app's own (the same files the app's loading screen shows).
html = (TMP / "index.html").read_text()
app_version = json.loads((MOBILE / "app.json").read_text())["expo"]["version"]
boot = (MOBILE / "scripts" / "web-boot.html").read_text().replace("__VERSION__", app_version)
for name in ["scene", "top", "top2", "smoke", "logo", *(f"col{i}" for i in range(8))]:
    stem = name.replace("col", "col-")
    found = sorted(p for p in (TMP / "assets").rglob("bootwall/*.webp") if p.name.split(".")[0] == stem)
    assert len(found) == 1, f"the loading screen's picture {stem} should be in the export once: {found}"
    boot = boot.replace(f"__{name.upper()}__", "/" + found[0].relative_to(TMP).as_posix())
assert not re.search(r"__[A-Z0-9]+__", boot)
boot_head, boot_body = boot.split("<!--BODY-->")
boot_head = re.sub(r"<!--.*?-->", "", boot_head, flags=re.S).strip()
shell = (MOBILE / "scripts" / "web-shell.html").read_text()
shell_js = json.dumps(shell).replace("</", "<\\/")
head_extra = f"""
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-content" />
    <meta name="theme-color" content="{THEME}" />
    <meta name="description" content="NovaPlay: all your favourite games in one place." />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="NovaPlay" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="/web-icons/apple-touch-icon.png" />
    <style>
      html, body {{ background: {THEME}; overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }}
      body {{ height: 100dvh; -webkit-user-select: none; user-select: none; touch-action: manipulation; }}
      input, textarea {{ -webkit-user-select: text; user-select: text; }}
      /* No box around or line under a box being typed in (the browser's focus ring); the app draws its own. */
      input, textarea, select {{ outline: none !important; box-shadow: none !important; caret-color: #F0B93D; }}
      input:focus, textarea:focus {{ outline: none !important; box-shadow: none !important; }}
      /* Chrome's saved-password colouring would turn the box blue/yellow. */
      input:-webkit-autofill, input:-webkit-autofill:focus {{ -webkit-text-fill-color: #FFFFFF; -webkit-box-shadow: 0 0 0 1000px #2A0F14 inset !important; transition: background-color 9999s; }}
      input::-ms-reveal, input::-ms-clear {{ display: none; }}
      * {{ scrollbar-width: none; }}
      *::-webkit-scrollbar {{ display: none; }}
    </style>
    <script>
      (function () {{
        // A computer (wide window, not already inside the phone frame): show the page with the phone frame.
        if (window.self !== window.top || window.innerWidth <= 700 || /[?&]plain=1/.test(location.search)) return;
        document.open();
        document.write({shell_js});
        document.close();
      }})();
    </script>
    {boot_head}
"""
# The app's bundle is loaded by a script of ours instead of a plain <script defer>: the phone frame's page must
# not start the app itself (the frame's iframe does).
bundle = re.search(r'<script src="(/_expo/static/js/web/[^"]+)" defer></script>', html)
assert bundle, "the app bundle tag was not found in index.html"
loader = (
    "<script>(function(){"
    "if(window.self===window.top&&window.innerWidth>700&&!/[?&]plain=1/.test(location.search))return;"
    f"var s=document.createElement('script');s.src='{bundle.group(1)}';s.defer=true;"
    # the code could not be downloaded: the loading screen says so, with a reload button
    "s.onerror=function(){var b=window.__novaBoot;if(b)b.fail();};"
    "document.body.appendChild(s);"
    "})();</script>"
)
html = html.replace(bundle.group(0), loader, 1)
html = re.sub(r'<meta name="viewport"[^>]*/>', "", html)
html = html.replace("<title>NovaPlay</title>", "<title>NovaPlay</title>" + head_extra, 1)
assert html.count('<div id="root"></div>') == 1
html = html.replace('<div id="root"></div>', boot_body.strip() + '\n    <div id="root"></div>', 1)
assert "web-shell" not in html and "phone frame" in html and html.count('id="np-boot"') == 1
(TMP / "index.html").write_text(html)

# Into backend/public.
for name in OWNED:
    target = PUBLIC / name
    if target.is_dir():
        shutil.rmtree(target)
    elif target.exists():
        target.unlink()
for entry in TMP.iterdir():
    if entry.name == "metadata.json":
        continue
    dest = PUBLIC / entry.name
    if entry.is_dir():
        shutil.copytree(entry, dest)
    else:
        shutil.copy2(entry, dest)
size = sum(f.stat().st_size for n in OWNED if (PUBLIC / n).exists() for f in ([PUBLIC / n] if (PUBLIC / n).is_file() else (PUBLIC / n).rglob("*")) if f.is_file())
print(f"==> Website written to {PUBLIC} ({size / 1e6:.1f} MB)")
