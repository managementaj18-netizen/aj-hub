/* work.js v3 */
/* =====================================================================
   📋 DAILY WORK REPORT — A&J Kampot Hub (internal, not sold)
   - Staff page:  #f/work  (tablet / phone, PIN once like the other forms)
       staff taps own name → ticks every task of the shift (✔ done / ✖ not done / — n/a) → signs → sends
   - Boss page:   tab "📋 ការងារប្រចាំថ្ងៃ" inside #boss
       checklist editor, today status, per-staff monthly summary, day comparison between staff,
       review of every report (boss marks each task ✔ right / ✖ wrong + comment).
       A wrong tick ("said done, boss found it not done") is counted as a DIFFERENCE.
       The boss comment + wrong tasks are sent back to that staff (shown when the staff opens the page).
   Records: {type:'work'} staff report, {type:'workreview'} boss review (same Google Sheet as the other forms).
   Checklist + feedback live in the attendance config (cfg.work) so every tablet loads them with the staff list.
   ===================================================================== */
(function(){
'use strict';
const TZ='Asia/Phnom_Penh';
const LS_UNL='ajwork_unlock', LS_Q='ajwork_q', LS_LOG='ajwork_log', LS_SEEN='ajwork_seen', LS_ME='ajwork_me', LS_LAST='ajwork_last';
const jget=(k,d)=>{try{const v=JSON.parse(ls.get(k)||'null');return v==null?d:v}catch(e){return d}};
const jset=(k,v)=>ls.set(k,JSON.stringify(v));
const _fmt=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
function pp(d){ const o={}; _fmt.formatToParts(d instanceof Date?d:new Date(d)).forEach(p=>o[p.type]=p.value); const H=o.hour==='24'?'00':o.hour; return {date:`${o.year}-${o.month}-${o.day}`,time:`${H}:${o.minute}`}; }
const today=()=>pp(new Date()).date;
const KH_DAYS=['អាទិត្យ','ច័ន្ទ','អង្គារ','ពុធ','ព្រហស្បតិ៍','សុក្រ','សៅរ៍'];
const dayName=s=>KH_DAYS[new Date(s+'T12:00:00Z').getUTCDay()];
const AC=()=>window.ajCfg;
const tid=t=>{ let h=5381; for(const c of String(t)) h=((h<<5)+h+c.charCodeAt(0))|0; return 't'+(h>>>0).toString(36); };
/* the three A&J forms that were on Google Forms / Deftform (morning shift, housekeeping, room check) — used until the boss saves his own lists */
const DEF_LISTS=[
 {"id":"d_morning","code":"AJ-M","group":"វេនព្រឹក","name":"វេនព្រឹក","tasks":["⚠️ ការព្រមាន : ត្រូវចុច ✔ ធ្វើរួច តែការងារដែលបានធ្វើពិតប្រាកដប៉ុណ្ណោះ។ បើមិនបានធ្វើ ត្រូវចុច ✖ មិនបាន ហើយសរសេរមូលហេតុ។ បើចុចថាធ្វើរួច តែមេត្រួតពិនិត្យឃើញថាមិនបានធ្វើ នឹងចាត់ទុកថាខុសវិន័យ ហើយត្រូវទទួលការព្រមាន។","សំអាតបរិវេណកន្លែងទទួលភ្ញៀវ / ជូតតុ / ជូតសាឡុង / បោសសំអាត","សំអាតបន្ទប់ទឹកស្រី","មកដល់កន្លែងធ្វើការងារត្រូវបើកម៉ាស៊ីនកាហ្វេ និងម៉ាស៊ីនផលិតទឹកកក","ឆែកមើលបន្ទប់ភ្ញៀវត្រៀមចូល និងឆែកមើលបន្ទប់ភ្ញៀវដែលមិនទាន់ចូល (រាល់ថ្ងៃ)","ធ្វើឯកសារភ្ញៀវចូល និង ISSUE កាតបន្ទប់","រង់ចាំភ្ញៀវចូល (CHECK IN) ឬរង់ចាំរហូតដល់ភ្ញៀវ (CHECK OUT)","ត្រូវធ្វើបញ្ជីឯកសារគ្រប់គ្រងស្តុក","ត្រូវធ្វើបញ្ជីឯកសារចំនួនភ្ញៀវស្នាក់នៅប្រចាំខែ","សំអាតកញ្ចក់នៅកន្លែងទទួលភ្ញៀវ 2 ថ្ងៃម្ដង (ក្នុងមួយសប្តាហ៍)","ពេលមានភ្ញៀវចេញរួចត្រូវទៅជួយអ្នករៀបចំ និងសំអាតតាមបន្ទប់","ត្រូវឧស្សាហ៍ឆែកមើល កុំព្យូទ័រ / អ៊ីមែល / តេឡេក្រាម / messenger ក្រែងមានភ្ញៀវទាក់ទងមក","សម្រាប់ភ្ញៀវដែលមានដៃគូ ឬមិត្តភក្តិមកជាមួយ ត្រូវសុំអត្តសញ្ញាណប័ណ្ណ ឬអ្វីមួយសម្គាល់ខ្លួន ការពារពេលមានបញ្ហាកើតឡើង","ប្រសិនបើចាប់ពីម៉ោង 2:00 ទំនេរការងារ អាចទៅអង្គុយប្រចាំការនៅហាង បិទម៉ាស៊ីនកាហ្វេ និងម៉ាស៊ីនទឹកកក ដល់ 4:50","បើវេនព្រឹកជាប់រវល់ការងារផ្សេងៗ មិនអាចធ្វើការងារចំណុចខាងលើណាមួយ វេនថ្ងៃ ឬវេនល្ងាចជួយជំនួសការងារបន្ត","ប្រសិនបើជួបបញ្ហាការងារណាមួយ ត្រូវដោះស្រាយភ្លាមៗ ឬរាយការណ៍មកថ្នាក់លើភ្លាម","ត្រូវផ្ដល់ព័ត៌មានផ្សេងៗដែលវេនយប់ទទួលបាន ទៅឲ្យវេនព្រឹកមុនម៉ោងចប់ការងារ","សំខាន់ — មុនចប់វេនព្រឹក ត្រូវពិនិត្យជាន់ខាងលើ ហើយទម្លាក់សម្ភារៈបោកគក់ទាំងអស់ (កម្រាលពូក ភួយ ស្រោមខ្នើយ កន្សែង) ចុះមកខាងក្រោម រង់ចាំក្រុមហ៊ុនបោកគក់មកយក (មិនត្រូវទុកនៅតាមច្រករបៀង)"]},
 {"id":"d_day","code":"AJ-D","group":"វេនថ្ងៃ / ល្ងាច","name":"វេនថ្ងៃ / ល្ងាច","leave":true,"tasks":["⚠️ ការព្រមាន : ត្រូវចុច ✔ ធ្វើរួច តែការងារដែលបានធ្វើពិតប្រាកដប៉ុណ្ណោះ។ បើមិនបានធ្វើ ត្រូវចុច ✖ មិនបាន ហើយសរសេរមូលហេតុ។ បើចុចថាធ្វើរួច តែមេត្រួតពិនិត្យឃើញថាមិនបានធ្វើ នឹងចាត់ទុកថាខុសវិន័យ ហើយត្រូវទទួលការព្រមាន។","សំអាតបរិវេណកន្លែងទទួលភ្ញៀវ ដូចជា ជូតតុ / ជូតសាឡុង / បោសសំអាត","ឆែកមើលបន្ទប់ភ្ញៀវត្រៀមចូល និងឆែកបន្ទប់ដែលមិនមានភ្ញៀវរាល់ថ្ងៃ","ត្រូវកត់ចំនួនភ្ញៀវចេញ ភ្ញៀវគេងត ភ្ញៀវត្រៀមចូលស្នាក់នៅ ទៅឲ្យខាងសំអាតបន្ទប់","សំអាតបន្ទប់ទឹកប្រុសរាល់ថ្ងៃ","សំអាតបរិវេណខាងក្រៅអាគារជុំវិញ រហូតដល់បរិវេណទ្វាររបងច្រកចូលមុខអាគារ ម៉ោង 7:05 (តាមការជាក់ស្ដែង)","ជួយសេរ៉េឡានភ្ញៀវចូល ហើយនិងចេញ","បើកភ្លើងនៅបរិវេណខាងក្រោមនៅម៉ោង 7:00 ល្ងាច","នៅហាងកាហ្វេចាប់ពីម៉ោង 7:05 យប់ ដល់ម៉ោងបិទភ្លើងវិញ 10 យប់","សូមកត់សម្គាល់ថាតើភ្ញៀវនៅក្នុងបន្ទប់ ចេញក្រៅ ឬនាំដៃគូចូល","ត្រូវអង្គុយប្រចាំការនៅកន្លែងច្រកចូលទ្វាររបង ចាប់ពីម៉ោង 7:30 ដល់ម៉ោង 9:30 យប់ (ប៉ុន្តែបើមានភ្លៀង មិនអាចអង្គុយនៅច្រកចូលខ្លោងទ្វារទេ គឺមកអង្គុយនៅកន្លែងចំណតឡាន)","(បន្ថែមសកម្មភាព) : ត្រូវមកអង្គុយប្រចាំការ ដើម្បីជួយមើលការខុសត្រូវ និងសណ្ដាប់ធ្នាប់ក្នុងហាងកាហ្វេ 9:35 ដល់ម៉ោង 10:00","សម្រាប់ការងារ បើផ្នែកណាមួយត្រូវការជំនួយ ត្រូវតែទៅជួយគេ មិនថាផ្នែកទទួលភ្ញៀវ ផ្នែកសំអាត ឬផ្នែកផ្សេងៗ","ត្រូវឧស្សាហ៍ឆែកមើល កុំព្យូទ័រ / អ៊ីមែល / តេឡេក្រាម / និង messenger ក្រែងមានភ្ញៀវទាក់ទងមក","បើជួបបញ្ហាការងារណាមួយ ត្រូវដោះស្រាយភ្លាមៗ ឬរាយការណ៍មកថ្នាក់លើភ្លាម","ប្រសិនបើវេនព្រឹកជាប់រវល់ការងារផ្សេងៗ មិនបានធ្វើចំណុចខាងលើណាមួយ វេនថ្ងៃ ឬវេនល្ងាចជួយបន្តការងារជំនួស","វេនថ្ងៃ ត្រូវផ្ដល់ព័ត៌មានផ្សេងៗដែលទទួលបាន ឲ្យទៅវេនល្ងាច ឬវេនយប់មុនម៉ោងចប់ការងារ","ភ្ញៀវដែលមានដៃគូ ឬមិត្តភក្តិមកជាមួយ ត្រូវសុំថតអត្តសញ្ញាណប័ណ្ណ ឬមានអ្វីសម្គាល់ខ្លួន ការពារកុំឲ្យមានបញ្ហាកើតឡើង","មុនចប់វេន ត្រូវពិនិត្យជាន់ខាងលើ ហើយទម្លាក់សម្ភារៈបោកគក់ទាំងអស់ (កម្រាលពូក ភួយ ស្រោមខ្នើយ កន្សែង) ចុះមកខាងក្រោម រង់ចាំក្រុមហ៊ុនបោកគក់មកយក (មិនត្រូវទុកនៅតាមច្រករបៀង)","🔧 02:00 - 02:30 រសៀល : ឆែកបន្ទប់ជាន់ទី ១ — ភ្លើង ម៉ាស៊ីនត្រជាក់ ទឹកហូរ បង្គន់ ទូរទស្សន៍ សោទ្វារ (ឃើញខូច ថតរូបដាក់គ្រុប ហើយប្រាប់មេ)","🔧 02:30 - 03:00 រសៀល : ឆែកបន្ទប់ជាន់ទី ២ — ភ្លើង ម៉ាស៊ីនត្រជាក់ ទឹកហូរ បង្គន់ ទូរទស្សន៍ សោទ្វារ (ឃើញខូច ថតរូបដាក់គ្រុប ហើយប្រាប់មេ)","🔧 03:00 - 03:30 រសៀល : ឆែកបន្ទប់ជាន់ទី ៣ — ភ្លើង ម៉ាស៊ីនត្រជាក់ ទឹកហូរ បង្គន់ ទូរទស្សន៍ សោទ្វារ (ឃើញខូច ថតរូបដាក់គ្រុប ហើយប្រាប់មេ)","🔧 03:30 - 04:00 រសៀល : បូម និងសម្អាតអាងហែលទឹក — តែថ្ងៃច័ន្ទ ពុធ និងសុក្រ (ថ្ងៃផ្សេងទៀត ចុច “— មិនពាក់ព័ន្ធ”)","🔧 04:00 - 04:15 រសៀល : ឆែកទឹកអាងហែលទឹក (ថ្លា ក្លរ កម្រិតទឹក) ហើយថតរូបដាក់គ្រុប","🔧 04:30 - 05:00 ល្ងាច : ជូតកញ្ចក់ហាងកាហ្វេ និងកញ្ចក់អាងហែលទឹក — តែថ្ងៃអង្គារ (ថ្ងៃផ្សេងទៀត ចុច “— មិនពាក់ព័ន្ធ”)","🔧 05:00 - 05:30 ល្ងាច : ស្រោចផ្កាបរិវេណខាងក្រៅ រហូតដល់មុខទ្វាររបង — រាល់ថ្ងៃ (លើកលែងភ្លៀង)","🔧 05:30 - 05:40 ល្ងាច : ស្រោចដើមផ្កានៅកន្លែងទទួលភ្ញៀវ និងស្កាយបា — ៣ ថ្ងៃម្ដង (ថ្ងៃមិនដល់វេន ចុច “— មិនពាក់ព័ន្ធ”)","🔧 08:15 - 08:20 យប់ : ឆែកទឹកធុងខាងលើពេញឬអត់ ហើយថតរូបដាក់គ្រុប"]},
 {"id":"d_n1w","code":"AJ-O1","group":"វេនយប់ ១","name":"ថ្ងៃធម្មតា","leave":true,"tasks":["⚠️ ការព្រមាន : ត្រូវចុច ✔ ធ្វើរួច តែការងារដែលបានធ្វើពិតប្រាកដប៉ុណ្ណោះ។ បើមិនបានធ្វើ ត្រូវចុច ✖ មិនបាន ហើយសរសេរមូលហេតុ។ បើចុចថាធ្វើរួច តែមេត្រួតពិនិត្យឃើញថាមិនបានធ្វើ នឹងចាត់ទុកថាខុសវិន័យ ហើយត្រូវទទួលការព្រមាន។","សំអាតបរិវេណកន្លែងទទួលភ្ញៀវ មានដូចជា : ជូតតុ / ជូតសាឡុង / បោសសំអាត","សម្អាតបន្ទប់ទឹកប្រុសរាល់ថ្ងៃ","ស្រោចដើមផ្កានៅកន្លែងទទួលភ្ញៀវ ហ្នឹងនៅហាងកាហ្វេ និងបរិវេណខាងមុខទ្វាររបងរហូតមកដល់ក្នុងស្រោចជុំវិញអគាររាល់ថ្ងៃ លើកលែងភ្លៀងធ្លាក់មក ឬជាប់រវល់ ឬមិត្តរួមការងារស្រោចរួចហើយ","ឆែកមើលបន្ទប់ភ្ញៀវត្រៀមចូល ឆែកមើលបន្ទប់ដែលមិនមានភ្ញៀវ","រង់ចាំភ្ញៀវចូល (CHECK IN) ឬរង់ចាំរហូតដល់ភ្ញៀវចូលអស់","សូមកត់សម្គាល់ថាតើភ្ញៀវនៅក្នុងបន្ទប់ ចេញក្រៅ ឬនាំដៃគូចូល","ជួយសេរ៉េឡានភ្ញៀវចូល ហើយនិងចេញ","បើកភ្លើងនៅហាងកាហ្វេចាប់ពីម៉ោង 6:50 យប់ ដល់បិទវិញនៅម៉ោង 10 យប់","សំអាតកញ្ចក់នៅហាងកាហ្វេ ហើយកញ្ចក់អាងហែលទឹក ថ្ងៃច័ន្ទ និងថ្ងៃព្រហស្បតិ៍","ត្រូវឧស្សាហ៍ឆែកមើល កុំព្យូទ័រ / អ៊ីមែល / តេឡេក្រាម / និង messenger ក្រែងមានភ្ញៀវទាក់ទងមក","បន្ថែម : ប្រសិនបើខាងក្រុមរៀបចំបន្ទប់រៀបមិនទាន់ សូមឲ្យវេនល្ងាច ឬវេនយប់ជួយបន្តឲ្យបានរួចរាល់","ត្រូវអង្គុយប្រចាំការនៅកន្លែងច្រកចូលទ្វាររបង ចាប់ពីម៉ោង 6:30 យប់ ដល់ 9:30 យប់ (ប៉ុន្តែប្រសិនបើមានភ្លៀងធ្លាក់ ត្រូវមកអង្គុយចាំនៅចំណតឡាន)","បិទទ្វាររបងមួយចំហៀងនៅម៉ោង 12:30 និងមួយចំហៀងទៀតនៅម៉ោង 12:40 មុនចូលសម្រាក : សូមរំលងការងារនេះ ប្រសិនបើវេនយប់ ៣ មានវេន (វេនយប់ ៣ ជាអ្នកបិទទ្វារ 12:30 និង 1:00)","ពេលដែលបិទទ្វាររបង ត្រូវព្យួរផ្លាកលេខទំនាក់ទំនងនៅមុខទ្វាររបងជាដាច់ខាត (សូមរំលងការងារនេះ ប្រសិនបើមានបុគ្គលិកផ្សេងបានអនុវត្តរួចរាល់)","ធ្វើឯកសារ Inhouse and Departure and Arrival 12am (មើលតាមការជាក់ស្ដែង)","សម្រាប់ភ្ញៀវដែលមានដៃគូ ឬមិត្តភក្តិមកជាមួយ ត្រូវសុំអត្តសញ្ញាណប័ណ្ណ និងប័ណ្ណសម្គាល់ខ្លួនរបស់គាត់ ឬថតរូប និងលេខទំនាក់ទំនងរបស់គាត់ផ្ទាល់ ជៀសវាងមានបញ្ហាកើតឡើង","មុនម៉ោងចូលសម្រាក ត្រូវឆែកមើលតាមជាន់នីមួយៗ រួមទាំងនៅជណ្ដើរ ក្រែងលោភ្លេចបិទភ្លើងនៅកន្លែងណាមួយ រួចមកឆែកមើលនៅខាងមុខអាគារ បរិវេណជុំវិញក្រៅអាគាររាល់ពេលកន្លះម៉ោងម្ដង ចាប់ពីម៉ោង 9:50 យប់ ដល់ម៉ោង 12:10 យប់","អាចសម្រាកបានពេលធ្វើការរួចរាល់ ឬភ្ញៀវចូលអស់ ចាប់ពីម៉ោង 12:45 ដល់ម៉ោង 3:00 ព្រឹក ប៉ុន្តែបើមានភ្ញៀវចូល CHECK IN ឬបញ្ហាណាមួយកើតឡើង សូមជួយសហការជាមួយក្រុមការងារ","បើជួបបញ្ហាការងារណាមួយ ត្រូវដោះស្រាយភ្លាមៗ ឬរាយការណ៍មកថ្នាក់លើភ្លាម","បើវេនយប់ជាប់រវល់ការងារផ្សេងៗ មិនបានធ្វើចំណុចណាមួយខាងលើ ឲ្យវេនព្រឹក និងវេនថ្ងៃបន្តជំនួស","ម៉ោង 5:20 ព្រឹក ត្រូវឆែកមើលទឹកលើពេញឬអត់ ត្រូវថតចូលក្នុងគ្រុបការងារ","ត្រូវផ្ដល់ព័ត៌មានផ្សេងៗដែលវេនយប់ទទួលបាន ឲ្យទៅវេនព្រឹកមុនម៉ោងចប់ការងារ","មុនចប់វេន ត្រូវពិនិត្យជាន់ខាងលើ ហើយទម្លាក់សម្ភារៈបោកគក់ទាំងអស់ (កម្រាលពូក ភួយ ស្រោមខ្នើយ កន្សែង) ចុះមកខាងក្រោម រង់ចាំក្រុមហ៊ុនបោកគក់មកយក (មិនត្រូវទុកនៅតាមច្រករបៀង)"]},
 {"id":"d_n1e","code":"AJ-O1","group":"វេនយប់ ១","name":"ចុងសប្តាហ៍","leave":true,"tasks":["⚠️ ការព្រមាន : ត្រូវចុច ✔ ធ្វើរួច តែការងារដែលបានធ្វើពិតប្រាកដប៉ុណ្ណោះ។ បើមិនបានធ្វើ ត្រូវចុច ✖ មិនបាន ហើយសរសេរមូលហេតុ។ បើចុចថាធ្វើរួច តែមេត្រួតពិនិត្យឃើញថាមិនបានធ្វើ នឹងចាត់ទុកថាខុសវិន័យ ហើយត្រូវទទួលការព្រមាន។","សំអាតបរិវេណកន្លែងទទួលភ្ញៀវ មានដូចជា : ជូតតុ / ជូតសាឡុង / បោសសំអាត","សម្អាតបន្ទប់ទឹកប្រុសរាល់ថ្ងៃ","ស្រោចដើមផ្កានៅកន្លែងទទួលភ្ញៀវ ហ្នឹងនៅហាងកាហ្វេ និងបរិវេណខាងមុខទ្វាររបងរហូតមកដល់ក្នុងស្រោចជុំវិញអគាររាល់ថ្ងៃ លើកលែងភ្លៀងធ្លាក់មក ឬជាប់រវល់ ឬមិត្តរួមការងារស្រោចរួចហើយ","ឆែកមើលបន្ទប់ភ្ញៀវត្រៀមចូល ឆែកមើលបន្ទប់ដែលមិនមានភ្ញៀវ","រង់ចាំភ្ញៀវចូល (CHECK IN) ឬរង់ចាំរហូតដល់ភ្ញៀវចូលអស់","សូមកត់សម្គាល់ថាតើភ្ញៀវនៅក្នុងបន្ទប់ ចេញក្រៅ ឬនាំដៃគូចូល","ជួយសេរ៉េឡានភ្ញៀវចូល ហើយនិងចេញ","បើកភ្លើងនៅហាងកាហ្វេចាប់ពីម៉ោង 6:15 យប់ ដល់បិទវិញនៅម៉ោង 10 យប់","សំអាតកញ្ចក់នៅហាងកាហ្វេ ហើយកញ្ចក់អាងហែលទឹក ថ្ងៃសៅរ៍","ត្រូវឧស្សាហ៍ឆែកមើល កុំព្យូទ័រ / អ៊ីមែល / តេឡេក្រាម / និង messenger ក្រែងមានភ្ញៀវទាក់ទងមក","បន្ថែម : ប្រសិនបើខាងក្រុមរៀបចំបន្ទប់រៀបមិនទាន់ សូមឲ្យវេនល្ងាច ឬវេនយប់ជួយបន្តឲ្យបានរួចរាល់","ត្រូវអង្គុយប្រចាំការនៅកន្លែងច្រកចូលទ្វាររបង ចាប់ពីម៉ោង 7:30 យប់ ដល់ 10:30 យប់ (ប៉ុន្តែប្រសិនបើមានភ្លៀងធ្លាក់ ត្រូវមកអង្គុយចាំនៅចំណតឡាន)","បិទទ្វាររបងមួយចំហៀងនៅម៉ោង 12:30 និងមួយចំហៀងទៀតនៅម៉ោង 12:40 មុនចូលសម្រាក : សូមរំលងការងារនេះ ប្រសិនបើវេនយប់ ៣ មានវេន (វេនយប់ ៣ ជាអ្នកបិទទ្វារ 12:30 និង 1:00)","ពេលដែលបិទទ្វាររបង ត្រូវព្យួរផ្លាកលេខទំនាក់ទំនងនៅមុខទ្វាររបងជាដាច់ខាត (សូមរំលងការងារនេះ ប្រសិនបើមានបុគ្គលិកផ្សេងបានអនុវត្តរួចរាល់)","ធ្វើឯកសារ Inhouse and Departure and Arrival 12am (មើលតាមការជាក់ស្ដែង)","សម្រាប់ភ្ញៀវដែលមានដៃគូ ឬមិត្តភក្តិមកជាមួយ ត្រូវសុំអត្តសញ្ញាណប័ណ្ណ និងប័ណ្ណសម្គាល់ខ្លួនរបស់គាត់ ឬថតរូប និងលេខទំនាក់ទំនងរបស់គាត់ផ្ទាល់ ជៀសវាងមានបញ្ហាកើតឡើង","មុនម៉ោងចូលសម្រាក ត្រូវឆែកមើលតាមជាន់នីមួយៗ រួមទាំងនៅជណ្ដើរ ក្រែងលោភ្លេចបិទភ្លើងនៅកន្លែងណាមួយ រួចមកឆែកមើលនៅខាងមុខអាគារ បរិវេណជុំវិញក្រៅអាគាររាល់ពេលកន្លះម៉ោងម្ដង ចាប់ពីម៉ោង 10:30 យប់ ដល់ម៉ោង 1 ព្រឹក","អាចសម្រាកបានពេលធ្វើការរួចរាល់ ឬភ្ញៀវចូលអស់ ចាប់ពីម៉ោង 12:45 ដល់ម៉ោង 3:00 ព្រឹក ប៉ុន្តែបើមានភ្ញៀវចូល CHECK IN ឬបញ្ហាណាមួយកើតឡើង សូមជួយសហការជាមួយក្រុមការងារ","បើជួបបញ្ហាការងារណាមួយ ត្រូវដោះស្រាយភ្លាមៗ ឬរាយការណ៍មកថ្នាក់លើភ្លាម","បើវេនយប់ជាប់រវល់ការងារផ្សេងៗ មិនបានធ្វើចំណុចណាមួយខាងលើ ឲ្យវេនព្រឹក និងវេនថ្ងៃបន្តជំនួស","ម៉ោង 5:50 ព្រឹក ត្រូវឆែកមើលទឹកលើពេញឬអត់ ត្រូវថតចូលក្នុងគ្រុបការងារ","ត្រូវផ្ដល់ព័ត៌មានផ្សេងៗដែលវេនយប់ទទួលបាន ឲ្យទៅវេនព្រឹកមុនម៉ោងចប់ការងារ","មុនចប់វេន ត្រូវពិនិត្យជាន់ខាងលើ ហើយទម្លាក់សម្ភារៈបោកគក់ទាំងអស់ (កម្រាលពូក ភួយ ស្រោមខ្នើយ កន្សែង) ចុះមកខាងក្រោម រង់ចាំក្រុមហ៊ុនបោកគក់មកយក (មិនត្រូវទុកនៅតាមច្រករបៀង)"]},
 {"id":"d_n2w","code":"AJ-O2","group":"វេនយប់ ២","name":"ការវិភាគប្រចាំថ្ងៃ","leave":true,"tasks":["⚠️ ការព្រមាន : ត្រូវចុច ✔ ធ្វើរួច តែការងារដែលបានធ្វើពិតប្រាកដប៉ុណ្ណោះ។ បើមិនបានធ្វើ ត្រូវចុច ✖ មិនបាន ហើយសរសេរមូលហេតុ។ បើចុចថាធ្វើរួច តែមេត្រួតពិនិត្យឃើញថាមិនបានធ្វើ នឹងចាត់ទុកថាខុសវិន័យ ហើយត្រូវទទួលការព្រមាន។","7:30-7:45 យប់ : ចូលធ្វើការ ទទួលព័ត៌មានពីវេនថ្ងៃ និងបើកភ្លើងបរិវេណខាងក្រោម","7:45-8:00 យប់ : ឆែកមើលបន្ទប់ភ្ញៀវត្រៀមចូល និងបន្ទប់ទំនេរ","8:00-8:15 យប់ : សំអាតបរិវេណកន្លែងទទួលភ្ញៀវ (ជូតតុ / ជូតសាឡុង / បោសសំអាត)","8:15-9:15 យប់ : អង្គុយយាមនៅច្រកចូលទ្វាររបង (ភ្លៀង៖ អង្គុយនៅចំណតឡាន) — ម៉ោង 9:15 ប្រគល់ឲ្យវេនយប់ ៣ យាមបន្ត","9:15-9:35 យប់ : សម្អាតបន្ទប់ទឹកប្រុស","10:00 យប់ : បិទភ្លើងនៅហាងកាហ្វេ","10:00-10:30 យប់ : សំអាតកញ្ចក់នៅហាងកាហ្វេ និងកញ្ចក់អាងហែលទឹក — តែថ្ងៃពុធ និងថ្ងៃសុក្រប៉ុណ្ណោះ","10:30-11:30 យប់ : អង្គុយយាមនៅច្រកចូលទ្វាររបង ជំនួសវេនយប់ ៣ (ភ្លៀង៖ អង្គុយនៅចំណតឡាន) — ម៉ោង 11:30 ប្រគល់ឲ្យវេនយប់ ៣ វិញ","11:30 យប់-12:30 ព្រឹក : ដើរឆែកខាងមុខអាគារ និងបរិវេណជុំវិញក្រៅអាគារ រាល់កន្លះម៉ោងម្ដង (11:30 / 12:00 / 12:30)","12:05-12:25 ព្រឹក : ធ្វើឯកសារ Inhouse / Departure / Arrival (ចន្លោះការដើរឆែក)","12:30-12:45 ព្រឹក : មុនចូលសម្រាក ឆែកតាមជាន់នីមួយៗ និងជណ្ដើរ ក្រែងភ្លេចបិទភ្លើង","12:45-3:00 ព្រឹក : អាចសម្រាកបាន ប៉ុន្តែបើមានភ្ញៀវចូល CHECK IN ឬមានបញ្ហា ត្រូវជួយសហការជាមួយក្រុមការងារ","3:00-4:00 ព្រឹក : ឆែកបញ្ជីភ្ញៀវ បិទភ្លើងដែលមិនចាំបាច់ និងរៀបចំបរិវេណ Reception ខាងមុខ","4:00-4:30 ព្រឹក : ដើរឆែកសន្តិសុខ / អនាម័យជាន់នីមួយៗ និងការចតយានយន្តខាងក្រៅ","05:00 - 05:20 ព្រឹក : ស្រោចផ្កានៅបរិវេណខាងក្រៅ ពីមុខទ្វាររបងរហូតជុំវិញអគារ — រាល់ថ្ងៃ (លើកលែងភ្លៀងធ្លាក់ ឬមិត្តរួមការងារស្រោចរួចហើយ)","05:20 - 05:30 ព្រឹក : ស្រោចដើមផ្កានៅកន្លែងទទួលភ្ញៀវ និងនៅហាងកាហ្វេ — តែថ្ងៃពុធ និងថ្ងៃសុក្រប៉ុណ្ណោះ (ថ្ងៃផ្សេងទៀត មិនបាច់ធ្វើចំណុចនេះទេ)","05:30 - 06:30 ព្រឹក : ដើរត្រួតពិនិត្យចុងក្រោយទាំងខាងក្នុង និងខាងក្រៅអគារ / ផ្ទៀងផ្ទាត់បញ្ជីភ្ញៀវចុងក្រោយ (ភ្ញៀវនៅ / ភ្ញៀវចេញ / ភ្ញៀវនាំដៃគូមក) / សម្អាតតុធ្វើការ និងរៀបចំឯកសារប្រគល់ជូនវេនព្រឹក","06:30 - 06:35 ព្រឹក : ឆែកមើលទឹកលើពេញឬអត់ ហើយថតរូបដាក់ក្នុងគ្រុបការងារ","06:35 - 07:15 ព្រឹក : ពិនិត្យជាន់ខាងលើ ហើយទម្លាក់សម្ភារៈបោកគក់ទាំងអស់ (កម្រាលពូក ភួយ ស្រោមខ្នើយ កន្សែង) ចុះមកខាងក្រោម រង់ចាំក្រុមហ៊ុនបោកគក់មកយក (មិនត្រូវទុកនៅតាមច្រករបៀង)","07:15 - 07:30 ព្រឹក : ប្រគល់ព័ត៌មាន និងឯកសារផ្សេងៗដែលវេនយប់ទទួលបាន ឲ្យទៅវេនព្រឹក មុនចេញពីការងារ","ពេញមួយវេន : រង់ចាំភ្ញៀវចូល (CHECK IN) ជួយសេរ៉េឡានភ្ញៀវ និងកត់សម្គាល់ថាភ្ញៀវនៅក្នុងបន្ទប់ ចេញក្រៅ ឬនាំដៃគូចូល","ពេញមួយវេន : ឧស្សាហ៍ឆែកមើល កុំព្យូទ័រ / អ៊ីមែល / តេឡេក្រាម / messenger ក្រែងមានភ្ញៀវទាក់ទងមក","សម្រាប់ភ្ញៀវដែលមានដៃគូ ឬមិត្តភក្តិមកជាមួយ ត្រូវសុំអត្តសញ្ញាណប័ណ្ណ និងប័ណ្ណសម្គាល់ខ្លួនរបស់គាត់ ឬថតរូប និងលេខទំនាក់ទំនងរបស់គាត់ផ្ទាល់ ជៀសវាងមានបញ្ហាកើតឡើង","បន្ថែម : ប្រសិនបើខាងក្រុមរៀបចំបន្ទប់រៀបមិនទាន់ សូមឲ្យវេនល្ងាច ឬវេនយប់ជួយបន្តឲ្យបានរួចរាល់","បើជួបបញ្ហាការងារណាមួយ ត្រូវដោះស្រាយភ្លាមៗ ឬរាយការណ៍មកថ្នាក់លើភ្លាម","បើវេនយប់ជាប់រវល់ការងារផ្សេងៗ មិនបានធ្វើចំណុចណាមួយខាងលើ ឲ្យវេនព្រឹក និងវេនថ្ងៃបន្តជំនួស"]},
 {"id":"d_n3s","code":"AJ-O3","group":"វេនយប់ ៣","name":"ម្នាក់ឯង","tasks":["⚠️ ការព្រមាន : ត្រូវចុច ✔ ធ្វើរួច តែការងារដែលបានធ្វើពិតប្រាកដប៉ុណ្ណោះ។ បើមិនបានធ្វើ ត្រូវចុច ✖ មិនបាន ហើយសរសេរមូលហេតុ។ បើចុចថាធ្វើរួច តែមេត្រួតពិនិត្យឃើញថាមិនបានធ្វើ នឹងចាត់ទុកថាខុសវិន័យ ហើយត្រូវទទួលការព្រមាន។","8:30-8:45 យប់ : ចូលធ្វើការ ទទួលព័ត៌មានពីវេនមុន និងបើកភ្លើងហាងកាហ្វេ","8:45-9:00 យប់ : ឆែកមើលបន្ទប់ភ្ញៀវត្រៀមចូល និងបន្ទប់ទំនេរ","9:00-9:15 យប់ : សំអាតបរិវេណកន្លែងទទួលភ្ញៀវ (ជូតតុ / ជូតសាឡុង / បោសសំអាត)","9:15 យប់-1:00 ព្រឹក : អង្គុយយាមនៅច្រកចូលទ្វាររបង (ភ្លៀង៖ អង្គុយនៅចំណតឡាន)","10:00 យប់ : បិទភ្លើងនៅហាងកាហ្វេ (ចេញពីទ្វារមួយភ្លែត រួចត្រឡប់មកយាមវិញ)","12:30 ព្រឹក : បិទទ្វាររបងមួយចំហៀង","1:00 ព្រឹក : បិទទ្វាររបងមួយចំហៀងទៀត ហើយព្យួរផ្លាកលេខទំនាក់ទំនងនៅមុខទ្វាររបងជាដាច់ខាត","1:00-2:00 ព្រឹក : ដើរឆែកខាងមុខអាគារ និងបរិវេណជុំវិញក្រៅអាគារ រាល់កន្លះម៉ោងម្ដង (1:00 / 1:30 / 2:00) និងឆែកភ្លើងតាមជាន់","1:05-1:25 ព្រឹក : ធ្វើឯកសារ Inhouse / Departure / Arrival (ចន្លោះការដើរឆែក)","2:00-5:30 ព្រឹក : អាចសម្រាកបាន ប៉ុន្តែបើមានភ្ញៀវចូល CHECK IN ឬមានបញ្ហា ត្រូវជួយសហការជាមួយក្រុមការងារ","5:30-6:00 ព្រឹក : សម្អាតបន្ទប់ទឹកប្រុស និងរៀបចំកន្លែងទទួលភ្ញៀវឲ្យស្អាតមុនវេនព្រឹកមក","06:00 - 06:30 ព្រឹក : ស្រោចផ្កានៅបរិវេណខាងក្រៅ ពីមុខទ្វាររបងរហូតជុំវិញអគារ — រាល់ថ្ងៃ (លើកលែងភ្លៀងធ្លាក់ ឬមិត្តរួមការងារស្រោចរួចហើយ)","06:30 - 06:45 ព្រឹក : ស្រោចដើមផ្កានៅកន្លែងទទួលភ្ញៀវ និងនៅហាងកាហ្វេ — តែថ្ងៃច័ន្ទ និងថ្ងៃព្រហស្បតិ៍ប៉ុណ្ណោះ (ថ្ងៃផ្សេងទៀត មិនបាច់ធ្វើចំណុចនេះទេ)","07:00-07:30 ព្រឹក : ជូតកញ្ចក់នៅហាងកាហ្វេ និងកញ្ចក់អាងហែលទឹក — តែថ្ងៃច័ន្ទ និងថ្ងៃព្រហស្បតិ៍ប៉ុណ្ណោះ","08:00 - 08:15 ព្រឹក : ពិនិត្យជាន់ខាងលើ ហើយទម្លាក់សម្ភារៈបោកគក់ទាំងអស់ (កម្រាលពូក ភួយ ស្រោមខ្នើយ កន្សែង) ចុះមកខាងក្រោម រង់ចាំក្រុមហ៊ុនបោកគក់មកយក (មិនត្រូវទុកនៅតាមច្រករបៀង)","08:15 - 08:20 ព្រឹក : ឆែកមើលទឹកលើពេញឬអត់ ហើយថតរូបដាក់ក្នុងគ្រុបការងារ","08:20 - 08:30 ព្រឹក : ប្រគល់ព័ត៌មាន និងឯកសារផ្សេងៗដែលវេនយប់ទទួលបាន ឲ្យទៅវេនព្រឹក មុនចេញពីការងារ","ពេញមួយវេន : រង់ចាំភ្ញៀវចូល (CHECK IN) ជួយសេរ៉េឡានភ្ញៀវ និងកត់សម្គាល់ថាភ្ញៀវនៅក្នុងបន្ទប់ ចេញក្រៅ ឬនាំដៃគូចូល","ពេញមួយវេន : ឧស្សាហ៍ឆែកមើល កុំព្យូទ័រ / អ៊ីមែល / តេឡេក្រាម / messenger ក្រែងមានភ្ញៀវទាក់ទងមក","បន្ថែម : ប្រសិនបើខាងក្រុមរៀបចំបន្ទប់រៀបមិនទាន់ សូមឲ្យវេនល្ងាច ឬវេនយប់ជួយបន្តឲ្យបានរួចរាល់","សម្រាប់ភ្ញៀវដែលមានដៃគូ ឬមិត្តភក្តិមកជាមួយ ត្រូវសុំអត្តសញ្ញាណប័ណ្ណ និងប័ណ្ណសម្គាល់ខ្លួនរបស់គាត់ ឬថតរូប និងលេខទំនាក់ទំនងរបស់គាត់ផ្ទាល់ ជៀសវាងមានបញ្ហាកើតឡើង","បើជួបបញ្ហាការងារណាមួយ ត្រូវដោះស្រាយភ្លាមៗ ឬរាយការណ៍មកថ្នាក់លើភ្លាម","បើវេនយប់ជាប់រវល់ការងារផ្សេងៗ មិនបានធ្វើចំណុចណាមួយខាងលើ ឲ្យវេនព្រឹក និងវេនថ្ងៃបន្តជំនួស"]},
 {"id":"d_n3t","code":"AJ-O3","group":"វេនយប់ ៣","name":"ជាក្រុម","tasks":["⚠️ ការព្រមាន : ត្រូវចុច ✔ ធ្វើរួច តែការងារដែលបានធ្វើពិតប្រាកដប៉ុណ្ណោះ។ បើមិនបានធ្វើ ត្រូវចុច ✖ មិនបាន ហើយសរសេរមូលហេតុ។ បើចុចថាធ្វើរួច តែមេត្រួតពិនិត្យឃើញថាមិនបានធ្វើ នឹងចាត់ទុកថាខុសវិន័យ ហើយត្រូវទទួលការព្រមាន។","8:30-8:45 យប់ : ចូលធ្វើការ ទទួលព័ត៌មានពីវេនមុន និងបើកភ្លើងហាងកាហ្វេ","8:45-9:00 យប់ : ឆែកមើលបន្ទប់ភ្ញៀវត្រៀមចូល និងបន្ទប់ទំនេរ","9:00-9:15 យប់ : សំអាតបរិវេណកន្លែងទទួលភ្ញៀវ (ជូតតុ / ជូតសាឡុង / បោសសំអាត)","9:15-10:30 យប់ : អង្គុយយាមនៅច្រកចូលទ្វាររបង ជំនួសវេនយប់ ២ (ភ្លៀង៖ អង្គុយនៅចំណតឡាន) — ម៉ោង 10:30 ប្រគល់ឲ្យវេនយប់ ២","10:30-11:00 យប់ : ជូតកញ្ចក់នៅហាងកាហ្វេ និងកញ្ចក់អាងហែលទឹក — តែថ្ងៃច័ន្ទ និងថ្ងៃព្រហស្បតិ៍ប៉ុណ្ណោះ","11:00-11:30 យប់ : ឆែកតាមជាន់ និងទទួលភ្ញៀវ មុនចូលយាមម៉ោង 11:30","11:30 យប់-1:00 ព្រឹក : អង្គុយយាមនៅច្រកចូលទ្វាររបង ជំនួសវេនយប់ ២ (ភ្លៀង៖ អង្គុយនៅចំណតឡាន)","12:30 ព្រឹក : បិទទ្វាររបងមួយចំហៀង","1:00 ព្រឹក : បិទទ្វាររបងមួយចំហៀងទៀត ហើយព្យួរផ្លាកលេខទំនាក់ទំនងនៅមុខទ្វាររបងជាដាច់ខាត","1:30-3:00 ព្រឹក : ដើរឆែកខាងមុខអាគារ និងបរិវេណជុំវិញក្រៅអាគារ រាល់កន្លះម៉ោងម្ដង (1:30 / 2:00 / 2:30 / 3:00)","3:00-5:45 ព្រឹក : អាចសម្រាកបាន ប៉ុន្តែបើមានភ្ញៀវចូល CHECK IN ឬមានបញ្ហា ត្រូវជួយសហការជាមួយក្រុមការងារ","5:45-6:00 ព្រឹក : សម្អាតបន្ទប់ទឹកប្រុស និងរៀបចំកន្លែងទទួលភ្ញៀវឲ្យស្អាតមុនវេនព្រឹកមក","06:00 - 06:30 ព្រឹក : ស្រោចផ្កានៅបរិវេណខាងក្រៅ ពីមុខទ្វាររបងរហូតជុំវិញអគារ — រាល់ថ្ងៃ (លើកលែងភ្លៀងធ្លាក់ ឬមិត្តរួមការងារស្រោចរួចហើយ)","06:30 - 06:45 ព្រឹក : ស្រោចដើមផ្កានៅកន្លែងទទួលភ្ញៀវ និងនៅហាងកាហ្វេ — តែថ្ងៃច័ន្ទ និងថ្ងៃព្រហស្បតិ៍ប៉ុណ្ណោះ (ថ្ងៃផ្សេងទៀត មិនបាច់ធ្វើចំណុចនេះទេ)","08:00 - 08:15 ព្រឹក : ពិនិត្យជាន់ខាងលើ ហើយទម្លាក់សម្ភារៈបោកគក់ទាំងអស់ (កម្រាលពូក ភួយ ស្រោមខ្នើយ កន្សែង) ចុះមកខាងក្រោម រង់ចាំក្រុមហ៊ុនបោកគក់មកយក (មិនត្រូវទុកនៅតាមច្រករបៀង)","08:15 - 08:20 ព្រឹក : ឆែកមើលទឹកលើពេញឬអត់ ហើយថតរូបដាក់ក្នុងគ្រុបការងារ","08:20 - 08:30 ព្រឹក : ប្រគល់ព័ត៌មាន និងឯកសារផ្សេងៗដែលវេនយប់ទទួលបាន ឲ្យទៅវេនព្រឹក មុនចេញពីការងារ","ពេញមួយវេន : រង់ចាំភ្ញៀវចូល (CHECK IN) ជួយសេរ៉េឡានភ្ញៀវ និងកត់សម្គាល់ថាភ្ញៀវនៅក្នុងបន្ទប់ ចេញក្រៅ ឬនាំដៃគូចូល","ពេញមួយវេន : ឧស្សាហ៍ឆែកមើល កុំព្យូទ័រ / អ៊ីមែល / តេឡេក្រាម / messenger ក្រែងមានភ្ញៀវទាក់ទងមក","សម្រាប់ភ្ញៀវដែលមានដៃគូ ឬមិត្តភក្តិមកជាមួយ ត្រូវសុំអត្តសញ្ញាណប័ណ្ណ និងប័ណ្ណសម្គាល់ខ្លួនរបស់គាត់ ឬថតរូប និងលេខទំនាក់ទំនងរបស់គាត់ផ្ទាល់ ជៀសវាងមានបញ្ហាកើតឡើង","បន្ថែម : ប្រសិនបើខាងក្រុមរៀបចំបន្ទប់រៀបមិនទាន់ សូមឲ្យវេនល្ងាច ឬវេនយប់ជួយបន្តឲ្យបានរួចរាល់","បើជួបបញ្ហាការងារណាមួយ ត្រូវដោះស្រាយភ្លាមៗ ឬរាយការណ៍មកថ្នាក់លើភ្លាម","បើវេនយប់ជាប់រវល់ការងារផ្សេងៗ មិនបានធ្វើចំណុចណាមួយខាងលើ ឲ្យវេនព្រឹក និងវេនថ្ងៃបន្តជំនួស"]},
 {"id":"d_house","code":"AJ-H","group":"ផ្នែករៀបចំបន្ទប់ (Housekeeping)","name":"ផ្នែករៀបចំបន្ទប់ (Housekeeping)","tasks":["⚠️ ការព្រមាន : ត្រូវចុច ✔ ធ្វើរួច តែការងារដែលបានធ្វើពិតប្រាកដប៉ុណ្ណោះ។ បើមិនបានធ្វើ ត្រូវចុច ✖ មិនបាន ហើយសរសេរមូលហេតុ។ បើចុចថាធ្វើរួច តែមេត្រួតពិនិត្យឃើញថាមិនបានធ្វើ នឹងចាត់ទុកថាខុសវិន័យ ហើយត្រូវទទួលការព្រមាន។","សម្អាតហាងកាហ្វេ ត្រូវសំអាតគ្រប់កន្លែងមានតុ នៅហាងកាហ្វេ","បោស និងជូតបរិវេណតាមជាន់ និងតាមកាំជណ្ដើររាល់ថ្ងៃ","សំអាតបន្ទប់ទឹកស្រីរាល់ថ្ងៃ","ត្រូវដឹងថាមានភ្ញៀវប៉ុន្មានចេញ / មានភ្ញៀវប៉ុន្មានចូល / និងមានភ្ញៀវប៉ុន្មានគេងត","ឆែកមើលធុងសំរាមតាមជាន់ បើពេញត្រូវផ្លាស់ប្ដូរភ្លាម","ឆែកមើលបន្ទប់ និងរបស់របរនៅក្នុងបន្ទប់ និងរបស់ដែលភ្ញៀវភ្លេចពេលភ្ញៀវចេញ","សំអាតបន្ទប់ដែលភ្ញៀវចេញ និងឆែកមើលឡើងវិញក្រោយសំអាតរួច","ឆែកមើលបន្ទប់ដែលមិនមានភ្ញៀវចូលជារៀងរាល់ថ្ងៃ ថាតើមានធូលី ឬអាចម៍ជីងចក់ឬអត់ បើមានត្រូវសំអាតភ្លាម","បោសសម្អាតនៅតាមវេរ៉ង់ដាខាងក្រៅខាងជើងរាល់ថ្ងៃ","ផ្លាស់ប្ដូរទឹកតាមបន្ទប់ឲ្យបាន ពីរថ្ងៃផ្លាស់ប្ដូរមួយដង","មើលអនាម័យ និងសណ្ដាប់ធ្នាប់គ្រប់ជាន់ទាំងអស់","ត្រូវចូលដាក់អីវ៉ាន់ឱ្យភ្ញៀវ គេងត ឬភ្ញៀវឲ្យសំអាតបន្ទប់","សំអាតនៅស្កាយបាឱ្យបានបីថ្ងៃមួយដង","ស្រោចផ្កានៅតាមជាន់ (3 ថ្ងៃស្រោចម្ដង)","តុនៅមុខជណ្ដើរយន្តត្រូវសម្អាតឱ្យបានរាល់ថ្ងៃ","ប្រសិនបើជួបបញ្ហាណាមួយ ត្រូវដោះស្រាយភ្លាមៗ ឬរាយការណ៍មកខាងអ្នកទទួលភ្ញៀវជាបន្ទាន់","ក្រោយរៀបចំបន្ទប់ភ្ញៀវរួច ត្រូវយកសម្ភារៈបោកគក់ទាំងអស់ (កម្រាលពូក ភួយ ស្រោមខ្នើយ កន្សែង) ទម្លាក់ចុះមកខាងក្រោម រង់ចាំក្រុមហ៊ុនបោកគក់មកយក — មិនត្រូវទុកនៅតាមច្រករបៀង ហើយត្រូវពិនិត្យម្ដងទៀតមុនចប់ការងារ"]},
 {"id":"d_room","group":"","name":"ឆែកបន្ទប់ (Room & Bathroom Checklist)","room":true,"tasks":["⚠️ ការព្រមាន : ត្រូវចុច ✔ ធ្វើរួច តែការងារដែលបានធ្វើពិតប្រាកដប៉ុណ្ណោះ។ បើមិនបានធ្វើ ត្រូវចុច ✖ មិនបាន ហើយសរសេរមូលហេតុ។ បើចុចថាធ្វើរួច តែមេត្រួតពិនិត្យឃើញថាមិនបានធ្វើ នឹងចាត់ទុកថាខុសវិន័យ ហើយត្រូវទទួលការព្រមាន។","ពិនិត្យសភាពទូទៅក្នុងបន្ទប់ ឱ្យស្អាត និងរៀបរយ","ពិនិត្យគ្រែ ខ្នើយ ភួយ និងសន្លឹកគ្រែឱ្យស្អាត","ពិនិត្យម៉ាស៊ីនត្រជាក់ ទូរទស្សន៍ ភ្លើង និង Wi-Fi ឱ្យដំណើរការល្អ","ពិនិត្យធុងសំរាម និងប្តូរកាបូបសំរាមបើចាំបាច់","ពិនិត្យកន្សែងងូតទឹក និងកន្សែងដៃឱ្យស្អាត","ពិនិត្យសាប៊ូ សាប៊ូកក់សក់ និងសម្ភារៈប្រើប្រាស់","ពិនិត្យក្រដាសអនាម័យឱ្យមានគ្រប់គ្រាន់","ពិនិត្យបង្គន់ កន្លែងលាងដៃ និងកញ្ចក់ឱ្យស្អាត","ពិនិត្យទឹក និងបំពង់ទឹកមិនមានការលេចធ្លាយ","ពិនិត្យទឹកដប កែវ និងសម្ភារៈសម្រាប់ភ្ញៀវ","ពិនិត្យកូនសោរ ឬកាតបន្ទប់","ពិនិត្យគ្រឿងសង្ហារឹមក្នុងបន្ទប់ឱ្យស្ថិតក្នុងសភាពល្អ"]}].map(l=>({...l,tasks:l.tasks.map(t=>({id:tid(t),t}))}));
const DUTY_NOTE='សូមបញ្ជាក់សម្រាប់ចំណុចទាំងអស់ ប្រសិនមិនច្បាស់ ឬមិត្តរួមការងារបានធ្វើរួចរាល់ សូមកត់ចំណាំនៅខាងក្រោម។ បុគ្គលិកត្រូវអនុវត្តតាមការណែនាំរបស់ក្រុមហ៊ុនដោយម៉ឺងម៉ាត់។ ករណីមិនអនុវត្តតាម ក្រុមហ៊ុននឹងពន្យារ ឬកាត់ប្រាក់ខែ។';
const ROOM_ISSUES=["ខ្វះកន្សែងជូតដៃ", "ខ្វះកន្សែងងូតទឹក", "រ៉ូប៊ីនេខូច", "ទឹកមិនហូរ", "គន្លឹះទ្វារខូច", "កញ្ចក់បែក", "ភ្លើងមិនភ្លឺ", "ម៉ាស៊ីនត្រជាក់មិនត្រជាក់", "ទូរទស្សន៍មិនដំណើរការ", "សាប៊ូអស់", "ក្រដាសអនាម័យអស់", "ធុងសំរាមពេញ", "គ្រែមិនរៀបចំ", "បន្ទប់មិនស្អាត", "មានក្លិនមិនល្អ", "ផ្សេងទៀត"];
const RC_ROOMS=()=>(typeof ALL_ROOMS!=='undefined'&&ALL_ROOMS.length?ALL_ROOMS:[101,102,103,201,202,203,204,205,206,207,301,302,303,304,305,306,307]).map(String).sort();
let RC={}; /* 🚪 room check: room → {g:'y' guest|'n' no guest, v:'y' fine|'n' fault|'x' not entered, is:[fault index], t:note} */
function wcfg(){ const c=AC().get(); if(!c.work||typeof c.work!=='object') c.work={}; const w=c.work; if(!w.tasks||typeof w.tasks!=='object') w.tasks={}; if(!w.fb||typeof w.fb!=='object') w.fb={}; return w; }
const shifts=()=>AC().get().shifts;
const shiftById=id=>shifts().find(x=>x.id===id)||null;
const staffList=()=>AC().get().staff;
const staffShift=n=>{ const s=staffList().find(x=>x.name===n); return s?shiftById(s.shift):null; };
const mkT=a=>(Array.isArray(a)?a:[]).filter(x=>x&&x.t).map(x=>({id:x.id||tid(x.t),t:String(x.t)}));
const normList=l=>({id:String(l.id),name:String(l.name||'').slice(0,60),shifts:(Array.isArray(l.shifts)?l.shifts:[]).map(String),staff:(Array.isArray(l.staff)?l.staff:[]).map(String),tasks:mkT(l.tasks),room:!!l.room,leave:!!l.leave,group:String(l.group||'').slice(0,60),code:String(l.code||'').slice(0,30)});
/* checklists: each has a name, the shifts / staff it is for, and its tasks (the old "tasks per shift" config is converted on the fly) */
function lists(){ const w=wcfg(); if(Array.isArray(w.lists)&&w.lists.length) return w.lists.map(normList);
  const L=[]; shifts().forEach(sh=>{ const t=mkT([...(w.tasks['*']||[]),...(w.tasks[sh.id]||[])]); if(t.length) L.push({id:'sh_'+sh.id,name:sh.name,shifts:[sh.id],staff:[],tasks:t}); });
  return L.length?L:DEF_LISTS.map(l=>({shifts:[],staff:[],...l})); }
const listById=id=>lists().find(l=>l.id===id)||null;
const titleOf=l=>l.group&&l.group!==l.name?l.group+' · '+l.name:(l.group||l.name);
const lnOf=r=>(r.listName||r.shiftName||'')+(r.room?' · '+r.room:'');
const ANS_LBL={y:'✔ ធ្វើរួច',n:'✖ មិនបាន',na:'— មិនពាក់ព័ន្ធ'};

/* ---------- register the form type in the hub ---------- */
DEFS.work={icon:'📋',short:'ការងារប្រចាំថ្ងៃ',title:'Daily Work Report',full:'របាយការណ៍ការងារប្រចាំថ្ងៃ / Daily Work Report',
  sections:[],sigs:[],onRender:()=>wkRender(),
  paper:r=>wkPaper(r),
  date:r=>r.date||'',room:r=>r.room||'',name:r=>r.staff||'',idn:()=>'',extra:r=>lnOf(r)};
function wkPaper(r){ const rv=REV[r._id]||null; const T=Array.isArray(r.tasks)?r.tasks:[]; const td='style="border:1px solid #ccc;padding:5px"';
  const rows=T.map((t,i)=>{ const a=(r.items&&r.items[t.id])||{}, m=rv&&rv.marks&&rv.marks[t.id]; return `<tr class="avoid"><td ${td}>${i+1}</td><td ${td}>${esc(t.t)}</td><td ${td}>${esc(ANS_LBL[a.v]||'—')}${a.n?'<br><small>'+esc(a.n)+'</small>':''}</td>${rv?`<td ${td}>${m?(m.m==='ok'?'✔':'✖'+(m.n?' '+esc(m.n):''))+(m.f>0?'<br>💵 '+usd(m.f):''):''}</td>`:''}</tr>`; }).join('');
  return `<div class="paper">${paperHead('',dmy(r.date))}${paperBand('DAILY WORK REPORT',lnOf(r))}<div class="pbody"><div class="grid2">${pF('Staff / ឈ្មោះបុគ្គលិក',r.staff)}${pF('Date / ថ្ងៃទី',dmy(r.date)+(r.time?' '+r.time:''))}${r.room?pF('Room / បន្ទប់',r.room+(r.roomStatus?' · '+r.roomStatus:'')):''}${r.leave?pF('Leave time / ម៉ោងចេញ',r.leave):''}</div>
  ${r.issues&&r.issues.length?pF('Problems / បញ្ហា',r.issues.join(', '),true):''}
  <table style="width:100%;border-collapse:collapse;margin:10px 0;font-size:12px"><tr><th ${td}>#</th><th ${td}>ការងារ / Task</th><th ${td}>Staff</th>${rv?`<th ${td}>Boss</th>`:''}</tr>${rows}</table>
  ${r.notes?pF('Notes / ចំណាំ',r.notes,true):''}${rv&&rv.comment?pF('Boss comment / សារពីមេ',rv.comment,true):''}</div>
  ${(P=>P.length?`<div class="pbody"><h4>PHOTOS · រូបថត</h4><div class="photos2">${P.map(([v,c])=>`<figure class="avoid">${pImg(v)}<figcaption>${esc(c)}</figcaption></figure>`).join('')}</div></div>`:'')(photosOf(r))}
  <div class="sigrow avoid">${pCell('Staff / ឈ្មោះ',`<div class="ln">${esc(r.staff||'')}</div>`)}${pCell('Signature / ហត្ថលេខា',`<div class="sigbox">${pImg(r.sig)}</div>`)}${pCell('Date / ថ្ងៃទី',`<div class="ln">${esc(dmy(r.date))}</div>`)}</div>
  <div class="foot">A&amp;J Kampot Boutique · ${esc(r.at?new Date(r.at).toLocaleString('en-GB'):'')} ${r._id?'· '+esc(r._id):''}</div></div>`; }
if(!TABLET_TYPES.includes('work')) TABLET_TYPES.push('work');
if(!QR_TYPES.includes('work')) QR_TYPES.splice(QR_TYPES.indexOf('decl'),0,'work');
setTimeout(()=>{ try{ if($('tabletLinks')&&$('tabletLinks').children.length&&!$('qr_work')) renderTabletLinks(); }catch(e){} },0);

const css=document.createElement('style'); css.textContent=`
.wk-names{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.wk-n{position:relative;border:2px solid var(--line);background:var(--card);border-radius:14px;padding:16px 10px;text-align:center;cursor:pointer;font:inherit;color:var(--ink);min-height:80px}
.wk-n b{display:block;font-size:19px}.wk-n small{display:block;color:var(--mute);margin-top:4px;font-size:13px}.wk-n.done{border-color:var(--ok);background:var(--okbg)}
.wk-n .x{position:absolute;top:4px;right:6px;background:var(--bad);color:#fff;border-radius:99px;min-width:24px;height:24px;line-height:24px;font-size:13px;font-weight:700;padding:0 6px}
.wk-row{border:1px solid var(--line);border-radius:14px;padding:12px;margin:10px 0;background:var(--card)}
.wk-t{font-weight:600;margin-bottom:8px}
.wk-b{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.wk-b button{font:inherit;border:2px solid var(--line);background:#fff;border-radius:12px;padding:12px 4px;cursor:pointer;color:var(--ink);font-size:15px}
.wk-b button.on[data-v=y]{background:var(--okbg);border-color:var(--ok);color:var(--ok);font-weight:700}
.wk-b button.on[data-v=n]{background:var(--badbg);border-color:var(--bad);color:var(--bad);font-weight:700}
.wk-b button.on[data-v=na]{background:var(--brand2);border-color:var(--mute);font-weight:700}
.wk-row input.wk-note{margin-top:8px}
.wk-row.miss{border-color:var(--bad)}
.rc-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:8px}.rc-g button{min-height:50px;font:inherit;font-size:18px;font-weight:700;border:2px solid var(--line);border-radius:12px;background:#fff;color:var(--ink);cursor:pointer}.rc-g button.on{background:var(--ink);border-color:var(--ink);color:#fff}
.rc-ph{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}.rc-p{position:relative;width:104px;height:104px}.rc-p img{width:100%;height:100%;object-fit:cover;border-radius:12px;border:1px solid var(--line)}.rc-p button{position:absolute;top:-6px;right:-6px;width:36px;height:36px;border-radius:50%;border:2px solid #fff;background:var(--bad);color:#fff;font-size:16px;cursor:pointer}
.rc-add{width:104px;height:104px;margin:0;border:2px dashed var(--line);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;background:#fff}.rc-add input{position:absolute;opacity:0;width:1px;height:1px}
.rc-i{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 8px}.rc-i button{min-height:46px;padding:8px 12px;font:inherit;border:2px solid var(--line);border-radius:12px;background:#fff;color:var(--ink);cursor:pointer}.rc-i button.on{background:var(--badbg);border-color:var(--bad);color:var(--bad);font-weight:700}
.wk-fb{border-left:5px solid var(--warn);background:var(--warnbg);border-radius:12px;padding:10px 12px;margin:8px 0}
.wk-fb.seen{opacity:.7}.wk-fb ul{margin:6px 0 0;padding-left:20px}
.wk-warn{border:2px solid var(--bad);border-left-width:8px;background:var(--badbg);color:var(--ink,inherit);border-radius:12px;padding:12px 14px;margin:10px 0}
.wk-warn h4{margin:0 0 6px;color:var(--bad);font-size:18px}.wk-warn ul{margin:6px 0;padding-left:20px}.wk-warn .sig{margin-top:8px;font-weight:700}
.wk-amt{display:inline-block;padding:1px 9px;border-radius:999px;background:var(--bad);color:#fff;font-size:16px}
.wk-reply{margin:0 0 14px;padding:12px 14px;border:2px dashed var(--bad);border-radius:12px;background:var(--card,#fff)}.wk-reply textarea{width:100%;margin:8px 0}
.wk-rem{border:2px solid #d9a400;border-left-width:8px;background:#fff9e0;color:#222;border-radius:12px;padding:12px 14px;margin:10px 0}.wk-rem h4{margin:0 0 6px;color:#7a5b00;font-size:18px}
.wk-names{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:8px 0 12px}
.wk-names button{min-height:58px;padding:12px 10px;border:2px solid var(--line);border-radius:14px;background:var(--card,#fff);color:var(--ink);font:inherit;font-size:18px;font-weight:700;cursor:pointer}
.wk-names button.on{border-color:var(--ok);background:var(--okbg)}.wk-names button.oth{font-size:15px;font-weight:400;border-style:dashed}.wk-names.miss button{border-color:var(--bad)}
.wk-pop{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.5);overflow:auto;padding:16px;display:flex}.wk-pop>div{max-width:620px;width:100%;margin:auto;background:#fff;border-radius:16px;padding:14px}
.wk-praise{border:2px solid var(--ok,#1a7f37);border-left-width:8px;background:#eaf7ee;color:#123;border-radius:12px;padding:12px 14px;margin:10px 0}.wk-praise h4{margin:0 0 6px;color:var(--ok,#1a7f37);font-size:18px}.wk-praise .sig{margin-top:8px;font-weight:700}
.wk-row.wk-warnrow{border:2px solid var(--bad);background:var(--badbg)}.wk-ftag{display:inline-block;margin-top:5px;padding:2px 9px;border-radius:999px;background:#fbeeed;color:var(--bad);font-weight:700;font-size:13px}.wk-wtag{display:block;margin-top:6px;color:var(--bad);font-weight:700;font-size:14px}
.wk-n .w{position:absolute;top:4px;left:6px;font-size:16px}
.wk-done{text-align:center;padding:26px 12px;border-radius:16px;margin:10px 0;font-size:22px;font-weight:700;background:var(--okbg);color:var(--ok)}
td.wk-bad{color:var(--bad);font-weight:600}td.wk-ok{color:var(--ok)}td.wk-warn{color:var(--warn);font-weight:600}
tr.wk-diff td{background:var(--warnbg)}
.wk-cfg textarea{min-height:110px}
.wk-mk{display:flex;gap:6px;flex-wrap:wrap}.wk-mk button{font:inherit;border:2px solid var(--line);background:#fff;border-radius:10px;padding:8px 12px;cursor:pointer}
.wk-mk button.on[data-m=ok]{background:var(--okbg);border-color:var(--ok);color:var(--ok);font-weight:700}
.wk-mk button.on[data-m=fine]{background:var(--bad);border-color:var(--bad);color:#fff;font-weight:700}
.wk-mk button.on[data-m=bad]{background:var(--badbg);border-color:var(--bad);color:var(--bad);font-weight:700}
@media print{.wk-noprint{display:none!important}}
`; document.head.appendChild(css);

/* =====================================================================
   STAFF SIDE
   ===================================================================== */
let GROUP=null, ANS={}, LIST=null, DATE='', doneT=null;
const logGet=()=>jget(LS_LOG,[]).filter(x=>x&&x.id);
const fbOf=n=>{ const a=wcfg().fb[n]; return Array.isArray(a)?a:[]; };
const seenAt=n=>(jget(LS_SEEN,{})||{})[n]||'';
const myNames=()=>jget(LS_ME,[]);
const canon=n=>{ n=String(n||'').trim().replace(/\s+/g,' ').slice(0,40); const k=staffList().find(x=>x.name.toLowerCase()===n.toLowerCase()); return k?k.name:n; };
function wkRender(){
  const host=$('gfBody'); if(!host) return; GROUP=null; LIST=null; ANS={};
  host.innerHTML=`<div id="wkMain"></div><h2 style="margin-top:22px">📋 ថ្ងៃនេះ (ឧបករណ៍នេះ)</h2><div id="wkLog" class="muted"></div>
  <p class="muted" style="font-size:13px">បើអ៊ីនធឺណិតដាច់ របាយការណ៍ទុកក្នុងឧបករណ៍ ហើយផ្ញើទៅមេដោយស្វ័យប្រវត្តិពេលមានអ៊ីនធឺណិតវិញ</p>`;
  drawMain(); drawLog(); wkFlush();
  (async()=>{ const k=deviceKey()||bossKey(); const kt=(typeof TAB==='function'&&TAB()&&TAB().key)?'tab':(typeof staffKey==='function'&&staffKey())?'staff':bossKey()?'boss':(k?'view':'none');
    try{ const j=await api('attCfg',{key:k}); if(j&&j.cfg){ AC().set(j.cfg); window.WK_LOAD='ok/'+kt; } else window.WK_LOAD='nocfg/'+kt; }catch(e){ window.WK_LOAD='err/'+kt+':'+String(e&&e.message||e).slice(0,40); }
    if(!LIST&&$('wkMain')&&!$('wkMain').querySelector('.wk-done')) drawMain(); })();
}
const dutyLists=()=>lists().filter(l=>!l.room), roomLists=()=>lists().filter(l=>l.room);
const groupsOf=()=>{ const g=[]; dutyLists().forEach(l=>{ const k=l.group||l.name; let x=g.find(y=>y.k===k); if(!x) g.push(x={k,lists:[]}); x.lists.push(l); }); return g; };
function drawMain(){
  const box=$('wkMain'); if(!box) return;
  if(LIST) return drawForm(box);
  if(GROUP!==null){ const g0=groupsOf().find(x=>x.k===GROUP); if(g0&&!unlockedG(g0)){ GROUP=null; } else return drawVariants(box); }
  const msgs=myNames().filter(n=>unseenCount(n)).map(n=>`<div class="wk-fb"><b>💬 សារពីមេ — ${esc(n)}</b>${fbList(n)}</div>`).join(''); myNames().forEach(markSeen);
  const t=today(); const sent=new Set(logGet().filter(x=>x.date===t).map(x=>x.list));
  const G=groupsOf(), R=roomLists();
  if(!G.length&&!R.length){ box.innerHTML=`<div class="alert warn">មេមិនទាន់កំណត់បញ្ជីការងារទេ។</div>`; return; }
  const WARNS=activeWarns(), wl=new Set(WARNS.flatMap(x=>[x.list,...(x.lists||[])]));
  const PR=activePraise(); box.innerHTML=`<div class="muted" style="text-align:right;font-size:11px;margin-bottom:-14px">v34 · 🔴${WARNS.length} · 🌟${PR.length} · ${window.WK_LOAD||'…'} · fb ${Object.keys(wcfg().fb||{}).length}/${Object.values(wcfg().fb||{}).reduce((n,a)=>n+(Array.isArray(a)?a.length:0),0)}/${Object.values(wcfg().fb||{}).flat().filter(x=>x&&x.warn).length}</div><h2 style="margin-top:6px">${esc(DEFS.work.full)}</h2>${msgs}
  <div style="text-align:center;font-weight:600;margin-bottom:4px">👇 ជ្រើសវេន / ផ្នែករបស់អ្នក</div>
  <div class="wk-names">${G.map((g,i)=>`<button class="wk-n ${g.lists.every(l=>sent.has(l.id))?'done':''}" onclick="wkGroup(${i})"><b>${unlockedG(g)?'':'🔒 '}${esc(g.k)}</b><small>${g.lists.length>1?g.lists.length+' បែប':g.lists[0].tasks.length+' ការងារ'}</small></button>`).join('')}</div>
  ${R.length?`<h3 style="margin:18px 0 8px">🚪 ឆែកបន្ទប់</h3><div class="wk-names">${R.map(l=>`<button class="wk-n" onclick="wkPickList('${esc(l.id)}')"><b>${esc(titleOf(l))}</b><small>${l.tasks.length} ចំណុច</small></button>`).join('')}</div>`:''}`;
}
const normCode=c=>String(c||'').toUpperCase().replace(/[\s\-_]/g,'').replace(/O/g,'0');
const groupCode=g=>{ const l=g.lists.find(x=>x.code); return l?l.code:''; };
const unlockedG=g=>{ const c=groupCode(g); return !c||normCode((jget(LS_UNL,{})||{})[g.k])===normCode(c); };
window.wkGroup=i=>{ const g=groupsOf()[i]; if(!g) return; GROUP=g.k; ANS={}; DATE=today(); if(!unlockedG(g)) return drawCode(g,i); if(g.lists.length===1) LIST=g.lists[0].id; drawMain(); window.scrollTo(0,0); };
function drawCode(g,i){ const box=$('wkMain'); GROUP=g.k;
  box.innerHTML=`<h2 style="margin-top:6px">🔒 ${esc(g.k)}</h2><p class="muted">សូមវាយលេខកូដនៃវេនរបស់អ្នក (សួរមេ ឬអ្នកគ្រប់គ្រង)</p>
  <input id="wk_code" autocomplete="off" autocapitalize="characters" placeholder="លេខកូដ" style="text-align:center;font-size:22px;letter-spacing:3px" onkeydown="if(event.key==='Enter')wkCodeGo(${i})"><div id="wk_cerr" style="color:var(--bad);margin:6px 0"></div>
  <div class="nav2"><button class="btn alt" onclick="wkBack()">← ត្រលប់ក្រោយ</button><button class="btn big" onclick="wkCodeGo(${i})">🔓 បើក</button></div>`; setTimeout(()=>{ const e=$('wk_code'); if(e) e.focus(); },50); }
window.wkCodeGo=i=>{ const g=groupsOf()[i]; if(!g) return; const v=$('wk_code').value;
  if(normCode(v)!==normCode(groupCode(g))){ $('wk_cerr').textContent='លេខកូដមិនត្រឹមត្រូវ'; $('wk_code').select(); return; }
  const u=jget(LS_UNL,{})||{}; u[g.k]=groupCode(g); jset(LS_UNL,u); GROUP=g.k; if(g.lists.length===1) LIST=g.lists[0].id; drawMain(); window.scrollTo(0,0); };
/* 🌙 night 3 "alone" list only when night 2 is off (owner, Dec 2026).
   Staff side: the attendance log kept on this tablet (🕒, last 3 days) shows a night-2 check-in in the last 14 h → refuse; otherwise ask.
   Boss side: an "alone" report on a date that also has a night-2 report is flagged. */
const ALONE='d_n3s', N2='d_n2w';
function night2Here(){ let L=[]; try{ L=JSON.parse(localStorage.getItem('ajatt_log')||'[]'); }catch(e){}
  const E2=endOf(N2)||'07:30', since=Date.now()-14*36e5; const last={};
  L.filter(x=>x&&x.at&&Date.parse(x.at)>=since).sort((a,b)=>String(a.at).localeCompare(String(b.at))).forEach(x=>{ last[x.staff]=x.act; });
  return Object.keys(last).find(n=>last[n]==='in'&&(staffEnd(n)||{}).e===E2)||''; }
function aloneOk(){ const n2=night2Here();
  if(n2){ alert(`🌙 យប់នេះវេនយប់ ២ (${n2}) មានវេន បាន Check In រួចហើយ។\nសូមជ្រើស «ជាក្រុម» — មិនអាចប្រើបញ្ជី «ម្នាក់ឯង» បានទេ។`); return false; }
  return confirm('🌙 បញ្ជី «ម្នាក់ឯង» ប្រើតែយប់ដែលវេនយប់ ២ ឈប់ប៉ុណ្ណោះ។\n\nយប់នេះវេនយប់ ២ ឈប់មែនទេ?\n(បើវេនយប់ ២ ធ្វើការ សូមចុច Cancel ហើយជ្រើស «ជាក្រុម»)'); }
window.wkPickList=id=>{ if(id===ALONE&&!aloneOk()) return; LIST=id; ANS={}; DATE=today(); drawMain(); window.scrollTo(0,0); };
function drawVariants(box){
  const g=groupsOf().find(x=>x.k===GROUP); if(!g){ GROUP=null; return drawMain(); }
  box.innerHTML=`<h2 style="margin-top:6px">${esc(g.k)}</h2><div style="text-align:center;font-weight:600;margin-bottom:8px">👇 ជ្រើសបែបទម្រង់</div>
  <div class="wk-names">${g.lists.map(l=>`<button class="wk-n" onclick="wkPickList('${esc(l.id)}')"><b>${esc(l.name)}</b><small>${l.id===ALONE?'ប្រើតែយប់ដែលវេនយប់ ២ ឈប់':l.id==='d_n3t'?'ពេលវេនយប់ ២ ធ្វើការ':l.tasks.length+' ការងារ'}</small></button>`).join('')}</div>
  <div class="nav2"><button class="btn alt" onclick="wkBack()">← ត្រលប់ក្រោយ</button></div>`;
}
window.wkBack=()=>{ const g=groupsOf().find(x=>x.k===GROUP); if(LIST&&g&&g.lists.length>1){ LIST=null; } else { LIST=null; GROUP=null; } ANS={}; drawMain(); window.scrollTo(0,0); };
const unseenCount=n=>fbOf(n).filter(x=>String(x.at)>seenAt(n)).length;
const fbList=n=>fbOf(n).slice(0,3).map(x=>`<div style="margin-top:6px"><b>${esc(dayName(x.d))} ${esc(fmtD(x.d))}${x.s?' · '+esc(x.s):''}</b>${x.m?`<div style="white-space:pre-wrap">${esc(x.m)}</div>`:''}${x.bad&&x.bad.length?`<div>❌ ការងារដែលមេឃើញថាមិនត្រឹមត្រូវ៖</div><ul>${x.bad.map(b=>`<li>${esc(b)}</li>`).join('')}</ul>`:''}</div>`).join('');
/* ---------- 🔴 warnings (boss review with a warning level) ----------
   shown in red on the main page and inside the checklist they belong to, for WARN_DAYS days */
const WARN_DAYS=30, KH_NUM=n=>String(n).replace(/\d/g,d=>'០១២៣៤៥៦៧៨៩'[d]);
function activeWarns(listId){ const w=wcfg(), out=[], lim=pp(new Date(Date.now()-WARN_DAYS*864e5)).date;
  Object.keys(w.fb||{}).forEach(n=>{ (Array.isArray(w.fb[n])?w.fb[n]:[]).forEach(x=>{ if(x&&x.warn>0&&String(x.d||'')>=lim&&(!listId||x.list===listId||(Array.isArray(x.lists)&&x.lists.includes(listId)))) out.push({...x,staff:n}); }); });
  return out.sort((a,b)=>String(b.at).localeCompare(String(a.at))); }
function activePraise(listId){ const w=wcfg(), out=[], lim=pp(new Date(Date.now()-WARN_DAYS*864e5)).date;
  Object.keys(w.fb||{}).forEach(n=>{ (Array.isArray(w.fb[n])?w.fb[n]:[]).forEach(x=>{ if(x&&x.praise>0&&String(x.d||'')>=lim&&(!listId||x.list===listId||(Array.isArray(x.lists)&&x.lists.includes(listId)))) out.push({...x,staff:n}); }); });
  return out.sort((a,b)=>String(b.at).localeCompare(String(a.at))); }
function praiseLetter(x){
  return `<div class="wk-praise"><h4>🌟 លិខិតសរសើរ និងថ្លែងអំណរគុណ</h4>
  <div><b>ជូនចំពោះ៖</b> ${esc(x.staff)} — ${esc(x.s||'')}</div>
  ${x.m?`<div style="margin-top:6px;white-space:pre-wrap">${esc(x.m)}</div>`:''}
  <div class="sig">គណៈគ្រប់គ្រង A&J Kampot Boutique</div></div>`; }
function warnLetter(x){
  const L=KH_NUM(x.warn||1);
  return `<div class="wk-warn"><h4>🔴 លិខិតព្រមានលើកទី ${L}</h4>
  <div><b>ជូនចំពោះ៖</b> ${esc(x.staff)} — ${esc(x.s||'')}</div>
  ${x.bad&&x.bad.length?`<div style="margin-top:6px">ក្រុមហ៊ុនបានត្រួតពិនិត្យឃើញថា នៅ${esc(dayName(x.d))} ទី ${esc(fmtD(x.d))} លោកអ្នកបានចុច ✔ ធ្វើរួច លើការងារខាងក្រោម ប៉ុន្តែការងារនេះមិនត្រូវបានអនុវត្តពិតប្រាកដទេ៖</div><ul>${x.bad.map(b=>`<li>${esc(b)}</li>`).join('')}</ul>
  <div>យោងតាមលក្ខខណ្ឌនៃបញ្ជីការងារ ការចុចថាធ្វើរួច ខណៈដែលមិនបានធ្វើ ត្រូវចាត់ទុកថាជាការខុសវិន័យ។ ដូច្នេះ ក្រុមហ៊ុនសូមចេញលិខិតព្រមានលើកទី ${L} នេះ។</div>`:`<div style="margin-top:6px">ក្រុមហ៊ុនបានត្រួតពិនិត្យការងារនៅ${esc(dayName(x.d))} ទី ${esc(fmtD(x.d))} ហើយឃើញថាលោកអ្នកមិនបានអនុវត្តការងារតាមគោលការណ៍របស់ក្រុមហ៊ុន ដូចមានរៀបរាប់ខាងក្រោម។ ដូច្នេះ ក្រុមហ៊ុនសូមចេញលិខិតព្រមានលើកទី ${L} នេះ។</div>`}
  <div style="margin-top:6px">សូមអនុវត្តការងារនីមួយៗឱ្យបានត្រឹមត្រូវ ហើយចុច ✔ តែការងារដែលបានធ្វើរួចពិតប្រាកដប៉ុណ្ណោះ។ ប្រសិនបើកើតឡើងម្តងទៀត ក្រុមហ៊ុននឹងអនុវត្តវិធានការបន្ថែម តាមវិធានវិន័យរបស់ក្រុមហ៊ុន។</div>
  ${x.m?`<div style="margin-top:6px;white-space:pre-wrap"><b>${x.bad&&x.bad.length?'សារបន្ថែមពីគណៈគ្រប់គ្រង៖':'មូលហេតុ និងវិធានការ៖'}</b> ${esc(x.m)}</div>`:''}
  <div class="sig">គណៈគ្រប់គ្រង A&J Kampot Boutique</div></div>`; }
function markWarnRows(listId){ activeWarns(listId).forEach(x=>{ (x.badIds||[]).forEach(id=>{ const row=$('wr_'+id); if(!row) return; row.classList.add('wk-warnrow');
  const t=row.querySelector('.wk-t'); if(t) t.insertAdjacentHTML('beforeend',`<span class="wk-wtag">🔴 ព្រមានលើកទី ${KH_NUM(x.warn)} — ${esc(x.staff)} (${esc(fmtD(x.d))}) — ការងារនេះមិនត្រូវបានអនុវត្តពិតប្រាកដ។ សូមធ្វើឱ្យបានត្រឹមត្រូវ ហើយចុច ✔ តែពេលធ្វើរួចពិតប្រាកដ។</span>`); }); }); }
/* ---------- 💛 reminders (boss message in a review, not a warning) ----------
   shown when the staff member's name is in the name box, in every checklist, for REM_DAYS days; pops up until "I have read it" is tapped on this device.
   x.names = other spellings of the same person, so reports never have to be renamed. One wrong letter in a long name still matches. */
const REM_DAYS=7, CM_MAX=2000, LS_REM='ajwork_rem';
const remKey=x=>String(x.ref)+'|'+String(x.at);
function near1(a,b){ if(a===b) return true; if(Math.min(a.length,b.length)<7||Math.abs(a.length-b.length)>1||a[0]!==b[0]) return false;
  let i=0; while(i<a.length&&a[i]===b[i]) i++; const A=a.slice(i), B=b.slice(i);
  return A.slice(1)===B.slice(1)||A.slice(1)===B||A===B.slice(1); }
/* another spelling → the linked main name (💬 alias, or the links the boss saved in ប្រាក់ខែ) */
const linkOf=n=>{ const w=wcfg(), k=nk(n); return (w.repAlias||{})[k]||(w.alias||{})[k]||n; };
const remId=n=>nmKey(linkOf(n));
const remFor=(n,x)=>{ const k=remId(n); return k.length>=2&&[x.staff,...(Array.isArray(x.names)?x.names:[])].some(m=>{ const y=remId(m); return !!y&&near1(k,y); }); };
function activeRems(n){ const w=wcfg(), lim=Date.now()-REM_DAYS*864e5, out=[]; if(!String(n||'').trim()) return out;
  Object.keys(w.fb).forEach(s=>fbOf(s).forEach(x=>{ if(x&&x.rem&&x.m&&!(x.warn>0)&&Date.parse(x.at)>=lim){ const y={...x,staff:s}; if(remFor(n,y)) out.push(y); } }));
  return out.sort((a,b)=>String(b.at).localeCompare(String(a.at))); }
const remLetter=x=>`<div class="wk-rem"><h4>💛 សាររំលឹក</h4><div style="white-space:pre-wrap">${esc(x.m)}</div></div>`;
let remT=null;
/* ---------- ✍️ staff answer to a warning ----------
   sent as a 'work' record with reply:true and ref = the reviewed report, through the same offline queue; the boss sees it in 🔎 of that report. */
const LS_RP='ajwork_reply', RP_MAX=600;
const rpKey=x=>remKey(x), rpEl=k=>[...document.querySelectorAll('.wk-reply')].find(e=>e.dataset.k===k);
function replyBox(x){ const k=rpKey(x), o=jget(LS_RP,{})[k];
  return `<div class="wk-reply" data-k="${esc(k)}"><b>✍️ បើអ្នកមានមូលហេតុ សូមប្រាប់ក្រុមហ៊ុន</b>
  ${o?`<div class="alert ok" style="margin:6px 0">✅ បានផ្ញើហើយ (${esc(o.t)})<div style="white-space:pre-wrap;margin-top:4px">${esc(o.m)}</div></div>`:`<textarea rows="3" maxlength="${RP_MAX}" placeholder="ឧ. ម៉ោងនោះមានភ្ញៀវចូល ខ្ញុំកំពុងជួយ Check-in"></textarea><button type="button" class="btn" onclick="wkReplySend(this)">📨 ផ្ញើមូលហេតុ</button>`}</div>`; }
window.wkReplyGo=k=>{ const e=rpEl(k); if(!e) return; e.scrollIntoView({behavior:'smooth',block:'center'}); const t=e.querySelector('textarea'); if(t) t.focus({preventScroll:true}); };
window.wkReplySend=b=>{ const el=b.closest('.wk-reply'), k=el.dataset.k, m=el.querySelector('textarea').value.trim().slice(0,RP_MAX); if(!m){ el.querySelector('textarea').focus(); return alert('សូមសរសេរមូលហេតុ'); }
  const x=activeWarns().find(w=>rpKey(w)===k); if(!x) return; const now=new Date(), p=pp(now), id=device()+'-r'+now.getTime().toString(36);
  const Q=jget(LS_Q,{}); Q[id]={type:'work',reply:true,ref:String(x.ref),staff:x.staff,listName:'✍️ មូលហេតុ',date:p.date,time:p.time,at:now.toISOString(),ci:p.date,ciAt:now.toISOString(),device:device(),tasks:[],items:{},notes:m}; jset(LS_Q,Q);
  const S0=jget(LS_RP,{}); S0[k]={m,t:fmtD(p.date)+' '+p.time}; jset(LS_RP,S0); el.outerHTML=replyBox(x); wkFlush(); };
function remPop(){ if(document.querySelector('.wk-pop')||!LIST) return; const e=$('wk_name'); if(!e) return; const read=jget(LS_REM,[]), R=activeRems(e.value).filter(x=>!read.includes(remKey(x))); if(!R.length) return;
  const ov=document.createElement('div'); ov.className='wk-pop'; ov.innerHTML=`<div role="dialog" aria-modal="true">${R.map(remLetter).join('')}<button type="button" class="btn big" style="width:100%">✅ ខ្ញុំបានអានហើយ</button></div>`;
  ov.querySelector('button').onclick=()=>{ jset(LS_REM,[...R.map(remKey),...jget(LS_REM,[])].slice(0,60)); ov.remove(); };
  document.body.appendChild(ov); e.blur(); ov.querySelector('button').focus({preventScroll:true}); }
const markSeen=n=>{ const fb=fbOf(n); if(fb.length){ const s=jget(LS_SEEN,{}); s[n]=fb[0].at; jset(LS_SEEN,s); } };
/* a task line starting with 🔧 is a maintenance task: shown inside a collapsible box below the shift's normal tasks */
const isMnt=x=>/^\s*🔧/.test(String(x&&x.t||''));
const mntTxt=t=>String(t).replace(/^\s*🔧\s*(Maintenance\s*[:：]\s*)?/i,'');
const wkRows=(A,p)=>A.map((x,i)=>`<div class="wk-row" id="wr_${x.id}"><div class="wk-t">${p}${i+1}. ${esc(p?mntTxt(x.t):x.t)}</div><div class="wk-b">${['y','n','na'].map(v=>`<button type="button" data-v="${v}" onclick="wkSet('${x.id}','${v}')">${ANS_LBL[v]}</button>`).join('')}</div><input class="wk-note hide" id="wn_${x.id}" placeholder="មូលហេតុ / ចំណាំ (ចាំបាច់)" oninput="wkNote('${x.id}',this.value)"></div>`).join('');
/* ---------- ⏰ end-of-shift window (owner, Dec 2026): a daily list can be sent only from END_WIN min before the shift ends.
   End time per list: cfg.work.ends[listId] (boss sets it in 📋 → ⏰), else END_DEF; no end time = no limit. Room checklists never limited. */
const END_WIN=10, LATE_OK=6*60, END_DEF={d_morning:'16:30',d_n2w:'07:30',d_n3s:'08:30',d_n3t:'08:30'};
const tMin=t=>{ const m=String(t||'').match(/^(\d{1,2}):(\d{2})/); return m?(+m[1])*60+(+m[2]):null; };
const endOf=id=>{ const e=(wcfg().ends||{})[id]; return e===''?'':(e||END_DEF[id]||''); };
/* minutes from time t until end E (0–1439); early = more than END_WIN before, but not after the shift has ended */
const untilEnd=(t,E)=>{ const a=tMin(t), b=tMin(E); return a==null||b==null?null:(b-a+1440)%1440; };
const isEarly=(t,E)=>{ const d=untilEnd(t,E); return d!=null&&d>END_WIN&&d<1440-LATE_OK; };
/* the staff member's own end time from 🕒 attendance (staff → shift, or own hours; other names linked in 💬 by alias) comes first */
const nk=n=>String(n||'').replace(/[\u200b-\u200d]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
function staffEnd(n){ const c=AC().get()||{}, al=(c.work||{}).alias||{}, m=nk(al[nk(n)]||n); const s=(c.staff||[]).find(x=>nk(x.name)===m); if(!s) return null;
  const sh=(c.shifts||[]).find(x=>x.id===s.shift); const e=s.end||(sh&&sh.end)||''; return e?{e,who:s.name}:null; }
const halfOut=n=>!!(n&&window.ajHalfOut&&ajHalfOut(n)); /* 🌓 leaving after half a shift (🕒 attendance) → no end-time limit */
const endFor=(n,id)=>{ const s=n&&staffEnd(n); return s?s.e:endOf(id); };
function endNote(li,n){ const el=$('wk_end'); if(!el) return; if(halfOut(n)){ el.innerHTML='<div class="alert ok" style="margin:8px 0">🌓 អ្នកបានកត់ហេតុផលចេញមុនម៉ោងហើយ — ផ្ញើរបាយការណ៍បានឥឡូវ។ ការងារដែលមិនទាន់ដល់ម៉ោង ចុច «— មិនពាក់ព័ន្ធ»។</div>'; return; } const s=n&&staffEnd(n), E=s?s.e:endOf(li.id);
  el.innerHTML=E?`<div class="alert ok" style="margin:8px 0">⏰ ម៉ោងចេញ${s?' របស់ <b>'+esc(s.who)+'</b> (តាម 🕒 វត្តមាន)':''} <b>${esc(E)}</b> — ផ្ញើរបាយការណ៍បានចាប់ពីម៉ោង <b>${esc(openAt(E))}</b> (មុនម៉ោងចេញ ${END_WIN} នាទី)។ ធីកការងារតាមម៉ោងដែលបានធ្វើពិតប្រាកដ។</div>`:''; }
const openAt=E=>{ const b=tMin(E)-END_WIN; const m=(b+1440)%1440; return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); };
function drawForm(box){
  const li=listById(LIST); if(!li){ LIST=null; return drawMain(); } const T=li.tasks;
  box.innerHTML=`<h2 style="margin-top:6px">${esc(titleOf(li))}</h2>
  <div id="wk_pick"></div><div class="fg"><label id="wk_nameL">ឈ្មោះរបស់អ្នក *<input id="wk_name" oninput="wkMine()" autocomplete="off" placeholder="វាយឈ្មោះពេញរបស់អ្នក"></label><label>ថ្ងៃទី<input type="date" id="wk_d" value="${esc(DATE)}"></label></div><div id="wk_letters"></div>
  ${li.room?`<div id="wk_rc"></div><h3>បញ្ជីពិនិត្យបន្ទប់</h3>`:''}
  ${li.room?'':'<div id="wk_end"></div>'}
  ${T.length?wkRows(T.filter(x=>!isMnt(x)),''):`<div class="alert warn">មេមិនទាន់កំណត់ការងារក្នុងបញ្ជីនេះទេ។</div>`}
  ${T.some(isMnt)?`<details class="wk-mnt" id="wk_mnt" style="margin:12px 0;border:2px solid #c9a227;border-radius:12px;padding:8px 10px;background:#fffbea"><summary style="font-weight:700;font-size:17px;cursor:pointer;padding:6px 0">🔧 Maintenance — ចុចទីនេះ ដើម្បីមើលការងារ (${T.filter(isMnt).length})</summary><div class="note" style="margin:6px 0">ការងារ Maintenance ធ្វើរួមជាមួយការងារវេនខាងលើ។ ត្រូវឆ្លើយគ្រប់ចំណុច — ថ្ងៃដែលមិនមែនជាថ្ងៃកំណត់ ចុច “— មិនពាក់ព័ន្ធ”។</div>${wkRows(T.filter(isMnt),'M')}</details>`:''}
  <label>ចំណាំបន្ថែម (បើមាន)<textarea id="wk_notes" rows="3" placeholder="បញ្ហា ឬអ្វីដែលមេគួរដឹង"></textarea></label>
  ${li.leave?`<label>ម៉ោងចេញពីការងារ<input type="time" id="wk_leave"></label>`:''}
  ${li.room?'':`<div class="note">${esc(DUTY_NOTE)}</div><label class="check" style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="wk_agree" style="width:auto;margin:0"><span>ខ្ញុំបានអាន និងយល់ព្រមទទួលស្គាល់លក្ខខណ្ឌខាងលើ *</span></label>`}
  <h3>✍️ ហត្ថលេខា / Signature *</h3><div class="sigwrap"><canvas id="wk_sig"></canvas><div class="ph">✍️ ស៊ីញ៉េនៅទីនេះ / Sign here</div></div>
  <div class="row" style="margin-top:8px"><button class="btn alt sm" onclick="sigClear('wk_sig')">លុប / Clear</button></div>
  <div class="nav2"><button class="btn alt" onclick="wkBack()">← ត្រលប់ក្រោយ</button><button class="btn big" id="wkSend" onclick="wkSubmit()">✅ ផ្ញើរបាយការណ៍</button></div><div id="wk_early"></div>`;
  RC={}; if(li.room) rcDraw();
  drawPick(); if(!staffList().length) AC().load(deviceKey()||bossKey()).then(()=>{ if($('wk_pick')&&!$('wk_name').value&&staffList().length) drawPick(); });
  initSig('wk_sig'); setTimeout(()=>sigResize('wk_sig'),30); wkMine(); fineTags(li);
}
/* 🚪 each room gets its own answer, so the boss can compare what two people wrote about the same room. Staff never see here what somebody else reported. */
const rcSel=()=>Object.keys(RC).sort();
function rcDraw(focus){ const el=$('wk_rc'); if(!el) return; const F={}; RC_ROOMS().forEach(r=>(F[r[0]]=F[r[0]]||[]).push(r));
  const b=(r,k,v,t)=>`<button type="button" id="rc${r}${k}${v}" class="${RC[r][k]===v?'on':''}" data-v="${v==='x'||k==='g'?'na':v}" aria-pressed="${RC[r][k]===v}" onclick="rcSet('${r}','${k}','${v}')">${t}</button>`;
  el.innerHTML=`<h3>🚪 ចុចបន្ទប់ដែលអ្នកបានឆែក *</h3><div class="note">ចុចតែបន្ទប់ដែលអ្នកបានទៅមើលពិតប្រាកដ។ សរសេរតាមអ្វីដែលអ្នកឃើញផ្ទាល់ភ្នែក។</div>${Object.keys(F).map(f=>`<div style="margin:10px 0 4px;font-weight:700">ជាន់ទី ${esc(f)}</div><div class="rc-g">${F[f].map(r=>`<button type="button" id="rcr${r}" class="${RC[r]?'on':''}" aria-pressed="${!!RC[r]}" onclick="rcRoom('${r}')">${r}</button>`).join('')}</div>`).join('')}
  ${rcSel().map(r=>{ const o=RC[r]; return `<div class="wk-row" id="rcc${r}" style="margin-top:12px"><div class="wk-t" style="font-size:19px">បន្ទប់ ${r}</div><div class="wk-b" style="grid-template-columns:repeat(2,1fr)">${b(r,'g','y','🧑 មានភ្ញៀវ')}${b(r,'g','n','គ្មានភ្ញៀវ')}</div><div class="wk-b" style="margin-top:8px">${b(r,'v','y','✔ គ្មានបញ្ហា')}${b(r,'v','n','⚠️ មានបញ្ហា')}${b(r,'v','x','មិនបានចូល')}</div>${o.v==='n'?`<div class="rc-i">${ROOM_ISSUES.map((x,i)=>`<button type="button" id="rci${r}_${i}" class="${o.is.includes(i)?'on':''}" aria-pressed="${o.is.includes(i)}" onclick="rcIss('${r}',${i})">${esc(x)}</button>`).join('')}</div><input id="rct${r}" maxlength="100" placeholder="សរសេរបន្ថែម (បើមាន)" value="${esc(o.t)}" oninput="rcTxt('${r}',this.value)">`:''}${rcPhotos(r)}</div>`; }).join('')}`;
  if(focus&&$(focus)) $(focus).focus({preventScroll:true}); }
window.rcRoom=r=>{ if(RC[r]){ const o=RC[r]; if((o.is.length||o.t||o.ph.length)&&!confirm(`លុបចម្លើយបន្ទប់ ${r}?`)) return; delete RC[r]; } else RC[r]={g:'',v:'',is:[],t:'',ph:[],np:false}; rcDraw('rcr'+r); };
window.rcSet=(r,k,v)=>{ RC[r][k]=v; rcDraw('rc'+r+k+v); };
window.rcIss=(r,i)=>{ const a=RC[r].is, p=a.indexOf(i); if(p<0) a.push(i); else a.splice(p,1); rcDraw('rci'+r+'_'+i); };
window.rcTxt=(r,v)=>{ RC[r].t=v; };
const rcBad=()=>{ for(const r of rcSel()){ const o=RC[r]; const m=!o.g?'សូមចុច មានភ្ញៀវ ឬ គ្មានភ្ញៀវ':!o.v?'សូមចុច គ្មានបញ្ហា / មានបញ្ហា / មិនបានចូល':o.v==='n'&&!o.is.length?'សូមជ្រើសបញ្ហា':o.v==='n'&&o.is.includes(ROOM_ISSUES.length-1)&&!o.t.trim()?'សូមសរសេរថាបញ្ហាអ្វី':o.v==='n'&&!o.ph.length&&!o.np?'សូមថតរូបបញ្ហា (បើថតមិនបាន សូមធីក «ថតរូបមិនបាន»)':''; if(m) return [r,m]; } return null; };
const rcRec=()=>{ const P={}; let pn=0; const S=rcSel(), rc=S.map(r=>{ const o=RC[r], n=o.v==='n', t=o.t.trim(); return {r,g:o.g,v:o.v,...(n?{is:o.is.slice().sort((a,b)=>a-b).map(i=>ROOM_ISSUES[i]),...(t?{t}:{}),...(o.np&&!o.ph.length?{np:1}:{})}:{}),...(o.v!=='x'&&o.ph.length?{ph:o.ph.map(d=>{ const k='photo'+(++pn); P[k]=d; return k; })}:{})}; }), L=(t,f)=>{ const x=rc.filter(f).map(o=>o.r); return x.length?t+' '+x.join(', '):''; };
  return {room:S.join('-'),roomStatus:[L('មានភ្ញៀវ',o=>o.g==='y'),L('គ្មានភ្ញៀវ',o=>o.g==='n'),L('មិនបានចូល',o=>o.v==='x')].filter(Boolean).join(' · '),issues:rc.filter(o=>o.v==='n').map(o=>o.r+': '+o.is.join(', ')+(o.t?' ('+o.t+')':'')),rc,...P}; };
/* 👤 staff tap their name (the list in 🕒 វត្តមាន) instead of typing it, so one person always has one spelling. Nobody is chosen beforehand: tablets are shared.
   Typing stays for a person who is not in the list yet, and when the list could not be loaded. */
function drawPick(){ const S=staffList(), el=$('wk_pick'); if(!el) return; $('wk_nameL').classList.toggle('hide',S.length>0); if(!S.length){ el.innerHTML=''; return; }
  el.innerHTML=`<h3 style="margin-bottom:4px">👤 ចុចជ្រើសឈ្មោះរបស់អ្នក *</h3><div class="wk-names" id="wk_names">${S.map((x,i)=>`<button type="button" aria-pressed="false" onclick="wkPickName(${i})">${esc(x.name)}</button>`).join('')}<button type="button" class="oth" aria-pressed="false" onclick="wkPickName(-1)">✏️ ឈ្មោះខ្ញុំមិនមានក្នុងបញ្ជី</button></div>`; }
window.wkPickName=i=>{ const x=staffList()[i], e=$('wk_name'); if(!e) return; $('wk_names').classList.remove('miss');
  document.querySelectorAll('#wk_names button').forEach((b,j,L)=>{ const on=i<0?j===L.length-1:j===i; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); });
  $('wk_nameL').classList.toggle('hide',!!x); e.value=x?x.name:''; if(!x) e.focus(); wkMine(); };
/* a typed spelling that belongs to someone in the list is saved under the name in the list */
const pickedName=v=>{ const n=canon(linkOf(v)), k=nmKey(n); if(!k) return n; const s=staffList().find(x=>nmKey(x.name)===k)||staffList().find(x=>near1(nmKey(x.name),k)); return s?s.name:n; };
/* 💵 night checklists: the fine (page 2 of the work rules) next to each task, and the most this list can cost, before staff tick anything */
function fineTags(li){ if(!window.ajFine) return; const got=new Map();
  const FL=ajFineList(li.tasks.map(t=>t.t),li.group||li.name); li.tasks.forEach((t,i)=>{ const f=FL[i]; if(!f) return; got.set(f.id,f.a); const el=document.querySelector('#wr_'+t.id+' .wk-t');
    if(el) el.insertAdjacentHTML('beforeend',`<br><span class="wk-ftag">💵 មិនធ្វើ (គ្មានមូលហេតុ) = ពិន័យ $${f.a.toFixed(2)}</span>`); });
  if(!got.size) return; const sum=[...got.values()].reduce((a,b)=>a+b,0), first=document.querySelector('#wkBody .wk-row,.wk-row');
  if(first) first.insertAdjacentHTML('beforebegin',`<div class="alert warn" style="margin:8px 0">💵 ការងារណាមិនបានធ្វើ ដោយគ្មានមូលហេតុសមស្រប ត្រូវពិន័យតាមតម្លៃក្បែរការងារនោះ (តាម «📜 ច្បាប់ការងារ» សន្លឹកទី ២)។ បើមិនធ្វើទាំងអស់ ពិន័យអតិបរមា <b>$${sum.toFixed(2)}</b> ក្នុងមួយវេន។ ការងារមួយដែលមានច្រើនបន្ទាត់ គិតពិន័យតែម្ដង។</div>`); }
/* 📷 room photos: kept on the record as photo1, photo2 … (the server puts each one in Google Drive); rc[].ph says which photo belongs to which room */
const PH_ROOM=3, PH_ALL=12, phCount=()=>rcSel().reduce((n,r)=>n+(RC[r].v==='x'?0:RC[r].ph.length),0);
function shrinkPhoto(file){ return new Promise((ok,no)=>{ const u=URL.createObjectURL(file), im=new Image(); im.onerror=()=>{ URL.revokeObjectURL(u); no(new Error('photo')); };
  im.onload=()=>{ const k=Math.min(1,1100/Math.max(im.width,im.height)), c=document.createElement('canvas'); c.width=Math.round(im.width*k); c.height=Math.round(im.height*k); c.getContext('2d').drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg',0.62)); }; im.src=u; }); }
const rcPhotos=r=>{ const o=RC[r], bad=o.v==='n'; if(!o.v||o.v==='x') return '';
  return `<div style="margin-top:10px;font-weight:700">📷 រូបថត ${bad?'បញ្ហា *':'(បើមាន)'}</div><div class="rc-ph">${o.ph.map((d,i)=>`<div class="rc-p"><img src="${d}" alt="រូបបន្ទប់ ${r} ទី ${i+1}"><button type="button" aria-label="លុបរូប" onclick="rcPhDel('${r}',${i})">✕</button></div>`).join('')}${o.ph.length<PH_ROOM?`<label class="rc-add" id="rcp${r}" tabindex="-1"><input type="file" accept="image/*" multiple onchange="rcPhAdd('${r}',this)"><span style="font-size:26px">📷</span><span>ថតរូប</span></label>`:''}</div>${bad&&!o.ph.length?`<label class="check" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="rcn${r}" ${o.np?'checked':''} onchange="rcNoPh('${r}',this.checked)" style="width:auto;margin:0"><span>ថតរូបមិនបាន (ឧ. បញ្ហាសំឡេង)</span></label>`:''}`; };
window.rcPhAdd=async(r,inp)=>{ const F=[...inp.files]; inp.value=''; const o=RC[r]; if(!o) return;
  for(const f of F){ if(o.ph.length>=PH_ROOM) break; if(phCount()>=PH_ALL){ alert(`រូបពេញហើយ (${PH_ALL} សន្លឹកក្នុងមួយរបាយការណ៍)`); break; }
    try{ const d=await shrinkPhoto(f); if(o.ph.length<PH_ROOM&&phCount()<PH_ALL){ o.ph.push(d); o.np=false; } }catch(e){ alert('បើករូបនេះមិនបាន — សូមថតម្ដងទៀត'); } }
  if(RC[r]===o) rcDraw('rcp'+r); };
window.rcPhDel=(r,i)=>{ RC[r].ph.splice(i,1); rcDraw('rcp'+r); };
window.rcNoPh=(r,v)=>{ RC[r].np=v; };
/* photos of a saved report: [[value, caption]] */
const photosOf=r=>(Array.isArray(r.rc)?r.rc:[]).flatMap(o=>(o.ph||[]).filter(k=>/^photo\d+$/.test(k)&&r[k]).map(k=>[r[k],'បន្ទប់ '+o.r+(o.is?' · '+o.is.join(', '):'')]));
const noPhotoRooms=r=>(Array.isArray(r.rc)?r.rc:[]).filter(o=>o.np).map(o=>o.r);
const nmKey=n=>String(n||'').toLowerCase().replace(/[^a-z0-9\u1780-\u17ff]/g,'');
const sameName=(a,b)=>{ const x=nmKey(canon(linkOf(a))), y=nmKey(canon(linkOf(b))); return x.length>=3&&y.length>=3&&(x===y||x.includes(y)||y.includes(x)); };
window.wkMine=()=>{ const box=$('wk_letters'), li=listById(LIST); if(!box||!li) return; const n=($('wk_name')||{}).value||''; if(!li.room) endNote(li,n.trim());
  document.querySelectorAll('.wk-wtag').forEach(e=>e.remove()); document.querySelectorAll('.wk-warnrow').forEach(e=>e.classList.remove('wk-warnrow'));
  const W=activeWarns(li.id).filter(x=>sameName(n,x.staff));
  box.innerHTML=W.map(x=>warnLetter(x)+replyBox(x)).join('')+activeRems(n).map(remLetter).join('');
  clearTimeout(remT); remT=setTimeout(remPop,900);
  W.forEach(x=>{ (x.badIds||[]).forEach(id=>{ const row=$('wr_'+id); if(!row) return; row.classList.add('wk-warnrow');
    const t=row.querySelector('.wk-t'), ti=li.tasks.findIndex(k=>k.id===id), f=Number((x.fin||{})[id])||((window.ajFineList&&ti>=0&&ajFineList(li.tasks.map(k=>k.t),li.group||li.name)[ti])||{}).a||0; if(t) t.insertAdjacentHTML('beforeend',`<span class="wk-wtag">🔴 ព្រមានលើកទី ${KH_NUM(x.warn)} (${esc(fmtD(x.d))}) — អ្នកបានធីក ✔ តែការងារនេះមិនត្រូវបានធ្វើទេ។<br>សូមបកស្រាយមូលហេតុមកក្រុមហ៊ុន។${f?` បើគ្មានការបកស្រាយសមស្រប ក្រុមហ៊ុននឹងពិន័យ <span class="wk-amt">${usd(f)}</span>`:''}<br><button type="button" class="btn alt sm" style="margin-top:6px" onclick="wkReplyGo('${esc(rpKey(x))}')">✍️ ប្រាប់មូលហេតុ</button></span>`); }); }); };
window.wkSet=(id,v)=>{ const o=ANS[id]||(ANS[id]={v:'',n:''}); o.v=v; const row=$('wr_'+id); row.classList.remove('miss');
  row.querySelectorAll('.wk-b button').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); const i=$('wn_'+id); i.classList.toggle('hide',v!=='n'); if(v==='n') i.focus(); };
window.wkNote=(id,v)=>{ (ANS[id]||(ANS[id]={v:'',n:''})).n=v; };
window.wkSubmit=async()=>{
  const li=listById(LIST), T=li?li.tasks:[], date=($('wk_d').value||DATE||today()), n=pickedName($('wk_name').value);
  { const E0=li&&!li.room&&!halfOut(n)?endFor(n,li.id):'', t0=pp(new Date()).time, box=$('wk_early');
    if(box) box.innerHTML=''; if(E0&&isEarly(t0,E0)){ const msg=`⏰ មិនទាន់ដល់ម៉ោងចុចផ្ញើទេ — ម៉ោងចេញ ${E0} · ផ្ញើបានចាប់ពីម៉ោង ${openAt(E0)} (ឥឡូវម៉ោង ${t0})។ ការងារដែលធីករួច នៅដដែល — កុំបិទទំព័រ។ បើត្រូវចេញមុនម៉ោង សូម Check Out ក្នុង «🕒 វត្តមាន» ហើយសរសេរហេតុផលសិន។`;
      if(box){ box.innerHTML=`<div class="alert warn" style="margin:8px 0;border:2px solid var(--bad);color:var(--bad);font-weight:700">${esc(msg)}</div>`; box.scrollIntoView({block:'center'}); } return alert(msg); } }
  if(!n){ const P=$('wk_names'), typing=!$('wk_nameL').classList.contains('hide'); if(typing) $('wk_name').focus(); else { P.classList.add('miss'); P.scrollIntoView({block:'center'}); } return alert(typing?'សូមវាយឈ្មោះរបស់អ្នក':'សូមចុចជ្រើសឈ្មោះរបស់អ្នក'); }
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) return alert('សូមដាក់ថ្ងៃ');
  if(!T.length) return alert('មេមិនទាន់កំណត់ការងារក្នុងបញ្ជីនេះ');
  if(li.room){ if(!rcSel().length){ $('wk_rc').scrollIntoView({block:'start'}); return alert('សូមចុចបន្ទប់ដែលអ្នកបានឆែក'); } const m=rcBad(); if(m){ $('rcc'+m[0]).classList.add('miss'); $('rcc'+m[0]).scrollIntoView({block:'center'}); return alert(`បន្ទប់ ${m[0]}៖ ${m[1]}`); } }
  const RR=li.room?rcRec():null, room=RR?RR.room:'';
  let first=null; T.forEach(x=>{ const a=ANS[x.id]; const bad=!a||!a.v||(a.v==='n'&&!String(a.n||'').trim()); $('wr_'+x.id).classList.toggle('miss',bad); if(bad&&!first) first=x.id; });
  if(first){ const fr=$('wr_'+first), dt=fr.closest('details'); if(dt) dt.open=true; fr.scrollIntoView({behavior:'smooth',block:'center'}); return alert('សូមឆ្លើយគ្រប់ការងារ (បើ ✖ មិនបាន សូមសរសេរមូលហេតុ)'); }
  if(!li.room&&!$('wk_agree').checked) return alert('សូមធីកយល់ព្រម');
  if(!sigs['wk_sig']||!sigs['wk_sig'].dirty) return alert('សូមស៊ីញ៉េ / Please sign');
  if(li.id===ALONE){ const n2=night2Here(); if(n2) return alert(`🌙 យប់នេះវេនយប់ ២ (${n2}) មានវេន — សូមចុច «← ត្រលប់ក្រោយ» ហើយជ្រើស «ជាក្រុម»។`); }
  const E=li.room||halfOut(n)?'':endFor(n,li.id), tn=pp(new Date()).time; if(E&&isEarly(tn,E)) return alert(`⏰ មិនទាន់ដល់ម៉ោងផ្ញើទេ។\nម៉ោងចេញ ${E} — ផ្ញើបានចាប់ពីម៉ោង ${openAt(E)}។\nឥឡូវម៉ោង ${tn}។ ការងារដែលបានធីករួច នៅរក្សាទុកនៅលើទំព័រនេះ — កុំបិទទំព័រ។`);
  const dup=logGet().find(x=>x.staff===n&&x.date===date&&x.list===LIST&&(x.room||'')===room);
  if(dup&&!confirm(`${n} បានបំពេញបញ្ជីនេះរួចហើយ (${fmtD(date)}) ម៉ោង ${dup.time}។\nចង់ផ្ញើម្ដងទៀតមែនទេ?`)) return;
  const now=new Date(), p=pp(now); const id=device()+'-'+now.getTime().toString(36)+'-'+Math.random().toString(36).slice(2,6);
  const items={}; T.forEach(x=>{ const a=ANS[x.id]; items[x.id]={v:a.v,...(a.n&&a.v==='n'?{n:String(a.n).trim().slice(0,300)}:{})}; });
  const rec={type:'work',staff:n,list:LIST,listName:titleOf(li),...(RR||{}),...(li.leave&&$('wk_leave').value?{leave:$('wk_leave').value}:{}),date,time:p.time,...(E?{endT:E}:!li.room&&halfOut(n)?{half:true}:{}),at:now.toISOString(),ci:date,ciAt:now.toISOString(),device:device(),tasks:T,items,notes:($('wk_notes').value||'').trim().slice(0,600),sig:sigData('wk_sig')};
  const L=logGet(); L.push({id,staff:n,list:LIST,room,date,time:p.time,sent:false}); jset(LS_LOG,L);
  const Q=jget(LS_Q,{}); Q[id]=rec; const kept=jset(LS_Q,Q);
  jset(LS_LAST,n); const me=myNames().filter(x=>x!==n); me.unshift(n); jset(LS_ME,me.slice(0,3));
  { const u=jget(LS_UNL,{})||{}; if(GROUP&&u[GROUP]){ delete u[GROUP]; jset(LS_UNL,u); } }
  GROUP=null; LIST=null; $('wkMain').innerHTML=`<div class="wk-done">✅ ${esc(n)}<br>បានផ្ញើរបាយការណ៍ម៉ោង ${esc(p.time)}<div style="font-size:15px;font-weight:400;margin-top:8px">${kept?'អរគុណ!':'⚠️ កុំបិទទំព័រនេះ រហូតឃើញ «☁️ ផ្ញើរួច» ខាងក្រោម'}</div></div>`;
  window.scrollTo(0,0); drawLog(); clearTimeout(doneT); doneT=setTimeout(()=>{ if(!LIST) drawMain(); },3500); wkFlush();
};
function drawLog(){
  const el=$('wkLog'); if(!el) return; const t=today(); const L=logGet().filter(x=>x.date===t).sort((a,b)=>String(b.time).localeCompare(String(a.time)));
  el.innerHTML=L.length?`<table class="att-log" style="width:100%;border-collapse:collapse">`+L.map(x=>`<tr><td><b>${esc(x.time)}</b></td><td>${esc((listById(x.list)?titleOf(listById(x.list)):'')+'')}</td><td style="text-align:right">${x.sent?'☁️ ផ្ញើរួច':'⏳ រង់ចាំផ្ញើ'}</td></tr>`).join('')+`</table>`:'មិនទាន់មានទេ';
}
let flushing=false;
async function wkFlush(){
  if(flushing||!navigator.onLine) return; flushing=true;
  try{ const Q=jget(LS_Q,{});
    for(const [id,rec] of Object.entries(Q)){
      try{ const j=await api('submit',{type:'work',data:rec,key:deviceKey()||bossKey()});
        if(j&&j.pdfToken){ try{ if(rec.reply) throw 0; autoPdf('work',rec,j.id,j.pdfToken); }catch(e){ api('savePdf',{id:j.id,token:j.pdfToken,type:'work',pdf:''}).catch(()=>{}); } }
        const q=jget(LS_Q,{}); delete q[id]; jset(LS_Q,q); jset(LS_LOG,logGet().map(x=>x.id===id?{...x,sent:true}:x)); drawLog();
      }catch(e){ if(/WRONG_PIN|NO_STAFF_PIN/.test(e.message)&&$('wkLog')) $('wkLog').insertAdjacentHTML('afterbegin','<div class="alert bad">PIN បុគ្គលិកត្រូវបានប្ដូរ — សូមចុច 🔒 ហើយបញ្ចូល PIN ថ្មី។ របាយការណ៍នៅក្នុងថេប្លេតនៅឡើយ។</div>'); break; }
    }
  } finally{ flushing=false; }
}
window.addEventListener('online',wkFlush); setInterval(wkFlush,60000);

/* =====================================================================
   BOSS SIDE — tab 📋 ការងារប្រចាំថ្ងៃ
   ===================================================================== */
let WORK=[], REV={}, RPL={}, wkM='', wkS='', ROWS=[];
const tasksOf=r=>Array.isArray(r.tasks)?r.tasks:[];
function judge(a,m){ if(!a||!m||a==='na') return ''; if(a==='y'&&m==='bad') return 'false'; if(a==='n'&&m==='ok') return 'diff'; return 'same'; }
function stat(r){ const rv=REV[r._id]; let y=0,n=0,na=0; tasksOf(r).forEach(t=>{ const a=(r.items&&r.items[t.id]||{}).v; if(a==='y')y++; else if(a==='n')n++; else if(a==='na')na++; });
  let chk=0,diff=0; if(rv) tasksOf(r).forEach(t=>{ const j=judge((r.items&&r.items[t.id]||{}).v,(rv.marks&&rv.marks[t.id]||{}).m); if(j){ chk++; if(j!=='same') diff++; } });
  return {y,n,na,rv,chk,diff}; }
function injectBoss(){
  if($('t-work')||!$('tabs')) return;
  const anchor=document.querySelector('#tabs button[data-t="attend"]')||document.querySelector('#tabs button[data-t="payroll"]'); const b=document.createElement('button'); b.dataset.t='work'; b.textContent='📋 ការងារប្រចាំថ្ងៃ';
  anchor?anchor.after(b):$('tabs').appendChild(b);
  const sec=document.createElement('section'); sec.id='t-work'; sec.className='hide';
  sec.innerHTML=`<div class="row wk-noprint" style="flex-wrap:wrap">
      <select id="wkM" onchange="wkBoss()" style="width:auto"></select>
      <select id="wkS" onchange="wkBoss()" style="width:auto"><option value="">បុគ្គលិកទាំងអស់</option></select>
      <button class="btn sm" onclick="wkCsv()">⬇️ CSV (Google Sheets)</button>
      <button class="btn alt sm" onclick="wkPrint()">🖨 បោះពុម្ព / PDF</button>
      <a class="btn alt sm" href="#f/work" target="_blank" rel="noopener" style="text-decoration:none">📋 បើកទំព័របុគ្គលិក</a></div>
    <details id="wkCfgBox" class="card wk-noprint wk-cfg" style="margin:12px 0"><summary style="cursor:pointer;font-weight:700;font-size:17px">✅ បញ្ជីការងារ (Checklist) <span class="muted" id="wkCfgSum" style="font-weight:400;font-size:14px"></span></summary><div id="wkCfgBody" style="margin-top:10px"></div></details>
    <div id="wkPrintArea">
      <h2 style="margin-top:6px">🟢 ថ្ងៃនេះ <span class="muted" id="wkTodayD" style="font-size:14px;font-weight:400"></span></h2><div id="wkWho" class="att-who"></div>
      <h2 id="wkSumH">📊 សង្ខេបប្រចាំខែ</h2><div class="tw"><table id="wkSum"></table></div>
      <p class="muted" style="font-size:13px">ខុសគ្នា = បុគ្គលិកថា «ធ្វើរួច» តែមេឃើញថាមិនត្រឹមត្រូវ ឬបុគ្គលិកថា «មិនបាន» តែមេឃើញថាត្រឹមត្រូវ · ភាពត្រឹមត្រូវ = ការងារដែលមេត្រួតហើយ ហើយចម្លើយដូចគ្នា</p>
      <div id="wkEarly"></div>
      <details style="margin:10px 0"><summary style="cursor:pointer;font-weight:700">⏰ ម៉ោងចេញនៃបញ្ជីនីមួយៗ (ប្រើពេលឈ្មោះបុគ្គលិកមិនមានក្នុង 🕒 វត្តមាន)</summary><div id="wkEnds"></div></details>
      <h2>💵 ពិន័យការងារមិនបានធ្វើ (វេនយប់)</h2><div class="tw"><table id="wkFine"></table></div>
      <p class="muted" style="font-size:13px">តម្លៃតាម «📜 ច្បាប់ការងារ» សន្លឹកទី ២។ «បើពិន័យទាំងអស់» គ្រាន់តែជាការប៉ាន់ស្មានពី ✖ ទាំងអស់ រួមទាំងអ្នកដែលមានមូលហេតុ។ «ប្រាក់ពិន័យ» រាប់តែអ្វីដែលមេចុច 💵 ក្នុង 🔎 ត្រួតពិនិត្យ — មិនកាត់ប្រាក់ខែដោយស្វ័យប្រវត្តិទេ។</p>
      <h2>📑 របាយការណ៍បុគ្គលិក</h2><div class="tw"><table id="wkList"></table></div>
    </div>
    <div class="card wk-noprint" style="margin-top:14px"><h2 style="margin-top:0">🔍 ប្រៀបធៀបបុគ្គលិកក្នុងថ្ងៃតែមួយ</h2>
      <div class="row"><input type="date" id="wkCmpD" onchange="wkCmp()" style="width:auto"></div><div id="wkCmp" style="margin-top:10px"></div></div>`;
  const main=document.querySelector('#bossApp main'); const prev=$('t-attend')||$('t-payroll'); prev?prev.after(sec):main.appendChild(sec);
  $('wkCmpD').value=today(); drawCfg();
  AC().load(bossKey()).then(ok=>{ if(ok){ EDL=null; drawCfg(); wkBoss(); } });
}
/* ---------- ✅ checklist editor ---------- */
let EDL=null;
const newId=()=>'l'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
function drawCfg(){
  const body=$('wkCfgBody'); if(!body) return; if(!EDL) EDL=lists().map(l=>({...l,tasks:l.tasks.map(t=>t.t).join('\n')}));
  $('wkCfgSum').textContent=`· ${EDL.length} បញ្ជី`;
  const staff=staffList().map(x=>x.name);
  body.innerHTML=`<p class="muted" style="margin-top:0">បុគ្គលិកស្កេន QR តែមួយ ជ្រើស <b>វេន / ផ្នែក</b> (ឈ្មោះក្រុម) ហើយបើក្រុមនោះមានច្រើនបែប (ឧ. ថ្ងៃធម្មតា / ចុងសប្តាហ៍) គេជ្រើសបែបទម្រង់ រួចវាយឈ្មោះខ្លួន។ ពួកគេមិនឃើញឈ្មោះបុគ្គលិកផ្សេង ឬការងារក្រុមផ្សេងទេ លើកលែងបញ្ជី 🚪 ឆែកបន្ទប់ដែលបុគ្គលិកទាំងអស់ឃើញ។ ការងារមួយជួរមួយ។</p>`+
  EDL.map((l,i)=>`<div class="wk-row"><div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn alt sm" onclick="wkLDel(${i})">🗑</button><span class="muted">បញ្ជី ${i+1}</span></div>
    <div class="fg"><label>វេន / ផ្នែក (ក្រុមដែលបុគ្គលិកចុច)<input value="${esc(l.group||'')}" placeholder="ឧ. វេនយប់ ១" oninput="wkL(${i},'group',this.value)"></label><label>ឈ្មោះបែបទម្រង់<input value="${esc(l.name)}" placeholder="ឧ. ថ្ងៃធម្មតា" oninput="wkL(${i},'name',this.value)"></label></div>
    <label>🔑 លេខកូដចូលវេននេះ (ក្រុមតែមួយប្រើកូដតែមួយ · ទុកទទេ = បើកសម្រាប់ទាំងអស់)<input value="${esc(l.code||'')}" placeholder="ឧ. AJ-O1" oninput="wkCode(${i},this.value)" style="max-width:240px;text-transform:uppercase"></label>
    <label style="display:flex;gap:6px;align-items:center;margin:4px 0;font-size:14px"><input type="checkbox" style="width:auto;margin:0" ${l.room?'checked':''} onchange="wkL(${i},'room',this.checked)">🚪 ជាការឆែកបន្ទប់ (បុគ្គលិកទាំងអស់ឃើញដោយផ្ទាល់ · មានលេខបន្ទប់ + ស្ថានភាព + បញ្ហា)</label>
    <label style="display:flex;gap:6px;align-items:center;margin:4px 0;font-size:14px"><input type="checkbox" style="width:auto;margin:0" ${l.leave?'checked':''} onchange="wkL(${i},'leave',this.checked)">🕒 មានប្រអប់ «ម៉ោងចេញពីការងារ»</label>
    <label style="margin-top:8px">ការងារ (មួយជួរមួយ · ដាក់ 🔧 នៅខាងមុខ = ចូលប្រអប់ Maintenance)<textarea oninput="wkL(${i},'tasks',this.value)" placeholder="ឧ. សម្អាតបន្ទប់ទទួលភ្ញៀវ">${esc(l.tasks)}</textarea></label></div>`).join('')+
  `<div class="row" style="align-items:center;flex-wrap:wrap"><button class="btn alt" onclick="wkLAdd()">➕ បន្ថែមបញ្ជីថ្មី</button><button class="btn big" id="wkCfgSave" onclick="wkCfgSave()">💾 រក្សាទុក</button><span id="wkCfgMsg" class="muted"></span></div>`;
}
window.wkDirty=()=>{ const m=$('wkCfgMsg'); if(m){ m.textContent='⚠️ មិនទាន់រក្សាទុក'; m.style.color='var(--bad)'; } };
window.wkL=(i,k,v)=>{ EDL[i][k]=v; if(k==='group'&&v){ const o=EDL.find((x,j)=>j!==i&&x.group===v&&x.code); if(o&&!EDL[i].code) EDL[i].code=o.code; } wkDirty(); };
window.wkCode=(i,v)=>{ v=String(v||'').trim().toUpperCase().slice(0,30); EDL[i].code=v; const g=EDL[i].group; if(g) EDL.forEach((x,j)=>{ if(j!==i&&x.group===g){ x.code=v; } }); wkDirty(); };
window.wkLSel=(i,k,v,on)=>{ const a=EDL[i][k]; const j=a.indexOf(v); if(on&&j<0) a.push(v); if(!on&&j>=0) a.splice(j,1); wkDirty(); };
window.wkLAdd=()=>{ EDL.push({id:newId(),group:'',name:'',shifts:[],staff:[],tasks:''}); drawCfg(); wkDirty(); const t=$('wkCfgBody').querySelectorAll('.wk-row input[placeholder]'); if(t.length) t[t.length-1].focus(); };
window.wkLDel=i=>{ if(!confirm('លុបបញ្ជី "'+(EDL[i].name||'គ្មានឈ្មោះ')+'" ?\n(របាយការណ៍ចាស់ៗនៅដដែល)')) return; EDL.splice(i,1); drawCfg(); wkDirty(); };
async function pushCfg(){ // save the whole config, then read it back to be sure the server kept cfg.work
  const w=wcfg(); AC().set(AC().get());
  await api('setAttCfg',{key:bossKey(),cfg:AC().get()});
  const j=await api('attCfg',{key:bossKey()}); const r=j&&j.cfg&&j.cfg.work;
  return !!(r&&JSON.stringify(r.lists||[])===JSON.stringify(w.lists||[])&&JSON.stringify(r.fb||{})===JSON.stringify(w.fb||{}));
}
const NOKEEP='⚠️ ម៉ាស៊ីនមេ (Google Apps Script) មិនទាន់រក្សា «បញ្ជីការងារ/សារ» ទេ — ត្រូវដំឡើងកំណែថ្មីរបស់ Apps Script (សូមប្រាប់ Claude)';
window.wkCfgSave=async()=>{ const b=$('wkCfgSave'); b.disabled=true; b.textContent='⏳ កំពុងរក្សាទុក…'; const w=wcfg();
  try{ const seen=new Set(); const out=[];
    EDL.forEach(l=>{ const name=String(l.name||'').trim().replace(/\s+/g,' ').slice(0,60); const lines=String(l.tasks||'').split(/\n+/).map(x=>x.trim().replace(/\s+/g,' ').slice(0,200)).filter(Boolean);
      if(!name&&!lines.length) return; const tasks=lines.map(t=>{ let id=tid(t); while(seen.has(id)) id+='x'; seen.add(id); return {id,t}; }); out.push({id:l.id,group:String(l.group||'').trim().replace(/\s+/g,' ').slice(0,60),name:name||'បញ្ជី '+(out.length+1),shifts:[],staff:[],tasks,...(l.room?{room:true}:{}),...(l.leave?{leave:true}:{}),...(l.code&&!l.room?{code:String(l.code).trim().toUpperCase().slice(0,30)}:{})}); });
    w.lists=out; w.tasks={}; let kept=false; try{ kept=await pushCfg(); }catch(e){ errs.push('cfg: '+e.message); } EDL=null; drawCfg(); const m=$('wkCfgMsg'); m.textContent=kept?'✅ រក្សាទុករួច — ថេប្លេតនឹងឃើញបញ្ជីថ្មីពេលបើកទំព័រ 📋':NOKEEP; m.style.color=kept?'var(--ok)':'var(--bad)'; wkBoss(); }
  catch(e){ alert(/Unknown action/.test(e.message)?'ម៉ាស៊ីនមេ (Apps Script) មិនទាន់ Deploy កំណែថ្មី':'រក្សាទុកមិនបាន៖ '+e.message); }
  finally{ const bb=$('wkCfgSave'); if(bb){ bb.disabled=false; bb.textContent='💾 រក្សាទុក'; } } };
/* ---------- main report ---------- */
window.wkBoss=function(){
  if(!$('t-work')) return;
  const months=[...new Set([today().slice(0,7),...WORK.map(r=>String(r.date||'').slice(0,7))])].filter(Boolean).sort().reverse();
  const mSel=$('wkM'); const cur=mSel.value||wkM||months[0]; mSel.innerHTML=months.map(m=>`<option value="${m}">${esc(fmtD(m))}</option>`).join(''); mSel.value=cur; wkM=cur;
  const staffAll=[...new Set([...staffList().map(x=>x.name),...WORK.map(r=>r.staff)])];
  const sSel=$('wkS'); const cs=sSel.value; sSel.innerHTML='<option value="">បុគ្គលិកទាំងអស់</option>'+staffAll.map(n=>`<option>${esc(n)}</option>`).join(''); sSel.value=staffAll.includes(cs)?cs:''; wkS=sSel.value;
  const t=today(); $('wkTodayD').textContent='ថ្ងៃ'+dayName(t)+' '+fmtD(t);
  $('wkWho').innerHTML=staffAll.map(n=>{ const l=WORK.filter(r=>r.staff===n&&r.date===t); if(!l.length) return `<span class="att-chip">⚪ ${esc(n)} — មិនទាន់បំពេញ</span>`;
    return `<span class="att-chip in">✅ ${esc(n)} — ${esc(l.map(x=>x.time).join(', '))}</span>`; }).join('')||'<span class="muted">មិនទាន់មានរបាយការណ៍។ ឲ្យបុគ្គលិកបើកលីង 📋 (ផ្ទាំង លីងថេប្លេត) ហើយចុចឈ្មោះខ្លួនឯង។</span>';
  const MS=WORK.filter(r=>String(r.date).startsWith(wkM)&&(!wkS||r.staff===wkS)).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  const sum={}; staffAll.filter(n=>!wkS||n===wkS).forEach(n=>sum[n]={rep:0,days:new Set(),y:0,n:0,rev:0,chk:0,diff:0,fals:0});
  MS.forEach(r=>{ const o=sum[r.staff]; if(!o) return; const s=stat(r); o.rep++; o.days.add(r.date); o.y+=s.y; o.n+=s.n; if(s.rv){ o.rev++; o.chk+=s.chk; o.diff+=s.diff; tasksOf(r).forEach(x=>{ if(judge((r.items[x.id]||{}).v,(s.rv.marks[x.id]||{}).m)==='false') o.fals++; }); } });
  $('wkSumH').textContent='📊 សង្ខេបខែ '+fmtD(wkM);
  const pct=o=>o.chk?Math.round((o.chk-o.diff)/o.chk*100):null;
  $('wkSum').innerHTML=`<tr><th>បុគ្គលិក</th><th>របាយការណ៍</th><th>ថ្ងៃ</th><th>ធ្វើរួច</th><th>មិនបាន</th><th>មេត្រួតហើយ</th><th>ខុសគ្នា</th><th>ភាពត្រឹមត្រូវ</th></tr>`+
    (Object.keys(sum).length?Object.entries(sum).map(([n,o])=>{ const p=pct(o); return `<tr><td><b>${esc(n)}</b></td><td>${o.rep}</td><td>${o.days.size}</td><td class="wk-ok">${o.y}</td><td class="${o.n?'wk-warn':''}">${o.n||'—'}</td><td>${o.rev}/${o.rep}</td><td class="${o.diff?'wk-bad':''}">${o.diff?o.diff+(o.fals?' (មិនពិត '+o.fals+')':''):(o.chk?'0':'—')}</td><td class="${p==null?'':(p>=90?'wk-ok':p>=70?'wk-warn':'wk-bad')}">${p==null?'—':p+'%'}</td></tr>`; }).join(''):'<tr><td colspan="8" class="muted">មិនទាន់មានទិន្នន័យ</td></tr>');
  drawFineSum(MS); drawEarly(MS); drawEnds();
  ROWS=[]; $('wkList').innerHTML=`<tr><th>ថ្ងៃ</th><th>បុគ្គលិក</th><th>វេន</th><th>ធ្វើរួច/សរុប</th><th>មិនបាន</th><th>ការត្រួតពិនិត្យ</th><th class="wk-noprint"></th></tr>`+
    (MS.length?MS.map(r=>{ const s=stat(r), tot=tasksOf(r).length; const ri=ROWS.push(r)-1;
      const rv=!s.rv?'<td class="wk-warn">⏳ មិនទាន់ត្រួត</td>':s.diff?`<td class="wk-bad">⚠️ ខុសគ្នា ${s.diff}/${s.chk}</td>`:`<td class="wk-ok">✅ ត្រឹមត្រូវ${s.chk?' '+s.chk+'/'+s.chk:''}</td>`;
      const ea=earlyOf(r); return `<tr class="${s.diff?'wk-diff':''}"><td>${esc(dayName(r.date))} ${esc(fmtD(r.date))}<br><small class="muted">${esc(r.time||'')}</small>${ea?`<br><b style="color:var(--bad)">⏰ ផ្ញើមុនម៉ោង ${ea} ន.</b>`:''}</td><td><b>${esc(r.staff)}</b>${RPL[r._id]?'<br><b class="wk-warn">✍️ មានមូលហេតុពីបុគ្គលិក</b>':''}</td><td class="muted">${esc(lnOf(r))}</td><td>${s.y}/${tot}${s.na?' <small class="muted">(+'+s.na+' —)</small>':''}</td><td class="${s.n?'wk-warn':''}">${s.n||'—'}</td>${rv}<td class="wk-noprint" style="white-space:nowrap"><button class="btn sm" onclick="wkReview(${ri})">🔎 ${s.rv?'មើល/កែ':'ត្រួតពិនិត្យ'}</button> <button class="btn alt sm" onclick="wkDel(${ri})">🗑</button></td></tr>`; }).join(''):'<tr><td colspan="7" class="muted">មិនទាន់មានរបាយការណ៍</td></tr>');
  wkCmp();
};
const wrongAlone=(r,MS)=>r.list===ALONE&&MS.some(x=>x.list===N2&&x.date===r.date);
const earlyOf=r=>{ if(r.room||r.half||!r.time) return 0; const E=r.endT||endFor(r.staff,r.list); return E&&isEarly(r.time,E)?untilEnd(r.time,E):0; };
function drawEarly(MS){ const el=$('wkEarly'); if(!el) return; const E=MS.filter(earlyOf);
  const A=MS.filter(r=>wrongAlone(r,MS));
  el.innerHTML=(A.length?`<div class="alert warn" style="margin:10px 0"><b>🌙 វេនយប់ ៣ ជ្រើស «ម្នាក់ឯង» ពេលវេនយប់ ២ មានវេន (${A.length} ដង)</b> — ត្រូវប្រើ «ជាក្រុម» (យាម 9:15–10:30 និង 11:30–1:00)<br>${A.map(r=>`• ${esc(r.staff)} — ${esc(fmtD(r.date))}`).join('<br>')}</div>`:'')+(E.length?`<div class="alert warn" style="margin:10px 0"><b>⏰ បុគ្គលិកផ្ញើរបាយការណ៍មុនម៉ោងចេញ (${E.length} ដង ក្នុងខែនេះ)</b><br>${E.map(r=>`• ${esc(r.staff)} — ${esc(fmtD(r.date))} ផ្ញើម៉ោង ${esc(r.time)} មុនម៉ោងចេញ ${esc(r.endT||endFor(r.staff,r.list))} <b>${earlyOf(r)} នាទី</b> (${esc(lnOf(r))})`).join('<br>')}</div>`:''); }
function drawEnds(){ const el=$('wkEnds'); if(!el) return; const L=lists().filter(l=>!l.room);
  el.innerHTML=`<div class="tw"><table>${L.map(l=>`<tr><td>${esc(titleOf(l))}</td><td><input type="time" id="we_${esc(l.id)}" value="${esc(endOf(l.id))}" style="max-width:140px"></td></tr>`).join('')}</table></div><p class="muted" style="font-size:13px">ទុកទទេ = មិនកំណត់ (ផ្ញើបានគ្រប់ពេល)។</p><button class="btn sm" id="weSave" onclick="wkEndsSave()">💾 រក្សាទុកម៉ោងចេញ</button> <span id="weMsg"></span>`; }
window.wkEndsSave=async()=>{ const b=$('weSave'), m=$('weMsg'); b.disabled=true; m.textContent='⏳';
  try{ if(!await AC().load(bossKey())) throw new Error('ទាក់ទងម៉ាស៊ីនមេមិនបាន'); const w=wcfg(), o={};
    lists().filter(l=>!l.room).forEach(l=>{ const v=($('we_'+l.id)||{}).value; if(v==null) return; if(v!==(END_DEF[l.id]||'')) o[l.id]=v; }); w.ends=o; AC().set(AC().get());
    await api('setAttCfg',{key:bossKey(),cfg:AC().get()}); const j=await api('attCfg',{key:bossKey()}); if(j&&j.cfg) AC().set(j.cfg);
    if(JSON.stringify((wcfg().ends)||{})!==JSON.stringify(o)) throw new Error('ម៉ាស៊ីនមេមិនបានរក្សាទុក'); m.textContent='✅ រក្សាទុករួច'; renderAll(); }
  catch(e){ m.textContent='⚠️ '+e.message; } b.disabled=false; };
/* ---------- compare staff on the same day ---------- */
window.wkCmp=function(){
  const el=$('wkCmp'); if(!el) return; const d=$('wkCmpD').value||today(); const day=WORK.filter(r=>r.date===d);
  if(!day.length){ el.innerHTML='<span class="muted">គ្មានរបាយការណ៍ថ្ងៃនេះ</span>'; return; }
  const bySh={}; day.forEach(r=>{ const k=r.list||r.shift||'';(bySh[k]=bySh[k]||[]).push(r); });
  el.innerHTML=Object.entries(bySh).map(([k,rs])=>{ const tasks=[]; rs.forEach(r=>tasksOf(r).forEach(t=>{ if(!tasks.some(x=>x.id===t.id)) tasks.push(t); }));
    const cell=(r,t)=>{ const a=(r.items&&r.items[t.id])||null; if(!a) return '<td class="muted">·</td>'; const m=REV[r._id]&&REV[r._id].marks&&REV[r._id].marks[t.id]; const j=judge(a.v,m&&m.m);
      return `<td class="${a.v==='y'?'wk-ok':a.v==='n'?'wk-bad':'muted'}">${a.v==='y'?'✔':a.v==='n'?'✖':'—'}${a.n?`<br><small>${esc(a.n)}</small>`:''}${m?`<br><small class="${j==='same'?'wk-ok':'wk-bad'}">មេ៖ ${m.m==='ok'?'✔ ត្រឹមត្រូវ':'✖ ខុស'}</small>`:''}</td>`; };
    const nm=lnOf(rs[0])||(shiftById(k)||{}).name||'—';
    return `<h3>${esc(nm)}</h3><div class="tw"><table><tr><th>ការងារ</th>${rs.map(r=>`<th>${esc(r.staff)}${r.room?' · '+esc(r.room):''}<br><small class="muted">${esc(r.time||'')}</small></th>`).join('')}</tr>`+
      tasks.map(t=>{ const vs=rs.map(r=>((r.items&&r.items[t.id])||{}).v||''); const differ=new Set(vs.filter(Boolean)).size>1;
        return `<tr class="${differ?'wk-diff':''}"><td>${esc(t.t)}${differ?' <b class="wk-warn">⚠️</b>':''}</td>${rs.map(r=>cell(r,t)).join('')}</tr>`; }).join('')+`</table></div>`; }).join('');
};
/* ---------- 💵 fines for night tasks not done (amounts: page 2 of the work rules, rules.js) ----------
   Only what the boss presses in the review is counted. One rule item counts once per report, even when several checklist lines belong to it. */
const FCACHE=new WeakMap();
const fineOf=(r,t)=>{ if(!window.ajFineList) return null; let m=FCACHE.get(r); if(!m){ const T=tasksOf(r), F=ajFineList(T.map(x=>x.t),r.listName||r.shiftName||''); m=new Map(T.map((x,i)=>[x.id,F[i]])); FCACHE.set(r,m); } return m.get(t.id)||null; };
const usd=n=>'$'+(Number(n)||0).toFixed(2);
function fineStat(r){ const no=new Map(), yes=new Map(), mk=(REV[r._id]||{}).marks||{}; tasksOf(r).forEach(t=>{ const f=fineOf(r,t), m=mk[t.id]||{}; if(f&&((r.items||{})[t.id]||{}).v==='n') no.set(f.id,f.a); if(m.f>0) yes.set(String(m.fi),Number(m.f)); });
  const s=x=>[...x.values()].reduce((a,b)=>a+b,0); return {no:no.size,noA:s(no),yes:yes.size,yesA:s(yes)}; }
/* 📊 payrep.js: one month of reports, reduced to what the staff report shows */
window.ajWorkMonth=m=>WORK.filter(r=>String(r.date).startsWith(m)).map(r=>{ const rv=REV[r._id], mk=(rv&&rv.marks)||{}, T=tasksOf(r), a=t=>(r.items||{})[t.id]||{}, F=new Map();
  T.forEach(t=>{ const x=mk[t.id]||{}; if(x.f>0&&!F.has(String(x.fi))) F.set(String(x.fi),{t:t.t,a:Number(x.f)}); });
  return {staff:r.staff,date:r.date,time:r.time||'',at:r.at,name:lnOf(r),rev:!!rv,warn:(rv&&rv.warn)||0,not:T.filter(t=>a(t).v==='n').map(t=>({t:t.t,n:a(t).n||''})),
    bad:T.filter(t=>(mk[t.id]||{}).m==='bad').map(t=>({t:t.t,n:mk[t.id].n||''})),fines:[...F.values()],early:earlyOf(r),alone:wrongAlone(r,WORK)}; });
function drawFineSum(MS){ const el=$('wkFine'); if(!el) return; const R={}; MS.forEach(r=>{ const f=fineStat(r); if(!f.no&&!f.yes) return; const o=R[r.staff]=R[r.staff]||{no:0,noA:0,yes:0,yesA:0}; for(const k in o) o[k]+=f[k]; });
  const E=Object.entries(R), T=E.reduce((a,[,o])=>[a[0]+o.noA,a[1]+o.yesA],[0,0]);
  el.innerHTML='<tr><th>បុគ្គលិក</th><th>✖ មិនបាន (ចំណុច)</th><th>បើពិន័យទាំងអស់</th><th>មេបានពិន័យ (ចំណុច)</th><th>ប្រាក់ពិន័យ</th></tr>'+(E.length?E.map(([n,o])=>`<tr><td><b>${esc(n)}</b></td><td>${o.no||'—'}</td><td class="muted">${usd(o.noA)}</td><td>${o.yes||'—'}</td><td class="${o.yesA?'wk-bad':''}"><b>${usd(o.yesA)}</b></td></tr>`).join('')+`<tr><td colspan="2"><b>សរុប</b></td><td class="muted">${usd(T[0])}</td><td></td><td><b>${usd(T[1])}</b></td></tr>`:'<tr><td colspan="5" class="muted">គ្មានទិន្នន័យខែនេះ</td></tr>'); }
window.wkFine=id=>{ const r=RV.r, t=tasksOf(r).find(x=>x.id===id), f=t&&fineOf(r,t); const o=RV.marks[id]||{}; if(o.f>0){ delete o.f; delete o.fi; return paintMark(id); } if(!f) return;
  if(Object.values(RV.marks).some(m=>m.f>0&&String(m.fi)===String(f.id))) return alert('ចំណុច '+f.n+' ក្នុងសន្លឹកទី ២ បានពិន័យរួចហើយក្នុងរបាយការណ៍នេះ (គិតតែម្ដង)');
  if(!o.m) o.m=((r.items||{})[id]||{}).v==='n'?'ok':'bad'; o.f=f.a; o.fi=f.id; RV.marks[id]=o; paintMark(id); };
/* ---------- 🔎 boss review of one report ---------- */
let RV=null;
window.wkReview=i=>{
  const r=ROWS[i]; if(!r) return; const old=REV[r._id]; RV={r,marks:JSON.parse(JSON.stringify((old&&old.marks)||{})),old};
  $('dT').textContent='🔎 '+r.staff+' · '+dayName(r.date)+' '+fmtD(r.date); try{setDocBtns(null)}catch(e){}
  const rows=tasksOf(r).map((t,i)=>{ const a=(r.items&&r.items[t.id])||{}; return `<div class="wk-row"><div class="wk-t">${i+1}. ${esc(t.t)}</div>
    <div class="row" style="align-items:center;justify-content:space-between;flex-wrap:wrap"><span class="${a.v==='y'?'wk-ok':a.v==='n'?'wk-bad':'muted'}">បុគ្គលិក៖ <b>${esc(ANS_LBL[a.v]||'—')}</b>${a.n?' · '+esc(a.n):''}</span>
    <span class="wk-mk" id="wm_${t.id}"><button type="button" data-m="ok" onclick="wkMark('${t.id}','ok')">✔ ត្រឹមត្រូវ</button><button type="button" data-m="bad" onclick="wkMark('${t.id}','bad')">✖ ខុស</button>${(f=>f||(RV.marks[t.id]||{}).f?`<button type="button" data-m="fine" onclick="wkFine('${t.id}')">💵 ពិន័យ ${usd((RV.marks[t.id]||{}).f||f.a)}</button>`:'')(fineOf(r,t))}</span></div>
    <input class="wk-note ${RV.marks[t.id]&&RV.marks[t.id].m==='bad'?'':'hide'}" id="wmn_${t.id}" value="${esc((RV.marks[t.id]||{}).n||'')}" placeholder="មេកត់ពីមូលហេតុ (បើមាន)" oninput="wkMarkNote('${t.id}',this.value)"></div>`; }).join('');
  $('dB').innerHTML=`<div style="max-width:640px"><details class="wk-noprint" style="margin-bottom:8px"><summary>✏️ កែឈ្មោះ / ថ្ងៃ / ម៉ោង របស់របាយការណ៍</summary><div class="fg"><label>ឈ្មោះបុគ្គលិក<input id="we_n" value="${esc(r.staff)}"></label><label>ថ្ងៃទី<input type="date" id="we_d" value="${esc(r.date)}"></label><label>ម៉ោង<input type="time" id="we_t" value="${esc(r.time||'')}"></label></div><button class="btn alt sm" id="we_s" onclick="wkEditSave()">💾 រក្សាទុកការកែ</button></details>${r.room?`<div class="alert ${r.roomStatus==='ត្រូវជួសជុល'||(r.issues||[]).length?'bad':'ok'}">🚪 បន្ទប់ <b>${esc(r.room)}</b> · ${esc(r.roomStatus||'')}${r.issues&&r.issues.length?'<br>⚠️ '+r.issues.map(esc).join(' · '):''}</div>`:''}${r.leave?`<div class="muted">🕒 ម៉ោងចេញពីការងារ ${esc(r.leave)}</div>`:''}${r.notes?`<div class="alert warn">📝 ចំណាំបុគ្គលិក៖ ${esc(r.notes)}</div>`:''}${(RPL[r._id]||[]).map(o=>`<div class="alert warn"><b>✍️ មូលហេតុពីបុគ្គលិក</b> (${esc(fmtD(o.date))} ${esc(o.time)})<div style="white-space:pre-wrap">${esc(o.notes)}</div></div>`).join('')}${rows}
    ${photosOf(r).length?`<h3>📷 រូបថតបន្ទប់</h3>${imgsHTML(photosOf(r))}`:''}${noPhotoRooms(r).length?`<div class="alert warn">📷 បុគ្គលិកធីកថា ថតរូបមិនបាន៖ ${esc(noPhotoRooms(r).join(', '))}</div>`:''}
    ${r.sig?`<div class="muted" style="margin-top:8px">ហត្ថលេខាបុគ្គលិក</div><img src="${esc(r.sig)}" alt="" style="max-width:260px;background:#fff;border:1px solid var(--line);border-radius:10px">`:''}
    <label style="margin-top:12px">💬 សារទៅបុគ្គលិក (បុគ្គលិកឃើញពេលបើកទំព័រ)<textarea id="wk_cm" rows="3" placeholder="ឧ. សូមសម្អាតបន្ទប់ឲ្យស្អាតជាងនេះ" maxlength="${CM_MAX}">${esc((old&&old.comment)||'')}</textarea></label>
    ${(o=>`<label class="check" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="wk_rem" ${o&&!o.rem&&o.m?'':'checked'} style="width:auto;margin:0"><span>💛 សាររំលឹក — លោតឡើងពេលបុគ្គលិកវាយឈ្មោះ (${REM_DAYS} ថ្ងៃ · មិនមែនលិខិតព្រមាន)</span></label>
    <input id="wk_rnames" value="${esc(((o&&o.names)||[]).join(', '))}" placeholder="ឈ្មោះផ្សេងរបស់គាត់ (បើមាន) — ដាក់សញ្ញាក្បៀស , រវាងឈ្មោះ">`)(fbOf(r.staff).find(x=>x&&x.ref===String(r._id)))}
    <label style="margin-top:8px">🔴 លិខិតព្រមាន (បង្ហាញពណ៌ក្រហមពេលបុគ្គលិកបើក checklist រយៈពេល ${WARN_DAYS} ថ្ងៃ)<select id="wk_warn">${[0,1,2,3].map(v=>`<option value="${v}" ${((old&&old.warn)||0)==v?'selected':''}>${v?'លើកទី '+KH_NUM(v):'— គ្មាន —'}</option>`).join('')}</select></label>
    <div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn big" id="wkRvSave" onclick="wkRvSave()">💾 រក្សាទុកការត្រួតពិនិត្យ</button><button class="btn alt" onclick="wkRepPdf(this)">⬇ PDF</button><button class="btn alt" onclick="wkRepDrive(this)">☁️ Drive</button><button class="btn alt" onclick="wkRepPrint()">🖨 បោះពុម្ព</button><button class="btn alt" onclick="wkRepShare()">📤 ផ្ញើបន្ត</button><button class="btn alt" onclick="closeDlg()">បោះបង់</button></div><div id="wkRvMsg" class="muted"></div></div>`;
  tasksOf(r).forEach(t=>paintMark(t.id)); $('dlg').showModal(); if(photosOf(r).length) hydrateImages();
};
function paintMark(id){ const w=$('wm_'+id); if(!w) return; const m=(RV.marks[id]||{}).m; w.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.m==='fine'?(RV.marks[id]||{}).f>0:b.dataset.m===m)); const n=$('wmn_'+id); if(n) n.classList.toggle('hide',m!=='bad'); }
window.wkMark=(id,m)=>{ const o=RV.marks[id]||(RV.marks[id]={}); if(o.m===m) delete RV.marks[id]; else o.m=m; paintMark(id); };
window.wkMarkNote=(id,v)=>{ (RV.marks[id]||(RV.marks[id]={})).n=v; };
/* replaced reviews are removed only after the settings are saved: the server's delete holds its lock ~30 s and setAttCfg gives up after 20 s */
const OLDRV={};
async function rvTidy(ref,j){ if(j&&j.pdfToken) await api('savePdf',{id:j.id,token:j.pdfToken,type:'workreview',pdf:''}).catch(()=>{});
  const L=OLDRV[ref]||[]; while(L.length){ const id=L[0]; try{ await api('delete',{key:bossKey(),id}); }catch(e){ return; } L.shift(); } }
window.wkRvSave=async()=>{
  const {r,old}=RV; const marks={}; tasksOf(r).forEach(t=>{ const m=RV.marks[t.id]; if(m&&m.m) marks[t.id]={m:m.m,...(m.m==='bad'&&m.n?{n:String(m.n).trim().slice(0,300)}:{}),...(m.f>0?{f:m.f,fi:m.fi}:{})}; });
  const comment=($('wk_cm').value||'').trim().slice(0,CM_MAX); const rem=!!(comment&&($('wk_rem')||{}).checked), names=(($('wk_rnames')||{}).value||'').split(/[,،\n]/).map(x=>x.trim().slice(0,40)).filter(Boolean).slice(0,6); const warn=Math.max(0,Math.min(3,parseInt(($('wk_warn')||{}).value,10)||0));
  if(warn&&!Object.values(marks).some(m=>m.m==='bad')&&!comment) return alert('ដើម្បីចេញលិខិតព្រមាន សូមចុច ✖ ខុស លើការងារដែលមិនបានធ្វើ ឬសរសេរមូលហេតុក្នុងប្រអប់សារ');
  if(!Object.keys(marks).length&&!comment) return alert('សូមចុច ✔ ឬ ✖ យ៉ាងតិចមួយ ឬសរសេរសារ');
  const btn=$('wkRvSave'); btn.disabled=true; btn.textContent='⏳ កំពុងរក្សាទុក…';
  try{
    const bad=tasksOf(r).map((t,i)=>[t,i]).filter(([t])=>marks[t.id]&&marks[t.id].m==='bad').map(([t,i])=>'ចំណុចទី '+(i+1)+' : '+t.t+(marks[t.id].n?' — មេ៖ '+marks[t.id].n:''));
    const rec={type:'workreview',ref:String(r._id),staff:r.staff,date:r.date,shift:r.shift||'',shiftName:r.shiftName||'',list:r.list||'',listName:lnOf(r),marks,comment,warn,at:new Date().toISOString(),ci:r.date,ciAt:new Date().toISOString(),device:'មេ'};
    const j=await api('submit',{type:'workreview',data:rec,key:bossKey()});
    if(old&&old._id) (OLDRV[r._id]=OLDRV[r._id]||[]).push(String(old._id));
    REV[r._id]={...rec,_id:j.id}; RV.old=REV[r._id]; // a retry replaces this one
    let kept=true;
    const badIds=tasksOf(r).filter(t=>marks[t.id]&&marks[t.id].m==='bad').map(t=>t.id), fin={}; badIds.forEach(id=>{ if(marks[id].f>0) fin[id]=marks[id].f; });
    if(comment||bad.length||warn){ const w=wcfg(); const a=(w.fb[r.staff]=Array.isArray(w.fb[r.staff])?w.fb[r.staff]:[]).filter(x=>!(x.ref===String(r._id)));
      a.unshift({ref:String(r._id),d:r.date,s:lnOf(r),m:comment,bad,at:rec.at,...(warn?{warn,list:r.list||'',badIds,...(Object.keys(fin).length?{fin}:{})}:rem?{rem:1,...(names.length?{names}:{})}:{})}); w.fb[r.staff]=a.slice(0,10); kept=await pushCfg(); }
    closeDlg(); wkBoss(); rvTidy(r._id,j); if(!kept) alert(NOKEEP);
  }catch(e){ alert('រក្សាទុកមិនបាន៖ '+e.message); btn.disabled=false; btn.textContent='💾 រក្សាទុកការត្រួតពិនិត្យ'; }
};
/* ---------- 📤 forward one report (print / PDF / share the text) ---------- */
function repText(r){ const rv=REV[r._id]; const L=[`📋 ${lnOf(r)} — ${r.staff}`,`${dayName(r.date)} ${fmtD(r.date)} ${r.time||''}`,''];
  tasksOf(r).forEach(t=>{ const a=(r.items&&r.items[t.id])||{}, m=rv&&rv.marks&&rv.marks[t.id]; L.push(`${a.v==='y'?'✔':a.v==='n'?'✖':'—'} ${t.t}${a.n?' ('+a.n+')':''}${m?(m.m==='ok'?' [មេ ✔]':' [មេ ✖'+(m.n?': '+m.n:'')+']'):''}`); });
  if(r.room) L.push(`🚪 ${r.room} · ${r.roomStatus||''}${r.issues&&r.issues.length?' · ⚠️ '+r.issues.join(', '):''}`);
  if(r.notes) L.push('','📝 '+r.notes); if(rv&&rv.comment) L.push('','💬 '+rv.comment); return L.join('\n'); }
window.wkRepShare=async()=>{ const r=RV&&RV.r; if(!r) return; const text=repText(r);
  try{ if(navigator.share){ await navigator.share({title:'A&J Daily Work — '+r.staff,text}); return; } }catch(e){ if(e&&e.name==='AbortError') return; }
  try{ await navigator.clipboard.writeText(text); alert('បានចម្លងអត្ថបទ — ដាក់ក្នុង Telegram / WhatsApp បាន'); }catch(e){ prompt('ចម្លងអត្ថបទនេះ៖',text); } };
window.wkRepPrint=()=>{ const r=RV&&RV.r; if(!r) return; const rv=REV[r._id]; const w=window.open('','_blank'); if(!w) return alert('សូមអនុញ្ញាត pop-up');
  const rows=tasksOf(r).map(t=>{ const a=(r.items&&r.items[t.id])||{}, m=rv&&rv.marks&&rv.marks[t.id]; return `<tr><td>${esc(t.t)}</td><td>${esc(ANS_LBL[a.v]||'—')}${a.n?'<br><small>'+esc(a.n)+'</small>':''}</td><td>${m?(m.m==='ok'?'✔ ត្រឹមត្រូវ':'✖ ខុស'+(m.n?'<br><small>'+esc(m.n)+'</small>':'')):'—'}</td></tr>`; }).join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>A&J ${esc(r.staff)} ${esc(r.date)}</title><style>body{font-family:'Kantumruy Pro',system-ui,sans-serif;padding:18px;color:#111}table{width:100%;border-collapse:collapse;margin:8px 0 14px;font-size:13px}th,td{border:1px solid #ccc;padding:6px;text-align:left;vertical-align:top}th{background:#f1f1ee}img.sg{max-width:240px;border:1px solid #ccc}</style></head><body>`+
    docHead('របាយការណ៍ការងារប្រចាំថ្ងៃ / Daily Work Report')+`<p><b>${esc(r.staff)}</b> · ${esc(lnOf(r))} · ${esc(dayName(r.date))} ${esc(fmtD(r.date))} ${esc(r.time||'')}</p>${r.room?`<p>🚪 បន្ទប់ <b>${esc(r.room)}</b> · ${esc(r.roomStatus||'')}${r.issues&&r.issues.length?' · ⚠️ '+esc(r.issues.join(', ')):''}</p>`:''}<table><tr><th>ការងារ</th><th>បុគ្គលិក</th><th>មេ</th></tr>${rows}</table>`+
    (r.notes?`<p>📝 ${esc(r.notes)}</p>`:'')+(rv&&rv.comment?`<p>💬 ${esc(rv.comment)}</p>`:'')+(r.sig?`<p>ហត្ថលេខាបុគ្គលិក<br><img class="sg" src="${esc(r.sig)}"></p>`:'')+`<script>setTimeout(()=>print(),500)<\/script></body></html>`); w.document.close(); };
function wkPaperEl(r){ const box=document.createElement('div'); box.innerHTML=wkPaper(r); return box.firstElementChild; }
window.wkRepPdf=btn=>{ const r=RV&&RV.r; if(!r) return; return busy(btn,async()=>{ await (await pdfWorker(wkPaperEl(r),docTitle({...r,type:'work'}))).w.save(); }); };
window.wkRepDrive=btn=>{ const r=RV&&RV.r; if(!r) return; return busy(btn,async()=>{ const title=docTitle({...r,type:'work'}); const uri=await (await pdfWorker(wkPaperEl(r),title)).w.outputPdf('datauristring');
  const j=await api('savePdf',{key:bossKey(),id:String(r._id),type:'work',month:String(r.date||'').slice(0,7),title,pdf:uri}); (S.pdfs=S.pdfs||{})[String(r._id)]=j.fileId;
  if(confirm('✅ បានរក្សាទុក PDF ក្នុង Google Drive។ បើកមើលឥឡូវ?')) window.open(j.url,'_blank'); }); };
window.wkEditSave=async()=>{ const r=RV&&RV.r; if(!r) return; const n=canon($('we_n').value), d=$('we_d').value, t=$('we_t').value;
  if(!n) return alert('សូមវាយឈ្មោះ'); if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return alert('សូមដាក់ថ្ងៃ');
  if(n===r.staff&&d===r.date&&t===(r.time||'')) return alert('មិនមានការកែ');
  const b=$('we_s'); b.disabled=true; b.textContent='⏳…';
  try{ const {_id,_origin,...base}=r; const rec={...base,staff:n,date:d,ci:d,time:t,editedAt:new Date().toISOString(),editedBy:'មេ'};
    const j=await api('submit',{type:'work',data:rec,key:bossKey()}); if(j&&j.pdfToken) api('savePdf',{id:j.id,token:j.pdfToken,type:'work',pdf:''}).catch(()=>{});
    const old=REV[r._id]; if(old){ const {_id:oid,_origin:oo,...rb}=old; const jr=await api('submit',{type:'workreview',data:{...rb,ref:String(j.id),staff:n,date:d,ci:d},key:bossKey()}); if(jr&&jr.pdfToken) api('savePdf',{id:jr.id,token:jr.pdfToken,type:'workreview',pdf:''}).catch(()=>{}); await api('delete',{key:bossKey(),id:String(oid)}).catch(()=>{}); delete REV[r._id]; REV[j.id]={...rb,ref:String(j.id),staff:n,date:d,_id:jr.id}; }
    await api('delete',{key:bossKey(),id:String(r._id)});
    WORK=WORK.filter(x=>String(x._id)!==String(r._id)); WORK.push({...rec,_id:j.id}); S.workRecs=WORK; closeDlg(); wkBoss();
  }catch(e){ alert('កែមិនបាន៖ '+e.message); b.disabled=false; b.textContent='💾 រក្សាទុកការកែ'; } };
window.wkDel=async i=>{ const r=ROWS[i]; if(!r) return;
  if(!confirm(`🗑 លុបរបាយការណ៍នេះ?\n${r.staff} · ${fmtD(r.date)} · ${lnOf(r)}\n(ទៅក្នុងធុងសំរាម — អាចយកមកវិញបាន)`)) return;
  try{ await api('delete',{key:bossKey(),id:String(r._id)}); }catch(e){ return alert('លុបមិនបាន៖ '+e.message); }
  WORK=WORK.filter(x=>String(x._id)!==String(r._id)); wkBoss(); };
window.wkCsv=()=>{
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const MS=WORK.filter(r=>String(r.date).startsWith(wkM)&&(!wkS||r.staff===wkS)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const rows=[['Date','Staff','Checklist','Task','Staff answer','Staff note','Boss check','Boss note','Result','Boss comment','Room','Room status','Room issues']];
  MS.forEach(r=>{ const rv=REV[r._id]; tasksOf(r).forEach(t=>{ const a=(r.items&&r.items[t.id])||{}, m=rv&&rv.marks&&rv.marks[t.id]; const j=judge(a.v,m&&m.m);
    rows.push([r.date,r.staff,lnOf(r),t.t,{y:'Done',n:'Not done',na:'N/A'}[a.v]||'',a.n||'',m?(m.m==='ok'?'Right':'Wrong'):'',m&&m.n||'',j==='false'?'FALSE REPORT':j==='diff'?'DIFFERENT':j==='same'?'Same':'',rv&&rv.comment||'',r.room||'',r.roomStatus||'',(r.issues||[]).join('; ')]); }); });
  const blob=new Blob(['﻿'+rows.map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`AJ-DailyWork-${wkM}${wkS?'-'+wkS:''}.csv`; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500); };
window.wkPrint=()=>{
  const w=window.open('','_blank'); if(!w) return alert('សូមអនុញ្ញាត pop-up');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>A&J Daily Work ${esc(wkM)}</title><style>body{font-family:'Kantumruy Pro',system-ui,sans-serif;padding:18px;color:#111}table{width:100%;border-collapse:collapse;margin:8px 0 18px;font-size:13px}th,td{border:1px solid #ccc;padding:6px;text-align:left}th{background:#f1f1ee}.att-who{display:flex;flex-wrap:wrap;gap:6px}.att-chip{padding:4px 10px;border-radius:99px;background:#eee}.wk-noprint{display:none}tr.wk-diff td{background:#fdf2dc}.wk-bad{color:#b42318;font-weight:600}.wk-ok{color:#1f7a3a}.wk-warn{color:#a15c07;font-weight:600}</style></head><body>`+
    docHead('របាយការណ៍ការងារប្រចាំថ្ងៃ / Daily Work — '+fmtD(wkM)+(wkS?' · '+wkS:''))+$('wkPrintArea').innerHTML+`<script>setTimeout(()=>print(),400)<\/script></body></html>`); w.document.close(); };

/* keep work records out of "ហ្វមទាំងអស់" lists; give them their own tab */
const _renderAll=window.renderAll;
window.renderAll=renderAll=function(){
  if(Array.isArray(S.forms)&&S.forms.some(r=>r.type==='work'||r.type==='workreview')){ const seen=new Set();
    RPL={}; S.forms.filter(r=>r.type==='work'&&r.reply&&r.ref).sort((a,b)=>String(a.at).localeCompare(String(b.at))).forEach(r=>{ const L=RPL[r.ref]=RPL[r.ref]||[]; if(!L.some(o=>o.at===r.at)) L.push(r); });
    WORK=S.forms.filter(r=>r.type==='work'&&!r.reply&&r.staff&&r.at).filter(r=>{ const k=r.staff+'|'+r.shift+'|'+r.at; if(seen.has(k)) return false; seen.add(k); return true; });
    REV={}; S.forms.filter(r=>r.type==='workreview'&&r.ref).sort((a,b)=>String(a.at).localeCompare(String(b.at))).forEach(r=>{ const o=REV[r.ref], L=OLDRV[r.ref]=OLDRV[r.ref]||[]; if(o&&o._id&&!L.includes(String(o._id))) L.push(String(o._id)); REV[r.ref]=r; });
    S.workRecs=WORK; S.forms=S.forms.filter(r=>r.type!=='work'&&r.type!=='workreview'); }
  _renderAll.apply(this,arguments); injectBoss(); wkBoss();
};
const _launch=window.renderLauncher;
window.renderLauncher=renderLauncher=function(){ _launch.apply(this,arguments); const L=$('launcher'); if(!L||L.querySelector('[data-wk]')) return;
  const t=today(); const n=new Set(WORK.filter(r=>r.date===t).map(r=>r.staff)).size, un=WORK.filter(r=>!REV[r._id]).length;
  const d=document.createElement('button'); d.setAttribute('data-wk','1'); d.className='tile'; d.onclick=()=>showTab('work');
  d.innerHTML=`<span class="ti">📋</span><b>ការងារប្រចាំថ្ងៃ</b><span class="ts">ថ្ងៃនេះ ${n} នាក់${un?' · ⏳ '+un+' រង់ចាំត្រួត':''}</span>`;
  const att=L.querySelector('[data-att]'); att?att.after(d):L.appendChild(d); };
function homeLink(){ const h=$('homeList'); if(h&&!h.querySelector('[href="#f/work"]')) h.insertAdjacentHTML('afterbegin',`<a href="#f/work"><div class="card"><h3>📋 របាយការណ៍ការងារប្រចាំថ្ងៃ</h3><div class="muted">បុគ្គលិកចុចឈ្មោះខ្លួនឯង ធីកការងារ ហើយស៊ីញ៉េ</div></div></a>`); }
window.addEventListener('hashchange',homeLink);
if(location.hash==='#f/work') route(); else homeLink();
if($('bossApp')&&!$('bossApp').classList.contains('hide')){ injectBoss(); wkBoss(); }
/* ---------- 🔴 one-tap batch of warning letters: open the hub with ?warnset=<base64url JSON> while logged in as boss ----------
   JSON: [{staff,date,ref,list,listName,lists:[...],badIds:[...],badNotes:{id:note},bad:[text],comment,warn}] */
(async function warnSet(){
  const sp=new URLSearchParams(location.search), q=sp.get('warnset'), z=sp.get('wz'); if(!q&&!z) return;
  let W; try{ if(z){ const bin=atob(z.replace(/-/g,'+').replace(/_/g,'/')), u8=Uint8Array.from(bin,c=>c.charCodeAt(0));
      W=JSON.parse(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()); }
    else W=JSON.parse(decodeURIComponent(escape(atob(q.replace(/-/g,'+').replace(/_/g,'/'))))); }catch(e){ alert('Link ខូច៖ '+e.message); return; } if(!Array.isArray(W)||!W.length) return;
  const ov=document.createElement('div'); ov.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);overflow:auto;padding:16px';
  const box=document.createElement('div'); box.style.cssText='max-width:680px;margin:0 auto;background:var(--bg,#fff);border-radius:16px;padding:16px'; ov.appendChild(box);
  const close=()=>{ ov.remove(); history.replaceState(null,'',location.pathname+location.hash); };
  function preview(){ box.innerHTML=`<h2 style="margin-top:0">${W.some(x=>!x.praise)?'🔴 ចេញលិខិតព្រមាន':'🌟 ចេញលិខិតសរសើរ'} (${W.length} នាក់)</h2>${W.map(x=>(x.praise?praiseLetter:warnLetter)({...x,s:x.listName,d:x.date,m:x.comment})).join('')}
    <div class="nav2"><button class="btn alt" id="ws_no">បោះបង់</button><button class="btn big" id="ws_go">✅ ${W.some(x=>!x.praise)?'ចេញលិខិតព្រមានទាំងអស់':'ចេញលិខិតសរសើរ'}</button></div>`;
    box.querySelector('#ws_no').onclick=close; box.querySelector('#ws_go').onclick=go; }
  async function go(){ const b=box.querySelector('#ws_go'); b.disabled=true; b.textContent='⏳ កំពុងរក្សាទុក…';
    const errs=[]; try{ try{ await AC().load(bossKey()); }catch(e){ errs.push('load: '+e.message); } const w=wcfg(); const at=new Date().toISOString(); const C0=AC().get()||{}; if(!((Array.isArray(C0.shifts)&&C0.shifts.length)||(Array.isArray(C0.staff)&&C0.staff.length))) throw new Error('ទូរស័ព្ទនេះគ្មានការកំណត់ពេញលេញ — មិនបានរក្សាទុកអ្វីទេ។ សូមប្រាប់ Claude');
      for(const x of W){ if(x.praise){ if(Array.isArray(w.fb[x.staff])) w.fb[x.staff]=w.fb[x.staff].filter(y=>!(y&&y.praise)); w.msg=Array.isArray(w.msg)?w.msg.filter(m=>!(m&&m.ref===String(x.ref))):[]; w.msg.unshift({id:'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),at,to:x.to||{k:'s',v:'n'},who:x.staff,cat:'info',ref:String(x.ref),m:'🌟 លិខិតសរសើរ និងថ្លែងអំណរគុណ\n\n'+(x.comment||'')+'\n\n— គណៈគ្រប់គ្រង A&J Kampot Boutique'}); continue; } const marks={}; (x.badIds||[]).forEach(id=>{ marks[id]={m:'bad',...((x.badNotes||{})[id]?{n:x.badNotes[id]}:{})}; });
        const rec={type:'workreview',ref:String(x.ref),staff:x.staff,date:x.date,shift:'',shiftName:'',list:x.list||'',listName:x.listName||'',marks,comment:x.comment||'',warn:x.warn||1,at,ci:x.date,ciAt:at,device:'មេ'};
        let j=null; try{ j=await api('submit',{type:'workreview',data:rec,key:bossKey()}); if(j&&j.pdfToken) api('savePdf',{id:j.id,token:j.pdfToken,type:'workreview',pdf:''}).catch(()=>{}); if(j&&j.id&&x.replaceId) await api('delete',{key:bossKey(),id:String(x.replaceId)}).catch(e=>errs.push('delete: '+e.message)); }catch(e){ errs.push(x.staff+': '+e.message); }
        if(typeof REV==='object') REV[String(x.ref)]={...rec,_id:j&&j.id};
        const a=(w.fb[x.staff]=Array.isArray(w.fb[x.staff])?w.fb[x.staff]:[]).filter(y=>!(y.ref===String(x.ref)));
        a.unshift({ref:String(x.ref),d:x.date,s:x.listName||'',m:x.comment||'',bad:x.bad||[],at,warn:x.warn||1,list:x.list||'',lists:x.lists||[],badIds:x.badIds||[]}); w.fb[x.staff]=a.slice(0,10); }
      let kept=false; try{ kept=await pushCfg(); }catch(e){ errs.push('cfg: '+e.message); }
      box.innerHTML=`<h2 style="margin-top:0">${kept?(W.some(x=>!x.praise)?'✅ បានចេញលិខិតព្រមានរួចរាល់':'✅ បានចេញលិខិតសរសើររួចរាល់'):'⚠️ បានរក្សាទុករបាយការណ៍ ប៉ុន្តែម៉ាស៊ីនមេមិនទាន់រក្សាសារ'}</h2><p>${W.map(x=>esc(x.staff)).join(' · ')}</p>${errs.length?`<p class="muted" style="font-size:12px">ℹ️ ${errs.map(esc).join('<br>')}</p>`:''}<p class="muted">បុគ្គលិកនឹងឃើញលិខិត${W.some(x=>!x.praise)?'ពណ៌ក្រហម':'ពណ៌បៃតង'} ពេលបើកទំព័រ 📋 ការងារប្រចាំថ្ងៃ (${WARN_DAYS} ថ្ងៃ)។</p><div class="nav2"><button class="btn big" id="ws_ok">OK</button></div>`;
      box.querySelector('#ws_ok').onclick=()=>{ close(); if(typeof wkBoss==='function') try{ wkBoss(); }catch(e){} };
    }catch(e){ alert('មិនបាន៖ '+e.message); b.disabled=false; b.textContent='✅ ចេញលិខិតព្រមានទាំងអស់'; } }
  const wait=()=>{ if(bossKey()){ document.body.appendChild(ov); preview(); } else setTimeout(wait,1500); };
  wait();
})();
})();
/* ---------- 🔧 one-tap config repair: open ?cfgfix=1 while logged in as boss → re-save the full config kept on this phone ---------- */
(function cfgFix(){
  if(!new URLSearchParams(location.search).get('cfgfix')) return;
  const ov=document.createElement('div'); ov.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);overflow:auto;padding:16px';
  const box=document.createElement('div'); box.style.cssText='max-width:620px;margin:0 auto;background:var(--bg,#fff);border-radius:16px;padding:16px'; ov.appendChild(box);
  const close=()=>{ ov.remove(); history.replaceState(null,'',location.pathname+location.hash); };
  const info=c=>{ const w=(c&&c.work)||{}; const fb=w.fb||{}; const all=Object.values(fb).flat().filter(Boolean);
    return {lists:Array.isArray(w.lists)?w.lists.length:0, staff:Array.isArray(c&&c.staff)?c.staff.length:0, warn:all.filter(x=>x.warn).length, praise:all.filter(x=>x.praise).length, size:JSON.stringify(c||{}).length}; };
  const row=(t,i)=>`<div>${t}: បញ្ជីការងារ ${i.lists} · បុគ្គលិក ${i.staff} · 🔴 ${i.warn} · 🌟 ${i.praise} · ${i.size} តួ</div>`;
  async function show(){ const loc=info(window.ajCfg.get()); let srv='—'; try{ const j=await api('attCfg',{key:bossKey()}); srv=j&&j.cfg?row('ម៉ាស៊ីនមេ',info(j.cfg)):'គ្មាន'; }catch(e){ srv='⚠️ ម៉ាស៊ីនមេខូច៖ '+esc(e.message.slice(0,60)); }
    const okLocal=loc.lists>0;
    box.innerHTML=`<h2 style="margin-top:0">🔧 ជួសជុលការកំណត់ Hub</h2>${row('ទូរស័ព្ទនេះ',loc)}<div>${srv}</div>
    ${okLocal?`<p>ចុចប៊ូតុងខាងក្រោម ដើម្បីរក្សាទុកការកំណត់ពេញលេញពីទូរស័ព្ទនេះ ទៅម៉ាស៊ីនមេវិញ។</p>`:`<p style="color:var(--bad)">ទូរស័ព្ទនេះគ្មានការកំណត់ពេញលេញទេ — សូមកុំចុច ហើយប្រាប់ Claude។</p>`}
    <div class="nav2"><button class="btn alt" id="cf_no">បិទ</button>${okLocal?'<button class="btn big" id="cf_go">🔧 ជួសជុលឥឡូវ</button>':''}</div>`;
    box.querySelector('#cf_no').onclick=close; const g=box.querySelector('#cf_go'); if(g) g.onclick=go; }
  async function go(){ const b=box.querySelector('#cf_go'); b.disabled=true; b.textContent='⏳ កំពុងរក្សាទុក…';
    try{ const c=window.ajCfg.get(); await api('setAttCfg',{key:bossKey(),cfg:c}); const j=await api('attCfg',{key:bossKey()}); const i=info(j&&j.cfg);
      box.innerHTML=`<h2 style="margin-top:0">${i.lists?'✅ ជួសជុលរួចរាល់':'⚠️ មិនទាន់រួច'}</h2>${row('ម៉ាស៊ីនមេ',i)}<div class="nav2"><button class="btn big" id="cf_ok">OK</button></div>`;
      box.querySelector('#cf_ok').onclick=close;
    }catch(e){ box.insertAdjacentHTML('beforeend',`<p style="color:var(--bad)">⚠️ ${esc(e.message)}</p>`); b.disabled=false; b.textContent='🔧 ជួសជុលឥឡូវ'; } }
  const wait=()=>{ if(typeof bossKey==='function'&&bossKey()){ document.body.appendChild(ov); box.innerHTML='⏳…'; show(); } else setTimeout(wait,1500); };
  wait();
})();
