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
console.log(process.exitCode?'SOME FAILED':'ALL PASSED');
