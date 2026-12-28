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
# Presentation only; the expert-approved task data and identifiers are not changed.
obsolete='<span>Учебная версия · содержание некоторых реакций требует экспертной проверки</span>'
assert html.count(obsolete)==1
html=html.replace(obsolete,'')
html=html.replace('<span>ChemFit · химия маленькими шагами</span>','')
html=html.replace('Каждый маленький шаг ведет тебя к большой цели.','Каждый маленький шаг ведёт тебя к большой цели.')
html,n=re.subn(r'<div class="backup-tools">.*?</div><p class="notice">Результаты сохраняются в этом браузере\..*?</p>','',html,count=1)
assert n==1, "Unexpected backup controls"
html=html.replace('Скопируйте результаты через «Сохранить статистику в файл» на главной странице.','Проверьте доступное место на устройстве.')
html=html.replace('в этом браузере. Проверьте настройки приватности и сохраните резервную копию статистики.','на этом устройстве. Проверьте доступное место.')
html=html.replace('</head>','<style>'+ (root/'android/mobile.css').read_text(encoding='utf-8')+'</style></head>')
if html.count("</body>")!=1: raise RuntimeError("Unexpected page structure")
html=html.replace("</body>",'<script src="./standalone.js"></script></body>')
scripts=re.findall(r'<script\b[^>]*\bsrc=["\']([^"\']+)["\']',html,re.I)
assert scripts==["./reactions-808.js","./reactions-trainer.js","./standalone.js"],scripts
(dst/"index.html").write_text(html,encoding="utf-8")
for name in ["reaction-policy.js","reactions-808.js"]+[f"reactions-2026-v2-part{i}.js" for i in range(1,5)]:
    shutil.copyfile(src/name,dst/name)
shutil.copyfile(root/"android/standalone.js",dst/"standalone.js")
shutil.copyfile(root/"android/reactions-trainer.js",dst/"reactions-trainer.js")
print("Prepared standalone ChemFit assets:",len(list(dst.iterdir())))
