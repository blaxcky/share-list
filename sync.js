import { databaseURL } from "./config.js";

const SDK = "https://www.gstatic.com/firebasejs/13.5.1";
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
// Lokal mit ?emulator gegen den Firebase-Emulator statt gegen die echte Datenbank.
const EMULATOR = LOCAL && new URLSearchParams(location.search).has("emulator");

export const isConfigured = EMULATOR || Boolean(databaseURL);

let ready;
function connect() {
  ready ??= (async () => {
    const [{ initializeApp }, api] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-database.js`),
    ]);
    const app = initializeApp({
      databaseURL: EMULATOR ? "http://127.0.0.1:9000?ns=demo-share-list-default-rtdb" : databaseURL,
    });
    return { api, db: api.getDatabase(app) };
  })();
  ready.catch(() => (ready = undefined)); // nächster Versuch darf neu laden
  return ready;
}

function randomId() {
  const digits = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(digits, (n) => n % 10).join("");
}

export async function createList(title, items) {
  const { api, db } = await connect();
  const id = randomId();
  const list = api.ref(db, `lists/${id}`);
  const entries = items.map((item) => [api.push(list).key, item]);
  // Die Regeln lehnen das Überschreiben einer bestehenden Liste ab.
  await api.set(list, {
    title,
    createdAt: api.serverTimestamp(),
    items: Object.fromEntries(entries),
  });
  return id;
}

/** Hält eine Liste live. Schreibvorgänge wirken sofort lokal und werden bei Funkloch nachgeholt. */
export async function openList(id, { onList, onConnection, onError }) {
  const { api, db } = await connect();
  const at = (path) => api.ref(db, `lists/${id}/${path}`);
  const unsubscribe = [
    api.onValue(
      api.ref(db, `lists/${id}`),
      (snapshot) => {
        const value = snapshot.val();
        if (!value?.createdAt) return onList(null);
        // Push-Schlüssel sind zeitlich sortiert.
        const items = Object.entries(value.items ?? {})
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([key, item]) => ({ key, ...item }));
        onList({ title: value.title, items });
      },
      onError,
    ),
    api.onValue(api.ref(db, ".info/connected"), (s) => onConnection(s.val() === true)),
  ];

  return {
    close: () => unsubscribe.forEach((stop) => stop()),
    setTitle: (title) => api.set(at("title"), title),
    setDone: (key, done) => api.set(at(`items/${key}/done`), done),
    remove: (keys) => api.update(at("items"), Object.fromEntries(keys.map((k) => [k, null]))),
    /** Einträge mit key (Rückgängig) landen wieder an ihrer alten Stelle. */
    add: (items) => {
      const entries = items.map(({ key, ...item }) => [key ?? api.push(at("items")).key, item]);
      return {
        keys: entries.map(([key]) => key),
        saved: api.update(at("items"), Object.fromEntries(entries)),
      };
    },
  };
}
