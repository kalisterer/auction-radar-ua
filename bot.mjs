import fs from "fs";
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const TARGET_CHAT = process.env.TARGET_CHAT || "@auction_radar_ua";
const THREADS_TOKEN = process.env.THREADS_TOKEN || "";
const THREADS_USER_ID = process.env.THREADS_USER_ID || "";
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
  "<b>Лайфхак №9 (Підводний ПДВ 20%):</b> Уважно читай в описі лота фразу «з ПДВ» чи «без ПДВ». Іноді до фінальної ставки банківського або комунального майна додається 20% податку зверху.",
  "<b>Лайфхак №10 (Штрафмайданчик і ключі):</b> На 70% конфіскованих авто на СЕТАМ немає ключів або сів акумулятор. Одразу закладай у бюджет 3 000–5 000 грн на виїзного майстра з виготовлення чип-ключа та евакуатор."
];

function getRandom(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function cleanBurocracy(text) {
  return text
    .replace(/&quot;/g, '"')
    .replace(/https?:\/\/\S+/g, "")
    .replace(/реєстраційний номер об['"]єкта нерухомого майна[:\s]*\d+,?/gi, "")
    .replace(/кадастровий номер[:\s]*[\d:]+,?/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}
async function sendToThreads(post) {
  if (!THREADS_TOKEN || !THREADS_USER_ID) return;
  try {
    const hook = getRandom(post.isUsa ? USA_HOOKS : UA_HOOKS).replace(/<[^>]+>/g, "");
    const cleanText = post.cleanSummary.replace(/<[^>]+>/g, "").slice(0, 210);
    const text = `${hook}\n\n${cleanText}\n\n💰 Старт: ${post.priceStr}\n📊 Ринок: ${post.marketEst}\n\n👉 Усі свіжі лоти, фото та калькулятор розмитнення забирайте в нашому Telegram: t.me/auction_radar_ua`;
    const api = "https://graph." + "threads.net/v1.0/" + THREADS_USER_ID;
    const payload = post.photoUrl
      ? { media_type: "IMAGE", image_url: post.photoUrl, text: text.slice(0, 490), access_token: THREADS_TOKEN }
      : { media_type: "TEXT", text: text.slice(0, 490), access_token: THREADS_TOKEN };
    const r1 = await (await fetch(`${api}/threads`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })).json();
    if (!r1.id) return;
    await new Promise(r => setTimeout(r, 4000));
    const r2 = await (await fetch(`${api}/threads_publish`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ creation_id: r1.id, access_token: THREADS_TOKEN }) })).json();
    if (r2.id) console.log("🧵 Опубліковано в Threads!");
  } catch (e) { console.log("Threads err:", e.message); }
}

async function publishPost(post) {
  const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
  const botUrl = "https://t." + "me/auction_radar_ua_bot";
  const time = new Date().toLocaleTimeString("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit" });
  const hook = getRandom(post.isUsa ? USA_HOOKS : UA_HOOKS);
  const hack = getRandom(PRO_LIFEHACKS);

  const caption =
    `${post.header}  <code>${time}</code>\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `<blockquote>${hook}</blockquote>\n\n` +
    `▪️ <b>ОБ'ЄКТ ТОРГІВ:</b>\n${post.cleanSummary}\n\n` +
    `💵 <b>СТАРТ:</b>  <code>${post.priceStr}</code>\n` +
    `📈 <b>РИНОК:</b>  <code>${post.marketEst}</code>\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `<blockquote>💡 ${hack}</blockquote>\n\n` +
    `💬 <i>Обговорення в коментарях 👇</i>\n` +
    `${post.tags} #Аукціони`;

  const toolButtons = post.isUsa
    ? [
        [{ text: "🔨 Відкрити лот, фото та ставки США", url: post.url }],
        [{ text: "🔍 Перевірити VIN (Carfax)", url: botUrl }, { text: "🧮 Калькулятор розмитнення", url: botUrl + "?start=calc" }]
      ]
    : post.isAuto
      ? [
          [{ text: "🔨 Відкрити офіційний лот та фото", url: post.url }],
          [{ text: "🚘 Перевірити авто (МВС)", url: botUrl }, { text: "⚖️ Реєстр боржників", url: botUrl }]
        ]
      : [
          [{ text: "🔨 Відкрити офіційний лот та фото", url: post.url }],
          [{ text: "🗺 Кадастрова карта", url: botUrl }, { text: "⚖️ Перевірити арешти", url: botUrl }]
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
          if (res.ok) { await sendToThreads(post); return true; }
        }
      }
    } catch {}
  }

  const m = await (await fetch(`${baseUrl}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: TARGET_CHAT, text: caption, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: replyMarkup })
  })).json();
  if (m.ok) await sendToThreads(post);
  return m.ok;
}
async function run() {
  let posted = 0;

  // 1. Авто США (перебір 10 сторінок каталогу)
  try {
    const usaBase = "https://w8shipping." + "ua";
    for (let uPage = 1; uPage <= 10 && posted < 2; uPage++) {
      const pageLink = uPage === 1 ? `${usaBase}/catalog` : `${usaBase}/catalog?page=${uPage}`;
      const h = await (await fetch(pageLink, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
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
          url: pageLink,
          photoUrl
        })) {
          sentLots.push(id);
          posted++;
          console.log(`✅ [${posted}] Опубліковано Авто США (стор. ${uPage}):`, carName);
        }
      }
    }
  } catch (e) { console.log("USA err:", e.message); }

  // 2. Конфіскат / Нерухомість України (перебір 12 сторінок СЕТАМ)
  try {
    const base = "https://setam." + "net.ua";
    for (let sPage = 1; sPage <= 12 && posted < 4; sPage++) {
      const pageUrl = sPage === 1 ? `${base}/auctions/filters/category-1` : `${base}/auctions?page=${sPage}`;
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
          console.log(`✅ [${posted}] Опубліковано СЕТАМ (стор. ${sPage}):`, price, "грн");
        }
      }
    }
  } catch (e) { console.log("SETAM err:", e.message); }

  console.log(`🎯 Разом опубліковано за цей запуск: ${posted} постів.`);
  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-250), null, 2));
}
run();
