export const MAX_TEXT = 200;
export const MAX_TITLE = 80;
export const MAX_ITEMS = 500;

const clean = (text, max) =>
  text
    .replace(/!?\[([^\]]+)\]\([^)]*\)/g, "$1") // Links: nur der Text
    .replace(/(\*\*|__|~~|`)(.+?)\1/g, "$2")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();

/**
 * Liest eine Markdown-Checkliste. "# …" wird zum Titel, weitere Überschriften
 * werden zu Abschnitten. Auch einfache Aufzählungen und Textzeilen zählen als Einträge.
 */
export function parseMarkdown(markdown) {
  let title = "";
  let section = "";
  const items = [];

  for (const raw of markdown.split(/\r\n|\r|\n/)) {
    const line = raw.trim();
    if (!line || /^([-*_])(\s*\1){2,}$/.test(line)) continue; // Leerzeile, Trennlinie

    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) {
      const text = clean(heading[2], MAX_TITLE);
      if (heading[1] === "#" && !title && items.length === 0 && !section) title = text;
      else section = text;
      continue;
    }

    const [, box, rest] = line.match(/^(?:(?:[-*+•]|\d+[.)])\s+)?(?:\[([ xX]?)\](?:\s+|$))?(.*)$/);
    const text = clean(rest, MAX_TEXT);
    if (!text || /^[-*+•]$/.test(text)) continue; // leere Checkbox
    const item = { text, done: /^x$/i.test(box ?? "") };
    if (section) item.section = section;
    items.push(item);
  }
  return { title, items: items.slice(0, MAX_ITEMS), truncated: items.length > MAX_ITEMS };
}

/** Gruppiert nach Abschnitt, in Reihenfolge des ersten Auftretens. Ohne Abschnitt kommt zuerst. */
export function groupBySection(items) {
  const groups = new Map([["", []]]);
  for (const item of items) {
    const key = item.section ?? "";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

export function toMarkdown(title, items) {
  const out = [`# ${title}`];
  for (const [section, entries] of groupBySection(items)) {
    if (!entries.length) continue;
    out.push("", ...(section ? [`## ${section}`, ""] : []));
    out.push(...entries.map((i) => `- [${i.done ? "x" : " "}] ${i.text}`));
  }
  return out.join("\n") + "\n";
}
