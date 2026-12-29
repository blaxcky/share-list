# Arbeitsweise in diesem Repository

Nach jeder abgeschlossenen Änderung automatisch und ohne Rückfrage:

1. `npm test` ausführen. Bei Fehlern erst beheben, nichts Kaputtes pushen.
2. Alle zur Änderung gehörenden Dateien committen, mit kurzer deutscher Commit-Nachricht.
3. Direkt nach `main` pushen, ohne Branch und Pull Request.
4. Prüfen, ob die Änderung auf https://blaxcky.github.io/share-list/ angekommen ist. GitHub Pages veröffentlicht `main` von selbst, meist nach ein bis zwei Minuten.

Wichtig:

- Nie force-pushen. Ist `main` auf GitHub weiter, erst `git pull --rebase`.
- Keine Passwörter oder geheimen Schlüssel committen, das Repository ist öffentlich. Die Datenbankadresse in `config.js` ist kein Geheimnis.
- `database.rules.json` wird durch einen Push **nicht** veröffentlicht. Nach Änderungen daran den Nutzer bitten, die Regeln in der Firebase-Konsole unter „Rules“ einzufügen.
