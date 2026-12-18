import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.txt':'text/plain; charset=utf-8','.css':'text/css','.js':'text/javascript'};
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://127.0.0.1');const rel=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));const file=path.resolve(root,rel);if(!file.startsWith(path.resolve(root))||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end('Not found');return}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res)});
server.listen(8765,'127.0.0.1',()=>console.log('OrbitSim test server: http://127.0.0.1:8765'));
