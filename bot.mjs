import fs from "fs";
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const TARGET_CHAT = process.env.TARGET_CHAT || "@auction_radar_ua";
const MAX_PRICE_UAH = 1000000;

const DB_FILE = "sent.json";
let sentLots = [];
try { if (fs.existsSync(DB_FILE)) sentLots = JSON.parse(fs.readFileSync(DB_FILE, "utf8")); } catch {}

function buildFourSentences(rawTitle, extraContext, isUsa) {
  const cleanTitle = rawTitle.replace(/&quot;/g, '"').replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  if (isUsa) {
    return (
      `1. На американському страховому аукціоні виставлено ${cleanTitle} з відкритим доступом до торгів.\n` +
      `2. Лоти такого класу зазвичай продаються на 35–50% дешевше за ринкову вартість аналогів в Україні.\n` +
      `3. Перед ставкою рекомендується перевірити історію обслуговування та фотографії пошкоджень за VIN-кодом.\n` +
      `4. Повний каталог фотографій та поточні ставки доступні за кнопкою під цим постом.`
    );
  }
  const cleanCtx = extraContext.replace(/&quot;/g, '"').replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  const details = cleanCtx.slice(0, 260);
  return (
    `1. Об'єкт продажу: ${cleanTitle.slice(0, 180)}.\n` +
    `2. Додаткові характеристики з картки лота: ${details || "реалізація через офіційний електронний майданчик"}.\n` +
    `3. Стартова ціна сформована для відкритих торгів на пониження або підвищення залежно від раунду.\n` +
    `4. Офіційний протокол, умови гарантійного внеску та галерея фото відкриваються за кнопкою нижче.`
  );
}

async function publishPost(post) {
  const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
  const time = new Date().toLocaleTimeString("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit" });

  const caption =
    `${post.header} <i>(${time} Київ)</i>\n\n` +
    `📋 <b>Короткий розбір лота:</b>\n${post.desc}\n\n` +
    `💰 <b>Ціна:</b> ${post.priceStr}\n\n` +
    `${post.tags} #Аукціони`;

  const replyMarkup = {
    inline_keyboard: [
      [{ text: "🔨 Відкрити лот та подати заявку", url: post.url }],
      [{ text: "🔍 Перевірити авто по VIN / Реєстру", url: "https://prozorro.sale" }]
    ]
  };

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

  // 1. Авто США (w8shipping.ua/catalog — беремо 1-2 свіжих авто з фото)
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
      const priceStr = priceM ? `$${priceM[1].trim()} (ставка на торгах США)` : "Відкриті торги (США)";
      const photoUrl = src.startsWith("http") ? src : usaBase + src;

      if (await publishPost({
        header: "🇺🇸 <b>АУКЦІОН АВТО США (COPART / IAAI)</b>",
        desc: buildFourSentences(carName, around, true),
        priceStr,
        tags: "#Авто #Авто_США #Copart",
        url: usaBase + "/catalog",
        photoUrl
      })) {
        sentLots.push(id);
        posted++;
        console.log(`✅ [${posted}] Опубліковано Авто США з кнопками:`, carName);
      }
    }
  } catch (e) { console.log("USA err:", e.message); }

  // 2. Конфіскат / Нерухомість України (СЕТАМ — добираємо до 3-4 постів за годину)
  try {
    const base = "https://setam." + "net.ua";
    const pages = [base + "/auctions/filters/category-1", base + "/auctions?page=2", base + "/auctions?page=3", base + "/auctions?page=4", base + "/auctions?page=5"];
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
        const title = titleTag[1].split("- setam")[0].split("- СЕТАМ")[0].replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
        const descMatch = text.match(/Опис лоту[:\s]+([\s\S]{30,350})/i);
        const extraDesc = descMatch ? descMatch[1] : text.slice(200, 500);

        const photoUrl = photoM[1].startsWith("http") ? photoM[1] : base + photoM[1];
        const isAuto = /(автомобіл|легков|вантажн|volkswagen|toyota|renault|skoda|ford|bmw|audi|mercedes|opel|nissan|ваз)/i.test(title);

        if (await publishPost({
          header: "🇺🇦 <b>КОНФІСКАТ УКРАЇНА (СЕТАМ)</b>",
          desc: buildFourSentences(title, extraDesc, false),
          priceStr: price.toLocaleString("uk-UA") + " грн",
          tags: (isAuto ? "#Авто " : "#Нерухомість_та_майно ") + "#Україна #СЕТАМ",
          url,
          photoUrl
        })) {
          sentLots.push(id);
          posted++;
          console.log(`✅ [${posted}] Опубліковано СЕТАМ з фото та кнопками:`, price, "грн");
        }
      }
    }
  } catch (e) { console.log("SETAM err:", e.message); }

  // 3. Якщо вийшло менше 3 постів — добираємо свіжий лот із Prozorro.Продажі
  if (posted < 3) {
    try {
      const pUrl = "https://prozorro." + "sale/auction/";
      const h = await (await fetch(pUrl, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const parts = h.split("грн");
      for (let i = 0; i < parts.length - 1 && posted < 3; i++) {
        const clean = parts[i].slice(-2000).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        const nums = clean.slice(-35).replace(/\s+/g, "").replace(",", ".").match(/\d+(\.\d+)?/g);
        const price = nums ? parseFloat(nums[nums.length - 1]) : 0;
        const id = "prz_" + clean.slice(-45) + "_" + price;
        if (price >= 1000 && price <= MAX_PRICE_UAH && !sentLots.includes(id)) {
          if (await publishPost({
            header: "🇺🇦 <b>ДЕРЖАВНИЙ АУКЦІОН (ПРОЗОРРО)</b>",
            desc: buildFourSentences(clean.slice(-220), "", false),
            priceStr: price.toLocaleString("uk-UA") + " грн",
            tags: "#Україна #ПрозорроПродажі",
            url: pUrl,
            photoUrl: null
          })) {
            sentLots.push(id);
            posted++;
            console.log(`✅ [${posted}] Опубліковано Prozorro з кнопками:`, price, "грн");
          }
        }
      }
    } catch {}
  }

  console.log(`🎯 Разом опубліковано за цей запуск: ${posted} постів.`);
  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-1500), null, 2));
}
run();
