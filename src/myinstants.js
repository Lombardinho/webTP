"use strict";

const UNOFFICIAL_API = "https://myinstants-api.vercel.app";
const SITE_ORIGIN = "https://www.myinstants.com";
const SEARCH_PATH = "/pt/search/";

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
  "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
};

function normalizeSound(item) {
  if (!item) return null;
  const title = String(item.title || item.name || item.text || "").trim();
  const mp3 = resolveMp3Url(item.mp3 || item.url || item.file || "");
  const page = item.page || item.link || "";
  if (!title || !mp3) return null;
  return {
    id: String(item.id || slugFromMp3(mp3)),
    title,
    mp3,
    page: page || undefined,
  };
}

function slugFromMp3(mp3) {
  try {
    const name = new URL(mp3).pathname.split("/").pop() || "sound";
    return name.replace(/\.[a-z0-9]+$/i, "");
  } catch {
    return "sound";
  }
}

function resolveMp3Url(value) {
  if (!value) return "";
  const raw = String(value).trim();
  if (raw.startsWith("/media/sounds/")) {
    return `${SITE_ORIGIN}${raw}`;
  }
  return raw;
}

function isAllowedMp3Url(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host !== "www.myinstants.com" && host !== "myinstants.com") return false;
    if (!parsed.pathname.startsWith("/media/sounds/")) return false;
    return /\.(mp3|ogg|wav|m4a)$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

function uniqueSounds(items) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    const sound = normalizeSound(item);
    if (!sound || !isAllowedMp3Url(sound.mp3)) continue;
    const key = sound.mp3;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(sound);
  }
  return result;
}

function parseSearchHtml(html) {
  const names = [...html.matchAll(/class="instant-link"[^>]*>([^<]+)</gi)].map((m) =>
    decodeHtml(m[1].trim())
  );
  const files = [
    ...html.matchAll(
      /(?:onmousedown|onclick)\s*=\s*["']play\(['"](\/media\/sounds\/[^'"]+)['"]/gi
    ),
  ].map((m) => m[1]);

  const items = [];
  const count = Math.min(names.length, files.length);
  for (let i = 0; i < count; i += 1) {
    items.push({ title: names[i], mp3: files[i] });
  }
  return uniqueSounds(items);
}

function decodeHtml(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function looksLikeCloudflare(html) {
  return /just a moment|cf-challenge|challenge-platform/i.test(html);
}

async function fetchJson(url) {
  const response = await fetch(url, { headers: BROWSER_HEADERS });
  if (!response.ok) {
    throw new Error(`Falha HTTP ${response.status} em ${url}`);
  }
  return response.json();
}

async function fetchText(url) {
  const response = await fetch(url, { headers: BROWSER_HEADERS });
  if (!response.ok) {
    throw new Error(`Falha HTTP ${response.status} em ${url}`);
  }
  return response.text();
}

async function searchFromUnofficialApi(query) {
  const url = `${UNOFFICIAL_API}/search?q=${encodeURIComponent(query)}`;
  const payload = await fetchJson(url);
  return uniqueSounds(payload.data || []);
}

async function listFromUnofficialApi(kind, region) {
  const path = kind === "best" ? "/best" : kind === "recent" ? "/recent" : "/trending";
  const suffix = region ? `?q=${encodeURIComponent(region)}` : "";
  const payload = await fetchJson(`${UNOFFICIAL_API}${path}${suffix}`);
  return uniqueSounds(payload.data || []);
}

async function searchFromHtml(query, page = 1) {
  const params = new URLSearchParams({ name: query });
  if (page > 1) params.set("page", String(page));
  const html = await fetchText(`${SITE_ORIGIN}${SEARCH_PATH}?${params.toString()}`);
  if (looksLikeCloudflare(html)) {
    throw new Error("MyInstants bloqueou a leitura direta da página");
  }
  const sounds = parseSearchHtml(html);
  const hasMore = /page=\d+/.test(html) && sounds.length > 0;
  return { sounds, hasMore };
}

async function searchSounds(query, page = 1) {
  const term = String(query || "").trim() || "meme";
  const pageNumber = Math.max(1, Number(page) || 1);

  try {
    const scraped = await searchFromHtml(term, pageNumber);
    if (scraped.sounds.length) {
      return {
        query: term,
        page: pageNumber,
        source: "myinstants",
        hasMore: scraped.hasMore,
        sounds: scraped.sounds,
      };
    }
  } catch {
    // Cloudflare ou HTML inesperado: cai para a API não oficial.
  }

  if (pageNumber > 1) {
    return {
      query: term,
      page: pageNumber,
      source: "api",
      hasMore: false,
      sounds: [],
    };
  }

  const sounds = await searchFromUnofficialApi(term);
  return {
    query: term,
    page: pageNumber,
    source: "api",
    hasMore: false,
    sounds,
  };
}

async function listSounds(kind = "trending") {
  const normalized = ["trending", "recent", "best"].includes(kind) ? kind : "trending";
  const sounds = await listFromUnofficialApi(normalized, "br");
  return {
    query: normalized,
    page: 1,
    source: "api",
    hasMore: false,
    sounds,
  };
}

module.exports = {
  SITE_ORIGIN,
  isAllowedMp3Url,
  resolveMp3Url,
  parseSearchHtml,
  searchSounds,
  listSounds,
  uniqueSounds,
};
