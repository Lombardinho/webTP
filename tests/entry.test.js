"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

test("entry.tp é JSON válido e aponta para o plugin webTP", () => {
  const raw = fs.readFileSync(path.join(__dirname, "..", "entry.tp"), "utf8");
  const entry = JSON.parse(raw);
  assert.equal(entry.id, "com.webtp.myinstants");
  assert.equal(entry.api, 10);
  assert.match(entry.plugin_start_cmd_windows, /webTP\\start\.bat/);
  assert.ok(entry.categories[0].actions.length >= 2);
  assert.ok(entry.categories[0].states.some((state) => state.id.endsWith("boardUrl")));
});
