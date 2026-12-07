import fs from "fs";

const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const TARGET_CHAT = process.env.TARGET_CHAT || "@auction_radar_ua";
const GEMINI_KEY = process.env.GEMINI_KEY || "";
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
    keywords: ["автомобіль", "легков", "вантажн", "причіп", "трактор", "volkswagen", "toyota", "renault", "skoda", "ford", "bmw", "audi", "mercedes", "opel", "nissan", "hyundai", "kia", "ваз", "газ", "транспортн", "кузов", "двигун", "пробіг"],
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
    keywords: ["квартир", "будинок", "будівл", "приміщен", "гараж", "земельн", "ділянк", "нежитлов", "склад", "офіс", "магазин", "кв.м"],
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
    keywords: ["обладнання", "комп'ютер", "ноутбук", "меблі", "генератор", "верстат", "телефон", "техніка", "інструмент", "апарат", "система", "комплект", "товар", "майно"],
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

function extractPrice(rawBeforeGrn) {
  const tail = rawBeforeGrn.slice(-40).replace(/\s+/g, "").replace(",", ".");
  const nums = tail.match(/\d+(\.\d+)?/g);
  return nums ? parseFloat(nums[nums.length - 1]) : 0;
}

function makeHumanDescription(rawText, cat) {
  let clean = rawText.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  const sentences = clean.split(/(?<=[.!?])\s+/).filter(s => s.length > 15 && !s.startsWith("Оголошено") && !s.startsWith("Стартова ціна"));
  const core = sentences.slice(-3).join(" ").trim() || clean.slice(-260);
  const hook = cat.hooks[Math.floor(Math.random() * cat.hooks.length)];
  return `💬 <i>${hook}</i>\n\n📋 <b>Деталі об'єкта:</b>\n${core.slice(0, 340)}`;
}

async function enhanceWithGemini(rawText, price, cat) {
  if (!GEMINI_KEY) return makeHumanDescription(rawText, cat);
  try {
    const prompt = `Ти копірайтер Telegram-каналу про вигідні державні аукціони. Перепиши цей сухий текст лота (${cat.name}, стартова ціна ${price} грн) українською мовою у 3-4 живих, інтригуючих реченнях для звичайних людей. Почни з короткого гачка (1 рядок), далі суть що продається, стан і чому це може бути вигідно. Без канцеляризмів і без вигадування неіснуючих фактів. Текст: ${rawText.slice(0, 600)}`;
    const url = "https://generativelanguage." + "https://googleapis.com" + GEMINI_KEY;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });
    const data = await res.json();
    const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return aiText ? aiText.slice(0, 500) : makeHumanDescription(rawText, cat);
  } catch {
    return makeHumanDescription(rawText, cat);
  }
}

async function sendToTelegram(lot) {
  const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
  const kyivTime = new Date().toLocaleTimeString("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit" });

  const caption =
    `${lot.cat.icon} <b>${lot.cat.name.toUpperCase()}</b> <i>(${kyivTime} Київ)</i>\n` +
    `📍 <b>Регіон:</b> ${lot.regionTag}\n\n` +
    `${lot.niceDesc}\n\n` +
    `💰 <b>Стартова ціна:</b> ${lot.price.toLocaleString("uk-UA")} грн\n\n` +
    `🚦 <b>Світлофор ризику:</b>\n${lot.risk}\n\n` +
    `⚠️ <i>Перевіряйте документи на майданчику перед ставкою.</i>\n` +
    `${lot.cat.tag} ${lot.regionTag} #Аукціони`;

  const keyboard = {
    inline_keyboard: [
      [{ text: "🔨 Відкрити лот та подати заявку", url: lot.url }],
      [{ text: "🔍 Перевірити авто по VIN / Реєстру", url: "https://prozorro.sale" }]
    ]
  };

  if (lot.photoUrl) {
    try {
      const imgRes = await fetch(lot.photoUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
      const contentType = imgRes.headers.get("content-type") || "";
      if (imgRes.ok && contentType.startsWith("image/") && !contentType.includes("svg")) {
        const buf = await imgRes.arrayBuffer();
        if (buf.byteLength > 4000) {
          const formData = new FormData();
          formData.append("chat_id", TARGET_CHAT);
          formData.append("photo", new Blob([buf], { type: contentType }), "lot.jpg");
          formData.append("caption", caption.slice(0, 1020));
          formData.append("parse_mode", "HTML");
          formData.append("reply_markup", JSON.stringify(keyboard));
          const pRes = await fetch(`${baseUrl}/sendPhoto`, { method: "POST", body: formData });
          if ((await pRes.json()).ok) return true;
        }
      }
    } catch {}
  }

  const mRes = await fetch(`${baseUrl}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: TARGET_CHAT,
      text: caption,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: keyboard
    })
  });
  return (await mRes.json()).ok;
}

async function publishToThreads(lot) {
  if (!THREADS_TOKEN || !THREADS_USER_ID) return;
  try {
    const plainDesc = lot.niceDesc.replace(/<[^>]+>/g, "").trim();
    const postText = `${plainDesc}\n\n💰 Стартова ціна: ${lot.price.toLocaleString("uk-UA")} грн\n🚦 ${lot.risk.split("(")[0].trim()}\n\n👉 Більше вигідних лотів з розбором щодня в нашому Telegram: t.me/auction_radar_ua`;
    const graphBase = "https://graph." + "threads.net/v1.0/" + THREADS_USER_ID;
    const createRes = await fetch(`${graphBase}/threads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ media_type: "TEXT", text: postText.slice(0, 490), access_token: THREADS_TOKEN })
    });
    const createData = await createRes.json();
    if (!createData.id) return;
    await new Promise(r => setTimeout(r, 3000));
    const pubRes = await fetch(`${graphBase}/threads_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creation_id: createData.id, access_token: THREADS_TOKEN })
    });
    if ((await pubRes.json()).id) console.log(`🧵 Опубліковано в Threads: ${lot.cat.name}`);
  } catch {}
}

async function runDailyPlan() {
  const candidates = [];
  for (let page = 1; page <= 5; page++) {
    const url = "https://prozorro." + `sale/auction/?page=${page}`;
    const html = await (await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    const parts = html.split("грн");

    for (let i = 0; i < parts.length - 1; i++) {
      const before = parts[i].slice(-2800);
      const after = (parts[i + 1] || "").slice(0, 1200);
      const cardHtml = before + "грн" + after;

      const cleanText = before.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const price = extractPrice(cleanText);
      if (price < 1000 || price > MAX_PRICE) continue;

      let lotUrl = "https://prozorro." + "sale/auction/";
      const uMatch = cardHtml.match(/href="([^"]*\/auction\/[A-Z0-9-]+[^"]*)"/i);
      if (uMatch) lotUrl = uMatch[1].startsWith("http") ? uMatch[1] : "https://prozorro." + "sale" + uMatch[1];

      let photoUrl = null;
      const nextImg = cardHtml.match(/url=(https%3A%2F%2F[^&"']+)/i);
      if (nextImg) {
        const decoded = decodeURIComponent(nextImg[1]);
        if (!decoded.includes(".svg") && !decoded.includes("default.")) photoUrl = decoded;
      }

      const id = (lotUrl !== "https://prozorro." + "sale/auction/" ? lotUrl : cleanText.slice(-50)) + "_" + price;
      if (!sentLots.includes(id) && cleanText.length > 30) {
        candidates.push({ id, cleanText, price, lotUrl, photoUrl });
      }
    }
  }

  console.log(`🔎 Знайдено активних лотів до 1 млн грн: ${candidates.length}`);

  for (const cat of CATEGORIES) {
    const match = candidates.find(c => cat.keywords.some(k => c.cleanText.toLowerCase().includes(k)));
    if (!match) {
      console.log(`⚠️ Для [${cat.name}] сьогодні немає лотів до 1 млн грн.`);
      continue;
    }

    const niceDesc = await enhanceWithGemini(match.cleanText, match.price, cat);
    const lot = {
      ...match,
      cat,
      niceDesc,
      regionTag: detectRegionTag(match.cleanText),
      risk: getRiskTrafficLight(match.cleanText)
    };

    if (await sendToTelegram(lot)) {
      sentLots.push(lot.id);
      console.log(`✅ Опубліковано [${cat.name}] (${lot.price} грн)`);
      await publishToThreads(lot);
    }
  }

  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-1500), null, 2));
}

runDailyPlan();
