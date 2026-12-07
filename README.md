# AvatarAI op GitHub Pages

1. Plaats de uitgepakte bestanden in de hoofdmap van je repository. Neem ook de verborgen map `.github` mee. Laat je eigen bestanden in `models` en bestaande profielen in `templates` staan.
2. Kies eenmalig **Settings**, **Pages**, **Source**, **GitHub Actions**. Open daarna **Actions** en start **AvatarAI publiceren** op de standaardbranch als er nog geen publicatie loopt.
3. Bij een volgende wijziging op de standaardbranch inventariseert de workflow alle Markdownprofielen in `templates` opnieuw en publiceert de bijgewerkte site. Er hoeft geen lijst met namen in de JavaScriptcode te worden bijgehouden.

De toepassing draait in de browser. Open voor een lokale test de map via een lokale webserver, bijvoorbeeld met `python -m http.server 8000`, en ga naar `http://localhost:8000/`.

## Sjablonen en afbeeldingen

Pas een van de Markdownbestanden in `templates` aan om standaardinhoud voor iedereen te wijzigen. Gebruik in de sectie **Materiaal** een relatief pad vanaf `index.html`. Zet afbeeldingen in `images` en gebruik bijvoorbeeld `![Beschrijving](./images/alignment.png)`. Nieuwe profielen in `templates` komen bij de volgende publicatie automatisch beschikbaar. Import via **Instellingen** geldt voor de huidige sessie.

Bij openbare publicatie zijn de meegeleverde bestanden direct toegankelijk. Gebruik daarom voor openbaar lesmateriaal alleen teksten en afbeeldingen die je openbaar mag delen.

## 3D avatars

De ingebouwde gezichten worden rechtstreeks in WebGL getekend. Er zijn geen externe modellen of bibliotheken nodig. Tijdens een spreekbeurt bewegen de mond en het hoofd. Deze animatie volgt de spreekbeurt op tijd en bevat geen lipsynchronisatie per klank. Bij verminderde beweging blijven de 3D gezichten stil. Als WebGL niet beschikbaar is gebruikt de app de eenvoudige portretten.

## Collegiale consultatie

PeterAI is de hoofdexpert. De collega’s kunnen met een openingswoord deelnemen aan het gesprek en PeterAI een vraag uit hun expertise stellen. Je kunt beide routes uitproberen: typ een eigen vraag of open **Vragen van collega’s aan PeterAI** en kies een collega.

De inhoud komt uit de Markdownbestanden. Per collega kun je een eerbetoon opnemen onder **Opening**, een lijst met vragen onder **Collegavragen**, optioneel bijbehorende antwoorden in dezelfde volgorde onder **Adviezen PeterAI** en een lijst met reacties onder **Bedankjes**. Gebruik per vraag, antwoord en reactie één regel met een opsommingsteken of volgnummer. Bestaande profielen met één vraag en antwoord onder **Collegavraag** en **Advies PeterAI** werken ook. Elk profiel heeft een uniek `id` nodig. De opening wordt één keer per gesprek getoond. Gebruik voor PeterAI zelf `templates/peterai.md` met `id: peterai`. De voorbeeldteksten kunnen worden aangevuld met concrete, geverifieerde projecten van Peter.

Met **Presentatieweergave** staan de avatars in een compacte balk boven het grotere presentatiescherm. Met **Gespreksweergave** keer je terug.

## Eigen GLB modellen

Voeg je bestanden toe aan de map [models](models/README.md) naast `index.html`. Bij een overeenkomst met de expert gebruikt AvatarAI je model. Tijdens het spreken speelt de eerste animatie uit het GLB bestand af, als die aanwezig is. Zonder animatie blijft het model stil. Als er geen model beschikbaar is of het laden mislukt, verschijnt het ingebouwde portret. Een video die je bij Instellingen kiest blijft voorrang krijgen.

De GLB weergave gebruikt de browsercomponent model viewer, die alleen wordt opgehaald als er een modelbestand gevonden wordt.

## Beurtverdeling

Klik op een portret om die collega direct het woord te geven. Een getypte vraag gaat naar Claude. Claude is een gesimuleerde gesprekspartner die reacties kiest uit `templates/claude.md`. Via **Vraag een willekeurige collega** blijft de beurtverdeling per ronde gelden. PeterAI bedankt de collega en vraagt regelmatig ook Claude om een reactie.

Voor een lokale test met gewijzigde profielbestanden kun je de index vernieuwen met `python3 scripts/index_profiles.py`.

## Uiterlijk per profiel

De waarden in de meegeleverde profielen zijn bewerkbare voorbeeldinstellingen voor een avatar. De bijbehorende gespreksonderwerpen en teksten zijn eveneens voorbeelden. Geef in de metadatakop `geslacht: man` of `geslacht: vrouw`, kleuren als zescijferige hexwaarden bij `haarkleur` en `huidskleur`, `haarlengte: kort`, `halflang`, `lang` of `kaal` en `bril: ja` of `nee`. Met `volgorde` bepaal je optioneel de plaats op het scherm. Een eigen GLB model heeft voorrang en toont zijn eigen uiterlijk.

AvatarAI probeert voor Allard standaard `models/allard.glb` en daarna `models/allard.gbd`. De tweede naam is bedoeld voor een bestand dat intern een geldig GLB model bevat. Een expliciete waarde bij `model` krijgt voorrang.

Verwijder bij een update de oude voorbeeldprofielen Nora, Samira en David uit de repository als ze niet in de teamlijst thuishoren. Behoud je eigen modellen en voeg aangepaste profielinhoud samen met de nieuwe metadata. Bij publicatie leest GitHub Actions alle beschikbare profielbestanden opnieuw in.

## Profielen, stemmen en GLB controleren

In **Instellingen** zie je hoeveel profielen zijn geladen, eventuele leesproblemen en welk model per collega is gebruikt. De applicatie combineert de gepubliceerde profielindex met de openbare bestandslijst van de repository bij uitwerking op GitHub Pages. Een nieuw profiel moet ook aanwezig zijn op de gepubliceerde site. Verander bij het hergebruiken van deze app in een andere repository de metadata `github-repository` in `index.html`. Een basisprofiel heeft alleen een uniek `id` en `name` nodig. Zonder uitgewerkte vragen gebruikt het een algemene bijdrage.

De browser kiest voor **man** of **vrouw** een herkenbare Nederlandse stem als die beschikbaar is. Je kunt zelf een stem selecteren in **Instellingen** of een exacte stemnaam opgeven in het profiel met `stem:`. Als er geen passende stem beschikbaar is, probeert de app de Nederlandse standaardstem. Beschikbare stemmen hangen af van je systeem en browser.

Plaats `vendor` naast `index.html`. Daar staat de versie van model viewer die deze toepassing gebruikt. Voor Allard probeert de applicatie eerst `models/allard.glb`, ook als de oude hoofdlettervariant nog in het profiel staat.

## 3D portretten in het gesprek

Allard en Caitlin worden standaard van dichtbij gekaderd. Babette wordt standaard vanuit de andere zijde bekeken. Voor andere modellen kun je in een profiel `modelkader: hoofd` of `modelkader: portret` kiezen. Met `modelhoek: 180` draai je de kijkrichting om en met `modelhoek: 0` zet je die terug.

AvatarAI gebruikt Gerrit als referentie voor nieuwe modellen. Kies een ingebed GLB bestand met het gezicht naar voren, mondvormen zoals `jawOpen` en oogvormen zoals `eyeBlinkLeft` en `eyeBlinkRight`. Gebruik `modelkader: hoofd` voor een model met een heel lichaam. De camera beweegt subtiel tijdens luisteren en spreken. Ondersteunde modellen knipperen in rust en krijgen mondbeweging tijdens de spreekbeurt. Eigen animaties in het bronmodel blijven bruikbaar. Met `modelmond: nee` sla je het toevoegen van gezichtsanimaties over. De mondbeweging volgt de spreekbeurt als geheel.

## Geluid

Zet **Geluid aan** op de iPhone. Als automatisch afspelen wordt geblokkeerd, tik na de spreekbeurt op **Speel af** onder het bericht. De app probeert eerst een gekoppelde opname en schakelt bij een fout over op de Nederlandse browserstem.

Zet opnamen in `Audio`. Koppel bestanden exact op naam in de sectie **Audio** van het profiel. Voorbeeld:

```markdown
## Audio
Opening: Caitlin_opening.mp3
Antwoord: Caitlin_antwoord.mp3
Collegavraag 1: Caitlin_vraag_1.mp3
```

De drie meegeleverde opnamen zijn synthetische Nederlandse voorbeeldstemmen bij de teksten uit het voorbeeldprofiel van Caitlin. Werk opname en tekst samen bij als je de spreektekst verandert.

PeterAI leidt de vergadering. Na een bijdrage of een reactie van Claude krijgt PeterAI weer de actieve beurt. De vier voorgestelde vragen zijn kort en wisselen AI, wandelen, vakantie en natuur af.

## Gezichtsreacties tijdens het luisteren

Elke tien seconden kiest AvatarAI een zichtbare 3D avatar die op dat moment luistert. De reactie duurt ongeveer twee seconden. Er wordt gekozen uit lachen, achterom kijken, omlaag kijken, aandachtig luisteren, ja knikken en nee schudden. Zodra die avatar gaat spreken, vervalt de luisterreactie.

Een GLB model met een ondersteund hoofdgewricht kan het hoofd zelf bewegen. Een model met lachvormen kan ook lachen. Bij een model zonder hoofdgewricht wordt de verandering van kijkrichting weergegeven via de camera. Lokale videoclips blijven buiten deze aansturing. In een verborgen tabblad of bij de systeemvoorkeur voor minder beweging start de app geen nieuwe luisterreactie.
