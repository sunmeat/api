"use strict";
// Цей модуль виконується виключно на сервері. Не повертаємо URL із ключами,
// оригінальні помилки постачальника або його необроблений JSON.
class ApiError extends Error { constructor(status,message){ super(message); this.status=status; } }
function key(name) {
  const value=process.env[name]?.trim();
  if(!value) throw new ApiError(503,"На сервері не налаштовано "+name);
  return value;
}
async function upstream(url,headers={}) {
  let response;
  try { response=await fetch(url,{headers,signal:AbortSignal.timeout(12000)}); }
  catch { throw new ApiError(502,"Сторонній сервіс недоступний"); }
  if(!response.ok) throw new ApiError(response.status===429?429:502,"Сторонній API повернув HTTP "+response.status);
  try { return await response.json(); } catch { throw new ApiError(502,"Некоректна JSON-відповідь"); }
}
function endpoint(handler,seconds) {
  return async (req,res)=>{
    if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Підтримується тільки GET"});}
    try {
      const data=await handler(req);
      res.setHeader("Cache-Control","public, max-age="+seconds);
      res.setHeader("Vercel-CDN-Cache-Control","public, s-maxage="+seconds);
      return res.status(200).json(data);
    } catch(error) {
      res.setHeader("Cache-Control","no-store");
      return res.status(error instanceof ApiError?error.status:502).json({error:error instanceof ApiError?error.message:"Не вдалося отримати дані"});
    }
  };
}
module.exports={ApiError,key,upstream,endpoint};
