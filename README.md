# AvatarAI op GitHub Pages

1. Maak een GitHub repository en upload de uitgepakte inhoud naar de hoofdmap van de branch `main`. Houd de map `templates` intact. Zorg dat `index.html` direct in de hoofdmap staat.
2. Open **Settings**, daarna **Pages**. Kies bij **Source** voor **Deploy from a branch**.
3. Kies **main** en **/(root)** en klik op **Save**.
4. Open de URL die GitHub in **Settings**, **Pages** toont zodra de publicatie klaar is.

De toepassing draait in de browser. Open voor een lokale test de map via een lokale webserver, bijvoorbeeld met `python -m http.server 8000`, en ga naar `http://localhost:8000/`.

## Sjablonen en afbeeldingen

Pas een van de vier Markdownbestanden in `templates` aan om standaardinhoud voor iedereen te wijzigen. Gebruik in de sectie **Materiaal** een relatief pad vanaf `index.html`. Voor een afbeelding in de hoofdmap gebruik je bijvoorbeeld `![Beschrijving](./alignment.png)`. Je kunt aanvullende experts toevoegen via **Instellingen** voor de huidige sessie.

Bij openbare publicatie zijn de meegeleverde bestanden direct toegankelijk. Gebruik daarom voor openbaar lesmateriaal alleen teksten en afbeeldingen die je openbaar mag delen.

## 3D avatars

De ingebouwde gezichten worden rechtstreeks in WebGL getekend. Er zijn geen externe modellen of bibliotheken nodig. Tijdens een spreekbeurt bewegen de mond en het hoofd. Deze animatie volgt de spreekbeurt op tijd en bevat geen lipsynchronisatie per klank. Bij verminderde beweging blijven de 3D gezichten stil. Als WebGL niet beschikbaar is gebruikt de app de eenvoudige portretten.

## Collegiale consultatie

PeterAI is de hoofdexpert. Nora, Samira en David kunnen met een openingswoord deelnemen aan het gesprek en PeterAI een vraag uit hun expertise stellen. Je kunt beide routes uitproberen: typ een eigen vraag of open **Vragen van collega’s aan PeterAI** en kies een collega.

De inhoud komt uit de Markdownbestanden. Per collega kun je een eerbetoon opnemen onder **Opening**, een vraag onder **Collegavraag** en een antwoord van PeterAI onder **Advies PeterAI**. De opening wordt één keer per gesprek getoond. Gebruik voor PeterAI zelf `templates/peterai.md` met `id: peterai`. De voorbeeldteksten kunnen worden aangevuld met concrete, geverifieerde projecten van Peter.

Met **Presentatieweergave** staan de avatars in een compacte balk boven het grotere presentatiescherm. Met **Gespreksweergave** keer je terug.

## Eigen GLB modellen

Voeg je bestanden toe aan de map [models](models/README.md) naast `index.html`. Bij een overeenkomst met de expert gebruikt AvatarAI je model. Tijdens het spreken speelt de eerste animatie uit het GLB bestand af, als die aanwezig is. Zonder animatie blijft het model stil. Als er geen model beschikbaar is of het laden mislukt, verschijnt het ingebouwde portret. Een video die je bij Instellingen kiest blijft voorrang krijgen.

De GLB weergave gebruikt de browsercomponent model viewer, die alleen wordt opgehaald als er een modelbestand gevonden wordt.
