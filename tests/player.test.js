"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { playMp3 } = require("../src/player");

test("player recusa URL que não é do MyInstants", async () => {
  await assert.rejects(
    () => playMp3("https://example.com/media/sounds/x.mp3"),
    /não permitida/i
  );
});
