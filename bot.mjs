import fs from "fs";

const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = "1752701244";
// Коли створиш канал, впиши його юзернейм замість ADMIN_ID нижче (наприклад: "@auction_radar_ua")
const TARGET_CHAT = process.env.TARGET_CHAT || ADMIN_ID; 

const DB_FILE = "sent.json";
const sentLots = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, "utf8")) : [];

function getRiskTrafficLight(text) {
  const lower = text.toLowerCase();
  if (lower.includes("право вимоги") || lower.includes("дебіторськ") || lower.includes("кредитн")) {
    return "🔴 ЧЕРВОНИЙ (Право вимоги / Борг — не майно!)";
  }
  if (lower.includes("арешт") || lower.includes("не на ходу") || lower.includes("відсутн") || lower.includes("пошкодж")) {
    return "🟡 ЖОВТИЙ (Є технічні або юридичні нюанси)";
  }
  return "🟢 ЗЕЛЕНИЙ (Прямий продаж майна, стандартні умови)";
}

async function runRadar() {
  const res = await fetch("https://prozorro." + "sale/auction/", {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
  });
  const html = await res.text();
  const parts = html.split("грн");

  let newCount = 0;
  for (let i = 0; i < Math.min(10, parts.length - 1); i++) {
    const raw = parts[i].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(-220);
    const lotId = raw.slice(-40);
    if (sentLots.includes(lotId) || raw.length < 30) continue;

    const risk = getRiskTrafficLight(raw);
    const message = 
      `⚡️ <b>НОВИЙ ЛОТ НА ДЕРЖАВНОМУ АУКЦІОНІ</b>\n\n` +
      `📋 <b>Опис:</b> ...${raw} грн\n\n` +
      `🚦 <b>Світлофор ризику:</b> ${risk}\n\n` +
      `⚠️ <i>Перевіряйте документи на майданчику перед ставкою.</i>`;

    const tgUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN + "/sendMessage";
    const tgRes = await fetch(tgUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: TARGET_CHAT,
        text: message,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🔨 Перейти до аукціону", url: "https://prozorro.sale" }],
            [{ text: "🔍 Перевірити історію авто / об'єкта", url: "https://prozorro.sale" }],
            [{ text: "💎 VIP-доступ (миттєві лоти без затримки)", url: "https://t.me" }]
          ]
        }
      })
    });

    const data = await tgRes.json();
    if (data.ok) {
      sentLots.push(lotId);
      newCount++;
      if (newCount >= 3) break;
    }
  }

  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-200), null, 2));
  console.log(`✅ Готово! Опубліковано нових лотів з кнопками: ${newCount}`);
}

runRadar();
