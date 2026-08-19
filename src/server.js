"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");
const { listSounds, searchSounds, isAllowedMp3Url } = require("./myinstants");
const { DEFAULT_QUERY } = require("./config");

const PUBLIC_DIR = path.join(__dirname, "..", "public");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
};

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
  });
  response.end(body);
}

function sendText(response, status, text) {
  response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(text);
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function serveStatic(urlPath, response) {
  const relative = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = path.normalize(path.join(PUBLIC_DIR, relative));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendText(response, 403, "Forbidden");
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      sendText(response, 404, "Not found");
      return;
    }
    response.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    response.end(data);
  });
}

function createServer(options) {
  const playMp3 = options.playMp3;
  const getInfo = options.getInfo || (() => ({}));
  const onPlayed = options.onPlayed || (() => {});
  const defaultQuery = options.defaultQuery || DEFAULT_QUERY;

  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://127.0.0.1");

      if (request.method === "OPTIONS") {
        response.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        });
        response.end();
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/health") {
        sendJson(response, 200, { ok: true, ...getInfo() });
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/info") {
        sendJson(response, 200, { defaultQuery, ...getInfo() });
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/search") {
        const query = url.searchParams.get("q") || defaultQuery;
        const page = url.searchParams.get("page") || "1";
        const result = await searchSounds(query, page);
        sendJson(response, 200, result);
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/list") {
        const kind = url.searchParams.get("kind") || "trending";
        const result = await listSounds(kind);
        sendJson(response, 200, result);
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/play") {
        const body = await readBody(request);
        const mp3 = String(body.mp3 || "");
        const title = String(body.title || "Som");
        if (!isAllowedMp3Url(mp3)) {
          sendJson(response, 400, { ok: false, error: "URL de som não permitida" });
          return;
        }
        await playMp3(mp3);
        onPlayed({ title, mp3 });
        sendJson(response, 200, { ok: true, title });
        return;
      }

      if (request.method === "GET") {
        serveStatic(url.pathname, response);
        return;
      }

      sendText(response, 405, "Method not allowed");
    } catch (error) {
      sendJson(response, 500, { ok: false, error: error.message || String(error) });
    }
  });
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "0.0.0.0", () => {
      server.removeListener("error", reject);
      resolve(server);
    });
  });
}

function closeServer(server) {
  return new Promise((resolve) => {
    if (!server) {
      resolve();
      return;
    }
    server.close(() => resolve());
  });
}

module.exports = {
  createServer,
  listen,
  closeServer,
};
