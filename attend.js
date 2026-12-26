/* attend.js v9 */
/* =====================================================================
   🕒 STAFF ATTENDANCE (Check In / Check Out) — A&J Kampot Hub
   - Staff page:  #f/attend  (tablet / phone, PIN once like other forms)
   - Boss page:   tab "🕒 វត្តមាន" inside #boss (monthly report, CSV, print)
   Each tap is saved as one record {type:'attend'} in the same Google Sheet
   as the other hub forms. Times are always Cambodia time (Asia/Phnom_Penh),
   even when the boss looks from another country.
   ===================================================================== */
(function(){
'use strict';
const TZ='Asia/Phnom_Penh';
const LS_NAMES='ajatt_names', LS_LOG='ajatt_log', LS_Q='ajatt_queue', LS_CFG='ajatt_cfg', LS_OFF='ajatt_off';
/* staff list + shifts: set by the boss once (🕒 វត្តមាន → 👥 បុគ្គលិក & វេន), saved in the Google backend, every tablet loads it */
const DEF_SHIFTS=[{id:'m',name:'វេនព្រឹក',start:'07:00',end:'15:00'},{id:'a',name:'វេនល្ងាច',start:'15:00',end:'23:00'},{id:'n',name:'វេនយប់',start:'23:00',end:'07:00'}];
/* icon follows the shift's start time, so any number of shifts the boss adds gets a sensible icon */
function shIcon(sh){ const m=toMin(sh&&sh.start); if(m==null) return '🕒'; const h=m/60; return h>=4&&h<10?'🌅':h<15?'☀️':h<19?'🌇':'🌙'; }
window.ajShiftIcon=shIcon;
let CFG=null;
function cfgNorm(c){ c=c&&typeof c==='object'?c:{}; const sh=Array.isArray(c.shifts)&&c.shifts.length?c.shifts:DEF_SHIFTS;
  return {shifts:sh.map(x=>({id:String(x.id),name:String(x.name||''),start:String(x.start||''),end:String(x.end||'')})),staff:(Array.isArray(c.staff)?c.staff:[]).filter(x=>x&&x.name).map(x=>({name:String(x.name),shift:String(x.shift||''),...(x.start?{start:String(x.start)}:{}),...(x.end?{end:String(x.end)}:{})})),work:c.work&&typeof c.work==='object'?c.work:{}}; } /* work = daily-work checklist + boss feedback (work.js) travels in the same saved config */
function cfgGet(){ if(!CFG) CFG=cfgNorm(jget(LS_CFG,null)); return CFG; }
function cfgSet(c){ CFG=cfgNorm(c); jset(LS_CFG,CFG); }
const shiftById=id=>cfgGet().shifts.find(x=>x.id===id)||null;
/* a staff member's own start/end (if the boss set one) overrides the shift's hours for that person only */
const withOwn=(s,sh)=>{ if(!s||!(s.start||s.end)) return sh; const b=sh||{id:'',name:'ម៉ោងផ្ទាល់ខ្លួន',start:'',end:''}; return {...b,start:s.start||b.start,end:s.end||b.end,own:true}; };
const staffShift=n=>{ const s=cfgGet().staff.find(x=>x.name===n); return s?withOwn(s,shiftById(s.shift)):null; };
const shiftLbl=sh=>sh?`${shIcon(sh)} ${sh.name} ${sh.start}–${sh.end}${sh.own?' ✎':''}`:'';
window.ajCfg={get:()=>cfgGet(),set:c=>cfgSet(c),load:k=>cfgLoad(k)};
async function cfgLoad(key){ try{ const j=await api('attCfg',{key}); if(j&&j.cfg) cfgSet(j.cfg); return true; }catch(e){ return false; } }
const jget=(k,d)=>{try{const v=JSON.parse(ls.get(k)||'null');return v==null?d:v}catch(e){return d}};
const jset=(k,v)=>ls.set(k,JSON.stringify(v));
const _fmt=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
function pp(d){ const o={}; _fmt.formatToParts(d instanceof Date?d:new Date(d)).forEach(p=>o[p.type]=p.value); const H=o.hour==='24'?'00':o.hour;
  return {date:`${o.year}-${o.month}-${o.day}`,time:`${H}:${o.minute}`,sec:o.second}; }
const ppToday=()=>pp(new Date()).date;
const KH_DAYS=['អាទិត្យ','ច័ន្ទ','អង្គារ','ពុធ','ព្រហស្បតិ៍','សុក្រ','សៅរ៍'];
const dayName=s=>KH_DAYS[new Date(s+'T12:00:00Z').getUTCDay()];
const hm=min=>{min=Math.max(0,Math.round(min||0));return Math.floor(min/60)+'ម៉ោង '+String(min%60).padStart(2,'0')+'នាទី'};
const hmShort=min=>{min=Math.max(0,Math.round(min||0));return Math.floor(min/60)+':'+String(min%60).padStart(2,'0')};
const toMin=t=>{const m=String(t||'').match(/^(\d{1,2}):(\d{2})/);return m?(+m[1])*60+(+m[2]):null};

/* ---------- 🌴 days off (owner, Dec 2026) ----------
   Day Off is allowed Tuesday–Thursday only: nothing is cut. Half day: staff may take it with a reason, half a day is cut.
   Absent without permission: ×2. Any other weekday is a no-leave day: ×3. Same as the work rules (rules.js). Counted in days only; the boss decides the money in the payslip.
   Saved as type 'attend' with act 'off' | 'half' | 'abs' (absent without permission, entered by the boss) and kept apart from the check in / out taps. */
const OFF_OK=[2,3,4], BAN_X=3, ABS_X=2, OFF_BACK=3, OFF_AHEAD=31;
const isOff=r=>['off','half','abs'].includes(r.act);
const offBan=d=>!OFF_OK.includes(new Date(d+'T12:00:00Z').getUTCDay());
const offX=r=>offBan(r.date)?BAN_X:r.act==='abs'?ABS_X:1;
const offCut=r=>(r.act==='half'?.5:r.act==='abs'||offBan(r.date)?1:0)*offX(r);
const HALF={first:'ពាក់កណ្ដាលដំបូង (ចូលក្រោយ)',last:'ពាក់កណ្ដាលចុង (ចេញមុន)'};
const offLbl=r=>r.act==='half'?'🌓 កន្លះថ្ងៃ — '+(HALF[r.half]||''):r.act==='abs'?'❌ ឈប់អត់ច្បាប់':offBan(r.date)?'⛔ ឈប់ថ្ងៃហាមឃាត់':'🌴 Day Off';
const cutLbl=n=>n?`កាត់ ${n} ថ្ងៃ${n>=2?' + ថ្លៃបាយ':''}`:'មិនកាត់ · គ្មានពិន័យ';

/* ---------- register the form type in the hub ---------- */
DEFS.attend={icon:'🕒',short:'វត្តមានបុគ្គលិក',title:'Staff Check In / Out',full:'វត្តមានបុគ្គលិក / Staff Check In · Check Out',
  sections:[],sigs:[],onRender:()=>attRender(),
  date:r=>r.date||'',room:()=>'',name:r=>r.staff||'',idn:()=>'',extra:r=>isOff(r)?offLbl(r):r.act==='in'?'ចូល '+(r.time||''):'ចេញ '+(r.time||'')};
if(!TABLET_TYPES.includes('attend')) TABLET_TYPES.push('attend');
if(!QR_TYPES.includes('attend')) QR_TYPES.splice(QR_TYPES.indexOf('decl'),0,'attend');
/* the boss page may already have drawn the QR cards before this file loaded → draw them again so the 🕒 QR shows */
setTimeout(()=>{ try{ if($('tabletLinks')&&$('tabletLinks').children.length&&!$('qr_attend')) renderTabletLinks(); }catch(e){} },0);

/* ---------- styles ---------- */
const css=document.createElement('style'); css.textContent=`
.att-clock{text-align:center;padding:18px 10px;border-radius:16px;background:#161616;color:#fff;margin:6px 0 14px}
.att-clock .t{font-size:clamp(44px,12vw,72px);font-weight:700;letter-spacing:2px;font-variant-numeric:tabular-nums;line-height:1.05}
.att-clock .d{opacity:.8;margin-top:4px}
.att-names{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.att-n{position:relative;border:2px solid var(--line);background:var(--card);border-radius:14px;padding:16px 10px;text-align:center;cursor:pointer;font:inherit;color:var(--ink);min-height:86px}
.att-n b{display:block;font-size:19px}.att-n small{display:block;color:var(--mute);margin-top:4px;font-size:13px}
.att-n.in{border-color:var(--ok);background:var(--okbg)}.att-n.in small{color:var(--ok);font-weight:600}
.att-n .x{position:absolute;top:4px;right:6px;background:var(--bad);color:#fff;border-radius:50%;width:26px;height:26px;line-height:26px;font-weight:700}
.att-act{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0}
.att-act button{font:inherit;border:0;border-radius:16px;padding:22px 8px;font-size:21px;font-weight:700;cursor:pointer;color:#fff}
.att-act .bin{background:#1f7a3a}.att-act .bout{background:#b45309}.att-act button.dim{opacity:.45}
.att-act button small{display:block;font-size:13px;font-weight:400;opacity:.9;margin-top:4px}
.att-sel{text-align:center;font-size:24px;font-weight:700;margin-top:6px}
.att-done{text-align:center;padding:26px 12px;border-radius:16px;margin:10px 0;font-size:22px;font-weight:700}
.att-done.in{background:var(--okbg);color:var(--ok)}.att-done.out{background:var(--warnbg);color:var(--warn)}
.att-log{width:100%;border-collapse:collapse;margin-top:6px}.att-log td{padding:7px 6px;border-bottom:1px solid var(--line)}
.att-who{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.att-chip{padding:7px 12px;border-radius:999px;background:var(--brand2);font-size:14px}.att-chip.in{background:var(--okbg);color:var(--ok);font-weight:600}
td.att-bad{color:var(--bad);font-weight:600}td.att-warn{color:var(--warn);font-weight:600}td.att-ok{color:var(--ok)}
.att-offb{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 14px}
.att-offb button,.att-half button{font:inherit;font-weight:700;font-size:17px;padding:14px 8px;border:2px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink);cursor:pointer}
.att-offb button small{display:block;font-weight:400;font-size:13px;color:var(--mute);margin-top:3px}
.att-half{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:6px 0 12px}.att-half button{font-size:15px}.att-half button.on{border-color:var(--ok);background:var(--okbg)}
.att-days{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px}.att-days button{font:inherit;font-weight:700;padding:10px 4px;border:2px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);cursor:pointer}.att-days button small{display:block;font-weight:400;color:var(--mute)}.att-days button.on{border-color:var(--ok);background:var(--okbg)}
.att-form{display:grid;gap:12px;max-width:520px;margin:10px auto}
.att-done.off{background:var(--okbg);color:var(--ok)}
.att-shift{width:92px!important;padding:4px 6px!important}
@media print{.att-noprint{display:none!important}}
`; document.head.appendChild(css);

/* =====================================================================
   STAFF SIDE
   ===================================================================== */
let SEL=null, clockT=null, doneT=null, editNames=false;
const logGet=()=>jget(LS_LOG,[]).filter(x=>x&&x.id);
function logPrune(){ const keep=pp(Date.now()-3*864e5).date; const L=logGet().filter(x=>x.date>=keep||!x.sent); jset(LS_LOG,L); return L; }
function names(){ const C=cfgGet(); if(C.staff.length) return C.staff.map(x=>x.name); const set=new Set(jget(LS_NAMES,[])); logGet().forEach(x=>x.staff&&set.add(x.staff)); return [...set].filter(Boolean).sort((a,b)=>a.localeCompare(b)); }
function lastOf(n){ const L=logGet().filter(x=>x.staff===n).sort((a,b)=>String(a.at).localeCompare(String(b.at))); return L[L.length-1]||null; }
function isIn(n){ const l=lastOf(n); return !!(l&&l.act==='in'&&(Date.now()-new Date(l.at))<18*3600e3); }

function attRender(){
  const host=$('gfBody'); if(!host) return; SEL=null; editNames=false; logPrune();
  host.innerHTML=`<div class="att-clock"><div class="t" id="attT">--:--</div><div class="d" id="attD"></div></div>
  <div id="attMain"></div>
  <h2 style="margin-top:22px">📋 ថ្ងៃនេះ (ថេប្លេតនេះ)</h2><div id="attLog" class="muted"></div>
  <p class="muted" style="font-size:13px">ម៉ោងគិតតាមម៉ោងកម្ពុជា · បើអ៊ីនធឺណិតដាច់ ទិន្នន័យទុកក្នុងថេប្លេត ហើយផ្ញើទៅមេដោយស្វ័យប្រវត្តិពេលមានអ៊ីនធឺណិតវិញ</p>`;
  clearInterval(clockT); const tick=()=>{ if(!$('attT')){clearInterval(clockT);return;} const p=pp(new Date()); $('attT').textContent=p.time+':'+p.sec; $('attD').textContent='ថ្ងៃ'+dayName(p.date)+' · '+fmtD(p.date); };
  tick(); clockT=setInterval(tick,1000);
  drawMain(); drawLog(); attFlush();
  cfgLoad(deviceKey()||bossKey()).then(ok=>{ if(ok&&!SEL&&$('attMain')&&!$('attMain').querySelector('.att-done')) drawMain(); });
}
const offSoon=n=>{ const t=ppToday(), x=offLog().filter(o=>o.staff===n&&o.date>=t).sort((a,b)=>a.date.localeCompare(b.date)||String(b.at).localeCompare(String(a.at)))[0]; return x?`<br>${esc(offLbl(x).split(' ')[0])} ${x.date===t?'ឈប់ថ្ងៃនេះ':'ឈប់ '+esc(dayName(x.date)+' '+fmtD(x.date))}`:''; };
function drawMain(){
  const box=$('attMain'); if(!box) return; const N=names();
  if(SEL){ const inNow=isIn(SEL), l=lastOf(SEL);
    box.innerHTML=`<div class="att-sel">👤 ${esc(SEL)}</div><div class="muted" style="text-align:center">${l?(l.act==='in'?'ចូលចុងក្រោយ ':'ចេញចុងក្រោយ ')+esc(l.time)+' ('+esc(fmtD(l.date))+')':'មិនទាន់មានកំណត់ត្រា'}</div>
    <div class="att-act"><button class="bin ${inNow?'dim':''}" onclick="attPunch('in')">✅ ចូលធ្វើការ<small>Check In</small></button><button class="bout ${inNow?'':'dim'}" onclick="attPunch('out')">🏁 ចេញពីការងារ<small>Check Out</small></button></div>
    <div class="att-offb"><button onclick="attOff('off')">🌴 Day Off<small>ឈប់ពេញថ្ងៃ · អង្គារ–ព្រហស្បតិ៍</small></button><button onclick="attOff('half')">🌓 ឈប់កន្លះថ្ងៃ<small>សរសេរហេតុផល · កាត់កន្លះថ្ងៃ</small></button></div>
    <div class="row" style="justify-content:center"><button class="btn alt" onclick="attBack()">← ត្រលប់ក្រោយ</button></div>`; return; }
  if(!N.length){ box.innerHTML=`<div class="alert warn">មិនទាន់មានឈ្មោះបុគ្គលិកទេ។ មេបញ្ចូលឈ្មោះ និងវេន នៅ <b>ទំព័រមេ → 🕒 វត្តមាន → 👥 បុគ្គលិក &amp; វេន</b> ហើយឈ្មោះនឹងចេញនៅទីនេះដោយខ្លួនឯង។</div>`; return; }
  const btn=n=>{ const i=isIn(n), l=lastOf(n);
    return `<button class="att-n ${i?'in':''}" onclick="attPick(this.dataset.n)" data-n="${esc(n)}"><b>${esc(n)}</b><small>${i?'🟢 កំពុងធ្វើការ · '+esc(l.time):(l&&l.date===ppToday()?'ចេញ '+esc(l.time):'—')}${offSoon(n)}</small></button>`; };
  const C=cfgGet(); let html='';
  if(C.staff.length){ const groups=C.shifts.map(sh=>[shiftLbl(sh),N.filter(n=>{const x=staffShift(n);return x&&x.id===sh.id})]); groups.push(['ផ្សេងៗ',N.filter(n=>{const x=staffShift(n);return !x||!C.shifts.some(h=>h.id===x.id)})]);
    html=groups.filter(g=>g[1].length).map(g=>`<h3 style="margin:14px 0 8px">${esc(g[0])}</h3><div class="att-names">${g[1].map(btn).join('')}</div>`).join(''); }
  else html=`<div class="att-names">${N.map(btn).join('')}</div>`;
  box.innerHTML=`<div style="text-align:center;font-weight:600;margin-bottom:4px">👇 ចុចលើឈ្មោះរបស់អ្នក</div>`+html;
}
function drawLog(){
  const el=$('attLog'); if(!el) return; const t=ppToday(); const L=[...logGet().filter(x=>x.date===t),...offLog().filter(x=>pp(x.at).date===t)].sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  el.innerHTML=L.length?`<table class="att-log">`+L.map(x=>`<tr><td><b>${esc(x.time)}</b></td><td>${esc(x.staff)}</td><td>${isOff(x)?esc(offLbl(x)+' · '+dayName(x.date)+' '+fmtD(x.date)):x.act==='in'?'✅ ចូល':'🏁 ចេញ'}</td><td style="text-align:right">${x.sent?'☁️ ផ្ញើរួច':'⏳ រង់ចាំផ្ញើ'}</td></tr>`).join('')+`</table>`:'មិនទាន់មានទេ';
}
window.attPick=n=>{ if(editNames){ if(confirm('លុបឈ្មោះ "'+n+'" ចេញពីថេប្លេតនេះ?\n(កំណត់ត្រាចាស់នៅដដែលនៅមេ)')){ jset(LS_NAMES,jget(LS_NAMES,[]).filter(x=>x!==n)); jset(LS_LOG,logGet().filter(x=>x.staff!==n||!x.sent)); } drawMain(); return; }
  SEL=n; clearTimeout(doneT); drawMain(); window.scrollTo(0,0); };
window.attBack=()=>{ SEL=null; drawMain(); };
window.attAddName=()=>{ const v=(prompt('ឈ្មោះបុគ្គលិក (ឧ. ម៉ើត)')||'').trim().replace(/\s+/g,' ').slice(0,40); if(!v) return; const A=jget(LS_NAMES,[]); if(!A.includes(v)) A.push(v); jset(LS_NAMES,A); editNames=false; drawMain(); };
window.attToggleEdit=()=>{ editNames=!editNames; SEL=null; drawMain(); };
/* 🏁 check out before the shift ends (more than 10 min) → a reason first, then the check out is saved with it */
const EARLY_OUT=10;
function outEarly(n){ const sh=staffShift(n); if(!sh||!sh.end) return 0; const d=wrapDiff(pp(new Date()).time,sh.end); return d!=null&&d< -EARLY_OUT&&(isIn(n)||d>-6*60)?-d:0; }
const halfLast=n=>{ const d=onShift(n)||ppToday(); return offLog().some(x=>x.staff===n&&x.act==='half'&&x.half==='last'&&x.date===d); };
function drawOutWhy(n,m){ const sh=staffShift(n);
  $('attMain').innerHTML=`<div class="att-sel">👤 ${esc(n)}</div><h2 style="text-align:center;margin:8px 0">🏁 ចេញមុនម៉ោង</h2><div class="att-form"><div class="alert warn">⏰ ម៉ោងចេញរបស់អ្នក <b>${esc(sh.end)}</b> — នៅសល់ <b>${hm(m)}</b> ទៀត។ សូមសរសេរហេតុផលសិន ទើប Check Out បាន។</div>
    <label>ហេតុផលដែលចេញមុនម៉ោង * (ចាំបាច់)<textarea id="ao_why" rows="3" maxlength="300"></textarea></label>
    <button type="button" class="btn big" onclick="attOutWhy()">🏁 ផ្ញើហេតុផល &amp; Check Out</button></div>
    <div class="row" style="justify-content:center"><button class="btn alt" onclick="drawAttMain()">← ត្រលប់ក្រោយ</button></div>`; window.scrollTo(0,0); $('ao_why').focus({preventScroll:true}); }
window.drawAttMain=()=>drawMain();
window.attOutWhy=()=>{ const w=$('ao_why').value.trim().slice(0,300); if(w.length<3){ $('ao_why').focus(); return alert('សូមសរសេរហេតុផលដែលចេញមុនម៉ោង'); } attPunch('out',w); };
window.attPunch=async (act,why)=>{
  const n=SEL; if(!n) return; const l=lastOf(n), early=act==='out'?outEarly(n):0;
  if(early&&!why&&!halfLast(n)) return drawOutWhy(n,early);
  if(l&&l.act===act&&(Date.now()-new Date(l.at))<12*3600e3){ if(!confirm(`${n} បាន${act==='in'?'ចូល':'ចេញ'}រួចហើយ ម៉ោង ${l.time}។\nចង់កត់${act==='in'?'ចូល':'ចេញ'}ម្ដងទៀតមែនទេ?`)) return; }
  const now=new Date(), p=pp(now); const id=device()+'-'+now.getTime().toString(36)+'-'+Math.random().toString(36).slice(2,6);
  const sh=staffShift(n); const rec={type:'attend',staff:n,act,...(why?{why}:{}),at:now.toISOString(),date:p.date,time:p.time,ci:p.date,device:device(),ciAt:now.toISOString(),...(sh?{shift:sh.name,shiftStart:sh.start,shiftEnd:sh.end}:{})};
  const L=logGet(); L.push({id,staff:n,act,...(why?{why}:{}),at:rec.at,date:p.date,time:p.time,sent:false}); jset(LS_LOG,L);
  const Q=jget(LS_Q,{}); Q[id]=rec; jset(LS_Q,Q);
  SEL=null; const box=$('attMain');
  box.innerHTML=`<div class="att-done ${act}">${act==='in'?'✅':'🏁'} ${esc(n)}<br>${act==='in'?'ចូលធ្វើការ':'ចេញពីការងារ'} ម៉ោង ${esc(p.time)}<div style="font-size:15px;font-weight:400;margin-top:8px">${act==='in'?'សូមឲ្យធ្វើការបានល្អ!':'អរគុណ! សម្រាកឲ្យបានល្អ'}</div></div>`;
  drawLog(); clearTimeout(doneT); doneT=setTimeout(()=>{ if(!SEL) drawMain(); },3500);
  attFlush();
};
/* 🌴 / 🌓 form: the same one for staff (on the attendance page) and for the boss (in a dialog) */
const offLog=()=>jget(LS_OFF,[]).filter(x=>x&&x.id);
let OF=null;
const offNext=()=>{ const t=ppToday(), L=[]; for(let i=0;i<=OFF_AHEAD&&L.length<6;i++){ const d=addDays(t,i); if(!offBan(d)) L.push(d); } return L; };
window.attOffDay=d=>{ $('ao_d').value=d; attOffDraw(); };
/* half day while on shift: the day the shift started (a night shift goes past midnight) */
const onShift=n=>isIn(n)?lastOf(n).date:'';
function offForm(act,boss){ OF={act,half:'',boss}; const t=ppToday(), quick=!boss&&act==='off', d0=quick?'':boss?t:(onShift(SEL)||t);
  return `<div class="att-form">${boss?`<label>បុគ្គលិក<select id="ao_n">${cfgGet().staff.map(x=>`<option>${esc(x.name)}</option>`).join('')}</select></label><label>ប្រភេទ<select id="ao_a" onchange="attOffAct(this.value)"><option value="off">🌴 ឈប់ពេញថ្ងៃ</option><option value="half">🌓 ឈប់កន្លះថ្ងៃ</option><option value="abs">❌ ឈប់អត់ច្បាប់ (×2)</option></select></label>`:''}
    ${quick?`<div><b>👇 ជ្រើសថ្ងៃ Day Off ដែលក្រុមហ៊ុនដាក់ឱ្យ *</b><div class="att-days">${offNext().map(d=>`<button type="button" data-d="${d}" onclick="attOffDay('${d}')">${esc(dayName(d))}<small>${esc(fmtD(d))}</small></button>`).join('')}</div></div>`:''}
    <label>${quick?'ឬជ្រើសថ្ងៃផ្សេង':'ថ្ងៃឈប់'}<input type="date" id="ao_d" value="${d0}" ${boss?'':`min="${addDays(t,-OFF_BACK)}" max="${addDays(t,OFF_AHEAD)}"`} oninput="attOffDraw()"></label>
    <div id="ao_h" class="${act==='half'?'':'hide'}"><b>ឈប់ពាក់កណ្ដាលណា? *</b><div class="att-half">${Object.entries(HALF).map(([k,v])=>`<button type="button" data-h="${k}" aria-pressed="false" onclick="attOffHalf('${k}')">${esc(v)}</button>`).join('')}</div></div>
    <div id="ao_i"></div>
    <label><span id="ao_wl"></span><textarea id="ao_w" rows="3" maxlength="300"></textarea></label>
    <button type="button" class="btn big" id="ao_s" onclick="attOffSave()"></button></div>`; }
window.attOff=act=>{ const box=$('attMain'); if(!SEL||!box) return; box.innerHTML=`<div class="att-sel">👤 ${esc(SEL)}</div><h2 style="text-align:center;margin:8px 0">${act==='half'?'🌓 ឈប់កន្លះថ្ងៃ':'🌴 Day Off'}</h2>${offForm(act,false)}<div class="row" style="justify-content:center"><button class="btn alt" onclick="attOffBack()">← ត្រលប់ក្រោយ</button></div>`; attOffDraw(); window.scrollTo(0,0); };
window.attOffBack=()=>{ OF=null; drawMain(); };
window.attOffAct=a=>{ OF.act=a; $('ao_h').classList.toggle('hide',a!=='half'); attOffDraw(); };
window.attOffHalf=k=>{ OF.half=k; attOffDraw(); document.querySelectorAll('.att-half button').forEach(b=>{ const on=b.dataset.h===k; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); }); };
/* leaving now for the second half of the shift: saving also checks out */
const outNow=d=>!OF.boss&&OF.act==='half'&&OF.half==='last'&&!!d&&onShift(SEL)===d;
window.attOffDraw=()=>{ const d=$('ao_d').value, ok=/^\d{4}-\d{2}-\d{2}$/.test(d), ban=ok&&offBan(d), half=OF.act==='half', n=ok?offCut({act:OF.act,date:d}):0;
  document.querySelectorAll('.att-days button').forEach(b=>{ const on=b.dataset.d===d; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); });
  $('ao_i').innerHTML=!ok?'':ban?`<div class="alert bad"><b>⛔ ថ្ងៃ${dayName(d)} ជាថ្ងៃដែលក្រុមហ៊ុនហាមឈប់</b><br>Day Off អនុញ្ញាតតែថ្ងៃអង្គារ ពុធ និងព្រហស្បតិ៍។ បើនៅតែឈប់ ការកាត់គិតគុណ ${BAN_X}៖ <b>${cutLbl(n)}</b>។</div>`
    :OF.act==='abs'?`<div class="alert bad">❌ ឈប់អត់ច្បាប់ គិតគុណ ${ABS_X}៖ <b>${cutLbl(n)}</b>។</div>`
    :half?`<div class="alert warn">🌓 ថ្ងៃ${dayName(d)} — ឈប់កន្លះថ្ងៃ <b>កាត់កន្លះថ្ងៃ</b>។</div>`:`<div class="alert ok">✅ ថ្ងៃ${dayName(d)} — ក្រុមហ៊ុនអនុញ្ញាត Day Off។ <b>មិនកាត់ · គ្មានពិន័យ</b></div>`;
  OF.need=!OF.boss&&(ban||half); $('ao_wl').textContent=OF.need?'ហេតុផល * (ចាំបាច់)':'ហេតុផល / ចំណាំ (បើមាន)';
  const b=$('ao_s'); b.textContent=ban&&!half&&!OF.boss?'⛔ ខ្ញុំយល់ព្រម ឈប់ថ្ងៃហាមឃាត់':outNow(d)?'✅ រក្សាទុក & 🏁 Check Out':'✅ រក្សាទុក'; b.style.background=ban&&!OF.boss?'var(--bad)':''; };
window.attOffSave=async()=>{ if(!OF) return; const n=OF.boss?$('ao_n').value:SEL, d=$('ao_d').value, why=$('ao_w').value.trim().slice(0,300), t=ppToday(); if(!n) return;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return alert('សូមជ្រើសថ្ងៃឈប់');
  if(!OF.boss&&(d<addDays(t,-OFF_BACK)||d>addDays(t,OFF_AHEAD))) return alert(`សូមជ្រើសថ្ងៃចន្លោះពី ${fmtD(addDays(t,-OFF_BACK))} ដល់ ${fmtD(addDays(t,OFF_AHEAD))}`);
  if(OF.act==='half'&&!OF.half) return alert('សូមជ្រើស៖ ឈប់ពាក់កណ្ដាលដំបូង ឬចុង');
  if(OF.need&&!why){ $('ao_w').focus(); return alert('សូមសរសេរហេតុផល'); }
  const now=new Date(), rec={type:'attend',staff:n,act:OF.act,...(OF.act==='half'?{half:OF.half}:{}),...(why?{why}:{}),date:d,time:pp(now).time,at:now.toISOString(),ci:d,ciAt:now.toISOString(),device:OF.boss?'មេ (កែ/បញ្ចូលដោយដៃ)':device(),...(OF.boss?{manual:true}:{})};
  const old=(OF.boss?OFF:offLog()).find(x=>x.staff===n&&x.date===d); if(old&&!confirm(`${n} · ${fmtD(d)} មានរួចហើយ៖ ${offLbl(old)}\nប្ដូរទៅ៖ ${offLbl(rec)} ?`)) return;
  if(OF.boss){ const b=$('ao_s'); b.disabled=true; b.textContent='⏳ កំពុងរក្សាទុក…';
    try{ const j=await api('submit',{type:'attend',data:rec,key:bossKey()}); if(j&&j.pdfToken) api('savePdf',{id:j.id,token:j.pdfToken,type:'attend',pdf:''}).catch(()=>{}); OFFALL.push({...rec,_id:j.id}); offTidy(); closeDlg(); attBoss(); }
    catch(e){ alert('រក្សាទុកមិនបាន៖ '+e.message); b.disabled=false; attOffDraw(); } return; }
  const id=device()+'-'+now.getTime().toString(36)+'-'+Math.random().toString(36).slice(2,6), keep=addDays(t,-7);
  jset(LS_OFF,[...offLog().filter(x=>(x.date>=keep||!x.sent)&&!(x.staff===n&&x.date===d&&x.sent)),{id,staff:n,act:rec.act,half:rec.half||'',date:d,at:rec.at,time:rec.time,sent:false}]);
  const Q=jget(LS_Q,{}); Q[id]=rec; jset(LS_Q,Q); if(outNow(d)){ OF=null; attPunch('out',why); return; } SEL=null; OF=null;
  $('attMain').innerHTML=`<div class="att-done off">${esc(n)}<br>${esc(offLbl(rec))}<div style="font-size:16px;font-weight:400;margin-top:8px">ថ្ងៃ${dayName(d)} ${esc(fmtD(d))} · ${cutLbl(offCut(rec))}</div></div>`;
  drawLog(); clearTimeout(doneT); doneT=setTimeout(()=>{ if(!SEL) drawMain(); },4500); attFlush(); };
/* work.js: this person is leaving after half a shift today → the checklist may be sent before the normal end time (a night shift belongs to the evening it started) */
window.ajHalfOut=n=>{ const p=pp(new Date()), y=addDays(p.date,-1), l=lastOf(n); if(l&&l.act==='out'&&l.why&&Date.now()-new Date(l.at)<6*36e5) return true; return offLog().some(x=>x.staff===n&&x.act==='half'&&x.half==='last'&&(x.date===p.date||(x.date===y&&p.time<'12:00'))); };
let flushing=false;
async function attFlush(){
  if(flushing||!navigator.onLine) return; flushing=true;
  try{ const Q=jget(LS_Q,{});
    for(const [id,rec] of Object.entries(Q)){
      try{ const j=await api('submit',{type:'attend',data:rec,key:deviceKey()||bossKey()});
        if(j&&j.pdfToken) api('savePdf',{id:j.id,token:j.pdfToken,type:'attend',pdf:''}).catch(()=>{}); // attendance needs no PDF: use up the one-time ticket so it is not kept
        const q=jget(LS_Q,{}); delete q[id]; jset(LS_Q,q); jset(LS_LOG,logGet().map(x=>x.id===id?{...x,sent:true}:x)); jset(LS_OFF,offLog().map(x=>x.id===id?{...x,sent:true}:x)); drawLog();
      }catch(e){ if(/WRONG_PIN|NO_STAFF_PIN/.test(e.message)&&$('attLog')){ $('attLog').insertAdjacentHTML('afterbegin','<div class="alert bad">PIN បុគ្គលិកត្រូវបានប្ដូរ — សូមចុច 🔒 ហើយបញ្ចូល PIN ថ្មី។ ទិន្នន័យនៅក្នុងថេប្លេតនេះ មិនបាត់ទេ។</div>'); } break; }
    }
  } finally{ flushing=false; }
}
window.addEventListener('online',attFlush); setInterval(attFlush,60000);

/* =====================================================================
   BOSS SIDE — tab 🕒 វត្តមាន
   ===================================================================== */
let ATT=[], OFFALL=[], OFF=[], attM='', attS='';
/* one entry per person and day: the newest wins */
function offTidy(){ const M=new Map(); [...OFFALL].sort((a,b)=>String(a.at).localeCompare(String(b.at))).forEach(r=>M.set(r.staff+'|'+r.date,r)); OFF=[...M.values()].sort((a,b)=>b.date.localeCompare(a.date)); }
const offOn=(n,d)=>OFF.find(x=>x.staff===n&&x.date===d);
/* the half day of this shift, if any; a night shift that is entered after midnight belongs to the evening before */
const halfOf=(s,sh)=>{ if(!OFF.length) return ''; const late=sh&&sh.start>='12:00'&&s.inT&&s.inT<'12:00', o=offOn(s.staff,late?addDays(s.date,-1):s.date); return o&&o.act==='half'?o.half:''; };
/* payrep.js: days off of one month */
window.ajOffMonth=m=>OFF.filter(r=>r.date.startsWith(m)).map(r=>({staff:r.staff,date:r.date,act:r.act,ban:offBan(r.date),cut:offCut(r),lbl:offLbl(r),why:r.why||''}));
window.attOffBoss=()=>{ if(!cfgGet().staff.length) return alert('សូមបញ្ចូលឈ្មោះបុគ្គលិកក្នុង 👥 បុគ្គលិក & វេន ជាមុនសិន'); $('dT').textContent='🌴 បញ្ចូលថ្ងៃឈប់'; try{setDocBtns(null)}catch(e){} $('dB').innerHTML=offForm('off',true); if(attS) $('ao_n').value=attS; attOffDraw(); $('dlg').showModal(); };
window.attOffDel=async i=>{ const r=OFFROWS[i]; if(!r||!confirm(`🗑 លុបថ្ងៃឈប់នេះ?\n${r.staff} · ${fmtD(r.date)} · ${offLbl(r)}\n(ទៅក្នុងធុងសំរាម — អាចយកមកវិញបាន)`)) return;
  try{ for(const x of OFFALL.filter(y=>y.staff===r.staff&&y.date===r.date)){ await api('delete',{key:bossKey(),id:String(x._id)}); OFFALL=OFFALL.filter(y=>y!==x); } }catch(e){ alert('លុបមិនបាន៖ '+e.message); } offTidy(); attBoss(); };
let OFFROWS=[];
function drawOff(){ const el=$('attOffT'); if(!el) return; OFFROWS=OFF.filter(r=>r.date.startsWith(attM)&&(!attS||r.staff===attS));
  el.innerHTML='<tr><th>ថ្ងៃ</th><th>បុគ្គលិក</th><th>ប្រភេទ</th><th>ហេតុផល</th><th>តាមច្បាប់</th><th class="att-noprint"></th></tr>'+(OFFROWS.map((r,i)=>{ const c=offCut(r); return `<tr><td>${esc(dayName(r.date))} ${esc(fmtD(r.date))}</td><td><b>${esc(r.staff)}</b></td><td class="${offBan(r.date)?'att-bad':c?'att-warn':'att-ok'}">${esc(offLbl(r))}${r.act!=='off'&&offBan(r.date)?'<br>⛔ ថ្ងៃហាមឃាត់':''}${r.act!=='half'&&ATT.some(a=>a.act==='in'&&a.staff===r.staff&&a.date===r.date)?'<br>⚠️ តែមាន Check In ថ្ងៃនេះ':''}</td><td>${esc(r.why||'—')}</td><td class="${c?'att-bad':'att-ok'}">${cutLbl(c)}${offX(r)>1?' (×'+offX(r)+')':''}</td><td class="att-noprint"><button class="btn alt sm" onclick="attOffDel(${i})">🗑 លុប</button></td></tr>`; }).join('')||'<tr><td colspan="6" class="muted">គ្មានថ្ងៃឈប់ខែនេះ</td></tr>'); }
function injectBoss(){
  if($('t-attend')||!$('tabs')) return;
  const pb=document.querySelector('#tabs button[data-t="payroll"]'); const b=document.createElement('button'); b.dataset.t='attend'; b.textContent='🕒 វត្តមាន';
  pb?pb.after(b):$('tabs').appendChild(b);
  const sec=document.createElement('section'); sec.id='t-attend'; sec.className='hide';
  sec.innerHTML=`<div class="row att-noprint" style="flex-wrap:wrap">
      <select id="attM" onchange="attBoss()" style="width:auto"></select>
      <select id="attS" onchange="attBoss()" style="width:auto"><option value="">បុគ្គលិកទាំងអស់</option></select>
      <button class="btn sm" onclick="attCsv()">⬇️ CSV (Google Sheets)</button>
      <button class="btn alt sm" onclick="attPrint()">🖨 បោះពុម្ព / PDF</button>
      <button class="btn alt sm" onclick="attEdit(-1)">➕ បញ្ចូលដោយដៃ</button>
      <button class="btn alt sm" onclick="attOffBoss()">🌴 បញ្ចូលថ្ងៃឈប់</button>
      <a class="btn alt sm" href="#f/attend" target="_blank" rel="noopener" style="text-decoration:none">🕒 បើកទំព័របុគ្គលិក</a></div>
    <details id="attCfgBox" class="card att-noprint" style="margin:12px 0"><summary style="cursor:pointer;font-weight:700;font-size:17px">👥 បុគ្គលិក &amp; វេន <span class="muted" id="attCfgSum" style="font-weight:400;font-size:14px"></span></summary><div id="attCfgBody" style="margin-top:10px"></div></details>
    <div id="attPrintArea">
      <h2 style="margin-top:6px">🟢 ថ្ងៃនេះ <span class="muted" id="attTodayD" style="font-size:14px;font-weight:400"></span></h2><div id="attWho" class="att-who"></div>
      <h2 id="attSumH">📊 សង្ខេបប្រចាំខែ</h2><div class="tw"><table id="attSum"></table></div>
      <p class="muted att-noprint" style="font-size:13px">មកយឺត = ចូលក្រោយម៉ោងចាប់ផ្ដើមវេន លើសពី ១០ នាទី · ចេញមុន = ចេញមុនម៉ោងបញ្ចប់វេន លើសពី ១០ នាទី</p>
      <h2>🌴 ថ្ងៃឈប់ (Day Off · កន្លះថ្ងៃ)</h2><div class="tw"><table id="attOffT"></table></div>
      <p class="muted" style="font-size:13px">Day Off អនុញ្ញាតថ្ងៃអង្គារ ពុធ ព្រហស្បតិ៍ = មិនកាត់ គ្មានពិន័យ · ឈប់កន្លះថ្ងៃ = កាត់កន្លះថ្ងៃ · ឈប់ថ្ងៃហាមឃាត់ (សុក្រ សៅរ៍ អាទិត្យ ច័ន្ទ) = កាត់គុណ ៣ · ឈប់អត់ច្បាប់ (មេបញ្ចូល) = កាត់គុណ ២។ មេជាអ្នកសម្រេចចំនួនប្រាក់ក្នុង Slip។</p>
      <h2>💵 វិភាគការកាត់ប្រាក់ (មិនគោរព Policy)</h2><div class="tw"><table id="attCut"></table></div>
      <p class="muted" style="font-size:13px">មកយឺត ក្នុងមួយលើក៖ ៥–១៥ នាទី $0.50 · ១៦–៣០ នាទី $1 · ៣១–៦០ នាទី $2 · លើស ៦០ នាទី $3។ នេះជាការគណនាសម្រាប់មេពិនិត្យ — មិនកាត់ប្រាក់ខែដោយស្វ័យប្រវត្តិទេ។ ការឈប់ និងខូចសម្ភារៈ បង្ហាញតែពេលមេបានសម្រេចកាត់ក្នុង «💬 សារ &amp; សំណើ» (រក្សាទុក ៦០ ថ្ងៃ)។</p>
      <h2>📅 លម្អិតប្រចាំថ្ងៃ</h2><div class="tw"><table id="attDays"></table></div>
    </div>`;
  const main=document.querySelector('#bossApp main'); const pay=$('t-payroll'); pay?pay.after(sec):main.appendChild(sec);
  drawCfg(); cfgLoad(bossKey()).then(ok=>{ if(ok){ EDIT=null; drawCfg(); attBoss(); } });
}
/* ---------- 👥 staff & shifts editor (boss) ---------- */
let EDIT=null;
function drawCfg(){
  const body=$('attCfgBody'); if(!body) return; if(!EDIT) EDIT=JSON.parse(JSON.stringify(cfgGet()));
  const E=EDIT; $('attCfgSum').textContent=`· ${E.staff.length} នាក់ · ${E.shifts.length} វេន`;
  if(!E.staff.length) $('attCfgBox').open=true;
  const opt=cur=>E.shifts.map(sh=>`<option value="${esc(sh.id)}" ${sh.id===cur?'selected':''}>${esc(shIcon(sh)+' '+sh.name+' '+sh.start+'–'+sh.end)}</option>`).join('')+`<option value="" ${!cur?'selected':''}>— គ្មានវេន —</option>`;
  body.innerHTML=`<p class="muted" style="margin-top:0">① វាយឈ្មោះ → ជ្រើសវេន → ចុច ➕ បន្ថែម (បន្ថែមបុគ្គលិកបានច្រើនមិនកំណត់) ② បុគ្គលិកណាធ្វើម៉ោងខុសពីវេន → កែ <b>ម៉ោងចូល / ម៉ោងចេញ</b> ក្នុងជួររបស់គេ (ម៉ោងពណ៌ក្រហម = ម៉ោងផ្ទាល់ខ្លួន · ម៉ោងស្រាល = តាមវេន) ③ ចង់បានវេនថ្មី → ចុះទៅ 🕒 វេន &amp; ម៉ោង ខាងក្រោម ④ ចុច <b>💾 រក្សាទុក</b>។ ថេប្លេតទាំងអស់នឹងទាញឈ្មោះ និងវេនដោយខ្លួនឯង។</p>
    <div class="row" style="flex-wrap:wrap;gap:8px"><input id="attNewN" placeholder="ឈ្មោះបុគ្គលិក (ឧ. ម៉ើត)" style="flex:1;min-width:160px" onkeydown="if(event.key==='Enter')attCfgAdd()"><select id="attNewS" style="width:auto">${opt(E.shifts[0]&&E.shifts[0].id)}</select><button class="btn" onclick="attCfgAdd()">➕ បន្ថែម</button></div>
    <div class="tw" style="margin-top:10px"><table><tr><th>#</th><th>ឈ្មោះ</th><th>វេន</th><th>ម៉ោងចូល</th><th>ម៉ោងចេញ</th><th></th></tr>${E.staff.length?E.staff.map((x,i)=>`<tr><td>${i+1}</td><td><input value="${esc(x.name)}" onchange="attCfgName(${i},this.value)" style="min-width:120px"></td><td><select onchange="attCfgShift(${i},this.value)" style="width:auto">${opt(x.shift)}</select></td>${(()=>{ const sh=E.shifts.find(y=>y.id===x.shift); const own=!!(x.start||x.end);
      const cell=k=>`<td><input type="time" value="${esc(x[k]||(sh?sh[k]:''))}" onchange="attCfgOwn(${i},'${k}',this.value)" style="${x[k]?'border-color:var(--bad,#c00);font-weight:700':'opacity:.6'}" title="ទុកដូចវេន ឬដាក់ម៉ោងផ្ទាល់ខ្លួន"></td>`;
      return cell('start')+cell('end'); })()}<td style="white-space:nowrap">${(x.start||x.end)?`<button class="btn alt sm" onclick="attCfgOwnReset(${i})" title="ប្រើម៉ោងវេនវិញ">↩️ ម៉ោងវេន</button> `:''}<button class="btn alt sm" onclick="attCfgDel(${i})">🗑 លុប</button></td></tr>`).join(''):'<tr><td colspan="6" class="muted">មិនទាន់មានបុគ្គលិក — វាយឈ្មោះខាងលើ</td></tr>'}</table></div>
    <h3 style="margin:16px 0 6px">🕒 វេន &amp; ម៉ោង <span class="muted" style="font-weight:400;font-size:13px">· ដាក់ឈ្មោះវេន និងម៉ោងតាមចិត្ត · បន្ថែមវេនបានច្រើនតាមត្រូវការ</span></h3>
    <div class="tw"><table><tr><th></th><th>ឈ្មោះវេន</th><th>ចាប់ផ្ដើម</th><th>បញ្ចប់</th><th>បុគ្គលិក</th><th></th></tr>${E.shifts.map((sh,i)=>`<tr><td style="font-size:20px">${shIcon(sh)}</td><td><input value="${esc(sh.name)}" placeholder="ឧ. វេនយប់ ២" onchange="attCfgSh(${i},'name',this.value)" style="min-width:110px"></td><td><input type="time" value="${esc(sh.start)}" onchange="attCfgSh(${i},'start',this.value)"></td><td><input type="time" value="${esc(sh.end)}" onchange="attCfgSh(${i},'end',this.value)"></td><td class="muted">${E.staff.filter(x=>x.shift===sh.id).length} នាក់</td><td><button class="btn alt sm" onclick="attCfgShDel(${i})">🗑 លុប</button></td></tr>`).join('')}</table></div>
    <div class="row" style="margin-top:8px"><button class="btn alt" onclick="attCfgShAdd()">➕ បន្ថែមវេនថ្មី</button></div>
    <div class="row" style="margin-top:12px;align-items:center;flex-wrap:wrap"><button class="btn big" id="attCfgSave" onclick="attCfgSave()">💾 រក្សាទុក</button><span id="attCfgMsg" class="muted"></span></div>`;
}
const dirty=()=>{ const m=$('attCfgMsg'); if(m){ m.textContent='⚠️ មិនទាន់រក្សាទុក — ចុច 💾 រក្សាទុក'; m.style.color='var(--bad)'; } };
window.attCfgAdd=()=>{ const n=($('attNewN').value||'').trim().replace(/\s+/g,' ').slice(0,40); if(!n) return $('attNewN').focus();
  if(EDIT.staff.some(x=>x.name===n)) return alert('មានឈ្មោះនេះរួចហើយ');
  EDIT.staff.push({name:n,shift:$('attNewS').value}); const keep=$('attNewS').value; drawCfg(); $('attNewS').value=keep; dirty(); $('attNewN').focus(); };
window.attCfgName=(i,v)=>{ v=String(v||'').trim().slice(0,40); if(v) EDIT.staff[i].name=v; drawCfg(); dirty(); };
window.attCfgShift=(i,v)=>{ EDIT.staff[i].shift=v; drawCfg(); dirty(); };
window.attCfgOwn=(i,k,v)=>{ const x=EDIT.staff[i], sh=EDIT.shifts.find(y=>y.id===x.shift); v=String(v||''); if(!v||(sh&&sh[k]===v)) delete x[k]; else x[k]=v; drawCfg(); dirty(); };
window.attCfgOwnReset=i=>{ delete EDIT.staff[i].start; delete EDIT.staff[i].end; drawCfg(); dirty(); };
window.attCfgDel=i=>{ if(!confirm('លុប "'+EDIT.staff[i].name+'" ចេញពីបញ្ជី?\n(កំណត់ត្រាវត្តមានចាស់ៗ នៅដដែល)')) return; EDIT.staff.splice(i,1); drawCfg(); dirty(); };
window.attCfgSh=(i,k,v)=>{ v=String(v||''); if(k==='name'){ v=v.trim().slice(0,40); if(!v) return drawCfg(); } EDIT.shifts[i][k]=v; drawCfg(); dirty(); };
window.attCfgShAdd=()=>{ const id='s'+Date.now().toString(36); EDIT.shifts.push({id,name:'វេនថ្មី '+(EDIT.shifts.length+1),start:'08:00',end:'17:00'}); drawCfg(); dirty();
  const ins=document.querySelectorAll('#attCfgBody input[placeholder="ឧ. វេនយប់ ២"]'); const last=ins[ins.length-1]; if(last){ last.focus(); last.select(); } };
window.attCfgShDel=i=>{ const sh=EDIT.shifts[i]; if(EDIT.shifts.length<=1) return alert('ត្រូវមានយ៉ាងហោចណាស់ ១ វេន');
  const used=EDIT.staff.filter(x=>x.shift===sh.id); if(!confirm('លុបវេន "'+sh.name+'"?'+(used.length?'\nបុគ្គលិក '+used.length+' នាក់ក្នុងវេននេះ នឹងទៅជា "គ្មានវេន" (ជ្រើសវេនថ្មីឲ្យគេវិញ)':'')+'\n(កំណត់ត្រាវត្តមានចាស់ៗ នៅដដែល)')) return;
  used.forEach(x=>x.shift=''); EDIT.shifts.splice(i,1); drawCfg(); dirty(); };
window.attCfgSave=async()=>{ const b=$('attCfgSave'); b.disabled=true; b.textContent='⏳ កំពុងរក្សាទុក…';
  try{ EDIT.work=cfgGet().work; await api('setAttCfg',{key:bossKey(),cfg:EDIT}); cfgSet(EDIT); EDIT=null; drawCfg(); attBoss(); const m=$('attCfgMsg'); m.textContent='✅ រក្សាទុករួច — ថេប្លេតនឹងឃើញឈ្មោះថ្មីពេលបើកទំព័រ 🕒'; m.style.color='var(--ok)'; }
  catch(e){ alert(/Unknown action/.test(e.message)?'ម៉ាស៊ីនមេ (Apps Script) មិនទាន់ Deploy កំណែថ្មី':'រក្សាទុកមិនបាន៖ '+e.message); }
  finally{ const bb=$('attCfgSave'); if(bb){ bb.disabled=false; bb.textContent='💾 រក្សាទុក'; } } };
function pairUp(list){ // list of punches of ONE staff → shifts
  const P=[...list].sort((a,b)=>String(a.at).localeCompare(String(b.at))); const out=[]; let open=null;
  for(const r of P){
    if(r.act==='in'){ if(open) out.push({...open,miss:'out'}); open={staff:r.staff,date:r.date,inT:r.time,inAt:r.at,inId:r._id,dev:r.device,shift:r.shift,sStart:r.shiftStart,sEnd:r.shiftEnd}; }
    else { if(open&&(new Date(r.at)-new Date(open.inAt))<20*3600e3){ out.push({...open,outT:r.time,outAt:r.at,outDate:r.date,outId:r._id,outWhy:r.why||'',min:(new Date(r.at)-new Date(open.inAt))/6e4}); open=null; }
      else { if(open){ out.push({...open,miss:'out'}); open=null; } out.push({staff:r.staff,date:r.date,outT:r.time,outAt:r.at,outId:r._id,miss:'in',dev:r.device,shift:r.shift,sStart:r.shiftStart,sEnd:r.shiftEnd}); } }
  }
  if(open){ const stillOn=(Date.now()-new Date(open.inAt))<20*3600e3; out.push({...open,miss:stillOn?'working':'out'}); }
  return out;
}
function shifts(){ const by={}; ATT.forEach(r=>{(by[r.staff]=by[r.staff]||[]).push(r)}); return Object.values(by).flatMap(pairUp).sort((a,b)=>(b.date+(b.inT||b.outT)).localeCompare(a.date+(a.inT||a.outT))); }
const wrapDiff=(t,ref)=>{ const a=toMin(t), b=toMin(ref); if(a==null||b==null) return null; return ((a-b+1440+720)%1440)-720; }; // minutes, works across midnight
function shiftFor(s){ if(s.sStart) return {name:s.shift,start:s.sStart,end:s.sEnd}; const x=staffShift(s.staff); return x; }
function lateMin(s){ const sh=shiftFor(s); if(!sh||!s.inT||halfOf(s,sh)==='first') return 0; const d=wrapDiff(s.inT,sh.start); return d!=null&&d>10&&d<6*60?d:0; }
function earlyMin(s){ const sh=shiftFor(s); if(!sh||!s.outT||!s.inT||halfOf(s,sh)==='last') return 0; const d=wrapDiff(s.outT,sh.end); return d!=null&&d< -10&&d>(s.outWhy?-12:-6)*60?-d:0; }
/* 💵 late deductions by the work-rules tiers, per late arrival (the "មកយឺត" column above still starts after 10 min) */
const LATE_TIERS=[[5,15,.5],[16,30,1],[31,60,2],[61,359,3]];
function lateTier(s){ const sh=shiftFor(s); if(!sh||!s.inT||halfOf(s,sh)==='first') return -1; const d=wrapDiff(s.inT,sh.start); return d==null?-1:LATE_TIERS.findIndex(t=>d>=t[0]&&d<=t[1]); }
/* 📊 payrep.js: one month of shifts with the same late / early rules as this tab */
window.ajAttMonth=m=>shifts().filter(s=>String(s.date).startsWith(m)).map(s=>{ const i=lateTier(s), sh=shiftFor(s); return {staff:s.staff,date:s.date,inT:s.inT||'',outT:s.outT||'',outAt:s.outAt||'',min:s.min||0,miss:s.miss||'',late:i>=0?wrapDiff(s.inT,sh.start):0,lateA:i>=0?LATE_TIERS[i][2]:0,early:earlyMin(s),why:s.outWhy||''}; });
function drawCut(MS,names){ const box=$('attCut'); if(!box) return; const $$=n=>'$'+n.toFixed(2);
  const R={}; names.forEach(n=>R[n]={t:[0,0,0,0],dec:[]}); MS.forEach(s=>{ const i=lateTier(s); if(i>=0&&R[s.staff]) R[s.staff].t[i]++; });
  const w=cfgGet().work; const key=x=>String(x||'').trim().toLowerCase().replace(/\s+/g,' '); const al=w.alias||{}; const main=x=>key(al[key(x)]||x);
  (Array.isArray(w.msg)?w.msg:[]).forEach(m=>{ if(!m||!m.who||!(m.pay==='cut'||m.charge)||!pp(m.at).date.startsWith(attM)) return; if(attS&&main(m.who)!==main(attS)) return;
    const n=Object.keys(R).find(x=>main(x)===main(m.who))||m.who; (R[n]=R[n]||{t:[0,0,0,0],dec:[]}).dec.push([m.pay==='cut'?'កាត់ '+(m.cut||'(មិនបានបញ្ជាក់ចំនួន)'):'',m.charge?'ពិន័យ '+m.charge:''].filter(Boolean).join(' + ')); });
  let all=0; const rows=Object.entries(R).map(([n,o])=>{ const sum=o.t.reduce((a,c,i)=>a+c*LATE_TIERS[i][2],0); all+=sum;
    return `<tr><td><b>${esc(n)}</b></td>${o.t.map(c=>`<td>${c?c+' ដង':'—'}</td>`).join('')}<td class="${sum?'att-bad':'att-ok'}"><b>${$$(sum)}</b></td><td>${o.dec.map(esc).join('<br>')||'—'}</td></tr>`; });
  box.innerHTML='<tr><th>បុគ្គលិក</th><th>យឺត ៥–១៥ ន.</th><th>១៦–៣០ ន.</th><th>៣១–៦០ ន.</th><th>លើស ៦០ ន.</th><th>សរុបមកយឺត</th><th>មេបានសម្រេចកាត់</th></tr>'+(rows.length?rows.join('')+`<tr><td colspan="5"><b>សរុបមកយឺតទាំងអស់</b></td><td><b>${$$(all)}</b></td><td></td></tr>`:'<tr><td colspan="7" class="muted">គ្មានទិន្នន័យខែនេះ</td></tr>'); }
window.attBoss=function(){
  if(!$('t-attend')) return;
  const months=[...new Set([ppToday().slice(0,7),...[...ATT,...OFF].map(r=>String(r.date||'').slice(0,7))])].filter(Boolean).sort().reverse();
  const mSel=$('attM'); const cur=mSel.value||attM||months[0]; mSel.innerHTML=months.map(m=>`<option value="${m}">${esc(fmtD(m))}</option>`).join(''); mSel.value=cur; attM=cur;
  const cfgNames=cfgGet().staff.map(x=>x.name); const staffAll=[...new Set([...cfgNames,...ATT.map(r=>r.staff)])];
  const sSel=$('attS'); const cs=sSel.value; sSel.innerHTML='<option value="">បុគ្គលិកទាំងអស់</option>'+staffAll.map(n=>`<option>${esc(n)}</option>`).join(''); sSel.value=staffAll.includes(cs)?cs:''; attS=sSel.value;
  const SH=shifts();
  /* today */
  const t=ppToday(); $('attTodayD').textContent='ថ្ងៃ'+dayName(t)+' '+fmtD(t);
  const tod=SH.filter(s=>s.date===t||s.outDate===t||s.miss==='working');
  const chips=staffAll.map(n=>{ const s=tod.filter(x=>x.staff===n); const of=offOn(n,t); if(!s.length&&of) return `<span class="att-chip">${esc(offLbl(of))} — ${esc(n)}</span>`; if(!s.length) return `<span class="att-chip">⚪ ${esc(n)} — មិនទាន់មក</span>`;
    const w=s.find(x=>x.miss==='working'); if(w) return `<span class="att-chip in">🟢 ${esc(n)} — កំពុងធ្វើការ តាំងពី ${esc(w.inT)}</span>`;
    const l=s[0]; return `<span class="att-chip">🏁 ${esc(n)} — ${l.inT?esc(l.inT):'?'} → ${l.outT?esc(l.outT):'?'}</span>`; });
  OFF.filter(o=>o.date>t&&o.date<=addDays(t,14)).sort((a,b)=>a.date.localeCompare(b.date)).forEach(o=>chips.push(`<span class="att-chip">📅 ${esc(o.staff)} — ${esc(offLbl(o).split(' — ')[0])} ${esc(dayName(o.date)+' '+fmtD(o.date))}</span>`));
  $('attWho').innerHTML=chips.join('')||'<span class="muted">មិនទាន់មានកំណត់ត្រា។ ឲ្យបុគ្គលិកបើកលីង 🕒 (ផ្ទាំង លីងថេប្លេត) ហើយចុចឈ្មោះខ្លួនឯង។</span>';
  /* month */
  const MS=SH.filter(s=>String(s.date).startsWith(attM)&&(!attS||s.staff===attS));
  const sum={}; staffAll.filter(n=>!attS||n===attS).forEach(n=>sum[n]={days:new Set(),min:0,late:0,lateMin:0,early:0,miss:0});
  MS.forEach(s=>{ const o=sum[s.staff]; if(!o) return; o.days.add(s.date); o.min+=s.min||0; const lm=lateMin(s); if(lm){o.late++;o.lateMin+=lm;} if(earlyMin(s)) o.early++; if(s.miss==='out'||s.miss==='in') o.miss++; });
  $('attSumH').textContent='📊 សង្ខេបខែ '+fmtD(attM);
  $('attSum').innerHTML=`<tr><th>បុគ្គលិក</th><th>ថ្ងៃធ្វើការ</th><th>ម៉ោងសរុប</th><th>មធ្យម/ថ្ងៃ</th><th>មកយឺត</th><th>ចេញមុន</th><th>ភ្លេចចុច</th><th>វេន</th></tr>`+
    (Object.keys(sum).length?Object.entries(sum).map(([n,o])=>`<tr><td><b>${esc(n)}</b></td><td>${o.days.size}</td><td>${hm(o.min)}</td><td>${o.days.size?hmShort(o.min/o.days.size):'—'}</td><td class="${o.late?'att-warn':''}">${o.late?o.late+' ដង ('+o.lateMin+' នាទី)':'—'}</td><td class="${o.early?'att-warn':''}">${o.early?o.early+' ដង':'—'}</td><td class="${o.miss?'att-bad':''}">${o.miss?o.miss+' ដង':'—'}</td><td class="muted">${esc(shiftLbl(staffShift(n))||'—')}</td></tr>`).join(''):'<tr><td colspan="8" class="muted">គ្មានទិន្នន័យខែនេះ</td></tr>');
  drawOff(); drawCut(MS,Object.keys(sum));
  ROWS=[]; $('attDays').innerHTML=`<tr><th>ថ្ងៃ</th><th>បុគ្គលិក</th><th>ចូល</th><th>ចេញ</th><th>វេន</th><th>ម៉ោងធ្វើការ</th><th>ស្ថានភាព</th><th class="att-noprint"></th></tr>`+
    (MS.length?MS.map(s=>{ const lm=lateMin(s), em=earlyMin(s); const sh=shiftFor(s);
      const warn=[lm?`⏰ យឺត ${lm} នាទី`:'',em?`↩️ ចេញមុន ${em} នាទី${s.outWhy?' — '+esc(s.outWhy):''}`:''].filter(Boolean).join(' · ');
      const st=s.miss==='working'?`<td class="att-ok">🟢 កំពុងធ្វើការ${lm?' · ⏰ យឺត '+lm+' នាទី':''}</td>`:s.miss==='out'?'<td class="att-bad">⚠️ ភ្លេច Check Out</td>':s.miss==='in'?'<td class="att-bad">⚠️ គ្មាន Check In</td>':warn?`<td class="att-warn">${warn}</td>`:'<td class="att-ok">✅ ត្រឹមត្រូវ</td>';
      const ri=ROWS.push(s)-1;
      return `<tr><td>${esc(dayName(s.date))} ${esc(fmtD(s.date))}</td><td><b>${esc(s.staff)}</b></td><td>${esc(s.inT||'—')}</td><td>${esc(s.outT||'—')}${s.outDate&&s.outDate!==s.date?' <small class="muted">(ថ្ងៃបន្ទាប់)</small>':''}</td><td class="muted">${sh?esc(sh.name||''):'—'}</td><td>${s.min?hm(s.min):'—'}</td>${st}<td class="att-noprint"><button class="btn sm" onclick="attEdit(${ri})">✏️ កែ</button></td></tr>`; }).join(''):'<tr><td colspan="8" class="muted">គ្មានទិន្នន័យ</td></tr>');
};
window.attDel=async id=>{ const r=ATT.find(x=>String(x._id)===String(id)); if(!r) return;
  if(!confirm(`🗑 លុបការចុចនេះ?\n${r.staff} · ${r.act==='in'?'ចូល':'ចេញ'} ${r.time} · ${fmtD(r.date)}\n(ទៅក្នុងធុងសំរាម — អាចយកមកវិញបាន)`)) return;
  try{ await api('delete',{key:bossKey(),id:String(id)}); }catch(e){ return alert('លុបមិនបាន៖ '+e.message); }
  ATT=ATT.filter(x=>String(x._id)!==String(id)); attBoss(); };
/* ---------- ✏️ edit one shift (fix forgotten / wrong check in or out) ---------- */
let ROWS=[];
const ppAt=(date,t)=>new Date(date+'T'+t+':00+07:00').toISOString();
window.attEdit=i=>{
  const s=i>=0?ROWS[i]:null; window._attEditRow=s;
  const names=[...new Set([...cfgGet().staff.map(x=>x.name),...ATT.map(r=>r.staff)])];
  $('dT').textContent=s?'✏️ កែម៉ោង — '+s.staff:'➕ បញ្ចូលម៉ោងដោយដៃ'; try{setDocBtns(null)}catch(e){}
  $('dB').innerHTML=`<div style="display:grid;gap:12px;max-width:420px">
    <label>បុគ្គលិក<br>${s?`<b style="font-size:18px">${esc(s.staff)}</b>`:`<select id="ae_n">${names.map(n=>`<option ${n===attS?'selected':''}>${esc(n)}</option>`).join('')}</select>`}</label>
    <label>ថ្ងៃចូលធ្វើការ<br><input type="date" id="ae_d" value="${esc(s?s.date:ppToday())}"></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <label>✅ ម៉ោងចូល<br><input type="time" id="ae_in" value="${esc(s&&s.inT||'')}"></label>
      <label>🏁 ម៉ោងចេញ<br><input type="time" id="ae_out" value="${esc(s&&s.outT||'')}"></label></div>
    <p class="muted" style="margin:0;font-size:13px">ម៉ោងកម្ពុជា · បើម៉ោងចេញតិចជាងម៉ោងចូល (វេនយប់) ប្រព័ន្ធគិតជាថ្ងៃបន្ទាប់ដោយខ្លួនឯង · ទុកចន្លោះទទេ = មិនមាន</p>
    <div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn big" id="ae_save" onclick="attEditSave()">💾 រក្សាទុក</button>${s?`<button class="btn alt" onclick="attEditDel()">🗑 លុបវេននេះ</button>`:''}<button class="btn alt" onclick="closeDlg()">បោះបង់</button></div>
    <div id="ae_msg" class="muted"></div></div>`;
  $('dlg').showModal();
};
async function attSubmit(rec){ const j=await api('submit',{type:'attend',data:rec,key:bossKey()}); if(j&&j.pdfToken) api('savePdf',{id:j.id,token:j.pdfToken,type:'attend',pdf:''}).catch(()=>{}); ATT.push({...rec,_id:j.id}); }
async function attRemove(id){ if(!id) return; await api('delete',{key:bossKey(),id:String(id)}); ATT=ATT.filter(x=>String(x._id)!==String(id)); }
window.attEditSave=async()=>{
  const s=window._attEditRow; const n=s?s.staff:($('ae_n')&&$('ae_n').value); if(!n) return alert('សូមជ្រើសបុគ្គលិក (បញ្ចូលឈ្មោះនៅ 👥 បុគ្គលិក & វេន ជាមុនសិន)');
  const d=$('ae_d').value, tin=$('ae_in').value, tout=$('ae_out').value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return alert('សូមដាក់ថ្ងៃ');
  if(!tin&&!tout) return alert('សូមដាក់ម៉ោងចូល ឬម៉ោងចេញ');
  const outDate=(tin&&tout&&tout<tin)?addDays(d,1):d;
  const sh=staffShift(n); const base={type:'attend',staff:n,device:'មេ (កែ/បញ្ចូលដោយដៃ)',manual:true,ciAt:new Date().toISOString(),...(sh?{shift:sh.name,shiftStart:sh.start,shiftEnd:sh.end}:{})};
  const btn=$('ae_save'); btn.disabled=true; btn.textContent='⏳ កំពុងរក្សាទុក…';
  try{
    const inChanged=!s||tin!==(s.inT||'')||(s.inT&&d!==s.date), outChanged=!s||tout!==(s.outT||'')||(s.outT&&outDate!==(s.outDate||s.date));
    if(inChanged){ if(tin) await attSubmit({...base,act:'in',at:ppAt(d,tin),date:d,time:tin,ci:d}); if(s&&s.inId) await attRemove(s.inId); }
    if(outChanged){ if(tout) await attSubmit({...base,act:'out',at:ppAt(outDate,tout),date:outDate,time:tout,ci:outDate}); if(s&&s.outId) await attRemove(s.outId); }
    closeDlg(); attBoss();
  }catch(e){ alert('រក្សាទុកមិនបាន៖ '+e.message); btn.disabled=false; btn.textContent='💾 រក្សាទុក'; }
};
window.attEditDel=async()=>{ const s=window._attEditRow; if(!s) return;
  if(!confirm(`🗑 លុបវេននេះ?\n${s.staff} · ${fmtD(s.date)} · ${s.inT||'—'} → ${s.outT||'—'}\n(ទៅក្នុងធុងសំរាម — អាចយកមកវិញបាន)`)) return;
  try{ await attRemove(s.inId); await attRemove(s.outId); closeDlg(); attBoss(); }catch(e){ alert('លុបមិនបាន៖ '+e.message); } };
window.attCsv=()=>{
  const MS=shifts().filter(s=>String(s.date).startsWith(attM)&&(!attS||s.staff===attS)).reverse();
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const rows=[['Date','Day','Staff','Shift','Check In','Check Out','Hours','Minutes','Status','Late (min)','Left early (min)','Reason']].concat(MS.map(s=>[s.date,dayName(s.date),s.staff,(shiftFor(s)||{}).name||'',s.inT||'',s.outT||'',s.min?hmShort(s.min):'',Math.round(s.min||0),
    s.miss==='working'?'Working':s.miss==='out'?'Missing check-out':s.miss==='in'?'Missing check-in':'OK',lateMin(s)||'',earlyMin(s)||'',s.outWhy||'']));
  const blob=new Blob(['﻿'+rows.map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`AJ-Attendance-${attM}${attS?'-'+attS:''}.csv`; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500); };
window.attPrint=()=>{
  const w=window.open('','_blank'); if(!w) return alert('សូមអនុញ្ញាត pop-up');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>A&J Attendance ${esc(attM)}</title><style>body{font-family:'Kantumruy Pro',system-ui,sans-serif;padding:18px;color:#111}table{width:100%;border-collapse:collapse;margin:8px 0 18px;font-size:13px}th,td{border:1px solid #ccc;padding:6px;text-align:left}th{background:#eee}.att-noprint{display:none}h2{font-size:17px}.muted{color:#666}.att-who{display:flex;flex-wrap:wrap;gap:6px}.att-chip{border:1px solid #ccc;border-radius:12px;padding:3px 8px;font-size:12px}</style></head><body>`+
    docHead('របាយការណ៍វត្តមានបុគ្គលិក / Staff Attendance — '+fmtD(attM)+(attS?' · '+attS:''))+$('attPrintArea').innerHTML+`<script>setTimeout(()=>print(),400)<\/script></body></html>`); w.document.close(); };

/* keep attendance records out of "ហ្វមទាំងអស់" / Today lists; give them their own tab */
const _renderAll=window.renderAll;
window.renderAll=renderAll=function(){
  if(Array.isArray(S.forms)&&S.forms.some(r=>r.type==='attend')){ const seen=new Set(); // same tap sent twice (slow internet) → keep one
    ATT=S.forms.filter(r=>r.type==='attend'&&r.staff&&r.at&&!isOff(r)).filter(r=>{ const k=r.staff+'|'+r.act+'|'+r.at; if(seen.has(k)) return false; seen.add(k); return true; });
    OFFALL=S.forms.filter(r=>r.type==='attend'&&r.staff&&r.at&&isOff(r)&&/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')); offTidy();
    S.forms=S.forms.filter(r=>r.type!=='attend'); }
  _renderAll.apply(this,arguments); injectBoss(); attBoss();
};
const _launch=window.renderLauncher;
window.renderLauncher=renderLauncher=function(){ _launch.apply(this,arguments); const L=$('launcher'); if(!L||L.querySelector('[data-att]')) return;
  const t=ppToday(); const inNow=new Set(); shifts().forEach(s=>{ if(s.miss==='working') inNow.add(s.staff); });
  const d=document.createElement('button'); d.setAttribute('data-att','1'); d.className='tile'; d.onclick=()=>showTab('attend');
  d.innerHTML=`<span class="ti">🕒</span><b>វត្តមានបុគ្គលិក</b><span class="ts">${inNow.size} នាក់កំពុងធ្វើការ</span>`;
  const pay=[...L.children].find(x=>/ប្រាក់ខែ/.test(x.textContent)); pay?pay.before(d):L.appendChild(d); };

/* home page link + open straight away if the page was loaded on #f/attend */
function homeLink(){ const h=$('homeList'); if(h&&!h.querySelector('[href="#f/attend"]')) h.insertAdjacentHTML('afterbegin',`<a href="#f/attend"><div class="card"><h3>🕒 Check In / Check Out បុគ្គលិក</h3><div class="muted">បុគ្គលិកចុចឈ្មោះខ្លួនឯង ពេលមកដល់ និងពេលចេញ</div></div></a>`); }
window.addEventListener('hashchange',homeLink);
if(location.hash==='#f/attend') route(); else homeLink();
if($('bossApp')&&!$('bossApp').classList.contains('hide')){ injectBoss(); attBoss(); }
})();
