# Expertkamer op GitHub Pages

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
