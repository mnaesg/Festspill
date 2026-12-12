// Firebase-oppsett fra Firebase-konsollen (prosjektet «julestress»). Verdiene er
// ikke hemmelige; de havner uansett i nettleseren. Tilgangen styres av
// databasereglene i database.rules.json. Står apiKey tom, kjører spillet i
// demo-modus (bare faner i samme nettleser kan spille sammen).
export const firebaseConfig = {
  apiKey: 'AIzaSyBMeZ0_6g7oD7Rjy7hSnsvUwYLzC1_FJqE',
  authDomain: 'julestress.firebaseapp.com',
  databaseURL: 'https://julestress-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'julestress',
  storageBucket: 'julestress.firebasestorage.app',
  messagingSenderId: '430283037892',
  appId: '1:430283037892:web:06b75a4edb2d6968c43d91',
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
