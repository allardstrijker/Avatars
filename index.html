"use strict";

const byId = id => document.getElementById(id);
const experts = new Map();
const videos = new Map();
const tiles = new Map();
const avatarCleanups = [];
const colors = [
  ["#42636a", "#deaa82", "#665448", "#8ba6a4"],
  ["#685d83", "#edbc9c", "#6f423b", "#9e77a7"],
  ["#776557", "#ac7151", "#352a25", "#b68762"],
  ["#4c657e", "#c29373", "#29252b", "#7499ba"]
];
const hostId = "peterai";
const introduced = new Set();
let active = hostId;
let pending = null;
let speech = false;
let turn = 0;
let idleTimer;
let speakingTile;

function create(tag, value) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  return element;
}

function readTemplate(source) {
  const match = source.replace(/^\uFEFF/, "").match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n([\s\S]*)$/);
  if (!match) throw new Error("De velden bovenaan ontbreken.");
  const fields = Object.fromEntries(match[1].split(/\r?\n/).map(line => {
    const index = line.indexOf(":");
    return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
  }));
  const sections = {};
  let heading;
  for (const line of match[2].split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      heading = line.slice(3).trim();
      sections[heading] = "";
    } else if (heading) {
      sections[heading] += line + "\n";
    }
  }
  for (const key of Object.keys(sections)) sections[key] = sections[key].trim();
  if (!/^[a-z][a-z0-9_]*$/.test(fields.id) || !fields.name || !fields.role ||
      !fields.keywords || !sections.Antwoord || !sections.Verdieping || !sections.Vraag) {
    throw new Error("Controleer de verplichte velden en koppen in het voorbeeld.");
  }
  return {...fields, terms: fields.keywords.split(",").map(words).filter(term => term.length), sections};
}

function words(value) {
  return value.toLocaleLowerCase("nl").normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) || [];
}

function includesWords(question, term) {
  return question.some((_, index) => term.every((word, offset) => question[index + offset] === word));
}

function chooseExpert(question) {
  const tokens = words(question);
  let best;
  let points = 0;
  for (const expert of experts.values()) {
    const score = includesWords(tokens, words(expert.name)) ? 100 :
      expert.terms.reduce((total, term) => total + Number(includesWords(tokens, term)), 0);
    if (score > points || (score === points && score && expert.id === active)) {
      best = expert;
      points = score;
    }
  }
  return best;
}

function renderTiles() {
  stopTalking();
  for (const cleanup of avatarCleanups.splice(0)) cleanup();
  byId("stage").replaceChildren();
  byId("mediaControls").replaceChildren();
  tiles.clear();
  [...experts.values()].forEach((expert, index) => {
    const tile = create("button");
    tile.type = "button";
    tile.className = "tile";
    tile.setAttribute("aria-label", `Vraag ${expert.name}, ${expert.role}`);
    tile.onclick = () => ask(`Ik wil ${expert.name} spreken.`, expert);
    const portrait = create("span");
    portrait.className = "portrait";
    portrait.setAttribute("aria-hidden", "true");
    ["--tone", "--skin", "--hair", "--shirt"].forEach((name, i) => {
      portrait.style.setProperty(name, colors[index % colors.length][i]);
    });
    const person = create("span");
    person.className = "person";
    const body = create("span");
    body.className = "body";
    const head = create("span");
    head.className = "head";
    const mouth = create("span");
    mouth.className = "mouth";
    head.append(mouth);
    person.append(body, head);
    portrait.append(person);
    const src = videos.get(expert.id);
    if (src) {
      const video = create("video");
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "auto";
      video.src = src;
      video.onerror = () => {
        video.remove();
        byId("status").textContent = `De video van ${expert.name} kon niet worden afgespeeld.`;
        modelAvatars.update(portrait);
      };
      portrait.append(video);
    }
    const meta = create("span");
    meta.className = "meta";
    meta.append(create("strong", expert.name), create("small", expert.role));
    tile.append(portrait, meta);
    tiles.set(expert.id, tile);
    byId("stage").append(tile);
    let cleanup = avatar3D.mount(portrait, colors[index % colors.length], index % colors.length);
    const removeModel = modelAvatars.mount(portrait, expert, () => {
      cleanup?.();
      cleanup = null;
    });
    avatarCleanups.push(() => {
      removeModel?.();
      cleanup?.();
    });

    const row = create("div");
    const label = create("label", expert.name + " ");
    const file = create("input");
    file.type = "file";
    file.accept = "video/*";
    file.onchange = () => {
      if (!file.files[0]) return;
      if (videos.has(expert.id)) URL.revokeObjectURL(videos.get(expert.id));
      videos.set(expert.id, URL.createObjectURL(file.files[0]));
      renderTiles();
      byId("status").textContent = `Video ingesteld voor ${expert.name}.`;
    };
    label.append(file);
    row.append(label);
    if (src) {
      const remove = create("button", "Video verwijderen");
      remove.onclick = () => {
        URL.revokeObjectURL(src);
        videos.delete(expert.id);
        renderTiles();
      };
      row.append(remove);
    }
    byId("mediaControls").append(row);
  });
  setActive(active);
}

function setActive(id) {
  active = id;
  for (const [key, tile] of tiles) tile.classList.toggle("active", key === id);
}

function addMessage(name, message, user = false) {
  const entry = create("div");
  entry.className = user ? "message user" : "message";
  entry.append(create("strong", name), create("p", message));
  const log = byId("messages");
  log.append(entry);
  log.scrollTop = log.scrollHeight;
}

function stopTalking() {
  clearTimeout(idleTimer);
  if (speakingTile) {
    speakingTile.classList.remove("speaking");
    speakingTile.querySelector("video")?.pause();
    modelAvatars.update(speakingTile.querySelector(".portrait"));
    speakingTile = null;
  }
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}

function talk(expert, message, done) {
  stopTalking();
  setActive(expert.id);
  addMessage(expert.name, message);
  const tile = tiles.get(expert.id);
  speakingTile = tile;
  tile.classList.add("speaking");
  tile.querySelector("video")?.play().catch(() => {});
  modelAvatars.update(tile.querySelector(".portrait"));
  const currentTurn = turn;
  const finish = () => {
    if (currentTurn !== turn || speakingTile !== tile) return;
    stopTalking();
    done?.();
  };
  if (speech && "speechSynthesis" in window) {
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = "nl-NL";
    const voices = speechSynthesis.getVoices().filter(voice => voice.lang.startsWith("nl"));
    if (voices.length) utterance.voice = voices[[...experts.keys()].indexOf(expert.id) % voices.length];
    utterance.onend = finish;
    utterance.onerror = finish;
    idleTimer = setTimeout(finish, Math.max(10000, message.length * 140));
    speechSynthesis.speak(utterance);
  } else {
    idleTimer = setTimeout(finish, done ? 550 : 2000);
  }
}

function showMaterial(expert) {
  const target = byId("material");
  target.replaceChildren();
  let list;
  for (const line of (expert.sections.Materiaal || "").split(/\r?\n/)) {
    const item = line.match(/^(\d+\. |[-*] )(.+)$/);
    if (item) {
      const tag = /^\d/.test(item[1]) ? "OL" : "UL";
      if (list?.tagName !== tag) {
        list = create(tag.toLowerCase());
        target.append(list);
      }
      list.append(create("li", item[2]));
      continue;
    }
    list = null;
    const figure = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (figure) {
      let url;
      try { url = new URL(figure[2], location.href); }
      catch { target.append(create("p", "Ongeldige afbeeldingslink.")); continue; }
      if (url.protocol === "https:" || url.origin === location.origin && url.protocol === "http:") {
        const image = create("img");
        image.alt = figure[1];
        image.src = url.href;
        image.referrerPolicy = "no-referrer";
        image.onerror = () => image.replaceWith(create("p", `Afbeelding niet beschikbaar: ${figure[1]}`));
        target.append(image);
      }
    } else if (line.startsWith("### ")) {
      target.append(create("h3", line.slice(4)));
    } else if (line.trim()) target.append(create("p", line));
  }
  if (!target.hasChildNodes()) target.textContent = "Deze expert heeft geen materiaal gedeeld.";
  byId("clear").hidden = false;
}

function introduce(expert, next) {
  const opening = expert.sections.Opening;
  if (!opening || introduced.has(expert.id)) {
    next();
    return;
  }
  introduced.add(expert.id);
  talk(expert, opening, next);
}

function consult(expert) {
  const host = experts.get(hostId);
  turn++;
  pending = null;
  introduce(expert, () => talk(expert, expert.sections.Collegavraag, () => {
    showMaterial(expert);
    talk(host, expert.sections["Advies PeterAI"]);
  }));
}

function renderConsultations() {
  const container = byId("colleagueQuestions");
  container.replaceChildren();
  for (const expert of experts.values()) {
    if (expert.id === hostId || !expert.sections.Collegavraag || !expert.sections["Advies PeterAI"]) continue;
    const button = create("button", expert.name);
    button.type = "button";
    button.title = expert.sections.Collegavraag;
    button.onclick = () => consult(expert);
    container.append(button);
  }
  byId("consultations").hidden = !container.hasChildNodes();
}

function ask(question, requested) {
  if (!question.trim() || !experts.has(hostId)) return;
  turn++;
  addMessage("Jij", question, true);
  const host = experts.get(hostId);
  const selected = requested || chooseExpert(question);
  const expert = selected || pending;
  if (!expert) {
    talk(host, "Over welk onderwerp wil je advies? Je kunt ook rechtstreeks een expert kiezen.");
    return;
  }
  const followup = pending?.id === expert.id && !requested;
  const respond = () => introduce(expert, () => {
    const sections = expert.sections;
    showMaterial(expert);
    pending = followup ? null : expert;
    talk(expert, followup ? sections.Verdieping : `${sections.Antwoord} ${sections.Vraag}`);
  });
  if (expert.id !== hostId && expert.id !== active) {
    setActive(hostId);
    talk(host, `Ik nodig ${expert.name} uit om mee te denken.`, respond);
  } else respond();
}

function clearMaterial() {
  byId("material").textContent = "Hier verschijnen toelichtingen en afbeeldingen van de experts.";
  byId("clear").hidden = true;
}

function reset() {
  turn++;
  stopTalking();
  pending = null;
  introduced.clear();
  setActive(hostId);
  byId("messages").replaceChildren();
  byId("question").value = "";
  showMaterial(experts.get(hostId));
  addMessage(experts.get(hostId).name, "Welkom. Welke ontwikkeling rond AI wil je samen verkennen?");
}

byId("layout").onclick = event => {
  const presentation = document.body.classList.toggle("presentation");
  event.currentTarget.setAttribute("aria-pressed", String(presentation));
  event.currentTarget.textContent = presentation ? "Gespreksweergave" : "Presentatieweergave";
};
byId("settings").onclick = () => byId("dialog").showModal();
byId("clear").onclick = clearMaterial;
byId("reset").onclick = () => { if (experts.has(hostId)) reset(); };
byId("speech").disabled = !("speechSynthesis" in window);
byId("speech").onclick = event => {
  speech = !speech;
  event.currentTarget.textContent = speech ? "Spraak uit" : "Spraak aan";
  event.currentTarget.setAttribute("aria-pressed", String(speech));
  if (!speech && "speechSynthesis" in window) speechSynthesis.cancel();
};
byId("ask").onsubmit = event => {
  event.preventDefault();
  const field = byId("question");
  if (field.value.trim()) ask(field.value.trim());
  field.value = "";
  field.focus();
};
byId("import").onchange = async event => {
  const input = event.currentTarget;
  input.disabled = true;
  const notes = [];
  for (const file of input.files) {
    try {
      const expert = readTemplate(await file.text());
      experts.set(expert.id, expert);
      if (pending?.id === expert.id) pending = expert;
      notes.push(`${file.name} geladen.`);
    } catch (error) {
      notes.push(`${file.name}: ${error.message}`);
    }
  }
  turn++;
  renderTiles();
  renderConsultations();
  byId("status").textContent = notes.join(" ");
  input.disabled = false;
  input.value = "";
};

async function initialize() {
  for (const prompt of ["Welke AI ontwikkelingen zijn relevant?", "Welke toetsvorm past hierbij?", "Samira, hoe kan ik AI inzetten?", "Hoe ontwerp ik leeractiviteiten?"]) {
    const button = create("button", prompt);
    button.onclick = () => ask(prompt);
    byId("suggestions").append(button);
  }
  try {
    const defaults = await Promise.all([hostId, "nora", "samira", "david"].map(async id => {
      const response = await fetch(`templates/${id}.md`);
      if (!response.ok) throw new Error("Sjablonen ophalen mislukt.");
      return readTemplate(await response.text());
    }));
    for (const expert of defaults) experts.set(expert.id, expert);
    renderTiles();
    renderConsultations();
    reset();
  } catch (error) {
    addMessage("AvatarAI", "De gesprekssjablonen konden niet worden geladen. Vernieuw de pagina.");
  }
}

initialize();
