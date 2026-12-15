"use strict";

// Усі запити виконуються безпосередньо з браузера.
const $ = (selector, root = document) => root.querySelector(selector);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// Спільна функція для HTTP-запитів, обробки помилок та JSON.
async function getJSON(card, url, options = {}) {
  const method = options.method || "GET";
  $(".request", card).textContent += method + " " + url +
    (options.body ? "\n" + JSON.stringify(JSON.parse(options.body), null, 2) : "") + "\n";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    $(".request", card).textContent += "HTTP " + response.status + "\n\n";
    if (!response.ok) { let message="HTTP "+response.status; try { const error=await response.json(); if(typeof error.error==="string") message += ": "+error.error; } catch {} throw new Error(message); }
    const data = await response.json();
    $(".json", card).textContent = JSON.stringify(data, null, 2);
    return data;
  } catch (error) {
    $(".request", card).textContent += "Помилка: " + error.message + "\n\n";
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function weatherLabel(code) {
  if (code === 0) return "☀️ Ясно";
  if (code === 1 || code === 2) return "🌤️ Мінлива хмарність";
  if (code === 3) return "☁️ Хмарно";
  if ([45, 48].includes(code)) return "🌫️ Туман";
  if ([51, 53, 55, 56, 57].includes(code)) return "🌦️ Мряка";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "🌧️ Дощ";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "❄️ Сніг";
  if ([95, 96, 99].includes(code)) return "⛈️ Гроза";
  return "Немає опису";
}

function temperature(value) {
  return Number.isFinite(value) ? Math.round(value) + "°" : "—";
}

async function weather(card, latitude, longitude) {
  const params = new URLSearchParams({
    latitude, longitude,
    daily: "temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max",
    timezone: "Europe/Kyiv",
    forecast_days: 2
  });
  const data = await getJSON(card, "https://api.open-meteo.com/v1/forecast?" + params);
  const daily = data.daily;
  if (!daily || daily.time.length < 2) throw new Error("Неповний прогноз");
  const grid = element("div", undefined, "forecast");
  for (let i = 0; i < 2; i++) {
    const day = element("div", undefined, "day");
    const date = daily.time[i].split("-").reverse().join(".");
    day.append(
      element("small", (i === 0 ? "Сьогодні" : "Завтра") + " · " + date),
      element("strong", temperature(daily.temperature_2m_min[i]) + " / " + temperature(daily.temperature_2m_max[i])),
      element("p", weatherLabel(daily.weather_code[i])),
      element("small", "Імовірність опадів: " + (daily.precipitation_probability_max[i] ?? "—") + (daily.precipitation_probability_max[i] == null ? "" : "%"))
    );
    grid.append(day);
  }
  return grid;
}

const currencies = [
  ["USD", "🇺🇸 Долар США"], ["EUR", "🇪🇺 Євро"], ["PLN", "🇵🇱 Злотий"]
];

function kyivDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const part = type => parts.find(p => p.type === type).value;
  return part("year") + part("month") + part("day");
}

async function exchange(card) {
  let rates, label;
  try {
    const data = await getJSON(card, "https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?date=" + kyivDate() + "&json");
    if (!Array.isArray(data)) throw new Error("НБУ: невірна відповідь");
    rates = currencies.map(([code]) => data.find(item => item.cc === code)?.rate);
    if (!rates.every(rate => Number.isFinite(rate) && rate > 0)) throw new Error("НБУ: неповні курси");
    label = "Офіційний курс НБУ · " + data[0].exchangedate;
  } catch {
    // Резерв без ключа, якщо НБУ недоступний або блокує CORS.
    const data = await getJSON(card, "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/uah.json");
    rates = currencies.map(([code]) => 1 / data.uah[code.toLowerCase()]);
    if (!rates.every(rate => Number.isFinite(rate) && rate > 0)) throw new Error("Немає курсів");
    label = "Резерв: Currency API · " + data.date + " · не офіційний курс НБУ";
  }
  const result = element("div");
  currencies.forEach(([code, name], i) => {
    const row = element("div", undefined, "rate");
    row.append(element("span", name + " (" + code + ")"),
      element("strong", rates[i].toLocaleString("uk-UA", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + " ₴"));
    result.append(row);
  });
  result.append(element("p", label + " · гривень за 1 одиницю", "muted"));
  return result;
}

async function catFact(card) {
  const data = await getJSON(card, "https://catfact.ninja/fact");
  if (!data.fact) throw new Error("Немає факту");
  return element("p", data.fact, "fact");
}

// Fisher–Yates: 5 різних країн, без повторів у межах вибірки.
let countryCache;
async function countries(card) {
  const url = "https://countries.dev/countries?fields=name,capital,alpha2Code,flag";
  if (!countryCache) {
    const data = await getJSON(card, url);
    if (!Array.isArray(data)) throw new Error("Невірний формат країн");
    const valid = data.filter(c => c.name && c.capital && c.alpha2Code);
    if (valid.length < 5) throw new Error("Недостатньо країн");
    countryCache = data;
  } else {
    $(".request", card).textContent = "GET " + url + "\nДані попереднього запиту з кешу у пам'яті браузера.";
    $(".json", card).textContent = JSON.stringify(countryCache, null, 2);
  }
  const pool = countryCache.filter(c => c.name && c.capital && c.alpha2Code);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const names = new Intl.DisplayNames(["uk"], { type: "region" });
  const result = element("div");
  pool.slice(0, 5).forEach(c => {
    const row = element("div", undefined, "country");
    const flag = typeof c.flag === "string" && !c.flag.startsWith("http") ? c.flag + " " : "";
    row.append(element("span", flag + (names.of(c.alpha2Code) || c.name)), element("strong", c.capital));
    result.append(row);
  });
  return result;
}

async function artwork(card) {
  // POST-пошук за документацією музею: тільки картини з відкритою ліцензією.
  const query = {
    resources: "artworks",
    fields: ["id", "title", "artist_title", "date_display", "image_id", "is_public_domain"],
    boost: false,
    limit: 1,
    query: {
      function_score: {
        query: { bool: { filter: [
          { term: { is_public_domain: true } },
          { term: { artwork_type_title: "Painting" } },
          { exists: { field: "image_id" } }
        ] } },
        boost_mode: "replace",
        random_score: { field: "id", seed: Date.now() % 2147483647 }
      }
    }
  };
  const data = await getJSON(card, "https://api.artic.edu/api/v1/artworks/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(query)
  });
  const work = data.data?.[0];
  if (!work?.image_id || !work.is_public_domain) throw new Error("Немає доступної картини");
  const result = element("div");
  const image = element("img", undefined, "artwork");
  image.alt = work.title || "Картина з музею";
  image.src = "https://www.artic.edu/iiif/2/" + encodeURIComponent(work.image_id) + "/full/843,/0/default.jpg";
  image.addEventListener("error", () => image.replaceWith(element("p", "Не вдалося завантажити зображення.", "error")));
  const link = element("a", "Відкрити в музеї ↗");
  link.href = "https://www.artic.edu/artworks/" + encodeURIComponent(work.id);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  result.append(image, element("h3", work.title, "art-title"),
    element("p", (work.artist_title || "Невідомий автор") + " · " + (work.date_display || "Дата невідома"), "muted"), link);
  return result;
}


function formatNumber(n) { return Number.isFinite(n) ? n.toLocaleString("uk-UA",{maximumFractionDigits:1}) : "—"; }
function safeLink(label,url) {
  const a=element("a",label);
  a.href=url; a.target="_blank"; a.rel="noopener noreferrer";
  return a;
}
async function movies(card) {
  const data=await getJSON(card,"/api/movies");
  const list=element("div",undefined,"movie-list");
  data.results.forEach((movie,i)=>{
    const row=element("div",undefined,"movie-item");
    row.append(element("span",String(i+1),"rank"));
    if(movie.poster) {
      const img=element("img",undefined,"movie-poster");
      img.src=movie.poster; img.alt=movie.title; img.loading="lazy";
      row.append(img);
    }
    const info=element("div",undefined,"movie-info");
    info.append(safeLink(movie.title,"https://www.themoviedb.org/movie/"+movie.id),
      element("div",(movie.year||"—")+" · "+formatNumber(movie.votes)+" голосів","muted"));
    row.append(info,element("strong","★ "+formatNumber(movie.rating)+"/10"));
    list.append(row);
  });
  return list;
}
async function asteroids(card) {
  const data=await getJSON(card,"/api/asteroids");
  const list=element("div",undefined,"asteroid-list");
  list.append(element("p","Період: "+data.start+" — "+data.end+" (UTC) · знайдено "+data.results.length,"muted"));
  if(!data.results.length) list.append(element("p","Немає прогнозованих зближень у цьому періоді."));
  data.results.forEach((a,i)=>{
    const row=element("div",undefined,"asteroid-item");
    row.append(element("strong",(i+1)+". "+a.name),
      element("p","Проліт: "+new Date(a.approach).toLocaleString("uk-UA",{timeZone:"UTC"})+" UTC","muted"),
      element("p","Відстань: "+formatNumber(a.distanceKm)+" км · швидкість: "+formatNumber(a.speedKmh)+" км/год"),
      element("p","Діаметр: "+formatNumber(a.diameterMin)+"–"+formatNumber(a.diameterMax)+" м · "+(a.hazardous?"потенційно небезпечний за класифікацією NASA (не прогноз зіткнення)":"не класифікований як потенційно небезпечний"),"muted"));
    list.append(row);
  });
  return list;
}
async function images(card) {
  const q=$("#image-query",card).value.trim();
  if(!q) return element("p","Введіть ключове слово та натисніть «Знайти 5 фото».","muted");
  const data=await getJSON(card,"/api/images?q="+encodeURIComponent(q));
  if(!data.results.length) return element("p","Нічого не знайдено. Спробуйте інше слово.");
  const result=element("div");
  result.append(element("p","Знайдено: "+data.total+" · показано: "+data.results.length,"muted"));
  const gallery=element("div",undefined,"image-gallery");
  data.results.forEach(photo=>{
    const a=safeLink("",photo.page);
    const img=element("img");
    img.src=photo.preview; img.alt=photo.tags||"Зображення Pixabay"; img.loading="lazy";
    a.append(img,element("span",photo.user+" / Pixabay ↗"));
    gallery.append(a);
  });
  result.append(gallery);
  return result;
}

const loaders = {
  movies, asteroids, images,
  odesa: card => weather(card, 46.4825, 30.7233),
  dnipro: card => weather(card, 48.4647, 35.0462),
  currency: exchange,
  cat: catFact,
  countries,
  art: artwork
};

// Кожна картка незалежна: збій одного API не зупиняє інші.
async function load(card) {
  const button = $(".refresh", card);
  if (button.disabled) return;
  const result = $(".result", card);
  button.disabled = true;
  card.setAttribute("aria-busy", "true");
  result.replaceChildren(element("p", "Завантаження…", "muted"));
  $(".request", card).textContent = "";
  $(".json", card).textContent = "";
  try {
    result.replaceChildren(await loaders[card.id](card));
  } catch (error) {
    result.replaceChildren(element("p", "Не вдалося отримати дані. Спробуйте ще раз.", "error"),
      element("small", error.message, "muted"));
  } finally {
    button.disabled = false;
    card.removeAttribute("aria-busy");
  }
}

const cards = [...document.querySelectorAll("[data-card]")];
cards.forEach(card => {
  if(card.id==="images") $(".image-search",card).addEventListener("submit",event=>{event.preventDefault();load(card);});
  else $(".refresh",card).addEventListener("click",()=>load(card));
});

async function loadAll() {
  const button = $("#refresh-all");
  button.disabled = true;
  try {
    await Promise.allSettled(cards.filter(card=>card.id!=="images" || $("#image-query",card).value.trim()).map(load));
  } finally {
    button.disabled = false;
  }
}
$("#refresh-all").addEventListener("click", loadAll);
$(".result", $("#images")).textContent = "Введіть ключове слово, щоб почати пошук.";
loadAll();
