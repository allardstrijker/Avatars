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
const participated = new Set();
let exchangeInProgress = false;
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
  fields.id = fields.id?.toLowerCase();
  if (!/^[a-z][a-z0-9_-]*$/.test(fields.id || "") || !fields.name) {
    throw new Error("Vul bovenaan een uniek id en een naam in.");
  }
  fields.role ||= "Collega";
  sections.Antwoord ||= "Laten we de vraag bekijken aan de hand van een voorbeeld uit je praktijk.";
  sections.Verdieping ||= "Welke afweging zou je in dat voorbeeld willen bespreken?";
  sections.Vraag ||= "Welke situatie wil je bespreken?";
  return {...fields, terms: (fields.keywords || "").split(",").map(words).filter(term => term.length), sections};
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

function appearanceFor(expert, index) {
  const palette = [...colors[index % colors.length]];
  const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || "") ? value : fallback;
  palette[1] = color(expert.huidskleur, palette[1]);
  palette[2] = color(expert.haarkleur, palette[2]);
  return {
    palette,
    gender: expert.geslacht?.toLowerCase(),
    hairLength: expert.haarlengte?.toLowerCase() || "kort",
    glasses: expert.bril?.toLowerCase() === "ja"
  };
}

function renderTiles() {
  stopTalking();
  exchangeInProgress = false;
  for (const cleanup of avatarCleanups.splice(0)) cleanup();
  byId("stage").replaceChildren();
  byId("mediaControls").replaceChildren();
  tiles.clear();
  const ordered = [...experts.values()].sort((a, b) => Number(b.id === hostId) - Number(a.id === hostId) || (Number(a.volgorde) || 999) - (Number(b.volgorde) || 999));
  ordered.forEach((expert, index) => {
    const tile = create("button");
    tile.type = "button";
    tile.className = "tile";
    tile.setAttribute("aria-label", `Vraag ${expert.name}, ${expert.role}`);
    tile.onclick = () => ask(`Ik wil ${expert.name} spreken.`, expert);
    const portrait = create("span");
    portrait.className = "portrait";
    portrait.setAttribute("aria-hidden", "true");
    const appearance = appearanceFor(expert, index);
    portrait.dataset.hairLength = appearance.hairLength;
    portrait.dataset.gender = appearance.gender || "";
    portrait.classList.toggle("glasses", appearance.glasses);
    ["--tone", "--skin", "--hair", "--shirt"].forEach((name, i) => {
      portrait.style.setProperty(name, appearance.palette[i]);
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
    const row = create("div");
    const modelStatus = create("p");
    modelStatus.className = "modelStatus";
    let cleanup;
    const removeModel = modelAvatars.mount(portrait, expert, (loaded, message) => {
      modelStatus.textContent = `${expert.name}: ${message}`;
      // Limit simultaneous WebGL contexts on devices with smaller GPU budgets.
      if (!loaded && index < 4) cleanup = avatar3D.mount(portrait, appearance, index);
    });
    avatarCleanups.push(() => {
      removeModel?.();
      cleanup?.();
    });

    row.append(modelStatus);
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

function dutchVoices() {
  return speechSynthesis.getVoices().filter(voice => /^nl(?:[-_]|$)/i.test(voice.lang));
}

function voiceFor(expert, voices) {
  let saved;
  try { saved = localStorage.getItem(`avatarai.voice.${expert.id}`); } catch {}
  const wanted = saved || expert.stem;
  const exact = wanted && voices.find(voice => [voice.name, voice.voiceURI].includes(wanted));
  if (exact) return exact;
  const gender = expert.geslacht?.toLowerCase();
  const names = gender === "man" ? /\b(frank|maarten|arnaud|bart|male)\b/i :
    gender === "vrouw" ? /\b(fenna|colette|ellen|claire|laura|lotte|female|xlc)\b/i : null;
  return names ? voices.find(voice => names.test(voice.name)) : voices[0];
}

function renderVoiceControls() {
  const panel = byId("voiceControls");
  panel.replaceChildren();
  if (!("speechSynthesis" in window)) return;
  const voices = dutchVoices();
  if (!voices.length) {
    panel.append(create("p", "Deze browser biedt nog geen Nederlandse stemmen aan."));
    return;
  }
  for (const expert of experts.values()) {
    const label = create("label", expert.name + " ");
    const select = create("select");
    const automatic = create("option", "Automatisch");
    automatic.value = "";
    select.append(automatic);
    for (const voice of voices) {
      const option = create("option", voice.name + " (" + voice.lang + ")");
      option.value = voice.voiceURI;
      select.append(option);
    }
    const key = `avatarai.voice.${expert.id}`;
    try { select.value = localStorage.getItem(key) || ""; } catch {}
    select.onchange = () => {
      try { localStorage.setItem(key, select.value); } catch {}
    };
    label.append(select);
    panel.append(label);
  }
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
  const voice = speech && "speechSynthesis" in window ? voiceFor(expert, dutchVoices()) : null;
  if (voice) {
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = voice.lang;
    utterance.voice = voice;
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

function pick(values) {
  return values[Math.floor(Math.random() * values.length)];
}

function listItems(section = "") {
  return section.split(/\r?\n/).map(line => line.match(/^\s*(?:[-*]|\d+\.)\s+(.+)$/)?.[1]).filter(Boolean);
}

function colleagueQuestions(expert) {
  const section = expert.sections.Collegavragen || expert.sections.Collegavraag;
  const questions = listItems(section);
  return questions.length ? questions : section ? [section] : [];
}

function colleaguesInTurn() {
  const colleagues = [...experts.values()].filter(expert => expert.id !== hostId);
  const unused = colleagues.filter(expert => !participated.has(expert.id));
  if (unused.length) return unused;
  participated.clear();
  return colleagues;
}

function finishContribution(expert, answer = "") {
  const thanks = pick(listItems(expert.sections.Bedankjes)) || `Dank je wel voor je bijdrage, ${expert.name}.`;
  talk(experts.get(hostId), [answer, thanks].filter(Boolean).join(" "), () => {
    exchangeInProgress = false;
  });
}

function invite(expert, respond) {
  exchangeInProgress = true;
  talk(experts.get(hostId), `Ik nodig ${expert.name} uit om mee te denken.`, () => {
    introduce(expert, () => {
      participated.add(expert.id);
      respond();
    });
  });
}

function consult(preferred) {
  if (exchangeInProgress) return;
  const eligible = colleaguesInTurn();
  const canAsk = eligible.filter(expert => colleagueQuestions(expert).length);
  const expert = canAsk.find(expert => expert.id === preferred?.id) || pick(canAsk) || pick(eligible);
  if (!expert) return;
  const questions = colleagueQuestions(expert);
  const question = pick(questions);
  const answers = listItems(expert.sections["Adviezen PeterAI"]);
  const answer = answers[questions.indexOf(question)] || expert.sections["Advies PeterAI"] ||
    experts.get(hostId).sections.Antwoord;
  turn++;
  pending = null;
  invite(expert, () => {
    showMaterial(expert);
    if (question) {
      talk(expert, question, () => finishContribution(expert, answer));
    } else {
      talk(expert, expert.sections.Antwoord, () => finishContribution(expert));
    }
  });
}

function renderConsultations() {
  const container = byId("colleagueQuestions");
  container.replaceChildren();
  for (const expert of experts.values()) {
    if (expert.id === hostId || !colleagueQuestions(expert).length) continue;
    const button = create("button", expert.name);
    button.type = "button";
    button.onclick = () => consult(expert);
    container.append(button);
  }
  byId("randomColleague").disabled = experts.size < 2;
  byId("consultations").hidden = !container.hasChildNodes();
}

function ask(question, requested) {
  if (!question.trim() || !experts.has(hostId) || exchangeInProgress) return;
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
  const sections = expert.sections;
  if (expert.id !== hostId && !followup && !colleaguesInTurn().includes(expert)) {
    consult();
    return;
  }
  const respond = () => {
    showMaterial(expert);
    pending = followup ? null : expert;
    const message = followup ? sections.Verdieping : `${sections.Antwoord} ${sections.Vraag}`;
    talk(expert, message, expert.id === hostId ? undefined : () => finishContribution(expert));
  };
  if (expert.id === hostId) respond();
  else if (followup) {
    exchangeInProgress = true;
    respond();
  } else invite(expert, respond);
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
  participated.clear();
  exchangeInProgress = false;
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
byId("randomColleague").onclick = () => consult();
byId("settings").onclick = () => {
  renderVoiceControls();
  byId("dialog").showModal();
};
if ("speechSynthesis" in window) speechSynthesis.addEventListener("voiceschanged", () => {
  if (byId("dialog").open) renderVoiceControls();
});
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
  if (exchangeInProgress) return;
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

async function profileFiles() {
  let published = [];
  try {
    const index = await fetch("templates/index.json", {cache: "no-cache"});
    if (index.ok) {
      const files = await index.json();
      if (Array.isArray(files)) published = files;
    }
  } catch {
    // The repository listing can still supply paths when the index is unavailable.
  }
  const repo = document.querySelector('meta[name="github-repository"]')?.content;
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return published;
  try {
    const source = await fetch(`https://api.github.com/repos/${repo}/git/trees/HEAD?recursive=1`, {
      signal: AbortSignal.timeout(3500)
    });
    if (!source.ok) return published;
    const {tree} = await source.json();
    const archived = new Set(["nora.md", "david.md", "samira.md"]);
    const scanned = tree.filter(item => item.type === "blob" && /^templates\/.+\.md$/i.test(item.path))
      .map(item => item.path.slice("templates/".length))
      .filter(file => !archived.has(file.toLowerCase()));
    return [...new Set([...published, ...scanned])];
  } catch {
    return published;
  }
}

async function initialize() {
  for (const prompt of ["Welke AI ontwikkelingen zijn relevant?", "Welke toetsvorm past hierbij?", "Hoe kan ik AI inzetten?", "Hoe ontwerp ik leeractiviteiten?"]) {
    const button = create("button", prompt);
    button.onclick = () => ask(prompt);
    byId("suggestions").append(button);
  }
  try {
    const files = await profileFiles();
    const notices = [];
    const results = await Promise.allSettled(files.map(async file => {
      const path = file.split("/").map(encodeURIComponent).join("/");
      const response = await fetch(`templates/${path}`, {cache: "no-cache"});
      if (!response.ok) throw new Error(`Profiel ophalen mislukt: ${file}`);
      return readTemplate(await response.text());
    }));
    results.forEach((result, index) => {
      if (result.status === "fulfilled" && !experts.has(result.value.id)) {
        experts.set(result.value.id, result.value);
      } else {
        notices.push(`${files[index]}: ${result.reason?.message || "dit id bestaat al"}`);
      }
    });
    if (!experts.has(hostId)) throw new Error("Het profiel van PeterAI ontbreekt.");
    renderTiles();
    renderConsultations();
    byId("profileStatus").textContent = [`${experts.size} profielen geladen.`, ...notices].join(" ");
    reset();
  } catch (error) {
    addMessage("AvatarAI", "De gesprekssjablonen konden niet worden geladen. Vernieuw de pagina.");
  }
}

initialize();
