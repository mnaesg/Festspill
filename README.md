# Julestress 🎄😰

Et partyspill for mobil. Deltakerne scanner en QR-kode på TV-en, venter i
lobbyen til verten trykker start, og etter en nedtelling fra 10 kappes alle
gjennom 20 korte minispill. Ingen venter på hverandre mellom spillene.
Bommer du på et minispill, blir du sendt tilbake til forrige spill.

Alle spiller til de er i mål eller tiden (15 minutter) er ute. Den som er
raskest i mål vinner. De som ikke rakk alle spillene, rangeres etter hvor
langt de kom. Når ledelsen skifter, får alle et pling og et lite varsel på
telefonen. Det kommer ikke noe varsel når noen er i mål, så alle fortsetter
å kjempe.

## Slik fungerer det

| Hvem | Side | Hva skjer |
| --- | --- | --- |
| Verten | `host.html` på TV-en eller egen PC/mobil | QR-kode, hvem som er med, startknapp, nedtelling, live «veddeløpsbane», dashbord, pall og priser |
| Deltakerne | `index.html` (via QR-koden) | Kallenavn og figur → venteskjerm → nedtelling → minispill → «I mål» → resultat |

- **Samme minispill for alle**, men hver spiller får sin egen rekkefølge.
- **Feil = tilbake ett spill** (på første spill prøver man bare på nytt). For
  hver gang man feiler på samme spill, blir det litt lettere, så ingen blir
  sittende fast.
- **Runden varer til alle er i mål eller tiden er ute** (15 minutter som
  standard). Verten kan også avslutte manuelt. Rangering: i mål først (etter
  tid), så etter hvor langt man kom.
- **Den som kommer i mål** får en venteskjerm med tiden sin og stillingen
  live («Hysj! Ikke avslør noe.»), mens de andre spiller videre.
- **Varsel om lederskifte:** når noen tar ledelsen, plinger det hos alle:
  «👑 Pils-Per har tatt ledelsen!», «👑 Du har tatt ledelsen!» eller
  «😱 Pils-Per tok ledelsen fra deg!». Det sier ikke hvilket spill noen er på.
  Varselet kommer når en ny leder har holdt ledelsen i 1,5 sekund, og
  høyst hvert tredje sekund, så det ikke plinger i ett sett når flere ligger likt.
- **«Ny runde»** beholder alle spillerne. Det trekkes nye minispill og nye
  rekkefølger. **«Nullstill»** fjerner alle.
- Oppdaterer en spiller siden ved et uhell, fortsetter hen der hen slapp.
  Kommer noen for sent, kan de bli med, men klokka har gått.

### Vertens dashbord

Trykk **📊 Dashbord** (eller tasten **D**) på vertssiden for å se alle spillerne
i en tabell som oppdateres fortløpende:

- plassering og om telefonen er tilkoblet
- hvilket spill hver spiller er på nå (for eksempel «7/20 · 🌭 Pølse i brødet»),
  eller måltiden for dem som er i mål
- alle 20 spillene i spillerens egen rekkefølge, med ferdige (grønne), nåværende
  (gul ramme) og antall forsøk på spill som har krevd mer enn ett
- hvor lenge de har stått på det nåværende spillet (gult etter 1,5 minutt,
  rødt etter 3 minutter, så du ser hvem som sitter fast) og hvor mange forsøk
  de har brukt på det
- total tid, antall forsøk og antall bom
- ✕ for å fjerne noen som har forlatt festen, så runden kan bli ferdig når
  resten er i mål

På mobil vises hver spiller som et kort i stedet for en tabellrad.

**To skjermer:** Vil du ha storskjermen på TV-en og dashbordet på din egen
mobil eller PC, åpner du `host.html` som vanlig på den enheten du vil styre fra.
På den andre enheten åpner du `host.html?tilskuer` (eller trykker «Følg med som
tilskuer» når den sier at rommet er opptatt). Tilskueren viser alt, men kan ikke
starte eller avslutte runder. Med `?vis=dashbord` eller `?vis=tv` velger du hva
siden skal vise når den åpnes.

### De 20 minispillene

Hver runde bruker alle 20 (antallet og tidsgrensen kan endres under ⚙ Innstillinger):

| | Spill | Hva man gjør |
| --- | --- | --- |
| ⏱️ | Stopp klokka | Stopp på nøyaktig 5–8 sekunder. Tallene forsvinner etter 2 sekunder. |
| 🌭 | Pølse i brødet | Slipp den svingende pølsa ned i brødet, tre ganger på rad. |
| 🎨 | Fargeforvirring | Trykk på fargen ordet er skrevet med, eller ordet når det står ORDET. |
| 🚦 | Trykk på TRYKK | Trykk bare når det står TRYKK! (ikke TRYNE, TRIKK …). |
| 🧀 | Stable brunost | Stable 6 brunostskiver. Det som stikker utenfor, skjæres bort. |
| 🦌 | Tell elgene | Tell elgene som løper forbi, mens kyr, geiter og griser prøver å lure deg. |
| 👹 | Klask trollet | Klask 8 troll, men ikke bestemor eller nissen. |
| 🧠 | Husk rekkefølgen | «Simon sier» med 🧀🦌🍺🌮. |
| 🔍 | Finn den som skiller seg ut | Én figur er litt annerledes (🕐/🕑, 😐/😑 …). |
| 〰️ | Følg stien | Dra fingeren langs en svingete sti uten å treffe kanten. |
| 🎰 | Enarmet banditt | Stopp tre hjul på samme symbol. |
| 🍺 | Balanser ølen | Vipp telefonen så ølglasset holder seg i den grønne ringen. |
| 🍻 | Skjenk juleølet | Hold inne og slipp så ølet havner mellom strekene. |
| 🔴 | IKKE TRYKK! | Ikke rør skjermen, uansett hva den prøver å lure deg til. |
| ➡️ | Pil-panikk | Sveip dit pila peker, eller motsatt vei når det står MOTSATT. |
| 📅 | Julekalenderen | Åpne lukene fra 1 til 12 så fort du kan. |
| 🎩 | Hvor er nissen? | Nissen gjemmer seg under en kopp. Følg med mens koppene bytter plass. |
| 🍪 | Fang pepperkakene | Dra kurven og fang 10 pepperkaker, men ikke kull. |
| 🥁 | Hold takten | Trommen slår fire slag. Trykk så hver gang ringen treffer trommen, åtte slag. Du kan bomme to ganger. |
| 🃏 | Julememory | Finn de seks parene. Kortene vises et øyeblikk først. |

Fargespillet bruker ikke rødt og grønt sammen, slik at fargeblinde ikke
stiller med et handikap.

## Prøv det med en gang (uten oppsett)

Så lenge `js/config.js` er tom, kjører spillet i **demo-modus**. Da kan bare
faner i samme nettleser spille sammen, men det holder fint for å teste:

1. Åpne `host.html` i én fane (storskjermen).
2. Åpne `index.html` i et par andre faner (spillerne). Ikke dupliser fanen.
   Lim inn adressen i en ny fane.
3. Bli med i spillerfanene, og trykk START på storskjermen.

Andre nyttige adresser:

- `index.html?ov`: øvingsrunde med alle minispillene, uten nett og uten vert
  (`?ov&antall=5` for færre spill).
- `index.html?spill=polse`: ett minispill om og om igjen, fint for å kjenne på
  vanskelighetsgraden. Bytt ut `polse` med `stoppeklokke`, `farger`,
  `grontlys`, `brunost`, `elger`, `troll`, `simon`, `finn`, `sti`, `banditt`,
  `balanse`, `skjenk`, `ikketrykk`, `piler`, `kalender`, `nissen`,
  `pepperkaker`, `takt` eller `memory`. Legg til
  `&niva=2` for den lettere varianten man får etter to feil.

Lokalt trengs bare en enkel webserver, for eksempel `npx http-server -p 8080 .`.
Gå så til `http://localhost:8080/`.

## Oppsett før festen (ca. 15 minutter)

For at telefonene skal snakke med TV-en trengs to gratis ting: et sted å
publisere sidene (GitHub Pages) og en sanntidsdatabase (Firebase).
Gratisplanen til Firebase tåler 100 samtidige tilkoblinger, så ni (eller
tjue) personer er ingen sak.

### 1. Firebase

1. Gå til <https://console.firebase.google.com> og logg inn med en Google-konto.
2. **Create a project**, for eksempel `julestress`. Google Analytics trengs ikke
   og kan slås av.
3. I menyen til venstre: **Build → Realtime Database → Create database**.
   - Velg plassering **Belgium (europe-west1)**, som er nærmest Norge.
   - Velg **Start in locked mode**.
4. Gå til fanen **Rules** i databasen. Erstatt alt med innholdet i
   [`database.rules.json`](database.rules.json) og trykk **Publish**.
   (Ikke bruk «test mode». Den slutter å virke etter 30 dager, altså midt i
   desember.)
5. **Build → Authentication → Get started → Sign-in method → Anonymous →
   Enable → Save.** Spillerne logges da inn usynlig, så det går an å skille
   dem fra hverandre og hindre juks.
6. Samme sted: **Settings → Authorized domains → Add domain** og legg til
   `mnaesg.github.io`.
7. **Prosjektinnstillinger** (tannhjulet øverst til venstre) **→ General →
   Your apps → `</>` (Web)**. Gi appen et navn. Firebase Hosting trengs ikke.
   Du får da en `firebaseConfig`-blokk.
8. Kopier verdiene inn i [`js/config.js`](js/config.js), eller send dem til
   Claude, så legges de inn. Disse verdiene er ikke hemmelige, de havner
   uansett i nettleseren. Sjekk at `databaseURL` er med (den slutter på
   `europe-west1.firebasedatabase.app`). Mangler den, finner du den øverst i
   **Realtime Database → Data**.

### 2. GitHub Pages

1. Repoet må være **offentlig** for å bruke gratis GitHub Pages
   (**Settings → General → Danger Zone → Change visibility**).
2. **Settings → Pages → Build and deployment**: velg **Deploy from a branch**,
   branch `main` og mappe `/ (root)`. Lagre.
3. Etter et minutt eller to ligger spillet på
   `https://mnaesg.github.io/Festspill/`, og storskjermen på
   `https://mnaesg.github.io/Festspill/host.html`.

### 3. Test med ekte telefoner

Åpne `host.html` på PC-en du skal bruke på festen, scan QR-koden med to
telefoner og kjør en kort runde. Under ⚙ Innstillinger kan du sette antall
minispill til 3 og tidsgrensen til 5 minutter, så det går fort. Sett dem
tilbake til 20 spill og 15 minutter før festen.

Det lilla «DEMO-MODUS»-banneret skal **ikke** vises når Firebase er satt opp.

## Sjekkliste for festkvelden

- [ ] Koble PC-en til TV-en og åpne `host.html` i **samme nettleser som du
  testet med** (ikke privat vindu). Rommet «eies» av nettleseren som
  åpnet det først.
- [ ] Skru på lyd på TV-en. Nedtellingen piper, og vinneren får fanfare.
- [ ] Be alle skru opp lyden og scanne QR-koden. På iPhone dukker det opp et
  spørsmål om bevegelsessensor når man trykker «Bli med». Svar **Tillat**
  (det trengs til «Balanser ølen»).
- [ ] Vil du spille selv, scanner du QR-koden med din egen telefon. Du har
  10 sekunder fra du trykker START.
- [ ] Når alle er med: trykk **▶ START**. Knappene på TV-en gjemmer seg når
  musa står i ro (ikke på dashbordet). Rør musa for å få dem fram igjen.
- [ ] Følg med på **📊 Dashbord** (tasten D) for å se hvor alle er, eller bruk
  to skjermer som beskrevet under «Vertens dashbord».

## Feilsøking

| Problem | Løsning |
| --- | --- |
| Lilla «DEMO-MODUS»-banner | `js/config.js` er tom. Se steg 1.8. |
| «Anonym innlogging er ikke slått på» | Steg 1.5. |
| «Databasereglene mangler» / permission denied | Steg 1.4. |
| «Rommet er opptatt» på TV-en | Rommet ble opprettet i en annen nettleser. Bruk den, trykk «Lag nytt rom» (QR-koden oppdateres av seg selv), eller slett `rooms/juleol/hostUid` under Realtime Database → Data. |
| En spiller henger | Oppdater siden. Spilleren fortsetter der hen var. |
| Noen har forlatt festen | Trykk ✕ på raden deres i dashbordet (eller hold musa over navnet i lobbyen). Ellers venter runden på dem til tiden er ute. |

## Tilpasse spillet

- **Tekster, vitser og stikk:** alt står i [`js/tekster.js`](js/tekster.js):
  tittel, tips i lobbyen, ros, «roasts» ved feil, resultatlinjer og priser.
- **Antall minispill, tidsgrense og hvilke spill som er med:** ⚙ Innstillinger
  på vertssiden. Valget huskes i nettleseren. Standardverdiene står i
  `js/config.js` (`DEFAULT_GAME_COUNT`, `TIME_LIMIT_MINUTES`).
- **Vanskelighetsgrad:** øverst i hver fil i `js/games/` står tallene for fart,
  tidsfrister og toleranse. `api.level` (0–3) øker for hver feil på samme spill
  og gjør spillet lettere.
- **Nytt minispill:** lag en fil i `js/games/` etter samme mønster og legg den
  til i [`js/games/index.js`](js/games/index.js):

  ```js
  export default {
    id: 'mittspill',
    name: 'Mitt spill',
    emoji: '🎯',
    instruction: 'Kort forklaring som vises før spillet starter.',
    start(api) {
      const knapp = api.el('button', 'btn btn-go', null, 'Trykk!');
      api.on(knapp, 'pointerdown', () => api.win());
      api.timebar(5, () => api.fail('For treg!'));
    },
  };
  ```

  `api` gir blant annet `win()`, `fail(grunn)`, `timeout`, `loop`, `on`,
  `timebar`, `rand`, `pick`, `shuffle`, `sfx` og `tilt()`. Alt ryddes
  automatisk når spillet er over.

## Teknisk

- Helt statisk nettside: ingen byggesteg og ingen `npm install` for å kjøre.
- Firebase JS SDK 12.19.0 ligger i `js/vendor/firebase/`, så siden ikke er
  avhengig av Googles CDN.
- Data i databasen: kallenavn, figur og fremgang per spiller, under
  `rooms/<rom>/`. «Nullstill» sletter spillerne.
- Rommets navn er `juleol` (se `DEFAULT_ROOM` i `js/config.js`). Med
  `?rom=noeannet` kan man ha flere rom.

### Tester

```bash
npm test                                  # spillogikken (node --test)
npx http-server -p 8080 . &               # serve siden
export NODE_PATH=$(npm root -g)           # Playwright installert globalt
node tests/e2e/smoke.cjs                  # alle sider og minispill lastes uten feil
node tests/e2e/games.cjs                  # en robot vinner hvert minispill, og tabber gir tap
node tests/e2e/flow.cjs                   # hele flyten med vert + 3 spillere (demo-modus)
node tests/e2e/tv15.cjs                   # storskjermen med 15 spillere
```

Med Firebase-emulatoren (`firebase emulators:start --only auth,database`) kan
flyten og databasereglene testes mot ekte Firebase-kode:

```bash
EMU=1 node tests/e2e/flow.cjs
node tests/e2e/rules.cjs
node tests/e2e/nine.cjs                   # ni spillere samtidig gjennom alle 20 spillene
```

## Lisenser

Se [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for Firebase JS SDK
(Apache-2.0), qrcode-generator (MIT) og skrifttypen Lilita One (SIL OFL 1.1).
