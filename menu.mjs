const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const API = "https://api." + "telegram.org/bot" + BOT_TOKEN;

// Впиши сюди свій гаманець USDT (TRC20) або посилання на Монобанку для прийому оплат
const PAYMENT_INFO = "💳 Оплата на картку / Банку: https://monobank.ua (встав своє посилання)\n💎 Або USDT (TRC20): <code>ТВІЙ_ГАМАНЕЦЬ_USDT</code>\n\nПісля оплати просто надішли сюди скріншот квитанції та VIN-код / номер лота!";

const MAIN_MENU = {
  inline_keyboard: [
    [{ text: "🧮 Калькулятор авто зі США (Безкоштовно)", callback_data: "calc_usa" }],
    [{ text: "🚘 Перевірка авто по VIN / базі МВС (99 грн)", callback_data: "check_auto" }],
    [{ text: "🏠 Аудит нерухомості / арештів СЕТАМ (149 грн)", callback_data: "check_prop" }],
    [{ text: "💎 VIP-радар (миттєві лоти без затримки)", callback_data: "vip_sub" }]
  ]
};

async function sendMsg(chatId, text, replyMarkup = MAIN_MENU) {
  await fetch(`${API}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", reply_markup: replyMarkup })
  });
}

let offset = 0;
const userState = {};

console.log("🤖 Інтерактивний бот-помічник запущений! Напиши /start у свого бота в Telegram.");

async function poll() {
  try {
    const res = await fetch(`${API}/getUpdates?offset=${offset}&timeout=25`);
    const data = await res.json();
    if (data.ok) {
      for (const u of data.result) {
        offset = u.update_id + 1;

        if (u.message?.text) {
          const chatId = u.message.chat.id;
          const text = u.message.text.trim();

          if (text === "/start calc") { userState[chatId] = "wait_usa_price"; await sendMsg(chatId, "🧮 <b>Калькулятор авто зі США «під ключ»</b>\n\nНапиши ставку на аукціоні в доларах (наприклад: <code>3200</code>):", { inline_keyboard: [] }); } else if (text.startsWith("/start")) {
            userState[chatId] = null;
            await sendMsg(chatId, "👋 <b>Вітаю в сервісі Аукціонного Радара!</b>\n\nОбери потрібний інструмент перевірки або розрахунку нижче 👇");
          } else if (userState[chatId] === "wait_usa_price") {
            const bid = parseFloat(text.replace(/[^\d.]/g, ""));
            if (bid > 100) {
              const auctionFee = Math.round(bid * 0.12 + 350);
              const shipping = 1650;
              const customs = Math.round((bid + auctionFee) * 0.32 + 500);
              const total = bid + auctionFee + shipping + customs;
              await sendMsg(
                chatId,
                `🧮 <b>Розрахунок авто зі США «під ключ»:</b>\n\n` +
                `🔨 Ставка на аукціоні: <b>$${bid}</b>\n` +
                `📄 Збір аукціону + документи: <b>~$${auctionFee}</b>\n` +
                `🚢 Доставка морем + порт ЄС + автовоз в Україну: <b>~$${shipping}</b>\n` +
                `🛃 Розмитнення + сертифікація + ПФ: <b>~$${customs}</b>\n\n` +
                `✅ <b>Орієнтовна ціна в Україні: ~$${total}</b>\n` +
                `<i>(Без урахування вартості ремонту кузова)</i>`
              );
              userState[chatId] = null;
            } else {
              await sendMsg(chatId, "Введи ставку в доларах числом (наприклад: <code>3500</code>):");
            }
          } else {
            await sendMsg(chatId, "✅ Запит отримано! Якщо ти вже оплатив перевірку — надішли скріншот чека, і звіт сформується найближчим часом.", MAIN_MENU);
          }
        }

        if (u.callback_query) {
          const chatId = u.callback_query.message.chat.id;
          const action = u.callback_query.data;
          await fetch(`${API}/answerCallbackQuery`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ callback_query_id: u.callback_query.id })
          });

          if (action === "calc_usa") {
            userState[chatId] = "wait_usa_price";
            await sendMsg(chatId, "🧮 <b>Калькулятор розмитнення та доставки зі США</b>\n\nНапиши ставку на аукціоні в доларах (наприклад: <code>2800</code>):", { inline_keyboard: [] });
          } else if (action === "check_auto") {
            await sendMsg(chatId, `🚘 <b>Повна перевірка авто (VIN / Carfax / База МВС України)</b>\n\nВартість звіту: <b>99 грн</b>\n\n${PAYMENT_INFO}`);
          } else if (action === "check_prop") {
            await sendMsg(chatId, `🏠 <b>Експрес-аудит нерухомості / земельної ділянки перед торгами</b>\n\nПеревіряємо арешти, іпотеки, суди та борги.\nВартість звіту: <b>149 грн</b>\n\n${PAYMENT_INFO}`);
          } else if (action === "vip_sub") {
            await sendMsg(chatId, `💎 <b>VIP-доступ «Sniper Pro» (на 30 днів)</b>\n\n• Лоти приходять миттєво без затримки\n• Персональний фільтр по твоєму місту та бюджету\n\nВартість підписки: <b>499 грн / міс</b>\n\n${PAYMENT_INFO}`);
          }
        }
      }
    }
  } catch (e) {
    await new Promise(r => setTimeout(r, 3000));
  }
  setImmediate(poll);
}

poll();

