// Alle morsomme tekster samlet på ett sted, så de er lette å finpusse.

export const TITLE = 'JULESTRESS';
export const SUBTITLE = 'Minispill, tidspress og null verdighet.';

export const EMOJIS = [
  '🎅', '🦌', '🍺', '👹', '⛄', '🐷', '🤡', '💀', '🎄', '🥨', '🌶️', '🐸',
  '🦆', '🍖', '🧀', '🤠', '👽', '🐙', '🦄', '🌭', '🥴', '🤖', '🐻', '🦉',
];

export const LOBBY_TIPS = [
  'Tips: Les instruksjonene. Ja, faktisk les dem.',
  'Feiler du, blir du sendt tilbake ett spill. Akkurat som julen sender deg tilbake til barndomstraumene.',
  'Hold telefonen med begge hender. Ølet kan vente. Litt.',
  'Skru opp lyden. Alt blir 12 % morsommere og 40 % mer stressende.',
  'Den som vinner, får evig ære. Den som taper, får høre om det til neste jul.',
  'Ikke skyld på telefonen. Det er deg.',
  'Pulsen din er allerede høy. Den skal bli høyere.',
  'Femten minutter. Det er kortere enn en julemiddag med svigerfamilien, men føles lengre.',
  'Ingen dømmer deg. Jo, alle dømmer deg.',
  'Husk: Det er bare et spill. Et spill du kommer til å tape.',
];

export const PRAISE = [
  'RÅTT!', 'Fy søren!', 'Den satt!', 'Edru-nivå!', 'Ren magi!', 'Bestemor er stolt!',
  'Ikke verst, fyllik!', 'Smooth som julebrus!', 'Legende!', 'Hvem er du?!',
  'Kald som en julenatt!', 'Stressmestring: 10/10',
];

export const ROASTS = [
  'Tenk over livsvalgene dine.',
  'Leveren din ringte. Den gir opp.',
  'Bestemor hadde klart den. Og hun er død.',
  'Selv nissen er flau på dine vegne.',
  'Like skuffende som myke pakker.',
  'Har du vurdert strikking som hobby?',
  'Reaksjonsevnen til en påkjørt elg.',
  'Du spiller som om du har votter på.',
  'Mamma ringte. Hun er ikke overrasket.',
  'Det var … et valg.',
  'Nå er det sikkert telefonens feil, ja?',
  'Dette går rett i julebrevet.',
  'Gutta ser på deg. Og de ler.',
  'Sjelden har noen feilet så selvsikkert.',
  'Vi sier ikke at du er full. Men du er full.',
  'Du er grunnen til at det står bruksanvisning på sjampo.',
  'Julestresset vinner. Igjen.',
  'Svigermor hadde klart den. Og hun klager på alt.',
  'Dette er grunnen til at du ikke får arve.',
  'Selv januar-depresjonen har mer driv enn deg.',
  'Du har samme presisjon som en nisse i fylla på julaften.',
  'Kredittkortregningen i januar kommer til å svi mindre enn dette.',
];

export const TRY_AGAIN = '↩ Prøv igjen (ny variant)';
export const backTo = (n) => `↩ Tilbake til spill ${n}`;

export const COUNTDOWN_LINES = [
  'Gjør deg klar!',
  'Fingrene på plass!',
  'Sett fra deg ølet!',
  'Pulsen stiger …',
  'Puster du? Pust.',
  'Nå blir det stress!',
];

// Linje på resultatskjermen, ut fra plassering.
export function resultLine(place, count) {
  if (place === 1) return 'Du er immun mot julestress. Evig ære – i hvert fall til neste jul.';
  if (place === 2) return 'Først blant taperne! Så nær, og likevel så fjern.';
  if (place === 3) return 'Bronse er også et metall. Nederst på pallen, men på pallen.';
  if (place === count && count >= 3) return 'Sistemann! Julestresset tok deg. Du må holde tale.';
  return 'Midt på treet. Som juletreet. Og like pyntet.';
}

export const AWARDS = {
  fails: (row) => ({ icon: '💥', title: 'Tilbakefall-prisen', text: `${row.emoji} ${row.name} – sendt tilbake ${row.fails} ganger` }),
  sharp: (row) => ({ icon: '🎯', title: 'Skarpskytter-prisen', text: `${row.emoji} ${row.name} – bare ${row.fails} bom` }),
  last: (row) => ({ icon: '🐌', title: 'Snegle-prisen', text: `${row.emoji} ${row.name} – må holde tale` }),
};

// Varsel til alle når ledelsen skifter (aldri når noen kommer i mål).
export const leadYou = () => '👑 Du har tatt ledelsen!';
export const leadLost = (lead) => `😱 ${lead.emoji} ${lead.name} tok ledelsen fra deg!`;
export const leadOther = (lead) => `👑 ${lead.emoji} ${lead.name} har tatt ledelsen!`;

// Tickeren på storskjermen.
export function tickerText(ev, gameName) {
  const who = `${ev.emoji} ${ev.name}`;
  switch (ev.type) {
    case 'join':
      return `${who} er med!`;
    case 'fail':
      return gameName ? `💥 ${who} bommet på «${gameName}» og ble sendt tilbake` : `💥 ${who} ble sendt tilbake`;
    case 'close':
      return `🔥 ${who} har bare ${ev.left} spill igjen!`;
    case 'lead':
      return `👑 ${who} tar ledelsen!`;
    default:
      return '';
  }
}
