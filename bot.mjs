import fs from "fs";

const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const TARGET_CHAT = process.env.TARGET_CHAT || "@auction_radar_ua";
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
  if (!nums) return 0;
  return parseFloat(nums[nums.length - 1]);
}

async function getLotDetails(lotUrl) {
  try {
    const res = await fetch(lotUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
    });
    const html = await res.text();

    let fullTitle = "";
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (h1Match) {
      fullTitle = h1Match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    } else if (titleTagMatch) {
      fullTitle = titleTagMatch[1].split("|")[0].replace(/\s+/g, " ").trim();
    }

    let photo = null;
    const ogImg = html.match(/property="og:image"\s+content="([^"]+)"/i) || html.match(/content="([^"]+)"\s+property="og:image"/i);
    if (ogImg && !ogImg[1].includes(".svg") && !ogImg[1].includes("default")) {
      photo = ogImg[1];
    }
    if (!photo) {
      const imgMatches = [...html.matchAll(/src="(https?:\/\/[^"]+\.(jpg|jpeg|png|webp)[^"]*)"/gi)].map(m => m[1]);
      for (const img of imgMatches) {
        if (!img.includes(".svg") && !img.includes("logo") && !img.includes("icon") && !img.includes("default")) {
          photo = img;
          break;
        }
      }
    }

    const bodyText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    return { fullTitle, photo, bodyText };
  } catch {
    return { fullTitle: "", photo: null, bodyText: "" };
  }
}

async function sendTelegram(lot) {
  const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
  const kyivTime = new Date().toLocaleTimeString("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit" });

  const cleanTitle = lot.title.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();

  const caption =
    `⚡️ <b>АУКЦІОН ДО 1 МЛН ГРН</b> <i>(${kyivTime} Київ)</i>\n` +
    `📍 <b>Регіон:</b> ${lot.regionTag}\n\n` +
    `🏷 <b>Що продається:</b>\n${cleanTitle}\n\n` +
    `💰 <b>Стартова ціна:</b> ${lot.price.toLocaleString("uk-UA")} грн\n\n` +
    `🚦 <b>Світлофор ризику:</b>\n${lot.risk}\n\n` +
    `⚠️ <i>Інформаційний аналіз відкритих даних. Перевіряйте документи на майданчику перед ставкою.</i>\n\n` +
    `${lot.regionTag} #Аукціони #ПрозорроПродажі`;

  const keyboard = {
    inline_keyboard: [
      [{ text: "🔨 Відкрити лот та подати заявку", url: lot.url }],
      [{ text: "🔍 Перевірити авто по VIN / Реєстру", url: "https://prozorro.sale" }],
      [{ text: "📍 Обрати своє місто в боті (VIP)", url: "https://t.me" }]
    ]
  };

  if (lot.photo) {
    const photoRes = await fetch(`${baseUrl}/sendPhoto`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: TARGET_CHAT,
        photo: lot.photo,
        caption: caption.slice(0, 1020),
        parse_mode: "HTML",
        reply_markup: keyboard
      })
    });
    const photoData = await photoRes.json();
    if (photoData.ok) return true;
  }

  const msgRes = await fetch(`${baseUrl}/sendMessage`, {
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
  return (await msgRes.json()).ok;
}

async function runRadar() {
  const siteUrl = "https://prozorro." + "sale/auction/";
  const res = await fetch(siteUrl, {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
  });
  const html = await res.text();
  const parts = html.split("грн");

  let published = 0;
  for (let i = 0; i < parts.length - 1; i++) {
    const before = parts[i].slice(-3000);
    const after = (parts[i + 1] || "").slice(0, 1500);
    const cardHtml = before + "грн" + after;

    const cleanBefore = before.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const price = extractPrice(cleanBefore);
    if (price < 1000 || price > MAX_PRICE) continue;

    let lotUrl = siteUrl;
    const urlMatch = cardHtml.match(/href="([^"]*\/auction\/[A-Z0-9-]+[^"]*)"/i);
    if (urlMatch) {
      lotUrl = urlMatch[1].startsWith("http") ? urlMatch[1] : "https://prozorro." + "sale" + urlMatch[1];
    }

    let title = "";
    let photo = null;
    let extraText = cleanBefore;

    if (lotUrl !== siteUrl) {
      const details = await getLotDetails(lotUrl);
      if (details.fullTitle) title = details.fullTitle;
      if (details.photo) photo = details.photo;
      if (details.bodyText) extraText = details.fullTitle + " " + details.bodyText.slice(0, 2000);
    }

    if (!title) {
      const sentences = cleanBefore.split(/(?<=[.!?])\s+/);
      title = sentences.slice(1).join(" ").trim() || cleanBefore;
    }

    const lotId = (lotUrl !== siteUrl ? lotUrl : title.slice(0, 45)) + "_" + price;
    if (sentLots.includes(lotId) || title.length < 15) continue;

    const ok = await sendTelegram({
      title: title.slice(0, 350),
      price,
      regionTag: detectRegionTag(extraText),
      risk: getRiskTrafficLight(extraText),
      url: lotUrl,
      photo
    });

    if (ok) {
      sentLots.push(lotId);
      published++;
      if (published >= 3) break;
    }
  }

  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-500), null, 2));
  console.log(`✅ Готово! Опубліковано повних лотів: ${published}`);
}

runRadar();
