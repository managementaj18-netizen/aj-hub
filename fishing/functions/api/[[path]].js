// SAV Fishing community API — Cloudflare Pages Function with a D1 database bound as DB.
// Accounts (username + password), catch posts with a small photo, map spots (location rounded to ~1 km),
// likes, report / block / delete, account deletion. Photos are stored (small JPEG, base64) in D1.
const SCHEMA=[
"CREATE TABLE IF NOT EXISTS sf_users(id TEXT PRIMARY KEY,name TEXT NOT NULL COLLATE NOCASE,salt TEXT,hash TEXT,created INTEGER,banned INTEGER DEFAULT 0)",
"CREATE UNIQUE INDEX IF NOT EXISTS sf_users_name ON sf_users(name)",
"CREATE TABLE IF NOT EXISTS sf_sessions(token TEXT PRIMARY KEY,user_id TEXT,created INTEGER)",
"CREATE TABLE IF NOT EXISTS sf_photos(id TEXT PRIMARY KEY,data TEXT)",
"CREATE TABLE IF NOT EXISTS sf_posts(id TEXT PRIMARY KEY,user_id TEXT,created INTEGER,species TEXT,len REAL,region TEXT,caption TEXT,lat REAL,lon REAL,photo_id TEXT,hidden INTEGER DEFAULT 0)",
"CREATE INDEX IF NOT EXISTS sf_posts_created ON sf_posts(hidden,created)",
"CREATE INDEX IF NOT EXISTS sf_posts_geo ON sf_posts(hidden,lat,lon)",
"CREATE INDEX IF NOT EXISTS sf_posts_user ON sf_posts(user_id,created)",
"CREATE TABLE IF NOT EXISTS sf_likes(post_id TEXT,user_id TEXT,PRIMARY KEY(post_id,user_id))",
"CREATE TABLE IF NOT EXISTS sf_reports(post_id TEXT,user_id TEXT,reason TEXT,created INTEGER,PRIMARY KEY(post_id,user_id))",
"CREATE TABLE IF NOT EXISTS sf_blocks(user_id TEXT,blocked_id TEXT,PRIMARY KEY(user_id,blocked_id))",
"CREATE TABLE IF NOT EXISTS sf_fails(name TEXT PRIMARY KEY,n INTEGER,ts INTEGER)"
];
let ready=false;
const DAY=86400000,AUTO_HIDE=3,MAX_PHOTO=380000,POSTS_PER_DAY=10;
const CORS={"access-control-allow-origin":"*","access-control-allow-headers":"authorization,content-type,x-admin-key","access-control-allow-methods":"GET,POST,DELETE,OPTIONS"};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{"content-type":"application/json","cache-control":"no-store",...CORS}});
const E=(c,s=400)=>J({error:c},s);
const hex=b=>Array.from(new Uint8Array(b)).map(x=>("0"+x.toString(16)).slice(-2)).join("");
const rid=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return hex(a)};
async function hashPw(pw,salt){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations:100000,hash:"SHA-256"},k,256))}
const now=()=>Date.now();
const clip=(s,n)=>String(s==null?"":s).slice(0,n);
// very small word filter (objectionable content). Reports + admin hide cover the rest.
const BAD=/\b(fuck|shit|bitch|cunt|nigg|fagg|porn|sex|nude|naked|rape|kill yourself|suicide|nazi)\w*/i;
const clean=s=>!BAD.test(String(s||""));
const q2=v=>Math.round(v*100)/100; // ~1.1 km grid: exact fishing spots are never published

async function init(db){if(ready)return;await db.batch(SCHEMA.map(s=>db.prepare(s)));ready=true}
async function newSession(db,uid){const t=rid(32);await db.prepare("INSERT INTO sf_sessions(token,user_id,created) VALUES(?,?,?)").bind(t,uid,now()).run();return t}
async function authUser(db,req){const h=req.headers.get("authorization")||"";const t=h.startsWith("Bearer ")?h.slice(7):"";if(!t)return null;
  return await db.prepare("SELECT u.* FROM sf_sessions s JOIN sf_users u ON u.id=s.user_id WHERE s.token=? AND u.banned=0").bind(t).first()}
async function body(req){try{return await req.json()}catch(e){return{}}}
async function throttle(db,name){const r=await db.prepare("SELECT n,ts FROM sf_fails WHERE name=?").bind(name).first();return !!(r&&r.n>=8&&now()-r.ts<15*60000)}
async function fail(db,name){await db.prepare("INSERT INTO sf_fails(name,n,ts) VALUES(?,1,?) ON CONFLICT(name) DO UPDATE SET n=CASE WHEN ?-ts>900000 THEN 1 ELSE n+1 END,ts=?").bind(name,now(),now(),now()).run()}
const okName=n=>/^[A-Za-z0-9_.]{3,20}$/.test(n);

function pubPost(p,me,likedSet,counts){return{id:p.id,user:p.uname,mine:!!(me&&me.id===p.user_id),at:p.created,species:p.species||"",len:p.len,region:p.region||"",caption:p.caption||"",
  photo:p.photo_id?"/api/photo/"+p.photo_id:"",lat:p.lat,lon:p.lon,likes:counts[p.id]||0,liked:likedSet.has(p.id),uid:p.user_id}}
async function decorate(db,rows,me){
  if(!rows.length)return[];const ids=rows.map(r=>r.id),ph=ids.map(()=>"?").join(",");
  const lc=await db.prepare("SELECT post_id,COUNT(*) n FROM sf_likes WHERE post_id IN ("+ph+") GROUP BY post_id").bind(...ids).all();
  const counts={};for(const r of lc.results||[])counts[r.post_id]=r.n;
  let liked=new Set();if(me){const l=await db.prepare("SELECT post_id FROM sf_likes WHERE user_id=? AND post_id IN ("+ph+")").bind(me.id,...ids).all();liked=new Set((l.results||[]).map(x=>x.post_id))}
  return rows.map(r=>pubPost(r,me,liked,counts))}
const VISIBLE="p.hidden=0 AND u.banned=0 AND (?1 IS NULL OR p.user_id NOT IN (SELECT blocked_id FROM sf_blocks WHERE user_id=?1))";

export async function onRequest(ctx){
  const req=ctx.request,env=ctx.env,url=new URL(req.url),path=url.pathname.replace(/^\/api\/?/,"").split("/").filter(Boolean),m=req.method;
  if(m==="OPTIONS")return new Response(null,{status:204,headers:CORS});
  const db=env.DB;if(!db)return E("no_db",500);await init(db);
  const r0=path[0]||"";
  try{
  if(r0==="ping")return J({ok:1,t:now()});

  if(r0==="signup"&&m==="POST"){const b=await body(req),name=clip(b.name,20).trim(),pw=String(b.pass||"");
    if(!b.agree)return E("agree_terms");if(!okName(name))return E("bad_name");if(pw.length<8)return E("weak_pass");if(!clean(name))return E("not_allowed");
    if(await db.prepare("SELECT 1 x FROM sf_users WHERE name=?").bind(name).first())return E("name_taken",409);
    const id=rid(8),salt=rid(12);await db.prepare("INSERT INTO sf_users(id,name,salt,hash,created) VALUES(?,?,?,?,?)").bind(id,name,salt,await hashPw(pw,salt),now()).run();
    return J({token:await newSession(db,id),user:{id,name}})}

  if(r0==="login"&&m==="POST"){const b=await body(req),name=clip(b.name,20).trim(),pw=String(b.pass||"");
    if(await throttle(db,name.toLowerCase()))return E("too_many",429);
    const u=await db.prepare("SELECT * FROM sf_users WHERE name=?").bind(name).first();
    if(!u||u.banned||await hashPw(pw,u.salt)!==u.hash){await fail(db,name.toLowerCase());return E("bad_login",401)}
    await db.prepare("DELETE FROM sf_fails WHERE name=?").bind(name.toLowerCase()).run();
    return J({token:await newSession(db,u.id),user:{id:u.id,name:u.name}})}

  if(r0==="photo"&&m==="GET"){const id=clip(path[1],40);const p=await db.prepare("SELECT ph.data d FROM sf_photos ph JOIN sf_posts p ON p.photo_id=ph.id JOIN sf_users u ON u.id=p.user_id WHERE ph.id=? AND p.hidden=0 AND u.banned=0").bind(id).first();
    if(!p)return new Response("not found",{status:404,headers:CORS});
    const bin=Uint8Array.from(atob(p.d),c=>c.charCodeAt(0));return new Response(bin,{headers:{"content-type":"image/jpeg","cache-control":"public,max-age=86400",...CORS}})}

  // ---- moderation (needs the ADMIN_KEY secret set in Cloudflare; sent as header x-admin-key)
  if(r0==="admin"){const k=req.headers.get("x-admin-key")||"";if(!env.ADMIN_KEY||k.length<12||k!==env.ADMIN_KEY)return E("auth",401);
    if(path[1]==="reports"&&m==="GET"){const rs=await db.prepare("SELECT p.id,p.species,p.len,p.caption,p.hidden,p.user_id,u.name uname,u.banned,p.photo_id,(SELECT COUNT(*) FROM sf_reports r WHERE r.post_id=p.id) n,(SELECT group_concat(r.reason,' | ') FROM sf_reports r WHERE r.post_id=p.id) reasons FROM sf_posts p JOIN sf_users u ON u.id=p.user_id WHERE p.id IN (SELECT post_id FROM sf_reports) ORDER BY n DESC,p.created DESC LIMIT 100").all();return J({posts:rs.results||[]})}
    if(path[1]==="photo"&&m==="GET"){const p=await db.prepare("SELECT data d FROM sf_photos WHERE id=?").bind(clip(path[2],40)).first();if(!p)return new Response("not found",{status:404});return new Response(Uint8Array.from(atob(p.d),c=>c.charCodeAt(0)),{headers:{"content-type":"image/jpeg","cache-control":"no-store"}})}
    if(path[1]==="hide"&&m==="POST"){const b=await body(req);await db.prepare("UPDATE sf_posts SET hidden=? WHERE id=?").bind(b.hide?1:0,clip(b.post_id,40)).run();return J({ok:1})}
    if(path[1]==="ban"&&m==="POST"){const b=await body(req),uid=clip(b.user_id,40);await db.prepare("UPDATE sf_users SET banned=? WHERE id=?").bind(b.ban===false?0:1,uid).run();if(b.ban!==false)await db.prepare("DELETE FROM sf_sessions WHERE user_id=?").bind(uid).run();return J({ok:1})}
    return E("not_found",404)}

  const me=await authUser(db,req);
  const meId=me?me.id:null;

  if(r0==="me"&&m==="GET")return me?J({user:{id:me.id,name:me.name}}):E("auth",401);

  if(r0==="feed"&&m==="GET"){const before=+url.searchParams.get("before")||now()+1,lim=Math.min(30,+url.searchParams.get("limit")||20);
    const rs=await db.prepare("SELECT p.*,u.name uname FROM sf_posts p JOIN sf_users u ON u.id=p.user_id WHERE "+VISIBLE+" AND p.created<?2 ORDER BY p.created DESC LIMIT ?3").bind(meId,before,lim).all();
    return J({posts:await decorate(db,rs.results||[],me)})}

  if(r0==="spots"&&m==="GET"){const g=k=>+url.searchParams.get(k);const s=g("s"),w=g("w"),n=g("n"),e=g("e");
    if(![s,w,n,e].every(isFinite)||n<=s||e<=w||(n-s)>40||(e-w)>40)return E("bad_box");
    const rs=await db.prepare("SELECT p.*,u.name uname FROM sf_posts p JOIN sf_users u ON u.id=p.user_id WHERE "+VISIBLE+" AND p.lat IS NOT NULL AND p.lat BETWEEN ?2 AND ?3 AND p.lon BETWEEN ?4 AND ?5 ORDER BY p.created DESC LIMIT 200").bind(meId,s,n,w,e).all();
    return J({posts:await decorate(db,rs.results||[],me)})}

  // ---- everything below needs an account
  if(!me)return E("auth",401);

  if(r0==="post"&&m==="POST"){const b=await body(req);
    const sp=clip(b.species,60).trim(),cap=clip(b.caption,300).trim(),reg=clip(b.region,20);let len=+b.len;if(!isFinite(len)||len<0||len>400)len=null;
    if(!clean(cap)||!clean(sp))return E("not_allowed");
    const m1=/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.photo||""));if(!m1)return E("photo_required");
    if(m1[1].length>MAX_PHOTO)return E("photo_too_big",413);
    const n=await db.prepare("SELECT COUNT(*) n FROM sf_posts WHERE user_id=? AND created>?").bind(me.id,now()-DAY).first();if(n&&n.n>=POSTS_PER_DAY)return E("daily_limit",429);
    let lat=null,lon=null;if(b.share_loc&&isFinite(+b.lat)&&isFinite(+b.lon)&&Math.abs(+b.lat)<=90&&Math.abs(+b.lon)<=180){lat=q2(+b.lat);lon=q2(+b.lon)}
    const pid=rid(8),phid=rid(10);
    await db.batch([db.prepare("INSERT INTO sf_photos(id,data) VALUES(?,?)").bind(phid,m1[1]),
      db.prepare("INSERT INTO sf_posts(id,user_id,created,species,len,region,caption,lat,lon,photo_id) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(pid,me.id,now(),sp,len,reg,cap,lat,lon,phid)]);
    return J({id:pid})}

  if(r0==="post"&&m==="DELETE"){const id=clip(path[1],40);const p=await db.prepare("SELECT photo_id FROM sf_posts WHERE id=? AND user_id=?").bind(id,me.id).first();if(!p)return E("not_found",404);
    await db.batch([db.prepare("DELETE FROM sf_posts WHERE id=?").bind(id),db.prepare("DELETE FROM sf_photos WHERE id=?").bind(p.photo_id),db.prepare("DELETE FROM sf_likes WHERE post_id=?").bind(id),db.prepare("DELETE FROM sf_reports WHERE post_id=?").bind(id)]);return J({ok:1})}

  if(r0==="like"&&m==="POST"){const id=clip(path[1],40);if(!await db.prepare("SELECT 1 x FROM sf_posts WHERE id=? AND hidden=0").bind(id).first())return E("not_found",404);
    const had=await db.prepare("SELECT 1 x FROM sf_likes WHERE post_id=? AND user_id=?").bind(id,me.id).first();
    if(had)await db.prepare("DELETE FROM sf_likes WHERE post_id=? AND user_id=?").bind(id,me.id).run();else await db.prepare("INSERT INTO sf_likes(post_id,user_id) VALUES(?,?)").bind(id,me.id).run();
    return J({liked:!had})}

  if(r0==="report"&&m==="POST"){const b=await body(req),id=clip(b.post_id,40),reason=clip(b.reason,200);
    const p=await db.prepare("SELECT id,user_id FROM sf_posts WHERE id=?").bind(id).first();if(!p)return E("not_found",404);
    await db.prepare("INSERT OR REPLACE INTO sf_reports(post_id,user_id,reason,created) VALUES(?,?,?,?)").bind(id,me.id,reason,now()).run();
    const c=await db.prepare("SELECT COUNT(*) n FROM sf_reports WHERE post_id=?").bind(id).first();
    if(c&&c.n>=AUTO_HIDE)await db.prepare("UPDATE sf_posts SET hidden=1 WHERE id=?").bind(id).run();
    return J({ok:1})}

  if(r0==="block"&&m==="POST"){const b=await body(req),uid=clip(b.user_id,40);if(!uid||uid===me.id)return E("bad_input");
    await db.prepare("INSERT OR IGNORE INTO sf_blocks(user_id,blocked_id) VALUES(?,?)").bind(me.id,uid).run();return J({ok:1})}

  if(r0==="account"&&m==="DELETE"){
    const ps=await db.prepare("SELECT id,photo_id FROM sf_posts WHERE user_id=?").bind(me.id).all();
    const st=[];for(const p of ps.results||[]){st.push(db.prepare("DELETE FROM sf_photos WHERE id=?").bind(p.photo_id),db.prepare("DELETE FROM sf_likes WHERE post_id=?").bind(p.id),db.prepare("DELETE FROM sf_reports WHERE post_id=?").bind(p.id))}
    st.push(db.prepare("DELETE FROM sf_posts WHERE user_id=?").bind(me.id),db.prepare("DELETE FROM sf_likes WHERE user_id=?").bind(me.id),db.prepare("DELETE FROM sf_reports WHERE user_id=?").bind(me.id),db.prepare("DELETE FROM sf_blocks WHERE user_id=? OR blocked_id=?").bind(me.id,me.id),db.prepare("DELETE FROM sf_sessions WHERE user_id=?").bind(me.id),db.prepare("DELETE FROM sf_users WHERE id=?").bind(me.id));
    await db.batch(st);return J({ok:1})}

  return E("not_found",404);
  }catch(e){return E("server",500)}
}
