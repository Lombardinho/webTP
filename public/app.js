const queryInput = document.querySelector("#query");
const form = document.querySelector("#search-form");
const grid = document.querySelector("#grid");
const empty = document.querySelector("#empty");
const more = document.querySelector("#more");
const statusEl = document.querySelector("#status");
const tabs = [...document.querySelectorAll("[data-tab]")];

let mode = "search";
let page = 1;
let lastQuery = "meme";

function setStatus(text) {
  statusEl.textContent = text;
}

async function api(path, options) {
  const response = await fetch(path, options);
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || `Erro ${response.status}`);
  }
  return payload;
}

function renderSounds(sounds, append) {
  if (!append) grid.innerHTML = "";
  for (const sound of sounds) {
    const button = document.createElement("button");
    button.className = "sound";
    button.type = "button";
    button.textContent = sound.title;
    button.addEventListener("click", async () => {
      button.classList.add("playing");
      setStatus(`Tocando no PC: ${sound.title}`);
      try {
        await api("/api/play", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mp3: sound.mp3, title: sound.title }),
        });
      } catch (error) {
        setStatus(error.message);
      } finally {
        setTimeout(() => button.classList.remove("playing"), 350);
      }
    });
    grid.append(button);
  }
  empty.hidden = grid.childElementCount > 0;
}

async function load({ append = false } = {}) {
  setStatus("Buscando sons…");
  const path =
    mode === "search"
      ? `/api/search?q=${encodeURIComponent(lastQuery)}&page=${page}`
      : `/api/list?kind=${encodeURIComponent(mode)}`;
  const result = await api(path);
  renderSounds(result.sounds, append);
  more.hidden = mode !== "search" || !result.hasMore;
  setStatus(
    result.sounds.length
      ? `${grid.childElementCount} sons · clique toca no computador`
      : "Nenhum som encontrado"
  );
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  mode = "search";
  page = 1;
  lastQuery = queryInput.value.trim() || "meme";
  tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === "search"));
  load().catch((error) => setStatus(error.message));
});

more.addEventListener("click", () => {
  page += 1;
  load({ append: true }).catch((error) => setStatus(error.message));
});

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    mode = tab.dataset.tab;
    page = 1;
    tabs.forEach((item) => item.classList.toggle("active", item === tab));
    load().catch((error) => setStatus(error.message));
  });
});

api("/api/info")
  .then((info) => {
    if (info.defaultQuery) {
      queryInput.value = info.defaultQuery;
      lastQuery = info.defaultQuery;
    }
    if (info.urls && info.urls.length) {
      setStatus(`Painel pronto em ${info.urls[0]}`);
    }
  })
  .finally(() => {
    load().catch((error) => setStatus(error.message));
  });
