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
// In-App Purchase bridge: bundle src/iap.js (RevenueCat) into www/iap.js; the Pro unlock only exists inside the iPhone app
require('esbuild').buildSync({entryPoints:[path.join(__dirname,'..','src','iap.js')],bundle:true,format:'iife',minify:true,outfile:path.join(out,'iap.js')});
const rc=JSON.parse(fs.readFileSync(path.join(__dirname,'..','iap-config.json'),'utf8')).revenueCatPublicKey;
if(/PASTE/.test(rc))console.warn('WARNING: iap-config.json still has the placeholder key; the Pro screen will say "not available".');
const cfg='<script>window.SA_RC_KEY='+JSON.stringify(rc)+';</script>\n<script src="iap.js"></script>\n';
const si=html.indexOf('<script');if(si<0)throw new Error('no script tag');
html=html.slice(0,si)+cfg+html.slice(si);
fs.writeFileSync(path.join(out,'index.html'),html);
fs.copyFileSync(path.join(src,'i18n.js'),path.join(out,'i18n.js'));
let m=fs.readFileSync(path.join(src,'lib','pdf.min.mjs'),'utf8').replace(/pdf\.worker\.mjs/g,'pdf.worker.min.js');
fs.writeFileSync(path.join(out,'lib','pdf.min.js'),m);
fs.copyFileSync(path.join(src,'lib','pdf.worker.min.mjs'),path.join(out,'lib','pdf.worker.min.js'));
fs.copyFileSync(path.join(src,'lib','PDFJS-LICENSE.txt'),path.join(out,'lib','PDFJS-LICENSE.txt'));
console.log('www ready from',path.relative(pub,src));
