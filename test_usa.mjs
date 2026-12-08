process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
for (const u of ["https://carfast." + "express/auction", "https://columbauto." + "com.ua/catalog", "https://autofreedom." + "biz/catalog"]) {
  try {
    const t = await (await fetch(u, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    console.log(u, "=> Довжина:", t.length);
  } catch (e) { console.log(u, "=> Помилка:", e.message); }
}
