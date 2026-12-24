'use strict';
const StationShift=(()=>{
 const R=6371008.8,rad=Math.PI/180,cap={points:80000,sites:250,pairs:4000000};
 function valid(p){if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>90||Math.abs(p[1])>180)throw Error('Invalid WGS84 coordinate.');return p;}
 function vector(p){valid(p);let a=p[0]*rad,b=p[1]*rad,c=Math.cos(a);return [c*Math.cos(b),c*Math.sin(b),Math.sin(a)];}
 const chord=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const angle=d=>2*Math.asin(Math.min(1,d/2)),meters=(a,b)=>R*angle(chord(vector(a),vector(b)));
 function prepare(points){if(!Array.isArray(points)||points.length<2||points.length>cap.points)throw Error('Choose a continuous course with 2–80,000 points.');const vectors=points.map(vector),seg=[];let total=0,longest=0;
   for(let i=1;i<vectors.length;i++){let a=vectors[i-1],b=vectors[i],ang=angle(chord(a,b));if(ang<1e-12)continue;if(ang>Math.PI/2)throw Error('Segment exceeds a quarter of Earth.');let ca=Math.cos(ang),sa=Math.sin(ang);seg.push({a,b,u:a.map((v,k)=>(b[k]-v*ca)/sa),ang,m:total});total+=ang*R;longest=Math.max(longest,ang*R);}
   if(!seg.length)throw Error('Course has no measurable length.');return {points,seg,total,longest};
 }
 function visits(course,point,radius){const p=vector(point),lim=2*Math.sin(radius/(2*R)),entries=[];let prevInside=false,best=Infinity;
   for(const s of course.seg){let t=Math.atan2(dot(p,s.u),dot(p,s.a));if(t<=0||t>=s.ang)t=chord(p,s.a)<=chord(p,s.b)?0:s.ang;
     const q=t===0?s.a:t===s.ang?s.b:s.a.map((a,k)=>a*Math.cos(t)+s.u[k]*Math.sin(t));const d=chord(p,q),near=d<=lim+2e-12;best=Math.min(best,d);
     if(near){const hit={at:s.m+t*R,offset:angle(d)*R};if(!prevInside||!entries.length)entries.push(hit);else if(hit.offset<entries.at(-1).offset-.001)entries[entries.length-1]=hit;}
     prevInside=near&&chord(p,s.b)<=lim+2e-12;
   }return {visits:entries,nearest:angle(best)*R};
 }
 function audit(a,b,sites,radius=35,threshold=100){if(!Number.isFinite(radius)||radius<5||radius>500||!Number.isFinite(threshold)||threshold<1||threshold>10000)throw Error('Use radius 5–500 m and shift threshold 1–10,000 m.');
   if(!Array.isArray(sites)||!sites.length||sites.length>cap.sites)throw Error('Provide 1–250 named checkpoints.');if((a.seg.length+b.seg.length)*sites.length>cap.pairs)throw Error('Too many segment/site comparisons. Simplify the track or split the checkpoint list.');
   const seen=new Set();const rows=sites.map((s,index)=>{valid(s.point);if(typeof s.name!=='string'||!s.name.trim()||s.name.length>160||/[\x00-\x1F]/.test(s.name))throw Error('Invalid checkpoint label.');
     const key=JSON.stringify([s.name.trim().toLowerCase(),...s.point]);if(seen.has(key))throw Error('Duplicate checkpoint: supply one row per physical site.');seen.add(key);
     const old=visits(a,s.point,radius),next=visits(b,s.point,radius),n=old.visits.length,m=next.visits.length;
     const shift=n===1&&m===1?next.visits[0].at-old.visits[0].at:null;
     const state=!n&&!m?'neither':n&&!m?'dropped':!n&&m?'added':n!==m?'count':n>1?'repeat':Math.abs(shift)>=threshold?'shift':'stable';return {index,name:s.name,point:s.point,old,next,state,shift};
   });const singles=rows.filter(r=>r.shift!==null).sort((a,b)=>a.old.visits[0].at-b.old.visits[0].at);let reordered=false;
   for(let i=0;i<singles.length;i++)for(let j=i+1;j<singles.length;j++)if(singles[j].old.visits[0].at-singles[i].old.visits[0].at>radius*2&&singles[i].next.visits[0].at-singles[j].next.visits[0].at>radius*2)reordered=true;
   return {rows,radius,threshold,reordered};
 }
 function columns(text){if(typeof text!=='string'||text.length>150000)throw Error('CSV exceeds limit.');text=text.replace(/^\uFEFF/,'');const out=[];let row=[],field='',q=false,closed=false;
    const push=()=>{row.push(field);field='';closed=false;},end=()=>{push();if(row.some(s=>s.trim()))out.push(row);row=[];if(out.length>251)throw Error('At most 250 sites.');};
    for(let i=0;i<text.length;i++){let c=text[i];if(q){if(c!=='"')field+=c;else if(text[i+1]==='"'){field+='"';i++;}else{q=false;closed=true;}continue;}
     if(c===',')push();else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;end();}else if(closed||c==='"'&&field)throw Error('Invalid CSV quote.');else if(c==='"')q=true;else field+=c;
    }if(q)throw Error('Unclosed CSV quote.');end();return out;
 }
 function num(v){if(typeof v!=='string'||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(v.trim()))throw Error('Missing or invalid coordinate.');return Number(v.trim());}
 function parseCSV(text){const rs=columns(text),h=(rs.shift()||[]).map(x=>x.trim().toLowerCase());if(h.length!==3||['name','lat','lon'].some(k=>!h.includes(k)))throw Error('Use exactly name,lat,lon.');return rs.map(r=>{if(r.length!==3)throw Error('Unexpected CSV column count.');const name=r[h.indexOf('name')].trim();if(!name||name.length>160||/[\x00-\x1f]/.test(name))throw Error('Invalid checkpoint name.');return {name,point:valid([num(r[h.indexOf('lat')]),num(r[h.indexOf('lon')])])};});}
 function callSheet(r,total){const all=r.rows.flatMap(s=>s.next.visits.map((v,i)=>({index:s.index,name:s.name,pass:i+1,visits:s.next.visits.length,at:v.at,offset:v.offset,state:s.state}))).sort((a,b)=>a.at-b.at||a.index-b.index||a.pass-b.pass);
 return all.map((v,i)=>({...v,since:v.at-(i?all[i-1].at:0),until:(i+1<all.length?all[i+1].at:total)-v.at}));}
 const km=m=>Number((m/1000).toFixed(3)), met=m=>Number(m.toFixed(1));
 const csvVal=x=>{let s=String(x??'');if(typeof x==='string'&&/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const csv=rows=>rows.map(r=>r.map(csvVal).join(',')).join('\r\n')+'\r\n';
 function exportCSV(rep){const out=[['checkpoint','status','revision','visit','distance_km','offset_m','nearest_m','single_visit_delta_km','checkpoint_id']];
 for(const s of rep.rows)for(const side of ['old','next']){const v=s[side];(v.visits.length?v.visits:[null]).forEach((h,k)=>out.push([s.name,s.state,side==='old'?'original':'revised',h?k+1:'',h?km(h.at):'',h?met(h.offset):'',met(v.nearest),side==='next'&&s.shift!==null?km(s.shift):'',s.index+1]));}return csv(out);}
 function callCSV(rep,total){return csv([['checkpoint','visit','visits_at_site','distance_km','km_since_previous_or_start','km_to_next_or_finish','offset_m','revision_flag','checkpoint_id'],...callSheet(rep,total).map(v=>[v.name,v.pass,v.visits,km(v.at),km(v.since),km(v.until),met(v.offset),v.state,v.index+1])]);}
 return {EARTH:R,cap,valid,num,columns,parseCSV,prepare,visits,audit,meters,callSheet,callCSV,exportCSV};
})();
if(typeof module==='object'&&module.exports)module.exports=StationShift;

