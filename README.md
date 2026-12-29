# Einkaufsliste teilen

Markdown-Checkliste einfügen, Link verschicken, gemeinsam abhaken. Die Seite liegt auf GitHub Pages, die Listen liegen in einer Firebase Realtime Database.

Jede Liste bekommt eine zufällige 12-stellige Nummer:
`https://blaxcky.github.io/share-list/#482915730264`

## Einrichten

### 1. Datenbank anlegen (kostenlos, ohne Kreditkarte)

1. In der [Firebase-Konsole](https://console.firebase.google.com) ein Projekt anlegen. Google Analytics wird nicht gebraucht.
2. **Realtime Database** öffnen (unter „Databases & Storage“) und **Create database** wählen. Als Standort passt `europe-west1`, als Modus **Locked mode**.
3. Im Reiter **Rules** den Inhalt von [`database.rules.json`](database.rules.json) einfügen und veröffentlichen.
4. Im Reiter **Data** die Adresse der Datenbank kopieren und in [`config.js`](config.js) eintragen:

   ```js
   export const databaseURL = "https://mein-projekt-default-rtdb.europe-west1.firebasedatabase.app";
   ```

### 2. GitHub Pages einschalten

Alles nach `main` pushen, dann im Repository unter **Settings → Pages** als Quelle **Deploy from a branch**, `main` und `/ (root)` wählen.

## Was die Seite aus Markdown macht

| Eingabe | Ergebnis |
| --- | --- |
| `# Wocheneinkauf` (am Anfang) | Titel der Liste |
| `## Obst` | Abschnitt |
| `- [ ] Milch`, `- Milch`, `Milch` | offener Eintrag |
| `- [x] Milch` | erledigter Eintrag |

Mehrere Zeilen lassen sich auch direkt in das Feld „Eintrag hinzufügen“ einfügen.

## Gut zu wissen

- **Wer den Link hat, kann die Liste lesen und ändern.** Es gibt keine Anmeldung, also nichts Vertrauliches eintragen. Alle Listen aufzählen kann niemand.
- Bei Funkloch bleibt die geöffnete Liste bedienbar, Änderungen werden nachgeholt. Wird die Seite vorher geschlossen oder neu geladen, gehen sie verloren.
- Listen werden nicht automatisch gelöscht. Entfernen kannst du sie in der Firebase-Konsole.

## Entwickeln

```bash
npm test                                                                    # Markdown-Parser
npx firebase-tools emulators:start --only database --project demo-share-list # lokale Datenbank, braucht Java
python3 -m http.server 8123                                                 # Seite
```

Dann `http://localhost:8123/?emulator` öffnen. Mit `?emulator` nutzt die Seite die lokale Datenbank samt `database.rules.json`.
