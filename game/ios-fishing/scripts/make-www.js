// Bundles the RevenueCat bridge (src/iap.js) and the map (src/map.js) into www/. The app itself is www/index.html.
const path=require('path'),fs=require('fs');
const root=path.join(__dirname,'..'),out=path.join(root,'www'),esb=require('esbuild');
['iap','map'].forEach(n=>esb.buildSync({entryPoints:[path.join(root,'src',n+'.js')],bundle:true,format:'iife',minify:true,outfile:path.join(out,n+'.js')}));
fs.copyFileSync(path.join(root,'node_modules','leaflet','dist','leaflet.css'),path.join(out,'leaflet.css'));
const k=JSON.parse(fs.readFileSync(path.join(root,'iap-config.json'),'utf8')).revenueCatPublicKey;
if(/PASTE/.test(k))console.warn('WARNING: iap-config.json still has the placeholder key; the subscription screen will say "not ready".');
console.log('www ready: iap.js, map.js, leaflet.css');
