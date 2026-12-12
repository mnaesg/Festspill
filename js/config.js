// Firebase-oppsett. Lim inn verdiene fra Firebase-konsollen her (se README).
// Så lenge apiKey er tom, kjører spillet i demo-modus: da kan bare faner i
// samme nettleser spille sammen (fint for testing, ubrukelig på festen).
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  databaseURL: '',
  projectId: '',
  appId: '',
};

// Rommet QR-koden peker til hvis ingen ?rom= er gitt i adressen.
export const DEFAULT_ROOM = 'juleol';

// Antall minispill per runde (kan endres i innstillingene på storskjermen).
// 20 betyr alle minispillene.
export const DEFAULT_GAME_COUNT = 20;

// Hvor lenge en runde maks varer, i minutter (kan endres i innstillingene).
export const TIME_LIMIT_MINUTES = 15;

// Sekunder med nedtelling før spillet starter.
export const COUNTDOWN_SECONDS = 10;
