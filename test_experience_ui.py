"""Real browser checks for local app. No external site interaction. Run python3 test_experience_ui.py."""
from pathlib import Path
import subprocess,os,sys,time
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parent
out=base/'qa-preview';out.mkdir(exist_ok=True)
server=subprocess.Popen([sys.executable,'-m','http.server','8391','--bind','127.0.0.1'],cwd=base,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
url='http://127.0.0.1:8391/index.html'
try:
 time.sleep(.4)
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True, args=['--no-sandbox'])
  for w,h in [(1440,1000),(768,1024),(390,844),(320,740)]:
   ctx=browser.new_context(viewport={'width':w,'height':h},permissions=['clipboard-read','clipboard-write'])
   pg=ctx.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
   pg.goto(url,wait_until='load')
   pg.locator('#trace-dynamic .transition').wait_for()
   assert '카카오페이손해보험' in pg.locator('#result-name').inner_text()
   assert '6/6' in pg.locator('.transition').inner_text().replace('\n','')
   assert '1/6' in pg.locator('.transition').inner_text().replace('\n','')
   assert '확인 필요' in pg.locator('#disclosure-value').inner_text()
   pg.screenshot(path=str(out/f'home-{w}.png'),full_page=False)
   pg.locator('[data-example=child]').click()
   assert pg.locator('#company').input_value()=='kb-insurance'
   assert 'KB손보' in pg.locator('#result-name').inner_text()
   assert '97.03%' in pg.locator('#disclosure-value').inner_text()
   assert '4/6' in pg.locator('.transition').inner_text().replace('\n','')
   pg.locator('[data-check=policy]').check()
   assert pg.locator('#progress-text').inner_text()=='1 / 4 완료'
   pg.locator('#save-case').click()
   assert '보관' in pg.locator('#status').inner_text()
   assert pg.locator('#saved-count').inner_text()=='1'
   pg.locator('[data-example=auto]').click()
   assert pg.locator('#scope').is_disabled()
   assert 'DB손해보험' in pg.locator('#result-name').inner_text()
   pg.locator('#save-case').click()
   assert pg.locator('#saved-count').inner_text()=='2'
   pg.locator('#saved-list .reopen').filter(has_text='KB손보').click()
   assert pg.locator('[data-check=policy]').is_checked()
   pg.reload();pg.locator('#trace-dynamic .transition').wait_for()
   assert pg.locator('[data-check=policy]').is_checked()
   pg.locator('#copy-case').click()
   assert '복사' in pg.locator('#status').inner_text()
   assert 'KB손보' in pg.evaluate('navigator.clipboard.readText()')
   with pg.expect_download() as dl:pg.locator('#download-case').click()
   assert dl.value.suggested_filename.endswith('.txt')
   pg.locator('#share-case').click()
   link=pg.evaluate('navigator.clipboard.readText()')
   assert 'company=kb-insurance' in link and 'done=' not in link
   pg.locator('#result').scroll_into_view_if_needed()
   pg.screenshot(path=str(out/f'result-{w}.png'),full_page=False)
   assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth'),f'overflow {w}'
   assert not errors,errors
   pg.locator('#saved-list .delete').first.click()
   assert pg.locator('#saved-count').inner_text()=='1'
   ctx.close();print('PASS UI',w,'px')
  browser.close()
finally:
 server.terminate();server.wait()
