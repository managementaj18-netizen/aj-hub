// Bundles the RevenueCat bridge (src/iap.js) into www/iap.js. The app itself is www/index.html.
const path=require('path'),fs=require('fs');
const out=path.join(__dirname,'..','www');
require('esbuild').buildSync({entryPoints:[path.join(__dirname,'..','src','iap.js')],bundle:true,format:'iife',minify:true,outfile:path.join(out,'iap.js')});
const k=JSON.parse(fs.readFileSync(path.join(__dirname,'..','iap-config.json'),'utf8')).revenueCatPublicKey;
if(/PASTE/.test(k))console.warn('WARNING: iap-config.json still has the placeholder key; the subscription screen will say "not ready".');
console.log('www/iap.js ready');
