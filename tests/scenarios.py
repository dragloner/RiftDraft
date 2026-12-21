"""Offline interaction test. Set CHROME_PATH or install Playwright Chromium."""
from pathlib import Path
import os
import json
from playwright.sync_api import sync_playwright

def test_app(browser):
    p=browser.new_page(viewport={'width':1180, 'height':1170})
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:errors.append(r.method) if r.url.startswith('http') else None)
    p.goto(Path('dist/RiftDraft.html').resolve().as_uri())
    def check_widths():
        for w in (320,360,390,412,715,716,760,761,850,960,1280):
            p.set_viewport_size({'width':w,'height':900})
            assert p.evaluate('document.documentElement.scrollWidth')==w,w
            assert p.evaluate('''Array.from(document.querySelectorAll("button,.item,.rune,input,div,section,small,span")).filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+3).map(e=>e.className)''')==[],w
        p.set_viewport_size({'width':1180,'height':1170})
    def values():
        return [int(''.join(x.split())) for x in p.locator('.metrics strong').all_inner_texts()]
    def upload(file):
        p.set_input_files('#file',dict(name='import.json',mimeType='application/json',buffer=json.dumps(file).encode()))
    check_widths()
    p.click('#five')
    assert p.locator('.candidate').count()==3
    assert 'Талия' in p.inner_text('#teamrank')
    check_widths()
    p.click('#lab')
    assert values()[0]==770
    p.click('[data-variant="1"]')
    assert values()[0]==667
    check_widths()
    p.click('[data-step="0"]')
    assert p.locator('.path').count()==4
    p.click('[data-step="2"]')
    assert p.locator('.path').count()==2
    p.click('[data-step="3"]')
    assert 'Поступь Меркурия' in p.inner_text('.routes')
    p.click('[data-step="4"]')
    assert p.locator('.path').count()==4
    p.click('[data-variant="2"]')
    a=values()
    assert a[0]<557
    p.click('[data-variant="3"]')
    assert values()[1]==537
    p.select_option('#foepath','1')
    assert values()[1]==650
    p.fill('#budget','9600')
    p.press('#budget','Enter')
    assert 'Не хватает 200' in p.inner_text('.chosen')
    p.select_option('#targetchamp','adc')
    assert 'Джинкс' in p.inner_text('.opp')
    p.click('#modify')
    p.fill('#query','песочные')
    p.click('[data-gear="3157"]')
    assert 'заданы вручную' in p.inner_text('.opp')
    p.click('[data-remove="0"]')
    p.select_option('#targetchamp','mid')
    p.click('[data-variant="2"]')
    assert a==values()
    check_widths()
    p.click('#after')
    assert 'Смерть Разума' in p.inner_text('#events')
    p.fill('#cut','1320')
    assert 'Смерть Разума' not in p.inner_text('#events')
    assert 'Грань Бесконечности' in p.inner_text('#events')
    p.select_option('#whose','me')
    assert 'Ле Блан' not in p.inner_text('#events')
    check_widths()
    p.click('#returnhist')
    assert 'Драфт · 0' in p.inner_text('.queue')
    check_widths()
    g=dict(queue=400,champ='Yone',role='mid',patch='16.24',won=True,seconds=1890,items=[3111,6673],
           line=[['blue','mid','Yone'],['red','mid','Leblanc']],events=[[480,'blue','mid','Yone','buy',3111,0]])
    upload(dict(format='RiftDraft/1',queue=400,games=[g]))
    p.wait_for_selector('#applypool')
    assert 'Поступь Меркурия' in p.inner_text('#events')
    check_widths()
    upload(dict(format='RiftDraft/1',queue=400,games=[{**g,'champ':'<script>'}]))
    p.wait_for_selector('[role="alert"]')
    assert 'Драфт · 1' in p.inner_text('.queue')
    p.click('#applypool')
    assert 'История · Драфт · 1' in p.inner_text('#profile')
    p.click('#swift')
    p.click('#load')
    assert 'История · Swiftplay · 0' in p.inner_text('#profile')
    assert 'Справочно · Ranked' in p.inner_text('#out') and 'Лук Дорана' not in p.inner_text('#out')
    check_widths()
    p.click('#draft')
    p.click('#profile summary')
    p.click('#manual')
    p.click('#load')
    assert 'Мой пул · 0' in p.inner_text('#profile')
    p.click('#reset')
    assert p.is_disabled('#load')
    assert not errors,errors
    print('Draft / 5v5 / five phases / budget / target / inventory / ledger / history / Swiftplay / 11 widths passed')
    p.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROME_PATH'))
        test_app(browser)
        browser.close()
