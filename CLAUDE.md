# Hinweise für Änderungen an der Nils-App

- **Doku pflegen:** Jede Änderung an Funktionen, Bedienung, OBD-Dekodierung oder Build in
  `README.md` nachziehen – Anleitung (Abschnitte 1–12), Technik (13–17) und eine Zeile im
  **Änderungsverlauf**. „Stand“-Datum oben aktualisieren. Ideen, die umgesetzt wurden, aus
  „Ideen & offene Punkte“ entfernen.
- Sprache: Deutsch, für den Nutzer Andreas geschrieben (Anleitung einfach, Technik präzise).
- Web-Dateien geändert (`index.html`, `layout.*`, `obd.*`, `qrcode.js`) → Cache-Version in `sw.js` erhöhen.
- Neue Web-Datei → in `sw.js` (ASSETS), `android-app/package.json` (`assemble`) und
  `.github/workflows/android-app.yml` (`paths`) eintragen.
- Ordner `route/` ist ein fertiger Baustein aus `kalkulisto/ladestopp` (`npm run build:nils`) – hier nichts von Hand
  ändern, sondern dort ändern, bauen und die drei Dateien kopieren.
- Kern-Logik in `index.html` möglichst nicht umbauen; Erweiterungen als eigene Module
  (Muster: `layout.js`, `obd.js`) und über vorhandene Felder/Buttons ankoppeln.
- Vor dem Push im Browser mit simuliertem BleClient testen (Mock für `ble-bundle.js`,
  `window.Capacitor = { isNativePlatform: () => true }`); nach dem Push den Workflow
  „Android-App bauen“ abwarten.
- Android-Projekt liegt in `android-app/android/` (nicht mehr bei jedem Build erzeugen). Nativer Code
  (Android Auto) in `app/src/main/java/de/kalkulisto/nilsobd/`. Dekodierungen in `ObdWorker.java` und
  `obd.js` müssen übereinstimmen – Änderungen an Byte-Positionen immer in beiden nachziehen.
- Android-Auto-Vorlagen: Zeilentitel konstant halten (sonst zählt jede Aktualisierung als neuer Schritt).
- Native Änderungen lassen sich hier nicht ausführen – nur über den CI-Build prüfen; im Auto testet Andreas.
