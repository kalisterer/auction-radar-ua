process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
for (const q of ["квартира", "будинок", "ділянка"]) {
  const u = "https://setam." + "net.ua/auctions/filters/search-" + encodeURIComponent(q);
  const h = await (await fetch(u)).text();
  const links = [...new Set([...h.matchAll(/href="(\/auction\/\d+)"/gi)].map(m => m[1]))];
  console.log("Пошук СЕТАМ [" + q + "]: знайдено лотів =", links.length);
}
