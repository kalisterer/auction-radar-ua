process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
const h = await (await fetch("https://setam." + "net.ua/auctions?price_to=1000000")).text();
const first = h.match(/href="(\/auction\/\d+)"/i)?.[1];
const lot = await (await fetch("https://setam." + "net.ua" + first)).text();
console.log("Лот:", first, "| Title:", lot.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
console.log("Картинки:", [...lot.matchAll(/<img[^>]+src="([^"]+)"/gi)].map(m => m[1]).slice(0, 6));
console.log("Ціна текст:", lot.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").match(/Стартова ціна.{0,40}/i)?.[0]);
