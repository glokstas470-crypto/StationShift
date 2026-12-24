'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), S=require('../src/core');
const scale=180/(Math.PI*6371008.8),pt=(x,y=0)=>[y*scale,x*scale],line=(...ps)=>S.prepare(ps.map(p=>Array.isArray(p)?pt(...p):pt(p)));
const site=(x,y=0,name='Water')=>({name,point:pt(x,y)}),obs=(a,b,s,r=35,t=100)=>S.audit(a,b,[s],r,t).rows[0];
function eq(a,b,eps=.025){assert.ok(Math.abs(a-b)<=eps,a+' vs '+b)}
test('uses segment interior, not nearest recorded vertex',()=>{const a=line(0,2000),s=obs(a,a,site(1317,18));eq(s.old.nearest,18);eq(s.old.visits[0].at,1317);assert.equal(s.state,'stable')});
test('single visit mileage shift without moving the site',()=>{const r=obs(line(0,1000),line(0,[0,250],[200,250],200,1000),site(750));assert.equal(r.state,'shift');eq(r.shift,500)});
test('dropped, added and outside both are distinct',()=>{const a=line(0,1000),b=line([0,250],[1000,250]);assert.equal(obs(a,b,site(500)).state,'dropped');assert.equal(obs(a,b,site(500,250)).state,'added');assert.equal(obs(a,b,site(500,500)).state,'neither');eq(obs(a,b,site(500)).next.nearest,250)});
test('out-and-back repeats are retained and not paired',()=>{const a=line(0,1000,0),r=obs(a,a,site(200));assert.equal(r.state,'repeat');assert.equal(r.shift,null);assert.equal(r.next.visits.length,2);eq(r.next.visits[0].at,200);eq(r.next.visits[1].at,1800)});
test('changed pass counts are explicitly reported',()=>{const r=obs(line(0,1000),line(0,1000,0),site(400));assert.equal(r.state,'count');assert.equal(r.shift,null)});
test('inside shared vertex joins; outside shared vertex separates',()=>{let a=line(0,45,50,56,100);assert.equal(S.visits(a,pt(50),10).visits.length,1);assert.equal(S.visits(line(0,150,0),pt(75),25).visits.length,2)});
test('duplicate coordinates have no phantom miles or passes',()=>{const a=line(0,0,500,500,1000,1000);eq(a.total,1000);assert.equal(S.visits(a,pt(500),25).visits.length,1)});
test('loop start/finish produces two real visits',()=>{const a=line(0,500,[500,500],[0,500],0),v=S.visits(a,pt(0),15).visits;assert.equal(v.length,2);eq(v[0].at,0);eq(v[1].at,a.total)});
test('radius boundary and threshold choice',()=>{let a=line(0,1000),b=line(-120,1000);assert.equal(S.visits(a,pt(300,34.98),35).visits.length,1);assert.equal(S.visits(a,pt(300,35.02),35).visits.length,0);assert.equal(obs(a,b,site(800),35,100).state,'shift');assert.equal(obs(a,b,site(800),35,130).state,'stable')});
test('separated reversals flag order, co-located controls do not',()=>{const a=line(0,1000),b=line(1000,0);assert.equal(S.audit(a,b,[site(50),site(900)]).reordered,true);assert.equal(S.audit(a,b,[site(50),site(50,1,'Food')]).reordered,false)});
test('antimeridian path stays local',()=>{let a=S.prepare([[0,179.99],[0,-179.99]]);eq(a.total,2223.902);eq(S.visits(a,[0,-180],5).visits[0].at,a.total/2)});
test('far-side and polar sites stay finite',()=>{let a=S.prepare([[89.99,-45],[89.99,45]]),s=S.visits(a,[-89.99,180],35);assert.ok(Number.isFinite(s.nearest)&&s.nearest>19e6);assert.equal(s.visits.length,0)});
test('subdivision preserves the same cumulative mark',()=>{let a=line(0,2000),b=line(0,10,90,700,1600,2000);eq(obs(a,b,site(801,10)).shift,0)});
test('bad lat/lon, all-identical courses, bad radii, mismatched limits rejected',()=>{for(const p of [[[0,0],[91,0]],[[0,0],[0,181]],[[0,0],[0,0]],[[0,0],[0,179]],[[0,0],[0,NaN]]])assert.throws(()=>S.prepare(p));const a=line(0,100);for(const r of [0,-10,501,NaN])assert.throws(()=>S.audit(a,a,[site(55)],r));assert.throws(()=>S.audit(a,a,[]));assert.throws(()=>S.audit(a,a,Array(251).fill(site(1))))});
test('accepts CSV quoting, BOM and reordered headings',()=>{assert.deepEqual(S.parseCSV('\ufefflon,name,lat\r\n10,"Creek, ""A""",-5\r\n'),[{name:'Creek, "A"',point:[-5,10]}])});
test('refuses broken headings and missing/invalid data',()=>{for(const text of ['name,lat,lat\nX,1,2','name,lat,lon\n,1,2','name,lat,lon\nX,0x10,2','name,lat,lon\nX,1,','name,lat,lon\n"bad,2,3','name,lat,lon\nX,1,222','name,lat,lon\nX,1,2,3'])assert.throws(()=>S.parseCSV(text))});
test('rejects same site duplicated but preserves two services at a location',()=>{let a=line(0,1000);assert.throws(()=>S.audit(a,a,[site(100),site(100,0,'water')]));assert.equal(S.audit(a,a,[site(100),site(100,0,'Food')]).rows.length,2)});
test('both CSVs include a physical checkpoint ID even for duplicate labels',()=>{let a=line(0,1000),r=S.audit(a,a,[site(100),site(800)]);for(const data of [S.callCSV(r,a.total),S.exportCSV(r)]){let [h,...rows]=S.columns(data),ix=h.indexOf('checkpoint_id');assert.ok(ix>=0);assert.deepEqual([...new Set(rows.map(row=>row[ix]))],['1','2']);assert.ok(!h.includes('lat')&&!h.includes('lon'))}});
test('audit export represents absent records and ambiguous shifts',()=>{let a=line(0,1000),b=line(0,1000,0),r=S.audit(a,b,[site(200),site(100,250)]);const [h,...rr]=S.columns(S.exportCSV(r));assert.equal(rr.length,5);for(const row of rr)assert.equal(row[h.indexOf('single_visit_delta_km')],'');assert.equal(rr.at(-1)[h.indexOf('visit')],'')});
test('chronological call sheet keeps all visits, omits misses, and closes every interval',()=>{let a=line(0,1000,0),r=S.audit(a,a,[site(750,0,'North'),site(250,0,'South'),site(330,180,'Off')]),v=S.callSheet(r,a.total);assert.deepEqual(v.map(x=>[x.name,x.pass]),[['South',1],['North',1],['North',2],['South',2]]);eq(v[0].since,250);eq(v.at(-1).until,250);eq(v.reduce((s,x)=>s+x.since,0)+v.at(-1).until,a.total);eq(v[0].until,v[1].since);assert.equal(S.columns(S.callCSV(r,a.total)).length,5)});
test('co-located calls have zero gap',()=>{const a=line(0,1000),r=S.audit(a,a,[site(250,0,'Food'),site(250,0,'Water')]);eq(S.callSheet(r,a.total)[0].until,0)});
test('1,000 geographic cases with analytically constructed cross-track offsets',()=>{
 const D=Math.PI/180,R=6371008.8;let seed=1123581321;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function dest(a,hd,m){let p=a[0]*D,l=a[1]*D,d=m/R,la=Math.asin(Math.sin(p)*Math.cos(d)+Math.cos(p)*Math.sin(d)*Math.cos(hd)),lo=l+Math.atan2(Math.sin(hd)*Math.sin(d)*Math.cos(p),Math.cos(d)-Math.sin(p)*Math.sin(la));return [la/D,((lo/D+540)%360)-180]}
 function heading(a,b){let x=a[0]*D,y=b[0]*D,l=(b[1]-a[1])*D;return Math.atan2(Math.sin(l)*Math.cos(y),Math.cos(x)*Math.sin(y)-Math.sin(x)*Math.cos(y)*Math.cos(l))}
 for(let i=0;i<1000;i++){let a=[(rnd()-.5)*176,i%10===0?179.999:(rnd()-.5)*360],hd=rnd()*2*Math.PI,len=500+rnd()*99500,k=len*(.01+rnd()*.98),off=[0,20,34.98,35.02,40][i%5],b=dest(a,hd,len),foot=dest(a,hd,k),p=dest(foot,heading(foot,b)+Math.PI/2,off),s=S.visits(S.prepare([a,b]),p,35);assert.equal(s.visits.length,off<=35?1:0);eq(s.nearest,off,.01);if(s.visits.length)eq(s.visits[0].at,k,.01)}
});
test('Pinewater demo exercises five decision types and prints all revised calls',()=>{const D=require('../src/demo'),a=S.prepare(D.old),b=S.prepare(D.next),r=S.audit(a,b,D.sites);assert.deepEqual(r.rows.map(s=>s.state),['stable','dropped','count','shift','shift','added']);assert.equal(S.callSheet(r,b.total).length,6)});
test('density limit is checked before processing a large station list; raw track cap enforced',()=>{const a=S.prepare(Array.from({length:10001},(_,i)=>pt(i)));assert.throws(()=>S.audit(a,a,Array.from({length:250},(_,i)=>site(i*10))),/many|dense|limit|simplify/i);assert.throws(()=>S.prepare(Array(80001).fill([0,0])))});
test('spreadsheet checkpoints: semicolon CSV with decimal commas or decimal points, quotes, BOM and Cyrillic',()=>{
 const t='\uFEFF"lat";"name";"lon"\r\n51,50;"Пункт; ""А""";-0,125\r\n.25;"Course start";-7.5';
 assert.deepEqual(S.parseCSV(t),[{name:'Пункт; "А"',point:[51.5,-.125]},{name:'Course start',point:[.25,-7.5]}]);
});
test('tab-separated import with reordered fields; no cross-locale guessing',()=>{
 assert.deepEqual(S.parseCSV('lon\tlat\tname\n2,11\t1,22\tA'),[{name:'A',point:[1.22,2.11]}]);
 for(const t of ['name;lat,lon\nA;1;2','name,lat,lon\nA,"2,5",1','name;lat;lon\nA;1,2.3;2','name\tlat\tlon\nA\t1,,2\t2'])assert.throws(()=>S.parseCSV(t));
 assert.throws(()=>S.parseCSV('name;lat;lon\nA;1;2\nB;1;700'),/record 2/);
});
test('dropped central stop grows the revised maximum; both route ends are included',()=>{
 const a=line(0,1000),b=line(0,[500,150],1000),r=S.audit(a,b,[site(500)]);
 const old=S.gapSheet(r,'old',a.total),rev=S.gapSheet(r,'next',b.total);
 assert.deepEqual(old.map(x=>[x.from.kind,x.to.kind]),[['start','checkpoint'],['checkpoint','finish']]);
 eq(S.longestGap(old).length,500);assert.equal(rev.length,1);
 assert.equal(rev[0].from.kind,'start');assert.equal(rev[0].to.kind,'finish');eq(rev[0].length,b.total);
});
test('original/revised CSV gaps preserve order, lap, distinct IDs and boundary types',()=>{
 const a=line(0,1000),b=line(0,1000,0),r=S.audit(a,b,[site(300,0,'Finish'),site(700,0,'Finish'),site(350,500,'Missed')]);
 const [header,...data]=S.columns(S.gapsCSV(r,a.total,b.total)),rows=data.map(r=>Object.fromEntries(r.map((x,i)=>[header[i],x])));
 const next=rows.filter(r=>r.revision==='revised'),old=rows.filter(r=>r.revision==='original');
 assert.equal(old.length,3);assert.equal(next.length,5);
 assert.deepEqual(next.map(x=>[x.to_type,x.to_checkpoint_id,x.to_visit]),[['checkpoint','1','1'],['checkpoint','2','1'],['checkpoint','2','2'],['checkpoint','1','2'],['finish','','']]);
 assert.equal(next[0].from_type,'start');assert.equal(next[0].from_checkpoint_id,'');assert.equal(next[0].from_name,'');assert.equal(next[2].gap_km,'0.6');assert.equal(next.at(-1).to_km,'2');
});
test('legs partition every route; coincident/start/finish sites and absent sites invent no distance',()=>{
 const a=line(0,1000,0),b=line(0,500),r=S.audit(a,b,[site(0,0,'A'),site(0,0,'B'),site(1000),site(700,1000)]);
 for(const [side,total] of [['old',a.total],['next',b.total]]){
  const gaps=S.gapSheet(r,side,total);
  assert.ok(gaps.every(g=>g.length>=0));eq(gaps.reduce((s,g)=>s+g.length,0),total);assert.equal(gaps[0].length,0);assert.equal(gaps[1].length,0);
  for(let i=1;i<gaps.length;i++)assert.equal(gaps[i-1].to,gaps[i].from);
 }
 assert.throws(()=>S.gapSheet(r,'bad',0));assert.equal(S.longestGap([{length:20,id:'early'},{length:0},{length:20,id:'late'}]).id,'early');
});
test('gap CSV neutralizes formula-like endpoint labels but does not alter numeric fields',()=>{
 const a=line(0,900),r=S.audit(a,a,[site(500,0,'=Name')]),txt=S.gapsCSV(r,a.total,a.total);
 assert.ok(txt.includes('"\'=Name"'));assert.ok(txt.includes('"0.5"'));assert.ok(!txt.includes('"=Name"'));
});
