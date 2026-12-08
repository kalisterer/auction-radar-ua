const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const API = "https://api." + "telegram.org/bot" + BOT_TOKEN;

const PAYMENT_INFO =
  "━━━━━━━━━━━━━━━━━━━━\n" +
  "💳 <b>РЕКВІЗИТИ ДЛЯ ОПЛАТИ:</b>\n" +
  "• Картка / Монобанка: <code>ВСТАВ_СВОЮ_КАРТКУ</code>\n" +
  "• USDT (TRC20): <code>ВСТАВ_ГАМАНЕЦЬ_USDT</code>\n" +
  "━━━━━━━━━━━━━━━━━━━━\n" +
  "📩 <i>Після оплати надішліть сюди скріншот квитанції та VIN-код або номер лота!</i>";

const MAIN_MENU = {
  inline_keyboard: [
    [{ text: "🧮 Калькулятор авто США (ДВЗ)", callback_data: "calc_usa" }, { text: "🔋 Калькулятор Електро США", callback_data: "calc_ev" }],
    [{ text: "📉 Калькулятор застави СЕТАМ/Прозорро", callback_data: "calc_fee" }, { text: "🏢 Окупність оренди майна", callback_data: "calc_rent" }],
    [{ text: "🚘 Досьє авто VIN/МВС (99 грн)", callback_data: "check_auto" }, { text: "🛡 Реєстр обтяжень авто (89 грн)", callback_data: "check_drorm" }],
    [{ text: "🏠 Аудит нерухомості (149 грн)", callback_data: "check_prop" }, { text: "⚖️ Перевірка судів (79 грн)", callback_data: "check_court" }],
    [{ text: "📊 Експерт-оцінка лота (199 грн)", callback_data: "vip_audit" }, { text: "💎 VIP-радар 24/7 (499 грн/міс)", callback_data: "vip_sub" }],
    [{ text: "📑 Шаблон заяви на огляд", callback_data: "doc_view" }, { text: "🏛 Як зняти арешт (Гайд)", callback_data: "doc_arrest" }],
    [{ text: "🚨 Чек-лист приймання авто в порту", callback_data: "doc_port" }]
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

console.log("🚀 Преміум-меню з 14 інструментами запущено!");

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
          const num = parseFloat(text.replace(/[^\d.]/g, ""));

          if (text === "/start calc") {
            userState[chatId] = "wait_usa_price";
            await sendMsg(chatId, "🧮 <b>КАЛЬКУЛЯТОР АВТО США (ДВЗ)</b>\n━━━━━━━━━━━━━━━━━━━━\nВведіть ставку на аукціоні в <code>$</code> (наприклад: <code>3200</code>):", { inline_keyboard: [] });
          } else if (text.startsWith("/start")) {
            userState[chatId] = null;
            await sendMsg(chatId, "🛠 <b>ПРОФЕСІЙНИЙ ХАБ ІНСТРУМЕНТІВ</b>\n━━━━━━━━━━━━━━━━━━━━\n<blockquote>Оберіть безкоштовний калькулятор, шаблон документа або замовте експрес-перевірку перед торгами:</blockquote>");
          } else if (userState[chatId] === "wait_usa_price" && num > 100) {
            const fee = Math.round(num * 0.12 + 350);
            const ship = 1650;
            const cust = Math.round((num + fee) * 0.32 + 500);
            await sendMsg(chatId, `🧮 <b>РОЗРАХУНОК ДВЗ «ПІД КЛЮЧ»:</b>\n━━━━━━━━━━━━━━━━━━━━\n▪️ Ставка: <code>$${num}</code>\n▪️ Збір аукціону: <code>~$${fee}</code>\n▪️ Логістика в Україну: <code>~$${ship}</code>\n▪️ Розмитнення + ПФ: <code>~$${cust}</code>\n━━━━━━━━━━━━━━━━━━━━\n✅ <b>РАЗОМ: <code>~$${num + fee + ship + cust}</code></b>`);
            userState[chatId] = null;
          } else if (userState[chatId] === "wait_ev_price" && num > 500) {
            const fee = Math.round(num * 0.11 + 350);
            const ship = 1650;
            const tax = 120; // Мінімальний акциз 1 євро за кВт + сертифікація
            await sendMsg(chatId, `🔋 <b>РОЗРАХУНОК ЕЛЕКТРОКАРА ЗІ США:</b>\n━━━━━━━━━━━━━━━━━━━━\n▪️ Ставка: <code>$${num}</code>\n▪️ Збір аукціону: <code>~$${fee}</code>\n▪️ Доставка морем + автовоз: <code>~$${ship}</code>\n▪️ Акциз + сертифікація: <code>~$${tax}</code>\n━━━━━━━━━━━━━━━━━━━━\n✅ <b>РАЗОМ В УКРАЇНІ: <code>~$${num + fee + ship + tax}</code></b>`);
            userState[chatId] = null;
          } else if (userState[chatId] === "wait_fee_price" && num >= 500) {
            const setamFee = Math.round(num * 0.05);
            const prozorroFee = Math.round(num * 0.10);
            await sendMsg(chatId, `📉 <b>РОЗРАХУНОК ГАРАНТІЙНОГО ВНЕСКУ:</b>\n━━━━━━━━━━━━━━━━━━━━\n▪️ Ціна лота: <code>${num.toLocaleString("uk-UA")} грн</code>\n▪️ Застава СЕТАМ (5%): <code>${setamFee.toLocaleString("uk-UA")} грн</code>\n▪️ Застава Прозорро (10%): <code>${prozorroFee.toLocaleString("uk-UA")} грн</code>\n━━━━━━━━━━━━━━━━━━━━\n<blockquote>💡 При програші сума повертається на рахунок протягом 3 банківських днів.</blockquote>`);
            userState[chatId] = null;
          } else if (userState[chatId] === "wait_rent_price" && num >= 10000) {
            const monthlyRent = Math.round(num * 0.0085);
            const years = (num / (monthlyRent * 12)).toFixed(1);
            await sendMsg(chatId, `🏢 <b>ОЦІНКА ОРЕНДНОЇ ОКУПНОСТІ:</b>\n━━━━━━━━━━━━━━━━━━━━\n▪️ Ціна об'єкта: <code>${num.toLocaleString("uk-UA")} грн</code>\n▪️ Орієнтир оренди: <code>~${monthlyRent.toLocaleString("uk-UA")} грн/міс</code>\n▪️ Окупність: <code>~${years} років</code> (~10.2% річних)`);
            userState[chatId] = null;
          } else {
            await sendMsg(chatId, "✅ <b>Дані прийнято!</b> Якщо ви надіслали квитанцію — очікуйте звіт у цьому чаті.", MAIN_MENU);
          }
        }

        if (u.callback_query) {
          const chatId = u.callback_query.message.chat.id;
          const act = u.callback_query.data;
          await fetch(`${API}/answerCallbackQuery`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ callback_query_id: u.callback_query.id }) });

          if (act === "calc_usa") { userState[chatId] = "wait_usa_price"; await sendMsg(chatId, "🧮 Введіть ставку на авто в <code>$</code> (наприклад: <code>3500</code>):", { inline_keyboard: [] }); }
          else if (act === "calc_ev") { userState[chatId] = "wait_ev_price"; await sendMsg(chatId, "🔋 Введіть ставку на електромобіль в <code>$</code> (наприклад: <code>6500</code>):", { inline_keyboard: [] }); }
          else if (act === "calc_fee") { userState[chatId] = "wait_fee_price"; await sendMsg(chatId, "📉 Введіть стартову ціну лота в <code>грн</code> (наприклад: <code>240000</code>):", { inline_keyboard: [] }); }
          else if (act === "calc_rent") { userState[chatId] = "wait_rent_price"; await sendMsg(chatId, "🏢 Введіть вартість нерухомості в <code>грн</code> (наприклад: <code>650000</code>):", { inline_keyboard: [] }); }
          else if (act === "check_auto") { await sendMsg(chatId, `🚘 <b>ПОВНЕ ДОСЬЄ АВТО (VIN / Carfax / МВС) — 99 грн</b>\n\n${PAYMENT_INFO}`); }
          else if (act === "check_drorm") { await sendMsg(chatId, `🛡 <b>ПЕРЕВІРКА ОБТЯЖЕНЬ РУХОМОГО МАЙНА — 89 грн</b>\n\n${PAYMENT_INFO}`); }
          else if (act === "check_prop") { await sendMsg(chatId, `🏠 <b>АУДИТ НЕРУХОМОСТІ ТА ЗЕМЛІ — 149 грн</b>\n\n${PAYMENT_INFO}`); }
          else if (act === "check_court") { await sendMsg(chatId, `⚖️ <b>ПЕРЕВІРКА СУДОВИХ СПРАВ ПО ОБ'ЄКТУ — 79 грн</b>\n\n${PAYMENT_INFO}`); }
          else if (act === "vip_audit") { await sendMsg(chatId, `📊 <b>ІНДИВІДУАЛЬНИЙ РОЗБІР МАРЖІ ТА РЕМОНТУ — 199 грн</b>\n\n${PAYMENT_INFO}`); }
          else if (act === "vip_sub") { await sendMsg(chatId, `💎 <b>VIP-РАДАР 24/7 — 499 грн/міс</b>\n\n${PAYMENT_INFO}`); }
          else if (act === "doc_view") { await sendMsg(chatId, "📑 <b>ШАБЛОН ЗАЯВИ ЗБЕРІГАЧУ НА ОГЛЯД ЛОТА:</b>\n━━━━━━━━━━━━━━━━━━━━\n<code>Керуючись Порядком реалізації арештованого майна, прошу забезпечити мені, як потенційному учаснику електронних торгів (Лот №____), можливість особистого огляду майна за місцем його зберігання у робочий час.</code>"); }
          else if (act === "doc_arrest") { await sendMsg(chatId, "🏛 <b>АЛГОРИТМ ЗНЯТТЯ АРЕШТУ ПІСЛЯ СЕТАМ:</b>\n━━━━━━━━━━━━━━━━━━━━\n1. Повна оплата лота протягом 10 робочих днів.\n2. Отримання Акта про проведені електронні торги від виконавця.\n3. Постанова виконавця про зняття арешту (видається разом з Актом).\n4. Реєстрація права власності у нотаріуса або СЦ МВС."); }
          else if (act === "doc_port") { await sendMsg(chatId, "🚨 <b>ЧЕК-ЛИСТ ПРИЙМАННЯ АВТО ЗІ США:</b>\n━━━━━━━━━━━━━━━━━━━━\n☑️ Звірити фото з порту завантаження з реальним станом.\n☑️ Перевірити наявність ключів, каталізатора, докатки та домкрата.\n☑️ Зафіксувати на відео всі подряпини, яких не було на фото аукціону, до підписання CMR."); }
        }
      }
    }
  } catch { await new Promise(r => setTimeout(r, 3000)); }
  setImmediate(poll);
}
poll();
