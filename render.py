from playwright.sync_api import sync_playwright
from pathlib import Path
import json,shutil
d=json.load(open('preview.json'))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--no-sandbox'])
 a=b.new_page(viewport={'width':450,'height':800},device_scale_factor=2.4,is_mobile=True)
 for label,shot in d['shots'].items():
  a.set_content(d['prefix']+'<main>'+shot+'</main></html>')
  for width in [320,360,450]:
   a.set_viewport_size({'width':width,'height':800})
   assert a.evaluate('document.documentElement.scrollWidth<=innerWidth'),label
  a.screenshot(path=f'dist/{label}.png')
