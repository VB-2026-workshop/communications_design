const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../web');
const mime = {'.mp3':'audio/mpeg','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8'};
const server=http.createServer((req,res)=>{
  if(req.url==='/__health'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({project:'hollow_city',root,port:4187,pid:process.pid}));return;}
  let request;
  try{request=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}catch{res.writeHead(400);res.end();return;}
  const file=path.resolve(root,'.'+(request==='/'?'/index.html':request));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  fs.stat(file,(err,s)=>{
    if(err||!s.isFile()){res.writeHead(404);res.end('Not found');return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    fs.createReadStream(file).pipe(res);
  });
});
server.on('error',e=>{console.error(e);process.exit(1);});
server.listen(4187,'127.0.0.1',()=>console.log(`HOLLOW CITY http://127.0.0.1:4187/ pid=${process.pid}`));
