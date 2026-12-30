# Nils – Lade- und Akku-App für den Hyundai Ioniq Elektro (vFL, 28 kWh)

Android-App (und Web-App) rund ums Laden von „Nils“: Ladestand und Ladeende berechnen,
**echte Akkuwerte live aus dem Auto** über einen OBD-Adapter, **Ladungen automatisch
erkennen** und ins Ladebuch übernehmen, Statistik, Google-Tabelle und Push-Benachrichtigung.

| | |
|---|---|
| **Android-App (empfohlen)** | https://github.com/kalkulisto/ioniq-laderechner/releases/download/nils-obd-latest/nils-obd.apk |
| **Web-App (ohne Akkuwerte)** | https://kalkulisto.github.io/ioniq-laderechner/ |
| **OBD-Adapter** | Vgate iCar Pro 2S (Bluetooth LE, ELM327 v2.3) |

**Stand:** 30.12.2026 · siehe [Änderungsverlauf](#änderungsverlauf)

> **Für andere Ioniq-Fahrer:** Gern ausprobieren – privates Bastelprojekt, **ohne Gewähr**, nicht im
> Play Store. Passt zum **Ioniq Elektro vFL 28 kWh** (2016–2019). Beim Facelift 38 kWh und anderen
> Hyundai/Kia sind Akkuwerte ungetestet und teils falsch. Andere BLE-Adapter mit ELM327 sollten gehen
> (Auswahl beim ersten Verbinden). Preise und Akkugröße im Ladebuch bzw. Laderechner selbst anpassen.
> Lizenz: MIT (siehe `LICENSE`).

---

## Inhalt

**Anleitung**
1. [Überblick](#überblick)
2. [Installation](#installation)
3. [Ersteinrichtung](#ersteinrichtung)
4. [Die Reiter](#die-reiter)
5. [So lädst du – Alltag](#so-lädst-du--alltag)
5a. [Android Auto](#android-auto)
6. [Akkuwerte verstehen](#akkuwerte-verstehen)
7. [Ladebuch](#ladebuch)
8. [Google-Tabelle](#google-tabelle)
9. [Benachrichtigung aufs Handy (ntfy)](#benachrichtigung-aufs-handy-ntfy)
10. [Neues Handy](#neues-handy)
11. [Wo liegen welche Daten?](#wo-liegen-welche-daten)
12. [Hilfe bei Problemen](#hilfe-bei-problemen)

**Technik**

13. [Dateien & Aufbau](#dateien--aufbau)
14. [Android-App bauen](#android-app-bauen)
15. [OBD: Adapter, Befehle, Dekodierung](#obd-adapter-befehle-dekodierung)
16. [Lade-Erkennung & Kilometerstand](#lade-erkennung--kilometerstand)
17. [Ideen & offene Punkte](#ideen--offene-punkte)
18. [Änderungsverlauf](#änderungsverlauf)

---

## Überblick

| Funktion | Android-App | Web-App |
|---|---|---|
| Laderechner AC/DC mit Fertig-Zeit | ✅ | ✅ |
| Ladebuch, Statistik, Verbrauch | ✅ | ✅ |
| **Route:** Schnelllader entlang der Strecke, Übergabe an Google Maps | ✅ mit Ladestand aus dem Auto | ✅ |
| Google-Tabelle, ntfy-Benachrichtigung | ✅ | ✅ |
| **Akkuwerte live** (SoC, SoH, Leistung, Temperatur, Zellen …) | ✅ | – |
| **Ladung automatisch erkennen** → Ladebuch | ✅ | – |
| **Kilometerstand** automatisch | ✅ | – |
| **Android Auto** (Akkuwerte auf dem Autodisplay) | ⏸ vorbereitet, nicht genutzt (siehe unten) | – |

Die Web-App kann den Adapter nicht nutzen: Chrome (Web Bluetooth) bekommt den
Antwortkanal des Vgate nicht eingeschaltet. Deshalb gibt es die Android-App,
die Bluetooth über Android selbst steuert.

## Installation

**Android-App**

1. Den APK-Link oben in Chrome auf dem Handy öffnen → „Trotzdem herunterladen“.
2. Datei öffnen. Android fragt einmalig, ob Chrome Apps installieren darf → **Zulassen**.
3. **Installieren.** Meldet sich Play Protect: „Weitere Details → Trotzdem installieren“.
4. Beim ersten Verbinden die Berechtigungen **Geräte in der Nähe** und **Standort** erlauben.

**Updates:** Dieselbe APK-Adresse liefert immer die neueste Version. Einfach herunterladen
und **über die bestehende App installieren** – Daten bleiben erhalten.

**Web-App:** Adresse in Chrome öffnen → ⋮ → „App installieren“. Nur nötig, wenn du die App
auch am PC/Tablet nutzen willst.

## Ersteinrichtung

1. **Adapter** in die OBD-Buchse stecken (Fahrerseite unten links, unter dem Lenkrad).
   Er bleibt dauerhaft stecken – siehe [Hilfe](#hilfe-bei-problemen) zum Abziehen.
2. **Auto auf „Ready“**, Nils öffnen → Reiter **🔋 Akku** → **Verbinden**.
   Car Scanner und nRF Connect müssen geschlossen sein (der Adapter erlaubt nur **eine** Verbindung).
   Ab dann verbindet die App **beim Öffnen automatisch**.
3. **Kilometerstand abgleichen:** Akku → „Lebenszeit & Kilometer“ → Kachel
   **Kilometerstand** antippen → Tachostand eingeben. Erst danach trägt die App km automatisch ein.
4. **Ladebuch übernehmen:** Ladebuch → Google-Sheet-Verbindung → URL + Token eintragen →
   **Speichern & testen** → **Aus Sheet laden**.
5. **Orte festlegen** (optional, spart ein Tippen im Ladebuch): Akku → ganz unten **Standort** → am Ladeplatz zu Hause
   **„📍 Hier ist Zuhause“**, auf der Arbeit **„📍 Hier ist Arbeit“** (oder von überall per **Koordinaten einfügen**). Beim ersten Mal fragt Android nach der **Standort**-Freigabe → erlauben.
6. Optional **ntfy** einrichten (siehe unten).

## Die Reiter

In der Android-App gibt es fünf Reiter (**Auto · Laden · Route · Akku · Ladebuch**), im Browser Laden, Route und Ladebuch.
Die App startet immer auf der Startseite **Auto**. Das Aussehen ist neutral **anthrazit** (schwarz/dunkelgrau, Grün fürs Laden) –
im Browser und in der App gleich.

### 🚗 Auto (Startseite, nur App)

Im Stil der Tesla-App – **nur Anzeige**, Nils liest nur und steuert das Auto nicht.

- **Kopf:** „Nils“, Ioniq Elektro, Kilometerstand, **Ladestand** mit Balken und Status („lädt · x kW“, „Verbunden“ oder
  „Zuletzt gelesen heute hh:mm“).
- **Foto** von deinem Auto (dasselbe wie in den anderen Reitern; **📷** tauscht es, ohne Foto steht dort „Foto hinzufügen“).
- **Vier Schnellsymbole:** **Verbinden / Trennen** · **Standort** (öffnet die Karte mit dem Ort, an dem das Auto zuletzt gelesen wurde;
  grau, solange noch keine Position bekannt ist) · **Ladung** (öffnet das Formular im Ladebuch) · **Live** (startet/stoppt den Live-Modus,
  nur wenn verbunden).
- **Karte:** nach dem Laden **„Ladung erkannt“** mit **Ins Ladebuch / Verwerfen**, während des Ladens „Lädt · x kW“, sonst die
  **letzte Ladung** aus dem Ladebuch (Antippen öffnet das Ladebuch).
- **Zeilen mit Pfeil**, jede führt zur vorhandenen Seite: **Akku** (Gesundheit, 12 V) · **Klima** (bei „Ready“: Innen und Außen live; sonst die zuletzt gemessene Außentemperatur mit Zeit, z. B. „Außen 7 °C · heute 08:15“) ·
  **Standort** (springt zu „Orte“ im Akku-Reiter) · **Laden** (Laderechner) · **Route** (Ladestopps planen) · **Ladebuch** · **Verbrauch** (laut Ladebuch).

Es geht nichts verloren: alles, was es vorher gab, steht unverändert in den anderen Reitern.

### ⚡ Laden

- **Foto von Nils** (nur App): Ganz oben steht ein Foto deines Autos. Beim ersten Mal erscheint „📷 Foto von deinem Auto hinzufügen“ –
  antippen, ein Bild aus der Galerie wählen, fertig. **📷** tauscht das Foto, **✕** entfernt es (zweimal tippen: „Entfernen?“).
  Das Foto wird verkleinert und nur **auf dem Handy** gespeichert (nicht im Code, nicht im Sheet); auf einem neuen Handy wählst du es neu.
  Zeigt das Foto das Kennzeichen, sieht man es auch auf Screenshots der App. Dasselbe Foto steht auch im **Akku-Reiter** (siehe dort).
- **Auto-Karte** (nur App): „lädt x kW“ bzw. Leistung, Akkutemperatur, SoH, Alter der Daten.
  Der große Ladestand steht hier nur, wenn das Auto verbunden ist und **nicht lädt**. Beim Laden zeigt ihn
  der **Laderechner** darunter (siehe unten), die Auto-Karte ist dann eine schmale Zeile. Ohne Verbindung steht
  der letzte Stand klein als Text („Ladestand 91 % · Werte von 07:59“). Ist das Auto aus oder die App frisch gestartet:
  „Zuletzt: Ladestand 91 % (19.12. 18:32)“, ein Link **„📍 Auto auf der Karte“** (siehe Akku-Reiter, Standort) und die letzte
  **12-V-Ruhespannung** mit Bewertung. Darunter:
  - **„Laderechner: Start xx % ab jetzt“** – übernimmt den echten Ladestand als Start und
    setzt den Ladestart auf jetzt.
  - **🔌 Ladung läuft seit xx % · +x kWh im Akku** während des Ladens.
  - Blauer Kasten **„Ladung erkannt“** nach dem Laden → **Ins Ladebuch** / **Verwerfen**. Stand das Auto bei Zuhause oder Arbeit,
    steht dort „📍 Zuhause“ bzw. „📍 Arbeit“ – und die **Art** im Ladebuch ist schon passend vorgewählt.
- **Ladestand / Laderechner** – Prognose aus Startzeit, Start-% und Ladeleistung, mit Fertig-Zeit.
  Sobald die App den **echten Ladestand** kennt, zeigt sie ihn statt der Schätzung – du musst nichts übernehmen:
  - **Verbunden** (Werte jünger als 3 Min.): „Ladestand · live aus dem Auto“ samt Balken, kWh-Kacheln und – beim Laden – Fertig-Zeit
    aus der echten Leistung. Lädt das Auto nicht, steht dort „Lädt nicht“ (der Stopp-Knopf des Laderechners ändert daran nichts).
  - **Nicht verbunden**, aber der letzte gelesene Stand ist **neuer als der Ladestart** im Laderechner: „Letzter Ladestand · heute 08:16“,
    Status „Zuletzt gelesen“. Ohne so einen Stand (oder wenn du den Ladestart danach gesetzt hast) bleibt es die **Schätzung**
    („Geschätzter Ladestand“) – z. B. beim Schnellladen ohne Verbindung.
  So gibt es immer nur **eine** große Zahl.
  Auch der **Start-Ladestand** (und der Ladestart = jetzt) wird automatisch auf den echten Stand gesetzt, solange das Auto verbunden ist
  und in dieser Verbindung noch nicht geladen wurde – der Knopf „Start xx % ab jetzt“ ist dann nur noch Handarbeit. Sobald die Ladung
  läuft (oder lief), bleibt der Start stehen, damit „Nachgeladen“ stimmt. Verbindest du erst mitten in der Ladung, trägst du den Start
  wie bisher selbst ein.
- Die **Uhrzeit-Karte** oben (Uhr, Lade-Status) gibt es nur in diesem Reiter.
- **Ladedaten anpassen** – AC/DC, Ladestart, Ladeleistung, Start-%, Ziel, Feineinstellung, ntfy.

Ein **blauer Punkt** am Reiter zeigt eine erkannte, noch nicht eingetragene Ladung.

### 🧭 Route

Sucht Schnelllader (CCS ab 100 kW) entlang einer Strecke – bevorzugt **EnBW, Tesla und EWE Go**. Braucht Internet.

1. **Start** leer lassen (= dein Standort) oder Ort eingeben, **Ziel** eingeben.
2. **Akku jetzt:** In der App steht hier von selbst der **Ladestand aus dem Auto**, wenn er live oder höchstens 30 Minuten alt ist.
   Ältere Werte bietet Nils mit Uhrzeit zum Antippen an – seitdem könntest du gefahren sein oder geladen haben.
   Änderst du die Zahl von Hand, bleibt deine Zahl stehen.
3. **Mindestens am Stopp**, **Mindestens am Ziel**, **Laden bis** (höchstens 94 %) und **Verbrauch** wählen: Normal 15, Kühl 18, Winter 21 kWh/100 km.
   „Mindestens am Ziel“ hilft, wenn du dort nicht laden kannst, z. B. 50 % für die Rückfahrt. Reicht „Laden bis“ dafür nicht, plant Nils
   entweder einen weiteren Stopp oder am letzten Stopp einen höheren Ladestand – beides steht bei den Stopps.
4. **Nur autobahnnah** (standardmäßig an) zeigt nur Säulen mit höchstens 3 km Umweg, hin und zurück. Dafür liegt ein Stopp manchmal früher.
   Findet sich so nichts, schlägt Nils eine Säule mit größerem Umweg vor und sagt es dazu. Abseits der Autobahn heißt der Schalter „nah an der Route“.
   Der Umweg ist aus der Luftlinie geschätzt – ist die nächste Ausfahrt weit weg, kann er größer sein.
5. **Ladestopps suchen** → Akkuverlauf, Karte und Stopps mit Alternativen. Nils sagt, bis wie viel Prozent du mindestens laden musst
   und ob höheres Laden einen Stopp spart.
   Säulen auf den ersten 5 km schlägt Nils normalerweise nicht vor. Reicht der Akku aber nicht bis zur ersten Säule auf der Strecke,
   steht als erster Stopp **Vor der Abfahrt laden** mit dem nächsten Schnelllader am Start (bis 15 km entfernt).
6. **In Navi öffnen** startet Google Maps zu einer Säule, **Ganze Route in Google Maps** übergibt das Ziel mit allen Ladestopps.

**Schnelllader in der Nähe:** Der Knopf listet die zehn nächsten Säulen (CCS ab 100 kW, alle Anbieter) im Umkreis von 25 km – um dein
Startfeld oder, wenn es leer ist, um deinen Standort. Sortiert nach Entfernung (Luftlinie), jeweils mit **In Navi öffnen**. Ein Ziel brauchst du dafür nicht.

**Nicht berücksichtigt:** Höhenprofil, Wetter, Belegung, Preise. Plane bei Kälte und Gegenwind Reserve ein.
Die Säulen stammen aus dem Ladesäulenregister der Bundesnetzagentur (nur Deutschland, monatlich neu).

### 🔋 Akku (nur App)

Verbinden / ▶ Live / Trennen. Hast du ein **Foto** gewählt (Laden-Reiter), steht es oben im Akku-Reiter, darunter eine schmale Leiste **mit dem aktuellen Ladestand**
(Zahl, Balken, „BMS x %“, beim Laden „lädt x kW“; ohne Verbindung der letzte Stand mit Zeit) – die große Ladestand-Kachel
entfällt dann, weil dieselbe Zahl schon in der Leiste steht. Ohne Foto bleibt es bei der Kachel. Danach Kacheln mit allen Akkuwerten, zuklappbar
**„Lebenszeit & Kilometer“**, **„Zellen (96)“** und **„Rohdaten & Log“** (Hex-Antworten, Log, eigene Befehle, Kopieren).
**Live** liest etwa alle 3 Sekunden neu (die Zellen nur, wenn „Zellen“ aufgeklappt ist).
Kommst du in die App zurück und die Verbindung steht noch, liest Nils von selbst neu (wenn die Werte älter als 30 s sind).
Klappt das Lesen der Zellen nicht, steht der Grund als Text in der Karte – „Zellen lesen“ versucht es erneut.

**Standort** (ganz unten): Der Ioniq vFL kennt seine Position nicht über den OBD-Stecker. Nils merkt sich deshalb bei jedem Lesen
die **Position deines Handys** – es ist ja im Auto. Angezeigt wird „📍 Auto zuletzt hier: heute 08:48 · bei Zuhause“ mit
**„Karte öffnen ↗“** (öffnet Google Maps). Das ist der Ort des **letzten Lesens**, kein Live-Standort: Nimmt jemand anderes das Auto
oder war dein Handy nicht dabei, stimmt der Ort nicht mehr. Darunter legst du **Zuhause** und **Arbeit** fest (Knopf **„📍 Hier ist …“**
am Ladeplatz; **Neu setzen** überschreibt, **✕** löscht). Von überall geht es auch per **„Oder Koordinaten einfügen“**: In Google Maps den
Ladeplatz lange antippen, die Koordinaten oben im Suchfeld kopieren, einfügen und **Als Zuhause** / **Als Arbeit** antippen. Liegt das Auto bei einer erkannten Ladung im Umkreis von **250 m** um einen dieser
Orte, wählt „Ins Ladebuch“ die **Art** (Zuhause (AC) / Arbeit (AC)) selbst vor. Die Koordinaten bleiben auf dem Handy –
sie gehen weder ins Ladebuch noch ins Google-Sheet.

### 📒 Ladebuch

Oben die **Ladungen** (die letzten 5, „Alle x anzeigen“ zeigt den Rest), darunter Statistik, Monatsübersicht und Verbrauch,
unten CSV und Google-Sheet-Verbindung.

## So lädst du – Alltag

### Zuhause / Arbeit (AC)

1. **Kabel einstecken, Nils öffnen** – die App verbindet sich und merkt sich den Stand vor dem Laden.
2. Optional **„Laderechner: Start xx % ab jetzt“** – für Fertig-Zeit und ntfy-Nachricht.
3. App schließen, Auto darf aus sein. Laden läuft.
4. **Nach dem Laden – vor dem Losfahren – Nils öffnen.** Kommen keine Werte, Auto kurz auf „Ready“
   (der Akku schläft nach dem Abziehen).
5. Blauer Kasten **„Ladung erkannt“** → **Ins Ladebuch** → Datum, Start-/Ende-%, Dauer und km
   sind ausgefüllt, Notiz enthält „Akku +x kWh (OBD)“ → **kWh von der Wallbox** eintragen → **Speichern**.
   Sind Zuhause und Arbeit festgelegt, ist die **Art** schon passend gesetzt (am Kasten steht „📍 Zuhause“ / „📍 Arbeit“).
6. **Auf der Arbeit** (keine kWh-Anzeige): Art **Arbeit (AC)** – Nils trägt die kWh
   **geschätzt** ein (Akku-kWh × dein Ladeverlust von zu Hause). Einfach **Speichern**. Hast du doch eine
   Anzeige, überschreib den Wert – dann gilt deiner. Ohne festgelegte Orte stellst du die Art von Hand um.

### Schnelllader (DC 50 / HPC)

1. **Bei Ankunft, vor dem Anstecken, Nils öffnen** (Schnappschuss nach der Fahrt).
2. Laden.
3. **Nach dem Laden vor dem Losfahren Nils öffnen** → Vorschlag erscheint.
4. Die App stellt bei hoher Leistung automatisch **DC 50** ein – an HPC-Säulen auf **DC HPC** umstellen.
5. Säulen-kWh kennst du oft erst später: Der Vorschlag **bleibt stehen**, auch wenn du weiterfährst –
   abends in Ruhe eintragen.

### Wichtig zu wissen

| Situation | Ergebnis |
|---|---|
| Vor und nach jeder Ladung kurz Nils geöffnet | ✅ jede Ladung einzeln erkannt |
| Laden → Fahren → (Laden), App erst abends | ❌ kein Vorschlag (Laden und Rekuperation vermischt) – dafür erscheint der Kasten **„Ladung nicht erkannt“** → von Hand eintragen, dann **Verstanden** |
| Ladung erkannt, danach gefahren oder nochmal geladen, bevor du sie speicherst | ⚠️ Im blauen Kasten steht eine Warnung – die weitere Ladung trägst du von Hand ein |
| Zwei Ladungen ohne Fahrt dazwischen | ⚠️ ein Vorschlag mit beiden zusammen |
| Auto zwischendurch länger auf „Ready“ | ⚠️ Dauer etwas zu lang (Wachzeit zählt mit) |

**Tipp:** Eine Automatisierung (z. B. MacroDroid) kann Nils öffnen, sobald sich das Handy mit dem
Auto-Bluetooth verbindet – dann entsteht der Schnappschuss nach jeder Ladung von selbst.

**ABRP:** Ladestand dort bei Bedarf von Hand eintragen – die **große Zahl** (Anzeige-SoC), nicht den BMS-Wert.

## Android Auto

**Status: zurückgestellt (16.12.2026).** Der Code ist in der App enthalten, wird aber nicht genutzt, weil Android Auto
selbst gebaute Apps nur bei Installation „aus Play“ zulässt. Alternative für Live-Daten im Auto: Car Scanner (hat eine Android-Auto-Ansicht).

Nils würde die wichtigsten Akkuwerte während der Fahrt auf dem großen Display zeigen.

**Wichtig:** Android Auto startet Apps mit der Car App Library nur, wenn sie als **„aus Google Play installiert“**
gelten. Der Schalter „Unbekannte Quellen“ reicht dafür **nicht** (am 16.12.2026 so festgestellt: Nils erschien nicht).
Wege:

1. **Per PC mit adb installieren** (zum Testen): USB-Fehlerbehebung am Handy an, Android Platform-Tools am PC,
   dann `adb install -r -i com.android.vending nils-obd.apk`. Jedes Update muss ebenfalls so installiert werden –
   ein Update über Chrome setzt die Markierung zurück.
2. Hilfstool auf dem Handy, das die Installation entsprechend markiert (z. B. „UnknownAuto“) – fremdes Tool, mit Vorsicht.
3. **Google Play, interner Test** (Entwicklerkonto 25 $ einmalig): dauerhaft sauber, Updates über Play.

**Danach einmalig:**

1. Nils am Handy **einmal öffnen und verbinden** (Bluetooth-Berechtigung).
2. Im Auto erscheint **Nils** in der App-Übersicht. Falls nicht: Android Auto → „Launcher anpassen“ → Nils aktivieren.
   Die Android-Auto-Entwicklereinstellungen mit „Unbekannte Quellen“ schaden nicht, reichen aber allein nicht.

**Anzeige** (aktualisiert etwa alle 2–3 Sekunden):

| Zeile | Inhalt |
|---|---|
| Ladestand | Anzeige-SoC und BMS-SoC |
| Leistung | aktuelle Leistung (bzw. „lädt“) und **netto verbrauchte kWh seit Start** der Anzeige |
| Akku | Temperatur, SoH, max. Entladeleistung |
| Zellen | höchste / niedrigste Zelle und Unterschied |
| 12 V | Bordnetz und Hochvolt-Spannung |
| Status | Uhrzeit der letzten Werte oder Hinweis (z. B. „Akku antwortet nicht“) |

**Gut zu wissen**

- Android Auto liest den Adapter **selbst** (nativer Dienst) – die Nils-App am Handy muss dafür nicht offen sein.
  Während der Fahrt die Nils-App am Handy möglichst **nicht** öffnen: Beide würden gleichzeitig Befehle senden.
- Android Auto erlaubt nur feste Vorlagen (Liste mit Titel und Text) – kein eigenes Design.
- Die Lade-Erkennung und das Ladebuch laufen weiterhin über die App am Handy.

## Akkuwerte verstehen

| Kachel | Bedeutung |
|---|---|
| **Ladestand** (groß) | Anzeige-SoC wie im Cockpit (nutzbarer Bereich) |
| **BMS** (klein) | echter chemischer Ladestand der Zellen – meist ein paar % niedriger |
| **Leistung / Ladeleistung** | Spannung × Strom. Grün „lädt“ beim Laden, sonst Verbrauch. Im Stand ca. 0,2 kW Grundlast |
| **Akku-Gesundheit (SoH)** | vom Auto gemeldet. Hyundai hält eine Reserve zurück, daher lange 100 %. Dazu die Zelle mit der stärksten Alterung |
| **Akkutemperatur** | Mittel und Spanne der Modultemperaturen |
| **Innenraum / Außentemperatur** | vom Klima-Steuergerät, nur wenn das Auto auf „Ready“ ist (höchstens alle 30 s gelesen). Beim kalt stehenden Auto ist der Innenraum etwa so kalt wie draußen. Fehlt die Kachel, antwortet das Klima-Steuergerät nicht |
| **Spannung / Strom** | Akkuspannung (ca. 96 × Zellspannung), Strom (− = Laden) |
| **Zellen** | höchste / niedrigste Zellspannung und Unterschied in mV. Unter ~20 mV = gut ausbalanciert; > 40 mV wird gelb |
| **12-V-Batterie** | bei „Ready“ die **Ladespannung** (13,5–14,6 V normal), sagt nichts über den Zustand. Dahinter der letzte Ruhewert |
| **12-V-Batterie in Ruhe** | misst die App automatisch beim Öffnen, wenn das Auto **aus** ist und seit **≥ 2 h** stand: ≥ 12,6 V ✅ gesund · 12,4–12,5 🙂 ok · 12,2–12,3 ⚠️ schwach · < 12,2 ❌. Abweichung durch den Adapter ca. 0,1–0,2 V |
| **12-V-Ruhespannung · Verlauf** | Kurve der Ruhemessungen (**ein Wert pro Tag**, und zwar der erste des Tages; ab 2 Messungen), mit Linien bei 12,6 V (gesund) und 12,4 V (Warnschwelle). Punkte: grün ≥ 12,6 · grau 12,4–12,5 · gelb darunter. Darunter Anzahl und Tiefstwert. Ab 6 Messungen warnt die App, wenn die letzten drei im Schnitt ≥ 0,15 V unter den ersten drei liegen – Kälte senkt die Spannung etwas, einzelne kalte Tage sind also kein Alarm. Die Werte werden zusätzlich im Google-Sheet (Blatt **12V**) gesichert, siehe „Google-Sheet“ – dann steht „☁ im Google-Sheet gesichert“ darunter |
| **Ohne Verbindung** (Auto aus, App neu gestartet) | Der Akku-Reiter zeigt den **letzten gelesenen Stand** mit Zeitstempel („🕒 Zuletzt gelesen: 19.12. 18:32“): Ladestand, Gesundheit, Zellen, Isolation, 12 V, Kurve, Lebenszeit & Kilometer. Momentanwerte (Leistung, Spannung, Strom, Max. Laden/Entladen, Temperaturen) und die Zellübersicht entfallen, weil sie ohne Verbindung nichts aussagen |
| **Max. Laden / Entladen** | was der Akku gerade an Leistung zulässt (sinkt bei Kälte und sehr vollem/leerem Akku) |
| **Isolation** | Widerstand Hochvolt ↔ Karosserie. 1000 kΩ = Höchstwert = bestens. Deutlicher Abfall → Werkstatt |
| **Geladen / Entladen** (Lebenszeit) | Summenzähler seit Auslieferung. „Geladen“ enthält Steckdose **und** Rekuperation (am eigenen Auto bestätigt: nach einer kurzen Fahrt ohne Laden stieg „Geladen“ um etwa 1 kWh) |
| **Vollzyklen** | Geladen ÷ 28 kWh |
| **Betriebszeit** | Stunden, in denen der Akku wach war (Fahren, Laden, Ready) |
| **Verbrauch (Lebenszeit)** | Entladen ÷ Kilometerstand × 100, in kWh / 100 km (z. B. 8.879 kWh ÷ 60.092 km = 14,8). Zeigt, was der Akku im Schnitt je 100 km **hergegeben** hat (inkl. Heizung, Klima, 12-V-Bordnetz). **Näherung:** Rekuperation (würde den Wert senken) und Ladeverluste (würden ihn erhöhen, bei dir ca. 3 %) sind nicht eingerechnet; die Kachel nimmt an, dass sie sich grob ausgleichen. Gut zum Vergleichen über die Zeit, z. B. Sommer gegen Winter. Erscheint nur, wenn der Kilometerstand mit dem Tacho abgeglichen ist; ohne Verbindung mit dem letzten gespeicherten Stand |
| **Verbrauch laut Ladebuch** | Netz-kWh ÷ gefahrene Kilometer, aus deinen **Ladebuch-Einträgen mit Kilometerstand** (immer zwischen der ersten und der letzten Ladung). Das ist der Verbrauch **an der Steckdose**: Ladeverluste sind drin, die Rekuperation ist schon abgezogen. Darunter steht, wie viele Ladungen und Kilometer eingeflossen sind, und – sobald vorhanden – der Wert der **letzten 90 Tage** (für den Vergleich der Jahreszeiten). Bis zu **200 km** zwischen zwei Ladungen mit Kilometerstand zeigt die Kachel „–“ und den bisherigen Stand. Der Abstand zum **Verbrauch (Lebenszeit)** darüber ist ein Hinweis auf den Rekuperationsanteil. Funktioniert auch ohne Verbindung |
| **Kilometerstand** | aus OBD, mit Tacho abgeglichen |

### Zell-Übersicht

„Zellen (96)“ aufklappen (Auto auf Ready) → alle 96 Zellen als Raster, farbig nach Abweichung vom Mittelwert.
Der Ioniq meldet Zellspannungen nur in **20-mV-Schritten**, eine Stufe Abweichung ist also normal:

| Farbe | Bedeutung | Was tun |
|---|---|---|
| 🟩 grün | höchstens 1 Stufe (20 mV) vom Mittel | nichts |
| 🟨 gelb | 2 Stufen darunter (oder > 1 Stufe darüber) | beobachten. Oft nur Kälte, niedriger Ladestand oder Last. Gegenprobe: per AC auf 100 % laden (Ioniq gleicht oben aus), dann erneut lesen |
| 🟥 rot | mehr als 2 Stufen darunter | dauerhaft rot → Verlauf sammeln und zu Hyundai. Einzelne Module lassen sich tauschen |

Zelle antippen → Spannung, Abweichung und (ab 2 Tagen) die durchschnittliche Abweichung über alle gespeicherten Tage.
Am aussagekräftigsten bei **niedrigem Ladestand** oder **unter Last**; bei vollem Akku in der Garage sind Unterschiede winzig.
„✓ passt zu BMS“ = höchste/niedrigste Zelle stimmen mit dem BMS (2101) überein.

Garantie Hochvoltbatterie: 8 Jahre oder 200.000 km (SoH 70 %) ab Erstzulassung – bei Nils (2018) läuft sie etwa jetzt aus.

**Ablesebeispiel (15.12.2026, 59.949 km):** 9.193 kWh geladen, 8.849 kWh entladen →
Lebenszeit-Verbrauch ab Akku ≈ 14,8 kWh/100 km, Akku-Wirkungsgrad ≈ 96 %, ≈ 330 Vollzyklen.
Erste gemessene AC-Ladung: Wallbox 1,4 kWh, im Akku 1,2 kWh → ≈ 14 % Ladeverlust (kurze Ladung, wenig aussagekräftig).

## Ladebuch

- **„＋ Ladung eintragen“** – von Hand, vorausgefüllt aus dem Laderechner.
- **„Ins Ladebuch“** (aus „Ladung erkannt“) – vorausgefüllt mit gemessenen Werten; **kWh selbst eintragen**
  (Wallbox/Säule = was bezahlt wird). Die Akku-kWh stehen in der Notiz.
  Ausnahme **Arbeit**: kWh werden geschätzt, Notiz „… · Netz geschätzt ×1,03“ (Faktor siehe unten).
- **Art:** Zuhause (AC) · Arbeit (AC) · DC 50 · HPC. Preise werden je Art gemerkt
  (Zuhause 0,29 €, Arbeit 0,00 €, DC aus der letzten Ladung).
- **Kilometerstand:** ab zwei Ladungen mit km berechnet die App den Verbrauch je Abschnitt
  (*Ende-% der letzten Ladung − Start-% dieser Ladung × 28 kWh*).
- **Statistik** (Jahr, Monate nach Zuhause/Arbeit/Schnelllader), **Monatsübersicht**, **Verbrauch**.
- **Ladungen** – Liste, Löschen mit zweitem Tipp. **CSV** exportieren/importieren (Semikolon, Dezimalkomma).

## Google-Tabelle

Tabelle „Nils Ladebuch“, Blätter **Ladebuch** (ID · Datum · Art · Start % · Ende % · kWh · €/kWh ·
Kosten € · Dauer · Notiz · km-Stand) und **Monate**.

**Einrichtung**

1. Neue Google-Tabelle anlegen.
2. **Erweiterungen → Apps Script**, Inhalt von [`google-sheet/Ladebuch.gs`](google-sheet/Ladebuch.gs) einfügen.
3. `const TOKEN = '…'` auf ein eigenes Passwort setzen, speichern.
4. Funktion **setup** einmal ausführen, Berechtigungen erlauben („nicht überprüfte App“ → *Erweitert → Weiter zu …*).
5. **Bereitstellen → Neue Bereitstellung → Web-App**, *Ausführen als: Ich*, *Zugriff: Jeder* → URL (`…/exec`) kopieren.
6. In der App: Ladebuch → **Google-Sheet-Verbindung** → URL + Token → **Speichern & testen**.

**12-V-Blatt (neu seit 20.12.2026):** Mit dem aktuellen Script legt die App beim ersten Abgleich selbst ein Blatt **12V**
an (ID in ms · Zeit · Spannung · Standzeit). Alle Ruhewerte wandern dorthin; bei einem neuen Handy holt sich die App die
Historie von dort zurück. Zeigt die Kurve „⚠ Apps-Script im Sheet aktualisieren“, läuft noch das alte Script → unten aktualisieren.

**Script aktualisieren:** TOKEN-Zeile sichern, Script ersetzen, TOKEN wieder einsetzen, speichern →
**Bereitstellen → Bereitstellungen verwalten → Stift → Version „Neue Version“** (nicht „Neue Bereitstellung“, sonst neue URL).

**Abgleich**

- Neue Ladungen und Löschungen gehen automatisch in die Tabelle.
- **Automatischer Abgleich:** 5 s nach dem Speichern, beim Öffnen der App und beim Zurückkehren
  (max. 1×/min) prüft die App, ob Einträge der **letzten 14 Tage** in der Tabelle fehlen, und schickt sie nach.
  Ältere, im Sheet bewusst gelöschte Zeilen kommen nicht zurück.
- Änderungen *in der Tabelle* holt **„Aus Sheet laden“**. Zahlen mit **Komma** eingeben.
- **„Alle hochladen“** schickt alles (Doppelte werden übersprungen).
- Spalte **ID** darf ausgeblendet, aber **nicht gelöscht** werden.

**Blatt „Monate“** (deutsche Formelschreibweise):

| Zelle | Formel |
|---|---|
| A2 | `=WENNFEHLER(SORT(UNIQUE(FILTER(DATUM(JAHR(Ladebuch!B2:B);MONAT(Ladebuch!B2:B);1);Ladebuch!B2:B<>""));1;FALSCH);"")` |
| B2 | `=ARRAYFORMULA(WENN(A2:A="";;ZÄHLENWENNS(Ladebuch!B2:B;">="&A2:A;Ladebuch!B2:B;"<="&MONATSENDE(A2:A;0))))` |
| C2 | `=ARRAYFORMULA(WENN(A2:A="";;SUMMEWENNS(Ladebuch!F2:F;Ladebuch!B2:B;">="&A2:A;Ladebuch!B2:B;"<="&MONATSENDE(A2:A;0))))` |
| D2 | `=ARRAYFORMULA(WENN(A2:A="";;TEXT(SUMMEWENNS(Ladebuch!H2:H;Ladebuch!B2:B;">="&A2:A;Ladebuch!B2:B;"<="&MONATSENDE(A2:A;0));"0.00 €")))` |
| E2 | `=ARRAYFORMULA(WENN(A2:A="";;TEXT(WENNFEHLER(SUMMEWENNS(Ladebuch!H2:H;Ladebuch!B2:B;">="&A2:A;Ladebuch!B2:B;"<="&MONATSENDE(A2:A;0))/SUMMEWENNS(Ladebuch!F2:F;Ladebuch!B2:B;">="&A2:A;Ladebuch!B2:B;"<="&MONATSENDE(A2:A;0))*100;0);"0.0")))` |

Spalte A als `MMMM JJJJ` formatieren. In TEXT()-Formaten **Punkt** als Dezimaltrenner.

## Benachrichtigung aufs Handy (ntfy)

Die App plant beim Laden eine Nachricht bei **ntfy.sh** für den errechneten Zeitpunkt – kommt auch bei geschlossener App.

1. App **ntfy** installieren.
2. Nils → Laden → **„Benachrichtigung aufs Handy“** → Thema (`nils-…`) kopieren.
3. In ntfy **„+“** → Thema einfügen → abonnieren.
4. In Nils Haken setzen, Stufe wählen (70 / 80 / 90 % / Ziel), **Test-Nachricht senden**.

Die Nachricht beruht auf der **Prognose** des Laderechners. Neu geplant wird bei geänderter Leistung/Startzeit/Start-%;
„Ladevorgang stoppen“ zieht sie zurück. Thema = Passwort. Für ntfy die Akku-Optimierung ausschalten.
Kontrolle: `https://ntfy.sh/DEIN-THEMA/json?poll=1&scheduled=1`.

## Neues Handy

1. Altes Gerät: Ladebuch → Google-Sheet-Verbindung → **„QR-Code fürs Handy“**.
2. Neues Handy: Nils installieren, QR-Code scannen, Link öffnen → **Übernehmen** (Google-Verbindung + ntfy-Thema).
3. **Aus Sheet laden**, ntfy-Thema abonnieren.
4. Akku → Verbinden, **Kilometerstand neu abgleichen**.

Ohne Tabelle: CSV exportieren / importieren.

## Wo liegen welche Daten?

| Was | Wo | Hinweis |
|---|---|---|
| Laderechner-Eingaben, laufende Ladung | Gerät | – |
| Ladebuch | Gerät + Google-Tabelle | automatischer Abgleich |
| Google-URL & Token, ntfy-Thema | Gerät | per QR-Code übertragbar |
| Lade-Erkennung (Anker, offener Vorschlag) | Gerät (`nils-obd-anchor`, `nils-obd-pending`) | bleibt bei Updates erhalten |
| km-Abgleich | Gerät (`nils-obd-odo`) | nach Neuinstallation neu abgleichen |
| 12-V-Ruhewerte (ein Wert je Tag, bis 400 Tage), letzter Wachzeitpunkt | Gerät (`nils-obd-12v`, `nils-obd-awake`) + Google-Tabelle (Blatt 12V) | Abgleich über die Ladebuch-Verbindung |
| Letzter Akku-Stand (für die Anzeige ohne Verbindung) | Gerät (`nils-obd-last`) | wird beim Lesen laufend aktualisiert |
| Position beim letzten Lesen, Orte Zuhause/Arbeit | Gerät (`nils-obd-pos`, `nils-obd-places`) | bleibt auf dem Handy, kein Sheet-Abgleich; nach Neuinstallation Orte neu setzen |
| Foto von Nils (verkleinert, ca. 150–250 KB) | Gerät (`nils-obd-photo`) | nach Neuinstallation neu wählen |
| Zellspannungen (1 Schnappschuss pro Tag, 90 Tage) | Gerät (`nils-obd-cells`) | – |
| Schlüssel im Reiter Route (freiwillig, unter „Einstellungen“) | Gerät (`ladestopp.keys`) | kein Sheet-Abgleich; nach Neuinstallation neu eintragen |
| Start und Ziel im Reiter Route | werden nicht gespeichert | gehen für Adresssuche und Route ins Internet (Photon und OSRM, mit Schlüssel OpenRouteService) – bei leerem Start auch dein Standort |
| Geplante Benachrichtigung | ntfy.sh (max. 3 Tage) | – |

Android-App und Web-App haben **getrennte** Speicher. Deinstallieren löscht die lokalen Daten – die Tabelle ist das Backup.

## Hilfe bei Problemen

| Problem | Lösung |
|---|---|
| App findet den Adapter nicht | Car Scanner, nRF Connect, ABRP-OBD schließen (nur eine Verbindung möglich). Bluetooth aus/an. Adapter ab- und wieder anstecken |
| „Verbunden – Auto auf ‚Ready‘ für Akkuwerte“ | Akku schläft (Auto aus, nicht am Laden) → Auto auf Ready, dann Akku → ▶ Live. Die 12-V-Ruhespannung wird dabei trotzdem gemessen |
| 12-V-Wert „erst nach 2 h Standzeit“ | Auto war vor Kurzem an → Wert wäre durch Oberflächenladung zu hoch; später erneut öffnen |
| Blauer Ring am Adapter aus | normaler Schlafmodus (spart Strom); wacht auf, wenn die App verbindet |
| Kein „Ladung erkannt“ | Zwischen den beiden Verbindungen wurde gefahren → von Hand eintragen. Oder: vor dem Laden war die App nicht verbunden |
| Dauer im Vorschlag zu lang | Ready-Zeit zählt mit → Dauer mit Wallbox-App vergleichen |
| km fehlt im Vorschlag | Kilometerstand noch nicht (oder nicht mehr) mit Tacho abgeglichen (⚠ an der Kachel) |
| Nils fehlt in Android Auto | App wurde nicht „aus Play“ installiert (z. B. Update über Chrome) → per adb mit `-i com.android.vending` neu installieren, siehe Android Auto |
| Android Auto: „Bluetooth-Berechtigung fehlt“ | Nils am Handy öffnen, Akku → Verbinden, Berechtigungen erlauben |
| Android Auto: „Adapter nicht erreichbar“ | Car Scanner/nRF Connect geschlossen? Adapter ab- und anstecken |
| Android Auto: „Akku antwortet nicht“ | Auto ist nicht auf Ready (z. B. nur Zündung an) |
| Fehlercodes | mit Car Scanner lesen („Diagnosefehlercodes“). **Nicht löschen** – sonst Kilometerstand in Nils neu abgleichen |
| „App nicht installiert“ beim Update | alte App deinstallieren, neu installieren (Ladebuch danach „Aus Sheet laden“) |
| Standort: „nicht erlaubt“ | Android → Einstellungen → Apps → Nils → Berechtigungen → **Standort** erlauben („Nur während der Nutzung“ reicht, „genau“ aktiv) |
| Standort: „Zeitüberschreitung“ / „zu ungenau“ | Ortung braucht freien Himmel oder ein paar Sekunden – am Fenster/draußen nochmal; Standortdienst des Handys an? |
| Art im Ladebuch nicht vorgewählt | Orte nicht festgelegt, Auto stand außerhalb von 250 m, oder beim Lesen gab es keine Ortung (Standort erlaubt?) |
| Ladung fehlt in der Tabelle | App öffnen – der Abgleich schickt sie nach; sonst „Alle hochladen“ |
| Route: „Demo mit erfundenen Ladestationen“ | Die Säulendaten waren nicht abrufbar → App schließen und neu öffnen. Bleibt es dabei: Gibt es das Repo `kalkulisto/ladestopp` samt GitHub Pages noch? |
| Route: „Adresssuche (Photon) ist nicht erreichbar“ | Internet prüfen, später erneut suchen. Passiert es öfter: kostenlosen OpenRouteService-Schlüssel unter „Einstellungen“ eintragen |
| Route: „keine passende Säule erreichbar“ | Mit mehr Akku starten, „Laden bis“ erhöhen, „Mindestens am Stopp“ oder „Mindestens am Ziel“ senken |
| Route: bekannte Säule wird nicht vorgeschlagen | Nils zeigt nur passende Stopps für die Strecke, keine vollständige Liste → **Schnelllader in der Nähe** nutzen. Fehlt sie auch dort, steht sie nicht (oder mit unter 100 kW) im Register |
| Route: Akkustand wird nur angeboten, nicht eingetragen | Der Wert ist älter als 30 Minuten → antippen oder das Auto verbinden |
| Route: Säule liegt an einer Raststätte | Fahrtrichtung prüfen – sie steht nicht in den Daten |
| Route: Knopf „Ganze Route in Google Maps“ fehlt | Mehr als neun Ladestopps nimmt Google Maps nicht an → Säulen einzeln öffnen |
| Adapter abziehen? | Im Alltag nein (Schlafstrom ≈ 3 mA). Bei Standzeiten ab 1–2 Wochen, schwacher 12-V-Batterie oder in der Werkstatt ja |
| Alte Version (Web-App) | App mit Internet öffnen, schließen, erneut öffnen |
| Prognose zu schnell/langsam | Ladeleistung anpassen: Wallbox-kWh ÷ Ladedauer = reale kW |
| „#ERROR!“ im Blatt „Monate“ | Formeln oben einsetzen (deutsche Schreibweise, Semikolon) |
| Benachrichtigung kommt nicht | Status „geplant … Uhr“ prüfen, Test-Nachricht, ntfy-Akku-Optimierung aus |

---

## Dateien & Aufbau

| Datei | Zweck |
|---|---|
| `index.html` | Kern-App: Laderechner, Ladebuch, Statistik, Google-Sync, ntfy (HTML/CSS/JS) |
| `layout.js`, `layout.css` | Reiter-Layout: verteilt die Bereiche auf 🚗 Auto (nur App) · ⚡ Laden · 🧭 Route · 🔋 Akku (nur App) · 📒 Ladebuch, ohne die Kern-Logik zu ändern |
| `strecke.js` | Reiter 🧭 Route: lädt den Baustein aus `route/` in einen Rahmen und schickt ihm den Ladestand aus dem Auto |
| `route/` | fertiger Baustein aus `kalkulisto/ladestopp` (`npm run build:nils`), **nicht von Hand ändern** |
| `obd.js`, `obd.css` | Akku-Bereich: BLE/ELM327, Dekodierung, Dashboard, Live, Lade-Erkennung, Kilometer, Auto-Karte. Nur in der App aktiv (`Capacitor.isNativePlatform()`) |
| `manifest.webmanifest`, `sw.js`, `icon-*.png` | Web-App: Installation, Offline-Cache, Icons |
| `qrcode.js` | QR-Code (qrcode-generator, MIT) |
| `google-sheet/Ladebuch.gs` | Apps Script für die Google-Tabelle |
| `obd-test.html` | Web-Bluetooth-Testseite (funktioniert mit diesem Adapter nicht zuverlässig, nur Referenz) |
| `android-app/` | Capacitor-Hülle der Android-App (siehe unten) |
| `android-app/android/` | natives Android-Projekt (im Repo), inkl. Android-Auto-Code in `app/src/main/java/de/kalkulisto/nilsobd/` |
| `.github/workflows/android-app.yml` | baut die APK bei jedem Push |

Die Web-App läuft über **GitHub Pages** (Branch `main`). Nach Änderungen an Web-Dateien die
Cache-Version in `sw.js` (`ioniq-laden-vNN`) erhöhen.

Kommunikation zwischen den Modulen: `obd.js` sendet nach jedem Lesen das Event `nils-obd`;
`index.html` ruft am Ende jeder Laderechner-Berechnung (1×/s) `window.NilsCalcHook({startSoc, targetSoc, capacity, mode, stopped, startMs})`
auf – `obd.js` setzt darin den echten Ladestand ein (`realSoc()`: verbunden mit Werten < 3 Min. = live, auch ohne Laden → Status „Lädt nicht“;
sonst `nils-obd-last`, wenn `LAST.at > startMs`, also neuer als der Ladestart des Laderechners; AC beim Laden: Fertig-Zeit aus echter
Leistung (< −0,3 kW), DC: nur Zahlen/Balken). Zusätzlich ruft der Hook `takeIntoCalculator()` (einmal je geändertem gerundeten Stand), solange `live && !sawCharging` und das Feld nicht fokussiert ist. Die Auto-Karte im Laden-Reiter wird bei Verbindung immer kompakt (`merged()` = `liveCar()`). `layout.js` verschiebt `#lbListDetails` über die Statistik und blendet
die Uhrzeit-Karte (`#liveClock`-Container, Klasse `nils-hide`) außerhalb des Laden-Reiters aus.
`layout.js` legt in der App zusätzlich `#panel-auto` an (erster Reiter, Start immer dort, im Browser nicht vorhanden; der Seitenkopf „Nils – Lademonitor“
wird dort ausgeblendet). `obd.js` füllt ihn in `renderHome()` (Aufruf am Ende von `renderQuick`, `renderHero`, `renderPlaces`, `renderCharge`;
`homeReady` verhindert Aufrufe, bevor die Konstanten definiert sind) und verweist per `data-go` auf die vorhandenen Reiter. Das Klima wird in
`nils-obd-last` (`hvac`) mitgespeichert, damit es auch ohne Verbindung dasteht. **Farben:** neutrale Palette (z. B. `#0b0b0c` Hintergrund,
`#161618` Karten, `#2a2a2d` Rahmen, `#86868b`/`#a1a1a6` Text) ersetzt das frühere Navy in `index.html`, `layout.css`, `obd.css`, `obd.js`
und `manifest.webmanifest` (auch die Tailwind-`rgb()`-Werte der Slate-Klassen).
**Route:** `layout.js` legt `#panel-route` an und sendet bei jedem Reiterwechsel das Event `nils-tab` (detail = id). `strecke.js` lädt beim
ersten Öffnen `route/index.html` in ein iframe (gleicher Ursprung). Der Baustein meldet `nils-route-ready` per `postMessage`, dann und nach jedem
`nils-obd` antwortet `strecke.js` mit `{type:'nils-soc', soc, at, live}` aus `window.NilsSoc` (= `realSoc()` in `obd.js`). Säulendaten kommen zur Laufzeit von
`https://kalkulisto.github.io/ladestopp/stations.json` – das Repo `kalkulisto/ladestopp` samt GitHub Pages muss also bestehen bleiben.
`layout.js` stellt `window.NilsTabs.show(id)` und `.badge(id, an)` bereit; die Übernahme in Laderechner
und Ladebuch erfolgt über die vorhandenen Felder/Buttons (`startSocInput`, `btnSetNow`, `lbNewBtn`, `lb*`).

## Android-App bauen

- **Capacitor 8** + **@capacitor-community/bluetooth-le 8** (`android-app/package.json`).
- `npm run build:www` kopiert `index.html`, `layout.*`, `obd.*`, `strecke.js`, `route/`, `qrcode.js`, Manifest und Icons nach
  `android-app/www/` und bündelt den BLE-Client (`src/ble.js` → `www/ble-bundle.js`, esbuild).
- Das native Projekt `android-app/android/` liegt **im Repo** (seit 16.12.2026, wegen Android Auto).
  Icons wurden einmalig mit `@capacitor/assets` aus `android-app/assets/` erzeugt.
  Signatur (`debug.keystore`) und `versionCode = GITHUB_RUN_NUMBER` stehen in `app/build.gradle`.
- GitHub Action `android-app.yml` (bei Push auf `main` in `android-app/**` oder den Web-Dateien):
  `npm ci` → `build:www` → `cap sync android` → `gradlew assembleDebug` →
  Release **nils-obd-latest** (Asset `nils-obd.apk`) wird ersetzt.
- `android-app/debug.keystore` ist ein reiner Debug-Schlüssel (Passwort `android`) – fest, damit Updates
  über die alte Version installiert werden können. App-ID `de.kalkulisto.nilsobd`, Name „Nils“.
- Statusleiste: Capacitor liefert `--safe-area-inset-*`, `obd.css` setzt dafür `body.is-app`.
- Service Worker wird in der App nicht registriert.

### Android Auto (nativ, Java)

| Datei | Zweck |
|---|---|
| `NilsCarAppService.java` | Einstieg, Kategorie **IoT**, `HostValidator.ALLOW_ALL_HOSTS_VALIDATOR` (private App) |
| `NilsSession.java` | erzeugt den Bildschirm |
| `DashboardScreen.java` | `ListTemplate` mit 6 Zeilen. **Zeilentitel bleiben konstant**, nur Texte ändern sich → Android Auto wertet Updates als „Refresh“ (kein Schritt-Limit). `invalidate()` höchstens ~1×/s |
| `ObdWorker.java` | eigener BLE-/ELM327-Leser: gekoppelten `IOS-Vlink` suchen, `connectGatt(TRANSPORT_LE)`, ggf. GATT-Cache leeren, Kanal 18F0 bzw. E781, CCCD einschalten, Init wie obd.js, dann alle 2 s `2101`, `2105`, `ATRV`. Dekodierung identisch zu obd.js |

Manifest: `com.google.android.gms.car.application` → `res/xml/automotive_app_desc.xml`, `minCarApiLevel = 1`,
Dienst mit Intent-Filter `androidx.car.app.CarAppService` + Kategorie IoT. Abhängigkeit `androidx.car.app:app:1.4.0`.
Android Auto akzeptiert die App nur, wenn der Installer `com.android.vending` ist (Play oder `adb install -i com.android.vending`).
Der Dienst startet beim Öffnen von Nils in Android Auto und stoppt beim Schließen (Lifecycle `onStart`/`onStop`).

## OBD: Adapter, Befehle, Dekodierung

**Adapter:** Vgate iCar Pro 2S, Name `IOS-Vlink`, ELM327 v2.3, Dual-Mode (klassisch + BLE).
BLE-Kanäle (per nRF Connect ermittelt, die App probiert beide):

| Service | Notify | Write |
|---|---|---|
| `0x18F0` | `0x2AF0` | `0x2AF1` |
| `e7810a71-73ae-499d-8c15-faa9aef0c3f2` | `bef8d6c9-9c21-4c9e-b632-bd58c1009f9f` | dieselbe |

Antwortende = `>`. Die App bevorzugt einen gekoppelten Adapter (`getBondedDevices`) und leert bei
leerer Service-Liste den Android-GATT-Cache (`discoverServices`).

**Init:** `ATZ` · `ATE0` · `ATL0` · `ATS1` · `ATH0` · `ATSP6` (CAN 11 bit / 500 kbit) · `ATSH7E4` (BMS).

**2101 (BMS, 62 Bytes)** – Index ab `61 01` = 0; mit Car Scanner abgeglichen:

| Byte | Wert | Umrechnung |
|---|---|---|
| 6 | SoC BMS | ÷ 2 % |
| 7–8 / 9–10 | max. Lade-/Entladeleistung | ÷ 100 kW |
| 12–13 | Strom (mit Vorzeichen, − = Laden) | ÷ 10 A |
| 14–15 | Akkuspannung | ÷ 10 V |
| 16–21 | Modultemperaturen | °C (signed) |
| 25 / 26 | max. Zellspannung / Zellnr. | ÷ 50 V |
| 27 / 28 | min. Zellspannung / Zellnr. | ÷ 50 V |
| 31 | 12-V-Spannung | ÷ 10 V |
| 32–35 / 36–39 | Lade-/Entlade-Ah gesamt | ÷ 10 Ah |
| 40–43 / 44–47 | geladene/entladene kWh gesamt | ÷ 10 kWh |
| 48–51 | Betriebszeit | Sekunden |
| 59–60 | Isolationswiderstand | kΩ |

**2105 (BMS, 48 Bytes):** 27–28 SoH ÷ 10 % · 29 Zelle mit stärkster Alterung · 30–31 min. Alterung ÷ 10 % ·
32 deren Zellnr. · 33 SoC Anzeige ÷ 2 % · 11–17 weitere Modultemperaturen.

**2102 / 2103 / 2104 (BMS, je 32 Zellen):** Bytes 6–37 = Zellen 1–32 / 33–64 / 65–96, je ÷ 50 V
(20-mV-Auflösung). Plausibilität 2,5–4,3 V; Selbsttest gegen 2101 Byte 25/27 (max./min.). Gelesen beim Aufklappen,
mit „Zellen lesen“ oder im Live-Modus bei aufgeklapptem Bereich. Ein Schnappschuss je Tag (mV-Werte + SoC) wird gespeichert.
*Mit echten Daten geprüft (16.12.2026): „✓ passt zu BMS“.*
Beim Aufklappen gibt es genau **einen** automatischen Versuch (`cellsTried`); Fehler stehen als Text in der Karte (`cellsErr`), ohne Pop-up.

**Kilometer-Zähler am Anschlag:** `0131` reicht nur bis 65.535. Ab 64.000 warnt die Kachel („läuft in x km über“).
Der Überlauf wird als Sprung auf kleine Werte erkannt (Versatz + 65.536). Bleibt der Zähler stattdessen **bei 65.535 stehen**
(`sat`), zeigt die Kachel eine Warnung und es werden keine km mehr ins Ladebuch übernommen. Ob der Ioniq überläuft oder
stehen bleibt, ist offen – erst bei ≈ 65.535 km (voraussichtlich im Frühjahr 2027) sichtbar.

**Kilometer:** `ATSH7DF` → `0131` (Strecke seit Fehlercode-Löschung, km = A·256 + B) → zurück `ATSH7E4`.
Bei Nils identisch mit dem Tacho (59.949 km am 15.12.2026).

**12 V:** Die angezeigte Standzeit („nach max. x h Stand“) rechnet ab dem letzten Mal, dass die App das Auto wach gesehen hat –
fährst du ohne App, ist die echte Standzeit kürzer (daher „max.“).

**12 V:** `ATRV` bei jedem Lesen (misst der Adapter selbst, geht auch bei ausgeschaltetem Auto).
Ruhewerte: nur wenn das Auto ≥ 2 h nicht wach war und für den heutigen Kalendertag (Gerätezeit) noch kein Wert gespeichert ist – es zählt also der erste Wert des Tages (sonst im Log vermerkt). Beim Abgleich mit dem Sheet bleibt je Tag ebenfalls nur der früheste Wert; Mehrfach-Zeilen im Blatt aus der Zeit davor ignoriert die App (kannst du dort von Hand löschen).
Abgleich mit dem Sheet (`sync12` in `obd.js`, gleiche URL/Token wie das Ladebuch): `GET …&action=v12` liefert `{ok, v12:[{at,v,restH}]}`,
fehlende lokale Werte gehen per `POST {action:'v12', entries}` hoch (no-cors, ID = Zeitstempel in ms, Duplikate ignoriert),
fehlende Werte aus dem Sheet werden lokal ergänzt. Ein altes Script liefert kein `v12`-Feld → Hinweis in der Kurve.
Der letzte Akku-Stand (`nils-obd-last`: 2101, 2105, km) wird bei jedem erfolgreichen Lesen höchstens alle 10 s gespeichert und beim Ausblenden der App.
Antwortet 2101 (Auto wach), wird nur der Wachzeitpunkt gemerkt (`nils-obd-awake`). Antwortet 2101 nicht
(Auto schläft) und liegt der letzte Wachzeitpunkt ≥ 2 h zurück (oder ist unbekannt), wird der Wert als
**Ruhespannung** gespeichert (`nils-obd-12v`, ein Wert je Kalendertag). Bei schlafendem Auto werden
alte Akkuwerte verworfen und km nicht abgefragt.

**Klima (7B3, `220100`, Antwort `62 01 …`, 38 Bytes)** – mit zwei Messungen am 19.12.2026 abgeglichen
(kalt: Innen 9,0 °C, Außen 7,5 °C bei Tacho 7 °C; nach Fahrt: Innen 21,5 °C, Außen 6,5 °C):

| Byte | Wert | Umrechnung |
|---|---|---|
| 8 | Innenraumtemperatur | ÷ 2 − 40 °C |
| 9 | Außentemperatur | ÷ 2 − 40 °C |
| 10 | weiterer Fühler (blieb kalt: 9,0 → 8,5 °C) | ÷ 2 − 40 °C – ungenutzt |
| 3 | vermutlich Soll-Temperatur (23 °C, unverändert) | ÷ 2 − 40 °C – ungenutzt |
| 4 | `50`, blieb gleich – **keine** Luftfeuchtigkeit | – |
| 28–31 | wärmer nach Fahrt (Lüftungsdüsen?) | ungeklärt |

Ablauf wie beim Kilometerstand: `ATSH7B3` → `220100` → immer zurück `ATSH7E4`. Nur wenn der Akku antwortet (Auto wach);
höchstens alle 30 s; nach einem Fehlschlag (z. B. `NO DATA`) erst nach 5 min wieder – die Kachel entfällt dann.
Nur in `obd.js` (Android Auto liest das Klima nicht).

**Noch nicht genutzt, laut Community vorhanden:** Bordladegerät AC-Seite, Reifendruck (7A0), Fahrdaten (VMCU/MCU), Fehlercodes.

## Lade-Erkennung & Kilometerstand

- Nach jedem Lesen wird ein **Schnappschuss** gebildet: Anzeige-SoC, BMS-SoC, kWh geladen/entladen,
  Betriebszeit, km (nur wenn abgeglichen).
- **Anker** (`nils-obd-anchor`) = letzter Stand ohne Ladung. Beim nächsten Lesen:
  - entladen > 0,5 kWh seit Anker → gefahren → neuer Anker (bei gleichzeitiger Ladung Hinweis im Log);
  - geladen ≥ 0,5 kWh, nicht gefahren, **lädt nicht mehr** → **Vorschlag** (`nils-obd-pending`):
    Start-/Ende-SoC, Akku-kWh, Dauer = Δ Betriebszeit, Datum = Ende − Dauer;
  - lädt gerade → Anker bleibt, Anzeige „Ladung läuft“;
  - nichts passiert → Anker auffrischen.
- Ein Vorschlag bleibt bis Speichern/Verwerfen stehen; danach wird der aktuelle Stand zum Anker.
  Ist seitdem gefahren (> 0,5 kWh entladen) oder erneut geladen (≥ 0,5 kWh) worden, zeigt der Kasten eine Warnung.
- **Gemischt** (`nils-obd-mixed`): Wurde zwischen Anker und jetzt geladen **und** gefahren und ist der Ladestand gestiegen
  (> 2 %), lässt sich keine Ladung ableiten → Kasten „Ladung nicht erkannt“ im Laden-Reiter, bis **Verstanden** oder
  Speichern/Verwerfen eines Vorschlags ihn löscht.
- „Ins Ladebuch“: öffnet das normale Formular, setzt Datum, Start/Ende, Dauer, km, Notiz „Akku +x kWh (OBD)“,
  kWh leer (Platzhalter „Wallbox-kWh“); steht das Auto bei einem festgelegten Ort → Art `HOME`/`WORK` (siehe unten);
  Durchschnitt > 11 kW → Art „DC 50“ (gewinnt, auch bei einem Ort).
- **Verbrauch laut Ladebuch** (`obd.js`: `lbEntries()`, `lbConsumption()`, `tileLb()`): liest `ioniq_vfl_ladebuch_v1` (Cache über den Rohstring),
  sortiert nach Datum, dann Kilometerstand. Erste und letzte Ladung **mit** Kilometerstand sind die Grenzen, `km = odo_letzte − odo_erste`
  (mindestens `LB_MIN_KM` = 200). Energie = Summe der Netz-kWh aller Ladungen **nach** der ersten bis einschließlich der letzten (auch ohne
  Kilometerstand), minus `(Ende-% letzte − Ende-% erste) / 100 × 28 kWh × lossFactor()` (nur wenn beide Ende-% vorhanden). Ergebnis
  `Energie / km × 100`. Ein zweiter Durchlauf mit Start ab „heute − 90 Tage“ liefert den Wert der letzten 90 Tage.
- **Foto** (`obd.js`, Abschnitt „Foto von Nils“, Stil in `obd.css`): `<section class="nils-hero">` vor der Auto-Karte im Laden-Panel.
  Das `<input type="file" accept="image/*">` öffnet in der Capacitor-WebView den Android-Auswahldialog; `shrinkPhoto()` zeichnet das Bild
  auf ein Canvas (max. 1200 px breit, EXIF-Drehung übernimmt der Browser) und speichert `toDataURL('image/jpeg', 0.82)` als Rohstring in
  `nils-obd-photo`. Im Akku-Reiter zeichnet `renderHero()` dasselbe Bild einmal in `#obdAkkuHero`; `akkuSoc(a, c, old)` aktualisiert aus
  `renderDash()` nur den Text der Leiste unter dem Bild (Anzeige-SoC `c.socDisplay`, BMS-SoC, Ladeleistung bei `power < -0,05 kW`), und `renderDash()` lässt
  die große Ladestand-Kachel weg, solange `photoOn` gilt. Schlägt das Speichern fehl (Datei kein Bild, Speicher voll), bleibt ein vorhandenes Foto und eine Warnung erscheint.
- **Standort** (`obd.js`, Abschnitt „Standort“): `touchPos()` fragt bei jedem `readAll()` (nicht blockierend, höchstens 1×/min)
  `navigator.geolocation.getCurrentPosition` (hohe Genauigkeit, 15 s, `maximumAge` 30 s) und speichert `nils-obd-pos` =
  `{at, lat, lon, acc}`. Die Capacitor-WebView fragt die Android-Berechtigung selbst an
  (`BridgeWebChromeClient.onGeolocationPermissionsShowPrompt`); `ACCESS_FINE/COARSE_LOCATION` stehen im Manifest (auch vom BLE-Plugin).
  Der Schnappschuss trägt `pos` (Position, wenn jünger als 5 min). `chargePlace(p)` nimmt `p.end.pos`, sonst `p.start.pos`, sonst
  `POS` (wenn nicht älter als das Ladeende) und liefert über `placeOf()` den **näheren** Ort im Umkreis `PLACE_R` = 250 m
  (Haversine) aus `nils-obd-places` = `{HOME:{lat,lon}, WORK:{lat,lon}}`. „Hier ist …“ nimmt eine frische Position
  (`maximumAge` 0) und lehnt Genauigkeiten > 300 m ab. Alternativ `parseCoords()`: Dezimalgrad („50.8572,7.6967“, auch mit Komma als
  Dezimaltrenner) oder Grad/Minuten/Sekunden mit N/S/E/W; genau zwei Werte, Breite ≤ 90°, Länge ≤ 180°, sonst Fehlermeldung. Karte: `https://www.google.com/maps/search/?api=1&query=lat,lon`
  (Capacitor öffnet fremde Links per Intent in Maps).
- **Schätzung Arbeit:** Steht/wechselt die Art auf `WORK` und ist kWh leer (oder noch der Schätzwert), setzt
  `obd.js` kWh = Akku-kWh × Faktor (1 Nachkommastelle) und hängt „· Netz geschätzt ×f“ an die Notiz.
  Zurück auf andere Art → Feld wieder leer; Eingabe von Hand → Schätzung samt Notiz-Zusatz entfällt.
  **Faktor** (`lossFactor()`): Σ Wallbox-kWh ÷ Σ Akku-kWh über Ladebuch-Einträge Art Zuhause mit
  Notiz „Akku +x kWh (OBD)“, Akku ≥ 2 kWh, Verhältnis 0,95–1,4; begrenzt auf 1,00–1,30; ohne Daten 1,08.
- **Kilometer** (`nils-obd-odo`): `{offset, last, calibrated}`. km = Rohwert + Versatz. Springt der Rohwert von > 60.000 auf < 5.000
  (Überlauf bei 65.535), wird der Versatz um 65.536 erhöht. Fällt er sonst (Fehlercodes gelöscht → Zähler auf 0),
  gilt der Abgleich als verloren (⚠ an der Kachel, km nicht mehr ins Ladebuch). Abgleich setzt Versatz = Tacho − Rohwert.

## Ideen & offene Punkte

- Route: eigener Verbrauchswert aus Ladebuch und Fahrten neben 15/18/21 kWh/100 km; Höhenprofil
- Akku-kWh als eigene Spalte im Sheet → Ladeverlust je Ladeart in der Statistik
- Bordladegerät (AC-Seite) auslesen → Wallbox-kWh ohne Abtippen
- Ehrlicher SoH aus Δ kWh ÷ Δ BMS-SoC über viele Ladungen
- Zellen-Verlauf als Diagramm (Daten werden schon gesammelt)
- Heizleistung/Winterverbrauch (Klima-Bytes 28–31 klären), Reifendruck, Fehlercodes
- Bildschirm wach halten im Live-Modus
- Android Auto: Verbrauch kWh/100 km der Fahrt (braucht km), Abstimmung mit der Handy-App (nur eine Verbindung),
  Schnappschuss für die Lade-Erkennung beim Start/Ende von Android Auto
- Optional: MacroDroid-Anleitung (Nils bei Auto-Bluetooth öffnen)

## Änderungsverlauf

| Datum | Änderung |
|---|---|
| 30.12.2026 | Reiter Route: **Schnelllader in der Nähe** und **Vor der Abfahrt laden** bei zu wenig Akku |
| 29.12.2026 | Reiter Route: **Mindestens am Ziel** – gewünschter Akkustand bei Ankunft |
| 28.12.2026 | Reiter Route: Schalter **Nur autobahnnah** (höchstens 3 km Umweg, standardmäßig an) |
| 28.12.2026 | Neuer Reiter **🧭 Route**: Ladestopps entlang einer Strecke (aus der App „Ladestopp“), Akkustand kommt aus dem Auto, Übergabe an Google Maps · Zeile „Route“ auf der Startseite |
| 26.12.2026 | Startseite „Auto“: Abstand nach oben, damit „Nils“ nicht unter der Statusleiste klebt |
| 22.12.2026 | **Start-Ladestand automatisch** = echter Stand (verbunden, noch keine Ladung in dieser Verbindung) |
| 22.12.2026 | **Laden-Reiter zeigt den echten Ladestand**, wenn er bekannt ist: verbunden immer (auch ohne Laden: „Lädt nicht“), sonst der letzte gelesene Stand, falls neuer als der Ladestart; vorher blieb die Schätzung stehen (z. B. 100 % bei echten 91 %) |
| 21.12.2026 | Startseite, Zeile **Klima**: bei „Ready“ Innen + Außen, sonst letzte Außentemperatur mit Zeitangabe |
| 21.12.2026 | **Startseite „Auto“** im Tesla-Stil (Ladestand, Foto, vier Schnellsymbole, Karte, Listenzeilen) als erster Reiter der App · **neutrales Anthrazit** statt Navy in der ganzen App · Klima-Werte bleiben ohne Verbindung sichtbar |
| 21.12.2026 | Neue Kachel **Verbrauch laut Ladebuch** (Netz-kWh ÷ km, mit Wert der letzten 90 Tage) im Akku-Reiter unter „Lebenszeit & Kilometer“ |
| 21.12.2026 | Doku: Rekuperation in „Geladen“ am eigenen Auto bestätigt (Kurzfahrt, +1 kWh) |
| 21.12.2026 | Ladestand im Akku-Reiter als **schmale Leiste unter dem Foto** statt auf dem Bild (überdeckt das Auto nicht mehr) |
| 21.12.2026 | **Foto im Akku-Reiter** mit aktuellem Ladestand (ersetzt dort die große Ladestand-Kachel) |
| 21.12.2026 | **Foto von Nils** als Motiv oben im Laden-Reiter (selbst gewählt, nur auf dem Handy gespeichert) |
| 21.12.2026 | Orte auch per **Koordinaten einfügen** (aus Google Maps kopiert) statt nur vor Ort |
| 21.12.2026 | **Standort:** Handy-Position beim letzten Lesen als „Auto zuletzt hier“ mit Karten-Link (Akku-Reiter, Laden-Karte ohne Verbindung) · Orte **Zuhause/Arbeit** per Knopf festlegen → die **Art** im Ladebuch wird bei erkannter Ladung automatisch vorgewählt (Umkreis 250 m); Koordinaten bleiben auf dem Handy |
| 20.12.2026 | Hinweis „keine Live-Werte …“ unter „Zuletzt gelesen“ entfernt; Verbrauchskachel als Näherung beschriftet |
| 20.12.2026 | Kachel **Verbrauch (Lebenszeit)** in „Lebenszeit & Kilometer“ (Entladen ÷ km × 100) |
| 20.12.2026 | **12-V-Werte im Google-Sheet** (Blatt „12V“, Script-Update nötig; Wiederherstellung nach Handywechsel) · Ruhewerte: **nur der erste Wert je Tag** (vorher füllten 57 Messungen in 4 Tagen das 60er-Limit) · **letzter Akku-Stand bleibt sichtbar**, auch bei Auto aus und nach App-Neustart |
| 20.12.2026 | **12-V-Verlauf:** Kurve der Ruhespannungen mit Warnschwellen und Trendhinweis im Akku-Reiter |
| 19.12.2026 | **Innenraum- und Außentemperatur** (Klima-Steuergerät 7B3) als Kacheln im Akku-Reiter |
| 19.12.2026 | **Layout:** Uhrzeit-Karte nur im Laden-Reiter · **ein** Ladestand: beim Laden zeigt der Laderechner den echten Wert aus dem Auto (Balken, kWh, Fertig-Zeit), die Auto-Karte wird schmal · Ladebuch: Ladungsliste (5) oben, Statistik darunter |
| 19.12.2026 | **Review-Fixes:** Zell-Fehler ohne Endlos-Pop-ups (ein Versuch beim Aufklappen, Fehler als Text) · Neulesen beim Zurückkehren in die App · Warnung bei weiterer Ladung/Fahrt nach erkannter Ladung und Kasten „Ladung nicht erkannt“ · Kilometerzähler-Warnung vor dem Überlauf bei 65.535 · „Kopieren“ ohne Pop-up · 12-V-Standzeit als „max.“ |
| 19.12.2026 | MIT-Lizenz, Hinweis für andere Ioniq-Fahrer |
| 19.12.2026 | Ladebuch **Arbeit**: kWh automatisch geschätzt aus Akku-kWh × eigenem Ladeverlust von zu Hause |
| 15.12.2026 | **Android-App** (Capacitor) mit nativem Bluetooth; APK-Build per GitHub Action |
| 15.12.2026 | Akku-Bereich: Dekodierung 2101/2105, Dashboard, Live-Modus |
| 15.12.2026 | Eine App: komplette Nils-Web-App in der Android-App, Icon & Name „Nils“, Statusleiste |
| 15.12.2026 | Laderechner-Start aus dem echten SoC |
| 15.12.2026 | **Lade-Erkennung** mit Vorschlag fürs Ladebuch, automatisches Verbinden beim Öffnen |
| 15.12.2026 | **Kilometerstand** über OBD (0131) mit Tacho-Abgleich und Überlauf-Korrektur |
| 15.12.2026 | **Reiter-Layout** Laden · Akku · Ladebuch, Auto-Karte im Laden-Reiter |
| 15.12.2026 | **Automatischer Abgleich** Ladebuch ↔ Google-Tabelle |
| 16.12.2026 | Android Auto zurückgestellt (Code bleibt drin) |
| 16.12.2026 | Android Auto: Einrichtung korrigiert – „Unbekannte Quellen“ reicht nicht, Installation per adb/Play nötig |
| 16.12.2026 | **Android Auto** (erste Version): Akkuwerte auf dem Autodisplay, nativer OBD-Leser; Android-Projekt jetzt im Repo |
| 16.12.2026 | km-Zähler: Zurücksetzen (Fehlercodes gelöscht) wird erkannt statt als Überlauf gezählt |
| 16.12.2026 | **Zell-Übersicht** (96 Zellen, 2102–2104) mit Farbraster, Selbsttest und Tagesverlauf |
| 16.12.2026 | **12-V-Ruhespannung** automatisch messen (Kachel im Akku-Reiter, Anzeige in der Auto-Karte); Dokumentation angelegt |
| bis 12/2026 | Web-App: Laderechner AC/DC, Ladebuch, Statistik, Google-Tabelle, ntfy, QR-Umzug |
