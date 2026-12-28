"""End-to-end local browser verification for the evidence worksheet (requires playwright + chromium)."""
import json, os, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parent.parent
server=subprocess.Popen([sys.executable,'-m','http.server','8390','--bind','127.0.0.1'],cwd=base,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 time.sleep(.5)
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox'])
  for w,h in [(1366,768),(390,844),(320,740)]:
   ctx=browser.new_context(viewport={'width':w,'height':h},permissions=['clipboard-read','clipboard-write'])
   page=ctx.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto('http://127.0.0.1:8390/index.html',wait_until='load')
   page.locator('#cl-result h2').wait_for()
   assert 'KB손보' in page.locator('#cl-result h2').inner_text()
   assert '1.23%' in page.locator('#cl-result').inner_text()
   assert '1.20%' in page.locator('#cl-result').inner_text()
   assert '/' in page.locator('.cl-discovery').inner_text()
   page.locator('#cl-scenario').select_option('delay');assert '청구 지연' in page.locator('#cl-result').inner_text()
   page.locator('#cl-concern').select_option('speed');assert '97.03%' in page.locator('#cl-result').inner_text()
   page.locator('[data-check="coverage"]').check();assert '1 / 4' in page.locator('#cl-progress').inner_text()
   page.reload();page.locator('#cl-result h2').wait_for();assert page.locator('[data-check="coverage"]').is_checked()
   page.locator('#cl-copy').click();assert '문의 문구를 복사' in page.locator('#cl-status').inner_text()
   with page.expect_download() as d: page.locator('#cl-download').click()
   assert d.value.suggested_filename.endswith('.txt')
   assert '지급 지연' in page.locator('#cl-result').inner_text()
   page.locator('#cl-insurer').select_option('samsung-life');assert '공시 수치를 확인하지 못했습니다' in page.locator('#cl-result').inner_text()
   page.locator('#cl-insurer').select_option('kb-insurance');page.locator('#cl-concern').select_option('complaint');assert '5.31건' in page.locator('#cl-result').inner_text()
   page.locator('#cl-concern').select_option('denial');page.locator('#cl-product').select_option('auto');assert '자동차 부지급률' in page.locator('#cl-result').inner_text()
   page.locator('#cl-reset').click();assert '0 / 4' in page.locator('#cl-progress').inner_text()
   assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),f'page overflow at {w}'
   assert not errors,errors
   if w in [1366,390]:page.screenshot(path=f'/tmp/claim-first-{w}.png',full_page=False)
   ctx.close();print('PASS viewport',w)
  browser.close()
finally:
 server.terminate();server.wait()
