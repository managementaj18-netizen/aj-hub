// Builds ./www: the Laundry Pro files that go INSIDE the iPhone app (so the screen opens fast).
// Run:  npm run web
const fs=require('fs'),path=require('path');
const pub=path.join(__dirname,'..','..','..','laundrypro','public'),out=path.join(__dirname,'..','www');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
['i18n.js','lp-i18n.js','icon-192.png','icon-512.png','apple-touch-icon.png','logo-for-light.svg','logo-for-dark.svg'].forEach(f=>{if(fs.existsSync(path.join(pub,f)))fs.copyFileSync(path.join(pub,f),path.join(out,f))});
let html=fs.readFileSync(path.join(pub,'index.html'),'utf8');
// no Google Fonts inside the app (it would send the user's address to Google)
html=html.replace(/<link[^>]*fonts\.googleapis\.com[^>]*>\n?/g,'').replace(/<link[^>]*fonts\.gstatic\.com[^>]*>\n?/g,'');
if(html.includes('fonts.g'))throw new Error('Google Fonts link still there');
// no web manifest / service worker inside the app
html=html.replace(/<link rel="manifest"[^>]*>\n?/,'');
const sw=html.length;html=html.replace(/if\("serviceWorker" in navigator[^\n]*\n/,'');if(html.length===sw)throw new Error('service worker line not found');
// inside the app the data service must use the real internet address; trial / payment wording is hidden
const neutral={en:{btn_signup:'Create account',no_account:'New shop? Create an account',trial_over_t:'Account not active',trial_over_m:'This account is not active. Please contact support.'},
 km:{btn_signup:'បង្កើតគណនី',no_account:'ហាងថ្មី? បង្កើតគណនី',trial_over_t:'គណនីមិនទាន់សកម្ម',trial_over_m:'គណនីនេះមិនទាន់សកម្មទេ។ សូមទាក់ទងផ្នែកជំនួយ។'}};
const tag='<script src="i18n.js"></script><script src="lp-i18n.js"></script>';
if(!html.includes(tag))throw new Error('i18n script tags not found');
html=html.replace(tag,'<script>window.SORAMMA_API="https://laundrypro.soramma.app";window.SA_IOS=true;</script>'+tag+'<script>(function(){var N='+JSON.stringify(neutral)+',T=window.AJL_T;if(!T)return;Object.keys(N).forEach(function(l){if(!T[l])T[l]={};Object.keys(N[l]).forEach(function(k){T[l][k]=N[l][k]})})})();</script>');
fs.writeFileSync(path.join(out,'index.html'),html);
console.log('www ready:',fs.readdirSync(out).join(', '));
