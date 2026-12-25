"""Optional local acceptance checks. Install playwright and its Chromium build first."""
from pathlib import Path
import csv, os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width":1360,"height":980})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(12000)
    base = Path(__file__).resolve().parents[1]
    url = (base/"index.html").as_uri()
    page.goto(url)
    text = page.inner_text
    assert text("#ratio") == "2.48×" and text("#road0") == "5,775 m²" and text("#road1") == "2,325 m²"
    def check_width():
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    for width in [320,360,390,412,600,768,960,1024,1360]:
        page.set_viewport_size({"width":width,"height":980})
        check_width()
    assert page.locator("#matrix button").count() == 30
    assert page.locator("#matrix .switch").count() == 5
    page.click("#play")
    page.wait_for_function("Number(document.querySelector('#scrub').value)>1")
    page.click("#play")
    assert "Play" in text("#play")
    page.locator("#scrub").press("End")
    assert text("#road0") == "0 m²" and text("#road1") == "475 m²"
    page.locator("#map0").press("ArrowRight")
    assert "Cell" in text("#inspect")
    page.click("#peak")
    page.click("#verify")
    page.wait_for_function("document.querySelector('#check').textContent.includes('Halving')")
    with page.expect_download() as info:
        page.click("#export")
    with open(info.value.path()) as file:
        rows=list(csv.DictReader(file))
    assert len(rows)==182 and float(rows[14]['road_m2'])==5775
    page.click("#example")
    assert text("#road0") == "3,025 m²" and text("#road1") == "3,075 m²" and 'flips' in text("#narrative")
    assert '147,387.5' in text('#exposure')
    page.set_viewport_size({"width":360,"height":780})
    check_width()
    page.click("#reset")
    page.select_option("#plan","hybrid")
    page.select_option("#cut","8")
    assert text("#ratio")=="Tie"
    page.select_option("#drain","0")
    page.click("#mode button[data-value=plan]")
    page.select_option("#duration","60")
    assert "60 min" in text("#meta1")
    page.goto(url+"?mode=plan&duration=60&plan=duel&cut=2&minute=90")
    assert text("#road0") == "975 m²" and text("#road1") == "0 m²"
    page.goto(url+"?mode=nothing&plan=x&duration=300&minute=222&cut=n")
    assert text("#ratio")=="2.48×"
    with open(base/"experiments"/"sweep.csv") as file:
        data=list(csv.DictReader(file))
    for i in range(30):
        btn=page.locator("#matrix button").nth(i)
        btn.click(timeout=6000)
        t=page.input_value("#duration")
        c=page.input_value("#cut")
        d=page.input_value("#drain")
        for j,p in enumerate(["green","drains"]):
            row=next(r for r in data if (r["duration_min"],r["threshold_cm"],r["availability_pct"],r["plan"])==(t,c,d,p))
            assert text(f"#road{j}")==f"{int(row['peak_road_m2']):,} m²"
    assert not errors,errors
    print("Desktop, mobile, replay, CSV, deep links, 1 s check and all 30 scenario pairs passed.")
    browser.close()
