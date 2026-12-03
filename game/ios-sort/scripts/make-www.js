// Builds ./www: the game file that goes INSIDE the iPhone app (plays without internet).
// Run:  npm run web      (the Mac steps in README.md do this for you)
const fs=require('fs'),path=require('path');
const pub=path.join(__dirname,'..','..','public'),out=path.join(__dirname,'..','www');
const src=[path.join(pub,'sort','index.html'),path.join(pub,'try-6d7b31c6ea','sort','index.html')].find(f=>fs.existsSync(f));
if(!src)throw new Error('Juice Sort index.html not found');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
let html=fs.readFileSync(src,'utf8');
// no Google Fonts inside the app: iPhone has its own Khmer and English fonts (the CSS already falls back to system-ui)
html=html.replace(/<link[^>]*fonts\.googleapis\.com[^>]*>\n?/,'');
if(html.includes('fonts.googleapis.com'))throw new Error('Google Fonts link still there');
html=html.replace('<meta name="robots" content="noindex,nofollow">\n','');
fs.writeFileSync(path.join(out,'index.html'),html);
console.log('www ready from',path.relative(pub,src));
