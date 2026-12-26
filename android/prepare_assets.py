"""Prepare local ChemFit assets; fail if the approved source structure changes."""
from pathlib import Path
import re, shutil, json
root=Path(__file__).resolve().parent.parent
src=root/"chemfit"
dst=root/"android/app/src/main/assets/web"
dst.mkdir(parents=True,exist_ok=True)
html=(src/"index.html").read_text(encoding="utf-8")
for tag in (
    '<link rel="manifest" href="/manifest.webmanifest">',
    '<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">',
    '<link rel="stylesheet" href="/assets/pwa-chrome.css">',
    '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>',
    '<script src="/assets/cloud-config.js"></script>',
    '<script src="/assets/cloud.js"></script>',
    '<script src="/assets/pwa-ui.js" defer></script>',
):
    if html.count(tag)!=1: raise RuntimeError("Unexpected web dependency: "+tag)
    html=html.replace(tag,"")
html=html.replace("ChemFit · карточки и реакции · Easy-Chem","ChemFit · карточки и реакции")
html=html.replace("Результаты сохраняются в этом браузере.","Результаты сохраняются на этом устройстве.")
if html.count("</body>")!=1: raise RuntimeError("Unexpected page structure")
html=html.replace("</body>",'<script src="./standalone.js"></script></body>')
scripts=re.findall(r'<script\b[^>]*\bsrc=["\']([^"\']+)["\']',html,re.I)
assert scripts==["./reactions-808.js","./reactions-trainer.js","./standalone.js"],scripts
(dst/"index.html").write_text(html,encoding="utf-8")
for name in ["reaction-policy.js","reactions-808.js","reactions-trainer.js"]+[f"reactions-2026-v2-part{i}.js" for i in range(1,5)]:
    shutil.copyfile(src/name,dst/name)
shutil.copyfile(root/"android/standalone.js",dst/"standalone.js")
print("Prepared standalone ChemFit assets:",len(list(dst.iterdir())))
