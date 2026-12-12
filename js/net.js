// Nettverkslaget. I ekte modus brukes Firebase Realtime Database med anonym
// innlogging. Uten Firebase-oppsett brukes en liten etterligning i nettleseren
// (localStorage + BroadcastChannel), så man kan teste med flere faner.
import { firebaseConfig } from './config.js';

const params = new URLSearchParams(location.search);

export function wantedMode() {
  if (params.has('demo')) return 'local';
  if (params.has('emu')) return 'emulator';
  return firebaseConfig.apiKey ? 'firebase' : 'local';
}

export async function connect() {
  const mode = wantedMode();
  return mode === 'local' ? connectLocal() : connectFirebase(mode === 'emulator');
}

// ---------------------------------------------------------------- Firebase

async function connectFirebase(emulator) {
  const [{ initializeApp }, fa, fd] = await Promise.all([
    import('./vendor/firebase/firebase-app.js'),
    import('./vendor/firebase/firebase-auth.js'),
    import('./vendor/firebase/firebase-database.js'),
  ]);
  const host = params.get('emu') || '127.0.0.1';
  const config =
    emulator && !firebaseConfig.apiKey
      ? { apiKey: 'demo-key', projectId: 'demo-festspill', databaseURL: `http://${host}:9000?ns=demo-festspill` }
      : firebaseConfig;
  const app = initializeApp(config);
  const auth = fa.getAuth(app);
  const db = fd.getDatabase(app);
  if (emulator) {
    fa.connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    fd.connectDatabaseEmulator(db, host, 9000);
  }

  // Gjenbruk den anonyme brukeren fra forrige gang, så man beholder plassen sin.
  await auth.authStateReady();
  const user = auth.currentUser || (await fa.signInAnonymously(auth)).user;

  let offset = 0;
  fd.onValue(fd.ref(db, '.info/serverTimeOffset'), (s) => {
    offset = s.val() || 0;
  });
  const connectedRef = fd.ref(db, '.info/connected');
  const ref = (path) => fd.ref(db, path);

  return {
    mode: emulator ? 'emulator' : 'firebase',
    uid: user.uid,
    TS: fd.serverTimestamp(),
    now: () => Date.now() + offset,
    on(path, cb) {
      return fd.onValue(ref(path), (s) => cb(s.val()), (err) => console.warn('Lesefeil', path, err));
    },
    get: (path) => fd.get(ref(path)).then((s) => s.val()),
    set: (path, val) => fd.set(ref(path), val),
    update: (path, val) => fd.update(ref(path), val),
    remove: (path) => fd.remove(ref(path)),
    // Setter verdien bare hvis den er tom. Returnerer verdien som faktisk står der.
    async claim(path, value) {
      try {
        const res = await fd.runTransaction(ref(path), (cur) => (cur === null ? value : undefined), {
          applyLocally: false,
        });
        return res.snapshot.val();
      } catch (err) {
        console.warn('Kunne ikke ta rommet', err);
        return fd.get(ref(path)).then((s) => s.val());
      }
    },
    // Markerer at man er tilkoblet, og at man blir frakoblet hvis nettet forsvinner.
    presence(path) {
      const r = ref(path);
      const unsub = fd.onValue(connectedRef, (s) => {
        if (s.val() !== true) return;
        fd.onDisconnect(r)
          .set(false)
          .then(() => fd.set(r, true))
          .catch(() => {});
      });
      return () => {
        unsub();
        fd.onDisconnect(r).cancel().catch(() => {});
      };
    },
    onConnected(cb) {
      return fd.onValue(connectedRef, (s) => cb(s.val() === true));
    },
  };
}

// ---------------------------------------------------------------- Demo-modus

const DB_KEY = 'festspill-demo:';
const UID_KEY = 'festspill-demo-uid';

function splitPath(path) {
  return String(path).split('/').filter(Boolean);
}

function getAt(tree, path) {
  let node = tree;
  for (const key of splitPath(path)) {
    if (node === null || typeof node !== 'object' || !(key in node)) return null;
    node = node[key];
  }
  return node === undefined ? null : node;
}

function setAt(tree, path, value) {
  const keys = splitPath(path);
  const last = keys.pop();
  const trail = [];
  let node = tree;
  for (const key of keys) {
    if (node[key] === null || typeof node[key] !== 'object') {
      if (value === null) return;
      node[key] = {};
    }
    trail.push([node, key]);
    node = node[key];
  }
  if (value === null) delete node[last];
  else node[last] = value;
  // Rydd bort tomme foreldre, slik Firebase gjør.
  for (let i = trail.length - 1; i >= 0; i--) {
    const [parent, key] = trail[i];
    if (Object.keys(parent[key]).length === 0) delete parent[key];
    else break;
  }
}

// Databasen lagres i biter (én per spiller, én for rommets tilstand osv.), så
// faner som skriver samtidig ikke overskriver hverandres endringer.
function bucketsOf(tree) {
  const out = new Map();
  const isObj = (v) => v !== null && typeof v === 'object';
  for (const [top, topVal] of Object.entries(tree)) {
    if (top !== 'rooms' || !isObj(topVal)) {
      out.set(top, topVal);
      continue;
    }
    for (const [room, roomVal] of Object.entries(topVal)) {
      if (!isObj(roomVal)) {
        out.set(`rooms/${room}`, roomVal);
        continue;
      }
      for (const [key, val] of Object.entries(roomVal)) {
        if (key === 'players' && isObj(val)) {
          for (const [uid, p] of Object.entries(val)) out.set(`rooms/${room}/players/${uid}`, p);
        } else {
          out.set(`rooms/${room}/${key}`, val);
        }
      }
    }
  }
  return out;
}

function readTree() {
  const tree = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(DB_KEY)) continue;
    try {
      setAt(tree, key.slice(DB_KEY.length), JSON.parse(localStorage.getItem(key)));
    } catch {
      // Ødelagt bit – hopp over.
    }
  }
  return tree;
}

function writeTree(before, after) {
  const a = bucketsOf(before);
  const b = bucketsOf(after);
  for (const [key, val] of b) {
    const json = JSON.stringify(val);
    if (JSON.stringify(a.get(key)) !== json) localStorage.setItem(DB_KEY + key, json);
  }
  for (const key of a.keys()) if (!b.has(key)) localStorage.removeItem(DB_KEY + key);
}

async function connectLocal() {
  const TS = { '.sv': 'timestamp' };
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('festspill-demo') : null;
  const subs = new Set();
  const read = readTree;
  let tree = read();

  // Hver fane er sin egen spiller. En duplisert fane arver sessionStorage, så
  // vi spør de andre fanene om id-en allerede er i bruk.
  let uid = sessionStorage.getItem(UID_KEY);
  const newUid = () => 'demo-' + Math.random().toString(36).slice(2, 10);
  if (!uid) uid = newUid();
  let settled = false;

  const resolve = (val) => {
    if (val === null || val === undefined) return null;
    if (Array.isArray(val)) return val.map(resolve);
    if (typeof val === 'object') {
      if (val['.sv'] === 'timestamp') return Date.now();
      const out = {};
      for (const [k, v] of Object.entries(val)) {
        const r = resolve(v);
        if (r !== null) out[k] = r;
      }
      return out;
    }
    return val;
  };

  const notify = () => {
    for (const s of subs) {
      const v = getAt(tree, s.path);
      const json = JSON.stringify(v);
      if (json !== s.last) {
        s.last = json;
        s.cb(v === null ? null : JSON.parse(json));
      }
    }
  };

  const commit = (mutate) => {
    const before = read();
    tree = JSON.parse(JSON.stringify(before));
    mutate(tree);
    writeTree(before, tree);
    notify();
    if (chan) chan.postMessage({ type: 'changed' });
    return Promise.resolve();
  };

  const refresh = () => {
    tree = read();
    notify();
  };
  if (chan) {
    chan.onmessage = (e) => {
      const msg = e.data || {};
      if (msg.type === 'changed') refresh();
      else if (msg.type === 'who' && msg.uid === uid && settled) chan.postMessage({ type: 'mine', uid });
      else if (msg.type === 'mine' && msg.uid === uid && !settled) uid = newUid();
    };
    chan.postMessage({ type: 'who', uid });
    await new Promise((r) => setTimeout(r, 200));
  }
  settled = true;
  sessionStorage.setItem(UID_KEY, uid);
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key.startsWith(DB_KEY)) refresh();
  });

  return {
    mode: 'local',
    uid,
    TS,
    now: () => Date.now(),
    on(path, cb) {
      const sub = { path, cb, last: undefined };
      subs.add(sub);
      queueMicrotask(() => {
        if (!subs.has(sub)) return;
        const v = getAt(tree, path);
        sub.last = JSON.stringify(v);
        cb(v === null ? null : JSON.parse(sub.last));
      });
      return () => subs.delete(sub);
    },
    get: (path) => Promise.resolve(getAt(read(), path)),
    set: (path, val) => commit((t) => setAt(t, path, resolve(val))),
    update: (path, val) =>
      commit((t) => {
        for (const [k, v] of Object.entries(val)) setAt(t, `${path}/${k}`, resolve(v));
      }),
    remove: (path) => commit((t) => setAt(t, path, null)),
    // I demo-modus er alle til å stole på: den som spør, får rommet.
    async claim(path, value) {
      await commit((t) => setAt(t, path, value));
      return value;
    },
    presence(path) {
      const off = () => commit((t) => getAt(t, splitPath(path).slice(0, -1).join('/')) && setAt(t, path, false));
      commit((t) => setAt(t, path, true));
      window.addEventListener('pagehide', off);
      return () => window.removeEventListener('pagehide', off);
    },
    onConnected(cb) {
      queueMicrotask(() => cb(true));
      return () => {};
    },
  };
}
