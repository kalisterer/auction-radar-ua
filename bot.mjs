import fs from "fs";

const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const TARGET_CHAT = process.env.TARGET_CHAT || "@auction_radar_ua";
const THREADS_TOKEN = process.env.THREADS_TOKEN || "";
const THREADS_USER_ID = process.env.THREADS_USER_ID || "";
const MAX_PRICE = 1000000;

const DB_FILE = "sent.json";
let sentLots = [];
try {
  if (fs.existsSync(DB_FILE)) sentLots = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
} catch {
  sentLots = [];
}

const REGIONS = [
  { keys: ["київ", "київськ"], tag: "#Київ_та_обл" },
  { keys: ["хмельницьк"], tag: "#Хмельницька_обл" },
  { keys: ["львів"], tag: "#Львівська_обл" },
  { keys: ["одес"], tag: "#Одеська_обл" },
  { keys: ["дніпр"], tag: "#Дніпропетровська_обл" },
  { keys: ["харків"], tag: "#Харківська_обл" },
  { keys: ["вінниц"], tag: "#Вінницька_обл" },
  { keys: ["полтав"], tag: "#Полтавська_обл" },
  { keys: ["черкас"], tag: "#Черкаська_обл" },
  { keys: ["житомир"], tag: "#Житомирська_обл" },
  { keys: ["рівнен", "рівне"], tag: "#Рівненська_обл" },
  { keys: ["волин", "луцьк"], tag: "#Волинська_обл" },
  { keys: ["тернопіл"], tag: "#Тернопільська_обл" },
  { keys: ["івано-франківськ", "франківськ"], tag: "#Івано_Франківська_обл" },
  { keys: ["закарпат", "ужгород", "мукачев"], tag: "#Закарпатська_обл" },
  { keys: ["чернівец", "чернівц"], tag: "#Чернівецька_обл" },
  { keys: ["запоріз", "запоріж"], tag: "#Запорізька_обл" },
  { keys: ["миколаїв"], tag: "#Миколаївська_обл" },
  { keys: ["херсон"], tag: "#Херсонська_обл" },
  { keys: ["суми", "сумськ"], tag: "#Сумська_обл" },
  { keys: ["чернігів"], tag: "#Чернігівська_обл" },
  { keys: ["кіровоград", "кропивницьк"], tag: "#Кіровоградська_обл" }
];

const CATEGORIES = [
  {
    key: "auto",
    icon: "🚗",
    name: "Авто та транспорт",
    tag: "#Авто",
    queries: ["автомобіль", "транспортний засіб", "легковий"],
    hooks: [
      "Держава зливає авто за ціною старого велосипеда, поки всі шукають на автобазарах 🤯",
      "Перекупи ненавидять цей сайт, але це офіційний державний аукціон 👇",
      "Як думаєте, за скільки реально заберуть цю тачку на торгах? Стартова ціна смішна:"
    ]
  },
  {
    key: "property",
    icon: "🏠",
    name: "Нерухомість та земля",
    tag: "#Нерухомість",
    queries: ["квартира", "будинок", "приміщення"],
    hooks: [
      "Нерухомість від банків та держави на 40-50% дешевше ринку — більшість навіть не знає, що це відкрито для всіх 🔥",
      "Поки всі скаржаться на ціни на квадратні метри, ось що виставили на офіційні торги 👇",
      "Чи ризикнули б купити об'єкт з державного аукціону за такою ціною? Ось розбір без прикрас:"
    ]
  },
  {
    key: "goods",
    icon: "📦",
    name: "Техніка, обладнання та речі",
    tag: "#Техніка_та_речі",
    queries: ["обладнання", "комп'ютер", "меблі"],
    hooks: [
      "Банки та держустанови розпродають техніку та обладнання за копійки — ось свіжий лот 👇",
      "Готовий бізнес або техніка для дому за пів ціни на офіційному аукціоні України ⚡️",
      "Хто встигне забрати цей лот першим? Перевірили документи через нашого бота:"
    ]
  }
];
function detectRegionTag(text) {
  const lower = text.toLowerCase();
  for (const r of REGIONS) {
    if (r.keys.some(k => lower.includes(k))) return r.tag;
  }
  return "#Вся_Україна";
}

function getRiskTrafficLight(text) {
  const lower = text.toLowerCase();
  if (lower.includes("право вимоги") || lower.includes("дебіторськ") || lower.includes("кредитн") || lower.includes("борг")) {
    return "🔴 ЧЕРВОНИЙ (Право вимоги / Борг — не майно!)";
  }
  if (lower.includes("арешт") || lower.includes("не на ходу") || lower.includes("відсутн") || lower.includes("пошкодж") || lower.includes("розукомплект")) {
    return "🟡 ЖОВТИЙ (Є технічні або юридичні нюанси)";
  }
  return "🟢 ЗЕЛЕНИЙ (Прямий продаж майна, стандартні умови)";
}

function extractPrice(text) {
  const idx = text.indexOf("грн");
  if (idx === -1) return 0;
  const tail = text.slice(Math.max(0, idx - 35), idx).replace(/\s+/g, "").replace(",", ".");
  const nums = tail.match(/\d+(\.\d+)?/g);
  return nums ? parseFloat(nums[nums.length - 1]) : 0;
}

async function fetchLotData(lotUrl) {
  try {
    const res = await fetch(lotUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
    });
    const html = await res.text();
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    let fullTitle = "";
    if (h1Match) fullTitle = h1Match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    else if (titleTagMatch) fullTitle = titleTagMatch[1].split("|")[0].replace(/\s+/g, " ").trim();

    let photoUrl = null;
    const nextImgs = [...html.matchAll(/url=(https%3A%2F%2F[^&"']+)/gi)].map(m => decodeURIComponent(m[1]));
    const rawImgs = [...html.matchAll(/(?:src|content)="(https?:\/\/[^"]+)"/gi)].map(m => m[1]);
    for (const u of [...nextImgs, ...rawImgs]) {
      const low = u.toLowerCase();
      if ((low.includes("procedure.") || low.includes("docs.") || low.includes("cdn.") || /\.(jpg|jpeg|png|webp)/i.test(low)) &&
          !low.includes(".svg") && !low.includes("default.") && !low.includes("logo") && !low.includes("icon")) {
        photoUrl = u;
        break;
      }
    }
    return { fullTitle, photoUrl, bodyText: html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") };
  } catch {
    return { fullTitle: "", photoUrl: null, bodyText: "" };
  }
}

async function sendPhotoToTelegram(lot) {
  if (!lot.photoUrl) return false;
  try {
    const imgRes = await fetch(lot.photoUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!imgRes.ok) return false;
    const contentType = imgRes.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/") || contentType.includes("svg")) return false;
    const arrayBuffer = await imgRes.arrayBuffer();
    if (arrayBuffer.byteLength < 5000) return false;

    const blob = new Blob([arrayBuffer], { type: contentType });
    const kyivTime = new Date().toLocaleTimeString("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit" });
    const cleanTitle = lot.title.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();

    const caption =
      `${lot.cat.icon} <b>${lot.cat.name.toUpperCase()}</b> <i>(${kyivTime} Київ)</i>\n` +
      `📍 <b>Регіон:</b> ${lot.regionTag}\n\n` +
      `🏷 <b>Що продається:</b>\n${cleanTitle}\n\n` +
      `💰 <b>Стартова ціна:</b> ${lot.price.toLocaleString("uk-UA")} грн\n\n` +
      `🚦 <b>Світлофор ризику:</b>\n${lot.risk}\n\n` +
      `⚠️ <i>Інформаційний аналіз відкритих даних. Перевіряйте документи перед ставкою.</i>\n\n` +
      `${lot.cat.tag} ${lot.regionTag} #Аукціони`;

    const formData = new FormData();
    formData.append("chat_id", TARGET_CHAT);
    formData.append("photo", blob, "lot.jpg");
    formData.append("caption", caption.slice(0, 1020));
    formData.append("parse_mode", "HTML");
    formData.append("reply_markup", JSON.stringify({
      inline_keyboard: [
        [{ text: "🔨 Відкрити лот та подати заявку", url: lot.url }],
        [{ text: "🔍 Перевірити авто по VIN / Реєстру", url: "https://prozorro.sale" }]
      ]
    }));

    const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
    const tgRes = await fetch(`${baseUrl}/sendPhoto`, { method: "POST", body: formData });
    return (await tgRes.json()).ok;
  } catch {
    return false;
  }
}
async function publishToThreads(lot) {
  if (!THREADS_TOKEN || !THREADS_USER_ID || !lot.photoUrl) return;
  try {
    const hook = lot.cat.hooks[Math.floor(Math.random() * lot.cat.hooks.length)];
    const cleanTitle = lot.title.replace(/https?:\/\/\S+/g, "").slice(0, 180).trim();
    const postText = `${hook}\n\n${lot.cat.icon} ${cleanTitle}\n💰 Стартова ціна: ${lot.price.toLocaleString("uk-UA")} грн\n🚦 Перевірка бота: ${lot.risk.split("(")[0].trim()}\n\n👉 Усі свіжі лоти з розбором документів щодня викладаємо в нашому Telegram: t.me/auction_radar_ua`;

    const graphBase = "https://graph." + "threads.net/v1.0/" + THREADS_USER_ID;
    const createRes = await fetch(`${graphBase}/threads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ media_type: "IMAGE", image_url: lot.photoUrl, text: postText.slice(0, 490), access_token: THREADS_TOKEN })
    });
    const createData = await createRes.json();
    if (!createData.id) return;

    await new Promise(r => setTimeout(r, 4000));
    const pubRes = await fetch(`${graphBase}/threads_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creation_id: createData.id, access_token: THREADS_TOKEN })
    });
    if ((await pubRes.json()).id) console.log(`🧵 Опубліковано в Threads: ${lot.cat.name}`);
  } catch {}
}

async function findAndPublishForCategory(cat) {
  for (const q of cat.queries) {
    for (let page = 1; page <= 3; page++) {
      const searchUrl = `https://prozorro.` + `sale/auction/?query=${encodeURIComponent(q)}&page=${page}`;
      const html = await (await fetch(searchUrl, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const links = [...new Set([...html.matchAll(/href="([^"]*\/auction\/[A-Z0-9-]+[^"]*)"/gi)].map(m => m[1]))];

      for (const rawLink of links) {
        const lotUrl = rawLink.startsWith("http") ? rawLink : "https://prozorro." + "sale" + rawLink;
        const slug = lotUrl.split("/").pop();
        if (!slug || sentLots.includes(slug)) continue;

        const details = await fetchLotData(lotUrl);
        if (!details.fullTitle || !details.photoUrl) continue;
        const price = extractPrice(details.bodyText);
        if (price < 1000 || price > MAX_PRICE) continue;

        const fullContext = details.fullTitle + " " + details.bodyText.slice(0, 2000);
        const lot = { id: slug, title: details.fullTitle.slice(0, 320), price, cat, regionTag: detectRegionTag(fullContext), risk: getRiskTrafficLight(fullContext), url: lotUrl, photoUrl: details.photoUrl };

        if (await sendPhotoToTelegram(lot)) {
          sentLots.push(slug);
          console.log(`✅ TG [${cat.name}] з ФОТО: ${lot.title.slice(0, 45)}...`);
          await publishToThreads(lot);
          return true;
        }
      }
    }
  }
  console.log(`⚠️ Для [${cat.name}] переглянуто 3 сторінки — нових лотів із фото поки немає.`);
  return false;
}

async function runDailyPlan() {
  for (const cat of CATEGORIES) await findAndPublishForCategory(cat);
  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-1500), null, 2));
}
runDailyPlan();
