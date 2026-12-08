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
  const clean = rawText.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 320);
  if (GEMINI_KEY) {
    try {
      const prompt = `Ти автор топового Telegram-каналу про вигідні аукціони. Напиши українською мовою яскравий, живий пост на 3-4 речення для цього лота (${sourceName}, ціна ${priceStr}). Почни з інтригуючого гачка (1 рядок), далі суть об'єкта та чому це вигідно. Без води і вигадок. Дані: ${clean}`;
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
  return `🔥 <i>Гарячий лот на торгах — ціна нижча за ринок!</i>\n\n📋 <b>Опис об'єкта:</b>\n${clean}`;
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
        if (buf.byteLength > 4000) {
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
    const cards = html.split("<article").slice(1);
    for (const card of cards) {
      const linkM = card.match(/href="([^"]+)"/i);
      const imgM = card.match(/(?:data-src|src)="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i);
      const priceM = card.match(/\$\s?([\d\s,]+)/);
      const text = card.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (!linkM || !imgM || !priceM || text.length < 25) continue;

      const url = linkM[1].startsWith("http") ? linkM[1] : base + linkM[1];
      const id = "usa_" + url;
      if (sentLots.includes(id)) continue;

      const photoUrl = imgM[1].startsWith("http") ? imgM[1] : base + imgM[1];
      const priceStr = `$${priceM[1].trim()} (ставка на аукціоні США)`;
      const desc = await makeCatchyText(text, priceStr, "Авто зі США (Copart / IAAI)");

      if (await publishPost({
        header: "🇺🇸 <b>АУКЦІОН АВТО США (COPART / IAAI)</b>",
        region: "#Авто_США",
        desc,
        priceStr,
        risk: "🟡 ЖОВТИЙ (Авто після страхового випадку в США — перевіряйте Carfax/VIN)",
        tags: "#Авто #Авто_США #Copart",
        url,
        photoUrl
      })) {
        sentLots.push(id);
        console.log("✅ Опубліковано Авто США з ФОТО!");
        return;
      }
    }
  } catch (e) { console.log("Помилка США:", e.message); }
}

async function parseSetamUkraine() {
  try {
    const base = "https://setam." + "net.ua";
    const html = await (await fetch(base + "/auctions", { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    const links = [...new Set([...html.matchAll(/href="(\/auction\/\d+)"/gi)].map(m => m[1]))];
    for (const path of links.slice(0, 15)) {
      const url = base + path;
      const id = "setam_" + path;
      if (sentLots.includes(id)) continue;

      const lotHtml = await (await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const titleM = lotHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      const imgM = lotHtml.match(/src="([^"]+\.(?:jpg|jpeg|png)[^"]*)"/i);
      const text = lotHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const priceM = text.match(/Стартова ціна[^\d]*([\d\s,.]+)\s*грн/i);

      if (!titleM || !priceM) continue;
      const price = parseFloat(priceM[1].replace(/\s+/g, "").replace(",", "."));
      if (price < 1000 || price > MAX_PRICE_UAH) continue;

      const title = titleM[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const photoUrl = imgM ? (imgM[1].startsWith("http") ? imgM[1] : base + imgM[1]) : null;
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
        console.log(`✅ Опубліковано СЕТАМ Україна (${priceStr})!`);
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
