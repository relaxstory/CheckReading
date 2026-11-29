// 劇本殺閱讀鈴：區網版（不需登入、不需安裝套件）
// 用法：node server.js        （可用 PORT=8080、HOST_PIN=1234 指定）
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");

const PORT = Number(process.env.PORT) || 3000;
const HOST_PIN = (process.env.HOST_PIN || String(crypto.randomInt(1000, 10000))).trim();
const DATA_FILE = path.join(__dirname, "state.json");
const PUBLIC = path.join(__dirname, "public");

// ---- state ----
let state = { act: 1, title: "", players: {} }; // players[id] = { name, readAct, readAt, joinedAt }
try {
  const saved = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  if (saved && typeof saved.act === "number" && saved.players) state = saved;
} catch (e) { /* first run */ }

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.writeFile(DATA_FILE, JSON.stringify(state), () => {});
  }, 300);
}

// ---- live connections (Server-Sent Events) ----
const clients = new Set(); // { res, role, id }

function onlineIds() {
  const s = new Set();
  for (const c of clients) if (c.role === "player" && c.id) s.add(c.id);
  return s;
}

function snapshot() {
  const online = onlineIds();
  const players = Object.entries(state.players).map(([id, p]) => ({
    id, name: p.name, readAct: p.readAct, readAt: p.readAt, joinedAt: p.joinedAt, online: online.has(id),
  }));
  return { act: state.act, title: state.title, players };
}

let broadcastQueued = false;
function broadcast() {
  if (broadcastQueued) return;
  broadcastQueued = true;
  setImmediate(() => {
    broadcastQueued = false;
    const msg = "data: " + JSON.stringify(snapshot()) + "\n\n";
    for (const c of clients) c.res.write(msg);
  });
}

// keep connections alive through proxies / phone sleep
setInterval(() => { for (const c of clients) c.res.write(": ping\n\n"); }, 20000);

// ---- helpers ----
const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
function cleanName(s) { return String(s || "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 20); }
function cleanTitle(s) { return String(s || "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 30); }

function readBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (d) => { body += d; if (body.length > 10000) req.destroy(); });
    req.on("end", () => { try { resolve(JSON.parse(body || "{}")); } catch (e) { resolve({}); } });
  });
}

function send(res, code, obj) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(obj));
}

function pinOk(pin) {
  const a = Buffer.from(String(pin || ""));
  const b = Buffer.from(HOST_PIN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8" };
function serveFile(res, file) {
  fs.readFile(path.join(PUBLIC, file), (err, buf) => {
    if (err) { res.writeHead(404); res.end("Not found"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(buf);
  });
}

// ---- routes ----
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const p = url.pathname;

  if (req.method === "GET") {
    if (p === "/" || p === "/index.html") return serveFile(res, "player.html");
    if (p === "/host") return serveFile(res, "host.html");
    if (p === "/style.css") return serveFile(res, "style.css");
    if (p === "/api/info") return send(res, 200, { urls: lanUrls() });
    if (p === "/events") {
      const role = url.searchParams.get("role") === "host" ? "host" : "player";
      if (role === "host" && !pinOk(url.searchParams.get("pin"))) return send(res, 403, { error: "pin" });
      const id = url.searchParams.get("id");
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive", "X-Accel-Buffering": "no" });
      res.write("retry: 2000\n\n");
      const client = { res, role, id: ID_RE.test(id || "") ? id : null };
      clients.add(client);
      res.write("data: " + JSON.stringify(snapshot()) + "\n\n");
      broadcast(); // online status changed
      req.on("close", () => { clients.delete(client); broadcast(); });
      return;
    }
    res.writeHead(404); return res.end("Not found");
  }

  if (req.method === "POST") {
    const b = await readBody(req);

    if (p === "/api/join") {
      if (!ID_RE.test(b.id || "")) return send(res, 400, { error: "id" });
      const name = cleanName(b.name);
      if (!name) return send(res, 400, { error: "name" });
      const cur = state.players[b.id];
      if (cur) cur.name = name;
      else {
        if (Object.keys(state.players).length >= 50) return send(res, 400, { error: "full" });
        state.players[b.id] = { name, readAct: 0, readAt: 0, joinedAt: Date.now() };
      }
      save(); broadcast(); return send(res, 200, { ok: true });
    }

    if (p === "/api/read") {
      const pl = state.players[b.id];
      if (!pl) return send(res, 404, { error: "join" });
      if (b.read) { pl.readAct = state.act; pl.readAt = Date.now(); }
      else { pl.readAct = 0; pl.readAt = 0; }
      save(); broadcast(); return send(res, 200, { ok: true });
    }

    if (p === "/api/reset") {
      if (!pinOk(b.pin)) return send(res, 403, { error: "pin" });
      state.act += 1;
      state.title = cleanTitle(b.title);
      save(); broadcast(); return send(res, 200, { ok: true, act: state.act });
    }

    if (p === "/api/remove") {
      if (!pinOk(b.pin)) return send(res, 403, { error: "pin" });
      delete state.players[b.id];
      save(); broadcast(); return send(res, 200, { ok: true });
    }

    if (p === "/api/newgame") {
      if (!pinOk(b.pin)) return send(res, 403, { error: "pin" });
      state = { act: 1, title: cleanTitle(b.title), players: {} };
      save(); broadcast(); return send(res, 200, { ok: true });
    }

    if (p === "/api/checkpin") return send(res, pinOk(b.pin) ? 200 : 403, { ok: pinOk(b.pin) });
  }

  res.writeHead(404); res.end("Not found");
});

function lanUrls() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === "IPv4" && !a.internal) out.push("http://" + a.address + ":" + PORT);
    }
  }
  return out;
}

server.listen(PORT, "0.0.0.0", () => {
  const urls = lanUrls();
  console.log("\n  劇本殺閱讀鈴 已啟動\n");
  console.log("  玩家請用手機打開（要連同一個 Wi-Fi）：");
  (urls.length ? urls : ["http://localhost:" + PORT]).forEach((u) => console.log("    " + u));
  console.log("\n  主持人頁面：");
  console.log("    http://localhost:" + PORT + "/host");
  console.log("\n  主持人 PIN 碼： " + HOST_PIN + "\n");
  console.log("  按 Ctrl+C 結束。\n");
});
