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
        if (buf.byteLength > 3000) {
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
  // 1. Авто США
  try {
    const usaBase = "https://autofreedom." + "biz";
    const h = await (await fetch(usaBase + "/catalog", { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    const imgs = [...h.matchAll(/<img[^>]+alt="([^"]{6,80})"[^>]+src="([^"]+)"/gi)];
    for (const m of imgs) {
      const alt = m[1].trim();
      const src = m[2];
      if (!/(201|202|ford|bmw|audi|toyota|volkswagen|honda|nissan|mazda|jeep|dodge|hyundai|kia|lexus|mercedes|tesla|subaru|chevrolet)/i.test(alt)) continue;
      if (src.includes("logo") || src.includes("icon") || src.includes(".svg")) continue;
      const id = "usa_" + alt;
      if (sentLots.includes(id)) continue;
      const photoUrl = src.startsWith("http") ? src : usaBase + src;
      if (await publishPost({
        header: "🇺🇸 <b>АУКЦІОН АВТО США (COPART / IAAI)</b>",
        title: alt + " — свіжий лот зі страхового аукціону США з перевіреною історією та фото.",
        priceStr: "Відкриті торги (США)",
        tags: "#Авто #Авто_США #Copart",
        url: usaBase + "/catalog",
        photoUrl
      })) {
        sentLots.push(id);
        console.log("✅ Опубліковано Авто США:", alt);
        break;
      }
    }
  } catch (e) { console.log("USA err:", e.message); }

  // 2. Конфіскат України СЕТАМ
  try {
    const base = "https://setam." + "net.ua";
    const h = await (await fetch(base + "/auctions?page=4", { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    const links = [...new Set([...h.matchAll(/href="(\/auction\/\d+)"/gi)].map(m => m[1]))];
    for (const path of links) {
      const url = base + path;
      const id = "setam_" + path;
      if (sentLots.includes(id)) continue;
      const lotHtml = await (await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const titleTag = lotHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const text = lotHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const priceM = text.match(/Стартова ціна[^\d]{1,35}([\d\s]{2,14}[.,]\d{2})\s*грн/i);
      if (!titleTag || !priceM) continue;
      const price = parseFloat(priceM[1].replace(/\s+/g, "").replace(",", "."));
      if (price < 500 || price > MAX_PRICE_UAH) continue;

      const title = titleTag[1].split("- setam")[0].split("- СЕТАМ")[0].replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
      const upM = lotHtml.match(/(\/upload\/[^"']+\.(?:jpg|jpeg|png))/i);
      const photoUrl = upM ? base + upM[1] : null;

      if (await publishPost({
        header: "🇺🇦 <b>КОНФІСКАТ УКРАЇНА (СЕТАМ)</b>",
        title: title.slice(0, 320),
        priceStr: price.toLocaleString("uk-UA") + " грн",
        tags: "#Україна #СЕТАМ",
        url,
        photoUrl
      })) {
        sentLots.push(id);
        console.log("✅ Опубліковано СЕТАМ Україна:", price, "грн");
        break;
      }
    }
  } catch (e) { console.log("SETAM err:", e.message); }

  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-1500), null, 2));
}
run();
