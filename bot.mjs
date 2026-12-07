import fs from "fs";

const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const TARGET_CHAT = process.env.TARGET_CHAT || "@auction_radar_ua";
const MAX_PRICE = 1000000;

const DB_FILE = "sent.json";
const sentLots = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, "utf8")) : [];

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

async function sendTelegram(lot) {
  const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
  const kyivTime = new Date().toLocaleTimeString("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit" });

  const caption =
    `⚡️ <b>АУКЦІОН ДО 1 МЛН ГРН</b> <i>(${kyivTime} Київ)</i>\n\n` +
    `🏷 <b>Лот:</b> ${lot.title}\n` +
    `💰 <b>Стартова ціна:</b> ${lot.price.toLocaleString("uk-UA")} грн\n\n` +
    `🚦 <b>Світлофор ризику:</b>\n${lot.risk}\n\n` +
    `⚠️ <i>Інформаційний аналіз відкритих даних. Перевіряйте документи перед ставкою.</i>`;

  const keyboard = {
    inline_keyboard: [
      [{ text: "🔨 Відкрити лот та подати заявку", url: lot.url }],
      [{ text: "🔍 Перевірити авто по VIN / Реєстру", url: "https://prozorro.sale" }],
      [{ text: "💎 VIP-радар (миттєві лоти без затримки)", url: "https://t.me" }]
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
    const chunk = parts[i].slice(-2500);
    const cleanText = chunk.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const price = extractPrice(cleanText);

    if (price < 1000 || price > MAX_PRICE) continue;

    const title = cleanText.slice(-220);
    const lotId = title.slice(-45);
    if (sentLots.includes(lotId) || title.length < 25) continue;

    let lotUrl = siteUrl;
    const linkMatch = chunk.match(/href="(\/auction\/[^"]+)"/);
    if (linkMatch) lotUrl = "https://prozorro." + "sale" + linkMatch[1];

    let photo = null;
    const imgMatch = chunk.match(/src="(https?:\/\/[^"]+\.(jpg|jpeg|png|webp)[^"]*)"/i);
    if (imgMatch && !imgMatch[1].includes(".svg")) photo = imgMatch[1];

    const ok = await sendTelegram({
      title,
      price,
      risk: getRiskTrafficLight(cleanText),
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
  console.log(`✅ Готово! Опубліковано лотів до 1 млн грн: ${published}`);
}

runRadar();
