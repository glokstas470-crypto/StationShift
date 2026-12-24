'use strict';
const GPXInput={parse(text){
 if(typeof text!=='string'||text.length>12000000||/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text))throw Error('GPX must be ≤12 MB without DTD/entity declarations.');
 const doc=new DOMParser().parseFromString(text,'application/xml'),r=doc.documentElement;
 if(doc.getElementsByTagName('parsererror').length||r.localName!=='gpx'||!['http://www.topografix.com/GPX/1/1','http://www.topografix.com/GPX/1/0',null,''].includes(r.namespaceURI))throw Error('Expected valid GPX XML.');
 const children=(e,n)=>Array.from(e.children).filter(x=>x.localName===n&&x.namespaceURI===r.namespaceURI),name=e=>children(e,'name')[0]?.textContent.trim().slice(0,160)||'',point=e=>StationShift.valid([StationShift.num(e.getAttribute('lat')),StationShift.num(e.getAttribute('lon'))]);
 let n=0;const options=[];function add(el,tag,nm){const c=children(el,tag);n+=c.length;if(n>80000)throw Error('Too many points.');if(c.length>=2)options.push({name:nm,points:c.map(point)});}
 children(r,'trk').forEach((trk,i)=>{let ss=children(trk,'trkseg');ss.forEach((s,j)=>add(s,'trkpt',(name(trk)||'Track '+(i+1))+(ss.length>1?' · segment '+(j+1)+'/'+ss.length:'')));});children(r,'rte').forEach((x,i)=>add(x,'rtept',name(x)||'Route '+(i+1)));
 if(!options.length)throw Error('No continuous track or route of at least two points.');const sites=children(r,'wpt').filter(w=>name(w)).map(w=>({name:name(w),point:point(w)}));if(sites.length>250)throw Error('More than 250 named waypoints.');if(options.length>1)options.forEach((o,i)=>{o.name='['+(i+1)+'/'+options.length+'] '+o.name;});return {options,sites};
}};
