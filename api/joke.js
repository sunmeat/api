"use strict";
const {ApiError,key}=require("../lib/upstream");
const {reserve}=require("../lib/joke-limits");
const MODEL="deepseek-ai/deepseek-v4.1-flash-1214";
const THEMES={odesa:"Одеса, одеський гумор та побут",ai:"штучний інтелект і технології",cats:"коти та їхні звички",dogs:"собаки та їхні звички"};
const SYSTEM="Ти дотепний українськомовний гуморист. Напиши лише один оригінальний короткий анекдот (до 80 слів) на задану тему. Живий природний гумор, несподівана кінцівка. Без пояснень, заголовків, образ, дискримінації, ненормативної лексики, жорстокості, сексуального контенту або політики. Без посилань. Відповідай українською.";
function parse(req){
  if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))throw new ApiError(415,"Потрібен JSON-запит.");
  if(Number(req.headers["content-length"])>256)throw new ApiError(413,"Запит завеликий.");
  let body=req.body;
  if(typeof body==="string"||Buffer.isBuffer(body)){
    if(Buffer.byteLength(body)>256)throw new ApiError(413,"Запит завеликий.");
    try{body=JSON.parse(body.toString());}catch{throw new ApiError(400,"Некоректний JSON.");}
  }
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==1||!Object.hasOwn(THEMES,body.topic)||typeof body.topic!=="string")throw new ApiError(400,"Оберіть одну з чотирьох тем.");
  return body.topic;
}
module.exports=async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Використовуйте POST."});}
  let remaining;
  try {
    // Browser cross-origin requests are blocked. Direct bots still face persistent quota.
    const origin=req.headers.origin;
    if(origin){
      let same=false;try{same=new URL(origin).host===req.headers.host&&new URL(origin).protocol==="https:";}catch{}
      if(!same)throw new ApiError(403,"Запити з інших сайтів заборонено.");
    }
    if(req.headers["sec-fetch-site"]==="cross-site")throw new ApiError(403,"Запити з інших сайтів заборонено.");
    const topic=parse(req);
    const secret=key("DEPLOY_API_KEY");
    remaining=await reserve(req);
    let response;
    try{
      response=await fetch("https://api.deploy.com/api/v1/chat/completions",{
        method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Type":"application/json",Accept:"application/json"},
        body:JSON.stringify({model:MODEL,messages:[{role:"system",content:SYSTEM},{role:"user",content:"Розкажи анекдот. Тема: "+THEMES[topic]}],max_completion_tokens:256,reasoning_effort:"none",temperature:0.9,stream:false}),
        signal:AbortSignal.timeout(25000)
      });
    }catch(error){throw new ApiError(error.name==="TimeoutError"||error.name==="AbortError"?504:502,"ШІ не відповів вчасно або недоступний. Автоматичний повтор вимкнено.");}
    if(!response.ok){
      const status=response.status;
      if(status===401||status===403)throw new ApiError(503,"Ключ ШІ не прийнято. Повідомте адміністратора.");
      if([402,405].includes(status))throw new ApiError(503,"Сервіс ШІ призупинено або вичерпано баланс.");
      if(status===429)throw new ApiError(429,"Постачальник ШІ обмежив частоту запитів. Спробуйте пізніше.");
      throw new ApiError(502,"Постачальник ШІ повернув помилку ("+status+").");
    }
    let data;try{data=await response.json();}catch{throw new ApiError(502,"Некоректна відповідь ШІ.");}
    const text=data.choices?.[0]?.message?.content;
    if(typeof text!=="string"||!text.trim())throw new ApiError(502,"ШІ не повернув анекдот. Спробуйте іншу тему.");
    const usage=data.usage;
    const tokens=Number.isSafeInteger(usage?.prompt_tokens)&&Number.isSafeInteger(usage?.completion_tokens)?{input:usage.prompt_tokens,output:usage.completion_tokens}:null;
    return res.status(200).json({joke:text.trim().slice(0,1800),topic,model:MODEL,remaining,...(tokens?{tokens,estimatedCostUsd:Number(((tokens.input*0.10+tokens.output*0.35)/1000000).toFixed(8))}:{})});
  }catch(error){
    return res.status(error instanceof ApiError?error.status:500).json({error:error instanceof ApiError?error.message:"Внутрішня помилка. Спробуйте пізніше.",...(Number.isInteger(error.remaining??remaining)?{remaining:error.remaining??remaining}:{})});
  }
};
