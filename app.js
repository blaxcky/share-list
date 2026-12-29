import { parseMarkdown, groupBySection, toMarkdown, MAX_ITEMS } from "./markdown.js";
import { isConfigured, createList, openList } from "./sync.js";

const $ = (id) => document.getElementById(id);
const DEFAULT_TITLE = "Einkaufsliste";
const EXAMPLE = `# Wocheneinkauf

- [ ] Milch
- [ ] Brot
- [ ] 10 Eier

## Obst und Gemüse
- [ ] Äpfel
- [ ] Tomaten
- [ ] Zwiebeln

## Drogerie
- [ ] Zahnpasta
- [ ] Spülmittel
`;

let current = null; // { id, title, items, connection }
let visit = 0; // verwirft Antworten zu einer Ansicht, die schon verlassen wurde

/* ---------- Ansichten ---------- */

function show(view) {
  for (const id of ["home", "list", "message"]) $(id).hidden = id !== view;
}

function showMessage(title, text, { retry = false } = {}) {
  $("message-title").textContent = title;
  $("message-text").textContent = text;
  $("retry").hidden = !retry;
  show("message");
}

async function route() {
  const thisVisit = ++visit;
  current?.connection?.close();
  current = null;
  $("paste-dialog").close();
  hideToast();

  const hash = location.hash.replace(/^#\/?/, "");
  if (!hash) return showHome();
  if (!/^\d{12}$/.test(hash)) return showNotFound();
  if (!isConfigured) return showMessage("Noch nicht eingerichtet", "Es ist keine Datenbank verbunden. Die README erklärt die Einrichtung.");

  showMessage("Liste wird geladen …", "");
  document.title = DEFAULT_TITLE;
  const view = { id: hash, title: "", items: [], connection: null, online: false, loaded: false };
  current = view;
  const active = () => thisVisit === visit;
  setTimeout(() => {
    if (active() && !$("message").hidden && !view.loaded && !view.online)
      $("message-text").textContent = "Das dauert länger als üblich. Prüfe deine Internetverbindung.";
  }, 6000);
  try {
    const connection = await openList(hash, {
      onList: (list) => {
        if (!active()) return;
        if (!list) return showNotFound();
        const first = !view.loaded;
        Object.assign(view, list, { loaded: true });
        if (first) {
          $("open").replaceChildren();
          $("done").replaceChildren();
          $("title").value = "";
          show("list");
        }
        render({ animate: !first });
        remember(view.id, view.title);
      },
      onConnection: (online) => {
        if (!active()) return;
        view.online = online;
        renderStatus();
      },
      onError: () => active() && showMessage("Liste nicht erreichbar", "Die Datenbank hat den Zugriff abgelehnt. Prüfe, ob die Regeln aus database.rules.json eingetragen sind."),
    });
    if (active()) view.connection = connection;
    else connection.close();
  } catch {
    if (active()) showMessage("Keine Verbindung", "Die Liste konnte nicht geladen werden. Prüfe deine Internetverbindung.", { retry: true });
  }
}

function showNotFound() {
  showMessage("Liste nicht gefunden", "Zu diesem Link gibt es keine Liste. Ist er vollständig kopiert?");
}

/* ---------- Startseite ---------- */

const RECENT = "share-list:recent";
function readRecent() {
  try {
    const lists = JSON.parse(localStorage.getItem(RECENT));
    return Array.isArray(lists) ? lists : [];
  } catch {
    return [];
  }
}
function remember(id, title) {
  try {
    const others = readRecent().filter((l) => l.id !== id);
    localStorage.setItem(RECENT, JSON.stringify([{ id, title }, ...others].slice(0, 8)));
  } catch {
    // Privater Modus ohne Speicher: dann eben ohne Verlauf.
  }
}

function showHome() {
  document.title = "Einkaufsliste teilen";
  $("setup").hidden = isConfigured;
  const lists = readRecent();
  $("recent").hidden = !lists.length;
  $("recent-lists").replaceChildren(
    ...lists.map(({ id, title }) => {
      const link = document.createElement("a");
      link.href = `#${id}`;
      link.textContent = title;
      const li = document.createElement("li");
      li.append(link);
      return li;
    }),
  );
  updateCreateButton();
  show("home");
}

const countLabel = (n) => (n === 1 ? "1 Eintrag" : `${n} Einträgen`);
function updateCreateButton() {
  const { items } = parseMarkdown($("source").value);
  $("create-button").textContent = items.length ? `Liste mit ${countLabel(items.length)} erstellen` : "Leere Liste erstellen";
  $("create-button").disabled = !isConfigured;
}
$("source").addEventListener("input", updateCreateButton);
$("example").addEventListener("click", () => {
  const source = $("source");
  source.value = source.value.trim() ? `${source.value.trimEnd()}\n${EXAMPLE}` : EXAMPLE;
  updateCreateButton();
});

$("create").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("create-button");
  const { title, items, truncated } = parseMarkdown($("source").value);
  button.disabled = true;
  button.textContent = "Wird erstellt …";
  try {
    const id = await withTimeout(createList(title || DEFAULT_TITLE, items), 15000);
    $("source").value = "";
    location.hash = id;
    // Erst nach dem Ansichtswechsel, denn der blendet Hinweise aus.
    if (truncated) addEventListener("hashchange", () => toast(`Nur die ersten ${MAX_ITEMS} Einträge wurden übernommen.`), { once: true });
  } catch {
    updateCreateButton();
    toast("Liste konnte nicht erstellt werden. Prüfe deine Verbindung und versuch es noch einmal.");
  }
});

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);
}

/* ---------- Liste anzeigen ---------- */

function icon(path) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(svg.namespaceURI, "path");
  p.setAttribute("d", path);
  svg.append(p);
  return svg;
}

function createRow(key) {
  const li = document.createElement("li");
  li.className = "item";
  li.dataset.key = key;
  const label = document.createElement("label");
  const box = document.createElement("input");
  box.type = "checkbox";
  label.append(box, document.createElement("span"));
  const remove = document.createElement("button");
  remove.type = "button";
  remove.append(icon("M6 6l12 12M18 6 6 18"));
  li.append(label, remove);
  return li;
}

function render({ animate }) {
  const { title, items } = current;
  document.title = title;
  if (document.activeElement !== $("title")) $("title").value = title;

  const rows = new Map([...document.querySelectorAll(".item")].map((li) => [li.dataset.key, li]));
  const before = new Map([...rows].map(([key, li]) => [key, li.getBoundingClientRect().top]));
  const focused = document.activeElement?.closest(".item") ? document.activeElement : null;

  const rowFor = (item) => {
    const li = rows.get(item.key) ?? createRow(item.key);
    li.querySelector("input").checked = item.done;
    li.querySelector("span").textContent = item.text;
    li.querySelector("button").setAttribute("aria-label", `${item.text} löschen`);
    return li;
  };

  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const sections = [];
  for (const [name, entries] of groupBySection(open)) {
    if (!entries.length) continue;
    const section = document.createElement("section");
    if (name) {
      const heading = document.createElement("h2");
      heading.textContent = name;
      section.append(heading);
    }
    const ul = document.createElement("ul");
    ul.className = "card";
    ul.append(...entries.map(rowFor));
    section.append(ul);
    sections.push(section);
  }
  $("open").replaceChildren(...sections);
  $("done").replaceChildren(...done.map(rowFor));
  if (focused?.isConnected) focused.focus({ preventScroll: true });

  $("done-section").hidden = !done.length;
  $("empty").hidden = open.length > 0;
  $("empty").textContent = done.length ? "Alles erledigt." : "Noch nichts auf der Liste. Füge unten den ersten Eintrag hinzu.";
  $("copy").hidden = !items.length;
  $("progress").textContent = items.length ? `${done.length} von ${items.length} erledigt` : "Leere Liste";
  $("bar").style.transform = `scaleX(${items.length ? done.length / items.length : 0})`;
  renderStatus();

  if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const li of document.querySelectorAll(".item")) {
      const from = before.get(li.dataset.key);
      if (from === undefined) {
        li.animate([{ opacity: 0 }, { opacity: 1 }], 200);
      } else {
        const shift = from - li.getBoundingClientRect().top;
        if (shift) li.animate([{ transform: `translateY(${shift}px)` }, { transform: "none" }], { duration: 240, easing: "ease-out" });
      }
    }
  }
}

function renderStatus() {
  $("status").textContent = current.online ? "Live" : "Offline, wird nachgeholt";
  $("status").classList.toggle("offline", !current.online);
}

/* ---------- Liste bearbeiten ---------- */

function save(promise) {
  promise.catch(() => toast("Änderung wurde nicht gespeichert."));
}

function addItems(items) {
  const room = MAX_ITEMS - current.items.length;
  if (items.length > room) toast(`Eine Liste fasst höchstens ${MAX_ITEMS} Einträge.`);
  const accepted = items.slice(0, Math.max(0, room));
  if (!accepted.length) return false;
  const { keys, saved } = current.connection.add(accepted);
  save(saved);
  document.querySelector(`[data-key="${keys.at(-1)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  return true;
}

function removeItems(items, message) {
  const { connection } = current;
  save(connection.remove(items.map((i) => i.key)));
  toast(message, () => save(connection.add(items).saved));
}

$("list").addEventListener("change", (event) => {
  const li = event.target.closest(".item");
  if (li) save(current.connection.setDone(li.dataset.key, event.target.checked));
});
$("list").addEventListener("click", (event) => {
  const key = event.target.closest(".item button")?.closest(".item").dataset.key;
  const item = key && current.items.find((i) => i.key === key);
  if (item) removeItems([item], `„${item.text}“ gelöscht`);
});
$("clear-done").addEventListener("click", () => {
  const done = current.items.filter((i) => i.done);
  removeItems(done, done.length === 1 ? "1 Eintrag gelöscht" : `${done.length} Einträge gelöscht`);
});

$("add").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("new-item");
  const { items } = parseMarkdown(input.value);
  if (items.length && addItems(items)) input.value = "";
  input.focus();
});
// Mehrzeiliges Einfügen ins Eingabefeld ergibt mehrere Einträge.
$("new-item").addEventListener("paste", (event) => {
  const text = event.clipboardData.getData("text/plain");
  if (!/[\r\n]/.test(text.trim())) return;
  event.preventDefault();
  addItems(parseMarkdown(text).items);
});

$("paste").addEventListener("click", () => {
  $("paste-source").value = "";
  $("paste-dialog").returnValue = "";
  $("paste-dialog").showModal();
});
$("paste-dialog").addEventListener("close", () => {
  if ($("paste-dialog").returnValue === "add" && current?.loaded) addItems(parseMarkdown($("paste-source").value).items);
});

$("title").addEventListener("keydown", (event) => {
  if (event.key === "Enter") event.target.blur();
});
$("title").addEventListener("blur", (event) => {
  if (!current?.loaded) return;
  const title = event.target.value.trim();
  if (title && title !== current.title) save(current.connection.setTitle(title));
  else event.target.value = current.title;
});

/* ---------- Teilen ---------- */

async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    prompt("Zum Kopieren markieren:", text);
  }
}
$("share").addEventListener("click", async () => {
  const url = `${location.origin}${location.pathname}#${current.id}`;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      return await navigator.share({ title: current.title, url });
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  copyText(url, "Link kopiert");
});
$("copy").addEventListener("click", () => copyText(toMarkdown(current.title, current.items), "Als Markdown kopiert"));

let toastTimer;
function hideToast() {
  clearTimeout(toastTimer);
  $("toast").hidden = true;
}
function toast(message, undo) {
  const [text, button] = $("toast").children;
  text.textContent = message;
  button.hidden = !undo;
  button.onclick = () => {
    hideToast();
    undo();
  };
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, undo ? 7000 : 4000);
}

$("retry").addEventListener("click", route);
addEventListener("hashchange", route);
route();
