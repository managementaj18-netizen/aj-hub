// Makes App Store screenshots from the public page with a mocked API. Run: node make-shots.js  (needs Playwright + a local server on :8765 serving ../public)
const {chromium}=require('/opt/node22/lib/node_modules/playwright');
const T={
 1:{f:'km',d:'en',in:'សូមអរគុណច្រើន។ តើបន្ទប់ទំនេរនៅយប់នេះទេ?',out:'Thank you very much. Is there a free room tonight?'},
 2:{f:'en',d:'km',in:'Hello, how are you? We would like to book two rooms for three nights.',out:'សួស្តី តើអ្នកសុខសប្បាយជាទេ? យើងចង់កក់បន្ទប់ពីរសម្រាប់បីយប់។'},
 3:{f:'fr',d:'th',in:"Bonjour, où se trouve la gare la plus proche ?",out:'สวัสดี สถานีรถไฟที่ใกล้ที่สุดอยู่ที่ไหน?'}};
const SZ=[['iphone-6.9',440,956,3],['iphone-6.3',402,874,3],['ipad-13',1032,1376,2]];
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
for(const [name,w,h,dsf] of SZ){for(const n of [1,2,3]){const t=T[n];
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dsf});const p=await c.newPage();
 await p.route('**/api/**',r=>{const u=r.request().url();if(u.includes('ping'))return r.fulfill({json:{public:true,claude:true,tts:false}});if(u.includes('translate'))return r.fulfill({json:{text:t.out,engine:'claude'}});r.fulfill({json:{}})});
 await p.goto('http://localhost:8765/');await p.waitForTimeout(900);
 await p.selectOption('#tpF',t.f);await p.selectOption('#tpD',t.d);await p.fill('#tpIn',t.in);await p.click('#tpGo');await p.waitForTimeout(700);
 await p.addStyleTag({content:'#ownerBtn{display:none!important}'});await p.screenshot({path:`store/${name}-${n}.png`});await c.close();}}
await b.close()})();
