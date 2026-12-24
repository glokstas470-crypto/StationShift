"""Exercise the shipped file:// app with networking disabled, not a mock view."""
import csv, io, os, shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parent.parent
def payload(name,content):return {'name':name,'mimeType':'text/plain','buffer':content.encode()}
def run(art=False):
 with sync_playwright() as pw:
  exe=os.getenv('BROWSER_PATH') or shutil.which('google-chrome') or shutil.which('chromium')
  br=pw.chromium.launch(executable_path=exe)
  ctx=br.new_context(viewport={'width':1280,'height':960});ctx.set_offline(True);pg=ctx.new_page();remote=[];errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('request',lambda r:remote.append(r.url) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
  pg.goto((ROOT/'station-shift.html').as_uri());expect(pg.locator('#result')).to_contain_text('Birch bridge')
  expect(pg.locator('#result')).to_contain_text('11.10');expect(pg.locator('#result')).to_contain_text('Visit count changed')
  assert pg.locator('#result table').count()==3
  expect(pg.locator('#gap-brief tbody tr')).to_have_count(2);expect(pg.locator('#gap-brief')).to_contain_text('different legs')
  if art:pg.screenshot(path=str(ROOT/'docs/preview.png'));pg.pdf(path=str(ROOT/'docs/field-brief.pdf'),prefer_css_page_size=True,print_background=True,display_header_footer=False)
  pg.locator('[data-view=split]').click();assert pg.locator('.route-svg').count()==2
  pg.locator('[data-unit=mi]').click();expect(pg.locator('#result')).to_contain_text('Original (mi)')
  for button,field in [('csv','single_visit_delta_km'),('calls-csv','km_to_next_or_finish')]:
   with pg.expect_download() as d:pg.locator('#'+button).click()
   txt=Path(d.value.path()).read_text(encoding='utf-8-sig');assert field in txt and 'checkpoint_id' in txt
  pg.locator('#open-import').click();pg.locator('#old-file').set_input_files(ROOT/'examples/original.gpx');expect(pg.locator('#old-tracks option')).to_have_count(1)
  pg.locator('#new-file').set_input_files(ROOT/'examples/revised.gpx');expect(pg.locator('#new-tracks option')).to_have_count(1);assert pg.locator('#print').is_disabled()
  pg.locator('#analyze').click();expect(pg.locator('#result')).to_contain_text('original.gpx');expect(pg.locator('#result')).to_contain_text('IMPORTED COURSES')
  pg.locator('#station-file').set_input_files(ROOT/'examples/checkpoints.csv');pg.locator('#analyze').click();expect(pg.locator('#print')).to_be_enabled()
  csv_fixture='name;lat;lon\r\n"Пост; А";0,000;0,999\r\nПост Б;0;0,010'
  pg.locator('#station-file').set_input_files(payload('regional.csv',csv_fixture));pg.locator('#analyze').click()
  expect(pg.locator('#gap-brief')).to_contain_text('entire course is one gap')
  with pg.expect_download() as d:pg.locator('#gaps-csv').click()
  rows=list(csv.DictReader(io.StringIO(Path(d.value.path()).read_text(encoding='utf-8-sig'))));assert len(rows)==2 and [x['revision'] for x in rows]==['original','revised']
  assert all(x['from_type']=='start' and x['to_type']=='finish' for x in rows)
  pg.locator('#radius').fill('90');assert pg.locator('#gaps-csv').is_disabled();assert pg.locator('#csv').is_disabled();pg.emulate_media(media='print');assert not pg.locator('#result').is_visible();pg.emulate_media(media='screen');pg.locator('#radius').fill('35')
  multi='<gpx version="1.1"><trk><trkseg><trkpt lat="1" lon="3"/><trkpt lat="1" lon="3.01"/></trkseg><trkseg><trkpt lat="1.01" lon="3.01"/><trkpt lat="1.02" lon="3.01"/></trkseg></trk></gpx>'
  pg.locator('#old-file').set_input_files(payload('multi.gpx',multi));expect(pg.locator('#old-tracks option')).to_have_count(2);pg.locator('#old-tracks').select_option('1')
  pg.locator('#station-file').set_input_files(payload('points.csv','name,lat,lon\n<em>Literal text</em>,1.01,3.01\nOutlier,65,25'));pg.locator('#analyze').click()
  expect(pg.locator('#result')).to_contain_text('<em>Literal text</em>');assert pg.locator('#result em').count()==0
  twins='<gpx>'+''.join('<trk><name>Loop</name><trkseg><trkpt lat="1" lon="3"/><trkpt lat="1" lon="3.01"/></trkseg></trk>' for _ in range(2))+'</gpx>'
  for side in ['old','new']:
   pg.locator('#'+side+'-file').set_input_files(payload('course.gpx',twins));expect(pg.locator('#'+side+'-tracks option')).to_have_count(2)
  pg.locator('#new-tracks').select_option('1');pg.locator('#analyze').click();pg.emulate_media(media='print')
  expect(pg.locator('#result')).to_contain_text('course.gpx / [1/2] Loop');expect(pg.locator('#result')).to_contain_text('course.gpx / [2/2] Loop')
  expect(pg.locator('#result')).to_be_visible();pg.emulate_media(media='screen')
  pg.locator('#new-file').set_input_files(payload('invalid.gpx','<gpx/>'));expect(pg.locator('#status')).to_contain_text('No continuous');assert pg.locator('#csv').is_disabled()
  pg.locator('#demo').click();expect(pg.locator('#result')).to_contain_text('FICTIONAL DEMO');assert not pg.locator('#print').is_disabled()
  pg.locator('#open-import').click();pg.locator('[data-view=overlay]').click();pg.set_viewport_size({'width':390,'height':844});assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth')
  expect(pg.locator('#gap-brief')).to_contain_text('Gap (mi)');pg.locator('[data-unit=km]').click()
  expect(pg.locator('#gap-brief')).to_contain_text('Gap (km)');pg.emulate_media(media='print');expect(pg.locator('#gap-brief')).to_be_visible();pg.emulate_media(media='screen')
  with pg.expect_download() as d:pg.locator('#gaps-csv').click()
  rows=list(csv.DictReader(io.StringIO(Path(d.value.path()).read_text(encoding='utf-8-sig'))))
  assert any(x['to_visit']=='2' for x in rows) and len(rows)>2
  if art:pg.screenshot(path=str(ROOT/'docs/mobile.png'),full_page=True)
  assert not remote and not errs,(remote,errs);print('PASS: offline desktop & mobile; demo, split/overlay, units and gap brief; 3 CSVs, spreadsheet separators, blank-reach and lap export; GPX and CSV imports; multi-segment selector, inert labels/outliers; stale disabled exports/native print, malformed input, zero external requests and JS errors.');br.close()
if __name__=='__main__':run('--artifacts' in sys.argv)

