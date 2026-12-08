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
  let totalPosted = 0;

  // 1. Авто США (w8shipping.ua/catalog — 131 фото авто на сторінці)
  try {
    const usaBase = "https://w8shipping." + "ua";
    const h = await (await fetch(usaBase + "/catalog", { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    const imgMatches = [...h.matchAll(/<img[^>]+>/gi)].map(m => m[0]);
    for (const tag of imgMatches) {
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
        title: `${carName} — свіже авто зі страхового аукціону США з реальними фотографіями та перевіркою по VIN.`,
        priceStr,
        tags: "#Авто #Авто_США #Copart",
        url: usaBase + "/catalog",
        photoUrl
      })) {
        sentLots.push(id);
        totalPosted++;
        console.log("✅ Опубліковано Авто США з ФОТО:", carName, priceStr);
        break;
      }
    }
  } catch (e) { console.log("USA err:", e.message); }

  // 2. Конфіскат України СЕТАМ (тільки лоти з реальними фото з /images/users/)
  try {
    const base = "https://setam." + "net.ua";
    const pages = [base + "/auctions/filters/category-1", base + "/auctions?page=2", base + "/auctions?page=3", base + "/auctions?page=4"];
    let doneSetam = false;
    for (const pageUrl of pages) {
      const h = await (await fetch(pageUrl, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const links = [...new Set([...h.matchAll(/href="(\/auction\/\d+)"/gi)].map(m => m[1]))];
      for (const path of links) {
        const url = base + path;
        const id = "setam_" + path;
        if (sentLots.includes(id)) continue;

        const lotHtml = await (await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
        const photoM = lotHtml.match(/["']((?:https:\/\/setam\.net\.ua)?\/images\/users\/[^"']+\.(?:jpg|jpeg|png))["']/i);
        if (!photoM) continue; // Беремо тільки лоти з реальним фото!

        const titleTag = lotHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const text = lotHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        const prices = [...text.matchAll(/([\d\s]{2,14}[.,]\d{2})\s*грн/gi)].map(m => parseFloat(m[1].replace(/\s+/g, "").replace(",", "."))).filter(n => n >= 500 && n <= MAX_PRICE_UAH);
        if (!titleTag || prices.length === 0) continue;

        const price = prices[0];
        const title = titleTag[1].split("- setam")[0].split("- СЕТАМ")[0].replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
        const photoUrl = photoM[1].startsWith("http") ? photoM[1] : base + photoM[1];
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
          totalPosted++;
          doneSetam = true;
          console.log("✅ Опубліковано СЕТАМ з ФОТО:", price, "грн");
          break;
        }
      }
      if (doneSetam) break;
    }
  } catch (e) { console.log("SETAM err:", e.message); }

  // 3. Третє джерело: Prozorro.Продажі (якщо треба доповнити стрічку)
  if (totalPosted < 2) {
    try {
      const pUrl = "https://prozorro." + "sale/auction/";
      const h = await (await fetch(pUrl, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const parts = h.split("грн");
      for (let i = 0; i < parts.length - 1; i++) {
        const clean = parts[i].slice(-2000).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        const nums = clean.slice(-35).replace(/\s+/g, "").replace(",", ".").match(/\d+(\.\d+)?/g);
        const price = nums ? parseFloat(nums[nums.length - 1]) : 0;
        const id = "prz_" + clean.slice(-45) + "_" + price;
        if (price >= 1000 && price <= MAX_PRICE_UAH && !sentLots.includes(id)) {
          if (await publishPost({
            header: "🇺🇦 <b>ДЕРЖАВНИЙ АУКЦІОН (ПРОЗОРРО)</b>",
            title: clean.slice(-260),
            priceStr: price.toLocaleString("uk-UA") + " грн",
            tags: "#Україна #ПрозорроПродажі",
            url: pUrl,
            photoUrl: null
          })) {
            sentLots.push(id);
            console.log("✅ Опубліковано Prozorro:", price, "грн");
            break;
          }
        }
      }
    } catch {}
  }

  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-1500), null, 2));
}
run();
