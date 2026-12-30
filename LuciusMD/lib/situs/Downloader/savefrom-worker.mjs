// Worker savefrom.co.id (dari savefrom.js). Dijalankan OLEH savefrom.js (pembungkus) sebagai proses terpisah dengan --permission (tanpa akses file) dan env kosong,
// karena skrip ini menjalankan JavaScript dari situs luar lewat vm (vm BUKAN sandbox). Jangan dijalankan langsung dari proses utama bot.
import crypto from "node:crypto";
import vm from "node:vm";

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
const ORIGIN = "https://savefrom.co.id";
const FETCH_TIMEOUT_MS = 25000;
const VIDEO_EXTS = ["mp4", "webm", "avi", "mov", "mkv", "flv", "wmv"];
const AUDIO_EXTS = ["mp3", "opus", "m4a", "aac", "ogg", "wav", "flac"];

function fetchTimed(url, opts = {}, ms = FETCH_TIMEOUT_MS) {
  return fetch(url, { ...opts, signal: opts.signal ?? AbortSignal.timeout(ms) });
}

async function getSessionConfig() {
  const pageRes = await fetchTimed(`${ORIGIN}/`, {
    headers: { "user-agent": USER_AGENT, "accept-language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7" }
  });
  if (!pageRes.ok) {
    throw Object.assign(new Error(`SaveFrom page HTTP ${pageRes.status}`), { code: pageRes.status });
  }
  const html = await pageRes.text();
  const apiMatch = html.match(/API_URL:\s*["']([^"']+)["']/);
  const apiUrl = apiMatch ? apiMatch[1].replace(/\/$/, "") : "https://api-wh.savefrom.co.id";

  const appMatch = html.match(/<script[^>]*src="([^"]*\/js\/app\.js[^"]*)"/);
  if (!appMatch) {
    throw Object.assign(new Error("app.js tidak ditemukan di HTML"), { code: 500 });
  }
  const appUrl = appMatch[1].startsWith("http") ? appMatch[1] : `${ORIGIN}${appMatch[1]}`;
  const appRes = await fetchTimed(appUrl, { headers: { "user-agent": USER_AGENT, referer: `${ORIGIN}/` } });
  if (!appRes.ok) {
    throw Object.assign(new Error(`app.js HTTP ${appRes.status}`), { code: appRes.status });
  }
  const appJs = await appRes.text();

  const idMatch = appJs.match(/(\d+):"link\.chunk"/);
  if (!idMatch) {
    throw Object.assign(new Error("Chunk link.chunk tidak ditemukan di app.js"), { code: 500 });
  }
  const chunkId = idMatch[1];
  const hashMatch = appJs.match(new RegExp(`\\b${chunkId}:"([a-f0-9]{8,})"`));
  if (!hashMatch) {
    throw Object.assign(new Error(`Hash chunk ${chunkId} tidak ditemukan di app.js`), { code: 500 });
  }
  const chunkUrl = `${ORIGIN}/js/link.chunk.js?ch=${hashMatch[1]}.js`;
  const chunkRes = await fetchTimed(chunkUrl, { headers: { "user-agent": USER_AGENT, referer: `${ORIGIN}/` } });
  if (!chunkRes.ok) {
    throw Object.assign(new Error(`link.chunk.js HTTP ${chunkRes.status}`), { code: chunkRes.status });
  }
  const chunkCode = await chunkRes.text();

  const chunks = [];
  const ctx = vm.createContext({
    location: { hostname: "savefrom.co.id", protocol: "https:", origin: ORIGIN, href: `${ORIGIN}/` },
    navigator: { userAgent: USER_AGENT, webdriver: false },
    document: { createElement: () => ({}) },
    crypto: crypto.webcrypto,
    fetch: (url, opts) => {
      const full = String(url).startsWith("/") ? `${ORIGIN}${url}` : url;
      return fetchTimed(full, {
        ...opts,
        headers: { ...(opts?.headers || {}), "user-agent": USER_AGENT, referer: `${ORIGIN}/` }
      });
    },
    AbortController,
    Headers,
    Request,
    Response,
    TextEncoder,
    TextDecoder,
    atob,
    btoa,
    Uint8Array,
    ArrayBuffer,
    URL,
    URLSearchParams,
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    console,
    webpackChunk: { push: (c) => chunks.push(c) }
  });
  ctx.self = ctx;
  ctx.window = ctx;
  ctx.top = ctx;
  ctx.global = ctx;
  ctx.globalThis = ctx;

  vm.runInContext(chunkCode, ctx);
  const modules = Object.assign({}, ...chunks.map((c) => c[1]));
  const cache = {};
  const req = (id) => {
    if (cache[id]) return cache[id].exports;
    const m = (cache[id] = { exports: {} });
    modules[id](m, m.exports, req);
    return m.exports;
  };
  req.r = (e) => Object.defineProperty(e, "__esModule", { value: true });
  req.d = (e, d) => {
    for (const k in d) Object.defineProperty(e, k, { enumerable: true, get: d[k] });
  };

  const modMatch = appJs.match(new RegExp(`\\.e\\(${chunkId}\\)\\.then\\([^,]+,(\\d+)\\)`));
  let signFn = null;
  const candidateIds = modMatch ? [modMatch[1], ...Object.keys(modules).filter((k) => k !== modMatch[1])] : Object.keys(modules);
  for (const id of candidateIds) {
    try {
      const exported = req(id);
      const val = exported && "default" in exported ? await exported.default : exported;
      if (typeof val === "function") {
        signFn = val;
        break;
      }
    } catch {}
  }
  if (typeof signFn !== "function") {
    throw Object.assign(new Error("Signer function gagal diinisialisasi"), { code: 500 });
  }

  return { apiUrl, signFn };
}

function parseQualityNum(q) {
  if (!q) return 0;
  if (typeof q === "number") return q;
  const n = parseInt(String(q), 10);
  if (!Number.isNaN(n)) return n;
  const m = String(q).toLowerCase().match(/(\d{3,4})p/);
  return m ? parseInt(m[1], 10) : 0;
}

function formatPriority(entry) {
  const t = String(entry?.type || entry?.ext || entry?.name || "").toLowerCase();
  if (!entry?.no_audio) {
    const vIdx = VIDEO_EXTS.findIndex((e) => t.includes(e));
    if (vIdx !== -1) return vIdx;
  }
  const aIdx = AUDIO_EXTS.findIndex((e) => t.includes(e));
  if (aIdx !== -1) return 100 + aIdx;
  if (entry?.no_audio) {
    const vIdx = VIDEO_EXTS.findIndex((e) => t.includes(e));
    if (vIdx !== -1) return 200 + vIdx;
  }
  return 999;
}

function collectRawFormats(item) {
  const list = Array.isArray(item?.url) ? [...item.url] : [];
  if (item?.hd?.url) {
    list.push({ name: item.hd.name || "MP4", ext: item.hd.ext || "mp4", quality: item.hd.quality || "HD", subname: "HD", ...item.hd });
  }
  if (item?.sd?.url) {
    list.push({ name: item.sd.name || "MP4", ext: item.sd.ext || "mp4", quality: item.sd.quality || "SD", subname: "SD", ...item.sd });
  }
  const seen = new Set();
  const deduped = list.filter((u) => {
    if (!u || typeof u.url !== "string" || !u.url.length) return false;
    const key = [u.type || "", u.no_audio ? "1" : "0", u.ext || "", u.quality || "", u.name || "", u.subname || ""].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return deduped.sort((a, b) => {
    const pa = formatPriority(a);
    const pb = formatPriority(b);
    if (pa !== pb) return pa - pb;
    const qa = a.qualityNumber ?? parseQualityNum(a.quality || a.subname);
    const qb = b.qualityNumber ?? parseQualityNum(b.quality || b.subname);
    return qb - qa;
  });
}

async function resolveDirectUrl(rawUrl) {
  let cur = rawUrl;
  let cookie = "";
  for (let i = 0; i < 6; i++) {
    const res = await fetchTimed(cur, {
      method: "GET",
      redirect: "manual",
      headers: {
        "user-agent": USER_AGENT,
        referer: `${ORIGIN}/`,
        ...(cookie ? { cookie } : {})
      }
    });
    const setCookies = [...res.headers].filter(([k]) => k.toLowerCase() === "set-cookie").map(([, v]) => v.split(";")[0]);
    if (setCookies.length) cookie = setCookies.join("; ");
    const loc = res.headers.get("location");
    await res.body?.cancel();
    if (!loc || res.status < 300 || res.status >= 400) return cur;
    cur = new URL(loc, cur).toString();
    const u = new URL(cur);
    if (!/\/(convert|go)$/.test(u.pathname)) {
      return cur;
    }
  }
  return cur;
}

async function requestConvert(session, targetUrl) {
  const signedBody = await session.signFn(targetUrl);
  const res = await fetchTimed(`${session.apiUrl}/api/convert`, {
    method: "POST",
    headers: {
      "user-agent": USER_AGENT,
      accept: "application/json, text/plain, */*",
      "accept-language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
      "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
      origin: ORIGIN,
      referer: `${ORIGIN}/`
    },
    body: new URLSearchParams(signedBody).toString()
  });
  if (!res.ok) {
    throw Object.assign(new Error(`/api/convert HTTP ${res.status}`), { code: res.status });
  }
  return res.json();
}

async function formatItem(item, queryUrl) {
  const rawFormats = collectRawFormats(item);
  const urls = await Promise.all(
    rawFormats.map(async (u) => {
      let directUrl = u.url;
      if (u.isConverterUI) {
        try {
          directUrl = await resolveDirectUrl(u.url);
        } catch {}
      }
      return {
        ...u,
        direct_url: directUrl
      };
    })
  );

  return {
    ...item,
    query: queryUrl,
    available_qualities: rawFormats.map((u) => `${u.ext || u.name || "file"}:${u.quality ?? u.subname ?? "default"}${u.no_audio ? "(no-audio)" : ""}`),
    urls
  };
}

async function convertUrl(session, targetUrl) {
  const data = await requestConvert(session, targetUrl);
  if (data && data.success === false) {
    throw Object.assign(new Error(data.message || "Gagal memproses URL"), { code: 400 });
  }
  const items = Array.isArray(data) ? data : [data];
  const out = [];
  for (const item of items) {
    const rawFormats = collectRawFormats(item);
    if (rawFormats.length === 0 && item?.meta?.source && item.meta.source !== targetUrl) {
      const sub = await requestConvert(session, item.meta.source);
      const subItems = Array.isArray(sub) ? sub : [sub];
      for (const si of subItems) {
        out.push(await formatItem(si, targetUrl));
      }
    } else {
      out.push(await formatItem(item, targetUrl));
    }
  }
  return out;
}

// Versi aman: input selalu daftar URL (tidak membaca file), karena worker berjalan tanpa izin baca file.
function resolveInputs(args) {
  return { inputLabel: args.join(" "), urls: args };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.log(JSON.stringify({ status: false, code: 400, input: "", result: null }));
    process.exit(1);
  }
  const { inputLabel, urls } = resolveInputs(args);
  try {
    const session = await getSessionConfig();
    if (urls.length === 1) {
      const result = await convertUrl(session, urls[0]);
      console.log(JSON.stringify({ status: true, code: 200, input: inputLabel, result }, null, 2));
      return;
    }
    const result = [];
    let okCount = 0;
    for (const u of urls) {
      try {
        const items = await convertUrl(session, u);
        result.push(...items);
        okCount++;
      } catch (err) {
        const code = typeof err?.code === "number" ? err.code : 500;
        result.push({ query: u, status: false, code, error: err?.message || String(err) });
      }
    }
    console.log(JSON.stringify({ status: okCount > 0, code: okCount > 0 ? 200 : 500, input: inputLabel, result }, null, 2));
    if (okCount === 0) process.exit(1);
  } catch (err) {
    const code = typeof err?.code === "number" ? err.code : 500;
    console.error(err?.message || String(err));
    console.log(JSON.stringify({ status: false, code, input: inputLabel, result: null }));
    process.exit(1);
  }
}

main();
