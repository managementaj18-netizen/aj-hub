// Builds ./www: the notebook app that goes INSIDE the iPhone app (works without internet).
// pdf.js files are copied as .js (the iOS web view may not know the .mjs file type).
const fs=require('fs'),path=require('path');
const pub=path.join(__dirname,'..','..','public');
const src=[path.join(pub,'notes'),path.join(pub,'try-6d7b31c6ea','notes')].find(d=>fs.existsSync(path.join(d,'index.html')));
if(!src)throw new Error('notes/index.html not found');
const out=path.join(__dirname,'..','www');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(path.join(out,'lib'),{recursive:true});
let html=fs.readFileSync(path.join(src,'index.html'),'utf8');
html=html.replace('<meta name="robots" content="noindex,nofollow">\n','');
html=html.replace('./lib/pdf.min.mjs','./lib/pdf.min.js').replace('./lib/pdf.worker.min.mjs','./lib/pdf.worker.min.js');
if(html.includes('.mjs'))throw new Error('.mjs reference left');
// PAID app (one-time price in App Store Connect): no In-App Purchase, so window.SA_IAP is never defined and every feature is unlocked.
fs.writeFileSync(path.join(out,'index.html'),html);
fs.copyFileSync(path.join(src,'i18n.js'),path.join(out,'i18n.js'));
let m=fs.readFileSync(path.join(src,'lib','pdf.min.mjs'),'utf8').replace(/pdf\.worker\.mjs/g,'pdf.worker.min.js');
fs.writeFileSync(path.join(out,'lib','pdf.min.js'),m);
fs.copyFileSync(path.join(src,'lib','pdf.worker.min.mjs'),path.join(out,'lib','pdf.worker.min.js'));
fs.copyFileSync(path.join(src,'lib','PDFJS-LICENSE.txt'),path.join(out,'lib','PDFJS-LICENSE.txt'));
console.log('www ready from',path.relative(pub,src));
