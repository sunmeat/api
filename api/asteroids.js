"use strict";
const {key,upstream,endpoint,ApiError}=require("../lib/upstream");
module.exports=endpoint(async()=>{
  const now=Date.now();
  const start=new Date(now).toISOString().slice(0,10);
  const end=new Date(now+6*86400000).toISOString().slice(0,10);
  const url=new URL("https://api.nasa.gov/neo/rest/v1/feed");
  url.search=new URLSearchParams({start_date:start,end_date:end,api_key:key("NASA_API")});
  const data=await upstream(url);
  if(!data.near_earth_objects) throw new ApiError(502,"Немає даних NeoWs");
  const seen=new Map();
  for(const group of Object.values(data.near_earth_objects)) for(const a of group) {
    for(const approach of a.close_approach_data||[]) {
      const time=Number(approach.epoch_date_close_approach);
      if(approach.orbiting_body!=="Earth"||!Number.isFinite(time)||time<=now) continue;
      const existing=seen.get(a.id);
      if(existing&&existing.approach<=time) continue;
      seen.set(a.id,{id:a.id,name:a.name,approach:time,distanceKm:Number(approach.miss_distance?.kilometers),speedKmh:Number(approach.relative_velocity?.kilometers_per_hour),diameterMin:Number(a.estimated_diameter?.meters?.estimated_diameter_min),diameterMax:Number(a.estimated_diameter?.meters?.estimated_diameter_max),hazardous:a.is_potentially_hazardous_asteroid===true});
    }
  }
  return {source:"NASA NeoWs",start,end,generatedAt:new Date(now).toISOString(),results:[...seen.values()].sort((a,b)=>a.approach-b.approach).slice(0,10)};
},60);
