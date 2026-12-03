// Two "devices" (two browser contexts) share one account: PDF + notes sync both ways.  node tests/nb_sync_e2e.js
const {chromium}=require('playwright');const {spawn}=require('child_process');const path=require('path');
const ok=(c,m)=>{console.log(c?'PASS':'FAIL',m);if(!c)process.exitCode=1};
(async()=>{
const srv=spawn('node',[path.join(__dirname,'server_nb.mjs')],{stdio:'ignore'});await new Promise(r=>setTimeout(r,1500));
const b=await chromium.launch();const U='http://localhost:8801/index.html';const errs=[];
const dev=async()=>{const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.addInitScript(()=>localStorage.setItem('fl_lang','en'));await p.goto(U);await p.waitForTimeout(500);return p};
const A=await dev(),B=await dev();
// device A: make a book with a PDF + a note
await A.click('#hNew');await A.setInputFiles('#fPdf',process.env.PDF||path.join(__dirname,'../../../tmp/sample.pdf'));await A.fill('#dName','Shared case');await A.click('#dOk');await A.waitForTimeout(1500);
await A.click('#tabNote');await A.fill('#note','note from A');await A.waitForTimeout(900);await A.click('#back');await A.waitForTimeout(500);
// sign up on A
await A.click('#bnav [data-v=set]');await A.fill('#accId','sok@example.com');await A.fill('#accPw','secret12');await A.click('#accUp');await A.waitForTimeout(3500);
ok(await A.evaluate(()=>!!FL.tok),'A is signed in');
// device B: sign in, should get the book with its pdf and note
await B.click('#bnav [data-v=set]');await B.fill('#accId','SOK@example.com');await B.fill('#accPw','secret12');await B.click('#accIn');await B.waitForTimeout(3500);
await B.click('#bnav [data-v=lib]');await B.waitForTimeout(500);
ok(await B.locator('.book').count()===1&&(await B.textContent('.book')).includes('Shared case'),'B received the book');
await B.click('.book');await B.waitForTimeout(1800);
ok(await B.evaluate(()=>FL.cur&&FL.cur.numPages)===3&&await B.evaluate(()=>!!document.querySelector('#view canvas')),'B has the PDF and shows page 1');
await B.click('#tabNote');ok((await B.inputValue('#note'))==='note from A','B sees the note written on A');
// B edits the note, A picks it up
await B.fill('#note','edited on B');await B.waitForTimeout(900);await B.click('#back');await B.waitForTimeout(300);await B.evaluate(()=>FL.syncAll(true));await B.waitForTimeout(2500);
await A.evaluate(()=>FL.syncAll(true));await A.waitForTimeout(2500);
await A.click('#bnav [data-v=notes]');await A.waitForTimeout(400);
ok((await A.textContent('#nlist')).includes('edited on B'),'A sees the note edited on B');
// delete on A -> disappears on B
await A.click('#bnav [data-v=lib]');await A.waitForTimeout(300);A.once('dialog',d=>d.accept());await A.click('.book .del');await A.waitForTimeout(500);
await A.evaluate(()=>FL.syncAll(true));await A.waitForTimeout(2000);await B.evaluate(()=>FL.syncAll(true));await B.waitForTimeout(2000);
await B.click('#bnav [data-v=lib]');await B.waitForTimeout(300);ok(await B.locator('.book').count()===0,'delete on A removed it on B');
// sign out
await B.click('#bnav [data-v=set]');await B.waitForTimeout(300);await B.click('#accOut');await B.waitForTimeout(500);ok(await B.evaluate(()=>!FL.tok),'sign out works');
await A.screenshot({path:process.env.SHOT||'/tmp/nb_acc.png'});
console.log('errors',errs);await b.close();srv.kill();})();
