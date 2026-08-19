"use strict";

const { exec } = require("child_process");
const TouchPortalAPI = require("./tpClient");
const { createServer, listen, closeServer } = require("./server");
const { searchSounds } = require("./myinstants");
const { playMp3 } = require("./player");
const { boardUrls } = require("./network");
const {
  PLUGIN_ID,
  DEFAULT_PORT,
  DEFAULT_QUERY,
  SETTING_PORT,
  SETTING_QUERY,
} = require("./config");

const standalone = process.argv.includes("--standalone") || process.env.WEBTP_STANDALONE === "1";

const tpClient = new TouchPortalAPI.Client();
let httpServer = null;
let currentPort = DEFAULT_PORT;
let currentQuery = DEFAULT_QUERY;
let lastSound = "";
let lastError = "";

function parseSettings(list) {
  const settings = {};
  for (const item of list || []) {
    const entries = Object.entries(item || {});
    if (!entries.length) continue;
    const [key, value] = entries[0];
    settings[key] = value;
  }
  return settings;
}

function applySettings(list) {
  const settings = parseSettings(list);
  if (settings[SETTING_PORT]) {
    const parsed = Number(settings[SETTING_PORT]);
    if (Number.isFinite(parsed) && parsed >= 1024 && parsed <= 65535) {
      currentPort = parsed;
    }
  }
  if (typeof settings[SETTING_QUERY] === "string" && settings[SETTING_QUERY].trim()) {
    currentQuery = settings[SETTING_QUERY].trim();
  }
}

function actionValue(message, id) {
  const found = (message.data || []).find((item) => item.id === id);
  return found ? String(found.value || "").trim() : "";
}

function openInBrowser(url) {
  const command =
    process.platform === "win32"
      ? `start "" "${url}"`
      : process.platform === "darwin"
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  exec(command);
}

function publishStates() {
  const urls = boardUrls(currentPort);
  const primary = urls.find((url) => !url.includes("127.0.0.1")) || urls[0];
  const payload = [
    { id: "com.webtp.myinstants.state.boardUrl", value: primary || "" },
    { id: "com.webtp.myinstants.state.boardUrls", value: urls.join(" | ") },
    { id: "com.webtp.myinstants.state.lastSound", value: lastSound || "-" },
    { id: "com.webtp.myinstants.state.status", value: lastError ? `Erro: ${lastError}` : "Pronto" },
  ];
  if (!standalone) {
    try {
      tpClient.stateUpdateMany(payload);
    } catch (error) {
      console.error("Falha ao atualizar states:", error.message);
    }
  }
  return { urls, primary, lastSound, status: lastError ? `Erro: ${lastError}` : "Pronto" };
}

async function ensureServer() {
  await closeServer(httpServer);
  httpServer = createServer({
    defaultQuery: currentQuery,
    playMp3,
    getInfo: () => ({
      port: currentPort,
      defaultQuery: currentQuery,
      lastSound,
      urls: boardUrls(currentPort),
    }),
    onPlayed: ({ title }) => {
      lastSound = title;
      lastError = "";
      publishStates();
    },
  });
  await listen(httpServer, currentPort);
  lastError = "";
  const info = publishStates();
  console.log(`Painel MyInstants em ${info.primary}`);
}

async function playByQuery(query) {
  const result = await searchSounds(query || currentQuery, 1);
  if (!result.sounds.length) {
    throw new Error(`Nenhum som encontrado para "${query}"`);
  }
  const sound = result.sounds[0];
  await playMp3(sound.mp3);
  lastSound = sound.title;
  lastError = "";
  publishStates();
  return sound;
}

tpClient.on("Action", async (message) => {
  try {
    if (message.actionId === "com.webtp.myinstants.action.openBoard") {
      const urls = boardUrls(currentPort);
      openInBrowser(urls[0]);
      return;
    }
    if (message.actionId === "com.webtp.myinstants.action.searchPlay") {
      await playByQuery(actionValue(message, "com.webtp.myinstants.data.query") || currentQuery);
      return;
    }
    if (message.actionId === "com.webtp.myinstants.action.playUrl") {
      const mp3 = actionValue(message, "com.webtp.myinstants.data.mp3");
      await playMp3(mp3);
      lastSound = mp3.split("/").pop() || mp3;
      lastError = "";
      publishStates();
    }
  } catch (error) {
    lastError = error.message || String(error);
    publishStates();
    console.error(error);
  }
});

tpClient.on("Settings", async (list) => {
  const items = Array.isArray(list) ? list : [];
  const previousPort = currentPort;
  applySettings(items);
  if (previousPort !== currentPort || !httpServer) {
    try {
      await ensureServer();
    } catch (error) {
      lastError = error.message || String(error);
      publishStates();
    }
  } else {
    publishStates();
  }
});

tpClient.on("Info", async (info) => {
  applySettings(info.settings);
  try {
    await ensureServer();
  } catch (error) {
    lastError = error.message || String(error);
    publishStates();
    console.error(error);
  }
});

let shuttingDown = false;

tpClient.on("Close", () => {
  if (shuttingDown || standalone) return;
  shuttingDown = true;
  closeServer(httpServer).finally(() => process.exit(0));
});

tpClient.on("Error", (error) => {
  console.error("Touch Portal:", error.message);
  if (error.code === "ECONNREFUSED") {
    console.error("Abra o Touch Portal ou use npm start para testar o painel sozinho.");
  }
});

async function main() {
  if (standalone) {
    await ensureServer();
    console.log("Modo standalone: o plugin não vai se conectar ao Touch Portal.");
    return;
  }
  tpClient.connect({ pluginId: PLUGIN_ID });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
