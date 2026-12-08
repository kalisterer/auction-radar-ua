const BOT_TOKEN = "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const CHANNEL = "@auction_radar_ua";
const API = "https://api." + "telegram.org/bot" + BOT_TOKEN;
const BOT_URL = "https://t." + "me/auction_radar_ua_bot";

const text =
  "🛠 <b>ПРОФЕСІЙНИЙ ХАБ ІНСТРУМЕНТІВ АУКЦІОНІСТА</b>\n" +
  "━━━━━━━━━━━━━━━━━━━━\n" +
  "<blockquote>Усі калькулятори, реєстри перевірки та шаблони документів в одному місці — натискайте кнопку нижче:</blockquote>\n\n" +
  "🧮 <b>Калькулятори:</b> ДВЗ США, Електромобілі, Застава 5–10%, Окупність оренди.\n" +
  "🔍 <b>Перевірки:</b> VIN / Carfax / МВС, Обтяження, Судові справи, Аудит нерухомості.\n" +
  "📑 <b>База знань:</b> Заява на огляд лота, зняття арешту СЕТАМ, приймання авто в порту.";

const res = await fetch(`${API}/sendMessage`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    chat_id: CHANNEL,
    text,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [{ text: "🧮 Калькулятор авто США (ДВЗ / Електро)", url: BOT_URL + "?start=calc" }],
        [{ text: "📉 Калькулятор застави та окупності", url: BOT_URL }],
        [{ text: "🚘 Перевірка VIN / МВС", url: BOT_URL }, { text: "🏠 Аудит нерухомості", url: BOT_URL }],
        [{ text: "📑 Шаблони заяв та чек-листи (Безкоштовно)", url: BOT_URL }]
      ]
    }
  })
});
const d = await res.json();
if (d.ok) {
  await fetch(`${API}/pinChatMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: CHANNEL, message_id: d.result.message_id, disable_notification: true }) });
  console.log("✅ Нова преміум-панель на 14 інструментів закріплена в каналі!");
}
