# Juleøl-OL 🍺🎄

Et partyspill for mobil. Deltakerne scanner en QR-kode på TV-en, venter i
lobbyen til verten trykker start, og etter en nedtelling fra 10 er det
førstemann til mølla gjennom 15 korte minispill. Ingen venter på hverandre
mellom spillene. Bommer du på et minispill, blir du sendt tilbake til
forrige spill.

Når første spiller er i mål, er runden over. Resten rangeres etter hvor langt
de har kommet: den som ligger nest best an blir nummer 2, og så videre.

## Slik fungerer det

| Hvem | Side | Hva skjer |
| --- | --- | --- |
| Verten | `host.html` på TV-en | QR-kode, hvem som er med, startknapp, nedtelling, live «veddeløpsbane», pall og priser |
| Deltakerne | `index.html` (via QR-koden) | Kallenavn og figur → venteskjerm → nedtelling → minispill → resultat |

- **Samme minispill for alle**, men hver spiller får sin egen rekkefølge.
- **Feil = tilbake ett spill** (på første spill prøver man bare på nytt). For
  hver gang man feiler på samme spill, blir det litt lettere, så ingen blir
  sittende fast.
- **Førstemann i mål vinner.** Verten kan også avslutte runden manuelt. Da
  vinner den som har kommet lengst.
- **«Ny runde»** beholder alle spillerne. Det trekkes nye minispill og nye
  rekkefølger. **«Nullstill»** fjerner alle.
- Oppdaterer en spiller siden ved et uhell, fortsetter hen der hen slapp.
  Kommer noen for sent, kan de bli med, men klokka har gått.

### De 16 minispillene

Hver runde trekker 15 av disse (antallet kan endres under ⚙ Innstillinger på TV-en):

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
  `balanse`, `skjenk`, `ikketrykk`, `piler` eller `kalender`. Legg til
  `&niva=2` for den lettere varianten man får etter to feil.

Lokalt trengs bare en enkel webserver, for eksempel `npx http-server -p 8080 .`.
Gå så til `http://localhost:8080/`.

## Oppsett før festen (ca. 15 minutter)

For at telefonene skal snakke med TV-en trengs to gratis ting: et sted å
publisere sidene (GitHub Pages) og en sanntidsdatabase (Firebase).
Gratisplanen til Firebase tåler 100 samtidige tilkoblinger, så 15 personer
er ingen sak.

### 1. Firebase

1. Gå til <https://console.firebase.google.com> og logg inn med en Google-konto.
2. **Create a project**, for eksempel `juleol-ol`. Google Analytics trengs ikke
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
   `https://mnaesg.github.io/festspill/`, og storskjermen på
   `https://mnaesg.github.io/festspill/host.html`.

### 3. Test med ekte telefoner

Åpne `host.html` på PC-en du skal bruke på festen, scan QR-koden med to
telefoner og kjør en kort runde. Under ⚙ Innstillinger kan du sette antall
minispill til 3, så det går fort.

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
  musa står i ro. Rør musa for å få dem fram igjen.

## Feilsøking

| Problem | Løsning |
| --- | --- |
| Lilla «DEMO-MODUS»-banner | `js/config.js` er tom. Se steg 1.8. |
| «Anonym innlogging er ikke slått på» | Steg 1.5. |
| «Databasereglene mangler» / permission denied | Steg 1.4. |
| «Rommet er opptatt» på TV-en | Rommet ble opprettet i en annen nettleser. Bruk den, trykk «Lag nytt rom» (QR-koden oppdateres av seg selv), eller slett `rooms/juleol/hostUid` under Realtime Database → Data. |
| En spiller henger | Oppdater siden. Spilleren fortsetter der hen var. |
| Noen har forlatt festen | Hold musa over navnet i lobbyen og trykk ✕. |

## Tilpasse spillet

- **Tekster, vitser og stikk:** alt står i [`js/tekster.js`](js/tekster.js):
  tittel, tips i lobbyen, ros, «roasts» ved feil, resultatlinjer og priser.
- **Antall minispill og hvilke som er med:** ⚙ Innstillinger på TV-en. Valget
  huskes i nettleseren.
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
node tests/e2e/flow.cjs                   # hele flyten med TV + 3 spillere (demo-modus)
```

Med Firebase-emulatoren (`firebase emulators:start --only auth,database`) kan
flyten og databasereglene testes mot ekte Firebase-kode:

```bash
EMU=1 node tests/e2e/flow.cjs
node tests/e2e/rules.cjs
```

## Lisenser

Se [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for Firebase JS SDK
(Apache-2.0), qrcode-generator (MIT) og skrifttypen Lilita One (SIL OFL 1.1).
