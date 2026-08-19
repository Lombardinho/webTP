"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isAllowedMp3Url, parseSearchHtml, searchSounds } = require("../src/myinstants");

test("aceita apenas MP3 do MyInstants", () => {
  assert.equal(
    isAllowedMp3Url("https://www.myinstants.com/media/sounds/tf_nemesis.mp3"),
    true
  );
  assert.equal(isAllowedMp3Url("https://evil.example/media/sounds/x.mp3"), false);
  assert.equal(isAllowedMp3Url("http://www.myinstants.com/media/sounds/x.mp3"), false);
  assert.equal(isAllowedMp3Url("https://www.myinstants.com/pt/search/?name=meme"), false);
});

test("extrai sons do HTML do MyInstants", () => {
  const html = `
    <div class="instant">
      <a class="instant-link" href="/pt/instant/sad-violin/">Sad Violin (the meme one)</a>
      <button class="small-button" onclick="play('/media/sounds/tf_nemesis.mp3','','')">Play</button>
    </div>
    <div class="instant">
      <a class="instant-link">cat laugh meme 1</a>
      <div onmousedown="play('/media/sounds/cat-laugh-meme-1.mp3')"> </div>
    </div>
  `;
  const sounds = parseSearchHtml(html);
  assert.equal(sounds.length, 2);
  assert.equal(sounds[0].title, "Sad Violin (the meme one)");
  assert.equal(sounds[0].mp3, "https://www.myinstants.com/media/sounds/tf_nemesis.mp3");
  assert.equal(sounds[1].title, "cat laugh meme 1");
});

test("busca meme retorna sons tocáveis", { timeout: 20000 }, async () => {
  const result = await searchSounds("meme", 1);
  assert.ok(result.sounds.length > 3, "esperava vários resultados");
  assert.ok(result.sounds.every((item) => isAllowedMp3Url(item.mp3)));
  assert.ok(result.sounds.some((item) => /meme|violin|among/i.test(item.title)));
});
