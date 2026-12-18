import {onRequest} from '../functions/api/[[path]].js';
const ok=(c,m)=>{console.log(c?'PASS':'FAIL',m);if(!c)process.exitCode=1};
const calls=[];const AI={async run(model,input){calls.push([model,input]);if(model.includes('whisper'))return{text:'  hello world '};if(input.messages)return{response:' សួស្តី (chat) '};return{translated_text:'សួស្តី'}}};
const call=async(path,{method='POST',body,code='secret',env={AI,ACCESS_CODE:'secret'},ip='1.1.1.1',json}={})=>{const h={'cf-connecting-ip':ip};if(code!==null)h['x-code']=code;if(json){h['content-type']='application/json'}
 const r=await onRequest({request:new Request('http://x/api/'+path,{method,headers:h,body:json?JSON.stringify(json):body}),env});return{s:r.status,j:await r.json()}};
let r=await call('ping',{method:'GET'});ok(r.s===200&&r.j.ai===true&&r.j.locked===false,'ping reports the AI binding and that a code is set');
r=await call('translate',{json:{text:'hi',from:'en',to:'km'},env:{AI}});ok(r.s===503&&r.j.error==='not_configured','refuses everything when no ACCESS_CODE is configured');
r=await call('translate',{json:{text:'hi',from:'en',to:'km'},code:'wrong'});ok(r.s===401,'wrong code rejected');
r=await call('translate',{json:{text:'hi',from:'en',to:'km'},code:null});ok(r.s===401,'missing code rejected');
r=await call('translate',{json:{text:'hi',from:'en',to:'km'}});ok(r.s===200&&r.j.text==='សួស្តី','translate en->km works');
ok(calls.at(-1)[0]==='@cf/meta/m2m100-1.2b'&&calls.at(-1)[1].source_lang==='en'&&calls.at(-1)[1].target_lang==='km','uses m2m100 with the right language codes');
r=await call('translate',{json:{text:'hi',from:'en',to:'en'}});ok(r.s===400,'same source and target rejected');
r=await call('translate',{json:{text:'hi',from:'xx',to:'en'}});ok(r.s===400,'unknown language rejected (only km/en)');
r=await call('translate',{json:{text:'   ',from:'en',to:'km'}});ok(r.s===400,'empty text rejected');
await call('translate',{json:{text:Array.from({length:700},(_,i)=>'w'+i).join(' '),from:'en',to:'km'}});ok(calls.at(-1)[1].text.length>=1990&&calls.at(-1)[1].text.length<=2000,'text cut at 2000 characters');
const wav=new Uint8Array([82,73,70,70,1,2,3,4]);
r=await call('stt',{body:wav});ok(r.s===200&&r.j.text==='hello world','stt returns trimmed text');ok(calls.at(-1)[0]==='@cf/openai/whisper'&&Array.isArray(calls.at(-1)[1].audio)&&calls.at(-1)[1].audio.length===8,'whisper gets the audio bytes');
r=await call('stt',{body:new Uint8Array(0)});ok(r.s===400,'empty audio rejected');
r=await call('stt',{body:new Uint8Array(7*1024*1024)});ok(r.s===413,'audio over 6 MB rejected');
r=await call('stt',{body:wav,env:{ACCESS_CODE:'secret'}});ok(r.s===503&&r.j.error==='no_ai','clear error when the AI binding is missing');
let last;for(let i=0;i<62;i++)last=await call('translate',{json:{text:'hi',from:'en',to:'km'},ip:'9.9.9.9'});ok(last.s===429,'too many requests from one address are slowed down');
r=await call('translate',{method:'GET'});ok(r.s===404,'GET is not allowed on data routes');
const boom={async run(){throw new Error('model down')}};r=await call('translate',{json:{text:'hi',from:'en',to:'km'},env:{AI:boom,ACCESS_CODE:'secret'},ip:'3.3.3.3'});ok(r.s===500&&r.j.error==='server','model failure becomes a clean 500');

// public mode: translate without a code, voice stays locked, daily cap
const pub={AI,PUBLIC:'1'};
r=await call('ping',{method:'GET',env:pub});ok(r.j.public===true&&r.j.locked===false,'public mode is reported by ping');
r=await call('translate',{json:{text:'hi',from:'en',to:'th'},env:pub,code:null,ip:'5.5.5.5'});ok(r.s===200,'public mode translates without a code (many languages)');
ok(calls.at(-1)[1].target_lang==='th','Thai code is passed to the model');
r=await call('stt',{body:new Uint8Array([1,2,3]),env:pub,code:null,ip:'5.5.5.5'});ok(r.s===401,'voice (speech-to-text) stays locked in public mode');
let lim;for(let i=0;i<62;i++)lim=await call('translate',{json:{text:'hi',from:'en',to:'km'},env:pub,code:null,ip:'6.6.6.6'});ok(lim.s===429,'public mode has a daily cap per address');

// engines + sentence splitting
r=await call('translate',{json:{text:'One. Two! Three?',from:'en',to:'km'},ip:'7.7.7.7'});const m2mCalls=calls.filter(c=>c[0].includes('m2m100')).length;ok(r.s===200&&r.j.text==='សួស្តី សួស្តី សួស្តី','m2m translates sentence by sentence and joins');
r=await call('translate',{json:{text:'Good morning',from:'en',to:'km',engine:'gemma'},ip:'7.7.7.7'});ok(r.s===200&&r.j.text==='សួស្តី (chat)'&&calls.at(-1)[0].includes('gemma'),'gemma engine uses the chat model and trims');
ok(/Khmer/.test(calls.at(-1)[1].messages[0].content)&&calls.at(-1)[1].messages[1].content==='Good morning','chat prompt names the target language and sends only the text as user message');
r=await call('translate',{json:{text:'Hi',from:'en',to:'km',engine:'evil'},ip:'7.7.7.7'});ok(r.s===200&&calls.at(-1)[0].includes('m2m100'),'unknown engine falls back to m2m');
r=await call('translate',{json:{text:'Hi',from:'en',to:'km',engine:'llama'},env:{AI:{async run(m,i){if(i.messages)throw new Error('no model');return{translated_text:'ok-m2m'}}},ACCESS_CODE:'secret'},ip:'8.8.8.8'});ok(r.s===200&&r.j.text==='ok-m2m'&&r.j.engine==='m2m','chat engine failure falls back to m2m');
ok(r.j.why&&/no model/.test(r.j.why),'fallback reports why the chat engine failed');

// Claude engine (global fetch mocked)
const realFetch=globalThis.fetch;let fcalls=[];
globalThis.fetch=async(u,o)=>{fcalls.push([u,o]);return{ok:true,status:200,async json(){return{content:[{type:'text',text:' ស្អែក '}]}}}};
r=await call('translate',{json:{text:'Call me tomorrow',from:'en',to:'km',engine:'claude'},env:{AI,PUBLIC:'1',ANTHROPIC_API_KEY:'k'},code:null,ip:'10.0.0.1'});
ok(r.s===200&&r.j.text==='ស្អែក'&&r.j.engine==='claude','claude engine returns trimmed text');
const cb=JSON.parse(fcalls.at(-1)[1].body);ok(fcalls.at(-1)[0]==='https://api.anthropic.com/v1/messages'&&fcalls.at(-1)[1].headers['x-api-key']==='k'&&cb.messages[0].content==='Call me tomorrow'&&/Khmer/.test(cb.system),'claude request is well formed, text only in user message');
fcalls=[];r=await call('translate',{json:{text:'Hi',from:'en',to:'km',engine:'claude'},env:{AI,PUBLIC:'1'},code:null,ip:'10.0.0.2'});ok(r.s===200&&r.j.engine==='m2m'&&fcalls.length===0,'no key: claude engine is skipped, m2m is used');
globalThis.fetch=async()=>({ok:false,status:401,async json(){return{}}});
r=await call('translate',{json:{text:'Hi',from:'en',to:'km',engine:'claude'},env:{AI,PUBLIC:'1',ANTHROPIC_API_KEY:'bad'},code:null,ip:'10.0.0.3'});ok(r.s===200&&r.j.engine==='m2m'&&/claude 401/.test(r.j.why),'claude failure falls back to m2m and says why');
{let last;for(let i=0;i<10;i++){fcalls=[];last=await call('translate',{json:{text:'Hi',from:'en',to:'km',engine:'claude'},env:{AI,PUBLIC:'1',ANTHROPIC_API_KEY:'k'},code:null,ip:'10.9.9.9'})}
ok(last.s===200&&last.j.engine==='llama'&&fcalls.length===0,'visitors get only a few Claude translations a day, then the free engine')}
r=await call('ping',{method:'GET',env:{AI,PUBLIC:'1',ACCESS_CODE:'sekret-123'},code:'sekret-123'});ok(r.j.owner===true&&r.j.hasCode===true&&!JSON.stringify(r.j).includes('sekret'),'ping confirms the owner code without leaking it');
r=await call('ping',{method:'GET',env:{AI,PUBLIC:'1',ACCESS_CODE:'sekret-123'},code:'nope'});ok(r.j.owner===false&&r.j.hasCode===true,'ping rejects a wrong owner code');
r=await call('ping',{method:'GET',env:{AI,PUBLIC:'1'},code:'anything'});ok(r.j.owner===false&&r.j.hasCode===false,'ping says no ACCESS_CODE is set');
{calls.length=0;const junk='Great. 4-'+'5-'.repeat(300)+' end';r=await call('translate',{json:{text:junk,from:'en',to:'km'}});const sent=calls.at(-1)[1].text;ok(r.s===200&&sent.length<40&&!/(5-){3}/.test(sent),'repeated noise from speech-to-text is collapsed before translating')}
{const env={AI,ACCESS_CODE:'secret',AZURE_SPEECH_KEY:'azkey-xyz',AZURE_SPEECH_REGION:'southeastasia'};fcalls=[];
globalThis.fetch=async(u,o)=>{fcalls.push([u,o]);return{ok:true,status:200,async arrayBuffer(){return new Uint8Array([1,2,3]).buffer}}};
const h={'cf-connecting-ip':'7.7.7.7','x-code':'secret','content-type':'application/json'};
let rr=await onRequest({request:new Request('http://x/api/tts',{method:'POST',headers:h,body:JSON.stringify({text:'សួស្តី <b> & ok'})}),env});
ok(rr.status===200&&rr.headers.get('content-type')==='audio/mpeg'&&(await rr.arrayBuffer()).byteLength===3,'tts returns mp3 audio for the owner');
ok(fcalls[0][0]==='https://southeastasia.tts.speech.microsoft.com/cognitiveservices/v1'&&fcalls[0][1].headers['Ocp-Apim-Subscription-Key']==='azkey-xyz'&&/km-KH-SreymomNeural/.test(fcalls[0][1].body)&&/&lt;b&gt; &amp; ok/.test(fcalls[0][1].body),'tts request to Azure is well formed and escapes the text');
rr=await onRequest({request:new Request('http://x/api/tts',{method:'POST',headers:{...h,'x-code':'nope'},body:'{"text":"a"}'}),env});ok(rr.status===401,'tts is owner-only');
rr=await onRequest({request:new Request('http://x/api/tts',{method:'POST',headers:h,body:'{"text":"a"}'}),env:{AI,ACCESS_CODE:'secret'}});ok(rr.status===503,'tts says not configured without the Azure key');
r=await call('ping',{method:'GET',env});ok(r.j.tts===true&&!JSON.stringify(r.j).includes('azkey'),'ping reports tts without leaking the key')}
r=await call('ping',{method:'GET',env:{AI,PUBLIC:'1',ANTHROPIC_API_KEY:'k'}});ok(r.j.claude===true,'ping tells the page that Claude is available');
r=await call('ping',{method:'GET',env:{AI,PUBLIC:'1',ANTHROPIC_API_KEY:'SECRETKEY123',ACCESS_CODE:'CODE456'}});ok(!JSON.stringify(r.j).includes('SECRETKEY123')&&!JSON.stringify(r.j).includes('CODE456'),'ping never leaks the key or code');
globalThis.fetch=realFetch;

// staff access: separate code + owner-approved devices (KV binding DEV)
{const store=new Map();const DEV={async get(k){return store.get(k)??null},async put(k,v){store.set(k,v)},async delete(k){store.delete(k)},async list({prefix}){return{keys:[...store.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name}))}}};
const env={AI,ACCESS_CODE:'owner-code',STAFF_CODE:'staff-code',DEV,STAFF_MAX:'2'};
const D1='a'.repeat(32),D2='b'.repeat(32),D3='c'.repeat(32);
const st=async(path,id,body,code='staff-code',method='POST')=>{const h={'cf-connecting-ip':'2.2.2.2','x-code':code,'x-dev':id,'content-type':'application/json'};const rr=await onRequest({request:new Request('http://x/api/'+path,{method,headers:h,body:method==='POST'?JSON.stringify(body||{}):undefined}),env});return{s:rr.status,j:await rr.json().catch(()=>({}))}};
const ow=(b)=>call('devices',{json:b,env,code:'owner-code'});
let q=await st('ping',D1,null,'staff-code','GET');ok(q.j.staff===true&&q.j.device==='new'&&q.j.owner===false,'ping: staff code recognised, device is new');
q=await st('translate',D1,{text:'hi',from:'en',to:'km'});ok(q.s===403&&q.j.error==='device_new','unregistered device cannot translate');
q=await st('register',D1);ok(q.s===200&&q.j.status==='pending','new device registers as pending');
q=await st('translate',D1,{text:'hi',from:'en',to:'km'});ok(q.s===403&&q.j.error==='device_pending','pending device cannot translate');
let l=await ow({action:'list'});ok(l.s===200&&l.j.devices.length===1&&l.j.devices[0].s==='pending'&&l.j.max===2,'owner sees the pending device');
l=await call('devices',{json:{action:'list'},env,code:'staff-code'});ok(l.s>=400&&!l.j.devices,'staff code cannot manage devices');
l=await call('devices',{json:{action:'approve',id:D1},env,code:'staff-code'});ok(l.s>=400,'staff cannot approve itself');
l=await ow({action:'approve',id:D1});ok(l.s===200,'owner approves the device');
q=await st('translate',D1,{text:'hi',from:'en',to:'km',engine:'claude'});ok(q.s===200&&q.j.text&&!/claude/.test(q.j.engine||''),'approved device translates (Claude engine not allowed for staff)');
q=await st('stt',D1,null);ok(q.s!==401&&q.s!==403,'approved device may use speech-to-text');
q=await st('devices',D1,{action:'list'});ok(q.s===401,'approved staff device still cannot use owner routes');
await st('register',D2);await st('register',D3);
l=await ow({action:'approve',id:D2});ok(l.s===200,'second device approved');
l=await ow({action:'approve',id:D3});ok(l.s===409&&l.j.error==='max_devices','third device refused: limit reached');
q=await st('translate',D3,{text:'hi',from:'en',to:'km'});ok(q.s===403,'refused device stays blocked');
l=await ow({action:'remove',id:D1});ok(l.s===200,'owner removes a device');
q=await st('translate',D1,{text:'hi',from:'en',to:'km'});ok(q.s===403,'removed device is blocked again');
q=await st('translate',D2,{text:'hi',from:'en',to:'km'},'wrong-code');ok(q.s===401,'wrong staff code rejected');
q=await st('translate',D2,{text:'hi',from:'en',to:'km'});ok(q.s===200,'device approved and code right works');
q=await st('translate','zz',{text:'hi',from:'en',to:'km'});ok(q.s===400,'malformed device id rejected');
l=await call('translate',{json:{text:'hi',from:'en',to:'km'},env:{AI,ACCESS_CODE:'owner-code',STAFF_CODE:'staff-code'},code:'staff-code'});ok(l.s===503&&l.j.error==='no_kv','staff access reports missing KV binding');
l=await call('translate',{json:{text:'hi',from:'en',to:'km'},env,code:'owner-code'});ok(l.s===200,'owner needs no device approval');
r=await call('ping',{method:'GET',env});ok(!JSON.stringify(r.j).includes('staff-code')&&!JSON.stringify(r.j).includes('owner-code'),'ping leaks no codes')}

{const store=new Map(),DEV={async get(k){return store.get(k)??null},async put(k,v){store.set(k,v)},async delete(k){store.delete(k)},async list(){return{keys:[]}}};
const id='d'.repeat(32);store.set('d:'+id,JSON.stringify({s:'ok',t:1}));const real=globalThis.fetch;let used=0;
globalThis.fetch=async(u)=>{if(String(u).includes('anthropic')){used++;return{ok:true,status:200,async json(){return{content:[{text:'ok-claude'}]}}}}return real(u)};
const env={AI,ACCESS_CODE:'o',STAFF_CODE:'s',DEV,ANTHROPIC_API_KEY:'k'};let out;
for(let i=0;i<5;i++){const rr=await onRequest({request:new Request('http://x/api/translate',{method:'POST',headers:{'cf-connecting-ip':'4.4.4.4','x-code':'s','x-dev':id,'content-type':'application/json'},body:JSON.stringify({text:'hi',from:'en',to:'km'})}),env});out=await rr.json()}
ok(out.text==='ok-claude'&&used===5,'staff devices get Claude quality every time (not limited to 3/day like visitors)');globalThis.fetch=real}
