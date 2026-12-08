process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
const setam = await (await fetch("https://setam." + "net.ua/auctions/filters/category-1", { headers: { "User-Agent": "Mozilla/5.0" } })).text();
const autoLink = setam.match(/href="(\/auction\/\d+)"/i)?.[1];
const autoPage = autoLink ? await (await fetch("https://setam." + "net.ua" + autoLink)).text() : "";
console.log("СЕТАМ Авто лот:", autoLink, "| Всі картинки на сторінці:", [...autoPage.matchAll(/["']([^"']+\.(?:jpg|jpeg|png))["']/gi)].map(m => m[1]).filter(u => !u.includes("/design/")).slice(0, 5));

for (const u of ["https://carfast." + "express/auction", "https://taurus-car." + "com.ua/catalog", "https://w8shipping." + "ua/catalog"]) {
  try {
    const t = await (await fetch(u, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    console.log(u, "=> Довжина:", t.length, "| Фото авто:", (t.match(/\.(jpg|jpeg|webp)/gi) || []).length);
  } catch (e) { console.log(u, "=>", e.message); }
}
