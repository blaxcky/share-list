import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown, toMarkdown, MAX_ITEMS } from "./markdown.js";

test("Checkliste mit Titel und Abschnitten", () => {
  const { title, items } = parseMarkdown(
    "# Einkauf\r\n\r\n- [ ] Milch\r\n- [x] Brot\r\n\r\n## Drogerie\r\n* [X] Seife\r\n  - [ ] Zahnpasta\r\n",
  );
  assert.equal(title, "Einkauf");
  assert.deepEqual(items, [
    { text: "Milch", done: false },
    { text: "Brot", done: true },
    { text: "Seife", done: true, section: "Drogerie" },
    { text: "Zahnpasta", done: false, section: "Drogerie" },
  ]);
});

test("Aufzählungen, Nummern und reiner Text", () => {
  const { items } = parseMarkdown("- Eier\n2. Käse\nButter\n[ ] Salz\n1 kg Mehl\n1.5 l Wasser");
  assert.deepEqual(items.map((i) => i.text), ["Eier", "Käse", "Butter", "Salz", "1 kg Mehl", "1.5 l Wasser"]);
});

test("Leere Einträge und Trennlinien werden ignoriert", () => {
  assert.deepEqual(parseMarkdown("- [ ]\n- [ ] \n-\n---\n\n* * *\n").items, []);
});

test("Formatierung wird entfernt", () => {
  const { items } = parseMarkdown("- [ ] **Bio** `Milch`\n- [ ] [Kaffee](https://example.com/a)\n- [ ] 2 * 3 Eier");
  assert.deepEqual(items.map((i) => i.text), ["Bio Milch", "Kaffee", "2 * 3 Eier"]);
});

test("Überschrift nach Einträgen ist ein Abschnitt, kein Titel", () => {
  const { title, items } = parseMarkdown("- Milch\n# Obst\n- Apfel");
  assert.equal(title, "");
  assert.equal(items[1].section, "Obst");
});

test("Lange Texte und lange Listen werden begrenzt", () => {
  assert.equal(parseMarkdown("- " + "a".repeat(999)).items[0].text.length, 200);
  const big = parseMarkdown("- x\n".repeat(MAX_ITEMS + 1));
  assert.equal(big.items.length, MAX_ITEMS);
  assert.equal(big.truncated, true);
});

test("Export lässt sich wieder einlesen", () => {
  const source = "# Einkauf\n\n- [ ] Milch\n\n## Obst\n\n- [x] Apfel\n";
  const { title, items } = parseMarkdown(source);
  assert.equal(toMarkdown(title, items), source);
});
