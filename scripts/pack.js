"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.join(__dirname, "..");
const dist = path.join(root, "dist");
const staging = path.join(dist, "webTP");
const output = path.join(dist, "webTP.tpp");

const include = [
  "entry.tp",
  "package.json",
  "package-lock.json",
  "start.bat",
  "start.sh",
  "LICENSE",
  "README.md",
  "src",
  "public",
  "assets",
];

function copy(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      copy(path.join(src, name), path.join(dest, name));
    }
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });

for (const name of include) {
  const src = path.join(root, name);
  if (!fs.existsSync(src)) continue;
  copy(src, path.join(staging, name));
}

fs.chmodSync(path.join(staging, "start.sh"), 0o755);

const packed = spawnSync("python3", [
  "-c",
  "import sys, zipfile, pathlib\nroot=pathlib.Path(sys.argv[1])\nout=pathlib.Path(sys.argv[2])\nwith zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:\n  for p in root.rglob('*'):\n    if p.is_file():\n      z.write(p, p.relative_to(root.parent).as_posix())\n",
  staging,
  output,
], { stdio: "inherit" });

if (packed.status !== 0) process.exit(packed.status || 1);
console.log(`Pacote criado em ${output}`);
