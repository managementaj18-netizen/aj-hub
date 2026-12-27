/* rules.js v2 */
/* =====================================================================
   📜 HOTEL WORK RULES (ច្បាប់ការងារ និងបំរាម) — A&J Kampot Hub
   Replaces the separate page aj-form.netlify.app.
   - Boss page:  tab "📜 ច្បាប់ការងារ" inside #boss → add / edit / move / delete each numbered rule,
                 print, and see which staff have signed (and on which version)
   - Staff page: #f/rules → read, tick, sign → goes to the boss
   Rules live in the saved config the tablets already load: cfg.work.rules = {at, list:[…]}.
   Until the boss changes something, the built-in rules below are used: the original 25, minus the old
   holiday x2 rule, with the late rule and the four leave / damage rules taken from pmsuite (Dec 2026).
   A signature is stored as an ordinary {type:'msgack', msgId:'rules'} record, a type the server already
   accepts, together with the full text that was signed, so later edits never change a signed copy.
   ===================================================================== */
(function(){
'use strict';
const AC=()=>window.ajCfg;
const RID='rules', MAX_RULE=1500, MAX_CFG=45000;
const TITLE='ច្បាប់ការងារនិងបំរាមក្នុងសណ្ឋាគារ';
const AGREE='ខ្ញុំបានអាន និងយល់ច្បាស់នូវច្បាប់ការងារ និងបំរាមក្នុងសណ្ឋាគារខាងលើទាំងអស់ ហើយព្រមអនុវត្ត និងទទួលខុសត្រូវតាមខ្លឹមសារដែលបានកំណត់។';
const DEF_RULES=[
'សូមបុគ្គលិកទាំងអស់គ្នាគោរពពេលវេលាដែលក្រុមហ៊ុនដាក់អោយបុគ្គលិកនីមួយៗដោយផ្នែក (ម៉ោងចូលម៉ោងចេញ, វេនព្រឹក, វេនថ្ងៃ, វេនយប់)',
'ហាមយកប្រើប្រាស់របស់របបក្នុងសណ្ធាគារធ្វើជាកម្មសិទ្ធិផ្ទាល់ខ្លួន',
'ហាមយករបស់ខុសច្បាប់ចូលក្នុងសណ្ធាគារ',
'ហាមប្រើប្រាស់គ្រឿងស្រវឹង នៅក្នុងម៉ោងការងារឬក៏មុនម៉ោងចូលការងារ',
'សម្រាប់ថ្ងៃឈប់សម្រាក បុគ្គលិកទាំងអស់គ្នាមានសិទ្ធិឈប់សម្រាប់តែថ្ងៃរបស់ខ្លួនទេ (Day off)',
'ហាមប្រើប្រាស់ជណ្តើរយន្ត (ដោយមិនមានជញ្ជូនអីវ៉ាន់ធំនិងធ្ងន់ៗ)',
'បើសិនមានបញ្ហាណាមួយកើតឡើងក្នុងសណ្ធាគារ ត្រូវផ្តល់ពត៌មានដល់ថ្នាក់ដឹកនាំភ្លាមៗ',
'មិនត្រូវខ្ចិលច្រអូសក្នុងម៉ោងការងារ',
'ស្វាគមន៏ភ្ញៀវដោយមានភាពរះទាក់ មានស្នាមញញឹម និងការគោរពទៅលើភ្ញៀវ',
'ហាមប្រើប្រាស់គ្រឿងញៀន',
'បន្ទប់ទឹកត្រូវសម្អាតរាល់ថ្ងៃ វេនព្រឹកសំអាតព្រឹក, វេនថ្ងៃសំអាតថ្ងៃ, វេនយប់សំអាតយប់ និងត្រូវជួយគ្នាសំអាតថែរក្សាអនាម័យទាំងអស់គ្នា (ចេញ-ចូលត្រូវដោះស្បែកជើង)',
'ហាមផ្សាព្វផ្សាយឬថតរូបពត៍មានផ្ទៃក្នុងរបស់ប៊ូទិកទៅខាងក្រៅ',
'បើសិនមានខាងក្រសួងណាមួយចុះមកសួរពត៍មានផ្ទៃក្នុងប៊ូទិក យើងមិនត្រូវផ្តល់ពត៍មានអោយឡើយ គឺត្រូវសុំលេខទូរស័ព្ទគាត់ឬផ្តល់លេខខាងរដ្ធបាលអោយវិញ ជៀសវាងកុំអោយមានបញ្ហា',
'ក្នុងករណីបុគ្គលិកឈប់ធ្វើការភ្លាមៗដោយមិនបានប្រាប់ថ្នាក់លើអោយដឹងមុន គឺប្រាក់ខែមិនបើកអោយជាដាច់ខាត',
'ក្នុងករណីបុគ្គលិកចង់ខ្ចីលុយក្រុមហ៊ុន ត្រូវផ្តល់ដំណឹងមុនមួយថ្ងៃ ហើយសម្រេចចិត្តថាតើអោយខាងក្រុមហ៊ុនត្រូវប្រាក់ខែកាត់ប្រាក់ថ្មីតែម្តងឬត្រូវកាត់ប្រាក់ប៉ុន្មានខែ',
'សម្រាប់ថ្ងៃមិនអាចឈប់សម្រាកបានគឺថ្ងៃច័ន្ទ, សុក្រ, សៅរ៌, អាទិត្យ និងថ្ងៃបុណ្យទានធំ',
'ក្នុងការខ្ចីប្រាក់ក្រុមហ៊ុន តើចង់អោយក្រុមហ៊ុនកាត់មួយខែឬកាត់ម្តងមួយខែបន្តិច',
'សម្រាប់បុគ្គលិកចូលថ្មីធ្វើត្តេសការងាររយះពេលបីខែសិន ទើបអាចខ្ចីប្រាក់ក្រុមហ៊ុន',
'ប្រសិនបើនរណាម្នាក់មិនធ្វើការងារតាមកាលវិភាគខាងលើ ត្រូវពិន័យដូចជា កាត់ប្រាក់ខែ, កាតថ្ងៃសម្រាក, ពន្យាថ្ងៃបើកលុយ',
'សម្រាប់បុគ្គលិកដែលឈប់ធ្វើការយល់ព្រមពីក្រុមហ៊ុន ឬបុគ្គលិកដែលត្រូវបញ្ឈប់ពីខាងក្រុមហ៊ុន មិនអាចបើកលុយបានភ្លាមៗនោះទេ បន្ទាប់ពីថ្ងៃឈប់បាន ៧ ថ្ងៃទើបខាងក្រុមហ៊ុនបើកអោយ ក្នុងរយះពេលហ្នឹងថាតើបុគ្គលិកដែលឈប់នោះមានអ្វីខ្វះខាតបន្សល់ទុកឬអត់ ងាយស្រួលខាងក្រុមហ៊ុនកាត់កងឬហៅមកទទួលខុសត្រូវ',
'សម្រាប់បុគ្គលិកដែលឈប់ធ្វើការដោយខ្លួនឯងដែលមិនទាន់យល់ព្រមពីក្រុមហ៊ុន គឺសម្រាប់ថ្ងៃបើកប្រាក់ ក្រុមហ៊ុនសម្រេចបើកតាមពេលវេលាក្រុមហ៊ុនជាអ្នកកំណត់បើក ប៉ុន្តែមិនអាចបើកអោយក្រោយឈប់ពីការងារបានរយះពេល ១ អាទិត្យបានទេ ដោយមិនមានលក្ខខ័ន្ទតវ៉ាអ្វីឡើយ',
'សម្រាប់បុគ្គលិកឈប់អត់ច្បាប់ដែលក្រុមហ៊ុនមិនបានត្រៀមទុកមុន មានដូចជា (ធុរៈផ្ទាល់ខ្លួនបន្ទាន់, ឬមួយឈឺភ្លាមៗ) បើសិនជាក្រុមហ៊ុនអាចរៀបចំទាន់ OK តែបើសិនជាមិនអាចទេ សូមបុគ្គលិកមករង់ចាំនៅក្រុមហ៊ុនសិន ទម្រាំក្រុមហ៊ុនអាចទាក់ទងអ្នកមកជំនួសបាន។ យ៉ាងហោចណាស់ក៏ទុកពេលអោយក្រុមហ៊ុនអា ៥ ម៉ោងក្នុងការរកមនុស្សមកជំនួស បើមិនដូច្នេះទេ បុគ្គលិកត្រូវទទួលខុសត្រូវការខូចខាតរបស់ក្រុមហ៊ុនទាំងអស់',
'ការមកយឺត៖ កាត់ប្រាក់ខែក្នុងមួយលើក តាមចំនួននាទីដែលយឺត — ៥ ដល់ ១៥ នាទី $0.50 · ១៦ ដល់ ៣០ នាទី $1 · ៣១ ដល់ ៦០ នាទី $2 · លើសពី ៦០ នាទី $3។',
'ក្នុងករណីមិនមានការចាំបាច់ សូមកុំចេញទៅក្រៅក្នុងម៉ោងការងារ ប្រសិនបើមានបញ្ហាអ្វី ក្រុមហ៊ុនមិនទទួលខុសត្រូវទេ',
'ការឈប់ដោយមានការអនុញ្ញាតពីក្រុមហ៊ុន៖ កាត់ប្រាក់ខែតាមចំនួនថ្ងៃដែលបានឈប់។ ឈប់កន្លះថ្ងៃ កាត់កន្លះថ្ងៃ។',
'ការឈប់ដោយគ្មានច្បាប់ ឬសម្រេចចិត្តឈប់ដោយខ្លួនឯង៖ កាត់ប្រាក់ខែគុណនឹង ២ ក្នុងមួយថ្ងៃដែលឈប់ បូកថ្លៃបាយនៃថ្ងៃនោះ។',
'ការឈប់ចំថ្ងៃដែលក្រុមហ៊ុនហាមឈប់ (ថ្ងៃច័ន្ទ, សុក្រ, សៅរ៍, អាទិត្យ និងថ្ងៃបុណ្យទានធំ) ដោយគ្មានការអនុញ្ញាត៖ កាត់ប្រាក់ខែគុណនឹង ៣ ក្នុងមួយថ្ងៃដែលឈប់ បូកថ្លៃបាយនៃថ្ងៃនោះ។',
'ការធ្វើឲ្យខូចខាតសម្ភារៈរបស់ក្រុមហ៊ុន៖ កាត់ប្រាក់ខែតាមតម្លៃសម្ភារៈដែលខូច។'];

const work=()=>{ const c=AC().get(); if(!c.work||typeof c.work!=='object') c.work={}; return c.work; };
const saved=()=>{ const r=work().rules; return r&&Array.isArray(r.list)?r:null; };
const rules=()=>{ const r=saved(); return r?r.list.map(String):DEF_RULES; };
const ver=()=>{ const r=saved(); return r&&r.at?String(r.at):''; };          /* '' = the built-in rules */
const verAll=()=>ver()+'|'+((savedF()||{}).at||'p3');                       /* both pages: a change to either needs a new signature */
const norm=n=>String(n||'').trim().toLowerCase().replace(/\s+/g,' ');
const day=iso=>iso?new Date(iso).toLocaleDateString('en-GB',{timeZone:'Asia/Phnom_Penh',day:'2-digit',month:'2-digit',year:'numeric'}):'';
const one=s=>String(s||'').replace(/\s*\n+\s*/g,' ').trim().slice(0,MAX_RULE);

/* ---------- page 2: fines for checklist tasks not done, night shift (owner's table, Dec 2026) ----------
   cfg.work.fines = {at, list:[[id,task,when,level,amount]], notes:[…]}; the built-in table is used until the boss edits it.
   TASK_RE ties an item to the lines of the night checklists, so the review can offer the right amount. */
const T2='សន្លឹកទី ២ — តារាងភារកិច្ច និងប្រាក់ពិន័យ (វេនយប់ / Night Shift Receptionist)', MARK='§2';
const LEVELS=['ទូទៅ','សំខាន់បង្គួរ','សំខាន់បំផុត'];
const DEF_FINES=[
[1,'សម្អាតបរិវេណកន្លែងទទួលភ្ញៀវ (ជូតតុ និងជូតសាឡុង)','តាមវេន','ទូទៅ',0.5],
[2,'សម្អាតបន្ទប់ទឹកបុរស ប្រចាំថ្ងៃ','តាមវេន','ទូទៅ',0.5],
[3,'ពិនិត្យបន្ទប់ភ្ញៀវដែលត្រៀមចូល និងបន្ទប់ដែលគ្មានភ្ញៀវ','តាមវេន','សំខាន់បង្គួរ',0.75],
[4,'រង់ចាំភ្ញៀវចូល (Check-in) រហូតដល់ភ្ញៀវចូលអស់','តាមវេន','សំខាន់បំផុត',1],
[5,'កត់សម្គាល់ថាតើភ្ញៀវនៅក្នុងបន្ទប់ ចេញក្រៅ ឬនាំដៃគូចូលមក','ប្រចាំការ','ទូទៅ',0.5],
[6,'ជួយឆែកមើល និងរៀបចំឡានភ្ញៀវដែលចូល និងចេញ','ពេលមានឡាន','ទូទៅ',0.5],
[7,'នៅកន្លែងហាងកាហ្វេ ប្រសិនបើមានភ្ញៀវ ត្រូវជួយប្រចាំការនៅទីតាំង និងជួយឆែកមើលថាតើភ្ញៀវត្រូវការជំនួយអ្វីខ្លះ','តាមវេន','ទូទៅ',0.5],
[8,'ជូតកញ្ចក់ហាងកាហ្វេ និងអាងហែលទឹក','តាមវេន','ទូទៅ',0.5],
[9,'ត្រួតពិនិត្យកុំព្យូទ័រ/អ៊ីមែល/តេឡេក្រាម/Messenger តាមដានជាប់','ប្រចាំវេន','សំខាន់បំផុត',1],
[10,'ប្រសិនបើបុគ្គលិកសម្អាតមិនទាន់រៀបចំបន្ទប់រួចរាល់ ឬមានការខ្វះខាតអ្វីមួយ អ្នកវេនយប់ត្រូវជួយបន្តការងារបន្ថែម','ពេលចាំបាច់','ទូទៅ',0.5],
[11,'អង្គុយប្រចាំការនៅច្រកទ្វារខាងក្រៅ','តាមវេន','សំខាន់បំផុត',1.25],
[12,'បិទទ្វារខាងក្រោយមួយចំហៀង (12:30AM) និងបិទមួយចំហៀងទៀត (1:00AM)','12:30AM–1:00AM','សំខាន់បំផុត',1.25],
[13,'ត្រូវយកផ្លាកលេខទំនាក់ទំនង និងកណ្ដឹងចុច ទៅដាក់នៅមាត់ទ្វារច្រកចេញចូល','ពេលបិទទ្វារ','សំខាន់បំផុត',1],
[14,'មើលឯកសារ Inhouse, Departure និង Arrival','12:00AM','សំខាន់បំផុត',1.5],
[15,'ត្រូវត្រួតពិនិត្យដៃគូរបស់ភ្ញៀវដែលនាំមកជាមួយ ដោយពិនិត្យលិខិតឆ្លងដែន អត្តសញ្ញាណប័ណ្ណ លេខទូរសព្ទ និងឈ្មោះ។ បើចាំបាច់ ត្រូវថតរូបដៃគូរបស់ភ្ញៀវ រួមទាំងភ្ញៀវដែលមកជាមួយផងដែរ','ពេល Check-in','សំខាន់បំផុត',1.5],
[16,'ត្រូវត្រួតពិនិត្យតាមជាន់ បិទភ្លើងតាមជាន់ និងពិនិត្យសណ្តាប់ធ្នាប់នៅក្នុងអគារ','តាមវេន','សំខាន់បង្គួរ',0.75],
[17,'ត្រូវជួយគ្នានៅពេលភ្ញៀវមកឆែកអ៊ីន មិនថាម៉ោងណាក៏ដោយ។ ទោះបីកំពុងសម្រាកក៏ដោយ ត្រូវជួយគ្នាដោះស្រាយបញ្ហារបស់ភ្ញៀវ','តាមវេន','ទូទៅ',0.5],
[18,'ស្រោចទឹកផ្កាកន្លែងទទួលភ្ញៀវ/ហាងកាហ្វេ/ខាងក្រៅទ្វារខាងក្រោយ','តាមវេន','ទូទៅ',0.5],
[19,'ត្រូវត្រួតពិនិត្យទឹកជាប្រចាំ។ ឧទាហរណ៍ ប្រសិនបើមានភ្ញៀវចាប់ពី ៥ បន្ទប់ឡើងទៅ ត្រូវទៅឆែកធុងទឹកខាងលើ មុនម៉ោងសម្រាក និងមុនម៉ោងចប់ការងារ ជាកំហិត','មុនម៉ោងសម្រាក និងមុនម៉ោងចប់ការងារ','ទូទៅ',0.5],
[20,'ដើរឆែកខាងមុខអាគារ និងបរិវេណជុំវិញក្រៅអាគារ រាល់កន្លះម៉ោងម្ដង','តាមវេន','សំខាន់បង្គួរ',0.75]];
const DEF_NOTES=[
'ការពិន័យ៖ រាល់ចំណុចដែលបុគ្គលិកមិនបានធ្វើ ដោយគ្មានមូលហេតុសមស្រប នឹងត្រូវពិន័យតាមតម្លៃដែលបានកំណត់ខាងលើ បន្ទាប់ពីអ្នកគ្រប់គ្រងបានត្រួតពិនិត្យ។',
'កម្រិតហានិភ័យខ្ពស់ (High Risk $1.25 – $1.50)៖ ការបាត់បង់ Passport/ID (ចំណុច 15), មិនបានមើលរបាយការណ៍ 12AM (ចំណុច 14), ឬអវត្តមានត្រង់ទ្វារខាងក្រោយ (ចំណុច 11, 12) នឹងត្រូវកាត់ក្នុងអត្រាខ្ពស់បំផុត ដោយសារប៉ះពាល់ដល់សន្តិសុខ និងច្បាប់។',
'ក្នុងបញ្ជីការងារប្រចាំថ្ងៃ តម្លៃពិន័យត្រូវបានចែកតាមចំនួនការងារក្នុងវេននីមួយៗ ឲ្យសរុបអតិបរមា $15 ក្នុងមួយវេន។ វេនដែលមានការងារតិច តម្លៃក្នុងមួយការងារខ្ពស់ជាង។',
'ការត្រួតពិនិត្យប្រចាំថ្ងៃ៖ របាយការណ៍ Form នឹងត្រូវបាន Audit ជាប្រចាំដោយ Admin / Manager។',
'ការបញ្ចប់របាយការណ៍ (Report)៖ រាល់ការងាររបាយការណ៍ទាំងអស់នឹងត្រូវបញ្ចប់នៅចុងខែ។ បើបុគ្គលិកមានការតវ៉ាពីបញ្ហាក្រុមហ៊ុនផាកពិន័យ សូមឲ្យបុគ្គលិកមានភស្តុតាងសម្រាប់ខ្លួនឯង។'];
const TASK_RE={1:/សំអាតបរិវេណកន្លែងទទួលភ្ញៀវ/,2:/បន្ទប់ទឹកប្រុស/,3:/ឆែកមើលបន្ទប់ភ្ញៀវត្រៀមចូល/,4:/រង់ចាំភ្ញៀវចូល/,5:/កត់សម្គាល់ថា/,6:/សេរ៉េឡាន/,8:/កញ្ចក់/,9:/កុំព្យូទ័រ/,10:/រៀបមិនទាន់/,
  11:/អង្គុយ(យាម|ប្រចាំការ)/,12:/បិទទ្វាររបងមួយចំហៀង/,13:/ព្យួរផ្លាក/,14:/Inhouse/i,15:/អត្តសញ្ញាណប័ណ្ណ/,16:/ឆែក(មើល|ភ្លើង)?តាមជាន់|ដើរឆែកសន្តិសុខ/,17:/ជួយសហការ/,18:/ស្រោច/,19:/ទឹកលើពេញ/,20:/ដើរឆែកខាងមុខអាគារ/};
const money=n=>'$'+(Number(n)||0).toFixed(2);
const savedF=()=>{ const f=work().fines; return f&&Array.isArray(f.list)?f:null; };
const fines=()=>{ const f=savedF(); return f?f.list:DEF_FINES; };
const notes=()=>{ const f=savedF(); return f&&Array.isArray(f.notes)?f.notes.map(String):DEF_NOTES; };
const cell=s=>one(s).replace(/\|/g,'/');
/* text of both pages = what a staff member signs */
const fullText=()=>[...rules(),MARK,...fines().map(f=>[cell(f[1]),cell(f[2]),cell(f[3]),money(f[4])].join(' | ')),...notes().map(n=>'• '+n)];
/* used by work.js: the fine for one checklist line (a line covering several items gets the highest one, not the sum) */
window.ajFine=(text,list)=>{ if(!/យប់/.test(list||'')||/^⚠️|^បើវេនយប់ជាប់រវល់/.test(text||'')) return null; let b=null;
  fines().forEach((f,i)=>{ const re=TASK_RE[f[0]]; if(re&&re.test(text)&&(!b||Number(f[4])>b.a)) b={id:f[0],n:i+1,a:Number(f[4])||0}; }); return b; };
/* one shift's checklist: the items it contains share SHIFT_MAX (owner, Dec 2026) — fewer items, higher amount each.
   Split by the page-2 amounts as weights, in $0.25 steps (at least $0.25), adding up exactly to SHIFT_MAX.
   Returns texts → fine (same line text = same fine), or null lines for no fine. */
const SHIFT_MAX=15, STEP=.25;
window.ajFineList=(texts,list)=>{ const L=texts.map(t=>window.ajFine(t,list)), W=new Map(); L.forEach(f=>{ if(f) W.set(f.id,Math.max(f.a,STEP)); });
  const tot=[...W.values()].reduce((a,b)=>a+b,0); if(!tot) return L;
  const R=new Map(), fr=[]; let q=Math.round(SHIFT_MAX/STEP);
  W.forEach((w,id)=>{ const x=w*SHIFT_MAX/tot/STEP, k=Math.max(1,Math.floor(x)); R.set(id,k); q-=k; fr.push([x-k,id]); });
  fr.sort((a,b)=>b[0]-a[0]); for(let i=0;q>0;i=(i+1)%fr.length,q--) R.set(fr[i][1],R.get(fr[i][1])+1);
  for(let i=fr.length-1;q<0;i=(i-1+fr.length)%fr.length){ const id=fr[i][1]; if(R.get(id)>1){ R.set(id,R.get(id)-1); q++; } }
  return L.map(f=>f&&{...f,a:R.get(f.id)*STEP}); };
/* rows = [[task,when,level,'$0.50']…]; act(i) = optional buttons */
function finesHtml(rows,N,act,slim){ /* slim = phone: time and level go under the task so the amount stays on screen */ const sum=rows.reduce((s,r)=>s+(Number(String(r[3]).replace(/[^0-9.]/g,''))||0),0); const td='style="border:1px solid #ccc;padding:5px 7px;vertical-align:top;line-height:1.6"';
  return `<div class="tw"><table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th ${td}>#</th><th ${td}>ចំណុចភារកិច្ចការងារ</th>${slim?'':`<th ${td}>ម៉ោង / កាលវិភាគ</th><th ${td}>កម្រិត</th>`}<th ${td}>កាត់ប្រាក់</th></tr>
  ${rows.map((r,i)=>`<tr class="avoid"><td ${td}>${i+1}</td><td ${td}>${esc(r[0])}${slim?`<br><small class="muted">${esc(r[1])} · ${esc(r[2])}</small>`:''}${act?act(i):''}</td>${slim?'':`<td ${td}>${esc(r[1])}</td><td ${td}>${esc(r[2])}</td>`}<td ${td}><b>${esc(r[3])}</b></td></tr>`).join('')}
  <tr class="avoid"><td ${td} colspan="${slim?2:4}"><b>សរុបប្រាក់ពិន័យអតិបរមា (ករណីអវត្តមានការងារទាំងអស់)</b></td><td ${td}><b>${money(sum)}</b></td></tr></table></div>
  <p style="margin:12px 0 4px"><b>គោលការណ៍ពិន័យប្រចាំថ្ងៃ</b></p>${N.map(n=>`<p class="avoid" style="margin:4px 0;line-height:1.65">• ${esc(n)}</p>`).join('')}`; }
const rowsOf=()=>fines().map(f=>[f[1],f[2],f[3],money(f[4])]);

const css=document.createElement('style'); css.textContent=`
.ru-ol{list-style:none;margin:12px 0;padding:0}.ru-ol li{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line);line-height:1.7;font-size:16px}
.ru-ol .n{flex:0 0 30px;font-weight:700;text-align:right}.ru-ol .t{flex:1;min-width:0;overflow-wrap:anywhere}
.ru-b{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px}.ru-b button{font:inherit;font-size:14px;border:1.5px solid var(--line);background:#fff;border-radius:10px;padding:6px 11px;min-height:38px;cursor:pointer}
.ru-b button:disabled{opacity:.35}.ru-new{background:var(--warnbg)}
.ru-s{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}
`; document.head.appendChild(css);

/* ---------- printed paper (blank, or with the staff member's signature) ---------- */
function paper(r){ const A=r&&r.msg?String(r.msg).split('\n'):fullText(), k=A.indexOf(MARK), L=k<0?A:A.slice(0,k), B=k<0?[]:A.slice(k+1); const d=r?day(r.ciAt||r.at):'';
  return `<div class="paper"><div class="lh"><img src="${LOGO_DARK}" alt="A&J"><div><div class="hn">A&amp;J Kampot Boutique</div><div class="ha">#163, Street 724, Krang Village, Kampot</div></div><div class="ref">ព្រះរាជាណាចក្រកម្ពុជា<b>ជាតិ សាសនា ព្រះមហាក្សត្រ</b></div></div>
  <div class="pbody"><h3 class="dt">${esc(TITLE)}</h3>
  ${L.map((t,i)=>`<p class="avoid" style="display:flex;gap:8px;margin:5px 0;line-height:1.65"><b style="flex:0 0 24px;text-align:right">${i+1}.</b><span>${esc(t)}</span></p>`).join('')}
  ${B.length?`<h3 class="dt" style="margin-top:22px;break-before:page">${esc(T2)}</h3>`+finesHtml(B.filter(x=>!x.startsWith('• ')).map(x=>x.split(' | ')),B.filter(x=>x.startsWith('• ')).map(x=>x.slice(2))):''}
  <p class="avoid" style="margin-top:12px"><b>${r?'☑ ':''}${esc(AGREE)}</b></p></div>
  <div class="sigrow avoid">${pCell('ហត្ថលេខាបុគ្គលិក'+(r?': '+(r.name||''):''),`<div class="sigbox">${r?pImg(r.sig):''}</div>`)}${pCell('ហត្ថលេខាអ្នកគ្រប់គ្រង','<div class="sigbox"></div>')}${pCell('ថ្ងៃទី',`<div class="ln">${esc(d)}</div>`)}</div>
  <div class="foot">A&amp;J Kampot Boutique${r&&r._id?' · '+esc(r._id):''}</div></div>`; }
/* msg.js owns the msgack form; only signatures on the rules get this paper */
const ack=DEFS.msgack, ackPaper=ack&&ack.paper;
if(ack) ack.paper=r=>{ if(r.msgId===RID) return paper(r); if(ackPaper) return ackPaper(r); const me=ack.paper; ack.paper=null; try{ return paperGeneric(r); } finally{ ack.paper=me; } };

/* ---------- staff page: #f/rules ---------- */
let SHOWN=null, BUSY=false; /* exactly what is on screen = what gets signed */
function staffDraw(){ const host=$('gfBody'); if(!host||location.hash!=='#f/rules') return;
  SHOWN={list:fullText(),ver:verAll()}; const names=(AC().get().staff||[]).map(x=>x.name);
  host.innerHTML=docHead(TITLE)+(ver()?`<p class="muted" style="text-align:center">កែថ្មីចុងក្រោយ ${esc(day(ver()))}</p>`:'')+
    `<ol class="ru-ol">${rules().map((t,i)=>`<li><span class="n">${i+1}.</span><span class="t">${esc(t)}</span></li>`).join('')}</ol>
    <h3 style="margin-top:20px">📄 ${esc(T2)}</h3>${finesHtml(rowsOf(),notes(),null,true)}
    <label>ឈ្មោះបុគ្គលិក / Staff name *<input id="ruName" list="ruNames" maxlength="60" autocomplete="off"></label><datalist id="ruNames">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
    <label class="check"><input type="checkbox" id="ruOk"><span>${esc(AGREE)}</span></label>
    <h3 style="margin-top:16px">ហត្ថលេខាបុគ្គលិក / Staff Signature</h3><div class="sigwrap"><canvas id="ruSig"></canvas><div class="ph">✍️ ស៊ីញ៉េនៅទីនេះ</div></div>
    <div class="row" style="margin-top:8px"><button type="button" class="btn alt sm" onclick="sigClear('ruSig')">Clear / លុប</button></div>
    <div class="nav2"><button type="button" class="btn big" id="ruSend" onclick="ruSign()">✅ ស៊ីញ៉េ & ផ្ញើទៅមេ</button></div>`;
  initSig('ruSig'); setTimeout(()=>sigResize('ruSig'),30); }
function staffOpen(){ staffDraw(); /* then the newest rules; never redraw over someone already filling the form */
  AC().load(deviceKey()||bossKey()).then(()=>{ if(!SHOWN||location.hash!=='#f/rules'||!$('ruName')) return;
    if(SHOWN.ver===verAll()&&SHOWN.list.join('\n')===fullText().join('\n')) return;
    const started=$('ruName').value||$('ruOk').checked||sigData('ruSig'); staffDraw(); if(started) alert('📜 ច្បាប់ការងារទើបតែកែថ្មី — សូមអានម្ដងទៀត ហើយស៊ីញ៉េ'); }); }
window.ruSign=async()=>{ if(BUSY) return; const name=$('ruName').value.trim().replace(/\s+/g,' ');
  if(!name) return alert('សូមបំពេញឈ្មោះ'); if(!$('ruOk').checked) return alert('សូមធីក «ខ្ញុំបានអាន និងយល់ច្បាស់» ជាមុនសិន');
  const sig=sigData('ruSig'); if(!sig) return alert('សូមស៊ីញ៉េក្នុងប្រអប់ហត្ថលេខា');
  BUSY=true; const b=$('ruSend'); b.disabled=true; b.textContent='⏳ កំពុងផ្ញើ…'; const now=new Date().toISOString();
  const pd=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Phnom_Penh'}).format(new Date());
  try{ const r=await saveRecord('msgack',{msgId:RID,ref:'',name,who:name,decision:'rules',text:AGREE,msg:SHOWN.list.join('\n'),ver:SHOWN.ver,sig,date:pd,ci:pd,at:now,ciAt:now});
    $('gfBody').classList.add('hide'); $('gfDone').classList.remove('hide'); document.querySelector('#gfDone .doneMsg').textContent=doneText(r); window.scrollTo(0,0); }
  catch(e){ alert(e.message); b.disabled=false; b.textContent='✅ ស៊ីញ៉េ & ផ្ញើទៅមេ'; }
  BUSY=false; };
DEFS.rules={icon:'📜',short:'ច្បាប់ការងារ',title:'Work Rules',full:TITLE+' / Work Rules',sections:[],sigs:[],onRender:staffOpen,
  date:()=>'',room:()=>'',name:()=>'',idn:()=>'',extra:()=>''};
if(!QR_TYPES.includes('rules')) QR_TYPES.splice(QR_TYPES.indexOf('decl'),0,'rules');
setTimeout(()=>{ try{ if($('tabletLinks')&&$('tabletLinks').children.length&&!$('qr_rules')) renderTabletLinks(); }catch(e){} },0);

/* ---------- boss page ---------- */
let ED=-1, WAITING=false, FE=null, MSG='ruMsg'; /* FE: page 2 row being edited (index, 'new', 'notes') or null */
const signs=()=>{ const m=new Map(); (Array.isArray(S.forms)?S.forms:[]).filter(r=>r.type==='msgack'&&r.msgId===RID)
  .sort((a,b)=>String(a.ciAt||'').localeCompare(String(b.ciAt||''))).forEach(r=>m.set(norm(r.name),r)); return [...m.values()].reverse(); };
function inject(){ if($('t-rules')||!$('tabs')) return;
  const b=document.createElement('button'); b.dataset.t='rules'; b.textContent='📜 ច្បាប់ការងារ';
  const a=document.querySelector('#tabs button[data-t="msg"]'); a?a.after(b):$('tabs').appendChild(b);
  const s=document.createElement('section'); s.id='t-rules'; s.className='hide';
  s.innerHTML=`<div class="row" style="flex-wrap:wrap;gap:8px"><a class="btn alt sm" href="#f/rules" target="_blank" rel="noopener" style="text-decoration:none">✍️ បើកទំព័របុគ្គលិកស៊ីញ៉េ</a><button class="btn alt sm" onclick="ruPrint()">🖨 បោះពុម្ព / PDF</button></div>
    <div class="card" style="margin-top:12px"><h2 style="margin-top:0">📜 ${esc(TITLE)}</h2><div id="ruInfo" class="muted"></div>
      <div id="ruList"></div>
      <label style="display:block;margin-top:14px"><b>➕ បន្ថែមចំណុចថ្មី</b> <span class="muted" style="font-size:13px">(មួយបន្ទាត់ = មួយចំណុច)</span><textarea id="ruAdd" rows="3" placeholder="សរសេរច្បាប់ថ្មីនៅទីនេះ…"></textarea></label>
      <button class="btn big" id="ruAddB" onclick="ruAdd()" style="margin-top:8px">➕ បន្ថែម & រក្សាទុក</button><p id="ruMsg" style="font-weight:600"></p></div>
    <div class="card" style="margin-top:14px"><h2 style="margin-top:0">📄 ${esc(T2)}</h2><div id="fiBox"></div><p id="fiMsg" style="font-weight:600"></p></div>
    <div class="card" style="margin-top:14px"><h2 style="margin-top:0">✍️ បុគ្គលិកបានស៊ីញ៉េ</h2><div id="ruSigned"></div></div>`;
  const prev=$('t-msg'), main=document.querySelector('#bossApp main'); prev?prev.after(s):main.appendChild(s); }
function draw(){ if(!$('ruList')) return; const L=rules(), v=ver();
  $('ruInfo').textContent=`${L.length} ចំណុច`+(v?` · កែចុងក្រោយ ${day(v)}`:' · អត្ថបទដើម');
  if(ED<0||!$('ruEdit')) $('ruList').innerHTML=`<ol class="ru-ol">${L.map((t,i)=>`<li><span class="n">${i+1}.</span><div class="t">${i===ED
    ?`<textarea id="ruEdit" rows="4">${esc(t)}</textarea><div class="ru-b"><button onclick="ruSave(${i})"><b>💾 រក្សាទុក</b></button><button onclick="ruEd(-1)">បោះបង់</button></div>`
    :`${esc(t)}<div class="ru-b"><button onclick="ruEd(${i})">✏️ កែ</button><button onclick="ruMove(${i},-1)" ${i?'':'disabled'} aria-label="ឡើងលើ">↑</button><button onclick="ruMove(${i},1)" ${i<L.length-1?'':'disabled'} aria-label="ចុះក្រោម">↓</button><button onclick="ruDel(${i})" style="color:var(--bad)">🗑 លុប</button></div>`}</div></li>`).join('')}</ol>`;
  if(FE===null||!$('fi_t')&&!$('fi_n')) drawFines();
  const G=signs(); $('ruSigned').innerHTML=G.length?G.map(r=>`<div class="ru-s"><div><b>${esc(r.name||'—')}</b><br><span class="muted">${esc(day(r.ciAt||r.at))}</span> ${String(r.ver||'')===verAll()?'<span class="pill ok">ច្បាប់បច្ចុប្បន្ន</span>':'<span class="pill warn">ច្បាប់ចាស់ — ត្រូវស៊ីញ៉េឡើងវិញ</span>'}</div><button class="btn alt sm" onclick="openRecord('${esc(r._id)}')">📄 មើល</button></div>`).join(''):'<p class="muted">មិនទាន់មានបុគ្គលិកស៊ីញ៉េក្នុង Hub ទេ</p>'; }
const say=(t,bad)=>{ const m=$(MSG); if(m){ m.textContent=t; m.style.color=bad?'var(--bad)':'var(--ok)'; } };
/* change = list → new list. Always starts from the server's copy, and reads back to be sure it was kept */
async function commit(change,key='rules'){ if(WAITING) return false; WAITING=true; MSG=key==='fines'?'fiMsg':'ruMsg'; const base=fullText().join('\n'); say('⏳ កំពុងរក្សាទុក…');
  let before=null, sent=false;
  try{ if(!await AC().load(bossKey())) throw new Error('ទាក់ទងម៉ាស៊ីនមេមិនបាន — សូមពិនិត្យអ៊ីនធឺណិត');
    if(fullText().join('\n')!==base){ ED=-1; FE=null; $('ruList').innerHTML=''; draw(); throw new Error('ច្បាប់ត្រូវបានកែពីឧបករណ៍ផ្សេង — បានបង្ហាញកំណែថ្មីហើយ សូមធ្វើម្ដងទៀត'); }
    before=work()[key]; const next={at:new Date().toISOString(),...(key==='fines'?change({list:fines().map(f=>f.slice()),notes:notes()}):{list:change(rules().slice())})}; work()[key]=next;
    if(JSON.stringify(AC().get()).length>MAX_CFG) throw new Error('អត្ថបទវែងពេក — សូមបង្រួញ');
    AC().set(AC().get()); sent=true; await api('setAttCfg',{key:bossKey(),cfg:AC().get()});
    const j=await api('attCfg',{key:bossKey()}); if(j&&j.cfg) AC().set(j.cfg);
    const got=work()[key]; if(!got||JSON.stringify([got.list,got.notes])!==JSON.stringify([next.list,next.notes])) throw new Error('ម៉ាស៊ីនមេមិនបានរក្សាទុក — សូមព្យាយាមម្ដងទៀត');
    if(key==='fines') FE=null; else ED=-1; if(key!=='fines') $('ruList').innerHTML=''; draw(); say('✅ រក្សាទុករួច — បុគ្គលិកនឹងឃើញកំណែថ្មី'); return true; }
  catch(e){ if(before!==null||sent||work()[key]){ const w=work(); if(!sent){ if(before) w[key]=before; else if(before===undefined) delete w[key]; AC().set(AC().get()); } else await AC().load(bossKey()); }
    draw(); say('⚠️ '+e.message,1); return false; }
  finally{ WAITING=false; } }
window.ruEd=i=>{ ED=i; $('ruList').innerHTML=''; draw(); const t=$('ruEdit'); if(t) t.focus(); };
window.ruSave=i=>{ const t=one($('ruEdit').value); if(!t) return alert('សូមសរសេរខ្លឹមសារ ឬចុច 🗑 លុប'); return commit(L=>{ L[i]=t; return L; }); };
window.ruMove=(i,d)=>{ if(ED>=0) return alert('សូមរក្សាទុក ឬបោះបង់ការកែសិន'); return commit(L=>{ const [x]=L.splice(i,1); L.splice(i+d,0,x); return L; }); };
window.ruDel=i=>{ if(ED>=0) return alert('សូមរក្សាទុក ឬបោះបង់ការកែសិន'); if(rules().length<2) return; if(confirm('🗑 លុបចំណុច '+(i+1)+'?\n\n'+rules()[i].slice(0,200))) return commit(L=>{ L.splice(i,1); return L; }); };
window.ruAdd=async()=>{ if(ED>=0) return alert('សូមរក្សាទុក ឬបោះបង់ការកែសិន'); const a=$('ruAdd').value.split('\n').map(one).filter(Boolean); if(!a.length) return alert('សូមសរសេរចំណុចថ្មី'); if(await commit(L=>L.concat(a))) $('ruAdd').value=''; };
/* ---------- boss page: edit page 2 ---------- */
function drawFines(){ const box=$('fiBox'); if(!box) return; const F=fines();
  const form=f=>`<div style="border:1.5px solid var(--line);border-radius:12px;padding:10px;margin:10px 0"><label>ភារកិច្ច<textarea id="fi_t" rows="3">${esc(f[1])}</textarea></label>
    <div class="fg"><label>ម៉ោង / កាលវិភាគ<input id="fi_w" value="${esc(f[2])}"></label><label>កម្រិត<select id="fi_l">${LEVELS.map(l=>`<option ${l===f[3]?'selected':''}>${l}</option>`).join('')}</select></label><label>កាត់ប្រាក់ ($)<input id="fi_a" type="number" min="0" step="0.25" value="${esc(f[4])}"></label></div>
    <div class="ru-b"><button onclick="fiSave()"><b>💾 រក្សាទុក</b></button><button onclick="fiEd(null)">បោះបង់</button></div></div>`;
  box.innerHTML=(FE===null?'':FE==='notes'?`<label>គោលការណ៍ពិន័យ (មួយបន្ទាត់ = មួយចំណុច)<textarea id="fi_n" rows="9">${esc(notes().join('\n'))}</textarea></label><div class="ru-b"><button onclick="fiSave()"><b>💾 រក្សាទុក</b></button><button onclick="fiEd(null)">បោះបង់</button></div>`:`<b>${FE==='new'?'➕ ចំណុចថ្មី':'✏️ កែចំណុច '+(FE+1)}</b>`+form(FE==='new'?['','','តាមវេន',LEVELS[0],.5]:F[FE]))+
    finesHtml(rowsOf(),notes(),i=>`<div class="ru-b"><button onclick="fiEd(${i})">✏️ កែ</button><button onclick="fiDel(${i})" style="color:var(--bad)">🗑 លុប</button></div>`)+
    `<div class="ru-b" style="margin-top:12px"><button onclick="fiEd('new')">➕ បន្ថែមចំណុច</button><button onclick="fiEd('notes')">✏️ កែគោលការណ៍ពិន័យ</button></div>
    <p class="muted" style="font-size:13px">Hub មិនកាត់ប្រាក់ដោយស្វ័យប្រវត្តិទេ — មេចុច «💵 ពិន័យ» ក្នុង 📋 ការងារប្រចាំថ្ងៃ → 🔎 ត្រួតពិនិត្យ។ ចំណុចដែលបន្ថែមថ្មីបង្ហាញក្នុងច្បាប់ តែមិនទាន់ភ្ជាប់ប៊ូតុងពិន័យទេ។</p>`; }
window.fiEd=x=>{ FE=x; drawFines(); const e=$('fi_t')||$('fi_n'); if(e){ e.focus(); e.scrollIntoView({block:'center'}); } };
window.fiSave=()=>{ const at=FE; if(at===null) return; if(at==='notes'){ const N=$('fi_n').value.split('\n').map(one).filter(Boolean); return commit(p=>({...p,notes:N}),'fines'); }
  const t=cell($('fi_t').value), w=cell($('fi_w').value), l=$('fi_l').value, a=Math.round(Number($('fi_a').value)*100)/100; if(!t) return alert('សូមសរសេរភារកិច្ច'); if($('fi_a').value===''||!(a>=0&&a<=100)) return alert('សូមដាក់ចំនួនប្រាក់ត្រឹមត្រូវ');
  return commit(p=>{ if(at==='new') p.list.push(['x'+Date.now().toString(36),t,w,l,a]); else p.list[at]=[p.list[at][0],t,w,l,a]; return p; },'fines'); };
window.fiDel=i=>{ if(FE!==null) return alert('សូមរក្សាទុក ឬបោះបង់ការកែសិន'); if(fines().length<2) return; if(confirm('🗑 លុបចំណុច '+(i+1)+'?\n\n'+fines()[i][1])) return commit(p=>{ p.list.splice(i,1); return p; },'fines'); };
window.ruPrint=()=>{ $('dT').textContent=TITLE; setDocBtns(null); $('dB').innerHTML='<p class="noprint"><button class="btn" onclick="printDoc()">🖨 បោះពុម្ព / PDF</button></p>'+paper(null); $('dlg').showModal(); };

const _all=window.renderAll;
window.renderAll=renderAll=function(){ _all.apply(this,arguments); inject(); draw(); };
const homeLink=()=>{ const h=$('homeList'); if(h&&!h.querySelector('[href="#f/rules"]')) h.insertAdjacentHTML('beforeend',`<a href="#f/rules"><div class="card"><h3>📜 ច្បាប់ការងារ</h3><div class="muted">បុគ្គលិកអាន ហើយស៊ីញ៉េ</div></div></a>`); };
window.addEventListener('hashchange',homeLink);
if(location.hash==='#f/rules') route(); else homeLink();
if($('bossApp')&&!$('bossApp').classList.contains('hide')){ inject(); draw(); if(bossKey()) AC().load(bossKey()).then(draw); }
})();
