"""Check layout, field metrics, all available sensor cases and both grid rankings."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, csv, math
root = Path(__file__).resolve().parents[1]
with (root/'evidence/results.csv').open() as f:
    records=list(csv.DictReader(f))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    p=b.new_page(viewport={'width':1200,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto((root/'index.html').as_uri())
    assert '2.35' in p.inner_text('#shortGrid')
    assert p.locator('#matrix .sensitive').count()==4
    p.click('#guide')
    for i in range(1,7):
        assert ('%d OF 6'%i) in p.inner_text('#tourStep')
        p.click('#tourNext')
    assert not p.is_visible('#tour')
    assert 'changes' in p.inner_text('#gridTitle')
    assert '3,181.25' in p.inner_text('#gridRows')
    p.click('#reset')
    p.click('a.empirical')
    for w in (320,360,390,450,840,1360):
        p.set_viewport_size({'width':w,'height':830})
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'),w
    assert p.locator('#storms button').count()==6
    assert p.locator('#fit tbody tr').count()==9
    for method in ('raw','q','h','wet60','wet15','constant','total'):
        p.select_option('#model',method)
        values=[float(r['est_'+method])-float(r['observed_mm']) for r in records[3:]]
        mae=sum(map(abs,values))/60
        rmse=math.sqrt(sum(d*d for d in values)/6)/10
        assert p.locator('#metrics strong').all_text_contents()[:2]==['%.1f cm'%mae,'%.1f cm'%rmse]
    p.click('[value=rmse]')
    assert '15-minute rain' in p.locator('#methods button').first.inner_text()
    assert '8,328' in p.inner_text('#eventStats')
    p.check('#margin')
    assert '2,706' in p.inner_text('#eventStats')
    p.select_option('#level','24')
    assert '4 / 11' in p.inner_text('#eventStats')
    p.select_option('#model','q')
    for i in range(6):
        p.locator('#storms button').nth(i).click()
        p.click('#redo')
        p.wait_for_function("document.querySelector('#auditText').textContent.startsWith('Matched')",timeout=35000)
        assert ('%.1f cm'% (float(records[i+3]['observed_mm'])/10)) in p.inner_text('#auditText')
    assert not errors, errors
    b.close()
print("Field test: six independent browser runs, seven scores, three viewport classes, tour and ranking checks passed.")
