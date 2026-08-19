"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createServer, listen, closeServer } = require("../src/server");

test("servidor busca e recusa URL fora do MyInstants", { timeout: 20000 }, async () => {
  const played = [];
  const server = createServer({
    defaultQuery: "meme",
    playMp3: async (mp3) => {
      played.push(mp3);
    },
  });

  await listen(server, 0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);

    const search = await fetch(`${base}/api/search?q=meme`).then((r) => r.json());
    assert.ok(search.sounds.length > 0);

    const rejected = await fetch(`${base}/api/play`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mp3: "https://example.com/x.mp3", title: "nope" }),
    });
    assert.equal(rejected.status, 400);
    assert.equal(played.length, 0);

    const allowed = search.sounds[0].mp3;
    const playedResponse = await fetch(`${base}/api/play`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mp3: allowed, title: search.sounds[0].title }),
    });
    assert.equal(playedResponse.status, 200);
    assert.deepEqual(played, [allowed]);

    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    const html = await home.text();
    assert.match(html, /MyInstants/);
  } finally {
    await closeServer(server);
  }
});
