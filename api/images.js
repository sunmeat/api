"use strict";
const {key,upstream,endpoint,ApiError}=require("../lib/upstream");
function safeUrl(value,hosts) {
  try { const u=new URL(value); return u.protocol==="https:"&&hosts.includes(u.hostname)?u.href:null; } catch { return null; }
}
module.exports=endpoint(async req=>{
  const raw=req.query.q;
  if(typeof raw!=="string"||!raw.trim()||raw.length>100) throw new ApiError(400,"Введіть пошуковий запит від 1 до 100 символів");
  const q=raw.trim().replace(/\s+/g," ");
  const url=new URL("https://pixabay.com/api/");
  url.search=new URLSearchParams({key:key("PIXABAY_KEY"),q,image_type:"photo",safesearch:"true",per_page:"5",lang:"en"});
  const data=await upstream(url);
  if(!Array.isArray(data.hits)) throw new ApiError(502,"Немає результатів Pixabay");
  return {source:"Pixabay",query:q,total:data.totalHits,results:data.hits.map(p=>({
    id:p.id,tags:p.tags,user:p.user,preview:safeUrl(p.webformatURL,["pixabay.com","cdn.pixabay.com"]),page:safeUrl(p.pageURL,["pixabay.com","www.pixabay.com"])
  })).filter(p=>p.preview&&p.page).slice(0,5)};
},86400);
