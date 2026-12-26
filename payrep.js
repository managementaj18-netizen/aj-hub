/* payrep.js v1 */
/* =====================================================================
   📊 PAYROLL → one report per staff member — A&J Kampot Hub (boss only)
   Tab «ប្រាក់ខែ»: a card per person; tap it (or the name in a slip row) → that person's month only:
   late / left early / forgotten punches (attend.js), tasks not done or wrong (work.js), deductions, warnings, slips.
   Nothing is deducted by itself: late amounts are a calculation, the boss ticks what goes into the slip.
   Staff type their names in different ways, so other spellings are linked to the attendance name in cfg.work.repAlias.
   That map is used only here: reports, messages and PINs keep their own names.
   ===================================================================== */
(function(){
'use strict';
const AC=()=>window.ajCfg, W=()=>AC().get().work||{};
const nk=n=>String(n||'').replace(/[\u200b-\u200d]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const lk=n=>nk(n).replace(/[^a-z0-9\u1780-\u17ff]/g,'');
const usd=n=>'$'+(Number(n)||0).toFixed(2);
const staff=()=>(AC().get().staff||[]).map(x=>x.name);
const day=d=>esc(fmtD(d));
const near1=(a,b)=>{ if(a===b) return true; if(Math.min(a.length,b.length)<7||Math.abs(a.length-b.length)>1||a[0]!==b[0]) return false; let i=0; while(i<a.length&&a[i]===b[i]) i++; const A=a.slice(i),B=b.slice(i); return A.slice(1)===B.slice(1)||A.slice(1)===B||A===B.slice(1); };
/* any spelling → the main name (the one in 🕒 attendance) */
function main(n){ const w=W(), k=nk(n), get=o=>{ const e=Object.entries(o||{}).find(([x])=>nk(x)===k); return e&&e[1]; };
  const m=get(w.repAlias)||get(w.alias)||n, S0=staff(); return S0.find(x=>nk(x)===nk(m))||S0.find(x=>near1(lk(x),lk(m)))||String(m||'').trim(); }
const same=(a,b)=>nk(main(a))===nk(main(b));
const curMonth=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Phnom_Penh',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7);
const month=()=>($('prM')&&$('prM').value)||curMonth();
const att=m=>window.ajAttMonth?ajAttMonth(m):[], work=m=>window.ajWorkMonth?ajWorkMonth(m):[];
const offs=m=>window.ajOffMonth?ajOffMonth(m):[];
const kmDigits=s=>String(s||'').replace(/[០-៩]/g,d=>'០១២៣៤៥៦៧៨៩'.indexOf(d));
/* "5", "$5", "5$", "៥" → 5; "១ ថ្ងៃ" and other words → null (the boss types the amount) */
const amt=s=>{ const m=kmDigits(s).trim().match(/^\$?\s*(\d+(?:\.\d+)?)\s*\$?$/); return m?Number(m[1]):null; };
function decisions(m){ const D=new Map(), add=(id,who,at,cut,charge,txt)=>{ if(!who||!(cut!=null||charge)||D.has(id)) return; const d=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Phnom_Penh'}).format(new Date(at)); if(d.startsWith(m)) D.set(id,{who,d,cut,charge,txt:String(txt||'').replace(/\s+/g,' ').slice(0,90)}); };
  (Array.isArray(W().msg)?W().msg:[]).forEach(x=>{ if(x&&x.at) add(String(x.id),x.who,x.at,x.pay==='cut'?(x.cut||''):null,x.charge||'',x.m); });
  (S.forms||[]).forEach(r=>{ if(r.type==='msgack'&&r.msgId&&(r.at||r.ciAt)) add(String(r.msgId),r.who||r.name,r.at||r.ciAt,r.pay==='cut'?(r.cut||''):null,r.charge||'',r.msg); });
  return [...D.values()].sort((a,b)=>a.d.localeCompare(b.d)); }
function data(m){ return {A:att(m),O:offs(m),K:work(m),D:decisions(m),P:(S.payroll||[]).filter(p=>p.month===m)}; }
function person(n,m,X){ X=X||data(m); const A=X.A.filter(x=>same(x.staff,n)).sort((a,b)=>a.date.localeCompare(b.date)), K=X.K.filter(x=>same(x.staff,n)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const late=A.filter(x=>x.late), fines=K.flatMap(r=>r.fines.map(f=>({...f,d:r.date})));
  const O=X.O.filter(x=>same(x.staff,n)).sort((a,b)=>a.date.localeCompare(b.date));
  return {n,m,A,K,O,offN:O.filter(x=>x.act==='off'&&!x.ban).length,cutD:O.reduce((s,x)=>s+x.cut,0),late,lateA:late.reduce((s,x)=>s+x.lateA,0),early:A.filter(x=>x.early),miss:A.filter(x=>x.miss==='in'||x.miss==='out'),
    not:K.flatMap(r=>r.not.map(t=>({...t,d:r.date,l:r.name}))),bad:K.flatMap(r=>r.bad.map(t=>({...t,d:r.date,l:r.name}))),fines,fineA:fines.reduce((s,x)=>s+x.a,0),
    sentEarly:K.filter(r=>r.early),alone:K.filter(r=>r.alone),warn:K.filter(r=>r.warn),unrev:K.filter(r=>!r.rev).length,
    D:X.D.filter(x=>same(x.who,n)),P:X.P.filter(x=>same(x.name,n))}; }
function people(X){ const M=new Map(); [...staff(),...X.A.map(x=>x.staff),...X.O.map(x=>x.staff),...X.K.map(x=>x.staff),...X.D.map(x=>x.who),...X.P.map(x=>x.name)].forEach(n=>{ const p=main(n); if(p&&!M.has(nk(p))) M.set(nk(p),p); }); return [...M.values()]; }
const known=n=>staff().some(x=>nk(x)===nk(main(n)));
/* names that are not linked yet, with a suggestion: whose check-out is closest to the time these reports were sent */
function unlinked(X,m){ const L=new Map(); [...X.K.map(x=>x.staff),...X.D.map(x=>x.who),...X.P.map(x=>x.name)].forEach(n=>{ if(n&&!known(n)&&!L.has(nk(n))) L.set(nk(n),n); });
  return [...L.values()].map(n=>{ const v={}; let c=0; X.K.filter(r=>nk(r.staff)===nk(n)&&r.at).forEach(r=>{ let b=null,bd=30*6e4; X.A.forEach(s=>{ if(!s.outAt) return; const d=Math.abs(new Date(s.outAt)-new Date(r.at)); if(d<bd){ bd=d; b=s.staff; } }); if(b){ v[b]=(v[b]||0)+1; c++; } });
    const t=Object.entries(v).sort((a,b)=>b[1]-a[1])[0]; return {n,sug:t&&t[1]>c/2?main(t[0]):''}; }); }

const css=document.createElement('style'); css.textContent=`
.pr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin:10px 0 18px}
.pr-c{font:inherit;color:inherit;text-align:left;background:var(--card);border:2px solid var(--line);border-radius:14px;padding:12px 14px;cursor:pointer}
.pr-c:hover,.pr-c:focus-visible{border-color:var(--ink)}.pr-c b{font-size:17px;display:block;margin-bottom:4px}.pr-c div{font-size:14px;line-height:1.7}
.pr-r{color:var(--bad);font-weight:600}.pr-w{color:var(--warn);font-weight:600}.pr-g{color:var(--ok)}
.pr-ded label{display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid var(--line);font-size:15px}.pr-ded input[type=checkbox]{width:20px;height:20px;margin:0;flex:none}.pr-ded label span{flex:1}
.pr-rep .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr))}.pr-rep h2{margin:18px 0 6px;font-size:17px}`; document.head.appendChild(css);

function draw(){ const sec=$('t-payroll'); if(!sec||!window.ajCfg) return; let box=$('prStaff');
  if(!box){ box=document.createElement('div'); box.id='prStaff'; const st=$('prStats'); st.before(box); }
  const m=month(), X=data(m), U=unlinked(X,m), uk=new Set(U.map(u=>nk(u.n)));
  const card=n=>{ const o=person(n,m,X), dec=o.fineA+o.D.reduce((s,d)=>s+(amt(d.cut)||0)+(amt(d.charge)||0),0), words=o.D.some(d=>(d.cut!=null&&amt(d.cut)==null)||(d.charge&&amt(d.charge)==null));
    return `<button type="button" class="pr-c" data-n="${esc(n)}"><b>👤 ${esc(n)}</b><div>⏰ មកយឺត៖ ${o.late.length?`<span class="pr-w">${o.late.length} ដង · ${usd(o.lateA)}</span>`:'<span class="pr-g">គ្មាន</span>'}</div><div>🌴 Day Off ${o.offN}${o.cutD?` · <span class="pr-r">ឈប់ត្រូវកាត់ ${o.cutD} ថ្ងៃ</span>`:''}</div><div>📋 ការងារខុស៖ ${o.bad.length?`<span class="pr-r">${o.bad.length} ចំណុច</span>`:'<span class="pr-g">គ្មាន</span>'} · ✖ មិនបាន ${o.not.length}</div><div>💵 មេសម្រេចកាត់៖ ${dec||words?`<span class="pr-r">${dec?usd(dec):''}${words?' + មើលលម្អិត':''}</span>`:'<span class="pr-g">គ្មាន</span>'}</div></button>`; };
  box.innerHTML=`<h2>📊 របាយការណ៍បុគ្គលិកម្នាក់ៗ — ${esc(fmtD(m))}</h2><p class="muted" style="margin:0">ចុចឈ្មោះ ដើម្បីមើលតែរបាយការណ៍របស់គាត់៖ មកយឺត · ការងារខុស · ការកាត់ប្រាក់</p>
    <div class="pr-grid">${people(X).filter(n=>!uk.has(nk(n))).map(card).join('')||'<span class="muted">មិនទាន់មានបុគ្គលិក</span>'}</div>
    ${U.length?`<details class="card" open style="margin:0 0 18px"><summary style="cursor:pointer;font-weight:700">🔗 ឈ្មោះមិនទាន់ភ្ជាប់ (${U.length}) — ជ្រើសថាជានរណា</summary><p class="muted" style="font-size:13px">ប្រើសម្រាប់បូករបាយការណ៍ និងបង្ហាញសាររំលឹកឱ្យត្រូវមនុស្ស — មិនកែឈ្មោះក្នុងរបាយការណ៍ចាស់ទេ។ ឈ្មោះដែលជ្រើសស្រាប់ គឺប្រព័ន្ធស្មានតាមម៉ោងចេញ សូមពិនិត្យមុនរក្សាទុក។</p>
      ${U.map((u,i)=>`<div class="row" style="align-items:center;gap:8px;margin:6px 0"><b style="min-width:130px">${esc(u.n)}</b><span>→</span><select data-u="${i}" style="width:auto"><option value="">— មិនទាន់ដឹង / អ្នកផ្សេង —</option>${staff().map(s=>`<option ${nk(s)===nk(u.sug)?'selected':''}>${esc(s)}</option>`).join('')}</select><button type="button" class="btn alt sm" data-un="${i}">📊 មើល</button></div>`).join('')}
      <button type="button" class="btn" id="prLink">💾 រក្សាទុកការភ្ជាប់ឈ្មោះ</button> <span id="prLinkMsg"></span></details>`:''}`;
  box.querySelectorAll('.pr-c').forEach(b=>b.onclick=()=>payRep(b.dataset.n,m));
  box.querySelectorAll('[data-un]').forEach(b=>b.onclick=()=>payRep(U[+b.dataset.un].n,m));
  if(U.length) $('prLink').onclick=()=>saveLinks(U,box); }
async function saveLinks(U,box){ const L={}; box.querySelectorAll('[data-u]').forEach(s=>{ if(s.value) L[nk(U[+s.dataset.u].n)]=s.value; }); if(!Object.keys(L).length) return alert('សូមជ្រើសឈ្មោះយ៉ាងតិចមួយ');
  const b=$('prLink'), t=$('prLinkMsg'); b.disabled=true; t.textContent='⏳ កំពុងរក្សាទុក…';
  try{ if(!await AC().load(bossKey())) throw new Error('ទាក់ទងម៉ាស៊ីនមេមិនបាន'); const c=AC().get(); if(!c.work) c.work={}; c.work.repAlias={...(c.work.repAlias||{}),...L}; AC().set(c);
    await api('setAttCfg',{key:bossKey(),cfg:AC().get()}); const j=await api('attCfg',{key:bossKey()}); if(j&&j.cfg) AC().set(j.cfg);
    if(Object.entries(L).some(([k,v])=>((W().repAlias)||{})[k]!==v)) throw new Error('ម៉ាស៊ីនមេមិនបានរក្សាទុក'); draw(); }
  catch(e){ t.textContent='⚠️ '+e.message; b.disabled=false; } }

const tbl=(h,R)=>`<div class="tw"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${R.join('')}</table></div>`;
const none=t=>`<p class="pr-g" style="margin:4px 0">✅ ${t}</p>`;
let CUR=null;
window.payRep=(name,m)=>{ m=/^\d{4}-\d{2}$/.test(m||'')?m:month(); const n=main(name), o=person(n,m); CUR=o;
  const days=new Set(o.A.map(x=>x.date)).size, mins=o.A.reduce((s,x)=>s+(x.min||0),0), other=[...new Set(o.K.map(r=>r.staff).filter(x=>nk(x)!==nk(n)))];
  const ded=[]; if(o.late.length) ded.push({l:`មកយឺត ${o.late.length} ដង`,a:o.lateA,on:false,tag:'គណនា — មេមិនទាន់សម្រេច'});
  if(o.fines.length) ded.push({l:`ពិន័យការងារ ${o.fines.length} ចំណុច`,a:o.fineA,on:true,tag:'មេសម្រេចក្នុង 🔎 ត្រួតពិនិត្យ'});
  [['half',false,'ឈប់កន្លះថ្ងៃ'],['half',true,'ឈប់កន្លះថ្ងៃ ចំថ្ងៃហាមឃាត់ (×3)'],['abs',false,'ឈប់អត់ច្បាប់ (×2)'],['abs',true,'ឈប់អត់ច្បាប់ ចំថ្ងៃហាមឃាត់ (×3)'],['off',true,'ឈប់ថ្ងៃហាមឃាត់ (×3)']].forEach(([a,ban,l])=>{ const L=o.O.filter(x=>x.act===a&&x.ban===ban); if(L.length) ded.push({l:`${l} ${L.length} ដង = កាត់ ${L.reduce((s,x)=>s+x.cut,0)} ថ្ងៃ${a!=='half'?' + ថ្លៃបាយ':''}`,a:null,on:false,tag:'តាមច្បាប់ — មេមិនទាន់សម្រេច · '+L.map(x=>fmtD(x.date)).join(', ')}); });
  o.D.forEach(d=>{ if(d.cut!=null) ded.push({l:`កាត់ប្រាក់ខែ (${fmtD(d.d)})${d.cut&&amt(d.cut)==null?' — '+d.cut:''}`,a:amt(d.cut),on:true,tag:'មេសម្រេចក្នុង 💬 សារ'}); if(d.charge) ded.push({l:`ពិន័យតាមគោលការណ៍ (${fmtD(d.d)})${amt(d.charge)==null?' — '+d.charge:''}`,a:amt(d.charge),on:true,tag:'មេសម្រេចក្នុង 💬 សារ'}); });
  o.ded=ded;
  $('dT').textContent='📊 '+n+' · '+fmtD(m); try{setDocBtns(null)}catch(e){}
  $('dB').innerHTML=`<div class="pr-rep"><div id="prRep">
    ${other.length?`<p class="muted" style="margin:0 0 6px;font-size:13px">ឈ្មោះដែលគាត់ប្រើក្នុងរបាយការណ៍៖ ${other.map(esc).join(' · ')}</p>`:''}
    <div class="grid">${[['ថ្ងៃធ្វើការ',days],['ម៉ោងសរុប',Math.floor(mins/60)+'h '+String(Math.round(mins%60)).padStart(2,'0')],['មកយឺត',o.late.length+' ដង'],['ចេញមុន',o.early.length+' ដង'],['Day Off',o.offN+' ថ្ងៃ'],['ការងារខុស',o.bad.length],['ពិន័យ (មេសម្រេច)',usd(o.fineA)]].map(([l,v])=>`<div class="card stat"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    <h2>⏰ វត្តមាន</h2>
    ${o.A.length?(o.late.length?tbl(['ថ្ងៃ','ចូល','យឺត','តម្លៃតាមច្បាប់'],o.late.map(x=>`<tr><td>${day(x.date)}</td><td>${esc(x.inT)}</td><td class="pr-w">${x.late} នាទី</td><td>${usd(x.lateA)}</td></tr>`).concat(`<tr><td colspan="3"><b>សរុប</b></td><td><b>${usd(o.lateA)}</b></td></tr>`)):none('មិនមានមកយឺត')):'<p class="muted">គ្មានកំណត់ត្រាវត្តមានខែនេះ</p>'}
    ${o.early.length?`<p><b>↩️ ចេញមុនម៉ោង៖</b> ${o.early.map(x=>`${day(x.date)} (${x.early} នាទី${x.why?' — '+esc(x.why):''})`).join(' · ')}</p>`:''}
    ${o.miss.length?`<p><b>⚠️ ភ្លេចចុច៖</b> ${o.miss.map(x=>`${day(x.date)} (${x.miss==='out'?'Check Out':'Check In'})`).join(' · ')}</p>`:''}
    ${o.O.length?`<h2>🌴 ថ្ងៃឈប់</h2>`+tbl(['ថ្ងៃ','ប្រភេទ','ហេតុផល','តាមច្បាប់'],o.O.map(x=>`<tr><td>${day(x.date)}</td><td>${esc(x.lbl)}${x.act!=='off'&&x.ban?' · ⛔ ថ្ងៃហាមឃាត់':''}</td><td>${esc(x.why||'—')}</td><td class="${x.cut?'pr-r':'pr-g'}">${x.cut?'កាត់ '+x.cut+' ថ្ងៃ'+(x.act!=='half'?' + ថ្លៃបាយ':''):'មិនកាត់'}</td></tr>`)):''}
    <h2>📋 ការងារខុស (មេត្រួតឃើញ)</h2>
    ${o.bad.length?tbl(['ថ្ងៃ','ការងារ','មេកត់'],o.bad.map(x=>`<tr><td>${day(x.d)}</td><td>${esc(x.t)}</td><td class="pr-r">${esc(x.n||'✖ ខុស')}</td></tr>`)):none('មិនមាន')}
    ${o.unrev?`<p class="muted" style="font-size:13px">⏳ របាយការណ៍ ${o.unrev}/${o.K.length} មេមិនទាន់ត្រួត</p>`:''}
    ${o.fines.length?`<h2>💵 ពិន័យការងារ (មេសម្រេច)</h2>`+tbl(['ថ្ងៃ','ការងារ','ពិន័យ'],o.fines.map(x=>`<tr><td>${day(x.d)}</td><td>${esc(x.t)}</td><td class="pr-r">${usd(x.a)}</td></tr>`)):''}
    <h2>✖ ការងារដែលគាត់ចុច «មិនបាន» (${o.not.length})</h2>
    ${o.not.length?`<p class="muted" style="font-size:13px;margin:0">មិនមែនសុទ្ធតែជាកំហុសទេ — សូមមើលមូលហេតុ (ឧ. មិនទាន់ដល់ថ្ងៃ)។</p>`+tbl(['ថ្ងៃ','ការងារ','មូលហេតុ'],o.not.map(x=>`<tr><td>${day(x.d)}</td><td>${esc(x.t)}</td><td>${esc(x.n||'—')}</td></tr>`)):none('មិនមាន')}
    ${o.sentEarly.length||o.alone.length||o.warn.length?`<h2>📌 ផ្សេងៗ</h2>${o.warn.map(r=>`<p class="pr-r">🔴 លិខិតព្រមានលើកទី ${r.warn} — ${day(r.date)}</p>`).join('')}${o.sentEarly.length?`<p>⏰ ផ្ញើរបាយការណ៍មុនម៉ោង៖ ${o.sentEarly.map(r=>`${day(r.date)} (${r.early} នាទី)`).join(' · ')}</p>`:''}${o.alone.length?`<p>🌙 ជ្រើស «ម្នាក់ឯង» ពេលវេនយប់ ២ មានវេន៖ ${o.alone.map(r=>day(r.date)).join(' · ')}</p>`:''}`:''}
    ${o.D.length?`<h2>💬 មេសម្រេចកាត់ក្នុងសារ</h2>`+tbl(['ថ្ងៃ','កាត់ប្រាក់ខែ','ពិន័យ','សារ'],o.D.map(d=>`<tr><td>${day(d.d)}</td><td class="pr-r">${d.cut!=null?esc(amt(d.cut)!=null?usd(amt(d.cut)):d.cut||'មិនបានបញ្ជាក់'):'—'}</td><td class="pr-r">${d.charge?esc(amt(d.charge)!=null?usd(amt(d.charge)):d.charge):'—'}</td><td>${esc(d.txt)}</td></tr>`)):''}
    </div>
    <h2>💵 ការកាត់ដែលដាក់ក្នុង Slip</h2>
    ${ded.length?`<p class="muted" style="font-size:13px;margin:0">ធីកតែអ្វីដែលមេសម្រេចកាត់។ ប្រព័ន្ធមិនកាត់ដោយខ្លួនឯងទេ។</p><div class="pr-ded">${ded.map((d,i)=>`<label><input type="checkbox" data-d="${i}" ${d.on?'checked':''}><span>${esc(d.l)}<br><small class="muted">${esc(d.tag)}</small></span><b>${d.a==null?'មេវាយចំនួន':usd(d.a)}</b></label>`).join('')}</div>`:none('គ្មានអ្វីត្រូវកាត់')}
    ${o.P.length?`<p class="pr-w">⚠️ ខែនេះមាន Slip រួចហើយ៖ ${o.P.map(p=>`<button type="button" class="btn alt sm" data-slip="${esc(p._id)}">💵 ${money(p.net)}</button>`).join(' ')}</p>`:''}
    <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:12px"><button type="button" class="btn big" id="prSlip">➕ បង្កើត Slip ប្រាក់ខែ</button><button type="button" class="btn alt" id="prPrint">🖨 បោះពុម្ព / PDF</button><button type="button" class="btn alt" onclick="closeDlg()">បិទ</button></div></div>`;
  $('prSlip').onclick=slip; $('prPrint').onclick=print1; $('dB').querySelectorAll('[data-slip]').forEach(b=>b.onclick=()=>{ closeDlg(); openRecord(b.dataset.slip); });
  if(!$('dlg').open) $('dlg').showModal(); $('dB').scrollTop=0; $('dlg').scrollTop=0; };
/* new slip with the name, month and ticked deductions already filled in; nothing is saved until the boss presses save there */
function slip(){ const o=CUR, L=[...$('dB').querySelectorAll('[data-d]')].filter(c=>c.checked).map(c=>o.ded[+c.dataset.d]); closeDlg(); openPayrollNew(); $('g_name').value=o.n; $('g_month').value=o.m;
  if(L.length){ const b=$('g_deductions'); b.innerHTML=''; L.forEach(d=>{ addRow('deductions'); const r=b.lastElementChild; r.querySelector('[data-c=label]').value=d.l; r.querySelector('[data-c=amount]').value=d.a==null?'':String(Math.round(d.a*100)/100); }); } gCalc(); }
function print1(){ const w=window.open('','_blank'); if(!w) return alert('សូមអនុញ្ញាត pop-up'); const o=CUR;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>A&J ${esc(o.n)} ${esc(o.m)}</title><style>body{font-family:'Kantumruy Pro',system-ui,sans-serif;padding:18px;color:#111}table{width:100%;border-collapse:collapse;margin:6px 0 14px;font-size:13px}th,td{border:1px solid #ccc;padding:6px;text-align:left}th{background:#eee}h2{font-size:16px;margin:16px 0 6px}.muted{color:#666}.grid{display:flex;flex-wrap:wrap;gap:8px}.card{border:1px solid #ccc;border-radius:8px;padding:6px 12px}.card b{display:block}.pr-r{color:#b42318}.pr-w{color:#a15c07}.pr-g{color:#1f7a3a}</style></head><body>`+docHead('របាយការណ៍បុគ្គលិក / Staff Report — '+esc(o.n)+' · '+fmtD(o.m))+$('prRep').innerHTML+`<script>setTimeout(()=>print(),400)<\/script></body></html>`); w.document.close(); }

const _rp=window.renderPayroll; window.renderPayroll=renderPayroll=function(){ _rp.apply(this,arguments); try{ draw(); }catch(e){ console.error('payrep',e); } };
const _st=window.showTab; window.showTab=showTab=function(t){ _st.apply(this,arguments); if(t==='payroll') try{ draw(); }catch(e){ console.error('payrep',e); } };
if($('bossApp')&&!$('bossApp').classList.contains('hide')) renderPayroll();
})();
