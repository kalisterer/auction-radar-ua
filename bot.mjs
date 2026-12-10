import fs from "fs";
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const BOT_TOKEN = process.env.BOT_TOKEN || "8934221612:AAHAN1AH-tNFTSva-c2epken7Ao3tGzfkd8";
const TARGET_CHAT = process.env.TARGET_CHAT || "@auction_radar_ua";
const THREADS_TOKEN = process.env.THREADS_TOKEN || "";
const THREADS_USER_ID = process.env.THREADS_USER_ID || "";
const MAX_PRICE_UAH = 5000000;

const DB_FILE = "sent.json";
let sentLots = [];
try { if (fs.existsSync(DB_FILE)) sentLots = JSON.parse(fs.readFileSync(DB_FILE, "utf8")); } catch {}

const LIFEHACKS = [
  "<b>Лайфхак №1 (Правило 3-го раунду):</b> На держторгах не світи максимальну ціну в 1-му раунді — вирішальну ставку роби на останніх 30 секундах фінального раунду.",
  "<b>Лайфхак №2 (Повернення застави):</b> Гарантійний внесок (5–10%) не згорає при програші — майданчик повертає його на рахунок протягом 3 банківських днів.",
  "<b>Лайфхак №3 (Перевірка VIN США):</b> Завжди перевіряй VIN-код, щоб побачити історію торгів — іноді перекупи виставляють авто вдруге після косметичного марафету.",
  "<b>Лайфхак №4 (Огляд вживу):</b> У кожному лоті СЕТАМ є телефон зберігача. Ти маєш законне право домовитись і оглянути авто чи квартиру до початку торгів.",
  "<b>Лайфхак №5 (Зняття арештів):</b> Після виграшу лота на СЕТАМ усі попередні арешти виконавчої служби знімаються автоматично на підставі акта про торги."
];

function cleanText(t) {
  return t.replace(/&quot;/g, '"').replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
}

function getExactPrice(text, label) {
  const m = text.match(new RegExp(label + "[^\\d]{1,25}([\\d\\s]{2,15}[.,]\\d{2})\\s*грн", "i"));
  return m ? parseFloat(m.at(1).replace(/\s+/g, "").replace(",", ".")) : 0;
}

async function getMarketPrice(carName) {
  try {
    const yMatch = carName.match(/(20[12]\d)/);
    const y = yMatch ? yMatch.at(0) : null;
    const w = carName.replace(/20[12]\d/, "").trim().toLowerCase().split(/\s+/);
    if (!y || w.length < 2) return 0;
    const u = "https://auto." + "https://ria.com" + y + "&year_lte=" + y + "&keyword=" + encodeURIComponent(w.at(0) + " " + w.at(1));
    const res = await fetch(u, { signal: AbortSignal.timeout(4000), headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return 0;
    const html = await res.text();
    const list = [];
    for (const m of html.matchAll(/data-main-price="(\d{4,6})"/g)) {
      const p = parseInt(m.at(1), 10);
      if (p >= 2500 && p <= 90000) list.push(p);
    }
    if (list.length < 3) return 0;
    list.sort((a, b) => a - b);
    return list.at(Math.floor(list.length / 2));
  } catch { return 0; }
}
async function sendToThreads(post) {
  if (!THREADS_TOKEN || !THREADS_USER_ID) return;
  try {
    const txt = `🔥 Свіжий лот на торгах:\n\n${post.summary.replace(/<[^>]+>/g, "").slice(0, 220)}\n\n${post.plainFin}\n\n👉 Більше лотів та калькулятор розмитнення в Telegram: t.me/auction_radar_ua`;
    const api = "https://graph." + "threads.net/v1.0/" + THREADS_USER_ID;
    const body = post.photoUrl ? { media_type: "IMAGE", image_url: post.photoUrl, text: txt.slice(0, 490), access_token: THREADS_TOKEN } : { media_type: "TEXT", text: txt.slice(0, 490), access_token: THREADS_TOKEN };
    const r1 = await (await fetch(`${api}/threads`, { method: "POST", signal: AbortSignal.timeout(5000), headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
    if (!r1.id) return;
    await new Promise(r => setTimeout(r, 3500));
    await fetch(`${api}/threads_publish`, { method: "POST", signal: AbortSignal.timeout(5000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ creation_id: r1.id, access_token: THREADS_TOKEN }) });
    console.log("🧵 Опубліковано в Threads!");
  } catch {}
}

async function publishPost(post) {
  const baseUrl = "https://api." + "telegram.org/bot" + BOT_TOKEN;
  const botUrl = "https://t." + "me/auction_radar_ua_bot";
  const time = new Date().toLocaleTimeString("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit" });
  const hack = LIFEHACKS.at(Math.floor(Math.random() * LIFEHACKS.length));

  const caption =
    `${post.header}  <code>${time}</code>\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `▪️ <b>ОБ'ЄКТ ТОРГІВ:</b>\n${post.summary}\n\n` +
    `${post.finBlock}\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `<blockquote>💡 ${hack}</blockquote>\n\n` +
    `💬 <i>Обговорення лота в коментарях 👇</i>\n` +
    `${post.tags} #Аукціони`;

  const kb = {
    inline_keyboard: [
      [{ text: "🔨 Відкрити офіційний лот та фото", url: post.url }],
      [{ text: "🧮 Калькулятор США", url: botUrl + "?start=calc" }, { text: "🔍 Перевірити авто / майно", url: botUrl }]
    ]
  };

  if (post.photoUrl) {
    try {
      const r = await fetch(post.photoUrl, { signal: AbortSignal.timeout(5000), headers: { "User-Agent": "Mozilla/5.0" } });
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
          const res = await (await fetch(`${baseUrl}/sendPhoto`, { method: "POST", signal: AbortSignal.timeout(8000), body: fd })).json();
          if (res.ok) { await sendToThreads(post); return true; }
        }
      }
    } catch {}
  }

  const m = await (await fetch(`${baseUrl}/sendMessage`, {
    method: "POST", signal: AbortSignal.timeout(6000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: TARGET_CHAT, text: caption, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: kb })
  })).json();
  if (m.ok) await sendToThreads(post);
  return m.ok;
}
async function parseUsa(state) {
  try {
    const usaBase = "https://w8shipping." + "ua";
    for (let p = 1; p <= 15 && state.posted < 2; p++) {
      const link = p === 1 ? `${usaBase}/catalog` : `${usaBase}/catalog?page=${p}`;
      const h = await (await fetch(link, { signal: AbortSignal.timeout(5000), headers: { "User-Agent": "Mozilla/5.0" } })).text();
      for (const m of h.matchAll(/<img[^>]+>/gi)) {
        if (state.posted >= 2) break;
        const tag = m.at(0);
        const srcM = tag.match(/(?:data-src|src)="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i);
        const src = srcM ? srcM.at(1) : null;
        if (!src || src.includes("logo") || src.includes("icon") || src.includes("banner")) continue;
        const altM = tag.match(/alt="([^"]+)"/i);
        const alt = altM ? altM.at(1) : "";
        const idx = h.indexOf(src);
        const around = h.slice(Math.max(0, idx - 500), idx + 1200).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        const carM = (alt + " " + around).match(/(20[12]\d\s+[A-Za-z-]{3,15}\s+[A-Za-z0-9-]{2,15}|[A-Za-z-]{3,15}\s+[A-Za-z0-9-]{2,15}\s+20[12]\d)/);
        const carName = carM ? carM.at(1).trim() : null;
        if (!carName) continue;

        const id = "w8_" + carName.replace(/\s+/g, "_");
        if (sentLots.includes(id)) continue;

        const usdM = around.match(/\$\s?([\d\s,]{3,8})/);
        const usd = usdM ? parseInt(usdM.at(1).replace(/[^\d]/g, ""), 10) : 0;
        const market = await getMarketPrice(carName);
        let finBlock = `💵 <b>СТАВКА В США:</b>  <code>${usd ? "$" + usd.toLocaleString("en-US") : "Активні торги"}</code>`;
        if (usd >= 800) {
          const totalNoRep = usd + Math.round(usd * 0.44 + 2450);
          finBlock += `\n🏁 <b>В УКРАЇНІ (БЕЗ РЕМОНТУ):</b>  <code>~$${totalNoRep.toLocaleString("en-US")}</code>`;
          if (market > totalNoRep) finBlock += `\n🇺🇦 <b>РИНОК AUTO.RIA:</b>  <code>~$${market.toLocaleString("en-US")}</code>\n💰 <b>ЗАПАС НА РЕМОНТ/ВИГОДУ:</b>  <code>~$${(market - totalNoRep).toLocaleString("en-US")}</code>`;
        } else if (market) {
          finBlock += `\n🇺🇦 <b>РИНОК AUTO.RIA:</b>  <code>~$${market.toLocaleString("en-US")}</code>`;
        }

        const photoUrl = src.startsWith("http") ? src : usaBase + src;
        if (await publishPost({
          header: "🇺🇸 <b>АУКЦІОН АВТО США (COPART / IAAI)</b>",
          summary: `Автомобіль: <b>${carName}</b>. Реалізація зі страхового майданчика США з відкритою історією та фотофіксацією стану.`,
          finBlock, plainFin: finBlock.replace(/<[^>]+>/g, ""),
          tags: "#Авто #Авто_США #Copart", url: link, photoUrl
        })) {
          sentLots.push(id); state.posted++;
          console.log(`✅ [${state.posted}] США:`, carName);
        }
      }
    }
  } catch (e) { console.log("USA err:", e.message); }
}
async function run() {
  console.log("🚀 Старт перевірки лотів...");
  const state = { posted: 0 };
  await parseUsa(state);

  try {
    const base = "https://setam." + "net.ua";
    for (let p = 1; p <= 4 && state.posted < 4; p++) {
      const queries = ["квартира", "будинок", "ділянка", "автомобіль"]; const q = queries[(p - 1) % queries.length]; const u = `${base}/auctions/filters/search-${encodeURIComponent(q)}?page=${Math.ceil(p / 4)}`;
      const h = await (await fetch(u, { signal: AbortSignal.timeout(5000), headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const seen = new Set();
      for (const m of h.matchAll(/href="(\/auction\/\d+)"/gi)) seen.add(m.at(1));
      for (const path of seen) {
        if (state.posted >= 4) break;
        const id = "setam_" + path;
        if (sentLots.includes(id)) continue;
        const lotHtml = await (await fetch(base + path, { signal: AbortSignal.timeout(5000), headers: { "User-Agent": "Mozilla/5.0" } })).text();
        const photoM = lotHtml.match(/["']((?:https:\/\/setam\.net\.ua)?\/images\/users\/[^"']+\.(?:jpg|jpeg|png))["']/i);
        const allowNoPhoto = p >= 2;

        const text = lotHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        const start = getExactPrice(text, "Стартова ціна");
        if (start < 500 || start > MAX_PRICE_UAH) continue;

        const dep = getExactPrice(text, "Гарантійний внесок");
        const dateM = text.match(/Дата проведення аукціону[:\s]+(\d{1,2}\s+[а-яіїєґ]+\s+202\d)/i);
        const dateStr = dateM ? dateM.at(1) : "Реєстрація учасників";
        const titleM = lotHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const rawTitle = titleM ? titleM.at(1).split("- setam").at(0).split("- СЕТАМ").at(0) : "";
        const title = cleanText(rawTitle).slice(0, 180);
        if (!photoM && !allowNoPhoto) continue; const photoUrl = photoM ? (photoM.at(1).startsWith("http") ? photoM.at(1) : base + photoM.at(1)) : null;
        const finBlock = `💵 <b>СТАРТОВА ЦІНА:</b>  <code>${start.toLocaleString("uk-UA")} грн</code>\n🔐 <b>ГАРАНТІЙНИЙ ВНЕСОК:</b>  <code>${dep ? dep.toLocaleString("uk-UA") + " грн" : "5%"}</code>\n📅 <b>ДАТА АУКЦІОНУ:</b>  <code>${dateStr}</code>`;

        if (await publishPost({
          header: "🇺🇦 <b>КОНФІСКАТ УКРАЇНА (СЕТАМ)</b>",
          summary: `${title}. Офіційний електронний аукціон із можливістю попереднього огляду об'єкта.`,
          finBlock, plainFin: finBlock.replace(/<[^>]+>/g, ""),
          tags: (/(квартир|будинок|будівл|приміщен|гараж|земельн|ділянк|нежитлов)/i.test(title) ? "#Нерухомість " : "#Авто_та_майно ") + "#Україна #СЕТАМ", url: base + path, photoUrl
        })) {
          sentLots.push(id); state.posted++;
          console.log(`✅ [${state.posted}] СЕТАМ:`, start, "грн");
        }
      }
    }
  } catch (e) { console.log("SETAM err:", e.message); }

  console.log(`🎯 Готово! Опубліковано: ${state.posted}`);
  fs.writeFileSync(DB_FILE, JSON.stringify(sentLots.slice(-250), null, 2));
}
run();





