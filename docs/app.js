// Shared setup for all pages: Firebase init, anonymous sign-in, small DOM helpers.
import config from "./firebase-config.js";
import {
  initializeApp, getAuth, signInAnonymously, onAuthStateChanged, connectAuthEmulator,
  getDatabase, connectDatabaseEmulator,
} from "./vendor/lib.js";

export const $ = (id) => document.getElementById(id);

export function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

export function toast(msg) {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2600);
}

export function hhmm(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

export const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};

export const CODE_RE = /^[A-Z0-9]{5}$/;
export function roomFromUrl() {
  const r = (new URLSearchParams(location.search).get("r") || "").toUpperCase().trim();
  return CODE_RE.test(r) ? r : null;
}

export function siteUrl(page) {
  return new URL(page, location.href).href.split("#")[0].split("?")[0];
}

export function notice(parts) {
  const n = $("notice");
  if (!n) return;
  if (!parts) { n.hidden = true; return; }
  n.hidden = false;
  n.textContent = "";
  for (const p of parts) n.append(typeof p === "string" ? p : p);
}
export const strong = (t) => el("strong", t);

export function isConfigured() {
  return !!(config.apiKey && config.projectId && config.databaseURL);
}

// Resolves { db, uid } once signed in anonymously. Players never see a login.
export async function connect() {
  if (!isConfigured()) {
    notice([strong("网站还没设置好。"), " 主持人需要先把 Firebase 设置填进 firebase-config.js，详见 repo 里的说明。"]);
    throw new Error("not configured");
  }
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getDatabase(app);
  if (String(config.projectId).startsWith("demo-")) {
    // local testing against the Firebase emulators
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectDatabaseEmulator(db, "127.0.0.1", 9000);
  }
  const user = await new Promise((resolve, reject) => {
    const stop = onAuthStateChanged(auth, (u) => {
      if (u) { stop(); resolve(u); }
    });
    signInAnonymously(auth).catch((e) => { stop(); reject(e); });
  });
  return { db, uid: user.uid };
}

export function connectError(e) {
  if (e && e.message === "not configured") return;
  console.error(e);
  const code = (e && e.code) || "";
  if (code.includes("operation-not-allowed") || code.includes("admin-restricted")) {
    notice([strong("还没开启匿名登录。"), " 请在 Firebase 控制台的 Authentication → 登录方法里启用「匿名」。"]);
  } else {
    notice([strong("连不上服务器。"), " 请检查网络后刷新页面。"]);
  }
}
