"use strict";
const {createHmac}=require("node:crypto");
const {isIP}=require("node:net");
const {ApiError}=require("./upstream");
const PATH="api-lab-jokes/ledger-v1.json";
const PER_IP=15, PER_DAY=100;
// Conservative reservation: 1 cent per call, up to $0.15 per IP.
// Fixed small prompts and 256 completion tokens cost far less at published rates.
const RESERVE_MICROUSD=10000, CLIENT_BUDGET_MICROUSD=1000000;
function clientId(req){
  // Vercel overwrites this header. Never accept client-supplied IP in body.
  const ip=req.headers["x-vercel-forwarded-for"];
  if(typeof ip!=="string"||!isIP(ip.trim())||!process.env.VERCEL) throw new ApiError(503,"Не вдалося надійно визначити IP-адресу.");
  // Normalize IPv4-mapped addresses; IPv6 grouped by /64 to reduce rotation abuse.
  let address=ip.trim().toLowerCase();
  if(address.startsWith("::ffff:")&&isIP(address.slice(7))===4) address=address.slice(7);
  if(isIP(address)===6){
    const [left,right=""]=address.split("::");
    const a=left?left.split(":"):[],b=right?right.split(":"):[];
    const parts=address.includes("::")?[...a,...Array(8-a.length-b.length).fill("0"),...b]:a;
    address=parts.slice(0,4).map(x=>parseInt(x,16).toString(16)).join(":")+"::/64";
  }
  const salt=process.env.BLOB_READ_WRITE_TOKEN;
  if(!salt) throw new ApiError(503,"Захист бюджету ще не налаштовано.");
  return createHmac("sha256",salt).update(address).digest("hex");
}
function reserveState(current,id,day){
  if(!current||current.version!==1||!current.clients||typeof current.clients!=="object"||Array.isArray(current.clients)||!Number.isSafeInteger(current.daily)||current.daily<0) throw new ApiError(503,"Лічильник бюджету недоступний.");
  const used=current.clients[id]??0;
  if(!Number.isSafeInteger(used)||used<0)throw new ApiError(503,"Лічильник бюджету недоступний.");
  if(used>=PER_IP||(used+1)*RESERVE_MICROUSD>CLIENT_BUDGET_MICROUSD){
    const error=new ApiError(429,"Ліміт 15 спроб для цієї IP-адреси вичерпано.");error.remaining=0;throw error;
  }
  const daily=current.day===day?current.daily:0;
  if(daily>=PER_DAY) throw new ApiError(429,"Загальний добовий ліміт асистента вичерпано. Спробуйте завтра (UTC).");
  return {state:{version:1,day,daily:daily+1,clients:{...current.clients,[id]:used+1}},remaining:PER_IP-used-1};
}
async function reserve(req){
  const id=clientId(req);
  const day=new Date().toISOString().slice(0,10);
  try {
    const {get,put,BlobPreconditionFailedError}=await import("@vercel/blob");
    for(let attempt=0;attempt<4;attempt++){
      const stored=await get(PATH,{access:"private",useCache:false,abortSignal:AbortSignal.timeout(4000)});
      let current={version:1,day,daily:0,clients:{}},etag;
      if(stored){
        if(stored.statusCode!==200||!stored.stream||!stored.blob?.etag)throw new Error("invalid ledger");
        etag=stored.blob.etag;
        current=JSON.parse(await new Response(stored.stream).text());
      }
      const next=reserveState(current,id,day);
      try{
        await put(PATH,JSON.stringify(next.state),{access:"private",addRandomSuffix:false,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{}),contentType:"application/json",abortSignal:AbortSignal.timeout(4000)});
        return next.remaining;
      }catch(error){
        if(error instanceof BlobPreconditionFailedError||(!etag&&/already exists/i.test(error.message))) continue;
        throw error;
      }
    }
    throw new Error("ledger conflict");
  }catch(error){
    if(error instanceof ApiError)throw error;
    throw new ApiError(503,"Захист бюджету тимчасово недоступний. Платний запит не надіслано. Спробуйте пізніше.");
  }
}
module.exports={reserve,reserveState,clientId,PER_IP,PER_DAY,RESERVE_MICROUSD,CLIENT_BUDGET_MICROUSD};
