from playwright.sync_api import sync_playwright
from pathlib import Path
import json,shutil
d=json.load(open('preview.json'))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--no-sandbox'])
 a=b.new_page(viewport={'width':380,'height':880},device_scale_factor=3,is_mobile=True)
 for label,shot in d['shots'].items():
  a.set_content(d['prefix']+'<main>'+shot+'</main></html>')
  for width in [360,380]:
   a.set_viewport_size({'width':width,'height':880})
   assert a.evaluate('document.documentElement.scrollWidth<=innerWidth'),label
  a.screenshot(path=f'dist/{label}.png')
