import {makeDB} from './d1shim.mjs';
import {onRequest} from '../functions/api/[[path]].js';
const DB=makeDB();
async function call(method,path,body,tok){const r=await onRequest({request:new Request('http://x'+path,{method,headers:{'content-type':'application/json',...(tok?{authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined}),env:{DB}});
  const ct=r.headers.get('content-type')||'';return{s:r.status,j:ct.includes('json')?await r.json():null,t:ct.includes('json')?'':await r.text()}}
const ok=(c,m)=>{console.log(c?'PASS':'FAIL',m);if(!c)process.exitCode=1};
const D=n=>new Date(Date.now()+7*3600000+n*86400000).toISOString().slice(0,10);
let r=await call('GET','/api/ping');ok(r.j.setup===true,'fresh server asks for setup');
r=await call('POST','/api/setup',{prop:'A&J Kampot Boutique',name:'Owner',login:'012 345 678',code:'secret1',preset:'aj'});const T=r.j.token;ok(!!T,'owner setup with A&J preset');
r=await call('POST','/api/setup',{prop:'x',name:'x',login:'abcdef',code:'secret1'});ok(r.s===403,'setup only once');
r=await call('POST','/api/login',{login:'0 12-345-678',code:'bad'});ok(r.s===401,'wrong code rejected');
r=await call('POST','/api/login',{login:'012345678',code:'secret1'});ok(!!r.j.token,'login with phone in any format');
r=await call('GET','/api/state?days=7',null,T);const S=r.j;
const cnt={};S.rooms.forEach(x=>cnt[S.types.find(t=>t.id===x.type).name]=(cnt[S.types.find(t=>t.id===x.type).name]||0)+1);
ok(S.rooms.length===17&&S.types.length===5&&cnt['Superior Room']===8&&cnt['Superior Twin Beds Type B']===2&&cnt['Family Suite']===2,'17 rooms: '+JSON.stringify(cnt));
const fam=S.types.find(t=>t.name==='Family Suite'),famRooms=S.rooms.filter(x=>x.type===fam.id);
// bookings + conflict
r=await call('POST','/api/bookings',{room:famRooms[0].id,ci:D(1),co:D(3),guest:'Rebecca',source:'booking'},T);ok(r.j.ok&&r.j.total===300,'booking created, total 2 nights x $150 = '+r.j.total);const b1=r.j.id;
r=await call('POST','/api/bookings',{room:famRooms[0].id,ci:D(2),co:D(4),guest:'Overlap'},T);ok(r.s===409,'overlapping booking on same room rejected');
r=await call('POST','/api/bookings',{room:famRooms[0].id,ci:D(3),co:D(5),guest:'Back-to-back'},T);ok(r.j.ok,'check-in on the check-out day is allowed');
r=await call('POST','/api/bookings',{room:famRooms[1].id,ci:D(2),co:D(4),guest:'Other room'},T);ok(r.j.ok,'same dates in another room ok');
r=await call('PUT','/api/bookings/'+b1,{status:'cancelled'},T);ok(r.j.ok,'cancel booking');
r=await call('POST','/api/bookings',{room:famRooms[0].id,ci:D(1),co:D(2),guest:'Reuse'},T);ok(r.j.ok,'cancelled booking frees the room');
r=await call('POST','/api/bookings',{room:famRooms[0].id,ci:D(5),co:D(5),guest:'bad'},T);ok(r.s===400,'zero-night booking rejected');
// rates
r=await call('PUT','/api/rates',{type:fam.id,from:D(10),to:D(12),price:200},T);ok(r.j.ok,'special rate set');
r=await call('POST','/api/bookings',{room:famRooms[1].id,ci:D(9),co:D(12),guest:'Peak'},T);ok(r.j.total===150+200+200,'total uses special rate: '+r.j.total);
// public availability & booking
r=await call('GET','/api/public/a-j-kampot-boutique');ok(r.s===200&&r.j.types.length===5,'public property page');
r=await call('GET','/api/public/a-j-kampot-boutique/avail?ci='+D(2)+'&co='+D(4)+'&guests=2');const fa=r.j.types.find(t=>t.name==='Family Suite');ok(fa.free===0&&!fa.ok,'family suite sold out for D2-D4 (both rooms taken): free='+fa.free);
const tw=r.j.types.find(t=>t.name==='Superior Twin Beds Type B');ok(tw.free===2&&tw.total===150,'twin B free=2, 2 nights x 75');
r=await call('GET','/api/public/a-j-kampot-boutique/avail?ci=2020-01-01&co=2020-01-03');ok(r.s===400,'past dates rejected');
r=await call('POST','/api/public/a-j-kampot-boutique/book',{type:tw.id,ci:D(2),co:D(4),guests:2,name:'Web Guest',phone:'098111222'});ok(r.j.ok&&r.j.status==='pending'&&r.j.total===150,'direct booking request ok, pending');
r=await call('POST','/api/public/a-j-kampot-boutique/book',{type:tw.id,ci:D(2),co:D(4),guests:2,name:'G2',phone:'098111223'});ok(r.j.ok,'second twin B room booked');
r=await call('POST','/api/public/a-j-kampot-boutique/book',{type:tw.id,ci:D(2),co:D(4),guests:2,name:'G3',phone:'098111224'});ok(r.s===409&&r.j.error==='sold_out','third twin B booking: sold out (only 2 rooms)');
r=await call('POST','/api/public/a-j-kampot-boutique/book',{type:tw.id,ci:D(20),co:D(21),guests:9,name:'G',phone:'098111224'});ok(r.s===400,'too many guests rejected');
r=await call('POST','/api/public/a-j-kampot-boutique/book',{type:tw.id,ci:D(20),co:D(21),guests:2,name:'',phone:'1'});ok(r.s===400,'missing name/phone rejected');
// today / dashboard
r=await call('POST','/api/bookings',{room:S.rooms[0].id,ci:D(0),co:D(2),guest:'Arriving'},T);
r=await call('GET','/api/today',null,T);ok(r.j.arrivals.length===1&&r.j.pending.length===2&&r.j.rooms===17,'today: 1 arrival, 2 pending web requests, 17 rooms');
const arr=r.j.arrivals[0];r=await call('PUT','/api/bookings/'+arr.id,{status:'checked_in'},T);ok(r.j.ok,'check in');
r=await call('GET','/api/today',null,T);ok(r.j.inhouse.length===1&&r.j.occupied===1,'in-house 1, occupied 1');
// ical
r=await call('GET','/api/me',null,T);const secret=r.j.secret;r=await call('GET','/api/ical/'+secret+'/'+famRooms[0].id+'.ics');ok(r.s===200&&r.t.includes('BEGIN:VEVENT')&&!r.t.includes('Rebecca'),'iCal feed has events and no guest names');
r=await call('GET','/api/ical/wrong/'+famRooms[0].id+'.ics');ok(r.s===404,'iCal with wrong secret: 404');
// staff permissions
r=await call('POST','/api/users',{name:'Dara',login:'dara',code:'111111'},T);ok(r.j.ok,'owner adds staff');
r=await call('POST','/api/login',{login:'Dara',code:'111111'});const ST=r.j.token;ok(!!ST,'staff logs in');
r=await call('POST','/api/bookings',{room:S.rooms[5].id,ci:D(7),co:D(8),guest:'By staff'},ST);ok(r.j.ok,'staff can add booking');
r=await call('POST','/api/types',{name:'x',price:1},ST);ok(r.s===403,'staff cannot change room types');
r=await call('DELETE','/api/bookings/'+arr.id,null,ST);ok(r.s===403,'staff cannot delete bookings');
r=await call('GET','/api/state',null);ok(r.s===401,'no login: 401');
r=await call('PUT','/api/prop',{phone:'012 000 111',address:'Kampot'},T);ok(r.j.ok,'owner edits property info');

// ---- iCal import + report
{const real=globalThis.fetch,sup=S.types.find(t=>t.name==='Superior Room'),fam2=S.types.find(t=>t.name==='Family Suite');
const d1=D(30).replace(/-/g,''),d2=D(32).replace(/-/g,''),d3=D(40).replace(/-/g,''),d4=D(42).replace(/-/g,'');
let feedBody=(evs)=>'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'+evs.map(e=>'BEGIN:VEVENT\r\nUID:'+e[0]+'\r\nDTSTART;VALUE=DATE:'+e[1]+'\r\nDTEND;VALUE=DATE:'+e[2]+'\r\nSUMMARY:'+(e[3]||'CLOSED - Not available')+'\r\nEND:VEVENT\r\n').join('')+'END:VCALENDAR\r\n';
let cur=feedBody([['a1',d1,d2],['a2',d3,d4]]);globalThis.fetch=async(u)=>({ok:true,status:200,async text(){return cur}});
r=await call('POST','/api/feeds',{type:sup.id,url:'http://insecure.example/x.ics',name:'bad',source:'booking'},T);ok(r.s===400,'feed must be https');
r=await call('POST','/api/feeds',{type:sup.id,url:'https://localhost/x.ics',source:'booking'},T);ok(r.s===400,'feed cannot point to localhost');
r=await call('POST','/api/feeds',{type:sup.id,url:'https://ical.booking.com/v1/export?t=abc',name:'Booking Superior',source:'booking'},ST);ok(r.s===403,'staff cannot add feeds');
r=await call('POST','/api/feeds',{type:sup.id,url:'https://ical.booking.com/v1/export?t=abc',name:'Booking Superior',source:'booking'},T);ok(r.j.ok,'owner adds an iCal feed');const FID=r.j.id;
r=await call('POST','/api/icalsync',{id:FID},T);ok(r.j.results[0].added===2&&!r.j.results[0].error,'sync imports 2 bookings');
r=await call('GET','/api/state?from='+D(28)+'&days=20',null,T);ok(r.j.bookings.filter(b=>b.source==='booking').length===2,'imported bookings appear in calendar (source booking)');
r=await call('POST','/api/icalsync',{id:FID},T);ok(r.j.results[0].added===0&&r.j.results[0].updated===0,'second sync adds no duplicates');
cur=feedBody([['a1',d1,d3]]);r=await call('POST','/api/icalsync',{id:FID},T);ok(r.j.results[0].updated===1&&r.j.results[0].cancelled===1,'changed dates updated, removed event cancelled');
r=await call('GET','/api/feeds',null,T);ok(r.j.feeds[0].status==='ok'&&r.j.feeds[0].last>0,'feed shows last sync status');
r=await call('POST','/api/icalsync',{auto:true},T);ok(r.j.results.length===0,'auto sync skips feeds synced in the last 15 minutes');
globalThis.fetch=async()=>({ok:false,status:403,async text(){return''}});r=await call('POST','/api/icalsync',{id:FID},T);ok(r.j.results[0].error==='http 403','feed errors are reported, not thrown');
r=await call('GET','/api/feeds',null,T);ok(r.j.feeds[0].status==='error','feed status becomes error');
globalThis.fetch=async()=>({ok:true,status:200,async text(){return'<html>nope</html>'}});r=await call('POST','/api/icalsync',{id:FID},T);ok(/not an iCal/.test(r.j.results[0].error),'non-iCal response rejected');
// full house: Family Suite has 2 rooms, feed brings 3 overlapping events -> third is a conflict, nothing double-booked
const f2=(await call('POST','/api/feeds',{type:fam2.id,url:'https://example.com/f.ics',name:'Agoda Family',source:'agoda'},T)).j.id;
cur=feedBody([['f1',d1,d2],['f2',d1,d2],['f3',d1,d2]]);globalThis.fetch=async()=>({ok:true,status:200,async text(){return cur}});
r=await call('POST','/api/icalsync',{id:f2},T);ok(r.j.results[0].added===2&&r.j.results[0].conflicts.length===1,'third overlapping event reported as conflict, no double booking');
r=await call('GET','/api/feeds',null,T);const ff=r.j.feeds.find(x=>x.id===f2);ok(ff&&/no free room: .+\d{4}-\d\d-\d\d → \d{4}-\d\d-\d\d/.test(ff.err),'conflict warning names the event and its dates');
// feeds that issue a NEW uid on every export must not churn: same bookings, same rooms, no false "no free room"
const f3=(await call('POST','/api/feeds',{type:fam2.id,url:'https://example.com/g.ics',name:'Nobeds Family',source:'other'},T)).j.id;
cur=feedBody([['a1','20270610','20270612','Kilian'],['a2','20270610','20270612','Pierre']]);
r=await call('POST','/api/icalsync',{id:f3},T);ok(r.j.results[0].added===2&&r.j.results[0].conflicts.length===0,'fresh feed imports 2 events');
let st1=await call('GET','/api/state?from=2027-06-01&days=40',null,T);const roomOf=(st,g)=>(st.j.bookings.find(b=>b.guest===g)||{}).room;const k1=roomOf(st1,'Kilian'),p1=roomOf(st1,'Pierre');
cur=feedBody([['b1','20270610','20270612','Kilian'],['b2','20270610','20270612','Pierre']]);
r=await call('POST','/api/icalsync',{id:f3},T);ok(r.j.results[0].added===0&&r.j.results[0].cancelled===0&&r.j.results[0].conflicts.length===0,'new uids for the same events: nothing added, cancelled or reported as conflict');
st1=await call('GET','/api/state?from=2027-06-01&days=40',null,T);ok(roomOf(st1,'Kilian')===k1&&roomOf(st1,'Pierre')===p1&&st1.j.bookings.filter(b=>b.guest==='Kilian').length===1,'rooms stay put and no duplicate booking');
cur=feedBody([['b1','20270610','20270612','Kilian']]);
r=await call('POST','/api/icalsync',{id:f3},T);ok(r.j.results[0].cancelled===1,'event that really disappeared is cancelled');
// two rooms, first-fit leaves a gap: A[1,3) B[5,7) C[2,4) are placed, then D[3,6) only fits if one imported booking is moved to the other room
const f4=(await call('POST','/api/feeds',{type:fam2.id,url:'https://example.com/h.ics',name:'Pack',source:'other'},T)).j.id;
cur=feedBody([['p1','20270801','20270803','A'],['p2','20270805','20270807','B'],['p3','20270802','20270804','C']]);
r=await call('POST','/api/icalsync',{id:f4},T);ok(r.j.results[0].added===3&&r.j.results[0].conflicts.length===0,'three events fit in two rooms');
cur=feedBody([['p1','20270801','20270803','A'],['p2','20270805','20270807','B'],['p3','20270802','20270804','C'],['p4','20270803','20270806','D']]);
r=await call('POST','/api/icalsync',{id:f4},T);ok(r.j.results[0].added===1&&r.j.results[0].conflicts.length===0,'fourth event placed by moving one imported booking to the other room');
let sp=await call('GET','/api/state?from=2027-07-25&days=20',null,T);const pk=sp.j.bookings.filter(b=>['A','B','C','D'].includes(b.guest));const clash=pk.some((x,i)=>pk.some((y,j)=>i<j&&x.room===y.room&&x.ci<y.co&&y.ci<x.co));ok(pk.length===4&&!clash,'no two bookings share a room on the same night');
r=await call('DELETE','/api/feeds/'+f4,null,T);
r=await call('DELETE','/api/feeds/'+f3,null,T);
r=await call('DELETE','/api/feeds/'+f2,null,T);ok(r.j.ok,'owner removes a feed');
globalThis.fetch=real;
r=await call('GET','/api/report',null,ST);ok(r.s===403,'staff cannot see reports');
r=await call('GET','/api/report?from='+D(0)+'&to='+D(60),null,T);ok(r.s===200&&r.j.rooms===17&&r.j.series.length===61&&r.j.nights>0&&r.j.occupancy>0&&Array.isArray(r.j.sources),'report returns occupancy, nights, revenue by source');
ok(r.j.sources.some(x=>x.source==='booking'),'report lists the Booking.com source');
r=await call('GET','/api/report',null,T);ok(r.s===200&&r.j.days>=28,'report defaults to the current month')}

// ---- photos + report extras
{const fam=S.types.find(t=>t.name==='Family Suite'),img='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBD';
let r=await call('POST','/api/photos',{type:fam.id,data:img},T);ok(r.j.ok,'owner uploads a room photo');const pid1=r.j.id;
r=await call('POST','/api/photos',{type:fam.id,data:img},ST);ok(r.s===403,'staff cannot upload photos');
r=await call('POST','/api/photos',{type:fam.id,data:'data:text/html;base64,AAAA'},T);ok(r.s===400,'non-jpeg rejected');
r=await call('POST','/api/photos',{type:fam.id,data:'data:image/jpeg;base64,'+'A'.repeat(360000)},T);ok(r.s===400,'oversized photo rejected');
r=await call('POST','/api/photos',{type:'nope',data:img},T);ok(r.s===400,'unknown room type rejected');
for(let i=0;i<4;i++)await call('POST','/api/photos',{type:fam.id,data:img},T);
r=await call('POST','/api/photos',{type:fam.id,data:img},T);ok(r.s===409&&r.j.error==='photo_limit','max 5 photos per room type');
r=await call('POST','/api/photos',{type:'hero',data:img},T);const h1=r.j.id;r=await call('POST','/api/photos',{type:'hero',data:img},T);const h2=r.j.id;
r=await call('GET','/api/public/a-j-kampot-boutique');ok(r.j.hero===h2&&r.j.types.find(t=>t.id===fam.id).photos.length===5,'public page lists hero (replaced) and 5 room photos');
const pr=await onRequest({request:new Request('http://x/api/public/a-j-kampot-boutique/photo/'+pid1),env:{DB},waitUntil(){}});ok(pr.status===200&&pr.headers.get('content-type')==='image/jpeg','public photo served as jpeg');
r=await call('GET','/api/public/a-j-kampot-boutique/photo/'+h1);ok(r.s===404,'replaced hero removed');
r=await call('DELETE','/api/photos/'+pid1,null,T);ok(r.j.ok,'owner deletes a photo');
r=await call('GET','/api/report?from='+D(0)+'&to='+D(60),null,T);ok(Array.isArray(r.j.types)&&r.j.types.length>0&&r.j.months.length===12&&r.j.types[0].occupancy>=0,'report has room-type ranking and 12 months');
ok(r.j.months.some(m=>Object.keys(m.src).length>0),'12-month channel data has bookings')}

// ---- guest country
{let r=await call('GET','/api/state?days=7',null,T);const rm=r.j.rooms[10];
r=await call('POST','/api/bookings',{room:rm.id,ci:D(5),co:D(7),guest:'Pierre',source:'booking',country:'fr'},T);ok(r.j.ok,'booking with country saved');const bid=r.j.id;
r=await call('GET','/api/state?from='+D(0)+'&days=14',null,T);ok(r.j.bookings.find(b=>b.id===bid).country==='FR','country returned upper-case in state');
r=await call('PUT','/api/bookings/'+bid,{country:'not valid'},T);ok(r.j.ok,'invalid country ignored, not an error');
r=await call('GET','/api/report?from='+D(0)+'&to='+D(30),null,T);ok(r.j.countries.some(x=>x.c==='FR'&&x.nights===2)&&r.j.countries.every(x=>x.pct>=0),'report lists France with 2 nights');
const rt=S.types[0];r=await call('POST','/api/public/a-j-kampot-boutique/book',{type:rt.id,ci:D(20),co:D(21),guests:1,name:'AU Guest',phone:'0412345678',country:'AU'});ok(r.j.ok,'public booking with country');
r=await call('GET','/api/state?from='+D(15)+'&days=14',null,T);const au=r.j.bookings.find(b=>b.guest==='AU Guest');ok(au&&au.country==='AU','web booking stores country');await call('PUT','/api/bookings/'+au.id,{status:'confirmed'},T);
r=await call('GET','/api/report?from='+D(0)+'&to='+D(30),null,T);ok(r.j.countries.some(x=>x.c==='AU'),'report lists Australia once confirmed');
r=await call('PUT','/api/prop',{closed:true},T);ok(r.j.ok!==false,'owner closes online booking');
r=await call('GET','/api/public/a-j-kampot-boutique');ok(r.j.prop.info.closed==='1','public page reports closed');
r=await call('GET','/api/public/a-j-kampot-boutique/avail?ci='+D(2)+'&co='+D(4)+'&guests=2');ok(r.s===403&&r.j.error==='closed','availability refused while closed');
r=await call('POST','/api/public/a-j-kampot-boutique/book',{type:rt.id,ci:D(25),co:D(26),guests:1,name:'Late',phone:'0412345679'});ok(r.s===403,'booking refused while closed');
r=await call('PUT','/api/prop',{closed:false},T);r=await call('GET','/api/public/a-j-kampot-boutique/avail?ci='+D(2)+'&co='+D(4)+'&guests=2');ok(r.s===200,'reopened online booking works');}
console.log(process.exitCode?'SOME FAILED':'ALL PASSED');
