import fs from "fs";
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const TARGET_CHAT = process.env.TARGET_CHAT || "@auction_radar_ua";
const MAX_PRICE_UAH = 1000000;

const DB_FILE = "sent.json";
let sentLots = [];
try { if (fs.existsSync(DB_FILE)) sentLots = JSON.parse(fs.readFileSync(DB_FILE, "utf8")); } catch {}

const USA_HOOKS = [
  "🤯 <b>Перекупи забирають такі варіанти за лічені хвилини — встигни глянути!</b>",
  "🔥 <b>Свіжий лот зі США, який в Україні коштуватиме майже вдвічі дорожче:</b>",
  "⚡️ <b>Знахідка дня на страхових торгах Америки — ідеальний варіант під відновлення:</b>",
  "🇺🇸 <b>Поки на автобазарах гнуть космічні ціни, ось що виставили на торги в США:</b>"
];

const UA_HOOKS = [
  "🔥 <b>Держава та банки зливають майно на відкритих торгах — ціна нижча за ринок!</b>",
  "💎 <b>Рідкісний лот на державному аукціоні України, повз який не можна пройти:</b>",
  "⚡️ <b>Офіційний розпродаж конфіскату та держмайна — ціна стартує з мінімуму:</b>",
  "📉 <b>Лот із великим дисконтом: більшість навіть не знає, що це можна купити відкрито!</b>"
];

const PRO_LIFEHACKS = [
  "<b>Лайфхак №1 (Правило 3-го раунду):</b> На держторгах не світи свою максимальну ціну в 1-му раунді — зроби мінімальний крок, а вирішальну ставку тримай на останні 30 секунд фінального раунду.",
  "<b>Лайфхак №2 (Повернення застави):</b> Гарантійний внесок (5–10%) не згорає при програші — майданчик зобов'язаний повернути його на твою картку протягом 3 банківських днів.",
  "<b>Лайфхак №3 (Перевірка авто зі США):</b> Ніколи не дивись лише на головне фото — пробий VIN-код, щоб побачити, чи не продавалося це авто на аукціоні вдруге після «косметичного марафету» перекупів.",
  "<b>Лайфхак №4 (Огляд перед ставкою):</b> У кожному лоті СЕТАМ та Прозорро вказаний телефон зберігача майна. Ти маєш законне право зателефонувати і приїхати оглянути авто чи квартиру вживу до початку торгів.",
  "<b>Лайфхак №5 (Скриті обтяження):</b> Після виграшу конфіскованого майна на СЕТАМ усі попередні арешти виконавчої служби знімаються автоматично на підставі акта про проведені торги.",
  "<b>Лайфхак №6 (Уцінка на повторних торгах):</b> Якщо на перший аукціон ніхто не прийшов, за 2–3 тижні лот виставляють повторно зі знижкою 15–30%. Досвідчені гравці часто чекають саме другого кола.",
  "<b>Лайфхак №7 (Калькулятор США):</b> Закладай у бюджет авто зі США не тільки ставку та доставку в порт, а й портовий збір, розмитнення, сертифікацію та 15% резерву на приховані дрібниці під бампером.",
  "<b>Лайфхак №8 (Перевірка прописаних):</b> Купуючи квартиру на торгах, перевір у документах лота, чи зареєстровані там мешканці — виписка через суд займає 1–2 місяці, але це легко закласти в торг.",
  "<b>Лайфхак №9 (Голландський аукціон):</b> На гібридних торгах Прозорро ціна спочатку падає кожні кілька хвилин. Хто першим натисне кнопку «Зупинити падіння» — той забирає лот, якщо ніхто не переб'є зверху.",
  "<b>Лайфхак №10 (Подушки безпеки США):</b> Якщо в авто зі США спрацювала подушка водія чи шторка, закладай в кошторис перепрошивку блоку SRS та реставрацію безпеки — на цьому часто економлять новачки.",
  "<b>Лайфхак №11 (Підводний ПДВ 20%):</b> Уважно читай в описі лота фразу «з ПДВ» чи «без ПДВ». Іноді до фінальної ставки банківського або комунального майна додається 20% податку зверху.",
  "<b>Лайфхак №12 (Штрафмайданчик і ключі):</b> На 70% конфіскованих авто на СЕТАМ немає ключів або сів акумулятор. Одразу закладай у бюджет 3 000–5 000 грн на виїзного майстра з виготовлення чип-ключа та евакуатор.",
  "<b>Лайфхак №13 (Статус продавця в США):</b> Купуй на Copart та IAAI переважно у страхових компаній (Insurance) — у них мінімальний ризик прихованого «кустарного» ремонту перед продажем.",
  "<b>Лайфхак №14 (Оцінка вартості кузовщини):</b> Перед ставкою на бите авто зі США відкрий польський Allegro або український OLX і подивись реальну ціну капота, фари й бампера в колір — це заощадить тисячі доларів.",
  "<b>Лайфхак №15 (Борги за комуналку):</b> За законом України борги попереднього власника за світло, газ і воду НЕ переходять на нового покупця квартири з аукціону — вимагай від комунальників відкриття нового особового рахунку з нуля.",
  "<b>Лайфхак №16 (Час подачі заявки):</b> Не відкладай реєстрацію та оплату гарантійного внеску на останню годину перед торгами — банківський переказ може йти до 4 годин, і система не допустить тебе до ставок.",
  "<b>Лайфхак №17 (Електромобілі зі США):</b> На електрокари в Україні діють пільги на розмитнення, тому бита Tesla, Nissan Leaf або VW ID.4 зі США виходять чи не найвигіднішими лотами по маржі.",
  "<b>Лайфхак №18 (Нотаріус після перемоги):</b> Переможець аукціону з нерухомості має право сам обрати державного або приватного нотаріуса для оформлення свідоцтва про право власності — не погоджуйся на нав'язаних посередників.",
  "<b>Лайфхак №19 (Психологія круглих цифр):</b> Став не рівно 250 000 грн, а 251 350 грн — більшість конкурентів зупиняються на круглих психологічних позначках і здаються.",
  "<b>Лайфхак №20 (Земля під будівлею):</b> Купуючи нежитлове приміщення чи гараж на держторгах, перевір кадастровий номер ділянки під ним — право власності на будівлю дає тобі пріоритетне право оренди або викупу цієї землі."
];

function getRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function cleanBurocracy(text) {
  return text
    .replace(/&quot;/g, '"')
    .replace(/https?:\/\/\S+/g, "")
    .replace(/реєстраційний номер об['"]єкта нерухомого майна[:\s]*\d+,?/gi, "")
    .replace(/кадастровий номер[:\s]*[\d:]+,?/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}
async function publishPost(post) {
  const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
  const time = new Date().toLocaleTimeString("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit" });
  const hook = getRandom(post.isUsa ? USA_HOOKS : UA_HOOKS);
  const hack = getRandom(PRO_LIFEHACKS);

  const caption =
    `${post.header} <i>(${time} Київ)</i>\n\n` +
    `${hook}\n\n` +
    `📌 <b>Суть лота:</b>\n${post.cleanSummary}\n\n` +
    `💰 <b>Стартова ціна:</b> ${post.priceStr}\n` +
    `📊 <b>Орієнтир по ринку:</b> ${post.marketEst}\n\n` +
    `💡 ${hack}\n\n` +
    `👇 <i>Обговорюємо лот у коментарях — взяли б собі такий варіант?</i>\n` +
    `${post.tags} #Аукціони`;

  // Контекстні інструменти покупця залежно від типу лота (США / Авто / Нерухомість)
  const toolButtons = post.isUsa
    ? [
        [{ text: "🔨 Відкрити лот, фото та ставки США", url: post.url }],
        [
          { text: "🔍 Перевірити VIN (Carfax)", url: "https://t.me" },
          { text: "🧮 Калькулятор розмитнення", url: "https://t.me" }
        ]
      ]
    : post.isAuto
      ? [
          [{ text: "🔨 Відкрити офіційний лот та фото", url: post.url }],
          [
            { text: "🚘 Перевірити авто по базі МВС", url: "https://t.me" },
            { text: "⚖️ Реєстр боржників", url: "https://t.me" }
          ]
        ]
      : [
          [{ text: "🔨 Відкрити офіційний лот та фото", url: post.url }],
          [
            { text: "🗺 Публічна кадастрова карта", url: "https://t.me" },
            { text: "⚖️ Перевірити арешти та борги", url: "https://t.me" }
          ]
        ];

  const replyMarkup = { inline_keyboard: toolButtons };

  if (post.photoUrl) {
    try {
      const r = await fetch(post.photoUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
      const ct = r.headers.get("content-type") || "image/jpeg";
      if (r.ok && ct.startsWith("image/") && !ct.includes("svg")) {
        const buf = await r.arrayBuffer();
        if (buf.byteLength > 4000) {
          const fd = new FormData();
          fd.append("chat_id", TARGET_CHAT);
          fd.append("photo", new Blob([buf], { type: ct }), "lot.jpg");
          fd.append("caption", caption.slice(0, 1020));
          fd.append("parse_mode", "HTML");
          fd.append("reply_markup", JSON.stringify(replyMarkup));
          const res = await (await fetch(`${baseUrl}/sendPhoto`, { method: "POST", body: fd })).json();
          if (res.ok) return true;
        }
      }
    } catch {}
  }

  const m = await (await fetch(`${baseUrl}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: TARGET_CHAT,
      text: caption,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: replyMarkup
    })
  })).json();
  return m.ok;
}

async function run() {
  let posted = 0;

  // 1. Авто США (w8shipping.ua/catalog)
  try {
    const usaBase = "https://w8shipping." + "ua";
    const h = await (await fetch(usaBase + "/catalog", { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    const imgMatches = [...h.matchAll(/<img[^>]+>/gi)].map(m => m[0]);
    for (const tag of imgMatches) {
      if (posted >= 2) break;
      const srcM = tag.match(/(?:data-src|src)="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i);
      const altM = tag.match(/alt="([^"]+)"/i);
      if (!srcM) continue;
      const src = srcM[1];
      if (src.includes("logo") || src.includes("icon") || src.includes("banner")) continue;

      const idx = h.indexOf(src);
      const around = h.slice(Math.max(0, idx - 600), idx + 1500).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const carMatch = ((altM ? altM[1] : "") + " " + around).match(/(20[12]\d\s+[A-Za-z-]{3,15}\s+[A-Za-z0-9-]{2,15}|[A-Za-z-]{3,15}\s+[A-Za-z0-9-]{2,15}\s+20[12]\d)/);
      if (!carMatch) continue;

      const carName = carMatch[1].trim();
      const id = "w8_" + carName.replace(/\s+/g, "_");
      if (sentLots.includes(id)) continue;

      const priceM = around.match(/\$\s?([\d\s,]{3,8})/);
      const rawUsd = priceM ? parseInt(priceM[1].replace(/[^\d]/g, ""), 10) : 0;
      const priceStr = rawUsd ? `$${rawUsd.toLocaleString("en-US")} (поточна ставка в США)` : "Відкриті торги (США)";
      const marketEst = rawUsd ? `~$${Math.round(rawUsd * 2.1).toLocaleString("en-US")} в Україні «під ключ»` : "На 35–45% дешевше ринку України";
      const photoUrl = src.startsWith("http") ? src : usaBase + src;

      if (await publishPost({
        isUsa: true,
        isAuto: true,
        header: "🇺🇸 <b>АУКЦІОН АВТО США (COPART / IAAI)</b>",
        cleanSummary: `На торги виставлено <b>${carName}</b>. Авто продається напряму зі страхового майданчика США з відкритою історією обслуговування та детальним фотозвітом пошкоджень.`,
        priceStr,
        marketEst,
        tags: "#Авто #Авто_США #Copart",
        url: usaBase + "/catalog",
        photoUrl
      })) {
        sentLots.push(id);
        posted++;
        console.log(`✅ [${posted}] Опубліковано Авто США з інструментами:`, carName);
      }
    }
  } catch (e) { console.log("USA err:", e.message); }

  // 2. Конфіскат / Нерухомість України (СЕТАМ з реальними фото)
  try {
    const base = "https://setam." + "net.ua";
    const pages = [base + "/auctions/filters/category-1", base + "/auctions?page=2", base + "/auctions?page=3", base + "/auctions?page=4", base + "/auctions?page=5", base + "/auctions?page=6", base + "/auctions?page=7", base + "/auctions?page=8", base + "/auctions?page=9", base + "/auctions?page=10"];
    for (const pageUrl of pages) {
      if (posted >= 4) break;
      const h = await (await fetch(pageUrl, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const links = [...new Set([...h.matchAll(/href="(\/auction\/\d+)"/gi)].map(m => m[1]))];
      for (const path of links) {
        if (posted >= 4) break;
        const url = base + path;
        const id = "setam_" + path;
        if (sentLots.includes(id)) continue;

        const lotHtml = await (await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
        const photoM = lotHtml.match(/["']((?:https:\/\/setam\.net\.ua)?\/images\/users\/[^"']+\.(?:jpg|jpeg|png))["']/i);
        if (!photoM) continue;

        const titleTag = lotHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const text = lotHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        const prices = [...text.matchAll(/([\d\s]{2,14}[.,]\d{2})\s*грн/gi)].map(m => parseFloat(m[1].replace(/\s+/g, "").replace(",", "."))).filter(n => n >= 500 && n <= MAX_PRICE_UAH);
        if (!titleTag || prices.length === 0) continue;

        const price = prices[0];
        const rawTitle = titleTag[1].split("- setam")[0].split("- СЕТАМ")[0];
        const cleanTitle = cleanBurocracy(rawTitle).slice(0, 240);
        const photoUrl = photoM[1].startsWith("http") ? photoM[1] : base + photoM[1];
        const isAuto = /(автомобіл|легков|вантажн|volkswagen|toyota|renault|skoda|ford|bmw|audi|mercedes|opel|nissan|ваз)/i.test(cleanTitle);

        if (await publishPost({
          isUsa: false,
          isAuto,
          header: "🇺🇦 <b>КОНФІСКАТ УКРАЇНА (СЕТАМ)</b>",
          cleanSummary: `${cleanTitle}. Офіційна реалізація через державний електронний аукціон із можливістю попереднього огляду об'єкта.`,
          priceStr: `${price.toLocaleString("uk-UA")} грн`,
          marketEst: `~${Math.round(price * 1.45).toLocaleString("uk-UA")} грн (вигода до 30–40%)`,
          tags: (isAuto ? "#Авто " : "#Нерухомість_та_майно ") + "#Україна #СЕТАМ",
          url,
          photoUrl
        })) {
          sentLots.push(id);
          posted++;
          console.log(`✅ [${posted}] Опубліковано СЕТАМ з інструментами:`, price, "грн");
        }
      }
    }
  } catch (e) { console.log("SETAM err:", e.message); }

  // 3. Резерв з Prozorro.Продажі
  if (posted < 3) {
    try {
      const pUrl = "https://prozorro." + "sale/auction/";
      const h = await (await fetch(pUrl, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const parts = h.split("грн");
      for (let i = 0; i < parts.length - 1 && posted < 3; i++) {
        const clean = cleanBurocracy(parts[i].slice(-2000).replace(/<[^>]+>/g, " "));
        const nums = clean.slice(-35).replace(/\s+/g, "").replace(",", ".").match(/\d+(\.\d+)?/g);
        const price = nums ? parseFloat(nums[nums.length - 1]) : 0;
        const id = "prz_" + clean.slice(-45) + "_" + price;
        if (price >= 1000 && price <= MAX_PRICE_UAH && !sentLots.includes(id)) {
          const isAuto = /(автомобіл|легков|вантажн|транспорт)/i.test(clean);
          if (await publishPost({
            isUsa: false,
            isAuto,
            header: "🇺🇦 <b>ДЕРЖАВНИЙ АУКЦІОН (ПРОЗОРРО)</b>",
            cleanSummary: `${clean.slice(-220)}. Відкриті прозорі торги без посередників із фіксацією ціни в системі Prozorro.`,
            priceStr: `${price.toLocaleString("uk-UA")} грн`,
            marketEst: `~${Math.round(price * 1.4).toLocaleString("uk-UA")} грн по ринку`,
            tags: "#Україна #ПрозорроПродажі",
            url: pUrl,
            photoUrl: null
          })) {
            sentLots.push(id);
            posted++;
            console.log(`✅ [${posted}] Опубліковано Prozorro з інструментами:`, price, "грн");
          }
        }
      }
    } catch {}
  }

  console.log(`🎯 Разом опубліковано за цей запуск: ${posted} професійних постів.`);
  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-1500), null, 2));
}
run();

