from pathlib import Path
from playwright.sync_api import sync_playwright
import shutil
assets=Path("android/app/src/main/assets/web").resolve()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"),args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":360,"height":800},is_mobile=True,has_touch=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    def route(r):
        name=r.request.url.split("?")[0].rsplit("/",1)[-1]
        src=assets/name
        if src.is_file(): r.fulfill(path=src)
        else: r.abort()
    page.route("https://chemfit.local/**",route)
    page.goto("https://chemfit.local/index.html")
    page.wait_for_function("window.CF_RX_DATA?.length===1138")
    assert page.locator(".stat-row").bounding_box()["height"]<125
    assert "Учебная версия" not in page.locator("body").inner_text()
    assert page.locator(".backup-tools").count()==0
    page.locator("[data-rx-action=open]").click()
    assert page.locator("[data-mode=products]").count()==1
    assert page.evaluate("CF_RX_COMPARE_PRODUCTS('Na + Br2 → NaBr','2Na + Br2 → 2NaBr')")
    assert not page.evaluate("CF_RX_COMPARE_PRODUCTS('Na + Br2 → NaBr2','2Na + Br2 → 2NaBr')")
    assert not page.evaluate("CF_RX_COMPARE('Na + Br2 → NaBr','2Na + Br2 → 2NaBr')")
    for mode in ["products","ege"]:
        page.locator("[data-mode="+mode+"]").click()
        assert page.locator("#rx-answer").input_value().endswith("→ ")
        assert not page.locator("#rx-answer").input_value()[0].isdigit()
        page.locator("[data-rx-action=exit]").click()
    page.evaluate("""() => {
      ui.page='names';ui.group='Органика'; app.innerHTML='<div id="tab-content"></div>';
      const cards=nqRecords('Органика').filter(c=>c.image&&NQ_IMAGES[c.id]).slice(0,4);
      if(cards.length<4)throw Error('No structural formulas');
      const q={title:'Тест формул',kind:'nameformula',instructions:'Выбери соответствия.',leftTitle:'Вещества',rightTitle:'Варианты ответа',rows:cards.slice(0,3).map((c,i)=>({id:c.id,prompt:encode(c.name),right:String(i+1),explain:c.formula})),options:cards.map(c=>({html:nqFormulaMarkup(c)})),answers:['','',''],activeRow:0,checked:false};
      nqState={variant:'ege',group:'Органика',questions:[q],index:0,good:0,bad:0,completed:false};
      nqRender(document.querySelector('#tab-content'));
    }""")
    assert page.locator(".mobile-option").count()==4
    page.locator(".mobile-option img").first.scroll_into_view_if_needed()
    assert page.evaluate("""() => [...document.querySelectorAll('.mobile-option img')].every(img=> {const a=img.getBoundingClientRect(),b=img.closest('.mobile-option').getBoundingClientRect();return a.width>0&&a.left>=b.left-1&&a.right<=b.right+1;})""")
    assert not page.locator("[data-action=nq-check]").is_enabled()
    for index in range(3):
        page.locator(".mobile-option").nth(index).click()
    assert page.locator("[data-action=nq-check]").is_enabled()
    page.locator("[data-action=nq-check]").click()
    assert "Верно 3 из 3" in page.locator(".mobile-feedback").inner_text()
    page.evaluate("""() => {
      ui.page='colors';ui.group='Органика';ui.direction='forward';
      const x=COLORS.find(c=>c.group==='Органика'&&c.observation);
      session={kind:'colors',group:'Органика',mode:'test',direction:'forward',items:[x],idx:0,answered:false,revealed:false,chosen:null,correct:0,wrong:0,promptById:{}};
      renderTraining();
    }""")
    assert page.locator(".study-box").bounding_box()["height"]<200
    assert page.locator(".question-list .choice").count()>=4
    assert page.locator(".question-list .choice").first.bounding_box()["height"]<100
    page.locator(".question-list .choice").first.click()
    assert page.locator(".question-list .choice:visible").count()<=2
    assert page.locator(".feedback").is_visible()
    assert not errors,errors
    browser.close()
print("Android mobile layout and both reaction modes passed")
