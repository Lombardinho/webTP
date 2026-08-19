"use strict";

const os = require("os");

function lanAddresses() {
  const nets = os.networkInterfaces();
  const addresses = [];
  for (const entries of Object.values(nets)) {
    for (const entry of entries || []) {
      if (entry.internal) continue;
      if (entry.family !== "IPv4" && entry.family !== 4) continue;
      addresses.push(entry.address);
    }
  }
  return [...new Set(addresses)];
}

function boardUrls(port) {
  const hosts = ["127.0.0.1", ...lanAddresses()];
  return hosts.map((host) => `http://${host}:${port}/`);
}

module.exports = {
  lanAddresses,
  boardUrls,
};
