// Builds www/ from ../public: the same page as the website, but calling the live API by absolute URL (no service worker).
const fs=require('fs'),path=require('path');
const pub=path.join(__dirname,'..','..','public'),out=path.join(__dirname,'..','www');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
let h=fs.readFileSync(path.join(pub,'index.html'),'utf8');
h=h.replace('<head>','<head><script>window.API_BASE="https://translate-3iv.pages.dev";window.IS_APP=true;</script>');
h=h.replace(/<link[^>]*rel="manifest"[^>]*>/,'');
fs.writeFileSync(path.join(out,'index.html'),h);
['icon-192.png','icon-512.png'].forEach(f=>fs.copyFileSync(path.join(pub,f),path.join(out,f)));
console.log('www ready');
