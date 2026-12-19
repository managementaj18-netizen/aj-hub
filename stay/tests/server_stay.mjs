import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
import {makeDB} from './d1shim.mjs';const {onRequest}=await import('../functions/api/[[path]].js');
const DB=makeDB();const root=new URL('../public/',import.meta.url).pathname;
const mime={'.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png'};
http.createServer(async(req,res)=>{try{
 if(req.url.startsWith('/api/')){const chunks=[];for await(const c of req)chunks.push(c);const body=chunks.length?Buffer.concat(chunks):undefined;
  const r=await onRequest({request:new Request('http://localhost:8802'+req.url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:body}),env:{DB}});
  res.writeHead(r.status,{'content-type':r.headers.get('content-type')||'application/json'});res.end(Buffer.from(await r.arrayBuffer()));return}
 let f=req.url.split('?')[0];if(f==='/')f='/index.html';if(f==='/book')f='/book.html';const fp=path.join(root,f);
 if(!fs.existsSync(fp)){res.writeHead(404);res.end('nf');return}
 res.writeHead(200,{'content-type':mime[path.extname(fp)]||'application/octet-stream'});res.end(fs.readFileSync(fp))}catch(e){res.writeHead(500);res.end(String(e))}}).listen(8802,()=>console.log('up'));
