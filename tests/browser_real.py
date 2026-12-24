"""Compare GPX imports and the shipped gap-sheet download with an independent geometry oracle.
Use --fetch to cache the ten pinned public inputs; subsequent runs work fully offline.
No GPX, checkpoint names or coordinates are exported from the test directory.
"""
import argparse
import csv
import io
import os
from pathlib import Path
import shutil
from concurrent.futures import ThreadPoolExecutor
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright, expect
from validate_routes import FILES, ROOT, comparisons, get, reference

def run(cache,fetch):
    cache.mkdir(exist_ok=True,parents=True)
    with ThreadPoolExecutor(max_workers=4) as pool:
        dat=dict(zip(FILES,pool.map(lambda k:get(k,cache,fetch),FILES)))
    checked=0
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('BROWSER_PATH') or shutil.which('google-chrome') or shutil.which('chromium'))
        ctx=browser.new_context();ctx.set_offline(True)
        pg=ctx.new_page();errors=[];remote=[]
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.on('request',lambda r:remote.append(r.url) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
        pg.goto((ROOT/'station-shift.html').as_uri());pg.locator('#open-import').click()
        for case_no,(label,scope,ka,kb,sites) in enumerate(comparisons(dat)):
            if case_no==3:pg.set_viewport_size({'width':390,'height':844})
            tracks=[dat[ka][0],dat[kb][0]]
            for side,key in [('old',ka),('new',kb)]:
                xml=(cache/(key+'.gpx')).read_bytes()
                if side=='new' and ka=='amb':
                    doc=ET.fromstring(xml);segment=doc.find('.//{*}trkseg')
                    points=segment.findall('{*}trkpt')
                    for point in points:segment.remove(point)
                    segment.extend(reversed(points));xml=ET.tostring(doc,encoding='utf-8');tracks[1]=tracks[1][::-1]
                # Unique filenames and completion indicator avoid racing prior async reads.
                pg.locator('#'+side+'-file').set_input_files({'name':side+str(case_no)+'.gpx','mimeType':'application/gpx+xml','buffer':xml})
                expect(pg.locator('#'+side+'-tracks option').first).to_contain_text('pts')
            buf=io.StringIO();w=csv.writer(buf,delimiter=';');w.writerow(['name','lat','lon'])
            for s in sites:w.writerow([s['name'],*s['point']])
            pg.locator('#station-file').set_input_files({'name':'stations.csv','mimeType':'text/csv','buffer':buf.getvalue().encode()})
            pg.locator('#analyze').click();expect(pg.locator('#status')).to_have_text('Compared locally.')
            expect(pg.locator('#result')).to_contain_text('new'+str(case_no)+'.gpx')
            with pg.expect_download() as dl:pg.locator('#gaps-csv').click()
            rows=list(csv.DictReader(io.StringIO(Path(dl.value.path()).read_text(encoding='utf-8-sig'))))
            for rev,track in zip(['original','revised'],tracks):
                marks=[]
                for idx,site in enumerate(sites,1):
                    length,hits,_=reference(track,site['point'])
                    marks.extend((m,idx,i) for i,(m,_) in enumerate(hits,1))
                stops=[(0,None,None),*sorted(marks),(length,None,None)]
                actual=[row for row in rows if row['revision']==rev]
                assert len(actual)==len(stops)-1
                for leg,(start,end) in zip(actual,zip(stops,stops[1:]),strict=True):
                    for key,mark,boundary in [('from',start,'start'),('to',end,'finish')]:
                        assert leg[key+'_type']==(boundary if mark[1] is None else 'checkpoint')
                        assert leg[key+'_checkpoint_id']==('' if mark[1] is None else str(mark[1]))
                        assert leg[key+'_visit']==('' if mark[2] is None else str(mark[2]))
                        assert abs(float(leg[key+'_km'])*1000-mark[0])<2
                    assert abs(float(leg['gap_km'])*1000-(end[0]-start[0]))<2
                    checked+=1
            print(label+':',len(rows),'exported intervals checked')
        assert not errors and not remote,(errors,remote)
        browser.close()
    print('PASS:',checked,'exported legs across six pinned GPX cases; no external app requests or JS errors.')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--cache',type=Path,required=True);p.add_argument('--fetch',action='store_true')
    a=p.parse_args();run(a.cache,a.fetch)
