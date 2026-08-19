"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const net = require("net");
const { Client } = require("../src/tpClient");

test("cliente Touch Portal faz pair e atualiza state", async () => {
  const received = [];
  const server = net.createServer((socket) => {
    socket.setEncoding("utf8");
    let buffer = "";
    socket.on("data", (chunk) => {
      buffer += chunk;
      let index = buffer.indexOf("\n");
      while (index >= 0) {
        received.push(JSON.parse(buffer.slice(0, index)));
        buffer = buffer.slice(index + 1);
        index = buffer.indexOf("\n");
      }
      if (received.some((msg) => msg.type === "pair")) {
        socket.write(
          `${JSON.stringify({
            type: "info",
            settings: [{ "Porta do painel": "17321" }],
          })}\n`
        );
      }
    });
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const client = new Client();
  const info = new Promise((resolve) => client.once("Info", resolve));
  client.connect({ pluginId: "com.webtp.myinstants", port });
  const infoPayload = await info;
  client.stateUpdateMany([{ id: "com.webtp.myinstants.state.status", value: "Pronto" }]);
  await new Promise((resolve) => setTimeout(resolve, 50));
  client.close();
  await new Promise((resolve) => server.close(resolve));

  assert.deepEqual(received[0], { type: "pair", id: "com.webtp.myinstants" });
  assert.equal(infoPayload.settings[0]["Porta do painel"], "17321");
  assert.ok(
    received.some(
      (msg) => msg.type === "stateUpdate" && msg.id.endsWith("status") && msg.value === "Pronto"
    )
  );
});
