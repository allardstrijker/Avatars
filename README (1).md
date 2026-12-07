<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AvatarAI | TLC Thema Team AI</title>
<link rel="stylesheet" href="style.css">
<script src="avatar3d.js" defer></script>
<script src="model-avatar.js" defer></script>
<script src="app.js" defer></script>
</head>
<body>
<header><div class="brand">AvatarAI</div><div class="tools"><button id="layout" aria-pressed="false">Presentatieweergave</button><button id="speech" aria-pressed="false">Spraak aan</button><button id="settings">Instellingen</button></div></header>
<main>
<section class="room" aria-labelledby="roomTitle">
<div class="intro"><h1 id="roomTitle">TLC Thema Team AI <span>- Collegiale consultatie</span></h1><p>Leg je vraag voor aan PeterAI. Hij kan een collega uitnodigen om mee te denken.</p><p class="legacy">Peter gaat na 30 jaar in dienst met pensioen. AvatarAI blijft als online kennisbasis voor collega’s.</p></div>
<div class="stage" id="stage"></div>
<section class="board"><div class="boardHeader"><h2>Presentatiescherm</h2><button id="clear" hidden>Sluiten</button></div><div id="material">Hier verschijnen toelichtingen en afbeeldingen van de experts.</div></section>
</section>
<aside aria-labelledby="chatTitle"><div class="chatHeader"><h2 id="chatTitle">Gesprek</h2><button id="reset">Nieuw gesprek</button></div>
<div id="messages" role="log" aria-label="Gespreksberichten"></div>
<div class="prompts"><div id="suggestions" class="suggestions"></div><details id="consultations"><summary>Vragen van collega’s aan PeterAI</summary><div id="colleagueQuestions" class="suggestions"></div></details></div>
<form id="ask"><label for="question">Jouw vraag</label><div class="compose"><input id="question" type="text" autocomplete="off" required maxlength="600" placeholder="Typ je vraag"><button class="primary">Verstuur</button></div></form></aside>
</main>
<dialog id="dialog"><form method="dialog" class="dialogHeader"><h2>Instellingen</h2><button>Gereed</button></form>
<p>Importeer Markdown met de velden id, name, role en keywords, gevolgd door de koppen Antwoord, Verdieping en Vraag. Gebruik Opening voor het eerbetoon, Collegavraag voor de vraag aan PeterAI en Advies PeterAI voor zijn antwoord. Download een voorbeeld om de indeling te zien.</p>
<label>Gesprekssjablonen <input id="import" type="file" accept=".md,text/markdown" multiple></label>
<a href="templates/nora.md" download>Voorbeeld downloaden</a>
<p>Kies optioneel per expert een lokale video. De video wordt gedempt afgespeeld zolang de expert actief spreekt.</p><div id="mediaControls"></div><p id="status" role="status"></p></dialog>
</body></html>
