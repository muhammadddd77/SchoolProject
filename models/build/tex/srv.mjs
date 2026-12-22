import http from "http"; import fs from "fs"; import path from "path";
const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1"));
const type = { ".html": "text/html", ".js": "text/javascript", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
http.createServer((q, r) => {
  r.setHeader("Access-Control-Allow-Origin", "http://localhost:5502"); r.setHeader("Access-Control-Allow-Headers", "*");
  const n = path.basename(decodeURIComponent(q.url.split("?")[0])).replace(/[^\w.-]/g, "") || "tex.html";
  if (q.method === "POST") { const b = []; q.on("data", d => b.push(d)); q.on("end", () => { fs.writeFileSync(path.join(dir, n), Buffer.concat(b)); r.end("ok"); }); return; }
  if (q.method === "OPTIONS") return r.end();
  const f = path.join(dir, n); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader("Content-Type", type[path.extname(n)] || "application/octet-stream"); r.setHeader("Cache-Control", "no-store"); fs.createReadStream(f).pipe(r);
}).listen(5599, "127.0.0.1", () => console.log("ready"));
setTimeout(() => process.exit(0), 6 * 3600e3);
