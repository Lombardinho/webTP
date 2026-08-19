"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { isAllowedMp3Url } = require("./myinstants");

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: "https://www.myinstants.com/",
  Accept: "audio/mpeg,audio/*;q=0.9,*/*;q=0.8",
};

function extensionFromUrl(url) {
  try {
    const name = path.basename(new URL(url).pathname);
    const ext = path.extname(name).toLowerCase();
    return ext || ".mp3";
  } catch {
    return ".mp3";
  }
}

function findCommand(names) {
  const pathParts = (process.env.PATH || "").split(path.delimiter);
  for (const name of names) {
    for (const dir of pathParts) {
      const candidate = path.join(dir, name);
      if (fs.existsSync(candidate)) return candidate;
      if (process.platform === "win32" && fs.existsSync(`${candidate}.exe`)) {
        return `${candidate}.exe`;
      }
    }
  }
  return null;
}

function spawnDetached(command, args) {
  const child = spawn(command, args, {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.unref();
  return child.pid;
}

function playLocalFile(filePath) {
  if (process.platform === "win32") {
    const escaped = filePath.replace(/'/g, "''");
    const script = [
      "Add-Type -AssemblyName presentationCore",
      "$p = New-Object System.Windows.Media.MediaPlayer",
      `$p.Open([uri]'${escaped}')`,
      "do { Start-Sleep -Milliseconds 50 } while (-not $p.NaturalDuration.HasTimeSpan)",
      "$p.Play()",
      "Start-Sleep -Milliseconds ([Math]::Max(400, $p.NaturalDuration.TimeSpan.TotalMilliseconds + 200))",
    ].join("; ");
    return spawnDetached("powershell.exe", ["-NoProfile", "-STA", "-WindowStyle", "Hidden", "-Command", script]);
  }

  if (process.platform === "darwin") {
    return spawnDetached("afplay", [filePath]);
  }

  const ffplay = findCommand(["ffplay"]);
  if (ffplay) {
    return spawnDetached(ffplay, ["-nodisp", "-autoexit", "-loglevel", "quiet", filePath]);
  }
  const mpg123 = findCommand(["mpg123"]);
  if (mpg123) {
    return spawnDetached(mpg123, ["-q", filePath]);
  }
  const paplay = findCommand(["paplay"]);
  if (paplay) {
    return spawnDetached(paplay, [filePath]);
  }
  const cvlc = findCommand(["cvlc", "vlc"]);
  if (cvlc) {
    return spawnDetached(cvlc, ["--play-and-exit", "--intf", "dummy", filePath]);
  }

  throw new Error("Nenhum player de áudio encontrado (ffplay, mpg123, paplay ou vlc)");
}

async function downloadToTemp(mp3Url) {
  const response = await fetch(mp3Url, { headers: BROWSER_HEADERS });
  if (!response.ok) {
    throw new Error(`Não foi possível baixar o som (${response.status})`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 64) {
    throw new Error("Arquivo de som inválido");
  }
  const filePath = path.join(
    os.tmpdir(),
    `webtp-${Date.now()}-${Math.random().toString(16).slice(2)}${extensionFromUrl(mp3Url)}`
  );
  await fs.promises.writeFile(filePath, buffer);
  return filePath;
}

async function playMp3(mp3Url) {
  if (!isAllowedMp3Url(mp3Url)) {
    throw new Error("URL de som não permitida");
  }
  const filePath = await downloadToTemp(mp3Url);
  try {
    playLocalFile(filePath);
  } catch (error) {
    await fs.promises.unlink(filePath).catch(() => {});
    throw error;
  }
  setTimeout(() => {
    fs.promises.unlink(filePath).catch(() => {});
  }, 120000);
  return filePath;
}

module.exports = {
  playMp3,
  playLocalFile,
  findCommand,
};
