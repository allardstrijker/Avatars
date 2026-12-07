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
let speech = false;
let utterance;
let cancelPlayback;
const recordingPlayer = byId("recordingPlayer");
const claudeId = "claude";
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
  return {...fields, sections};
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
    tile.onclick = () => giveTurn(expert);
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
    meta.append(create("strong", expert.name), create("small", expert.id === hostId ? "Expert" : expert.expertise || expert.role));
    tile.append(portrait, meta);
    tiles.set(expert.id, tile);
    byId("stage").append(tile);
    const row = create("div");
    const modelStatus = create("p");
    modelStatus.className = "modelStatus";
    let cleanup;
    const removeModel = modelAvatars.mount(portrait, expert, (loaded, message) => {
      modelStatus.textContent = `${expert.name}: ${message}`;
      if (!loaded) cleanup = avatar3D.mount(portrait, appearance, index);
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
  return entry;
}

function stopTalking() {
  clearTimeout(idleTimer);
  if (speakingTile) {
    speakingTile.classList.remove("speaking");
    speakingTile.querySelector("video")?.pause();
    modelAvatars.update(speakingTile.querySelector(".portrait"));
    speakingTile = null;
  }
  stopAudio();
}

function stopAudio() {
  cancelPlayback?.();
  cancelPlayback = undefined;
  if (utterance) {
    utterance.onend = null;
    utterance.onerror = null;
    utterance = undefined;
    speechSynthesis.cancel();
  }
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
  const names = gender === "man" ? /\b(frank|maarten|arnaud|bart|xander|male)\b/i :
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

function recordingFor(expert, key) {
  if (!key) return;
  for (const line of (expert.sections.Audio || "").split(/\r?\n/)) {
    const [label, raw] = line.split(/:(.*)/s);
    const filename = raw?.trim();
    if (label.trim() === key && /^[^/\\]+\.(mp3|wav|m4a|ogg)$/i.test(filename || "")) {
      return `Audio/${encodeURIComponent(filename)}`;
    }
  }
}

function playSpeech(expert, message, clip, complete, failed) {
  function speakText() {
    if (!("speechSynthesis" in window)) {
      failed();
      return;
    }
    const voice = voiceFor(expert, dutchVoices());
    utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = voice?.lang || "nl-NL";
    if (voice) utterance.voice = voice;
    utterance.onend = complete;
    utterance.onerror = failed;
    speechSynthesis.speak(utterance);
  }

  if (!clip) {
    speakText();
    return;
  }
  let waiting = true;
  function clean() {
    recordingPlayer.onended = null;
    recordingPlayer.onerror = null;
    waiting = false;
  }
  function fallback() {
    if (!waiting) return;
    clean();
    recordingPlayer.pause();
    speakText();
  }
  cancelPlayback = () => {
    clean();
    recordingPlayer.pause();
  };
  recordingPlayer.onended = () => {
    clean();
    complete();
  };
  recordingPlayer.onerror = fallback;
  recordingPlayer.src = clip;
  recordingPlayer.play().catch(fallback);
}

let previousGesture;
function animateListener() {
  if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const listening = [];
  for (const tile of tiles.values()) {
    if (tile === speakingTile) continue;
    const portrait = tile.querySelector(".portrait");
    if (!portrait || portrait.querySelector("video")) continue;
    const bounds = portrait.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= innerHeight || bounds.right <= 0 || bounds.left >= innerWidth) continue;
    const viewer = portrait.querySelector("model-viewer");
    if (viewer?.loaded || portrait.querySelector(".avatar3d:not([hidden])")) listening.push(portrait);
  }
  const portrait = pick(listening);
  if (!portrait) return;
  const hasModel = portrait.querySelector("model-viewer")?.loaded;
  const available = avatarGestures.names.filter(name => !hasModel || modelAvatars.supports(portrait, name));
  const alternatives = available.filter(name => name !== previousGesture);
  const name = pick(alternatives.length ? alternatives : available);
  if (!name) return;
  previousGesture = name;
  avatarGestures.begin(portrait, name, () => modelAvatars.update(portrait));
  modelAvatars.update(portrait);
}

function talk(expert, message, done, audioKey) {
  stopTalking();
  setActive(expert.id);
  const entry = addMessage(expert.name, message);
  const tile = tiles.get(expert.id);
  const clip = recordingFor(expert, audioKey);
  const currentTurn = turn;
  const replay = create("button", "Speel af");
  replay.type = "button";
  replay.className = "replay";
  replay.onclick = () => {
    if (speakingTile) return;
    stopAudio();
    playSpeech(expert, message, clip, () => { replay.textContent = "Speel af"; },
      () => { replay.textContent = "Probeer geluid opnieuw"; });
  };
  entry.append(replay);
  speakingTile = tile;
  avatarGestures.clear(tile.querySelector(".portrait"));
  tile.classList.add("speaking");
  tile.querySelector("video")?.play().catch(() => {});
  modelAvatars.update(tile.querySelector(".portrait"));
  const finish = () => {
    if (currentTurn !== turn || speakingTile !== tile) return;
    stopTalking();
    done?.();
  };
  if (speech) {
    idleTimer = setTimeout(finish, Math.max(10000, message.length * 140));
    playSpeech(expert, message, clip, finish, () => {
      byId("soundStatus").textContent = "Tik op Speel af bij het bericht om geluid opnieuw te proberen.";
      finish();
    });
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
  talk(expert, opening, next, "Opening");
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
  const colleagues = [...experts.values()].filter(expert => expert.id !== hostId && expert.id !== claudeId);
  const unused = colleagues.filter(expert => !participated.has(expert.id));
  if (unused.length) return unused;
  participated.clear();
  return colleagues;
}

function returnToChair() {
  exchangeInProgress = false;
  setActive(hostId);
}

function chairAfterClaude() {
  talk(experts.get(hostId), pick([
    "Dank je, Claude. Ik pak het weer op. Wie wil hierop reageren?",
    "Helder, Claude. Terug naar de tafel. Wie wil wat toevoegen?",
    "Goed, ik neem het weer over. Wie heeft er nog een vraag?"
  ]), returnToChair);
}

function claudeReply(done) {
  const claude = experts.get(claudeId);
  if (!claude) {
    done?.();
    return;
  }
  const lines = listItems(claude.sections.Reacties);
  talk(claude, pick(lines) || "Ja, daar zit wat in. Of het straks zo uitpakt, weten we nog niet.", done);
}

function finishContribution(expert, answer = "") {
  const host = experts.get(hostId);
  const thanks = pick(listItems(expert.sections.Bedankjes)) || `Thanks, ${expert.name}.`;
  const refer = experts.has(claudeId) && Math.random() < .6;
  const request = refer ? pick(["Ik vraag het ook even aan Claude.", "Claude, hoe zie jij dat?", "Even bij Claude checken."]) : "";
  talk(host, [answer, thanks, request].filter(Boolean).join(" "),
    refer ? () => claudeReply(chairAfterClaude) : returnToChair);
}

function consult(preferred) {
  if (!preferred && exchangeInProgress) return;
  const eligible = preferred ? [preferred] : colleaguesInTurn();
  const canAsk = eligible.filter(expert => colleagueQuestions(expert).length);
  const expert = preferred || pick(canAsk) || pick(eligible);
  if (!expert) return;
  const questions = colleagueQuestions(expert);
  const question = pick(questions);
  const index = questions.indexOf(question);
  const answers = listItems(expert.sections["Adviezen PeterAI"]);
  const answer = answers[index] || expert.sections["Advies PeterAI"] || experts.get(hostId).sections.Antwoord;
  turn++;
  exchangeInProgress = true;
  const contribution = () => introduce(expert, () => {
    participated.add(expert.id);
    showMaterial(expert);
    if (question) {
      talk(expert, question, () => finishContribution(expert, answer), `Collegavraag ${index + 1}`);
    } else {
      talk(expert, expert.sections.Antwoord, () => finishContribution(expert), "Antwoord");
    }
  });
  if (preferred) contribution();
  else talk(experts.get(hostId), `${expert.name}, kun jij hier iets over zeggen?`, contribution);
}

function giveTurn(expert) {
  if (expert.id === claudeId) {
    turn++;
    exchangeInProgress = false;
    claudeReply(chairAfterClaude);
    return;
  }
  if (expert.id === hostId) {
    turn++;
    exchangeInProgress = false;
    showMaterial(expert);
    talk(expert, expert.sections.Antwoord, undefined, "Antwoord");
    return;
  }
  turn++;
  exchangeInProgress = true;
  introduce(expert, () => {
    participated.add(expert.id);
    showMaterial(expert);
    talk(expert, expert.sections.Antwoord, () => finishContribution(expert), "Antwoord");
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

function ask(question) {
  if (!question.trim() || !experts.has(hostId)) return;
  turn++;
  exchangeInProgress = false;
  addMessage("Jij", question, true);
  if (experts.has(claudeId)) claudeReply(chairAfterClaude);
  else talk(experts.get(hostId), "Claude is er nog niet bij. Kijk even of zijn profiel is geladen.");
}

function clearMaterial() {
  byId("material").textContent = "Hier verschijnen toelichtingen en afbeeldingen van de experts.";
  byId("clear").hidden = true;
}

function reset() {
  turn++;
  stopTalking();
  introduced.clear();
  participated.clear();
  exchangeInProgress = false;
  setActive(hostId);
  byId("messages").replaceChildren();
  byId("question").value = "";
  showMaterial(experts.get(hostId));
  addMessage(experts.get(hostId).name, "Hoi allemaal. Ik zit vandaag voor. Waar zullen we mee beginnen?");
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
byId("speech").onclick = event => {
  speech = !speech;
  event.currentTarget.textContent = speech ? "Geluid uit" : "Geluid aan";
  event.currentTarget.setAttribute("aria-pressed", String(speech));
  const status = byId("soundStatus");
  if (speech) {
    status.textContent = "Geluid staat aan. Kies een collega of stel een vraag.";
    if (!speakingTile) {
      recordingPlayer.src = "Audio/stilte.mp3";
      recordingPlayer.play().catch(() => {
        status.textContent = "Geluid staat aan. Tik zo nodig op Speel af bij het bericht.";
      });
    }
    if ("speechSynthesis" in window) speechSynthesis.resume();
  } else {
    stopTalking();
    returnToChair();
    status.textContent = "";
  }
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
  for (const prompt of ["Welke AI tool neem je mee op reis?", "Waar wandel jij graag?", "Welke vogel hoor je nu?", "Wat valt je buiten op?"]) {
    const button = create("button", prompt);
    button.onclick = () => ask(prompt);
    byId("suggestions").append(button);
  }
  try {
    const files = [...new Set([...(await profileFiles()), "claude.md"])];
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
    setInterval(animateListener, 10000);
  } catch (error) {
    addMessage("AvatarAI", "De gesprekssjablonen konden niet worden geladen. Vernieuw de pagina.");
  }
}

initialize();
