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
    keywords: ["автомобіль", "легковий", "вантажний", "причіп", "трактор", "volkswagen", "toyota", "renault", "skoda", "ford", "bmw", "audi", "mercedes", "opel", "nissan", "hyundai", "kia", "ваз", "газ", "транспортний"],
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
    keywords: ["квартира", "будинок", "будівля", "приміщення", "гараж", "земельна", "ділянка", "нежитлове", "склад", "офіс", "магазин"],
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
    keywords: ["обладнання", "комп'ютер", "ноутбук", "меблі", "генератор", "верстат", "телефон", "техніка", "інструмент", "апарат", "система", "комплект"],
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

function collectObjects(obj, out = []) {
  if (!obj || typeof obj !== "object") return out;
  if (Array.isArray(obj)) {
    for (const item of obj) collectObjects(item, out);
    return out;
  }
  if ((obj.auctionId || obj.auctionID) && (obj.title || obj.description)) {
    out.push(obj);
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === "object") collectObjects(val, out);
  }
  return out;
}

async function sendPhotoToTelegram(lot) {
  if (!lot.photoUrl) return false;
  try {
    const imgRes = await fetch(lot.photoUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!imgRes.ok) return false;
    const contentType = imgRes.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/") || contentType.includes("svg")) return false;
    const arrayBuffer = await imgRes.arrayBuffer();
    if (arrayBuffer.byteLength < 4000) return false;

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

async function runDailyPlan() {
  let allRawLots = [];
  for (let page = 1; page <= 5; page++) {
    const url = "https://prozorro." + `sale/auction/?page=${page}`;
    const html = await (await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (match) {
      try {
        const json = JSON.parse(match[1]);
        allRawLots.push(...collectObjects(json));
      } catch {}
    }
  }
  console.log(`🔎 Зібрано лотів із 5 сторінок каталогу: ${allRawLots.length}`);

  for (const cat of CATEGORIES) {
    let foundForCat = false;
    for (const raw of allRawLots) {
      const id = raw.auctionId || raw.auctionID || raw.id;
      if (!id || sentLots.includes(id)) continue;

      const title = typeof raw.title === "object" ? (raw.title.uk || "") : (raw.title || "");
      const desc = typeof raw.description === "object" ? (raw.description.uk || "") : (raw.description || "");
      const fullText = `${title} ${desc}`.trim();
      const lower = fullText.toLowerCase();

      if (!cat.keywords.some(k => lower.includes(k))) continue;

      const price = Number(raw.value?.amount || raw.startingPrice?.amount || raw.price || 0);
      if (price < 1000 || price > MAX_PRICE) continue;

      let photoUrl = raw.thumbnailUrl || raw.imageUrl || raw.mainImage?.url || null;
      if (!photoUrl && Array.isArray(raw.documents)) {
        const imgDoc = raw.documents.find(d => (d.format || "").startsWith("image/") || /\.(jpg|jpeg|png|webp)/i.test(d.url || ""));
        if (imgDoc) photoUrl = imgDoc.url;
      }
      if (!photoUrl || photoUrl.includes(".svg") || photoUrl.includes("default.")) continue;
      if (!photoUrl.startsWith("http")) photoUrl = "https://prozorro." + "sale" + photoUrl;

      const lot = {
        id,
        title: title.slice(0, 320),
        price,
        cat,
        regionTag: detectRegionTag(fullText),
        risk: getRiskTrafficLight(fullText),
        url: "https://prozorro." + "sale/auction/" + id,
        photoUrl
      };

      if (await sendPhotoToTelegram(lot)) {
        sentLots.push(id);
        foundForCat = true;
        console.log(`✅ TG [${cat.name}] з ФОТО: ${lot.title.slice(0, 45)}...`);
        await publishToThreads(lot);
        break;
      }
    }
    if (!foundForCat) console.log(`⚠️ Для [${cat.name}] поки немає нових лотів із фото.`);
  }

  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-1500), null, 2));
}

runDailyPlan();
