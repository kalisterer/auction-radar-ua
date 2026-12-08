process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
const usa = await (await fetch("https://autofreedom." + "biz/llms.txt")).text();
const setam = await (await fetch("https://setam." + "net.ua/auction/604552")).text();
console.log("USA llms:\n", usa.slice(0, 400));
console.log("SETAM title:", setam.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
console.log("SETAM ціна фрагмент:", setam.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").match(/.{0,30}грн.{0,30}/i)?.[0]);
