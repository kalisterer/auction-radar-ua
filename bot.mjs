import fs from "fs";
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const TARGET_CHAT = process.env.TARGET_CHAT || "@auction_radar_ua";
const MAX_PRICE_UAH = 1000000;

const DB_FILE = "sent.json";
let sentLots = [];
try { if (fs.existsSync(DB_FILE)) sentLots = JSON.parse(fs.readFileSync(DB_FILE, "utf8")); } catch {}

async function publishPost(post) {
  const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
  const time = new Date().toLocaleTimeString("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit" });
  const caption = `${post.header} <i>(${time} Київ)</i>\n\n🔥 <i>Гарячий лот на торгах — ціна нижча за ринок!</i>\n\n📋 <b>Що продається:</b>\n${post.title}\n\n💰 <b>Ціна:</b> ${post.priceStr}\n\n${post.tags} #Аукціони`;
  const kb = { inline_keyboard: [[{ text: "🔨 Відкрити лот та фото", url: post.url }]] };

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
          fd.append("reply_markup", JSON.stringify(kb));
          const res = await (await fetch(`${baseUrl}/sendPhoto`, { method: "POST", body: fd })).json();
          if (res.ok) return true;
        }
      }
    } catch {}
  }

  const m = await (await fetch(`${baseUrl}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: TARGET_CHAT, text: caption, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: kb })
  })).json();
  return m.ok;
}

async function run() {
  // 1. Авто США (Марка + Рік у будь-якому порядку, наприклад Ford Fusion 2018)
  try {
    const usaBase = "https://autofreedom." + "biz";
    const h = await (await fetch(usaBase + "/catalog", { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    const imgTags = [...h.matchAll(/<img[^>]+>/gi)].map(m => m[0]);
    const brandRegex = /(ford|bmw|audi|toyota|volkswagen|vw|honda|nissan|mazda|jeep|dodge|hyundai|kia|lexus|mercedes|tesla|subaru|chevrolet|volvo|porsche|mitsubishi|infiniti|acura|buick|cadillac|chrysler|gmc|land rover|lincoln|mini|ram)/i;

    for (const tag of imgTags) {
      const srcM = tag.match(/(?:data-src|src)="([^"]+)"/i);
      const altM = tag.match(/alt="([^"]+)"/i);
      if (!srcM) continue;
      const src = srcM[1];
      const alt = (altM ? altM[1] : "").trim();
      if (src.includes("logo") || src.includes("icon") || src.includes(".svg") || src.includes("flag") || src.includes("cabinet")) continue;
      if (!/\.(jpg|jpeg|png|webp)/i.test(src)) continue;

      const idx = h.indexOf(src);
      const around = h.slice(Math.max(0, idx - 600), idx + 1500).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const carMatch = (alt + " " + around).match(/([A-Za-z-]{3,15}\s+[A-Za-z0-9-]{2,15}\s+20[12]\d|20[12]\d\s+[A-Za-z-]{3,15}\s+[A-Za-z0-9-]{2,15})/);
      if (!carMatch || !brandRegex.test(carMatch[1])) continue;

      const carName = carMatch[1].trim();
      const priceM = around.match(/\$\s?([\d\s,]{3,8})/);
      const id = "usa_" + carName.replace(/\s+/g, "_");
      if (sentLots.includes(id)) continue;

      const priceStr = priceM ? `$${priceM[1].trim()} (ціна на аукціоні США)` : "Відкриті торги (США)";
      const photoUrl = src.startsWith("http") ? src : usaBase + src;

      if (await publishPost({
        header: "🇺🇸 <b>АУКЦІОН АВТО США (COPART / IAAI)</b>",
        title: `${carName} — свіжий лот зі страхового аукціону США з реальними фото та перевіреною історією.`,
        priceStr,
        tags: "#Авто #Авто_США #Copart",
        url: usaBase + "/catalog",
        photoUrl
      })) {
        sentLots.push(id);
        console.log("✅ Опубліковано Авто США з фото:", carName, priceStr);
        break;
      }
    }
  } catch (e) { console.log("USA err:", e.message); }

  // 2. Конфіскат / Нерухомість України (СЕТАМ) + пошук реального фото в галереї лота
  try {
    const base = "https://setam." + "net.ua";
    for (let page = 1; page <= 5; page++) {
      const h = await (await fetch(`${base}/auctions?page=${page}`, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const links = [...new Set([...h.matchAll(/href="(\/auction\/\d+)"/gi)].map(m => m[1]))];
      let doneSetam = false;
      for (const path of links) {
        const url = base + path;
        const id = "setam_" + path;
        if (sentLots.includes(id)) continue;

        const lotHtml = await (await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
        const titleTag = lotHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const text = lotHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        const prices = [...text.matchAll(/([\d\s]{2,14}[.,]\d{2})\s*грн/gi)].map(m => parseFloat(m[1].replace(/\s+/g, "").replace(",", "."))).filter(n => n >= 500 && n <= MAX_PRICE_UAH);
        if (!titleTag || prices.length === 0) continue;

        const price = prices[0];
        const title = titleTag[1].split("- setam")[0].split("- СЕТАМ")[0].replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
        
        // Шукаємо реальне фото об'єкта на сторінці СЕТАМ (ігноруючи дизайн сайту)
        let photoUrl = null;
        const allImgs = [...lotHtml.matchAll(/(?:href|src|data-src)="([^"]+\.(?:jpg|jpeg|png))"/gi)].map(m => m[1]);
        for (const u of allImgs) {
          if (!u.includes("/design/") && !u.includes("logo") && !u.includes("icon") && !u.includes("banner")) {
            photoUrl = u.startsWith("http") ? u : base + u;
            break;
          }
        }

        const isAuto = /(автомобіл|легков|вантажн|volkswagen|toyota|renault|skoda|ford|bmw|audi|mercedes|opel|nissan|ваз)/i.test(title);
        if (await publishPost({
          header: "🇺🇦 <b>КОНФІСКАТ УКРАЇНА (СЕТАМ)</b>",
          title: title.slice(0, 320),
          priceStr: price.toLocaleString("uk-UA") + " грн",
          tags: (isAuto ? "#Авто " : "#Нерухомість_та_майно ") + "#Україна #СЕТАМ",
          url,
          photoUrl
        })) {
          sentLots.push(id);
          doneSetam = true;
          console.log("✅ Опубліковано СЕТАМ Україна:", price, "грн", photoUrl ? "(з фото!)" : "(текст)");
          break;
        }
      }
      if (doneSetam) break;
    }
  } catch (e) { console.log("SETAM err:", e.message); }

  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-1500), null, 2));
}
run();
