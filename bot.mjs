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

function detectCategory(text) {
  const lower = text.toLowerCase();
  if (/(автомобіл|легков|вантажн|причіп|трактор|volkswagen|toyota|renault|skoda|ford|bmw|audi|mercedes|opel|nissan|hyundai|kia|ваз|газ|камаз|транспортн)/i.test(lower)) {
    return { icon: "🚗", name: "Авто та транспорт", tag: "#Авто" };
  }
  if (/(квартир|будинок|будівл|приміщен|гараж|земельн|ділянк|нежитлов|склад|офіс|магазин)/i.test(lower)) {
    return { icon: "🏠", name: "Нерухомість та земля", tag: "#Нерухомість" };
  }
  return { icon: "📦", name: "Техніка, обладнання та речі", tag: "#Техніка_та_речі" };
}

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

function findRealPhoto(htmlChunk) {
  const nextImgs = [...htmlChunk.matchAll(/url=(https%3A%2F%2F[^&"']+)/gi)].map(m => decodeURIComponent(m[1]));
  for (const u of nextImgs) {
    const low = u.toLowerCase();
    if (!low.includes(".svg") && !low.includes("default.") && !low.includes("logo") && !low.includes("icon")) {
      return u;
    }
  }
  const directImgs = [...htmlChunk.matchAll(/(?:src|content)="(https?:\/\/[^"]+)"/gi)].map(m => m[1]);
  for (const u of directImgs) {
    const low = u.toLowerCase();
    if ((low.includes("prozorro") || low.includes("cdn") || low.includes("docs")) && !low.includes(".svg") && !low.includes("default.") && !low.includes("logo")) {
      return u;
    }
  }
  return null;
}

async function getLotDetails(lotUrl) {
  try {
    const res = await fetch(lotUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
    });
    const html = await res.text();
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    let fullTitle = "";
    if (h1Match) {
      fullTitle = h1Match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    } else if (titleTagMatch) {
      fullTitle = titleTagMatch[1].split("|")[0].replace(/\s+/g, " ").trim();
    }
    const photo = findRealPhoto(html);
    const bodyText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    return { fullTitle, photo, bodyText };
  } catch {
    return { fullTitle: "", photo: null, bodyText: "" };
  }
}

async function sendPhotoPost(lot) {
  if (!lot.photo) return false;
  const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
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

  const keyboard = {
    inline_keyboard: [
      [{ text: "🔨 Відкрити лот та подати заявку", url: lot.url }],
      [{ text: "🚗 Авто  |  🏠 Нерухомість  |  📦 Речі (Фільтр у боті)", url: "https://t.me" }],
      [{ text: "🔍 Перевірити авто по VIN / Реєстру", url: "https://prozorro.sale" }]
    ]
  };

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
  return photoData.ok;
}

async function runRadar() {
  const siteUrl = "https://prozorro." + "sale/auction/";
  const res = await fetch(siteUrl, {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
  });
  const html = await res.text();
  const parts = html.split("грн");

  let published = 0;
  const savedCatalog = [];

  for (let i = 0; i < parts.length - 1; i++) {
    const before = parts[i].slice(-3500);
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
    let photo = findRealPhoto(cardHtml);
    let extraText = cleanBefore;

    if (lotUrl !== siteUrl) {
      const details = await getLotDetails(lotUrl);
      if (details.fullTitle) title = details.fullTitle;
      if (details.photo) photo = details.photo;
      if (details.bodyText) extraText = details.fullTitle + " " + details.bodyText.slice(0, 2000);
    }

    if (!photo) continue;

    if (!title) {
      const sentences = cleanBefore.split(/(?<=[.!?])\s+/);
      title = sentences.slice(1).join(" ").trim() || cleanBefore;
    }

    const cat = detectCategory(title + " " + extraText.slice(0, 500));
    const regionTag = detectRegionTag(extraText);
    const lotObj = {
      id: (lotUrl !== siteUrl ? lotUrl : title.slice(0, 45)) + "_" + price,
      title: title.slice(0, 320),
      price,
      cat,
      regionTag,
      risk: getRiskTrafficLight(extraText),
      url: lotUrl,
      photo
    };

    savedCatalog.push(lotObj);

    if (!sentLots.includes(lotObj.id) && title.length >= 15 && published < 3) {
      const ok = await sendPhotoPost(lotObj);
      if (ok) {
        sentLots.push(lotObj.id);
        published++;
      }
    }
  }

  fs.writeFileSync("catalog.json", JSON.stringify(savedCatalog, null, 2));
  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-500), null, 2));
  console.log(`✅ Готово! Опубліковано лотів із ФОТО: ${published} | Збережено в каталог: ${savedCatalog.length}`);
}

runRadar();
