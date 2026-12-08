import fs from "fs";

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const TARGET_CHAT = process.env.TARGET_CHAT || "@auction_radar_ua";
const GEMINI_KEY = process.env.GEMINI_KEY || "";
const THREADS_TOKEN = process.env.THREADS_TOKEN || "";
const THREADS_USER_ID = process.env.THREADS_USER_ID || "";
const MAX_PRICE_UAH = 1000000;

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

function detectRegionTag(text) {
  const lower = text.toLowerCase();
  for (const r of REGIONS) {
    if (r.keys.some(k => lower.includes(k))) return r.tag;
  }
  return "#Вся_Україна";
}

function getRiskTrafficLight(text) {
  const lower = text.toLowerCase();
  if (lower.includes("право вимоги") || lower.includes("дебіторськ") || lower.includes("борг")) {
    return "🔴 ЧЕРВОНИЙ (Право вимоги / Борг — не майно!)";
  }
  if (lower.includes("арешт") || lower.includes("не на ходу") || lower.includes("пошкодж") || lower.includes("іпотека")) {
    return "🟡 ЖОВТИЙ (Конфіскат / Є технічні або юридичні нюанси)";
  }
  return "🟢 ЗЕЛЕНИЙ (Прямий продаж майна, стандартні умови)";
}
async function makeCatchyText(rawText, priceStr, sourceName) {
  const clean = rawText.replace(/&quot;/g, '"').replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 320);
  if (GEMINI_KEY) {
    try {
      const prompt = `Ти автор популярного Telegram-каналу про вигідні аукціони. Перепиши українською мовою у 3-4 живих реченнях для звичайних людей цей лот (${sourceName}, ціна ${priceStr}). Почни з інтригуючого гачка (1 рядок), далі суть що продається та чому це вигідно. Без вигадок. Дані: ${clean}`;
      const url = "https://generativelanguage." + "https://googleapis.com" + GEMINI_KEY;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      const ai = (await res.json()).candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (ai) return ai.slice(0, 520);
    } catch {}
  }
  return `🔥 <i>Гарячий лот на торгах — ціна нижча за ринок!</i>\n\n📋 <b>Що продається:</b>\n${clean}`;
}

async function publishPost(post) {
  const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
  const kyivTime = new Date().toLocaleTimeString("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit" });

  const caption =
    `${post.header} <i>(${kyivTime} Київ)</i>\n` +
    `📍 <b>Локація:</b> ${post.region}\n\n` +
    `${post.desc}\n\n` +
    `💰 <b>Ціна:</b> ${post.priceStr}\n\n` +
    `🚦 <b>Оцінка бота:</b>\n${post.risk}\n\n` +
    `${post.tags} #Аукціони`;

  const keyboard = {
    inline_keyboard: [
      [{ text: "🔨 Відкрити лот та фото", url: post.url }],
      [{ text: "🔍 Перевірити авто по VIN / Реєстру", url: "https://prozorro.sale" }]
    ]
  };

  if (post.photoUrl) {
    try {
      const imgRes = await fetch(post.photoUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
      const cType = imgRes.headers.get("content-type") || "image/jpeg";
      if (imgRes.ok && cType.startsWith("image/") && !cType.includes("svg")) {
        const buf = await imgRes.arrayBuffer();
        if (buf.byteLength > 3500) {
          const fd = new FormData();
          fd.append("chat_id", TARGET_CHAT);
          fd.append("photo", new Blob([buf], { type: cType }), "lot.jpg");
          fd.append("caption", caption.slice(0, 1020));
          fd.append("parse_mode", "HTML");
          fd.append("reply_markup", JSON.stringify(keyboard));
          const r = await (await fetch(`${baseUrl}/sendPhoto`, { method: "POST", body: fd })).json();
          if (r.ok) return true;
        }
      }
    } catch {}
  }

  const m = await (await fetch(`${baseUrl}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: TARGET_CHAT, text: caption, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: keyboard })
  })).json();
  return m.ok;
}

async function parseUsaCars() {
  try {
    const base = "https://autofreedom." + "biz";
    const html = await (await fetch(base + "/catalog", { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    const imgMatches = [...html.matchAll(/<img[^>]+(?:data-src|src)="([^"]+)"[^>]*>/gi)];
    for (const m of imgMatches) {
      const src = m[1];
      if (!/\.(jpg|jpeg|png|webp)/i.test(src) || src.includes("logo") || src.includes("icon") || src.includes("flag")) continue;
      const idx = m.index || 0;
      const ctx = html.slice(Math.max(0, idx - 800), idx + 1500).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const carM = ctx.match(/((?:201\d|202\d)\s+[A-Za-z0-9\s-]{4,35})/);
      const priceM = ctx.match(/\$\s?([\d\s,]{3,8})/);
      if (!carM) continue;

      const carName = carM[1].trim();
      const priceStr = priceM ? `$${priceM[1].trim()} (орієнтир на торгах США)` : "Торги відкриті (США)";
      const id = "usa_" + carName.replace(/\s+/g, "_");
      if (sentLots.includes(id)) continue;

      const photoUrl = src.startsWith("http") ? src : base + src;
      const desc = await makeCatchyText(carName + " — " + ctx.slice(0, 180), priceStr, "Авто зі США (Copart / IAAI)");

      if (await publishPost({
        header: "🇺🇸 <b>АУКЦІОН АВТО США (COPART / IAAI)</b>",
        region: "#Авто_США",
        desc,
        priceStr,
        risk: "🟡 ЖОВТИЙ (Авто зі страхового аукціону США — перевіряйте Carfax/VIN)",
        tags: "#Авто #Авто_США #Copart",
        url: base + "/catalog",
        photoUrl
      })) {
        sentLots.push(id);
        console.log(`✅ Опубліковано Авто США з ФОТО: ${carName}`);
        return;
      }
    }
  } catch (e) { console.log("Помилка США:", e.message); }
}

async function parseSetamUkraine() {
  try {
    const base = "https://setam." + "net.ua";
    const urlsToTry = [base + "/auctions/filters/sort-price_asc", base + "/auctions?page=5", base + "/auctions"];
    let links = [];
    for (const u of urlsToTry) {
      const h = await (await fetch(u, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      links.push(...[...h.matchAll(/href="(\/auction\/\d+)"/gi)].map(m => m[1]));
    }
    links = [...new Set(links)];
    console.log("Перевіряємо лотів СЕТАМ:", links.length);

    for (const path of links) {
      const url = base + path;
      const id = "setam_" + path;
      if (sentLots.includes(id)) continue;

      const lotHtml = await (await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const titleTag = lotHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const text = lotHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const priceM = text.match(/Стартова ціна[^\d]*([\d\s]{2,14}[.,]\d{2})\s*грн/i);
      if (!titleTag || !priceM) continue;

      const price = parseFloat(priceM[1].replace(/\s+/g, "").replace(",", "."));
      if (price < 500 || price > MAX_PRICE_UAH) continue;

      const title = titleTag[1].split("- setam")[0].split("- СЕТАМ")[0].replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
      if (title.length < 10) continue;

      let photoUrl = null;
      const uploads = [...lotHtml.matchAll(/(?:href|src)="(\/upload\/[^"]+\.(?:jpg|jpeg|png))"/gi)].map(m => m[1]);
      if (uploads.length > 0) photoUrl = base + uploads[0];

      const isAuto = /(автомобіл|легков|вантажн|volkswagen|toyota|renault|skoda|ford|bmw|audi|mercedes|opel|nissan|ваз)/i.test(title);
      const catTag = isAuto ? "#Авто" : "#Нерухомість_та_майно";
      const regTag = detectRegionTag(title + " " + text.slice(0, 1500));
      const priceStr = `${price.toLocaleString("uk-UA")} грн`;
      const desc = await makeCatchyText(title, priceStr, "Державний аукціон конфіскату СЕТАМ");

      if (await publishPost({
        header: "🇺🇦 <b>КОНФІСКАТ УКРАЇНА (СЕТАМ)</b>",
        region: regTag,
        desc,
        priceStr,
        risk: getRiskTrafficLight(title + " " + text.slice(0, 1500)),
        tags: `${catTag} ${regTag} #СЕТАМ`,
        url,
        photoUrl
      })) {
        sentLots.push(id);
        console.log(`✅ Опубліковано СЕТАМ Україна (${priceStr}): ${title.slice(0, 45)}`);
        return;
      }
    }
  } catch (e) { console.log("Помилка СЕТАМ:", e.message); }
}

async function runAll() {
  await parseUsaCars();
  await parseSetamUkraine();
  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-1500), null, 2));
}
runAll();
