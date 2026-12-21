import { createServer } from "node:http";
import next from "next";
import { pathToFileURL } from "node:url";
import { operations } from "./operations.mjs";
import { openStore } from "./store.mjs";

export async function serve(db,port=3210) {
  process.env.LUAGAO_LOCAL="1";
  const hostname="127.0.0.1";
  const app=next({dev:true,hostname,port});
  const handler=app.getRequestHandler();
  const api=operations(db);
  await app.prepare();
  const server=createServer((req,res)=>{
    if(req.headers.host!==hostname+":"+port) { res.writeHead(403);res.end();return; }
    res.setHeader("X-Frame-Options","DENY");
    if(req.url.startsWith("/api/ops/")) return api(req,res);
    const path=req.url.split("?")[0];
    if(path!=="/" && !path.startsWith("/_next/") && !path.startsWith("/icons/") && path!=="/manifest.json"){
      res.writeHead(302,{Location:"/"});
      res.end();
      return;
    }
    return handler(req,res);
  });
  server.requestTimeout=15000;
  server.headersTimeout=10000;
  server.listen(port,hostname,()=>console.info("Luagao · http://"+hostname+":"+port));
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.LUAGAO_OPS_PORT) || 3210;
  await serve(openStore(process.env.LUAGAO_OPS_DB || undefined), port);
}
