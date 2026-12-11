# Nils – Lademonitor für den Hyundai Ioniq Elektro (vFL, 28 kWh)

Web-App (PWA) zum Schätzen von Ladestand und Ladeende, mit Ladebuch, Statistik,
Google-Tabelle und Push-Benachrichtigung.

**App:** https://kalkulisto.github.io/ioniq-laderechner/

---

## Inhalt

1. [Funktionen](#funktionen)
2. [Auf dem Handy installieren](#auf-dem-handy-installieren)
3. [Bedienung](#bedienung)
4. [Ladebuch](#ladebuch)
5. [Google-Tabelle verbinden](#google-tabelle-verbinden)
6. [Benachrichtigung aufs Handy (ntfy)](#benachrichtigung-aufs-handy-ntfy)
7. [Neues Handy / weiteres Gerät](#neues-handy--weiteres-gerät)
8. [Wo liegen welche Daten?](#wo-liegen-welche-daten)
9. [Hilfe bei Problemen](#hilfe-bei-problemen)
10. [Technik & Dateien](#technik--dateien)

---

## Funktionen

- **AC-Laden:** Ladestand und Fertig-Zeit aus Startzeit, Start-Ladestand und Ladeleistung.
  Schnellauswahl 2,3 kW (Zuhaus), 3,2 · 3,5 · 4,6 · 6,6 kW.
- **DC-Laden:** Rechnung entlang der gemessenen Ladekurve des Ioniq 28 kWh
  (Fastned-Messung) für **50-kW-Säule** und **HPC (≥ 75 kW)**, mit Diagramm.
  DC-Laden endet beim Ioniq bei ca. **94 %**.
- **Ziel-Ladestand:** 80 · 90 · 94 · 100 %.
- **Ladevorgang stoppen:** friert die Rechnung ein und öffnet direkt das Ladebuch-Formular.
- **Ladebuch** mit Kilometerstand, Verbrauch (kWh/100 km), Kosten (€/100 km),
  Monatsübersicht und Jahresstatistik nach Zuhause / Arbeit / Schnelllader.
- **Google-Tabelle** als Ablage und Backup (optional).
- **Push-Benachrichtigung** bei 70 / 80 / 90 % oder am Ziel – auch bei geschlossener App (optional).
- Läuft **offline**, nachdem die App einmal mit Internet geöffnet wurde.

## Auf dem Handy installieren

1. Die App-Adresse in **Chrome** öffnen.
2. Menü **⋮ → „App installieren“** bzw. „Zum Startbildschirm hinzufügen“.
3. „Ioniq Laden“ erscheint mit Blitz-Icon auf dem Startbildschirm.

Updates kommen automatisch: einfach die App mit Internetverbindung öffnen.
Zeigt sie noch die alte Version, App schließen und erneut öffnen.

## Bedienung

| Eingabe | Hinweis |
|---|---|
| **AC / DC** | Umschalter oben bei „Ladedaten anpassen“. |
| **Ladestart (Uhrzeit)** | „Jetzt setzen“ bzw. „Neuer Ladevorgang“ setzt die aktuelle Uhrzeit. Liegt die Zeit nach „jetzt“, rechnet die App mit gestern (Laden über Mitternacht). |
| **Ladeleistung (AC)** | Bewährt: **3,2 kW** (Wallbox zuhause und Arbeit). |
| **Ladesäule (DC)** | 50-kW-Säule oder HPC. |
| **Start-Ladestand** | Per Zahlenfeld (bewusst kein Schieberegler). |
| **Ziel-Ladestand** | 80 / 90 / 94 / 100 %. |

**Feineinstellung** (einklappbar):

- *Nutzbare Batteriekapazität* – Standard 28 kWh. Hier ließe sich später eine Akku-Alterung abbilden.
- *Ladewirkungsgrad* – bewusst **100 %**. Die Ladeverluste stecken bereits in den
  abgestimmten kW-Werten (gemessen: ca. 89 % kommen beim AC-Laden im Akku an).
  Der Wert wirkt auch auf DC.

## Ladebuch

- **„＋ Ladung eintragen“** – Formular ist mit der aktuellen Berechnung vorausgefüllt.
  Am genauesten: **kWh von Wallbox/Säule** eintragen (das, was bezahlt wird).
- **Art:** Zuhause (AC) · Arbeit (AC) · DC 50 · HPC.
  Preise werden je Art gemerkt (Start: Zuhause 0,29 €, Arbeit 0,00 €, DC 0,54 €).
- **Kilometerstand** (optional): ab zwei Ladungen mit km-Stand berechnet die App
  pro Abschnitt den Verbrauch aus *Ende-% der letzten Ladung − Start-% dieser Ladung × 28 kWh*.
  Die Strecke zählt zum Monat der späteren Ladung.
- **Statistik** – Jahresansicht wie in der Tesla-App: Summen, Monatsbalken nach
  Zuhause / Arbeit / Schnelllader, Monat antippen für Details, ‹ › für andere Jahre.
- **Monatsübersicht** & **Verbrauch** – letzte 12 Monate plus Gesamt.
- **Ladungen** – eingeklappte Liste, neueste zuerst; Löschen mit zweitem Tipp bestätigen.
- **CSV exportieren / importieren** – Semikolon, Dezimalkomma (Excel-tauglich). Import überspringt Doppelte.

## Google-Tabelle verbinden

Die Tabelle „Nils Ladebuch“ hat die Blätter **Ladebuch** (Spalten ID · Datum · Art ·
Start % · Ende % · kWh · €/kWh · Kosten € · Dauer · Notiz · km-Stand) und **Monate**.

**Einrichtung**

1. Neue Google-Tabelle anlegen.
2. **Erweiterungen → Apps Script**, Inhalt von [`google-sheet/Ladebuch.gs`](google-sheet/Ladebuch.gs) einfügen.
3. `const TOKEN = '…'` auf ein eigenes Passwort setzen, speichern.
4. Funktion **setup** einmal ausführen und Berechtigungen erlauben
   („nicht überprüfte App“ → *Erweitert → Weiter zu …*).
5. **Bereitstellen → Neue Bereitstellung → Web-App**, *Ausführen als: Ich*, *Zugriff: Jeder* → URL (`…/exec`) kopieren.
6. In der App: Ladebuch → **Google-Sheet-Verbindung** → URL + Token → **Speichern & testen**.

**Script aktualisieren** (wenn sich `Ladebuch.gs` ändert)

1. Eigene `TOKEN`-Zeile sichern, Script ersetzen, TOKEN wieder einsetzen, speichern.
2. **Bereitstellen → Bereitstellungen verwalten → Stift → Version: „Neue Version“ → Bereitstellen.**
   *Nicht* „Neue Bereitstellung“ – sonst ändert sich die URL.

**Abgleich**

- Neue Ladungen und Löschungen gehen automatisch in die Tabelle.
- Änderungen *in der Tabelle* holt die App über **„Aus Sheet laden“**.
  Zahlen in der Tabelle mit **Komma** eingeben (23,3 – nicht 23.3).
- **„Alle hochladen“** schickt alle lokalen Ladungen (Doppelte werden übersprungen).
- **„Tabelle öffnen ↗“** neben „Ladung eintragen“ öffnet die Tabelle.
- Die Spalte **ID** darf ausgeblendet, aber **nicht gelöscht** werden.

**Blatt „Monate“** (manuell eingerichtet, deutsche Formelschreibweise):

| Zelle | Formel |
|---|---|
| A2 | `=WENNFEHLER(SORT(UNIQUE(FILTER(DATUM(JAHR(Ladebuch!B2:B);MONAT(Ladebuch!B2:B);1);Ladebuch!B2:B<>""));1;FALSCH);"")` |
| B2 | `=ARRAYFORMULA(WENN(A2:A="";;ZÄHLENWENNS(Ladebuch!B2:B;">="&A2:A;Ladebuch!B2:B;"<="&MONATSENDE(A2:A;0))))` |
| C2 | `=ARRAYFORMULA(WENN(A2:A="";;SUMMEWENNS(Ladebuch!F2:F;Ladebuch!B2:B;">="&A2:A;Ladebuch!B2:B;"<="&MONATSENDE(A2:A;0))))` |
| D2 | `=ARRAYFORMULA(WENN(A2:A="";;TEXT(SUMMEWENNS(Ladebuch!H2:H;Ladebuch!B2:B;">="&A2:A;Ladebuch!B2:B;"<="&MONATSENDE(A2:A;0));"0.00 €")))` |
| E2 | `=ARRAYFORMULA(WENN(A2:A="";;TEXT(WENNFEHLER(SUMMEWENNS(Ladebuch!H2:H;Ladebuch!B2:B;">="&A2:A;Ladebuch!B2:B;"<="&MONATSENDE(A2:A;0))/SUMMEWENNS(Ladebuch!F2:F;Ladebuch!B2:B;">="&A2:A;Ladebuch!B2:B;"<="&MONATSENDE(A2:A;0))*100;0);"0.0")))` |

Spalte A formatiert als `MMMM JJJJ`. Im TEXT()-Format immer **Punkt** als Dezimaltrenner verwenden.

## Benachrichtigung aufs Handy (ntfy)

Die App plant beim Laden eine Nachricht beim kostenlosen Dienst **ntfy.sh** für den
errechneten Zeitpunkt. ntfy stellt sie zu – auch wenn die Nils-App geschlossen ist.

**Einrichtung**

1. App **ntfy** aus dem Play Store installieren.
2. Nils-App → **„Benachrichtigung aufs Handy“** → Thema (`nils-…`) **kopieren**.
3. In ntfy **„+“** → Thema einfügen → abonnieren.
4. In der Nils-App Haken setzen, Stufe wählen (70 / 80 / 90 % / Ziel), **„Test-Nachricht senden“**.

**Verhalten**

- Neben der Überschrift steht z. B. *„geplant 21:07 Uhr (80 %)“*.
- Ändern sich Leistung, Startzeit oder Ladestand, wird neu geplant;
  **„Ladevorgang stoppen“** zieht die Nachricht zurück.
- Die Nachricht beruht auf der **Prognose**, nicht auf Daten aus dem Auto.
- Das Thema ist wie ein Passwort: Wer es kennt, kann mitlesen.
- In Android für ntfy die **Akku-Optimierung ausschalten**, falls Nachrichten verspätet kommen.

**Kontrolle, ob eine Nachricht geplant ist** (Browser):
`https://ntfy.sh/DEIN-THEMA/json?poll=1&scheduled=1` – startet ggf. einen Download (Textdatei mit einer Zeile je Nachricht).

## Neues Handy / weiteres Gerät

Alle Eingaben, das Ladebuch und die Einstellungen liegen **nur im Speicher des Geräts**.
Umzug in einem Schritt:

1. Auf dem **alten Gerät** (oder PC): Ladebuch → Google-Sheet-Verbindung → **„QR-Code fürs Handy“**.
2. Auf dem **neuen Handy** die Nils-App installieren, QR-Code mit der Kamera scannen, Link öffnen.
3. **„Übernehmen“** tippen → überträgt **Google-Verbindung (URL + Token)** und **Benachrichtigungs-Thema** samt Einstellung.
4. **„Aus Sheet laden“** – holt das komplette Ladebuch aus der Tabelle.
5. ntfy-App installieren und dasselbe Thema abonnieren.

Ohne Google-Tabelle: auf dem alten Gerät **CSV exportieren**, auf dem neuen **CSV importieren**.
Ein neues ntfy-Thema geht auch – dann einfach das neue Thema in ntfy abonnieren.

## Wo liegen welche Daten?

| Was | Wo | Synchron zwischen Geräten? |
|---|---|---|
| Laufender Ladevorgang, Eingaben | Gerät (localStorage) | nein |
| Ladebuch | Gerät + Google-Tabelle | über die Tabelle („Aus Sheet laden“) |
| Google-URL & Token, ntfy-Thema | Gerät | per QR-Code übertragbar |
| Geplante Benachrichtigung | ntfy.sh (max. 3 Tage) | – |

Browserdaten löschen oder App deinstallieren löscht die lokalen Daten.
Die Google-Tabelle bzw. eine CSV ist das Backup.

## Hilfe bei Problemen

| Problem | Lösung |
|---|---|
| Alte Version wird angezeigt | App mit Internet öffnen, schließen, erneut öffnen. |
| Prognose zu schnell/langsam | Ladeleistung anpassen: kWh der Wallbox ÷ Ladedauer = reale kW. |
| „Google-Sheet-Verbindung nicht eingerichtet“ am Handy | Verbindung ist pro Gerät – per QR-Code übertragen. |
| Änderung in der Tabelle erscheint nicht | „Aus Sheet laden“ tippen. |
| Neue Spalte in der Tabelle fehlt | „Speichern & testen“ tippen; sonst Script neu bereitstellen („Neue Version“). |
| „#ERROR!“ im Blatt „Monate“ | Formeln aus der Tabelle oben einsetzen (deutsche Schreibweise, Semikolon). |
| Benachrichtigung kommt nicht | Status „geplant … Uhr“ prüfen; Test-Nachricht senden; geplante Nachricht per Kontroll-Link prüfen; ntfy Akku-Optimierung aus. |

## Technik & Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Die komplette App (HTML, CSS, JavaScript) |
| `manifest.webmanifest`, `sw.js`, `icon-*.png` | PWA: Installation, Offline-Cache, Icons |
| `qrcode.js` | QR-Code-Erzeugung (qrcode-generator, MIT) |
| `google-sheet/Ladebuch.gs` | Apps Script für die Google-Tabelle |

Gehostet über **GitHub Pages** aus dem Branch `main`. Nach Änderungen an `index.html`
die Cache-Version in `sw.js` (`ioniq-laden-vNN`) erhöhen, damit Geräte die neue Version laden.

DC-Ladekurve: Fastned-Messung für den Hyundai Ioniq Electric (30,5 kWh brutto / 28 kWh netto).
