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
    assert page.locator(".stat-row").bounding_box()["height"]<145
    assert page.locator("#chart").is_visible()
    assert page.locator("#chart .day").count()==7
    assert page.locator(".stat-row details").count()==0
    kpi=page.locator(".kpi-square").bounding_box()
    chart=page.locator("#chart").bounding_box()
    assert kpi["x"]+kpi["width"]<=chart["x"]
    assert "Учебная версия" not in page.locator("body").inner_text()
    assert page.locator(".backup-tools").count()==0
    assert page.locator(".modules-grid .cf-mastery-mini").count()==3
    assert "Какой шаг будет следующим?" in page.locator(".modules-label").text_content()
    assert "химия маленькими шагами" not in page.locator("body").inner_text()
    page.locator("[data-rx-action=open]").click()
    assert page.locator(".rx-modes .cf-mastery-mini").count()==3
    assert page.locator("[data-mode=products]").count()==1
    assert page.evaluate("CF_RX_COMPARE_PRODUCTS('Na + Br2 → NaBr','2Na + Br2 → 2NaBr')")
    assert not page.evaluate("CF_RX_COMPARE_PRODUCTS('Na + Br2 → NaBr2','2Na + Br2 → 2NaBr')")
    assert not page.evaluate("CF_RX_COMPARE('Na + Br2 → NaBr','2Na + Br2 → 2NaBr')")
    assert "Регистр важен" in page.evaluate("CF_RX_DIAGNOSTIC('Na + Br2 → nabr',['2Na + Br2 → 2NaBr'],true)")
    assert "коэффициенты" in page.evaluate("CF_RX_DIAGNOSTIC('Na + Br2 → NaBr',['2Na + Br2 → 2NaBr'],false)")
    assert not page.evaluate("CF_RX_COMPARE_PRODUCTS('Na + Br2 → nabr','2Na + Br2 → 2NaBr')")
    for mode in ["products","ege"]:
        page.locator("[data-mode="+mode+"]").click()
        assert page.locator("#rx-answer").input_value().endswith("→ ")
        assert not page.locator("#rx-answer").input_value()[0].isdigit()
        assert page.locator(".rx-symbols button").count()==1
        assert page.locator(".rx-symbols button").inner_text()=="+"
        if mode=="products":
            prefix=page.locator("#rx-answer").input_value()
            # The review queue can start with any approved reaction. Use the product of the displayed prompt.
            attempt=page.evaluate(r"""prefix => {
                const left=prefix.split('→')[0].replace(/\s+/g,'');
                const r=CF_RX_DATA.find(x=>x.prompt.split('→')[0].replace(/\s+/g,'')===left);
                if(!r) throw Error('No matching approved prompt');
                return prefix+r.equation.split('→')[1].trim().toLowerCase();
            }""",prefix)
            # Real typing: append just the products to the prefilled reactants.
            field=page.locator("#rx-answer")
            field.click()
            field.press("End")
            field.press_sequentially(attempt[len(prefix):])
            assert field.input_value()==attempt,field.input_value()
            page.locator("[data-rx-action=check]").click()
            feedback=page.locator(".rx-feedback").inner_text()
            print("Reaction UI feedback:", prefix, attempt, feedback)
            assert page.locator(".rx-feedback").is_visible()
            assert "Регистр важен" in feedback,feedback
        page.locator("[data-rx-action=exit]").click()
    page.locator("[data-mode=cards]").click()
    page.locator("[data-rx-action=reveal]").click()
    page.locator("[data-known=retire]").click()
    assert page.evaluate("""() => {
      const data=JSON.parse(localStorage.getItem('chemfit-reactions-progress-v1'));
      return Object.values(data).filter(x=>x.retired===true).length===1;
    }""")
    page.evaluate("""() => {
      const data=JSON.parse(localStorage.getItem('chemfit-reactions-progress-v1'));
      const x=Object.values(data).find(x=>x.retired);x.due='2000-01-01';x.hard=true;
      localStorage.setItem('chemfit-reactions-progress-v1',JSON.stringify(data));
    }""")
    assert page.evaluate("CF_RX_REVIEW_COUNT()")==0
    page.reload()
    assert page.evaluate("CF_RX_REVIEW_COUNT()")==0
    page.evaluate("""() => {
      ui.page='names';ui.group='Органика';ui.direction='forward';app.innerHTML='<div id="tab-content"></div>';
      const x=TRAIN_NAME_CARDS.find(c=>c.section==='Органика');
      session={kind:'names',group:'Органика',mode:'flash',direction:'forward',items:[x],idx:0,answered:false,revealed:true,chosen:null,correct:0,wrong:0,promptById:{}};
      renderTraining();
    }""")
    retired_id=page.evaluate("current().id")
    page.locator("[data-action=cf-mobile-retire]").click()
    assert "Ты на ещё один шаг ближе к своей цели." in page.locator(".cf77-result h3").inner_text()
    assert page.locator(".cf77-options .cf-mastery-mini").count()==3
    page.evaluate("""id=>{progress.hard.push(id);progress.events.push({date:'2000-01-01',correct:false,itemId:id,kind:'names',group:'Органика',mode:'flash'});save();}""",retired_id)
    assert page.evaluate("id=>!cf87Reviewable().some(x=>x.id===id)",retired_id)
    page.reload()
    assert page.evaluate("id=>!cf87Reviewable().some(x=>x.id===id)",retired_id)
    assert page.evaluate("id=>JSON.parse(localStorage.getItem('chemfit-retired-cards-v1')).includes(id)",retired_id)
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
    first=page.locator(".mobile-option img").first
    assert first.evaluate("(img)=>img.getBoundingClientRect().width<=parseFloat(img.style.getPropertyValue('--cf-formula-w'))*.67+2")
    page.locator(".mobile-option").first.click()
    page.locator(".mobile-answer-tab").first.click()
    assert page.locator(".mobile-option.is-current").evaluate("(el)=>getComputedStyle(el).backgroundColor")== "rgb(255, 255, 255)"
    page.locator("[data-action=cf79-clear]").click()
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
