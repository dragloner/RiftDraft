from playwright.async_api import async_playwright
import subprocess,asyncio,time,os,sys
from pathlib import Path
async def main():
 server=subprocess.Popen([sys.executable,'run.py','--no-browser'],stdout=subprocess.PIPE,text=True)
 try:
  url=server.stdout.readline().strip()
  print('server',url,flush=True)
  async with async_playwright() as pw:
   b=await pw.chromium.launch(executable_path=os.environ.get('CHROME_PATH'))
   p=await b.new_page(viewport={'width':1140,'height':960})
   p.set_default_timeout(9000)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   await p.goto(url)
   await p.wait_for_selector('#order')
   print(await p.locator('#context').inner_text(),flush=True)
   assert 'по запросу' in await p.locator('#context').inner_text()
   assert (await p.request.post(url+'/stats',data=['Yone','mid','Leblanc'])).status==403
   await p.click('#load')
   await p.wait_for_selector('#load:not([disabled])',timeout=65000)
   assert 'Основа' in await p.locator('#out').inner_text() and 'Снимок' not in await p.locator('#out section').nth(1).inner_text()
   print('live query and denied origin passed',flush=True)
   await p.click('#profile summary');await p.click('#add');await p.fill('#query','акали')
   p.once('dialog',lambda d: asyncio.create_task(d.accept('52')))
   await p.click('[data-key=Akali]')
   await p.wait_for_selector('[data-edit=Akali]')
   await p.reload();await p.wait_for_selector('[data-use=Akali]')
   assert '52' in await p.locator('#compare').inner_text()
   await p.select_option('#focus','SpellBlock')
   await p.click('#swift')
   assert 'Стража' in await p.inner_text('#out')
   await p.click('[data-slot="1"]')
   await p.click('#draft')
   await p.goto(Path('dist/RiftDraft.html').resolve().as_uri())
   await p.click('.pair button:first-child');await p.fill('#query','Ahri')
   await p.click('[data-key=Ahri]');await p.click('#load')
   assert 'Нет проверенной выборки' in await p.inner_text('#out')
   assert 'Арбалет бессмертия' not in await p.inner_text('#out')
   assert not errors,errors
   print('no fallback, both modes ok',flush=True)
   await b.close()
 finally: server.terminate();server.wait()
asyncio.run(main())
