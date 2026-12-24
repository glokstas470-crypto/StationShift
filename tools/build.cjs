'use strict';
const f=require('node:fs'),p=require('node:path'),root=p.resolve(__dirname,'..'),read=name=>f.readFileSync(p.join(root,'src',name),'utf8');
const html=read('shell.html').replace('/*__STYLE__*/',()=>read('style.css')+'\n@media print{body.stale-report #result{display:none!important}}').replace('/*__SCRIPT__*/',()=>['core.js','io.js','demo.js','view.js','ui.js'].map(read).join('\n'));
const file=p.join(root,'station-shift.html');if(process.argv.includes('--check')){if(f.readFileSync(file,'utf8')!==html)throw Error('Stale single-file build');}else f.writeFileSync(file,html);

