process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
const h1 = await (await fetch("https://autofreedom." + "biz/catalog", { headers: { "User-Agent": "Mozilla/5.0" } })).text();
const h2 = await (await fetch("https://setam." + "net.ua/auctions", { headers: { "User-Agent": "Mozilla/5.0" } })).text();
console.log("USA посилання:", [...new Set([...h1.matchAll(/href="([^"]*(?:lot|car|auto|catalog\/)[^"]+)"/gi)].map(m => m[1]))].slice(0, 6));
console.log("SETAM посилання:", [...new Set([...h2.matchAll(/href="([^"]*auction[^"]*)"/gi)].map(m => m[1]))].slice(0, 6));
