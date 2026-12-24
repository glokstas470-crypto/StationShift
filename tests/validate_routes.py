"""Validate StationShift against real, pinned route data. Standard library + Node.
Run: python3 tests/validate_routes.py --cache /tmp/ss-routes --fetch
For an entirely offline rerun (cached public fixtures) omit --fetch.
"""
import argparse, collections, hashlib, json, math, pathlib, subprocess, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

BASE=pathlib.Path(__file__).resolve().parent
ROOT=BASE.parent
K='dwmkerr/gpx-routes/74f9151e2712a017c0e9a640bdd6763d73a4a665/routes/'
SORT=K+'00-sorting-importing/'
B='JackDougherty/bikemapcode/'
FILES={
 'seath0':K+'01-working/01-SeathwaiteTarnScrambles-osmaps.gpx','seath1':K+'01-working/02-SeathwaiteTarnScrambles-garmin.gpx',
 'how0':SORT+'01-planning/Howgills-Winder&amp;Crook6K_400m.gpx','how1':SORT+'02-testing/Howgills-Winder&amp;Crook6K_400m.gpx',
 'con0':SORT+'OldManofConiston,GoatsWater.gpx','con1':SORT+'OldManofConiston,BrimFell,SwirlHow.gpx',
 'ryd':SORT+'RydalWaterRound10K.gpx','amb':SORT+'01-planning/Ambleside to Grassmere Coffin Road.gpx',
 'bike0':B+'9e69b1786c5fe7f49cbfc155770af87bca269a3a/routes/ams-ham-cph.gpx',
 'bike1':B+'7d023822ff0973c5579f291203897a49ca864b22/routes/ams-ham-cph.gpx'
}
HASHES=json.loads((BASE/'fixture-sha256.json').read_text(encoding='utf-8'))
def src_url(key):
 return 'https://raw.githubusercontent.com/'+urllib.parse.quote(FILES[key],safe='/')
def get(key,cache,fetch):
 out=cache/(key+'.gpx')
 if not out.exists():
  if not fetch: raise FileNotFoundError(f'{out}: pass --fetch to populate public fixture cache')
  data=urllib.request.urlopen(src_url(key),timeout=60).read()
 else:data=out.read_bytes()
 if hashlib.sha256(data).hexdigest()!=HASHES[key]:raise ValueError(f'{key}: fixture checksum mismatch')
 root=ET.fromstring(data)
 if not out.exists():out.write_bytes(data)
 segs=root.findall('.//{*}trkseg');assert len(segs)==1,(key,len(segs))
 p=lambda el:[float(el.get('lat')),float(el.get('lon'))]
 return [p(e) for e in segs[0].findall('{*}trkpt')],[dict(name=w.findtext('{*}name'),point=p(w)) for w in root.findall('{*}wpt') if w.findtext('{*}name')]
R=6371008.8;rad=math.pi/180
def distance(a,b):
 a1,o1=map(math.radians,a);a2,o2=map(math.radians,b)
 return 2*R*math.asin(min(1,math.sqrt(math.sin((a2-a1)/2)**2+math.cos(a1)*math.cos(a2)*math.sin((o2-o1)/2)**2)))
def reference(track,site,radius=35):
 # Independent short-segment tangent-plane estimate for these European tracks; not a worldwide projection.
 total=0;near=float('inf');hits=[];previous=False
 for a,b in zip(track,track[1:]):
  step=distance(a,b)
  if step<.00001:continue
  c=R*rad*math.cos((a[0]+b[0])/2*rad)
  ax=(a[1]-site[1])*c;ay=(a[0]-site[0])*R*rad;bx=(b[1]-site[1])*c;by=(b[0]-site[0])*R*rad
  dx=bx-ax;dy=by-ay;t=max(0,min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy)));sep=math.hypot(ax+dx*t,ay+dy*t);near=min(near,sep)
  if sep<=radius:
   hit=(total+step*t,sep)
   if not previous:hits.append(hit)
   elif sep<hits[-1][1]-.001:hits[-1]=hit
  previous=sep<=radius and math.hypot(bx,by)<=radius;total+=step
 return total,hits,near
def comparisons(dat):
 bike=dat['bike0'][0];sites=[dict(name='Control '+str(i),point=bike[round((len(bike)-1)*x)]) for i,x in enumerate([.09,.24,.50,.75,.91],1)]
 return [
 ('Amsterdam–Hamburg–Copenhagen','historical revision; fixed landmarks sampled from original, not actual stations','bike0','bike1',sites),
 ('Seathwaite Tarn','planning vs prepared track','seath0','seath1',dat['seath1'][1]),
 ('Howgills','planning vs testing track','how0','how1',dat['how1'][1]),
 ('Old Man of Coniston','two different alternatives, not revisions','con0','con1',dat['con0'][1]),
 ('Rydal Water Round','identity control','ryd','ryd',dat['ryd'][1]),
 ('Ambleside to Grasmere','deliberate direction reversal','amb','amb',dat['amb'][1])]

def main():
 ap=argparse.ArgumentParser();ap.add_argument('--cache',type=pathlib.Path,default=pathlib.Path('/tmp/stationshift-route-fixtures'))
 ap.add_argument('--fetch',action='store_true');ap.add_argument('--fetch-only',action='store_true');ap.add_argument('--output',type=pathlib.Path)
 args=ap.parse_args();args.cache.mkdir(exist_ok=True,parents=True)
 with ThreadPoolExecutor(max_workers=4) as pool: dat=dict(zip(FILES,pool.map(lambda key:get(key,args.cache,args.fetch),FILES)))
 if args.fetch_only:
  print('Pinned sources cached:',len(dat));return
 cases=comparisons(dat)
 out=[]
 for label,scope,ka,kb,sites in cases:
  a=dat[ka][0];b=dat[kb][0];b=b[::-1] if ka=='amb' else b
  js="""const S=require('./src/core'), x=JSON.parse(require('fs').readFileSync(0,'utf8')),a=S.prepare(x.a),b=S.prepare(x.b);const report=S.audit(a,b,x.sites,35,100);console.log(JSON.stringify({report,lengths:[a.total,b.total],gaps:[S.gapSheet(report,'old',a.total),S.gapSheet(report,'next',b.total)]}));"""
  result=json.loads(subprocess.run(['node','-e',js],cwd=ROOT,input=json.dumps(dict(a=a,b=b,sites=sites)),text=True,capture_output=True,check=True).stdout)
  stats=collections.Counter();worst=0;marks=0;legs=0;worst_leg=0;reference_marks=[[],[]];longest_km=[]
  for station,(r,s) in enumerate(zip(result['report']['rows'],sites,strict=True)):
   stats[r['state']]+=1
   for i,(side,track) in enumerate([('old',a),('next',b)]):
    length,hits,near=reference(track,s['point']);assert abs(length-result['lengths'][i])<.05,(label,'course length')
    vals=r[side]['visits'];assert len(vals)==len(hits),(label,s['name'],side,'pass count')
    for visit,(h,v) in enumerate(zip(hits,vals,strict=True),1):
     reference_marks[i].append((h[0],station,visit))
     delta=abs(v['at']-h[0]);assert delta<3,(label,s['name'],side,delta);worst=max(worst,delta);marks+=1
  for i,track in enumerate([a,b]):
   dist=sum(distance(p,q) for p,q in zip(track,track[1:]));ordered=[(0,None,None),*sorted(reference_marks[i]),(dist,None,None)]
   intervals=list(zip(ordered,ordered[1:]));got=result['gaps'][i];assert len(got)==len(intervals)
   for ((left,right),leg) in zip(intervals,got,strict=True):
    for key,mark,kind in [('from',left,'start'),('to',right,'finish')]:
     point=leg[key];assert point['kind']==(kind if mark[1] is None else 'checkpoint')
     assert (point.get('index'),point.get('pass'))==mark[1:],(label,key,'reference station and pass')
    diff=abs(leg['length']-(right[0]-left[0]));assert diff<6,(label,'gap',diff)
    worst_leg=max(worst_leg,diff);legs+=1
   longest_km.append(round(max(right[0]-left[0] for left,right in intervals)/1000,3))
  expected={'bike0':({'stable':1,'shift':4},False),'seath0':({'stable':7},False),'how0':({'stable':5},False),'con0':({'stable':2,'dropped':2},False),'ryd':({'stable':5,'repeat':1},False),'amb':({'stable':1,'shift':4},True)}
  assert (dict(stats),result['report']['reordered'])==expected[ka],(label,'decision summary',stats,result['report']['reordered'])
  out.append(dict(case=label,scope=scope,sources=[src_url(ka),src_url(kb)],old_points=len(a),new_points=len(b),sites=len(sites),old_km=round(result['lengths'][0]/1000,3),new_km=round(result['lengths'][1]/1000,3),decisions=dict(stats),order_change=result['report']['reordered'],verified_marks=marks,verified_legs=legs,longest_leg_km=longest_km,max_leg_diff_m=round(worst_leg,5),max_chainage_diff_m=round(worst,5)))
 text=json.dumps(out,indent=2,ensure_ascii=False)+'\n';print(text)
 if args.output:args.output.write_text(text,encoding='utf-8')
if __name__=='__main__':main()
