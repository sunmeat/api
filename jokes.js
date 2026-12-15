"use strict";
(() => {
  const form=document.getElementById("joke-form");
  if(!form) return;
  const button=document.getElementById("joke-submit");
  const topics=document.getElementById("joke-topics");
  const result=document.getElementById("joke-result");
  const quota=document.getElementById("joke-quota");
  const request=document.getElementById("joke-request");
  const json=document.getElementById("joke-json");
  const copy=document.getElementById("joke-copy");
  let last="";
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(button.disabled) return;
    const topic=new FormData(form).get("topic");
    if(!["odesa","ai","cats","dogs"].includes(topic)) return;
    button.disabled=true; topics.disabled=true; copy.hidden=true; last="";
    result.classList.remove("error"); result.textContent="Гуморист вигадує анекдот…";
    request.textContent="POST /api/joke\n"+JSON.stringify({topic},null,2);
    json.textContent="";
    try {
      const response=await fetch("/api/joke",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({topic}),signal:AbortSignal.timeout(45000),cache:"no-store"});
      request.textContent+="\nHTTP "+response.status;
      let data;
      try{data=await response.json();}catch{throw new Error("Сервер повернув некоректну відповідь. Спробуйте пізніше.");}
      json.textContent=JSON.stringify(data,null,2);
      if(Number.isInteger(data.remaining)) quota.textContent="Залишилося спроб для цієї IP-адреси: "+data.remaining+" із 15. Помилки після резервування також враховуються.";
      if(!response.ok) throw new Error(data.error||"Не вдалося отримати анекдот.");
      if(typeof data.joke!=="string"||!data.joke.trim()) throw new Error("Модель не повернула анекдот.");
      last=data.joke;result.textContent=last;copy.hidden=false;
    } catch(error) {
      result.classList.add("error");
      result.textContent=error.name==="TimeoutError"||error.name==="AbortError"?"Час очікування вичерпано. Автоматичний повтор не виконується, щоб не витрачати кошти двічі.":error instanceof TypeError?"Помилка мережі. Перевірте інтернет-з'єднання.":error.message;
    } finally {
      button.disabled=false;topics.disabled=false;
    }
  });
  copy.addEventListener("click",async()=>{
    if(!last)return;
    try{await navigator.clipboard.writeText(last);copy.textContent="Скопійовано";}catch{copy.textContent="Не вдалося скопіювати";}
    setTimeout(()=>{copy.textContent="Копіювати анекдот";},1500);
  });
})();
