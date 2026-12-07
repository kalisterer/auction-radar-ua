const res = await fetch("https://prozorro." + "sale/auction/", {
  headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
});
const html = await res.text();
const parts = html.split("грн");
console.log("Знайдено згадок цін (грн):", parts.length - 1);
for (let i = 0; i < Math.min(5, parts.length - 1); i++) {
  const clean = parts[i].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(-150);
  console.log(`🏷 Лот ${i + 1}: ...${clean} грн`);
}
