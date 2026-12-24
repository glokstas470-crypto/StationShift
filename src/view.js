'use strict';
function renderReport(model,opts){
 const {a,b,report:r,names,demo}=model;
 const u=opts.unit==='mi'?'mi':'km',div=u==='mi'?1609.344:1000;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const f=(m,n=2)=>(m/div).toFixed(n),signed=(m,n=2)=>(m>0?'+':m<0?'−':'')+f(Math.abs(m),n);
 const states={stable:'Stable',shift:'Shifted',repeat:'Repeat visit',count:'Visit count changed',dropped:'Revised miss',added:'Newly reached',neither:'Missed by both'};
 const badge=k=>'<span class="badge '+esc(k)+'">'+esc(states[k]||k)+'</span>';
 const calls=StationShift.callSheet(r,b.total), changed=r.rows.filter(x=>x.state!=='stable').length;
 const pt=s=>'<span class="station-num">'+String(s.index+1).padStart(2,'0')+'</span><strong>'+esc(s.name)+'</strong>';
 function metric(title,value,detail,accent=false){return '<div class="metric'+(accent?' accent':'')+'"><span class="micro">'+title+'</span><strong>'+value+'</strong><span class="detail">'+detail+'</span></div>';}
 const seg='<div class="seg" role="group" aria-label="Map layout">'+['overlay','split'].map(v=>'<button data-view="'+v+'" aria-pressed="'+(opts.view===v)+'">'+(v==='overlay'?'Overlay':'Split')+'</button>').join('')+'</div>';
 function map(){const split=opts.view==='split',W=split?500:1000,H=275,P=34,lon=a.points[0][1];
  let lo=Infinity,hi=-Infinity;for(const course of [a,b])for(const p of course.points){lo=Math.min(lo,p[0]);hi=Math.max(hi,p[0]);}
  const cos=Math.max(.00001,Math.cos((lo+hi)*Math.PI/360));
  const xy=p=>[(((p[1]-lon+540)%360)-180)*cos,-p[0]];
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  for(const course of [a,b])for(const p of course.points){const [x,y]=xy(p);xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);}
  const scale=Math.min((W-2*P)/Math.max(.0000001,xmax-xmin),(H-2*P)/Math.max(.0000001,ymax-ymin));
  const proj=p=>{const [x,y]=xy(p);return [W/2+(x-(xmin+xmax)/2)*scale,H/2+(y-(ymin+ymax)/2)*scale];};
  const lines=[a,b].map(c=>{const pts=c.points,step=Math.max(1,Math.ceil(pts.length/4000));return pts.filter((p,i)=>!(i%step)||i===pts.length-1).map(p=>proj(p).map(q=>q.toFixed(2)).join(',')).join(' ');});
  const markers=r.rows.map(s=>({s,q:proj(s.point)})), visible=markers.filter(({q:[x,y]})=>x>=8&&x<W-8&&y>=8&&y<H-8),many=visible.length>50;
  function frame(mode){const which=mode===0?'ORIGINAL':mode===1?'REVISED':'COMPARISON',id='ss-grid-'+mode;
   const path=(i,color,w,dash)=>'<polyline points="'+lines[i]+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" '+(dash?'stroke-dasharray="7 6"':'')+'/>';
   return '<div class="mapframe"><span class="maptag">'+which+' &nbsp; / &nbsp; PLAN VIEW</span><svg class="route-svg" role="img" aria-label="'+which+' course diagram; numbered station positions are identified in the ledger" viewBox="0 0 '+W+' '+H+'"><defs><pattern id="'+id+'" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#cbd3bd" stroke-width="0.8"/></pattern></defs><rect width="100%" height="100%" fill="url(#'+id+')"/>'+(mode!==0?path(1,'#277461',mode===2?5:4,false):'')+(mode!==1?path(0,'#a25335',3,true):'')+visible.map(({s,q:[x,y]})=>'<g transform="translate('+x.toFixed(2)+' '+y.toFixed(2)+')"><title>'+esc(s.name)+' · '+esc(states[s.state])+'</title><circle r="'+(many?3:9)+'" fill="#fcfbf7" stroke="#214b3b" stroke-width="1.7"/>'+(many?'':'<text y="3.3" text-anchor="middle" fill="#193e31" font-family="monospace" font-size="9" font-weight="bold">'+(s.index+1)+'</text>')+'</g>').join('')+'<g transform="translate('+(W-22)+' 12)" fill="#436257"><path d="M0 4l-3 9 3-2 3 2Z"/><text y="0" text-anchor="middle" font-size="8" font-family="sans-serif">N</text></g></svg></div>';}
  return '<div class="plot'+(split?' split':'')+'">'+(split?frame(0)+frame(1):frame(2))+'</div><p class="mapnote">North up · schematic route geometry, not a navigation map.'+(split?' Both panels use the same scale.':'')+(visible.length<markers.length?' '+(markers.length-visible.length)+' station(s) outside the course view.':'')+'</p>';
 }
 const visits=v=>{const n=v.visits.length;if(n===0)return 'Miss <small>('+Math.round(v.nearest)+' m away)</small>';return v.visits.slice(0,6).map(h=>f(h.at)).join(' · ')+(n>6?' … ('+n+' visits)':'');};
 const ledger=r.rows.map(s=>'<tr><td>'+pt(s)+'</td><td>'+badge(s.state)+'</td><td class="num">'+visits(s.old)+'</td><td class="num">'+visits(s.next)+'</td><td class="num">'+(s.shift===null?'—':signed(s.shift,3))+'</td></tr>').join('');
 const callrows=calls.slice(0,500).map(v=>'<tr><td>'+pt(v)+'</td><td class="num">'+v.pass+'/'+v.visits+'</td><td class="num">'+f(v.at)+'</td><td class="num">'+f(v.since)+'</td><td class="num">'+f(v.until)+'</td><td class="num">'+Math.round(v.offset)+' m</td></tr>').join('');
 const head=(eye,title,extra='')=>'<div class="sectionhead"><div><p class="eyebrow">'+eye+'</p><h2>'+title+'</h2></div>'+extra+'</div>';
 const table=(cols,body)=>'<div class="tablewrap"><table><thead><tr>'+cols.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
 // Compare the longest legs, not assumed one-to-one matches across revisions.
 const endpoint=v=>v.kind==='start'?'Course start':v.kind==='finish'?'Course finish':pt(v)+(v.visits>1?' (pass '+v.pass+'/'+v.visits+')':'');
 const summary=[['Original','old',a.total],['Revised','next',b.total]].map(([label,side,total])=>{
  const gaps=StationShift.gapSheet(r,side,total),g=StationShift.longestGap(gaps);
  return {label,g,empty:gaps.length===1};
 });
 const summaryRows=summary.map(({label,g,empty})=>'<tr><th scope="row">'+label+'</th><td>'+endpoint(g.from)+'</td><td>'+endpoint(g.to)+'</td><td class="num">'+f(g.from.at)+'–'+f(g.to.at)+'</td><td class="num"><strong>'+f(g.length)+'</strong></td></tr>').join('');
 const gapBrief='<section id="gap-brief" class="panel">'+head('04 / STOP SPACING','Longest gap between listed stops')+
  '<p class="note">Start and finish count as boundaries. The longest gap on the revised course is <strong>'+f(summary[1].g.length)+' '+u+'</strong> ('+signed(summary[1].g.length-summary[0].g.length)+' '+u+' vs original maximum). These may be different legs.</p>'+
  table(['Course','From','To','Route marks ('+u+')','Gap ('+u+')'],summaryRows)+
  (summary.some(x=>x.empty)?'<p class="notice">'+summary.filter(x=>x.empty).map(x=>x.label).join(' and ')+': no listed stops reached. The entire course is one gap.</p>':'')+
  '<p class="mapnote">Measured along the GPX between closest approaches, not a claim about water, staffing or access. For equal maxima the first is shown. Gap sheet CSV lists every leg of both courses.</p></section>';
 const distance='<small>'+u+'</small>';
 document.getElementById('result').innerHTML='<div class="ribbon"><span class="eyebrow">BRIEF SUMMARY</span><span class="tag">'+(demo?'FICTIONAL DEMO':'IMPORTED COURSES')+'</span></div><div class="metrics">'+metric('ORIGINAL COURSE',f(a.total)+' '+distance,'Baseline distance')+metric('REVISED COURSE',f(b.total)+' '+distance,signed(b.total-a.total)+' '+u+' vs original')+metric('REVIEW FLAGS',changed+' <small>/ '+r.rows.length+'</small>','Stations not marked stable',true)+metric('REVISED CALLS',calls.length,'Total station visits')+'</div><section class="panel">'+head('01 / COURSE GEOMETRY','Route comparison',seg)+'<div class="legend"><span class="key old">Original: '+esc(names[0])+'</span><span class="key">Revised: '+esc(names[1])+'</span></div>'+map()+(Math.max(a.longest,b.longest)>2000?'<p class="notice">Sparse track: at least one edge exceeds 2 km; verify it follows the actual route.</p>':'')+'</section><section class="panel">'+head('02 / STATION AUDIT','Checkpoint ledger')+'<p class="note">Distances mark closest approach during each visit. Radius: '+r.radius+' m. Shift threshold: '+r.threshold+' m. A positive shift means later on the revised course.</p>'+(r.reordered?'<p class="notice"><strong>Order change:</strong> Single-visit checkpoints no longer follow the same sequence.</p>':'')+table(['Station','Finding','Original ('+u+')','Revised ('+u+')','Shift ('+u+')'],ledger)+'</section><section class="panel">'+head('03 / REVISED COURSE','Crew call sheet')+'<p class="note"><b>Original:</b> '+esc(names[0])+' &nbsp; <b>Revised:</b> '+esc(names[1])+'</p>'+(calls.length>500?'<p class="notice">PARTIAL PREVIEW / PRINT. First 500 visits only. Download the call sheet CSV for the complete sequence.</p>':'')+'<p class="note">In course order. First gap is from the start; last gap is to the finish. Missed stations are listed in the ledger, not called.</p>'+(calls.length?table(['Station','Pass','At ('+u+')','Since previous ('+u+')','To next ('+u+')','Offset'],callrows):'<p class="empty">The revised course does not reach any stations within the chosen radius.</p>')+(calls.length>500?'<p class="notice">First 500 visits shown. Download the call sheet CSV for all visits.</p>':'')+'</section>'+gapBrief;
}
