const {chromium}=require('/opt/node22/lib/node_modules/playwright');const U='http://localhost:8802/',OUT='/tmp/claude-0/s/902349623806/scratchpad/stay/';
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});const ok=(c,m)=>{console.log(c?'PASS':'FAIL',m);if(!c)process.exitCode=1};const errs=[];
const c=await b.newContext({viewport:{width:1280,height:850},deviceScaleFactor:1});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto(U);await p.waitForSelector('#lb');
await p.fill('#ln','Owner');await p.fill('#lu','012345678');await p.fill('#lc','secret1');await p.click('#lb');await p.waitForSelector('.stats');
ok(/17/.test(await p.locator('.stats').innerText()),'today dashboard shows 17 rooms');
await p.click('nav [data-t=cal]');await p.waitForSelector('.cal .bar,.cal .cell');
ok(await p.locator('.cell').count()===17*14,'calendar grid 17 rooms x 14 days = '+await p.locator('.cell').count());
// create booking by clicking a cell (room SR1, day 5)
const cell=p.locator('.cell').nth(5),d5=await cell.getAttribute('data-d');await cell.click();await p.waitForSelector('#bg');await p.fill('#bg','Rebecca H');await p.fill('#bp','099123456');await p.selectOption('#bs','booking');await p.click('#bsv');await p.waitForTimeout(500);
ok(await p.locator('.bar').count()===1,'booking bar appears in calendar');
// overlap on same room (first room is default in New booking)
await p.click('#nw');await p.waitForSelector('#bg');await p.fill('#bg','Clash');await p.fill('#bi',d5);await p.fill('#bo',d5.slice(0,8)+String(+d5.slice(8)+1).padStart(2,'0'));await p.click('#bsv');await p.waitForTimeout(400);
ok(/already booked/.test(await p.locator('#be').innerText()),'double booking blocked with message');await p.click('#bx');
const c2=p.locator('.cell').nth(14*9+2);await c2.click();await p.fill('#bg','Van Der Aar');await p.selectOption('#bs','agoda');await p.fill('#bpd','20');await p.click('#bsv');await p.waitForTimeout(500);
await p.screenshot({path:OUT+'admin-calendar.png'});
// public booking
const g=await c.newPage();g.on('pageerror',e=>errs.push(e.message));await g.setViewportSize({width:430,height:900});
await g.goto(U+'book?h=a-j-kampot-boutique');await g.waitForSelector('#go');await g.click('#go');await g.waitForSelector('[data-b]');
ok(await g.locator('[data-b]').count()===5,'public page lists 5 room types');
await g.screenshot({path:OUT+'book-search.png',fullPage:true});
await g.locator('[data-b]').nth(4).click();await g.fill('#n','Web Guest');await g.fill('#p','098111222');await g.click('#sd');await g.waitForSelector('.ok');
ok(/Request sent/.test(await g.locator('#res').innerText()),'direct booking request sent');
await p.click('nav [data-t=today]');await p.waitForTimeout(600);
ok(/Web Guest/.test(await p.locator('#m').innerText()),'request appears under Web requests in admin');
await p.screenshot({path:OUT+'admin-today.png'});
await p.click('[data-a=confirm]');await p.waitForTimeout(500);
await p.click('nav [data-t=set]');await p.waitForTimeout(700);ok(/iCal/i.test(await p.locator('#m').innerText()),'settings page shows iCal links');
await p.screenshot({path:OUT+'admin-settings.png'});
// Khmer + mobile
const mo=await c.newPage();await mo.setViewportSize({width:390,height:844});await mo.goto(U);await mo.waitForSelector('.stats');await mo.click('#lg');await mo.click('nav [data-t=cal]');await mo.waitForTimeout(500);await mo.screenshot({path:OUT+'admin-mobile-km.png'});
ok(errs.length===0,'no page errors '+errs.join('|'));await b.close()})();
