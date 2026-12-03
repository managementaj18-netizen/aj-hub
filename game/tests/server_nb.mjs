// Test server: serves the notebook app and the sync API (in-memory D1). PORT=8801
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
import {makeDB} from './d1shim.mjs';import {onRequest} from '../functions/api/nb/[[path]].js';
const DB=makeDB();const root=new URL('../public/try-6d7b31c6ea/notes/',import.meta.url).pathname;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'};
http.createServer(async(req,res)=>{try{
 if(req.url.startsWith('/api/nb')){const ch=[];for await(const c of req)ch.push(c);const body=ch.length?Buffer.concat(ch):undefined;
  const r=await onRequest({request:new Request('http://localhost:8801'+req.url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:body}),env:{DB}});
  res.writeHead(r.status,{'content-type':'application/json'});res.end(await r.text());return}
 let f=req.url.split('?')[0].replace('/try-6d7b31c6ea/notes','');if(f.endsWith('/'))f+='index.html';const fp=path.join(root,f);
 if(!fs.existsSync(fp)){res.writeHead(404);res.end('nf');return}
 res.writeHead(200,{'content-type':mime[path.extname(fp)]||'application/octet-stream'});res.end(fs.readFileSync(fp))}catch(e){res.writeHead(500);res.end(String(e))}}).listen(+(process.env.PORT||8801),()=>console.log('up'));
