// Soramma Stay — small hotel PMS API. Cloudflare Pages Function with a D1 database bound as DB.
// Multi-property from day one (every row has pid = property id) so it can be sold later; for now one property is created by /setup.
const SCHEMA=[
"CREATE TABLE IF NOT EXISTS stay_props(id TEXT PRIMARY KEY,name TEXT NOT NULL,slug TEXT UNIQUE,secret TEXT,currency TEXT DEFAULT 'USD',info TEXT,created INTEGER)",
"CREATE TABLE IF NOT EXISTS stay_users(id TEXT PRIMARY KEY,pid TEXT NOT NULL,name TEXT NOT NULL,login TEXT UNIQUE NOT NULL,role TEXT NOT NULL,salt TEXT,hash TEXT,active INTEGER DEFAULT 1,created INTEGER)",
"CREATE TABLE IF NOT EXISTS stay_sessions(token TEXT PRIMARY KEY,user_id TEXT,created INTEGER,ua TEXT)",
"CREATE TABLE IF NOT EXISTS stay_fails(name TEXT PRIMARY KEY,n INTEGER,ts INTEGER)",
"CREATE TABLE IF NOT EXISTS stay_room_types(id TEXT PRIMARY KEY,pid TEXT NOT NULL,name TEXT NOT NULL,price REAL DEFAULT 0,max_guests INTEGER DEFAULT 2,descr TEXT,sort INTEGER DEFAULT 0,active INTEGER DEFAULT 1)",
"CREATE TABLE IF NOT EXISTS stay_rooms(id TEXT PRIMARY KEY,pid TEXT NOT NULL,type_id TEXT NOT NULL,name TEXT NOT NULL,sort INTEGER DEFAULT 0,active INTEGER DEFAULT 1)",
"CREATE TABLE IF NOT EXISTS stay_rates(pid TEXT NOT NULL,type_id TEXT NOT NULL,d TEXT NOT NULL,price REAL,PRIMARY KEY(type_id,d))",
"CREATE TABLE IF NOT EXISTS stay_bookings(id TEXT PRIMARY KEY,pid TEXT NOT NULL,room_id TEXT NOT NULL,type_id TEXT,ci TEXT NOT NULL,co TEXT NOT NULL,guest TEXT,phone TEXT,email TEXT,adults INTEGER DEFAULT 1,source TEXT DEFAULT 'direct',status TEXT DEFAULT 'confirmed',total REAL DEFAULT 0,paid REAL DEFAULT 0,notes TEXT,created INTEGER,upd INTEGER)",
"CREATE TABLE IF NOT EXISTS stay_feeds(id TEXT PRIMARY KEY,pid TEXT NOT NULL,type_id TEXT NOT NULL,name TEXT,url TEXT NOT NULL,source TEXT DEFAULT 'other',last INTEGER,status TEXT,err TEXT)",
"CREATE TABLE IF NOT EXISTS stay_feed_map(feed_id TEXT NOT NULL,uid TEXT NOT NULL,booking_id TEXT,ci TEXT,co TEXT,PRIMARY KEY(feed_id,uid))",
"CREATE TABLE IF NOT EXISTS stay_photos(id TEXT PRIMARY KEY,pid TEXT NOT NULL,type_id TEXT NOT NULL,data TEXT NOT NULL,sort INTEGER DEFAULT 0,created INTEGER)",
"CREATE TABLE IF NOT EXISTS stay_bcountry(booking_id TEXT PRIMARY KEY,pid TEXT NOT NULL,c TEXT)",
"CREATE INDEX IF NOT EXISTS stay_bk_room ON stay_bookings(room_id,ci,co)",
"CREATE INDEX IF NOT EXISTS stay_bk_pid ON stay_bookings(pid,ci,co)",
];
const SOURCES=["direct","booking","agoda","airbnb","expedia","trip","walkin","other"];
const STATUSES=["pending","confirmed","checked_in","checked_out","cancelled","block"];
const ACTIVE="status IN ('pending','confirmed','checked_in','block')"; // statuses that occupy a room
const DAY=86400000;
let ready=false;
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{"content-type":"application/json","cache-control":"no-store"}});
const hex=b=>Array.from(new Uint8Array(b)).map(x=>("0"+x.toString(16)).slice(-2)).join("");
const rid=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return hex(a)};
async function hashCode(code,salt){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(code),"PBKDF2",false,["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations:100000,hash:"SHA-256"},k,256))}
const now=()=>Date.now();
const clip=(s,n)=>String(s==null?"":s).slice(0,n);
const num=v=>isFinite(+v)?+v:0;
const isDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||"")&&!isNaN(Date.parse(s+"T00:00:00Z"));
const addDays=(s,n)=>new Date(Date.parse(s+"T00:00:00Z")+n*DAY).toISOString().slice(0,10);
const nightsBetween=(a,b)=>Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/DAY);
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10); // Cambodia is UTC+7
const slugify=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40)||"hotel";
function normLogin(s){const t=String(s||"").trim().toLowerCase();const d=t.replace(/[^\d]/g,"");return /^[+\d\s\-().]+$/.test(t)&&d.length>=8?(d.startsWith("855")?"0"+d.slice(3):d[0]==="0"?d:"0"+d):t}

// A&J Kampot Boutique preset (room names are placeholders — owner renames in Settings)
const PRESET_AJ=[
  {name:"Superior Room",price:40,max:2,n:8,pre:"SR",descr:"1 bed, private bathroom, air conditioning, free Wi-Fi"},
  {name:"Superior Room with Balcony",price:65,max:2,n:3,pre:"SB",descr:"1 bed, balcony, private bathroom, air conditioning"},
  {name:"Superior Twin Beds Type A",price:65,max:2,n:2,pre:"TA",descr:"2 beds, private bathroom, air conditioning"},
  {name:"Superior Twin Beds Type B",price:75,max:3,n:2,pre:"TB",descr:"2 beds, private bathroom, air conditioning"},
  {name:"Family Suite",price:150,max:4,n:2,pre:"FS",descr:"2 beds, 2 bathrooms, kitchen and dining area"},
];

async function init(db){if(ready)return;await db.batch(SCHEMA.map(s=>db.prepare(s)));ready=true}
async function newSession(db,uid,req){const t=rid(32);await db.prepare("INSERT INTO stay_sessions(token,user_id,created,ua) VALUES(?,?,?,?)").bind(t,uid,now(),clip(req.headers.get("user-agent"),80)).run();
  await db.prepare("DELETE FROM stay_sessions WHERE user_id=? AND token NOT IN (SELECT token FROM stay_sessions WHERE user_id=? ORDER BY created DESC LIMIT 8)").bind(uid,uid).run();return t}
async function authUser(db,req){const h=req.headers.get("authorization")||"";const t=h.startsWith("Bearer ")?h.slice(7):"";if(!t)return null;
  return await db.prepare("SELECT u.* FROM stay_sessions s JOIN stay_users u ON u.id=s.user_id WHERE s.token=? AND u.active=1").bind(t).first()||null}
const pubUser=u=>({id:u.id,name:u.name,login:u.login,role:u.role});
const parseInfo=p=>{try{return JSON.parse(p.info||"{}")}catch(e){return{}}};
const pubProp=p=>({id:p.id,name:p.name,slug:p.slug,currency:p.currency,info:parseInfo(p)});
const bk=b=>({id:b.id,room:b.room_id,type:b.type_id,ci:b.ci,co:b.co,guest:b.guest||"",phone:b.phone||"",email:b.email||"",adults:b.adults,source:b.source,status:b.status,total:b.total,paid:b.paid,notes:b.notes||"",created:b.created});

const okCc=c=>/^[A-Z]{2}$/.test(c);
async function cmap(db,pid){const r=await db.prepare("SELECT booking_id,c FROM stay_bcountry WHERE pid=?").bind(pid).all(),m={};(r.results||[]).forEach(x=>m[x.booking_id]=x.c);return m}
async function setCc(db,pid,id,c){c=String(c||"").toUpperCase();if(!c)await db.prepare("DELETE FROM stay_bcountry WHERE booking_id=? AND pid=?").bind(id,pid).run();else if(okCc(c))await db.prepare("INSERT INTO stay_bcountry(booking_id,pid,c) VALUES(?,?,?) ON CONFLICT(booking_id) DO UPDATE SET c=excluded.c").bind(id,pid,c).run()}
async function rateFor(db,pid,type,ci,co){ // total price for [ci,co) using base price + per-date overrides
  const t=await db.prepare("SELECT price FROM stay_room_types WHERE id=? AND pid=?").bind(type,pid).first();if(!t)return null;
  const r=await db.prepare("SELECT d,price FROM stay_rates WHERE type_id=? AND d>=? AND d<?").bind(type,ci,co).all(),ov={};(r.results||[]).forEach(x=>{if(x.price!=null)ov[x.d]=x.price});
  let sum=0;for(let d=ci;d<co;d=addDays(d,1))sum+=ov[d]!=null?ov[d]:t.price;return sum}
async function conflict(db,room,ci,co,exceptId){ // true when the room already has an active booking overlapping [ci,co)
  const r=await db.prepare("SELECT id FROM stay_bookings WHERE room_id=? AND "+ACTIVE+" AND ci<? AND co>? AND id<>? LIMIT 1").bind(room,co,ci,exceptId||"").first();return !!r}
async function freeRoom(db,pid,type,ci,co){ // first active room of that type with no overlap
  const rs=await db.prepare("SELECT id FROM stay_rooms WHERE pid=? AND type_id=? AND active=1 ORDER BY sort,name").bind(pid,type).all();
  for(const r of rs.results||[])if(!await conflict(db,r.id,ci,co))return r.id;return null}
// Imported (iCal) bookings of one room type are interchangeable. When no room is free for a new event, move ONE imported booking to another free room of that type to make space. Manual bookings and guests already in house are never moved.
async function placeRoom(db,pid,type,ci,co){
  const r=await freeRoom(db,pid,type,ci,co);if(r)return r;
  const rs=(await db.prepare("SELECT id FROM stay_rooms WHERE pid=? AND type_id=? AND active=1 ORDER BY sort,name").bind(pid,type).all()).results||[];
  for(const room of rs){
    const bs=(await db.prepare("SELECT id,ci,co,status FROM stay_bookings WHERE room_id=? AND "+ACTIVE+" AND ci<? AND co>?").bind(room.id,co,ci).all()).results||[];
    if(bs.length!==1||!["pending","confirmed","block"].includes(bs[0].status))continue;const b=bs[0];
    if(!await db.prepare("SELECT 1 x FROM stay_feed_map WHERE booking_id=?").bind(b.id).first())continue;
    for(const o of rs){if(o.id===room.id||await conflict(db,o.id,b.ci,b.co))continue;
      await db.prepare("UPDATE stay_bookings SET room_id=?,upd=? WHERE id=?").bind(o.id,now(),b.id).run();return room.id}}
  return null}
async function availability(db,p,ci,co,guests){
  const ts=await db.prepare("SELECT * FROM stay_room_types WHERE pid=? AND active=1 ORDER BY sort,name").bind(p.id).all(),out=[];
  for(const t of ts.results||[]){
    const rs=await db.prepare("SELECT id FROM stay_rooms WHERE pid=? AND type_id=? AND active=1").bind(p.id,t.id).all();let free=0;
    for(const r of rs.results||[])if(!await conflict(db,r.id,ci,co))free++;
    out.push({id:t.id,name:t.name,desc:t.descr||"",max:t.max_guests,free,total:await rateFor(db,p.id,t.id,ci,co),nights:nightsBetween(ci,co),ok:free>0&&(!guests||guests<=t.max_guests)})}
  return out}

// ---- iCal import: read-only feeds from OTAs (Booking.com, Agoda, Airbnb...) become bookings; a feed is tied to a room TYPE and each event gets any free room of that type.
function parseIcs(txt){
  const lines=String(txt).replace(/\r/g,"").replace(/\n[ \t]/g,"").split("\n"),ev=[];let cur=null;
  for(const ln of lines){
    if(ln.startsWith("BEGIN:VEVENT")){cur={};continue}
    if(ln.startsWith("END:VEVENT")){if(cur&&cur.uid&&cur.ci&&cur.co)ev.push(cur);cur=null;continue}
    if(!cur)continue;const i=ln.indexOf(":");if(i<0)continue;const key=ln.slice(0,i).split(";")[0].toUpperCase(),val=ln.slice(i+1).trim();
    const dt=v=>{const m=/^(\d{4})(\d{2})(\d{2})/.exec(v);return m?m[1]+"-"+m[2]+"-"+m[3]:""};
    if(key==="UID")cur.uid=val.slice(0,200);else if(key==="DTSTART")cur.ci=dt(val);else if(key==="DTEND")cur.co=dt(val);
    else if(key==="SUMMARY")cur.sum=val.replace(/\\([,;n])/g,(m,c)=>c==="n"?" ":c).slice(0,100);else if(key==="STATUS")cur.st=val.toUpperCase()}
  return ev.filter(e=>isDate(e.ci)&&isDate(e.co)&&e.co>e.ci&&e.st!=="CANCELLED"&&nightsBetween(e.ci,e.co)<=365).slice(0,600)}
function okFeedUrl(u){try{const x=new URL(u);if(x.protocol!=="https:")return false;const h=x.hostname.toLowerCase();return !(h==="localhost"||/^[\d.]+$/.test(h)||h.includes(":")||h.endsWith(".local")||h.endsWith(".internal"))}catch(e){return false}}
async function syncFeed(db,pid,f){
  const out={added:0,updated:0,cancelled:0,conflicts:[]};
  try{
    const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),10000);let txt;
    try{const r=await fetch(f.url,{signal:ctl.signal,headers:{"user-agent":"SoraStay-iCal"}});if(!r.ok)throw new Error("http "+r.status);txt=(await r.text()).slice(0,2000000)}finally{clearTimeout(tm)}
    if(!/BEGIN:VCALENDAR/.test(txt))throw new Error("not an iCal feed");
    const ev=parseIcs(txt),t0=today(),maps=(await db.prepare("SELECT * FROM stay_feed_map WHERE feed_id=?").bind(f.id).all()).results||[],mm={};maps.forEach(x=>{mm[x.uid]=x});
    const evs=ev.filter(e=>e.co>addDays(t0,-1)),live=new Set(evs.map(e=>e.uid));
    // Some feeds issue a NEW uid on every export. Re-link an unknown uid to the vanished entry with the same dates and guest text, so the booking (and its room) stays exactly where it is.
    const orphans=maps.filter(x=>!live.has(x.uid));
    for(const e of evs){if(mm[e.uid])continue;
      for(let i=0;i<orphans.length;i++){const x=orphans[i];if(x.ci!==e.ci||x.co!==e.co)continue;
        const b=await db.prepare("SELECT guest FROM stay_bookings WHERE id=?").bind(x.booking_id).first();if(!b||b.guest!==clip(e.sum||f.name||f.source,100))continue;
        await db.batch([db.prepare("DELETE FROM stay_feed_map WHERE feed_id=? AND uid=?").bind(f.id,x.uid),db.prepare("INSERT OR REPLACE INTO stay_feed_map(feed_id,uid,booking_id,ci,co) VALUES(?,?,?,?,?)").bind(f.id,e.uid,x.booking_id,x.ci,x.co)]);
        delete mm[x.uid];mm[e.uid]={...x,uid:e.uid};orphans.splice(i,1);break}}
    for(const x of Object.values(mm)){if(live.has(x.uid)||x.co<=t0)continue; // gone from the OTA feed: cancel future bookings that are still untouched
      const b=await db.prepare("SELECT status FROM stay_bookings WHERE id=?").bind(x.booking_id).first();
      const st=[db.prepare("DELETE FROM stay_feed_map WHERE feed_id=? AND uid=?").bind(f.id,x.uid)];
      if(b&&["pending","confirmed"].includes(b.status)&&x.ci>t0){st.push(db.prepare("UPDATE stay_bookings SET status='cancelled',upd=? WHERE id=?").bind(now(),x.booking_id));out.cancelled++}
      await db.batch(st)}
    for(const e of [...ev].sort((x,y)=>x.ci<y.ci?-1:x.ci>y.ci?1:x.co<y.co?1:x.co>y.co?-1:0)){
      if(e.co<=addDays(t0,-1))continue;const old=mm[e.uid];
      if(old){
        if(old.ci===e.ci&&old.co===e.co)continue;
        const b=await db.prepare("SELECT * FROM stay_bookings WHERE id=?").bind(old.booking_id).first();if(!b){delete mm[e.uid];}
        else{let room=b.room_id;if(await conflict(db,room,e.ci,e.co,b.id)){room=await freeRoom(db,pid,f.type_id,e.ci,e.co)}
          if(!room){out.conflicts.push({uid:e.uid,ci:e.ci,co:e.co,sum:e.sum||""});continue}
          await db.batch([db.prepare("UPDATE stay_bookings SET room_id=?,ci=?,co=?,upd=? WHERE id=?").bind(room,e.ci,e.co,now(),b.id),db.prepare("UPDATE stay_feed_map SET ci=?,co=? WHERE feed_id=? AND uid=?").bind(e.ci,e.co,f.id,e.uid)]);out.updated++;continue}}
      const room=await placeRoom(db,pid,f.type_id,e.ci,e.co);if(!room){out.conflicts.push({uid:e.uid,ci:e.ci,co:e.co,sum:e.sum||""});continue}
      const id=rid(8),total=await rateFor(db,pid,f.type_id,e.ci,e.co)||0;
      await db.batch([db.prepare("INSERT INTO stay_bookings(room_id,type_id,ci,co,guest,phone,email,adults,source,status,total,paid,notes,id,pid,created,upd) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(room,f.type_id,e.ci,e.co,clip(e.sum||f.name||f.source,100),"","",1,f.source,"confirmed",total,0,"iCal import (price estimated from our rates)",id,pid,now(),now()),
        db.prepare("INSERT OR REPLACE INTO stay_feed_map(feed_id,uid,booking_id,ci,co) VALUES(?,?,?,?,?)").bind(f.id,e.uid,id,e.ci,e.co)]);out.added++}
    await db.prepare("UPDATE stay_feeds SET last=?,status=?,err=? WHERE id=?").bind(now(),out.conflicts.length?"conflict":"ok",out.conflicts.length?clip(out.conflicts.length+" no free room: "+out.conflicts.slice(0,6).map(c=>(c.sum||"?")+" "+c.ci+" → "+c.co).join("; ")+(out.conflicts.length>6?"; …":""),400):"",f.id).run()
  }catch(e){await db.prepare("UPDATE stay_feeds SET last=?,status='error',err=? WHERE id=?").bind(now(),clip(e&&e.message||e,160),f.id).run();out.error=clip(e&&e.message||e,160)}
  return out}
function ical(p,room,list){
  const esc=s=>String(s).replace(/[\\;,]/g,m=>"\\"+m).replace(/\n/g,"\\n"),stamp=new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z",L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Soramma Stay//EN","CALSCALE:GREGORIAN","X-WR-CALNAME:"+esc(p.name+" "+room.name)];
  for(const b of list)L.push("BEGIN:VEVENT","UID:"+b.id+"@stay","DTSTAMP:"+stamp,"DTSTART;VALUE=DATE:"+b.ci.replace(/-/g,""),"DTEND;VALUE=DATE:"+b.co.replace(/-/g,""),"SUMMARY:"+esc(b.status==="block"?"Blocked":"Reserved"),"END:VEVENT");
  L.push("END:VCALENDAR");return L.join("\r\n")+"\r\n"}

export async function onRequest(ctx){
  const {request:req,env}=ctx,db=env.DB;
  if(!db)return J({error:"no_db"},503);
  const url=new URL(req.url),parts=url.pathname.replace(/^\/api\/?/,"").split("/").filter(Boolean),m=req.method;
  try{
    await init(db);
    const route=parts[0]||"";
    let body={};if(m==="POST"||m==="PUT"){try{body=await req.json()}catch(e){body={}}}

    if(route==="ping"&&m==="GET"){const c=await db.prepare("SELECT COUNT(*) c FROM stay_props").first();return J({ok:true,setup:!c.c})}

    if(route==="setup"&&m==="POST"){
      const c=await db.prepare("SELECT COUNT(*) c FROM stay_props").first();if(c.c)return J({error:"already_setup"},403);
      const pn=clip(body.prop,100).trim(),name=clip(body.name,100).trim(),login=normLogin(body.login),code=String(body.code||"");
      if(!pn||!name||login.length<3||code.length<6)return J({error:"bad_input"},400);
      const pid=rid(8),uid=rid(8),salt=rid(12),st=[];
      st.push(db.prepare("INSERT INTO stay_props(id,name,slug,secret,currency,info,created) VALUES(?,?,?,?,?,?,?)").bind(pid,pn,slugify(pn),rid(12),"USD","{}",now()));
      st.push(db.prepare("INSERT INTO stay_users(id,pid,name,login,role,salt,hash,created) VALUES(?,?,?,?,?,?,?,?)").bind(uid,pid,name,login,"owner",salt,await hashCode(code,salt),now()));
      if(body.preset==="aj"){let s=0;for(const t of PRESET_AJ){const tid=rid(6);st.push(db.prepare("INSERT INTO stay_room_types(id,pid,name,price,max_guests,descr,sort) VALUES(?,?,?,?,?,?,?)").bind(tid,pid,t.name,t.price,t.max,t.descr,s++));
        for(let i=1;i<=t.n;i++)st.push(db.prepare("INSERT INTO stay_rooms(id,pid,type_id,name,sort) VALUES(?,?,?,?,?)").bind(rid(6),pid,tid,t.pre+i,s*100+i))}}
      await db.batch(st);return J({token:await newSession(db,uid,req)})}

    if(route==="login"&&m==="POST"){
      const key=normLogin(body.login),code=String(body.code||"");
      const f=await db.prepare("SELECT * FROM stay_fails WHERE name=?").bind(key).first();if(f&&f.n>=8&&now()-f.ts<600000)return J({error:"too_many"},429);
      const u=await db.prepare("SELECT * FROM stay_users WHERE login=?").bind(key).first(),ok=u&&u.hash===await hashCode(code,u.salt);
      if(!ok){const n=f&&now()-f.ts<600000?f.n+1:1;await db.prepare("INSERT INTO stay_fails(name,n,ts) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET n=excluded.n,ts=excluded.ts").bind(key,n,now()).run();return J({error:"bad_login"},401)}
      await db.prepare("DELETE FROM stay_fails WHERE name=?").bind(key).run();if(!u.active)return J({error:"blocked"},403);
      return J({token:await newSession(db,u.id,req),user:pubUser(u)})}

    // ---- public (no login): property page data, availability, direct-booking request ----
    if(route==="public"&&parts[1]){
      const p=await db.prepare("SELECT * FROM stay_props WHERE slug=?").bind(parts[1]).first();if(!p)return J({error:"not_found"},404);
      if(parts[2]==="photo"&&parts[3]&&m==="GET"){const ph=await db.prepare("SELECT data FROM stay_photos WHERE id=? AND pid=?").bind(parts[3],p.id).first();if(!ph)return new Response("not found",{status:404});
        const bin=Uint8Array.from(atob(ph.data.split(",")[1]||""),c=>c.charCodeAt(0));return new Response(bin,{headers:{"content-type":"image/jpeg","cache-control":"public, max-age=31536000, immutable"}})}
      if(!parts[2]&&m==="GET"){const ts=await db.prepare("SELECT id,name,price,max_guests,descr FROM stay_room_types WHERE pid=? AND active=1 ORDER BY sort,name").bind(p.id).all();
        const pr=(await db.prepare("SELECT id,type_id FROM stay_photos WHERE pid=? ORDER BY sort,created").bind(p.id).all()).results||[];
        return J({prop:{name:p.name,currency:p.currency,info:parseInfo(p)},hero:(pr.find(x=>x.type_id==="hero")||{}).id||null,types:(ts.results||[]).map(t=>({id:t.id,name:t.name,price:t.price,max:t.max_guests,desc:t.descr||"",photos:pr.filter(x=>x.type_id===t.id).map(x=>x.id)}))})}
      if((parts[2]==="avail"||parts[2]==="book")&&parseInfo(p).closed==="1")return J({error:"closed"},403);
      if(parts[2]==="avail"&&m==="GET"){const ci=url.searchParams.get("ci"),co=url.searchParams.get("co"),g=Math.max(0,Math.floor(num(url.searchParams.get("guests"))));
        if(!isDate(ci)||!isDate(co)||co<=ci||nightsBetween(ci,co)>60||ci<today())return J({error:"bad_dates"},400);
        return J({ci,co,types:await availability(db,p,ci,co,g)})}
      if(parts[2]==="book"&&m==="POST"){
        const ci=body.ci,co=body.co,type=clip(body.type,40),name=clip(body.name,100).trim(),phone=clip(body.phone,30).trim(),email=clip(body.email,120).trim(),g=Math.max(1,Math.min(20,Math.floor(num(body.guests))||1));
        if(!isDate(ci)||!isDate(co)||co<=ci||nightsBetween(ci,co)>60||ci<today())return J({error:"bad_dates"},400);
        if(!name||phone.length<6)return J({error:"bad_input"},400);
        const rc=await db.prepare("SELECT COUNT(*) c FROM stay_bookings WHERE pid=? AND source='direct' AND status='pending' AND created>?").bind(p.id,now()-3600000).first();if(rc.c>=30)return J({error:"too_many"},429);
        const t=await db.prepare("SELECT * FROM stay_room_types WHERE id=? AND pid=? AND active=1").bind(type,p.id).first();if(!t)return J({error:"bad_type"},400);if(g>t.max_guests)return J({error:"too_many_guests"},400);
        const room=await freeRoom(db,p.id,type,ci,co);if(!room)return J({error:"sold_out"},409);
        const id=rid(8),total=await rateFor(db,p.id,type,ci,co);
        await db.prepare("INSERT INTO stay_bookings(id,pid,room_id,type_id,ci,co,guest,phone,email,adults,source,status,total,paid,notes,created,upd) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,p.id,room,type,ci,co,name,phone,email,g,"direct","pending",total,0,clip(body.notes,500),now(),now()).run();
        if(body.country)await setCc(db,p.id,id,body.country);
        return J({ok:true,ref:id.slice(0,6).toUpperCase(),total,nights:nightsBetween(ci,co),status:"pending"})}
      return J({error:"not_found"},404)}

    // ---- iCal export (secret in URL, one feed per room) — OTAs / other tools import this ----
    if(route==="ical"&&parts[1]&&parts[2]&&m==="GET"){
      const p=await db.prepare("SELECT * FROM stay_props WHERE secret=?").bind(parts[1]).first();if(!p)return J({error:"not_found"},404);
      const room=await db.prepare("SELECT * FROM stay_rooms WHERE id=? AND pid=?").bind(parts[2].replace(/\.ics$/,""),p.id).first();if(!room)return J({error:"not_found"},404);
      const r=await db.prepare("SELECT * FROM stay_bookings WHERE room_id=? AND "+ACTIVE+" AND co>=? ORDER BY ci").bind(room.id,addDays(today(),-1)).all();
      return new Response(ical(p,room,r.results||[]),{headers:{"content-type":"text/calendar; charset=utf-8","cache-control":"no-store"}})}

    // ---- everything below needs a login ----
    const me=await authUser(db,req);if(!me)return J({error:"auth"},401);
    const owner=me.role==="owner",pid=me.pid;
    const prop=await db.prepare("SELECT * FROM stay_props WHERE id=?").bind(pid).first();

    if(route==="logout"&&m==="POST"){await db.prepare("DELETE FROM stay_sessions WHERE token=?").bind((req.headers.get("authorization")||"").slice(7)).run();return J({ok:true})}
    if(route==="me"&&m==="GET")return J({user:pubUser(me),prop:pubProp(prop),secret:owner?prop.secret:undefined,today:today()});

    if(route==="state"&&m==="GET"){const cm=await cmap(db,pid);
      let from=url.searchParams.get("from");if(!isDate(from))from=today();const days=Math.max(1,Math.min(62,Math.floor(num(url.searchParams.get("days")))||14)),to=addDays(from,days);
      const ts=await db.prepare("SELECT * FROM stay_room_types WHERE pid=? ORDER BY sort,name").bind(pid).all(),rs=await db.prepare("SELECT * FROM stay_rooms WHERE pid=? ORDER BY sort,name").bind(pid).all();
      const bs=await db.prepare("SELECT * FROM stay_bookings WHERE pid=? AND status<>'cancelled' AND ci<? AND co>? ORDER BY ci").bind(pid,to,from).all();
      const ra=await db.prepare("SELECT type_id,d,price FROM stay_rates WHERE pid=? AND d>=? AND d<?").bind(pid,from,to).all();
      return J({from,days,types:(ts.results||[]).map(t=>({id:t.id,name:t.name,price:t.price,max:t.max_guests,desc:t.descr||"",active:!!t.active})),
        rooms:(rs.results||[]).map(r=>({id:r.id,type:r.type_id,name:r.name,active:!!r.active})),bookings:(bs.results||[]).map(b=>({...bk(b),country:cm[b.id]||""})),rates:ra.results||[]})}

    if(route==="today"&&m==="GET"){const cm=await cmap(db,pid);const t=today(),sel=s=>db.prepare("SELECT * FROM stay_bookings WHERE pid=? AND "+s+" ORDER BY ci").bind(pid,t).all();
      const arr=await sel("ci=? AND status IN ('pending','confirmed')"),dep=await sel("co=? AND status IN ('checked_in','confirmed')"),inh=await db.prepare("SELECT * FROM stay_bookings WHERE pid=? AND ci<=? AND co>? AND status='checked_in' ORDER BY ci").bind(pid,t,t).all(),
        pend=await db.prepare("SELECT * FROM stay_bookings WHERE pid=? AND status='pending' ORDER BY created").bind(pid).all(),rc=await db.prepare("SELECT COUNT(*) c FROM stay_rooms WHERE pid=? AND active=1").bind(pid).first(),
        occ=await db.prepare("SELECT COUNT(DISTINCT room_id) c FROM stay_bookings WHERE pid=? AND "+ACTIVE+" AND status<>'block' AND ci<=? AND co>?").bind(pid,t,t).first();
      const bkc=b=>({...bk(b),country:cm[b.id]||""});return J({today:t,arrivals:(arr.results||[]).map(bkc),departures:(dep.results||[]).map(bkc),inhouse:(inh.results||[]).map(bkc),pending:(pend.results||[]).map(bkc),rooms:rc.c,occupied:occ.c})}


    if(route==="feeds"){
      if(m==="GET"){if(!owner)return J({error:"forbidden"},403);const r=await db.prepare("SELECT * FROM stay_feeds WHERE pid=? ORDER BY name").bind(pid).all();return J({feeds:(r.results||[]).map(f=>({id:f.id,type:f.type_id,name:f.name||"",url:f.url,source:f.source,last:f.last||0,status:f.status||"",err:f.err||""}))})}
      if(!owner)return J({error:"forbidden"},403);
      if(m==="POST"){const url2=clip(body.url,500).trim();if(!okFeedUrl(url2))return J({error:"bad_url"},400);
        if(!await db.prepare("SELECT 1 x FROM stay_room_types WHERE id=? AND pid=?").bind(body.type,pid).first())return J({error:"bad_type"},400);
        const source=SOURCES.includes(body.source)?body.source:"other",id=rid(8);
        await db.prepare("INSERT INTO stay_feeds(id,pid,type_id,name,url,source) VALUES(?,?,?,?,?,?)").bind(id,pid,body.type,clip(body.name,60),url2,source).run();return J({ok:true,id})}
      if(m==="DELETE"&&parts[1]){await db.batch([db.prepare("DELETE FROM stay_feed_map WHERE feed_id=?").bind(parts[1]),db.prepare("DELETE FROM stay_feeds WHERE id=? AND pid=?").bind(parts[1],pid)]);return J({ok:true})}}
    if(route==="icalsync"&&m==="POST"){ // any signed-in user may trigger; "auto" only touches feeds not synced in the last 15 minutes
      const r=await db.prepare("SELECT * FROM stay_feeds WHERE pid=?").bind(pid).all();let list=r.results||[];
      if(body.id)list=list.filter(f=>f.id===body.id);else if(body.auto)list=list.filter(f=>!f.last||now()-f.last>15*60000);
      const res=[];for(const f of list)res.push(Object.assign({id:f.id,name:f.name},await syncFeed(db,pid,f)));return J({results:res})}
    if(route==="report"&&m==="GET"){
      if(!owner)return J({error:"forbidden"},403);
      let from=url.searchParams.get("from"),to=url.searchParams.get("to");const t0=today();
      if(!isDate(from)||!isDate(to)||to<from||nightsBetween(from,to)>400){from=t0.slice(0,8)+"01";const d=new Date(Date.parse(from+"T00:00:00Z"));d.setUTCMonth(d.getUTCMonth()+1);to=addDays(d.toISOString().slice(0,10),-1)}
      const end=addDays(to,1),days=nightsBetween(from,end);
      const rc=(await db.prepare("SELECT COUNT(*) c FROM stay_rooms WHERE pid=? AND active=1").bind(pid).first()).c;
      const bs=(await db.prepare("SELECT * FROM stay_bookings WHERE pid=? AND status IN ('confirmed','checked_in','checked_out') AND ci<? AND co>?").bind(pid,end,from).all()).results||[];
      const perDay={},src={};let nights=0,rev=0;
      for(const b of bs){const n=nightsBetween(b.ci,b.co),a=b.ci>from?b.ci:from,z=b.co<end?b.co:end,k=nightsBetween(a,z),share=n>0?(b.total||0)*k/n:0;
        nights+=k;rev+=share;const s=src[b.source]||(src[b.source]={nights:0,revenue:0,bookings:0});s.nights+=k;s.revenue+=share;s.bookings++;
        for(let d=a;d<z;d=addDays(d,1))perDay[d]=(perDay[d]||0)+1}
      const series=[];for(let d=from;d<end&&series.length<400;d=addDays(d,1))series.push({d,occ:perDay[d]||0});
      const unpaid=(await db.prepare("SELECT COALESCE(SUM(total-paid),0) v,COUNT(*) c FROM stay_bookings WHERE pid=? AND status IN ('confirmed','checked_in','checked_out') AND total>paid AND ci<=?").bind(pid,t0).first());
      const created=(await db.prepare("SELECT COUNT(*) c FROM stay_bookings WHERE pid=? AND created>=? AND status<>'block'").bind(pid,Date.now()-7*864e5).first()).c;
      const cm=await cmap(db,pid),cn={};let cTot=0;
      for(const b of bs){const a=b.ci>from?b.ci:from,z=b.co<end?b.co:end,k=nightsBetween(a,z),c=cm[b.id]||"??";cn[c]=(cn[c]||0)+k;cTot+=k}
      const countries=Object.entries(cn).map(([c,n])=>({c,nights:n,pct:cTot?Math.round(n/cTot*100):0})).sort((a,b)=>b.nights-a.nights);
      const tps=(await db.prepare("SELECT id,name FROM stay_room_types WHERE pid=? ORDER BY sort,name").bind(pid).all()).results||[],tcount={},tstat={};
      for(const r of (await db.prepare("SELECT type_id,COUNT(*) c FROM stay_rooms WHERE pid=? AND active=1 GROUP BY type_id").bind(pid).all()).results||[])tcount[r.type_id]=r.c;
      for(const b of bs){const n=nightsBetween(b.ci,b.co),a=b.ci>from?b.ci:from,z=b.co<end?b.co:end,k=nightsBetween(a,z),x=tstat[b.type_id]||(tstat[b.type_id]={nights:0,revenue:0});x.nights+=k;x.revenue+=n>0?(b.total||0)*k/n:0}
      const typesOut=tps.map(t=>{const x=tstat[t.id]||{nights:0,revenue:0},rn=(tcount[t.id]||0)*days;return{id:t.id,name:t.name,rooms:tcount[t.id]||0,nights:x.nights,revenue:Math.round(x.revenue*100)/100,occupancy:rn?Math.round(x.nights/rn*1000)/10:0,adr:x.nights?Math.round(x.revenue/x.nights*100)/100:0}}).filter(x=>x.rooms).sort((a,b)=>b.revenue-a.revenue);
      const t1=t0.slice(0,7),m0=new Date(t1+"-01T00:00:00Z");m0.setUTCMonth(m0.getUTCMonth()-11);const mFrom=m0.toISOString().slice(0,10),mEnd=(()=>{const d=new Date(t1+"-01T00:00:00Z");d.setUTCMonth(d.getUTCMonth()+1);return d.toISOString().slice(0,10)})();
      const months=[];{const d=new Date(mFrom+"T00:00:00Z");for(let i=0;i<12;i++){months.push({m:d.toISOString().slice(0,7),src:{}});d.setUTCMonth(d.getUTCMonth()+1)}}
      for(const b of (await db.prepare("SELECT ci,co,source FROM stay_bookings WHERE pid=? AND status IN ('confirmed','checked_in','checked_out') AND ci<? AND co>?").bind(pid,mEnd,mFrom).all()).results||[])
        for(let d=b.ci<mFrom?mFrom:b.ci;d<b.co&&d<mEnd;d=addDays(d,1)){const mo=months.find(x=>x.m===d.slice(0,7));if(mo)mo.src[b.source]=(mo.src[b.source]||0)+1}
      return J({countries,types:typesOut,months,from,to,days,rooms:rc,nights,revenue:Math.round(rev*100)/100,occupancy:rc&&days?Math.round(nights/(rc*days)*1000)/10:0,adr:nights?Math.round(rev/nights*100)/100:0,
        sources:Object.entries(src).map(([k,v])=>({source:k,bookings:v.bookings,nights:v.nights,revenue:Math.round(v.revenue*100)/100})).sort((a,b)=>b.revenue-a.revenue),series,unpaid:Math.round(unpaid.v*100)/100,unpaidCount:unpaid.c,newThisWeek:created})}

    if(route==="photos"){
      if(m==="GET"){const r=await db.prepare("SELECT id,type_id FROM stay_photos WHERE pid=? ORDER BY sort,created").bind(pid).all();return J({photos:(r.results||[]).map(x=>({id:x.id,type:x.type_id}))})}
      if(!owner)return J({error:"forbidden"},403);
      if(m==="POST"){const type=clip(body.type,40),data=String(body.data||"");
        if(!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(data)||data.length>350000)return J({error:"bad_image"},400);
        if(type!=="hero"&&!await db.prepare("SELECT 1 x FROM stay_room_types WHERE id=? AND pid=?").bind(type,pid).first())return J({error:"bad_type"},400);
        const c=(await db.prepare("SELECT COUNT(*) c FROM stay_photos WHERE pid=? AND type_id=?").bind(pid,type).first()).c,tot=(await db.prepare("SELECT COUNT(*) c FROM stay_photos WHERE pid=?").bind(pid).first()).c;
        if(type==="hero")await db.prepare("DELETE FROM stay_photos WHERE pid=? AND type_id='hero'").bind(pid).run();
        else if(c>=5||tot>=40)return J({error:"photo_limit"},409);
        const id=rid(8);await db.prepare("INSERT INTO stay_photos(id,pid,type_id,data,sort,created) VALUES(?,?,?,?,?,?)").bind(id,pid,type,data,c,now()).run();return J({ok:true,id})}
      if(m==="DELETE"&&parts[1]){await db.prepare("DELETE FROM stay_photos WHERE id=? AND pid=?").bind(parts[1],pid).run();return J({ok:true})}}

    if(route==="bookings"){
      const mk=async(b,id,old)=>{ // validate + write a booking (create or update)
        const ci=b.ci!=null?b.ci:old&&old.ci,co=b.co!=null?b.co:old&&old.co,room=b.room!=null?b.room:old&&old.room_id;
        if(!isDate(ci)||!isDate(co)||co<=ci||nightsBetween(ci,co)>365)return J({error:"bad_dates"},400);
        const rm=await db.prepare("SELECT * FROM stay_rooms WHERE id=? AND pid=?").bind(room,pid).first();if(!rm)return J({error:"bad_room"},400);
        const status=b.status!=null?b.status:old?old.status:"confirmed";if(!STATUSES.includes(status))return J({error:"bad_status"},400);
        if(status!=="cancelled"&&status!=="checked_out"&&await conflict(db,room,ci,co,id))return J({error:"conflict"},409);
        const source=b.source!=null?b.source:old?old.source:"direct";if(!SOURCES.includes(source))return J({error:"bad_source"},400);
        let total=b.total!=null?Math.max(0,num(b.total)):old?old.total:null;if(total==null)total=await rateFor(db,pid,rm.type_id,ci,co)||0;
        const v=(k,n,d)=>b[k]!=null?clip(b[k],n):old?old[d||k]:"";
        const row=[room,rm.type_id,ci,co,v("guest",100),v("phone",30),v("email",120),Math.max(1,Math.min(30,Math.floor(num(b.adults!=null?b.adults:old?old.adults:1))||1)),source,status,total,Math.max(0,num(b.paid!=null?b.paid:old?old.paid:0)),v("notes",500)];
        if(old)await db.prepare("UPDATE stay_bookings SET room_id=?,type_id=?,ci=?,co=?,guest=?,phone=?,email=?,adults=?,source=?,status=?,total=?,paid=?,notes=?,upd=? WHERE id=? AND pid=?").bind(...row,now(),id,pid).run();
        else await db.prepare("INSERT INTO stay_bookings(room_id,type_id,ci,co,guest,phone,email,adults,source,status,total,paid,notes,id,pid,created,upd) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(...row,id,pid,now(),now()).run();
        if(b.country!==undefined)await setCc(db,pid,id,b.country);
        return J({ok:true,id,total})};
      if(m==="POST")return mk(body,rid(8),null);
      if(parts[1]){const old=await db.prepare("SELECT * FROM stay_bookings WHERE id=? AND pid=?").bind(parts[1],pid).first();if(!old)return J({error:"not_found"},404);
        if(m==="PUT")return mk(body,old.id,old);
        if(m==="DELETE"){if(!owner)return J({error:"forbidden"},403);await db.prepare("DELETE FROM stay_bookings WHERE id=? AND pid=?").bind(old.id,pid).run();return J({ok:true})}}}

    if(route==="rates"&&m==="PUT"){ // set (or clear with price=null) a nightly price for a type over [from,to)
      const {type,from,to}=body;if(!isDate(from)||!isDate(to)||to<=from||nightsBetween(from,to)>366)return J({error:"bad_dates"},400);
      if(!await db.prepare("SELECT 1 x FROM stay_room_types WHERE id=? AND pid=?").bind(type,pid).first())return J({error:"bad_type"},400);
      const st=[];for(let d=from;d<to;d=addDays(d,1))st.push(body.price==null||body.price===""?db.prepare("DELETE FROM stay_rates WHERE type_id=? AND d=?").bind(type,d):db.prepare("INSERT INTO stay_rates(pid,type_id,d,price) VALUES(?,?,?,?) ON CONFLICT(type_id,d) DO UPDATE SET price=excluded.price").bind(pid,type,d,Math.max(0,num(body.price))));
      await db.batch(st);return J({ok:true})}

    // ---- owner-only setup: property, room types, rooms, staff ----
    if(route==="prop"&&m==="PUT"){if(!owner)return J({error:"forbidden"},403);
      const info={...parseInfo(prop)};for(const k of["phone","email","address","checkin","checkout","about","policy","messenger","map"])if(body[k]!=null)info[k]=clip(body[k],1000);
      if(body.closed!=null)info.closed=(body.closed===true||body.closed==="1")?"1":"";
      if(body.heroPos!=null)info.heroPos=Math.max(0,Math.min(100,Math.round(num(body.heroPos))));
      let slug=prop.slug;if(body.slug!=null){slug=slugify(body.slug);const dup=await db.prepare("SELECT 1 x FROM stay_props WHERE slug=? AND id<>?").bind(slug,pid).first();if(dup)return J({error:"slug_dup"},409)}
      await db.prepare("UPDATE stay_props SET name=COALESCE(NULLIF(?,''),name),slug=?,currency=COALESCE(NULLIF(?,''),currency),info=? WHERE id=?").bind(clip(body.name,100).trim(),slug,clip(body.currency,5).trim(),JSON.stringify(info),pid).run();return J({ok:true})}

    if(route==="types"){if(!owner)return J({error:"forbidden"},403);
      if(m==="POST"||m==="PUT"){const id=m==="PUT"?parts[1]:rid(6),old=m==="PUT"?await db.prepare("SELECT * FROM stay_room_types WHERE id=? AND pid=?").bind(id,pid).first():null;if(m==="PUT"&&!old)return J({error:"not_found"},404);
        const name=clip(body.name!=null?body.name:old&&old.name,100).trim();if(!name)return J({error:"bad_input"},400);
        const price=Math.max(0,num(body.price!=null?body.price:old?old.price:0)),max=Math.max(1,Math.min(30,Math.floor(num(body.max!=null?body.max:old?old.max_guests:2))||2)),desc=clip(body.desc!=null?body.desc:old&&old.descr,500),act=body.active!=null?(body.active?1:0):old?old.active:1;
        if(old)await db.prepare("UPDATE stay_room_types SET name=?,price=?,max_guests=?,descr=?,active=? WHERE id=? AND pid=?").bind(name,price,max,desc,act,id,pid).run();
        else{const s=await db.prepare("SELECT COALESCE(MAX(sort),0)+1 n FROM stay_room_types WHERE pid=?").bind(pid).first();await db.prepare("INSERT INTO stay_room_types(id,pid,name,price,max_guests,descr,sort,active) VALUES(?,?,?,?,?,?,?,1)").bind(id,pid,name,price,max,desc,s.n).run()}
        return J({ok:true,id})}}
    if(route==="rooms"){if(!owner)return J({error:"forbidden"},403);
      if(m==="POST"||m==="PUT"){const id=m==="PUT"?parts[1]:rid(6),old=m==="PUT"?await db.prepare("SELECT * FROM stay_rooms WHERE id=? AND pid=?").bind(id,pid).first():null;if(m==="PUT"&&!old)return J({error:"not_found"},404);
        const name=clip(body.name!=null?body.name:old&&old.name,40).trim(),type=body.type!=null?body.type:old&&old.type_id;if(!name)return J({error:"bad_input"},400);
        if(!await db.prepare("SELECT 1 x FROM stay_room_types WHERE id=? AND pid=?").bind(type,pid).first())return J({error:"bad_type"},400);
        const act=body.active!=null?(body.active?1:0):old?old.active:1;
        if(old)await db.prepare("UPDATE stay_rooms SET name=?,type_id=?,active=? WHERE id=? AND pid=?").bind(name,type,act,id,pid).run();
        else{const s=await db.prepare("SELECT COALESCE(MAX(sort),0)+1 n FROM stay_rooms WHERE pid=?").bind(pid).first();await db.prepare("INSERT INTO stay_rooms(id,pid,type_id,name,sort) VALUES(?,?,?,?,?)").bind(id,pid,type,name,s.n).run()}
        return J({ok:true,id})}}

    if(route==="users"){if(!owner)return J({error:"forbidden"},403);
      if(m==="GET"){const r=await db.prepare("SELECT * FROM stay_users WHERE pid=? ORDER BY created").bind(pid).all();return J({users:(r.results||[]).map(u=>({...pubUser(u),active:!!u.active}))})}
      if(m==="POST"){const login=normLogin(body.login),name=clip(body.name,100).trim(),code=String(body.code||"");if(!name||login.length<3||code.length<6)return J({error:"bad_input"},400);
        if(await db.prepare("SELECT 1 x FROM stay_users WHERE login=?").bind(login).first())return J({error:"login_dup"},409);
        const salt=rid(12);await db.prepare("INSERT INTO stay_users(id,pid,name,login,role,salt,hash,created) VALUES(?,?,?,?,?,?,?,?)").bind(rid(8),pid,name,login,"staff",salt,await hashCode(code,salt),now()).run();return J({ok:true,login})}
      if(m==="DELETE"&&parts[1]){const u=await db.prepare("SELECT * FROM stay_users WHERE id=? AND pid=?").bind(parts[1],pid).first();if(!u||u.role==="owner")return J({error:"forbidden"},403);
        await db.prepare("DELETE FROM stay_sessions WHERE user_id=?").bind(u.id).run();await db.prepare("DELETE FROM stay_users WHERE id=?").bind(u.id).run();return J({ok:true})}}

    return J({error:"not_found"},404);
  }catch(e){return J({error:"server",detail:String(e&&e.message||e).slice(0,200)},500)}
}
