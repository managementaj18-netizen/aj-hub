// Builds ./www: the Shop files that go INSIDE the iPhone app (so the screen opens fast).
// Run:  npm run web
const fs=require('fs'),path=require('path');
const pub=path.join(__dirname,'..','..','..','shop','public'),out=path.join(__dirname,'..','www');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
['lib.js','common.js','app.js','i18n.js','icon-192.png','icon-512.png','apple-touch-icon.png','logo-for-light.svg','logo-for-dark.svg'].forEach(f=>{if(fs.existsSync(path.join(pub,f)))fs.copyFileSync(path.join(pub,f),path.join(out,f))});
let html=fs.readFileSync(path.join(pub,'index.html'),'utf8');
// no Google Fonts inside the app (it would send the user's address to Google)
html=html.replace(/<link[^>]*fonts\.googleapis\.com[^>]*>\n?/g,'').replace(/<link[^>]*fonts\.gstatic\.com[^>]*>\n?/g,'');
if(html.includes('fonts.g'))throw new Error('Google Fonts link still there');
// no web manifest / service worker inside the app
html=html.replace(/<link rel="manifest"[^>]*>\n?/,'');
html=html.replace(/if\("serviceWorker" in navigator[^\n]*\n/,'');
// inside the app the data service must use the real internet address; trial / payment wording is hidden
// (accounts are created and managed by the shop owner; nothing is sold inside the app)
const neutral={en:{btn_signup:'Create account',trial_note:'Enter your name, phone and a password. This is your own private account.',setup_hint:'Create your account to start.',trial_over_t:'Account not active',trial_over_m:'This account is not active. Please contact support.'},
 km:{btn_signup:'បង្កើតគណនី',trial_note:'បញ្ចូលឈ្មោះ លេខទូរស័ព្ទ និងពាក្យសម្ងាត់។ នេះជាគណនីឯកជនរបស់អ្នក។',setup_hint:'បង្កើតគណនីរបស់អ្នកដើម្បីចាប់ផ្តើម។',trial_over_t:'គណនីមិនទាន់សកម្ម',trial_over_m:'គណនីនេះមិនទាន់សកម្មទេ។ សូមទាក់ទងផ្នែកជំនួយ។'}};
const cfg='<script>window.SORAMMA_API="https://shop.soramma.app";window.SA_IOS=true;</script>\n';
const i=html.indexOf('<script');if(i<0)throw new Error('no script tag');
html=html.slice(0,i)+cfg+html.slice(i);
// after i18n.js is loaded, overwrite the trial / payment wording
html=html.replace('<script src="lib.js','<script>(function(){var N='+JSON.stringify(neutral)+',T=window.AJS_T;if(!T)return;Object.keys(T).forEach(function(l){var s=N[l]||N.en;Object.keys(s).forEach(function(k){T[l][k]=s[k]})})})();</script><script src="lib.js');
if(!html.includes('window.AJS_T'))throw new Error('i18n override not injected');
fs.writeFileSync(path.join(out,'index.html'),html);
console.log('www ready:',fs.readdirSync(out).join(', '));
