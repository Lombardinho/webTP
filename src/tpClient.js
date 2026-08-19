"use strict";

const net = require("net");
const { EventEmitter } = require("events");

class TouchPortalClient extends EventEmitter {
  constructor() {
    super();
    this.socket = null;
    this.buffer = "";
  }

  connect({ pluginId, host = "127.0.0.1", port = 12136 } = {}) {
    this.pluginId = pluginId;
    this.socket = net.connect(port, host, () => {
      this.send({ type: "pair", id: pluginId });
    });
    this.socket.setEncoding("utf8");
    this.socket.on("data", (chunk) => this._onData(chunk));
    this.socket.on("error", (error) => this.emit("Error", error));
    this.socket.on("close", () => this.emit("Close"));
    return this;
  }

  _onData(chunk) {
    this.buffer += chunk;
    let index = this.buffer.indexOf("\n");
    while (index >= 0) {
      const line = this.buffer.slice(0, index).trim();
      this.buffer = this.buffer.slice(index + 1);
      if (line) this._handleMessage(line);
      index = this.buffer.indexOf("\n");
    }
  }

  _handleMessage(line) {
    let message;
    try {
      message = JSON.parse(line);
    } catch (error) {
      this.emit("Error", error);
      return;
    }
    if (message.type === "info") {
      this.emit("Info", message);
      return;
    }
    if (message.type === "action") {
      this.emit("Action", message);
      return;
    }
    if (message.type === "settings") {
      this.emit("Settings", message.values || message.settings || []);
      return;
    }
    if (message.type === "closePlugin") {
      this.emit("Close", message);
      return;
    }
    this.emit(message.type, message);
  }

  send(payload) {
    if (!this.socket || this.socket.destroyed) return;
    this.socket.write(`${JSON.stringify(payload)}\n`);
  }

  stateUpdate(id, value) {
    this.send({ type: "stateUpdate", id, value: String(value) });
  }

  stateUpdateMany(states) {
    for (const state of states) {
      this.stateUpdate(state.id, state.value);
    }
  }

  close() {
    if (this.socket) this.socket.end();
  }
}

module.exports = { Client: TouchPortalClient };
