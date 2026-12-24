'use strict';
const Demo=(()=>{
 const nodes={A:[0,.4],B:[.65,.65],C:[1,1.1],D:[1.8,1.45],E:[2.25,1.2],F:[3,1.25],G:[3.5,1.7],H:[4.25,1.45],I:[4.9,.95],J:[5.35,.75],K:[5.75,.1],L:[6,-.75],M:[6.7,-.9],N:[7.35,-.5],O:[7.75,0],P:[8.65,.25],Q:[1.7,.65],R:[2.05,0],S:[2.85,-.45],T:[3.5,-.5],U:[4,-.2],V:[4.45,-.35],W:[4.7,.05],X:[5.75,1.65],Y:[6.15,1.85],Z:[6.5,2.1],AA:[6.55,-.1],AB:[7.1,-.2]};
 const geo=([x,y])=>[1+y/110.9,3+x/111.2];
 function make(ids){const names=ids.split(' '),points=[geo(nodes[names[0]])];for(let j=1;j<names.length;j++){const prev=names[j-1],next=names[j],a=nodes[prev],b=nodes[next],d=prev>next?-1:1,seed=(prev+next).split('').reduce((s,c)=>s+c.charCodeAt(0),0)*.12;for(let k=1;k<=12;k++){const t=k/12,phase=d<0?1-t:t,w=d*Math.sin(Math.PI*t)*(.025*Math.sin(phase*16+seed)+.018*Math.sin(phase*7+seed));points.push(geo([a[0]+(b[0]-a[0])*t-(b[1]-a[1])*w,a[1]+(b[1]-a[1])*t+(b[0]-a[0])*w]));}}return points;}
 return {old:make('A B C D E F G H I J K L M N O P'),next:make('A B C Q R S T U V W I J X Y Z Y X J K AA AB N O P'),sites:[['Meadow gate','B'],['Birch bridge','G'],['Lookout lay-by','J'],['Quarry shelter','N'],['Finish arch','P'],['South meadow','T']].map(([name,key])=>({name,point:geo(nodes[key])}))};})();
if(typeof module==='object'&&module.exports)module.exports=Demo;
