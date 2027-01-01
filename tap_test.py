from playwright.sync_api import sync_playwright
import shutil,json
from pathlib import Path
d=json.load(open('preview.json'))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--no-sandbox'])
 page=b.new_page(is_mobile=True, has_touch=True)
 results=[]
 for width in [320,360,396,450]:
  page.set_viewport_size(dict(width=width,height=760))
  for name in ['all','wordBank']:
   html=d['prefix']+'<main>'+d['shots']['01-home'].replace('<button class="">Начать','<button onclick="start(0,'+name+')" class="">Начать')+'</main><script>const '+name+'=Array.from({length:219},(_,i)=>i);function start(m,items){document.body.dataset.result=items===document.all?"document.all":String(items.slice(0,10).length)}</script>'
   page.goto('about:blank')
   page.set_content(html)
   page.locator('.hero button').tap()
   result=page.locator('body').get_attribute('data-result')
   results.append([width,name,result])
   assert result==('document.all' if name=='all' else '10'),results
 Path('dist/tap.json').write_text(json.dumps(results))
