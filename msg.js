/* msg.js v17 */
/* =====================================================================
   💬 MESSAGES & REQUEST REPLIES — A&J Kampot Hub
   - Boss page:  tab "💬 សារ & សំណើ" inside #boss
       • every staff Request Form (📄 សំណើច្បាប់) waits here → ✅ អនុញ្ញាត / ❌ មិនអនុញ្ញាត + reason
       • send a message to one staff, a shift, a department or everyone (with ready examples)
       • list of sent messages (delete), and each staff member's department
   - Staff page: #f/msg  (tablet / phone, PIN once like the other forms)
       staff tap their SHIFT or DEPARTMENT (not a name — names change) → messages for that group + everyone;
       the boss can add a name ("👤 សម្រាប់") on a message so the right person knows it is for them
   🔒 PRIVATE: a reply to a staff Request Form (and any message the boss ticks "🔒 ឯកជន") shows on the
       staff page only as a lock with the person's name; that person opens it with their own PIN, which the
       boss sets in the "🔑 PIN សារឯកជន" card. Other staff in the same shift/department see only the lock.
   ✍️ ACK: inside an opened private message the staff ticks "I have read, understood and agree" + signs →
       a {type:'msgack'} record goes to the boss (shown on the reply, in the 📄 Request Form PDF) and the
       boss page copies the ack time into cfg.work.ack so every tablet shows "✅ បានស៊ីញ៉េទទួលយករួច".
   Messages live in the attendance config (cfg.work.msg) — the same saved config that already
   carries the daily-work feedback, so every tablet loads it with the staff list. No new server.
   ===================================================================== */
(function(){
'use strict';
const TZ='Asia/Phnom_Penh';
const LS_ME='ajmsg_grp', LS_SEEN='ajmsg_seen';
const MAX_MSG=40, MAX_DAYS=60, MAX_TXT=4000;
/* staff page: one short standing reminder; general messages older than FRESH_DAYS are folded under "old messages" (nothing is deleted) */
const FRESH_DAYS=7, REMIND='សូមពិនិត្យ និងអនុវត្តការងារតាមកាលវិភាគប្រចាំថ្ងៃ ឲ្យបានគ្រប់ចំណុច។ ការងារណាមិនបានធ្វើ សូមសរសេរមូលហេតុ។ សូមអរគុណ 🙏';
const jget=(k,d)=>{try{const v=JSON.parse(ls.get(k)||'null');return v==null?d:v}catch(e){return d}};
const jset=(k,v)=>ls.set(k,JSON.stringify(v));
const _fmt=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
function pp(d){ const o={}; _fmt.formatToParts(d instanceof Date?d:new Date(d)).forEach(p=>o[p.type]=p.value); const H=o.hour==='24'?'00':o.hour; return {date:`${o.year}-${o.month}-${o.day}`,time:`${H}:${o.minute}`}; }
const when=iso=>{ try{ const x=pp(iso); return fmtD(x.date)+' '+x.time; }catch(e){ return ''; } };
const AC=()=>window.ajCfg;
const DEPTS=['អ្នកទទួលភ្ញៀវ / Receptionist','អ្នកសំអាត / Housekeeping','អ្នកជួសជុល / Maintenance','ផ្នែកទូទៅ / General'];
const CATS={info:['📢','ជូនដំណឹង'],warn:['⚠️','កំហុស / ព្រមាន'],shift:['🔁','ប្ដូរម៉ោង / វេន'],ok:['✅','អនុញ្ញាត'],no:['❌','មិនអនុញ្ញាត']};
/* ready examples the boss can tap, then edit */
const EXAMPLES=[
 ['warn','⏰ មកយឺត','ថ្ងៃនេះអ្នកមកធ្វើការយឺតពីម៉ោងវេន។ សូមមកឲ្យទាន់ម៉ោង។ បើមានបញ្ហា សូមប្រាប់មេជាមុន។'],
 ['warn','📋 ភ្លេចការងារ','អ្នកមិនបានធ្វើការងារ ______ តាមបញ្ជីការងារ។ សូមកែតម្រូវ ហើយកុំឲ្យកើតឡើងម្ដងទៀត។'],
 ['warn','📝 ឯកសារភ្ញៀវខ្វះ','ហ្វមឆែកអ៊ីនបន្ទប់ ____ ខ្វះរូប Passport / ហត្ថលេខា។ សូមបំពេញឲ្យគ្រប់ថ្ងៃនេះ។'],
 ['shift','🔁 ប្ដូរវេន OK','មេអនុញ្ញាតឲ្យប្ដូរវេនថ្ងៃទី ____ ពីវេន ____ ទៅវេន ____។ សូមប្រាប់អ្នកជំនួសឲ្យច្បាស់។'],
 ['shift','🚫 ប្ដូរវេនមិនបាន','មិនអាចប្ដូរវេនបានទេ ព្រោះថ្ងៃនោះភ្ញៀវច្រើន / ខ្វះបុគ្គលិក។ សូមធ្វើការតាមវេនដដែល។'],
 ['info','📢 ប្រជុំ','សូមបុគ្គលិកទាំងអស់មកប្រជុំថ្ងៃទី ____ ម៉ោង ____ នៅកន្លែងទទួលភ្ញៀវ។'],
 ['info','👍 អរគុណ','អរគុណសម្រាប់ការខិតខំធ្វើការល្អ! បន្តធ្វើបែបនេះទៀត។']
];
const REPLY_EX={ok:['អនុញ្ញាត។ សូមប្រាប់អ្នកជំនួសឲ្យច្បាស់មុនឈប់។','អនុញ្ញាត។ សូមថែសុខភាព ឆាប់ជាសះស្បើយ។'],
                 no:['មិនអាចអនុញ្ញាតបានទេ ព្រោះថ្ងៃនោះភ្ញៀវពេញ / ខ្វះបុគ្គលិក។','សូមស្នើសុំជាមុនយ៉ាងតិច ៣ ថ្ងៃ។','សូមរកអ្នកជំនួសសិន រួចស្នើសុំម្ដងទៀត។']};

function W(){ const c=AC().get(); if(!c.work||typeof c.work!=='object') c.work={}; const w=c.work;
  if(!Array.isArray(w.msg)) w.msg=[]; return w; }
const msgs=()=>W().msg.filter(x=>x&&x.id&&x.at);
const shifts=()=>AC().get().shifts;
/* staff open the inbox by SHIFT or DEPARTMENT (names change, roles don't) */
const groups=()=>[...shifts().map(x=>({k:'s|'+x.id,t:{k:'s',v:x.id},ic:(window.ajShiftIcon?window.ajShiftIcon(x):({m:'🌅',a:'🌇',n:'🌙'}[x.id]||'🕒')),n:x.name,sub:x.start+'–'+x.end})),
  ...DEPTS.map(d=>({k:'d|'+d,t:{k:'d',v:d},ic:'👥',n:lbl(d),sub:d.split(' / ')[1]||''}))];
const grpByKey=k=>groups().find(g=>g.k===k)||null;
const toLbl=t=>{ if(!t||t.k==='all') return '📢 សារទូទៅរបស់ក្រុមហ៊ុន';
  if(t.k==='p') return '👤 '+t.v; if(t.k==='d') return '👥 ផ្នែក '+lbl(t.v);
  if(t.k==='s'){ const s=shifts().find(x=>x.id===t.v); return '🕒 '+(s?s.name:t.v); } return ''; };
const legacyP=(m,g)=>{ const st=AC().get().staff.find(x=>x.name===m.to.v); const d=(W().msgDept||{})[m.to.v]; return (g.t.k==='s'&&st&&st.shift===g.t.v)||(g.t.k==='d'&&d===g.t.v); };
const forMe=(m,k)=>{ const t=m.to||{k:'all'}, g=grpByKey(k); if(t.k==='all') return true; if(!g) return false;
  if(t.k==='p') return legacyP(m,g); return t.k===g.t.k&&t.v===g.t.v; };
/* 🔒 private messages + per-staff PIN (stored only as a SHA-256 hash in cfg.work.pins) */
const isPriv=m=>!!(m&&m.who&&(m.ref||m.priv));
const pins=()=>{ const w=W(); if(!w.pins||typeof w.pins!=='object') w.pins={}; return w.pins; };
const normN=n=>String(n||'').trim().toLowerCase().replace(/\s+/g,' ');
/* one person can have a Khmer and an English name: cfg.work.alias maps the other name → main (Khmer) name */
const aliases=()=>{ const w=W(); if(!w.alias||typeof w.alias!=='object') w.alias={}; return w.alias; };
const canon=n=>{ n=String(n||'').trim(); return aliases()[normN(n)]||n; };
const origName=k=>{ const L=[...msgs().map(m=>m.who),...(typeof LEAVES!=='undefined'?LEAVES.map(r=>r.name):[]),...(AC().get().staff||[]).map(x=>x.name)]; return L.find(x=>x&&normN(x)===k)||k; };
const otherNames=n=>Object.entries(aliases()).filter(([k,v])=>normN(v)===normN(n)).map(([k])=>k);
const whoLbl=n=>{ const c=canon(n); return normN(c)===normN(n)?esc(n):`${esc(c)} <span class="muted" style="font-weight:400">(${esc(n)})</span>`; };
async function pinHash(name,pin){ const d=new TextEncoder().encode('ajmsg|'+normN(canon(name))+'|'+String(pin).trim()); const h=await crypto.subtle.digest('SHA-256',d); return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join(''); }
const pinOf=n=>pins()[normN(canon(n))]||'';
const OPEN=new Set(); /* private messages unlocked on this screen — memory only, re-locks by itself */
const LS_ACK='ajmsg_ack';
const ackCfg=()=>{ const w=W(); return w.ack&&typeof w.ack==='object'?w.ack:{}; };
const ackedHere=id=>!!ackCfg()[id]||(jget(LS_ACK,[])||[]).includes(id);
let ACKS={}; /* boss side: msgId → latest msgack record */
const newId=()=>'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);

const css=document.createElement('style'); css.textContent=`
.mg-card{border:1px solid var(--line);border-left:6px solid var(--line);border-radius:14px;background:#fff;padding:12px 14px;margin:10px 0}
.mg-card.warn{border-left-color:var(--warn)}.mg-card.ok{border-left-color:var(--ok)}.mg-card.no{border-left-color:var(--bad)}.mg-card.shift{border-left-color:#3b6fb6}.mg-card.info{border-left-color:var(--accent)}
.mg-card.new{box-shadow:0 0 0 3px var(--warnbg)}
.mg-h{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between}
.mg-to{font-size:13px;color:var(--mute)}.mg-txt{white-space:pre-wrap;margin:8px 0 2px;font-size:16px;line-height:1.55}
.mg-req{background:var(--bg);border-radius:10px;padding:8px 10px;margin-top:8px;font-size:14px}
.mg-chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.mg-chips button{font:inherit;font-size:14px;border:1.5px solid var(--line);background:#fff;border-radius:99px;padding:6px 12px;cursor:pointer}
.mg-chips button.on{border-color:var(--brand);background:var(--brand);color:#fff}
.mg-names{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin:10px 0}
.mg-names button{font:inherit;border:2px solid var(--line);background:#fff;border-radius:14px;padding:14px 8px;cursor:pointer;font-size:17px}
.mg-names button small{display:block;color:var(--mute);font-size:12px;margin-top:3px}
.mg-badge{display:inline-block;min-width:20px;padding:0 6px;border-radius:99px;background:var(--bad);color:#fff;font-size:12px;text-align:center;margin-left:4px}
.mg-ban{display:block;text-decoration:none;color:inherit;margin:8px 0}
.mg-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.mg-card.lock{border-left-color:#555;background:#fafafa}
.mg-pin{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}.mg-pin input{width:140px;margin:0}
.mg-pins td{padding:6px 4px;vertical-align:middle}.mg-pins input{width:110px;margin:0}
.mg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}
`; document.head.appendChild(css);

const money=$=>{ $=String($||'').trim(); return /^[\d.,]+$/.test($)?'$'+$:$; };
/* 💵 salary cut / ⚠️ policy charge shown on a message (pay: 'none' | 'cut') */
function payHtml(m){ if(!m.pay&&!m.charge) return '';
  const a=m.pay==='cut'?`💵 <b style="color:var(--bad)">កាត់ប្រាក់ខែ</b>${m.cut?' — '+esc(money(m.cut)):''}`:(m.pay==='none'?'💵 <b style="color:var(--ok)">មិនកាត់ប្រាក់ខែ</b>':'');
  const b=m.charge?`⚠️ <b style="color:var(--bad)">ពិន័យតាមគោលការណ៍ (Policy charge)</b> — ${esc(money(m.charge))}<br><span class="muted" style="font-size:13px">ព្រោះស្នើសុំ/ធ្វើក្នុងពេលដែលគោលការណ៍ក្រុមហ៊ុនមិនអនុញ្ញាត — ពិន័យនេះបូកបន្ថែមពីលើការកាត់ប្រាក់ខែ</span>`:'';
  return `<div class="mg-req" style="background:${m.pay==='cut'||m.charge?'var(--badbg)':'var(--okbg)'}">${[a,b].filter(Boolean).join('<br>')}</div>`; }
/* the 💵 / ⚠️ inputs (boss side) */
const payInputs=id=>`<div class="mg-pay" style="margin-top:8px"><label style="font-size:13px;display:block">💵 ប្រាក់ខែ</label>
  <div class="mg-chips"><button data-p="none" onclick="mgPay('${id}','none',this)">✅ មិនកាត់ប្រាក់ខែ</button><button data-p="cut" onclick="mgPay('${id}','cut',this)">✂️ កាត់ប្រាក់ខែ</button></div>
  <input id="${id}_cut" class="hide" placeholder="កាត់ប៉ុន្មាន? ឧ. 5 ឬ ១ ថ្ងៃ / ២ម៉ោង" maxlength="40">
  <label style="font-size:13px;display:block;margin-top:6px">⚠️ ពិន័យតាមគោលការណ៍ (Policy charge) — បំពេញតែពេលគោលការណ៍មិនអនុញ្ញាត ប៉ុន្តែនៅតែធ្វើ</label>
  <input id="${id}_chg" placeholder="ចំនួនពិន័យ ឧ. 10 (ទុកទទេ = គ្មាន)" maxlength="40"><input type="hidden" id="${id}_pay" value=""></div>`;
window.mgPay=(id,v,b)=>{ const h=$(id+'_pay'); const on=h.value!==v; h.value=on?v:''; b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',on&&x.dataset.p===v)); $(id+'_cut').classList.toggle('hide',!(on&&v==='cut')); };
const payOf=id=>{ const o={}, p=$(id+'_pay')&&$(id+'_pay').value; if(p) o.pay=p; const c=($(id+'_cut')||{}).value; if(p==='cut'&&c&&c.trim()) o.cut=c.trim().slice(0,40); const g=($(id+'_chg')||{}).value; if(g&&g.trim()) o.charge=g.trim().slice(0,40); return o; };
const payClear=id=>{ ['_cut','_chg','_pay'].forEach(k=>{ if($(id+k)) $(id+k).value=''; }); const w=$(id+'_pay'); if(w) w.closest('.mg-pay').querySelectorAll('button').forEach(x=>x.classList.remove('on')); if($(id+'_cut')) $(id+'_cut').classList.add('hide'); };
function lockCard(m,isNew){ const id=esc(m.id);
  return `<div class="mg-card lock${isNew?' new':''}"><div class="mg-h"><b>🔒 សារឯកជន${isNew?' <span class="pill warn">ថ្មី</span>':''}</b><span class="mg-to">${esc(when(m.at))}</span></div>
  <div class="mg-to">ពីមេ → 👤 សម្រាប់តែ <b>${whoLbl(m.who)}</b> ម្នាក់គត់</div>
  <div class="mg-pin"><input type="password" inputmode="numeric" autocomplete="off" maxlength="8" id="mgPin_${id}" placeholder="🔑 PIN" onkeydown="if(event.key==='Enter')mgOpen('${id}')"><button class="btn sm" onclick="mgOpen('${id}')">🔓 បើកមើល</button></div>
  <div class="muted" style="font-size:12px;margin-top:4px">បញ្ចូល PIN ផ្ទាល់ខ្លួនដែលមេបានឲ្យ · មិនមាន PIN? សូមសួរមេ</div></div>`; }
window.mgOpen=async id=>{ const m=msgs().find(x=>x.id===id); if(!m) return; const want=pinOf(m.who), el=$('mgPin_'+id), p=el?el.value:'';
  if(!want) return alert('🔒 មេមិនទាន់កំណត់ PIN សម្រាប់ '+m.who+' ទេ — សូមសួរមេ។');
  if(!p) return el&&el.focus();
  if(await pinHash(m.who,p)!==want){ if(el){ el.value=''; el.focus(); } return alert('❌ PIN មិនត្រូវ'); }
  OPEN.add(id); drawStaff(); setTimeout(()=>{ if(OPEN.delete(id)) drawStaff(); },10*60e3); };
window.mgLock=id=>{ OPEN.delete(id); drawStaff(); };
function msgCard(m,isNew,boss){ const c=CATS[m.cat]||CATS.info; const r=m.req;
  if(!boss&&isPriv(m)&&!OPEN.has(m.id)) return lockCard(m,isNew);
  return `<div class="mg-card ${esc(m.cat||'info')}${isNew?' new':''}"><div class="mg-h"><b>${c[0]} ${esc(c[1])}${isNew?' <span class="pill warn">ថ្មី</span>':''}</b><span class="mg-to">${esc(when(m.at))}</span></div>
  <div class="mg-to">ពីមេ → ${esc(toLbl(m.to))}${m.who?` · 👤 សម្រាប់៖ <b>${whoLbl(m.who)}</b>`:''}${isPriv(m)?' · 🔒 ឯកជន':''}</div>
  ${r?`<div class="mg-req">📄 <b>សំណើ៖</b> ${esc(lbl(r.type||''))}${r.from?' · '+esc(fmtD(r.from)):''}${r.to&&r.to!==r.from?' → '+esc(fmtD(r.to)):''}${r.days?' ('+esc(r.days)+' ថ្ងៃ)':''}${r.reason?`<br><span class="muted">មូលហេតុ៖ ${esc(r.reason)}</span>`:''}</div>`:''}
  ${m.m?`<div class="mg-txt">${m.cat==='ok'||m.cat==='no'?'<b>ចម្លើយ / ហេតុផល៖</b> ':''}${esc(m.m)}</div>`:''}${payHtml(m)}
  ${boss?`<div class="mg-act"><button class="btn alt sm" style="color:var(--bad)" onclick="mgDel('${esc(m.id)}')">🗑 លុប</button></div>`:(isPriv(m)?ackBox(m)+`<div class="mg-act"><button class="btn alt sm" onclick="mgLock('${esc(m.id)}')">🔒 បិទវិញ</button></div>`:'')}${boss&&ACKS[m.id]?ackDone(ACKS[m.id]):''}</div>`; }
/* ✍️ staff acknowledges a private message: tick + signature → {type:'msgack'} record for the boss */
function ackBox(m){ const id=esc(m.id);
  if(ackedHere(m.id)) return `<div class="mg-req" style="background:var(--okbg)">✅ <b>អ្នកបានស៊ីញ៉េទទួលយករួចហើយ</b>${ackCfg()[m.id]?' · '+esc(when(ackCfg()[m.id])):''}</div>`;
  return `<div class="mg-req" style="background:#fff;border:1.5px solid var(--line)"><b>✍️ ស៊ីញ៉េទទួលយក</b>
  <label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0;font-size:15px;cursor:pointer"><input type="checkbox" id="mgAckOk_${id}" style="width:auto;margin:3px 0 0">ខ្ញុំបានអាន បានយល់ និងយល់ព្រម តាមសេចក្ដីសម្រេចខាងលើ${m.pay==='cut'||m.charge?' (រួមទាំងការកាត់ប្រាក់ខែ / ពិន័យ)':''}។</label>
  ${askBox(m)}<div class="sigwrap"><canvas id="mgSig_${id}"></canvas><div class="ph">✍️ ស៊ីញ៉េនៅទីនេះ</div></div>
  <div class="mg-act"><button class="btn alt sm" onclick="sigClear('mgSig_${id}')">លុបហត្ថលេខា</button><button class="btn" style="background:var(--ok);border-color:var(--ok)" id="mgAckBtn_${id}" onclick="mgAck('${id}')">✅ ស៊ីញ៉េ & ផ្ញើទៅមេ</button></div></div>`; }
/* 📝 a company letter can ask for more than a signature: m.ask={opt:[choices the staff member picks from],why:'question answered in their own words'} */
const askOf=m=>m.ask&&typeof m.ask==='object'?{opt:Array.isArray(m.ask.opt)?m.ask.opt.map(String):[],why:String(m.ask.why||'')}:{opt:[],why:''};
function askBox(m){ const id=esc(m.id), q=askOf(m);
  return (q.opt.length?`<div style="margin:10px 0"><b>សូមជ្រើសរើសមួយដោយខ្លួនឯង *</b>${q.opt.map((o,i)=>`<label style="display:flex;gap:10px;align-items:flex-start;margin:8px 0;padding:10px;border:1.5px solid var(--line);border-radius:10px;font-size:16px;cursor:pointer"><input type="radio" name="mgOpt_${id}" value="${i}" style="width:auto;margin:5px 0 0"><span>${esc(o)}</span></label>`).join('')}</div>`:'')
    +(q.why?`<label style="display:block;margin:10px 0"><b>${esc(q.why)} *</b><textarea id="mgWhy_${id}" rows="3" maxlength="600"></textarea></label>`:''); }
function ackDone(a){ return `<div class="mg-req" style="background:var(--okbg)">✍️ <b>${esc(a.name||'')} បានស៊ីញ៉េទទួលយក</b> · ${esc(when(a.ciAt||a.at||''))}${a.choice?`<div>☑️ ${esc(a.choice)}</div>`:''}${a.why?`<div style="white-space:pre-line">✍️ ${esc(a.why)}</div>`:''}${typeof pImg==='function'&&a.sig?`<div style="max-width:220px;margin-top:4px;background:#fff;border-radius:8px">${pImg(a.sig)}</div>`:''}</div>`; }
function initAckPads(){ document.querySelectorAll('canvas[id^="mgSig_"]').forEach(c=>{ if(c._mg) return; c._mg=1; try{ initSig(c.id); sigResize(c.id); }catch(e){} }); }
window.mgAck=async id=>{ const m=msgs().find(x=>x.id===id); if(!m) return;
  if(!($('mgAckOk_'+id)||{}).checked) return alert('សូមធីក «ខ្ញុំបានអាន បានយល់ និងយល់ព្រម» ជាមុនសិន');
  const q=askOf(m), on=document.querySelector(`input[name="mgOpt_${id}"]:checked`), choice=on?q.opt[+on.value]||'':'', why=(($('mgWhy_'+id)||{}).value||'').trim();
  if(q.opt.length&&!choice) return alert('សូមជ្រើសរើសមួយ'); if(q.why&&!why){ $('mgWhy_'+id).focus(); return alert('សូមសរសេរមូលហេតុ'); }
  const sig=sigData('mgSig_'+id); if(!sig) return alert('សូមស៊ីញ៉េក្នុងប្រអប់ហត្ថលេខា');
  const b=$('mgAckBtn_'+id); if(b){ b.disabled=true; b.textContent='⏳ កំពុងផ្ញើ…'; }
  const now=new Date(), p=pp(now);
  const data={type:'msgack',msgId:m.id,ref:m.ref||'',name:canon(m.who),who:m.who||'',decision:m.cat||'',pay:m.pay||'',cut:m.cut||'',charge:m.charge||'',
    text:'ខ្ញុំបានអាន បានយល់ និងយល់ព្រម',msg:String(m.m||'').slice(0,m.ask?MAX_TXT:300),...(choice?{choice}:{}),...(why?{why}:{}),sig,date:p.date,time:p.time,at:now.toISOString(),ci:p.date,ciAt:now.toISOString(),device:typeof device==='function'?device():''};
  try{ await api('submit',{type:'msgack',data,clientId:'ack-'+m.id+'-'+Date.now().toString(36),key:deviceKey()||bossKey()});
    jset(LS_ACK,[...(jget(LS_ACK,[])||[]),m.id].slice(-100)); alert('✅ បានស៊ីញ៉េទទួលយក — មេនឹងឃើញ'); drawStaff(); }
  catch(e){ alert('ផ្ញើមិនបាន៖ '+e.message+'\nសូមពិនិត្យអ៊ីនធឺណិត ហើយព្យាយាមម្ដងទៀត'); if(b){ b.disabled=false; b.textContent='✅ ស៊ីញ៉េ & ផ្ញើទៅមេ'; } } };
DEFS.msgack={icon:'✍️',short:'ទទួលយកសារ',title:'Message Acknowledgment',full:'ការទទួលយកសារពីមេ / Message Acknowledgment',
  sections:[{h:'ការទទួលយក / Acknowledgment',fields:[{k:'name',l:'ឈ្មោះ / Name'},{k:'date',l:'ថ្ងៃ / Date',t:'date'},{k:'time',l:'ម៉ោង / Time'},{k:'cut',l:'កាត់ប្រាក់ខែ / Salary deduction'},{k:'msg',l:'សារ / Message',t:'textarea',full:1},{k:'choice',l:'ជម្រើសរបស់បុគ្គលិក / Staff choice',full:1},{k:'why',l:'មូលហេតុរបស់បុគ្គលិក / Staff explanation',t:'textarea',full:1},{k:'text',l:'សេចក្ដីបញ្ជាក់ / Statement',full:1}]}],
  sigs:[{k:'sig',l:'ហត្ថលេខាទទួលយក / Acknowledgment Signature'}],
  date:r=>r.date||'',room:()=>'',name:r=>r.name||'',idn:()=>'',extra:r=>'✍️ '+(r.text||'')};

/* =====================================================================
   STAFF SIDE  (#f/msg)
   ===================================================================== */
let ME='';
const seenSet=n=>new Set((jget(LS_SEEN,{})||{})[n]||[]);
function markSeen(n,ids){ const s=jget(LS_SEEN,{})||{}; s[n]=[...new Set([...(s[n]||[]),...ids])].slice(-200); jset(LS_SEEN,s); }
const isAll=m=>!m.to||m.to.k==='all';
const seenAny=id=>Object.values(jget(LS_SEEN,{})||{}).some(a=>Array.isArray(a)&&a.includes(id));
const unread=n=>{ if(n==='all') return msgs().filter(m=>isAll(m)&&!seenAny(m.id)).length; const S=seenSet(n); return msgs().filter(m=>!isAll(m)&&forMe(m,n)&&!S.has(m.id)).length; };
function mgRender(){ const host=$('gfBody'); if(!host) return; ME='';
  host.innerHTML=`<div id="mgMain"><p class="muted">⏳ កំពុងផ្ទុកសារ…</p></div>`;
  drawStaff();
  AC().load(deviceKey()||bossKey()).then(()=>drawStaff()); }
function drawStaff(){ const box=$('mgMain'); if(!box) return;
  if(!ME){ const G=groups(), mine=jget(LS_ME,[]);
    box.innerHTML=`<h2 style="margin-top:6px">💬 សារពីមេ / Messages</h2>
    <a class="mg-ban" href="#f/rules"><div class="alert ok" style="margin:6px 0">📜 <b>ច្បាប់ការងារក្នុងសណ្ឋាគារ</b> — ចុចអាន ហើយស៊ីញ៉េ →</div></a>
    ${polSection()}
    <div style="text-align:center;font-weight:600;margin-top:16px">👇 ចុចវេន ឬ ផ្នែករបស់អ្នក</div>
    <div class="mg-names">${G.map((g,i)=>{ const u=unread(g.k); return `<button onclick="mgMe(${i})"><b>${mine.includes(g.k)?'★ ':''}${g.ic} ${esc(g.n)}</b>${u?`<span class="mg-badge">${u}</span>`:''}<small>${esc(g.sub)}</small></button>`; }).join('')}</div>
    <h3 style="margin-top:18px">📢 សារទូទៅរបស់ក្រុមហ៊ុន <span class="muted" style="font-size:13px;font-weight:400">— អ្នកណាក៏មើលបាន</span></h3>
    <div class="mg-card info" id="mgRemind"><div style="font-size:17px;line-height:1.8">📌 ${esc(REMIND)}</div></div>
    ${(()=>{ const A=msgs().filter(isAll), card=m=>msgCard(m,!seenAny(m.id)), fresh=m=>Date.now()-Date.parse(m.at)<FRESH_DAYS*864e5, O=A.filter(m=>!fresh(m));
      const h=A.filter(fresh).map(card).join('')+(O.length?`<details id="mgOld" style="margin:10px 0"><summary class="muted" style="cursor:pointer;padding:8px 0">🗂 សារចាស់ៗ (${O.length})</summary>${O.map(card).join('')}</details>`:''); markSeen('all',A.map(m=>m.id)); return h; })()}
    <p class="muted" style="font-size:13px">📄 ចង់ស្នើសុំច្បាប់ / ប្ដូរវេន / ឈប់? → <a href="#f/leave">បំពេញ «លិខិតស្នើសុំ»</a> ហើយត្រឡប់មកទីនេះដើម្បីមើលចម្លើយពីមេ (ក្នុងផ្នែករបស់អ្នក)។</p>
    <p style="font-size:14px;margin:8px 0;padding:8px 10px;border:1.5px solid var(--bad);border-radius:10px;background:#fbeeed">🛡️ <b>វេនយប់ ២ និងវេនយប់ ៣៖</b> <a href="#f/guard">បំពេញ «របាយការណ៍យាមខាងក្រៅ»</a> ចុចធីក ឆ្លើយ ហើយស៊ីញ៉េ → ផ្ញើទៅមេ</p>
    <p style="font-size:14px;margin:8px 0;padding:8px 10px;border:1.5px solid var(--bad);border-radius:10px;background:#fbeeed">📝 <b>មិនបានយក ID ភ្ញៀវរួម?</b> <a href="#f/compmiss">បំពេញ «លិខិតទទួលខុសត្រូវរបស់បុគ្គលិក»</a> ហើយស៊ីញ៉េ → ផ្ញើទៅមេ</p>`;
    return; }
  const g=grpByKey(ME); if(!g){ ME=''; return drawStaff(); }
  const S={has:id=>seenSet(ME).has(id)||seenAny(id)}, L=msgs().filter(m=>forMe(m,ME));
  box.innerHTML=`<div class="row" style="justify-content:space-between;flex-wrap:wrap"><h2 style="margin:6px 0">💬 ${g.ic} ${esc(g.n)}</h2><button class="btn alt sm" onclick="mgMe(-1)">← ប្ដូរវេន / ផ្នែក</button></div>
    <div class="muted" style="font-size:13px">${esc(g.sub)} · សារសម្រាប់ក្រុមនេះ + សារទូទៅរបស់ក្រុមហ៊ុន</div>
    ${L.length?L.map(m=>msgCard(m,!S.has(m.id))).join(''):'<p class="muted" style="margin:16px 0">មិនទាន់មានសារទេ ✨</p>'}
    <p class="muted" style="font-size:13px;margin-top:16px">⏳ បើអ្នកបានផ្ញើសំណើ ហើយមិនទាន់ឃើញចម្លើយ = មេកំពុងពិនិត្យ (ឬមើលក្នុងផ្នែកផ្សេង)។ · <a href="#f/leave">📄 ស្នើសុំថ្មី</a></p>`;
  markSeen(ME,L.map(m=>m.id)); setTimeout(initAckPads,30); }
window.mgMe=i=>{ OPEN.clear(); if(i<0){ ME=''; return drawStaff(); } const g=groups()[i]; ME=g?g.k:''; const mine=jget(LS_ME,[]).filter(k=>grpByKey(k)); if(ME&&!mine.includes(ME)) jset(LS_ME,[ME,...mine].slice(0,3)); drawStaff(); window.scrollTo(0,0); };

DEFS.msg={icon:'💬',short:'សារពីមេ',title:'Messages from Boss',full:'សារពីមេ / Messages',
  sections:[],sigs:[],onRender:()=>mgRender(),
  date:r=>'',room:()=>'',name:()=>'',idn:()=>'',extra:()=>''};
if(!QR_TYPES.includes('msg')) QR_TYPES.splice(QR_TYPES.indexOf('decl'),0,'msg');

/* banner on the staff pages (Request form, Daily work, Attendance): "💬 សារពីមេ" + unread count for this device's names */
function staffBanner(){ const h=location.hash; if(!/^#f\/(leave|work|attend)$/.test(h)) return;
  const host=$('gfBody'); if(!host||host.querySelector('.mg-ban')) return;
  const mine=jget(LS_ME,[]).filter(k=>grpByKey(k)); const ps=polSeen(); const u=mine.reduce((s,n)=>s+unread(n),0)+unread('all')+pols().filter(p=>!ps.has(p.id+'@'+(p.at||''))).length;
  host.insertAdjacentHTML('afterbegin',`<a class="mg-ban" href="#f/msg"><div class="alert ${u?'warn':'ok'}" style="margin:6px 0">💬 <b>សារពីមេ / ចម្លើយសំណើ</b>${u?` <span class="mg-badge">${u} ថ្មី</span>`:''} — ចុចមើល →</div></a>`); }
function bannerSoon(){ [400,1500,4000].forEach(t=>setTimeout(staffBanner,t)); }
window.addEventListener('hashchange',bannerSoon);
const _wantLoad=()=>/^#f\/(leave|work|attend)$/.test(location.hash)&&AC().load(deviceKey()).then(()=>{ const b=document.querySelector('.mg-ban'); if(b) b.remove(); staffBanner(); });
window.addEventListener('hashchange',_wantLoad);

/* =====================================================================
   BOSS SIDE — tab 💬 សារ & សំណើ
   ===================================================================== */

/* =====================================================================
   📜 COMPANY POLICIES — letters from management (read only, no staff signature)
   Stored in cfg.work.pol (boss can add / edit); built-in default until the boss saves his own list.
   Body format: a line starting with "# " is a heading, other lines are paragraphs.
   ===================================================================== */
const DEF_POL=[{id:'p_probation',no:'A&J-POL-001',at:'2026-10-26',title:'គោលការណ៍ស្តីពីបុគ្គលិកសាកល្បង និងបុគ្គលិកពេញសិទ្ធិ',
body:`# មាត្រា ១ — បុគ្គលិកសាកល្បង
១. បុគ្គលិកថ្មីទាំងអស់ត្រូវឆ្លងកាត់រយៈពេលសាកល្បងជាមុនសិន។ ជាធម្មតារយៈពេលនេះមានពី ២ ទៅ ៣ ខែ ហើយក្រុមហ៊ុនអាចពន្យារបានតាមការចាំបាច់។
២. ក្នុងរយៈពេលសាកល្បង ក្រុមហ៊ុនវាយតម្លៃលើ៖ សមត្ថភាពការងារ · ការគោរពម៉ោងការងារ និងវិន័យ · ឥរិយាបថចំពោះភ្ញៀវ និងសហការី · ការទទួលខុសត្រូវ និងភាពស្មោះត្រង់។
៣. ការស្នើសុំច្បាប់ ការសុំចេញមុនម៉ោង ការអវត្តមាន និងកំហុសការងារ នឹងត្រូវយកមកពិចារណាក្នុងការវាយតម្លៃ។
៤. ពេលចប់រយៈពេលសាកល្បង ក្រុមហ៊ុននឹងសម្រេចជ្រើសមួយក្នុងចំណោមបីយ៉ាងនេះ៖ តែងតាំងជាបុគ្គលិកពេញសិទ្ធិ · ពន្យាររយៈពេលសាកល្បង · ឬបញ្ចប់ការងារ។
# មាត្រា ២ — បុគ្គលិកពេញសិទ្ធិ
១. បុគ្គលិកដែលបានតែងតាំងជាបុគ្គលិកពេញសិទ្ធិ អាចទទួលបានអត្ថប្រយោជន៍តាមគោលការណ៍ក្រុមហ៊ុន ដូចជា៖ ឯកសណ្ឋានក្រុមហ៊ុន · ការដំឡើងប្រាក់ខែ · និងអត្ថប្រយោជន៍ផ្សេងៗដែលក្រុមហ៊ុនកំណត់។
២. អត្ថប្រយោជន៍ទាំងនេះផ្ដល់ជូនលុះត្រាតែបុគ្គលិកបំពេញលក្ខខណ្ឌទាំងអស់ដែលក្រុមហ៊ុនបានកំណត់។ ពេលវេលា និងកម្រិតនៃអត្ថប្រយោជន៍ គឺអាស្រ័យលើលទ្ធផលការងាររបស់បុគ្គលិកម្នាក់ៗ។
# មាត្រា ៣ — ការវាយតម្លៃ និងការសម្រេច
១. ក្រុមហ៊ុនតាមដាន និងវាយតម្លៃបុគ្គលិកគ្រប់រូបជាប្រចាំ ដោយយុត្តិធម៌ និងស្មើភាពគ្នា។
២. ក្រុមហ៊ុនយល់ថាបុគ្គលិកទាំងអស់ចង់ដឹងអំពីវឌ្ឍនភាពការងាររបស់ខ្លួន។ ការពិនិត្យលើការតែងតាំង ការដំឡើងប្រាក់ខែ និងអត្ថប្រយោជន៍ ធ្វើឡើងតាមដំណើរការវាយតម្លៃរបស់ក្រុមហ៊ុន ហើយថ្នាក់ដឹកនាំនឹងជូនដំណឹងដល់បុគ្គលិកដោយផ្ទាល់នៅពេលសមស្រប។
៣. សូមបុគ្គលិកទាំងអស់បន្តយកចិត្តទុកដាក់បំពេញការងារឲ្យបានល្អ ព្រោះការខិតខំ និងលទ្ធផលការងាររបស់អ្នក គឺជាមូលដ្ឋានសំខាន់បំផុតក្នុងការពិចារណារបស់ក្រុមហ៊ុន។
# អវសានបញ្ញត្តិ
គោលការណ៍នេះចូលជាធរមានចាប់ពីថ្ងៃចេញផ្សាយ។ ក្រុមហ៊ុនរក្សាសិទ្ធិកែប្រែ ឬបន្ថែមគោលការណ៍នេះតាមការចាំបាច់ ហើយនឹងជូនដំណឹងដល់បុគ្គលិកទាំងអស់។`},
{id:'p_nightrest',no:'A&J-POL-002',at:'2026-12-18',title:'ការពន្យល់អំពីម៉ោងធ្វើការ និងម៉ោងសម្រាករបស់វេនយប់',
body:`# ១. ហេតុអ្វីបានជាវេនយប់មាន ១២ ម៉ោង
A&J Kampot Boutique បើកទទួលភ្ញៀវ ២៤ ម៉ោង ដូច្នេះត្រូវមានបុគ្គលិកប្រចាំការជានិច្ច ទាំងយប់ និងថ្ងៃ។ វេនយប់មានរយៈពេល ១២ ម៉ោង ព្រោះរួមបញ្ចូលម៉ោងសម្រាក ដែលបុគ្គលិកអាចគេងបាន។ ម៉ោងសម្រាកនេះមិនរាប់ជាម៉ោងធ្វើការទេ។
# ២. ភាពខុសគ្នារវាងវេនយប់ និងវេនព្រឹក / វេនថ្ងៃ
វេនព្រឹក និងវេនថ្ងៃ មានរយៈពេលក្រោម ១០ ម៉ោង ហើយសម្រាកបានតែពេលហូបអាហារប៉ុណ្ណោះ ព្រោះពេលថ្ងៃមានភ្ញៀវ និងការងារច្រើន ត្រូវធ្វើការជាប់ៗស្ទើរពេញមួយវេន។
វេនយប់ មានរយៈពេល ១២ ម៉ោង តែមានម៉ោងសម្រាក និងគេង ក្នុងពេលភ្ញៀវសម្រាក។ ក្រោយដកម៉ោងសម្រាកចេញ ម៉ោងធ្វើការពិតប្រាកដរបស់វេនយប់ ប្រហែលស្មើនឹងវេនព្រឹក និងវេនថ្ងៃ។ ក្រុមហ៊ុនមិនបានឲ្យវេនយប់ធ្វើការលើសម៉ោងជាងវេនផ្សេងទេ។
# ៣. ម៉ោងសម្រាករបស់វេនយប់
វេនយប់ ១ (6:30 យប់ – 6:30 ព្រឹក)៖ សម្រាកពីម៉ោង 12:45 ដល់ 3:00 ព្រឹក (២ ម៉ោង ១៥ នាទី)។
វេនយប់ ២ (7:30 យប់ – 7:30 ព្រឹក)៖ សម្រាកពីម៉ោង 12:45 ដល់ 3:00 ព្រឹក (២ ម៉ោង ១៥ នាទី)។
វេនយប់ ៣ (8:30 យប់ – 8:30 ព្រឹក)៖ សម្រាកពីម៉ោង 3:00 ដល់ 5:45 ព្រឹក (២ ម៉ោង ៤៥ នាទី)។
បុគ្គលិកដែលធ្វើការម្នាក់ឯង៖ សម្រាកពីម៉ោង 2:00 ដល់ 5:30 ព្រឹក (៣ ម៉ោងកន្លះ)។ ម៉ោងនេះសម្រាប់តែពេលធ្វើការម្នាក់ឯងប៉ុណ្ណោះ ព្រោះត្រូវទទួលខុសត្រូវត្រួតពិនិត្យទាំងអស់តែម្នាក់ឯង។
# ៤. ហេតុអ្វីម៉ោងសម្រាករបស់វេននីមួយៗមិនដូចគ្នា
ប៊ូទិកត្រូវមានបុគ្គលិកភ្ញាក់ប្រចាំការជានិច្ច ដូច្នេះវេនយប់មិនអាចសម្រាកក្នុងពេលតែមួយបានទេ។ ក្រុមហ៊ុនបានចែកម៉ោងសម្រាកជាពីរពេល៖
ពីម៉ោង 12:45 ដល់ 3:00 ព្រឹក វេនយប់ ១ និង ២ សម្រាក ហើយវេនយប់ ៣ ភ្ញាក់ប្រចាំការ យាមទ្វារ និងបិទទ្វារ។
ពីម៉ោង 3:00 ដល់ 5:45 ព្រឹក វេនយប់ ៣ សម្រាក ហើយវេនយប់ ១ និង ២ ភ្ញាក់ប្រចាំការ និងធ្វើការងារពេលព្រឹកព្រលឹម ដូចជាស្រោចផ្កា ត្រួតពិនិត្យចុងក្រោយ និងប្រគល់វេន។
វេនយប់ ៣ សម្រាកលើសវេនយប់ ១ និង ២ តែកន្លះម៉ោងប៉ុណ្ណោះ ហើយមិនមានការបន្ថែមម៉ោងសម្រាកផ្សេងទៀតទេ។ មូលហេតុគឺវេនយប់ ៣ ចូលក្រោយគេ និងចេញក្រោយគេ ត្រូវភ្ញាក់យាមទ្វារ និងបិទទ្វារពេលយប់ជ្រៅ ពេលវេនផ្សេងកំពុងសម្រាក ហើយក្រោយវេនយប់ ២ ចេញម៉ោង 7:30 ត្រូវនៅប្រចាំការតែម្នាក់ឯង រហូតដល់ប្រគល់វេនឲ្យវេនព្រឹក។
ការចែកម៉ោងនេះមិនមែនដើម្បីអនុគ្រោះនរណាម្នាក់ទេ។ វាជាការចែកការទទួលខុសត្រូវ តាមម៉ោងចូល ម៉ោងចេញ និងការងាររបស់វេននីមួយៗ។ បើបុគ្គលិកណាប្ដូរទៅធ្វើវេនផ្សេង ម៉ោងសម្រាកក៏ប្ដូរតាមវេននោះដែរ។ ក្រុមហ៊ុនសូមឲ្យបុគ្គលិកទាំងអស់យល់ចិត្តគ្នា កុំច្រណែនគ្នា ហើយសហការគ្នាដើម្បីប៊ូទិករបស់យើង។
# ៥. ក្នុងម៉ោងសម្រាក
ក្នុងម៉ោងសម្រាក បុគ្គលិកអាចគេងបាន។ ប៉ុន្តែបើមានភ្ញៀវមក Check-in ឬមានបញ្ហាបន្ទាន់ ត្រូវក្រោកជួយដោះស្រាយភ្លាម ព្រោះសុវត្ថិភាព និងសេវាជូនភ្ញៀវ គឺជាការទទួលខុសត្រូវរបស់វេនយប់។
ក្រុមហ៊ុនសូមអរគុណបុគ្គលិកវេនយប់ទាំងអស់ ដែលបានជួយថែរក្សាសុវត្ថិភាព និងសេវាកម្មរបស់ប៊ូទិកពេលយប់។ បើមានចម្ងល់ សូមសួរថ្នាក់ដឹកនាំដោយផ្ទាល់។`}];
const pols=()=>{ const w=W(); return Array.isArray(w.pol)?w.pol.filter(p=>p&&p.id&&p.title):DEF_POL; };
const LS_POLSEEN='ajmsg_polseen';
const polSeen=()=>new Set(jget(LS_POLSEEN,[]));
const polBody=b=>String(b||'').split(/\n+/).map(l=>l.trim()).filter(Boolean).map(l=>/^#\s*/.test(l)?`<h3 style="margin:16px 0 6px">${esc(l.replace(/^#\s*/,''))}</h3>`:`<p style="margin:6px 0;line-height:1.75;text-align:justify">${esc(l)}</p>`).join('');
function polLetter(p){ return `<div class="mg-letter">${docHead('')}
  <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:13px;margin:10px 0 4px"><span>លេខ / No: <b>${esc(p.no||'')}</b></span><span>កាលបរិច្ឆេទ / Date: <b>${esc(fmtD(p.at||''))}</b></span></div>
  <div style="text-align:center;margin:14px 0 4px;font-weight:700;font-size:15px">លិខិតជូនដំណឹងពីថ្នាក់ដឹកនាំ</div>
  <h2 style="text-align:center;margin:0 0 6px">${esc(p.title)}</h2>
  <p style="margin:10px 0">ជូនចំពោះ៖ បុគ្គលិកទាំងអស់នៃ A&amp;J Kampot Boutique</p>
  ${polBody(p.body)}
  <div style="display:flex;justify-content:flex-end;margin-top:28px"><div style="text-align:center;min-width:220px">ធ្វើនៅកំពត ថ្ងៃទី ${esc(fmtD(p.at||''))}<br><b>ថ្នាក់ដឹកនាំ</b><br>A&amp;J Kampot Boutique<div style="height:70px"></div></div></div></div>`; }
window.mgPolView=i=>{ const p=pols()[i]; if(!p) return; const box=$('mgMain'); if(!box) return;
  const s=polSeen(); s.add(p.id+'@'+(p.at||'')); jset(LS_POLSEEN,[...s].slice(-100));
  box.innerHTML=`<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><button class="btn alt sm" onclick="mgMe(-1)">← ត្រឡប់</button><button class="btn sm" onclick="mgPolPrint(${i})">🖨 បោះពុម្ព / ⬇ PDF</button></div><div class="card" style="margin-top:10px">${polLetter(p)}</div>`; window.scrollTo(0,0); };
window.mgPolPrint=(i,list)=>{ const p=(list||pols())[i]; if(!p) return; const w=window.open('','_blank'); if(!w) return alert('សូមអនុញ្ញាត pop-up');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(p.no||'')} ${esc(p.title)}</title><link href="https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;600;700&family=Cormorant+Garamond:wght@600;700&display=swap" rel="stylesheet">
  <style>body{font-family:'Kantumruy Pro',system-ui,sans-serif;color:#111;max-width:760px;margin:0 auto;padding:24px;font-size:14px}.doc-h{text-align:center}.doc-h img{width:110px}.doc-h .bn{font-family:'Cormorant Garamond',serif;font-size:24px;font-weight:700}.doc-h .muted{display:block;color:#666;font-size:12px}.doc-h b{display:block}@page{size:A4;margin:16mm}</style></head><body>${polLetter(p)}<script>document.fonts&&document.fonts.ready.then(()=>setTimeout(()=>print(),300))<\/script></body></html>`); w.document.close(); };
function polSection(){ const P=pols(); if(!P.length) return ''; const S=polSeen();
  return `<h3 style="margin-top:16px">📜 គោលការណ៍ក្រុមហ៊ុន <span class="muted" style="font-size:13px;font-weight:400">— លិខិតពីថ្នាក់ដឹកនាំ សូមអាន</span></h3>`+
    P.map((p,i)=>`<div class="mg-card info"><div class="mg-h"><b>📜 ${esc(p.title)}${S.has(p.id+'@'+(p.at||''))?'':' <span class="pill warn">ថ្មី</span>'}</b><span class="mg-to">${esc(p.no||'')} · ${esc(fmtD(p.at||''))}</span></div>
    <div class="mg-act"><button class="btn sm" onclick="mgPolView(${i})">📖 អាន</button><button class="btn alt sm" onclick="mgPolPrint(${i})">🖨 PDF</button></div></div>`).join(''); }

/* boss editor */
let PED=null;
function drawPolBoss(){ const box=$('mgPol'); if(!box) return; const P=pols();
  if(PED){ box.innerHTML=`<label>ចំណងជើង</label><input id="pdT" value="${esc(PED.title||'')}" maxlength="120">
    <div class="row" style="gap:8px;margin-top:6px"><div style="flex:1"><label>លេខ / No</label><input id="pdN" value="${esc(PED.no||'')}" maxlength="30"></div><div style="flex:1"><label>កាលបរិច្ឆេទ</label><input id="pdD" type="date" value="${esc(PED.at||'')}"></div></div>
    <label style="margin-top:6px;display:block">ខ្លឹមសារ <span class="muted" style="font-size:12px">(បន្ទាត់ចាប់ផ្ដើមដោយ «# » = ចំណងជើងតូច)</span></label><textarea id="pdB" rows="14">${esc(PED.body||'')}</textarea>
    <div class="mg-act"><button class="btn" id="pdSave" onclick="mgPolSave()">💾 រក្សាទុក & ផ្សាយ</button><button class="btn alt" onclick="mgPolPrev()">👁 មើល PDF</button><button class="btn alt" onclick="PEDx()">បោះបង់</button></div>`; return; }
  box.innerHTML=(P.map((p,i)=>`<div class="mg-card info"><div class="mg-h"><b>📜 ${esc(p.title)}</b><span class="mg-to">${esc(p.no||'')} · ${esc(fmtD(p.at||''))}</span></div>
    <div class="mg-act"><button class="btn alt sm" onclick="mgPolPrint(${i})">🖨 PDF</button><button class="btn alt sm" onclick="mgPolEdit(${i})">✏️ កែ</button><button class="btn alt sm" style="color:var(--bad)" onclick="mgPolDel(${i})">🗑 លុប</button></div></div>`).join('')||'<p class="muted">មិនទាន់មាន</p>')+
    `<button class="btn alt sm" style="margin-top:8px" onclick="mgPolEdit(-1)">➕ គោលការណ៍ថ្មី</button>`; }
window.PEDx=()=>{ PED=null; drawPolBoss(); };
window.mgPolEdit=i=>{ const P=pols(); PED=i>=0?{...P[i],_i:i}:{id:'p'+Date.now().toString(36),no:'A&J-POL-'+String(P.length+1).padStart(3,'0'),at:new Date().toISOString().slice(0,10),title:'',body:'',_i:-1}; drawPolBoss(); };
const pedRead=()=>({id:PED.id,no:$('pdN').value.trim().slice(0,30),at:$('pdD').value,title:$('pdT').value.trim().slice(0,120),body:$('pdB').value.trim().slice(0,6000)});
window.mgPolPrev=()=>mgPolPrint(0,[pedRead()]);
async function savePols(list){ await freshCfg(); W().pol=list; AC().set(AC().get()); await api('setAttCfg',{key:bossKey(),cfg:AC().get()});
  const j=await api('attCfg',{key:bossKey()}); const ok=!!(j&&j.cfg&&j.cfg.work&&JSON.stringify(j.cfg.work.pol||null)===JSON.stringify(list)); if(j&&j.cfg) AC().set(j.cfg); return ok; }
window.mgPolSave=async()=>{ const p=pedRead(); if(!p.title||!p.body) return alert('សូមបំពេញចំណងជើង និងខ្លឹមសារ'); const b=$('pdSave'); b.disabled=true; b.textContent='⏳…';
  try{ const L=pols().slice(); if(PED._i>=0) L[PED._i]=p; else L.unshift(p); const ok=await savePols(L); if(!ok) alert(NOKEEP); PED=null; drawPolBoss(); }
  catch(e){ alert('រក្សាទុកមិនបាន៖ '+e.message); b.disabled=false; b.textContent='💾 រក្សាទុក & ផ្សាយ'; } };
window.mgPolDel=async i=>{ const P=pols(); if(!P[i]||!confirm('🗑 លុបគោលការណ៍ «'+P[i].title+'»? បុគ្គលិកនឹងលែងឃើញ។')) return;
  try{ const ok=await savePols(P.filter((_,k)=>k!==i)); if(!ok) alert(NOKEEP); drawPolBoss(); }catch(e){ alert('លុបមិនបាន៖ '+e.message); } };

let LEAVES=[];
const replyOf=id=>msgs().find(m=>m.ref===String(id));
/* 📄 the Request Form paper / PDF carries the management decision once the boss has replied */
function decisionHtml(rp){ const t=pp(rp.at);
  return `<h4 class="sh">សេចក្ដីសម្រេចរបស់ថ្នាក់ដឹកនាំ / Management Decision</h4><div class="notice avoid">
  <p><b>${rp.cat==='ok'?'✅ អនុញ្ញាត / Approved':'❌ មិនអនុញ្ញាត / Not approved'}</b> · ${esc(dmy(t.date))} ${esc(t.time)}</p>
  ${rp.m?`<p style="white-space:pre-line;margin-top:6px">${esc(rp.m)}</p>`:''}
  ${rp.pay==='cut'?`<p style="margin-top:6px"><b>💵 កាត់ប្រាក់ខែ / Salary deduction:</b> ${esc(money(rp.cut||''))}</p>`:rp.pay==='none'?'<p style="margin-top:6px"><b>💵 មិនកាត់ប្រាក់ខែ / No salary deduction</b></p>':''}
  ${rp.charge?`<p><b>⚠️ ពិន័យតាមគោលការណ៍ / Policy charge:</b> ${esc(money(rp.charge))}</p>`:''}
  ${(()=>{ const a=ACKS[rp.id]; if(!a) return ''; const t2=pp(a.ciAt||a.at); return `<div style="display:flex;gap:14px;align-items:flex-end;margin-top:10px;padding-top:8px;border-top:1px dashed #bbb"><div style="flex:1"><p><b>✍️ បុគ្គលិកបានទទួលយក / Acknowledged by staff</b></p><p>${esc(a.name||'')} · ${esc(dmy(t2.date))} ${esc(t2.time)}</p><p class="muted">«${esc(a.text||'')}»</p></div>${a.sig?`<div class="sigbox" style="width:200px">${pImg(a.sig)}</div>`:''}</div>`; })()}</div>`; }
if(typeof DEFS!=='undefined'&&DEFS.leave&&!DEFS.leave._mg){ const L=DEFS.leave, base=L.text.slice(); L._mg=1;
  const me=r=>{ let rp=null; try{ rp=replyOf(r._id); }catch(e){}
    L.paper=null; if(rp) L.text=[base[0]]; let h; try{ h=paperGeneric(r); } finally{ L.paper=me; L.text=base; }
    if(!rp) return h; const i=h.indexOf('</div><div class="sigrow'); const d=decisionHtml(rp); return i>0?h.slice(0,i)+d+h.slice(i):h+d; };
  L.paper=me; }
async function pushMsgs(){ /* save the whole config, then read back to be sure the server kept the messages */
  const w=W(); const cut=Date.now()-MAX_DAYS*864e5;
  w.msg=msgs().filter(m=>Date.parse(m.at)>cut).sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,MAX_MSG);
  while(w.msg.length>5&&JSON.stringify(AC().get()).length>45000) w.msg.pop();
  AC().set(AC().get());
  await api('setAttCfg',{key:bossKey(),cfg:AC().get()});
  const j=await api('attCfg',{key:bossKey()}); const r=j&&j.cfg&&j.cfg.work;
  const ok=!!(r&&JSON.stringify(r.msg||[])===JSON.stringify(W().msg)); if(j&&j.cfg) AC().set(j.cfg); return ok; }
async function freshCfg(){ try{ await AC().load(bossKey()); }catch(e){} }
const NOKEEP='⚠️ ម៉ាស៊ីនមេមិនបានរក្សាសារ — សូមព្យាយាមម្ដងទៀត ឬប្រាប់ Claude';

function injectBoss(){
  if($('t-msg')||!$('tabs')) return;
  const b=document.createElement('button'); b.dataset.t='msg'; b.innerHTML='💬 សារ & សំណើ<span id="mgTabN"></span>';
  const anchor=document.querySelector('#tabs button[data-t="work"]')||document.querySelector('#tabs button[data-t="attend"]'); anchor?anchor.after(b):$('tabs').appendChild(b);
  const sec=document.createElement('section'); sec.id='t-msg'; sec.className='hide';
  sec.innerHTML=`<div class="row" style="flex-wrap:wrap;gap:8px"><a class="btn alt sm" href="#f/msg" target="_blank" rel="noopener" style="text-decoration:none">💬 បើកទំព័របុគ្គលិក</a><span class="muted" style="font-size:13px">បុគ្គលិកមើលសារតាម QR «💬 សារពីមេ» ឬ ទំព័រ #f/msg</span></div>
  <div class="mg-grid" style="margin-top:12px">
    <div><h2 style="margin-top:0">⏳ សំណើរង់ចាំចម្លើយ</h2><div id="mgPend"></div>
      <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">✔ សំណើដែលបានឆ្លើយរួច</summary><div id="mgDone"></div></details></div>
    <div><div class="card"><h2 style="margin-top:0">✉️ ផ្ញើសារថ្មី</h2>
      <label>ផ្ញើទៅ / To (វេន ឬ ផ្នែក)</label><select id="mgTo"></select>
      <input id="mgWho" maxlength="60" placeholder="👤 សម្រាប់អ្នកណា? (ឈ្មោះ — មិនចាំបាច់)" style="margin-top:6px">
      <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-top:6px;cursor:pointer"><input type="checkbox" id="mgPriv" style="width:auto;margin:0"> 🔒 ឯកជន — មើលបានតែអ្នកមានឈ្មោះខាងលើ ដោយ PIN</label>
      <label style="margin-top:8px;display:block">ប្រភេទ</label><div class="mg-chips" id="mgCat"></div>
      <label style="margin-top:4px;display:block">ឧទាហរណ៍ (ចុចដើម្បីបញ្ចូល ហើយកែបាន)</label><div class="mg-chips" id="mgEx"></div>
      <textarea id="mgTxt" maxlength="${MAX_TXT}" rows="4" placeholder="សរសេរសារ…"></textarea>${payInputs('mgNew')}
      <button class="btn big" id="mgSend" onclick="mgSend()" style="margin-top:8px">📤 ផ្ញើ</button><p id="mgSendMsg" class="muted"></p></div>
      <div class="card" style="margin-top:14px"><h2 style="margin-top:0">📜 គោលការណ៍ក្រុមហ៊ុន <span class="muted" style="font-size:13px;font-weight:400">លិខិតពីថ្នាក់ដឹកនាំ · បុគ្គលិកអានប៉ុណ្ណោះ (មិនស៊ីញ៉េ)</span></h2><div id="mgPol"></div></div>
      <div class="card" style="margin-top:14px"><h2 style="margin-top:0">🔑 PIN សារឯកជន <span class="muted" style="font-size:13px;font-weight:400">ចម្លើយសំណើ និងសារ 🔒 — បុគ្គលិកម្នាក់ៗបើកមើលដោយ PIN ផ្ទាល់ខ្លួន</span></h2><div id="mgPins"></div></div>
      <h2>📨 សារបានផ្ញើ</h2><div id="mgSent"></div></div>
  </div>`;
  const main=document.querySelector('#bossApp main'); const prev=$('t-work')||$('t-attend'); prev?prev.after(sec):main.appendChild(sec);
  freshCfg().then(mgBoss);
}
let CAT='info';
function drawCompose(){ const sel=$('mgTo'); if(!sel) return; const cur=sel.value||'all';
  sel.innerHTML=grpOpts(cur);
  $('mgCat').innerHTML=['info','warn','shift'].map(k=>`<button class="${k===CAT?'on':''}" onclick="mgCat('${k}')">${CATS[k][0]} ${esc(CATS[k][1])}</button>`).join('');
  $('mgEx').innerHTML=EXAMPLES.map((e,i)=>`<button onclick="mgEx(${i})">${esc(e[1])}</button>`).join(''); }
window.mgCat=k=>{ CAT=k; drawCompose(); };
window.mgEx=i=>{ const e=EXAMPLES[i]; CAT=e[0]; $('mgTxt').value=e[2]; drawCompose(); $('mgTxt').focus(); };
function parseTo(v){ if(!v||v==='all') return {k:'all'}; const i=v.indexOf('|'); return {k:v.slice(0,i),v:v.slice(i+1)}; }
window.mgSend=async()=>{ const t=$('mgTxt').value.trim().slice(0,MAX_TXT); if(!t) return alert('សូមសរសេរសារ'); const to=parseTo($('mgTo').value), who=$('mgWho').value.trim().slice(0,60), priv=!!($('mgPriv')&&$('mgPriv').checked);
  if(priv&&!who) return alert('🔒 សារឯកជន៖ សូមវាយឈ្មោះបុគ្គលិកក្នុងប្រអប់ «👤 សម្រាប់អ្នកណា?»');
  if(priv&&!pinOf(who)&&!confirm('⚠️ '+who+' មិនទាន់មាន PIN ទេ — គាត់នឹងមើលមិនបាន រហូតដល់មេកំណត់ PIN ក្នុងប្រអប់ «🔑 PIN សារឯកជន»។ ផ្ញើដដែល?')) return;
  if(!confirm(`ផ្ញើសារទៅ ${toLbl(to)}${who?' · '+who:''}${priv?' · 🔒 ឯកជន':''}?`)) return;
  const b=$('mgSend'); b.disabled=true; b.textContent='⏳ កំពុងផ្ញើ…';
  try{ await freshCfg(); W().msg.unshift({id:newId(),at:new Date().toISOString(),to,...(who?{who}:{}),...(priv?{priv:true}:{}),cat:CAT,m:t,...payOf('mgNew')}); const ok=await pushMsgs();
    $('mgSendMsg').textContent=ok?'✅ ផ្ញើរួច — បុគ្គលិកនឹងឃើញពេលបើក «💬 សារពីមេ»':NOKEEP; $('mgSendMsg').style.color=ok?'var(--ok)':'var(--bad)'; if(ok){ $('mgTxt').value=''; $('mgWho').value=''; if($('mgPriv')) $('mgPriv').checked=false; payClear('mgNew'); } mgBoss(); }
  catch(e){ alert('ផ្ញើមិនបាន៖ '+e.message); }
  b.disabled=false; b.textContent='📤 ផ្ញើ'; };
window.mgDel=async id=>{ if(!confirm('🗑 លុបសារនេះ? បុគ្គលិកនឹងលែងឃើញ។')) return;
  try{ await freshCfg(); W().msg=msgs().filter(m=>m.id!==id); await pushMsgs(); mgBoss(); }catch(e){ alert('លុបមិនបាន៖ '+e.message); } };

function grpOpts(sel){ return `<option value="all" ${sel==='all'?'selected':''}>📢 សារទូទៅរបស់ក្រុមហ៊ុន — អ្នកណាក៏មើលបាន</option><optgroup label="🕒 វេន">${shifts().map(x=>`<option value="s|${esc(x.id)}" ${sel==='s|'+x.id?'selected':''}>🕒 ${esc(x.name)} ${esc(x.start)}–${esc(x.end)}</option>`).join('')}</optgroup>
   <optgroup label="👥 ផ្នែក / ជំនាញ">${DEPTS.map(d=>`<option value="d|${esc(d)}" ${sel==='d|'+d?'selected':''}>👥 ${esc(d)}</option>`).join('')}</optgroup>`; }
function reqCard(r,i){ const rp=replyOf(r._id);
  const info=`<b>${esc(r.name||'—')}</b> <span class="muted">${esc(lbl(r.position||''))}</span><br>📄 ${esc(lbl(r.leaveType||''))}${r.halfday?' · '+esc(lbl(r.halfday)):''}${r.other?' · '+esc(r.other):''}<br>📅 ${esc(fmtD(r.fromDate))}${r.toDate&&r.toDate!==r.fromDate?' → '+esc(fmtD(r.toDate)):''}${r.totalDays?' · '+esc(r.totalDays)+' ថ្ងៃ':''}
    ${r.reason?`<div class="mg-txt" style="font-size:14px">💭 ${esc(r.reason)}</div>`:''}${r.covering?`<div class="muted" style="font-size:13px">អ្នកជំនួស៖ ${esc(r.covering)}</div>`:''}`;
  if(rp) return `<div class="mg-card ${rp.cat}">${info}${ACKS[rp.id]?ackDone(ACKS[rp.id]):(isPriv(rp)?'<div class="muted" style="font-size:13px;margin-top:6px">⏳ បុគ្គលិកមិនទាន់ស៊ីញ៉េទទួលយក</div>':'')}<div class="mg-req">${rp.cat==='ok'?'✅ អនុញ្ញាត':'❌ មិនអនុញ្ញាត'} · ${esc(when(rp.at))} → ${esc(toLbl(rp.to))}${rp.m?`<br>${esc(rp.m)}`:''}</div>${payHtml(rp)}
    <div class="mg-act"><button class="btn alt sm" onclick="mgDel('${esc(rp.id)}')">↩ ដកចម្លើយ</button><button class="btn alt sm" onclick="openRecord('${esc(r._id)}')">📄 មើលហ្វម</button></div></div>`;
  const def=DEPTS.includes(r.position)?'d|'+r.position:'all';
  return `<div class="mg-card warn">${info}
    <label style="margin-top:8px;display:block;font-size:13px">ផ្ញើចម្លើយទៅ (វេន / ផ្នែក)</label><select id="mgRto_${i}">${grpOpts(def)}</select>
    <div class="muted" style="font-size:13px;margin-top:4px">🔒 ចម្លើយនេះឯកជន — មើលបានតែ <b>${esc(r.name||'')}</b> ដោយ PIN${pinOf(r.name)?'':' · <b style="color:var(--bad)">⚠️ មិនទាន់មាន PIN</b> (កំណត់ក្នុង «🔑 PIN សារឯកជន»)'}</div>
    <textarea id="mgRtx_${i}" rows="2" maxlength="${MAX_TXT}" placeholder="ហេតុផល / ចំណាំ (មិនចាំបាច់)" style="margin-top:6px"></textarea>${payInputs('mgRp_'+i)}
    <div class="mg-chips">${REPLY_EX.ok.map(t=>`<button onclick="$('mgRtx_${i}').value=this.textContent">${esc(t)}</button>`).join('')}${REPLY_EX.no.map(t=>`<button onclick="$('mgRtx_${i}').value=this.textContent">${esc(t)}</button>`).join('')}</div>
    <div class="mg-act"><button class="btn" style="background:var(--ok);border-color:var(--ok)" onclick="mgReply(${i},'ok')">✅ អនុញ្ញាត</button><button class="btn" style="background:var(--bad);border-color:var(--bad)" onclick="mgReply(${i},'no')">❌ មិនអនុញ្ញាត</button><button class="btn alt sm" onclick="openRecord('${esc(r._id)}')">📄 មើលហ្វម</button></div></div>`; }
window.mgReply=async(i,st)=>{ const r=LEAVES[i]; if(!r) return; const to=parseTo($('mgRto_'+i).value), t=$('mgRtx_'+i).value.trim().slice(0,MAX_TXT);
  if(st==='no'&&!t&&!confirm('មិនទាន់សរសេរហេតុផលទេ។ ផ្ញើ «មិនអនុញ្ញាត» ដោយគ្មានហេតុផល?')) return;
  try{ await freshCfg(); const w=W();
    w.msg=msgs().filter(m=>m.ref!==String(r._id));
    w.msg.unshift({id:newId(),at:new Date().toISOString(),to,who:String(r.name||'').slice(0,60),cat:st,m:t,ref:String(r._id),...payOf('mgRp_'+i),
      req:{type:r.leaveType||'',from:r.fromDate||'',to:r.toDate||'',days:r.totalDays||'',reason:String(r.reason||'').slice(0,200)}});
    const ok=await pushMsgs(); if(!ok) alert(NOKEEP); mgBoss(); }
  catch(e){ alert('ផ្ញើមិនបាន៖ '+e.message); } };
/* 🔑 per-staff PIN for private messages */
function pinNames(){ const set=new Map(); const add=n=>{ n=canon(n); if(n&&!set.has(normN(n))) set.set(normN(n),n); };
  msgs().filter(isPriv).forEach(m=>add(m.who)); LEAVES.forEach(r=>add(r.name)); (AC().get().staff||[]).forEach(x=>add(x.name));
  return [...set.values()]; }
function drawPins(){ const box=$('mgPins'); if(!box) return; const N=pinNames();
  box.innerHTML=N.length?`<table class="mg-pins" style="width:100%">${N.map((n,i)=>`<tr><td><b>${esc(n)}</b>${otherNames(n).map(o=>`<br><span class="muted" style="font-size:13px">${esc(origName(o))} <a href="#" onclick="mgUnlink('${esc(o)}');return false" title="ផ្ដាច់">✕</a></span>`).join('')}
      ${N.length>1?`<br><select style="width:auto;font-size:12px;padding:2px;margin-top:3px" onchange="mgLink(${i},this.value)"><option value="">🔗 ឈ្មោះផ្សេងរបស់គាត់…</option>${N.map((o,k)=>k===i?'':`<option value="${k}">${esc(o)}</option>`).join('')}</select>`:''}</td><td>${pinOf(n)?'<span style="color:var(--ok)">✅ មាន PIN</span>':'<span style="color:var(--bad)">⚠️ មិនទាន់មាន</span>'}</td>
    <td><input type="password" inputmode="numeric" maxlength="8" id="mgPinSet_${i}" placeholder="PIN ថ្មី 4–8"></td><td><button class="btn alt sm" onclick="mgPinSave(${i})">💾</button></td></tr>`).join('')}</table>
    <p class="muted" style="font-size:12px;margin:6px 0 0">🔗 បើឈ្មោះខ្មែរ និងឈ្មោះអង់គ្លេស ជាមនុស្សតែម្នាក់ — ជ្រើស «ឈ្មោះផ្សេងរបស់គាត់» នៅក្រោមឈ្មោះខ្មែរ · ប្រាប់ PIN ដល់បុគ្គលិកម្នាក់ៗដោយផ្ទាល់ · ប្រព័ន្ធរក្សាទុកតែកូដសម្ងាត់ (hash) មិនមែន PIN ពិតទេ — បើភ្លេច សូមកំណត់ PIN ថ្មី</p>`:'<p class="muted">មិនទាន់មានបុគ្គលិក</p>'; }
async function saveCfgW(){ AC().set(AC().get()); await api('setAttCfg',{key:bossKey(),cfg:AC().get()}); const j=await api('attCfg',{key:bossKey()}); if(j&&j.cfg) AC().set(j.cfg); }
window.mgLink=async(i,k)=>{ const N=pinNames(), main=N[i], other=N[+k]; if(!main||!other) return drawPins();
  if(!confirm('🔗 «'+other+'» និង «'+main+'» ជាមនុស្សតែម្នាក់?\nឈ្មោះ «'+main+'» នៅខាងលើ · PIN ប្រើរបស់ «'+main+'»')) return drawPins();
  try{ await freshCfg(); const A=aliases(); A[normN(other)]=main; Object.keys(A).forEach(x=>{ if(normN(A[x])===normN(other)) A[x]=main; }); delete pins()[normN(other)]; await saveCfgW(); mgBoss(); }catch(e){ alert('រក្សាទុកមិនបាន៖ '+e.message); } };
window.mgUnlink=async o=>{ if(!confirm('ផ្ដាច់ «'+o+'» ចេញ?')) return; try{ await freshCfg(); delete aliases()[normN(o)]; await saveCfgW(); mgBoss(); }catch(e){ alert('រក្សាទុកមិនបាន៖ '+e.message); } };
window.mgPinSave=async i=>{ const n=pinNames()[i], el=$('mgPinSet_'+i), p=el?el.value.trim():''; if(!n) return;
  if(!/^\d{4,8}$/.test(p)) return alert('PIN ត្រូវជាលេខ 4 ដល់ 8 ខ្ទង់');
  try{ await freshCfg(); pins()[normN(canon(n))]=await pinHash(n,p); AC().set(AC().get()); await api('setAttCfg',{key:bossKey(),cfg:AC().get()});
    const j=await api('attCfg',{key:bossKey()}); if(j&&j.cfg) AC().set(j.cfg); const ok=pinOf(n)===await pinHash(n,p);
    alert(ok?'✅ បានកំណត់ PIN សម្រាប់ '+n:NOKEEP); mgBoss(); }catch(e){ alert('រក្សាទុកមិនបាន៖ '+e.message); } };
function pendingCount(){ return LEAVES.filter(r=>!replyOf(r._id)).length; }
function mgBoss(){ if(!$('t-msg')) return;
  const P=[],D=[]; LEAVES.forEach((r,i)=>(replyOf(r._id)?D:P).push(reqCard(r,i)));
  $('mgPend').innerHTML=P.join('')||'<p class="muted">✨ គ្មានសំណើរង់ចាំទេ</p>';
  $('mgDone').innerHTML=D.slice(0,30).join('')||'<p class="muted">មិនទាន់មាន</p>';
  $('mgSent').innerHTML=msgs().filter(m=>!m.ref).slice(0,30).map(m=>msgCard(m,false,true)).join('')||'<p class="muted">មិនទាន់មានសារ</p>';
  const n=pendingCount(); const tn=$('mgTabN'); if(tn) tn.innerHTML=n?`<span class="mg-badge">${n}</span>`:'';
  drawCompose(); drawPins(); if(!PED) drawPolBoss(); if(Object.keys(ACKS).length&&typeof fetchImgs==='function') try{ const ids=[...document.querySelectorAll('#t-msg img[data-drive]')].map(i=>i.dataset.drive).filter(id=>!imgCache[id]); paintImgs(); if(ids.length) fetchImgs(ids,2); }catch(e){}
  const tile=document.querySelector('#launcher [data-mg] .ts'); if(tile) tile.textContent=n?`⏳ ${n} សំណើរង់ចាំ`:'ផ្ញើសារទៅបុគ្គលិក'; }

/* collect the staff Request Forms (newest first, last 90 days) whenever the boss data reloads */
const _renderAll=window.renderAll;
window.renderAll=renderAll=function(){
  const cut=new Date(Date.now()-90*864e5).toISOString().slice(0,10);
  LEAVES=(Array.isArray(S.forms)?S.forms:[]).filter(r=>r.type==='leave'&&r._id&&String(r.fromDate||r.at||'')>=cut)
    .sort((a,b)=>String(b.at||b.fromDate||'').localeCompare(String(a.at||a.fromDate||'')));
  ACKS={}; (Array.isArray(S.forms)?S.forms:[]).filter(r=>r.type==='msgack'&&r.msgId).sort((a,b)=>String(a.ciAt||'').localeCompare(String(b.ciAt||''))).forEach(r=>{ ACKS[r.msgId]=r; });
  _renderAll.apply(this,arguments); injectBoss(); mgBoss(); syncAcks();
};
let ackSyncing=false;
async function syncAcks(){ if(ackSyncing||!bossKey()) return; const ids=Object.keys(ACKS).filter(id=>msgs().some(m=>m.id===id)&&!ackCfg()[id]); if(!ids.length) return;
  ackSyncing=true; try{ await freshCfg(); const w=W(); if(!w.ack||typeof w.ack!=='object') w.ack={}; ids.forEach(id=>{ w.ack[id]=ACKS[id].ciAt||ACKS[id].at||new Date().toISOString(); });
    Object.keys(w.ack).forEach(id=>{ if(!msgs().some(m=>m.id===id)) delete w.ack[id]; }); AC().set(AC().get()); await api('setAttCfg',{key:bossKey(),cfg:AC().get()}); }catch(e){} ackSyncing=false; }
const _launch=window.renderLauncher;
window.renderLauncher=renderLauncher=function(){ _launch.apply(this,arguments); const L=$('launcher'); if(!L||L.querySelector('[data-mg]')) return;
  const n=pendingCount(); const d=document.createElement('button'); d.setAttribute('data-mg','1'); d.className='tile'; d.onclick=()=>showTab('msg');
  d.innerHTML=`<span class="ti">💬</span><b>សារ & សំណើ</b><span class="ts">${n?'⏳ '+n+' សំណើរង់ចាំ':'ផ្ញើសារទៅបុគ្គលិក'}</span>`;
  const a=L.querySelector('[data-wk]')||L.querySelector('[data-att]'); a?a.after(d):L.prepend(d); };
function homeLink(){ const h=$('homeList'); if(h&&!h.querySelector('[href="#f/msg"]')) h.insertAdjacentHTML('afterbegin',`<a href="#f/msg"><div class="card"><h3>💬 សារពីមេ / ចម្លើយសំណើ</h3><div class="muted">បុគ្គលិកចុចឈ្មោះខ្លួនឯង ដើម្បីមើលសារ និងចម្លើយពីមេ</div></div></a>`); }
window.addEventListener('hashchange',homeLink);
if(location.hash==='#f/msg') route(); else { homeLink(); bannerSoon(); _wantLoad(); }
if($('bossApp')&&!$('bossApp').classList.contains('hide')){ injectBoss(); mgBoss(); }
})();
