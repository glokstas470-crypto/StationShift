'use strict';
(()=>{
 const $=id=>document.getElementById(id),files={old:null,new:null},serial={old:0,new:0};let version=0,model=null,dirty=false;const opts={unit:'km',view:'overlay'};
 function lock(v){dirty=v;for(const id of ['csv','calls-csv','gaps-csv','print'])$(id).disabled=v;$('stale').hidden=!v;document.body.classList.toggle('stale-report',v);}
 function msg(t){$('status').textContent=t;}
 function invalidate(){version++;lock(true);}
 function show(a,b,sites,radius,threshold,names,demo){let aa=StationShift.prepare(a),bb=StationShift.prepare(b);const report=StationShift.audit(aa,bb,sites,radius,threshold);model={a:aa,b:bb,report,names,demo};renderReport(model,opts);lock(false);}
 function demo(){version++;show(Demo.old,Demo.next,Demo.sites,35,100,['Pinewater / original','Pinewater / revised'],true);msg('Fictional demonstration, not a route for navigation.');}
 $('demo').onclick=demo;$('open-import').onclick=()=>{const p=$('import-panel');p.hidden=!p.hidden;$('open-import').setAttribute('aria-expanded',String(!p.hidden));if(!p.hidden)$('old-file').focus();};
 for(const side of ['old','new']){$(side+'-file').onchange=async()=>{invalidate();const gen=++serial[side],f=$(side+'-file').files[0],s=$(side+'-tracks');files[side]=null;s.disabled=true;s.replaceChildren();if(!f)return;
   try{if(f.size>12000000)throw Error('File exceeds 12 MB.');const p=GPXInput.parse(await f.text());if(gen!==serial[side])return;files[side]={...p,file:f.name};for(const [i,x] of p.options.entries())s.add(new Option(x.name+' ('+x.points.length+' pts)',String(i)));s.disabled=p.options.length===1;msg('File read locally. Select the intended track or segment.');}catch(e){if(gen===serial[side])msg(e.message);}
 };$(side+'-tracks').onchange=invalidate;}
 for(const id of ['radius','shift'])$(id).oninput=invalidate;$('station-file').onchange=invalidate;
 $('analyze').onclick=async()=>{const button=$('analyze'),v=version;button.disabled=true;try{if(!files.old||!files.new)throw Error('Choose two valid GPX files.');const f=$('station-file').files[0];if(f&&f.size>150000)throw Error('CSV exceeds 150 KB.');const sites=f?StationShift.parseCSV(await f.text()):files.old.sites;if(v!==version)throw Error('Inputs changed; try again.');if(!sites.length)throw Error('Provide a name,lat,lon CSV or an original GPX with named waypoints.');const a=files.old.options[+$('old-tracks').value],b=files.new.options[+$('new-tracks').value];show(a.points,b.points,sites,Number($('radius').value),Number($('shift').value),[files.old.file+' / '+a.name,files.new.file+' / '+b.name],false);msg('Compared locally.');}catch(e){lock(true);msg(e.message);}finally{button.disabled=false;}};
 function save(content,filename){if(!model||dirty)return;let href=URL.createObjectURL(new Blob(['\uFEFF',content],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=href;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),750);}
 $('csv').onclick=()=>save(StationShift.exportCSV(model.report),'stationshift-checkpoint-brief.csv');$('calls-csv').onclick=()=>save(StationShift.callCSV(model.report,model.b.total),'stationshift-revised-call-sheet.csv');$('gaps-csv').onclick=()=>save(StationShift.gapsCSV(model.report,model.a.total,model.b.total),'stationshift-course-gaps.csv');$('print').onclick=()=>{if(!dirty)window.print();};
 document.addEventListener('click',ev=>{const btn=ev.target.closest?.('[data-view],[data-unit]');if(!btn)return;const type=btn.hasAttribute('data-view')?'view':'unit';opts[type]=btn.dataset[type];if(model)renderReport(model,opts);document.querySelectorAll('[data-'+type+']').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[type]===opts[type])));});
 demo();
})();
