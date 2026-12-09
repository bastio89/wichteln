# Wichtel-App – Konzept

> **Entwurf v2** · Stand: Mi., 9. Dezember 2026 · Status: zur Abstimmung
> v2: Hosting auf Vercel, Datenbank in Supabase (Projekt „bitebudget“) statt Docker + Tailscale

## 1. Die Idee in einem Satz

Eine verspielt-festliche Wichtel-App. Jede Gruppe stellt ihr Wichteln wie einen Baukasten zusammen, vom Losziehen als kleine Show bis zur großen Auflösung an Heiligabend.

---

## 2. Rollen

| Rolle | Was sie tut | Zugang |
|---|---|---|
| **Betreiber** (du) | Betreibt die App und entscheidet, wer Gruppen anlegen darf | Konto |
| **Organisator** | Legt Gruppen an, lädt ein, stellt Regeln und Module ein, startet die Auslosung. Kann selbst mitspielen, ohne die Paarungen zu sehen | Konto (Passkey oder Passwort) |
| **Teilnehmer** | Trägt Wünsche ein, zieht sein Los, beschenkt seinen Wichtel | Nur der persönliche Link, Konto optional |
| **Betreute Teilnehmer** | z. B. Kinder ohne Handy. Ein Elternteil verwaltet das Profil mit | Über den Link des Elternteils |

---

## 3. Ablauf einer Wichtelrunde

1. **Gruppe anlegen** oder eine Gruppe aus dem Vorjahr für eine neue Runde übernehmen
2. **Einladen:** Den Gruppenlink in die WhatsApp-Gruppe teilen, dann trägt sich jeder selbst ein. Alternativ legt der Organisator alle an und verschickt die persönlichen Links per „Per WhatsApp teilen“
3. **Einstellen:** Budget, Bescherungsdatum, Variante, Regeln, Art der Enthüllung, Module
4. **Wunschlisten füllen.** Der Organisator sieht, wer schon fertig ist
5. **Auslosen:** jeder über seinen persönlichen Link oder gemeinsam als Live-Show
6. **Vorfreude:** anonyme Fragen, Hinweise, Geschenk-Status, Countdown, Erinnerungen
7. **Bescherung:** Rate-Spiel und große Auflösung auf dem Fernseher
8. **Danach:** Danke-Wand und Wichtel-Wrapped. Die Runde wird archiviert und zählt für die Regel „Nicht wie letztes Jahr“

---

## 4. Der Baukasten: Einstellungen pro Gruppe und Runde

### 4.1 Grunddaten
- Name und Anlass, Budget (fester Betrag oder Spanne), Datum und Ort der Bescherung
- **Variante:** klassisch · Schrottwichteln · Themenwichteln (Freitext, z. B. „nur Selbstgemachtes“)

### 4.2 Regeln für die Auslosung (einzeln zuschaltbar)

| Regel | Bedeutung |
|---|---|
| **Ausschlüsse** | A darf B nicht ziehen, wahlweise nur in eine Richtung oder in beide |
| **Haushalte & Paare** | Wer im selben Haushalt lebt, zieht sich nie gegenseitig. Abkürzung für viele Ausschlüsse auf einmal |
| **Nicht wie in den letzten N Jahren** | N ist einstellbar. **Vorjahre lassen sich nachtragen**, z. B. die Paarungen von Wichtelmania, damit die Regel schon dieses Jahr greift |
| **Keine Gegenseitigkeit** | Wenn A B beschenkt, beschenkt B nicht A |
| **Ein großer Kreis** | Eine einzige Kette A→B→C→…→A, praktisch für eine Bescherung reihum |

- Vor dem Auslosen **prüft die App, ob die Regeln aufgehen**. Wenn nicht, erklärt sie, woran es hakt („Mit diesen Ausschlüssen bleibt für Tom niemand übrig“).
- **Fair:** Jede erlaubte Verteilung ist gleich wahrscheinlich.
- **Geheim:** Niemand sieht in der App die Zuordnung, auch nicht der Organisator.
- **Versiegelter Umschlag:** Verliert jemand seinen Link, stellt der Organisator einen neuen aus, ohne die Paarung zu sehen. Muss der Organisator im Notfall eine Paarung wirklich einsehen, „bricht er das Siegel“. Das sieht dann die ganze Gruppe, so bleibt es fair.

### 4.3 Enthüllung

- **Persönlicher Link:** Jeder öffnet sein Los auf dem Handy, mit einer animierten Enthüllung:
  - Rubbellos freirubbeln
  - Geschenk auspacken (Schleife ziehen, Papier reißen)
  - *später:* Schneekugel schütteln (echtes Schütteln des Handys), Glücksrad
- **Live-Show:** Ein großer Bildschirm (Fernseher oder Laptop) zeigt die Show. Reihum tippt jeder auf dem eigenen Handy auf „Los ziehen“. Der Bildschirm macht Spannung („Anna zieht …“, Trommelwirbel, Konfetti), zeigt aber nie den Namen. Das Ergebnis sieht nur Anna auf ihrem Handy.
- **Zeitpunkt:** sofort, oder die Lose öffnen sich erst zu einem festen Termin („am 3. Advent um 18 Uhr“)

### 4.4 Module (pro Gruppe an/aus)

| Modul | Beschreibung |
|---|---|
| 🎁 **Wunschliste** | Wünsche mit Link, Preis und Priorität, dazu No-Gos, Größen (Kleidung, Schuhe), Hobbys, Lieblingsfarben, Allergien und ein Schalter „Überrasch mich!“ |
| 💬 **Anonyme Fragen** | Der Schenker fragt seinen Beschenkten anonym („Tee oder Kaffee?“), die Antwort geht anonym zurück |
| 🔍 **Anonyme Hinweise** | Der Wichtel streut kleine Rätsel-Tipps über sich selbst, die Futter für das Rate-Spiel sind |
| ✅ **Geschenk-Status** | „Geschenk besorgt“ abhaken. Der Organisator sieht, wer noch nichts hat, aber nicht, für wen |
| ⏳ **Countdown** | Countdown bis zur Bescherung, als Adventskalender-Optik auf der Startseite |
| 🔔 **Erinnerungen** | Push-Nachrichten und fertige WhatsApp-Texte („Deine Wunschliste ist noch leer“, „Noch 3 Tage!“) |
| 🕵️ **Rate-Spiel & Auflösung** | An der Bescherung tippt jeder, wer sein Wichtel war. Danach folgt die große Auflösung als Live-Show auf dem Fernseher, inklusive Punkten für richtige Tipps |
| 📸 **Danke-Wand** | Fotos und Danke-Nachrichten nach der Bescherung |
| 📊 **Wichtel-Wrapped** | Jahresrückblick: Wer hatte wen über die Jahre, wer hat am besten geraten, die beliebtesten Wünsche … |
| 🤖 **KI-Geschenkideen** | *Später:* Vorschläge auf Basis von Wunschliste und Budget |

---

## 5. Look & Feel

- **Verspielt und festlich:** Schneefall (abschaltbar), Konfetti in den großen Momenten, Sounds wie Glöckchen, Trommelwirbel und Papierrascheln (per Tipp an/aus)
- **Fürs Handy gebaut.** Live-Show und Auflösung sind für den Fernseher optimiert
- **Wie eine App installierbar** (Homescreen-Icon, Vollbild)
- Respektiert die Systemeinstellung „Bewegung reduzieren“
- Sprache: Deutsch
- Zum Start gibt es ein Weihnachts-Theme, weitere Anlässe (Ostern, Geburtstag, Büro) folgen später

---

## 6. Anmeldung ohne E-Mail

- **Teilnehmer:** Der persönliche Link ist der Schlüssel. Er ist lang, zufällig und nicht zu erraten, und der Browser merkt ihn sich beim ersten Öffnen.
- **Optionales Konto:** per Passkey (Fingerabdruck/Face ID), als Rückfall Benutzername und Passwort. Es verbindet alle Gruppen, und die Wunschliste lässt sich wiederverwenden.
- **Organisatoren** brauchen ein Konto.
- **Ohne E-Mail gibt es kein „Passwort vergessen“.** Deshalb bekommt jedes Konto beim Anlegen Wiederherstellungscodes, und Teilnehmer-Links stellt der Organisator bei Bedarf neu aus.
- **Benachrichtigungen:** Push-Nachrichten, auf Android direkt, auf dem iPhone nur, wenn die App zum Homescreen hinzugefügt wurde. Dazu kommen überall Knöpfe „Per WhatsApp teilen“ mit fertig formulierter Nachricht und Link.

---

## 7. Technik und Betrieb

```
GitHub · bastio89/wichteln
   │  jeder Push wird automatisch veröffentlicht
   ▼
Vercel · neues Projekt „wichteln“ (Next.js, TypeScript)
   │  nur vom Server aus, mit eigener Datenbank-Rolle
   ▼
Supabase · bestehendes Projekt „bitebudget“
   └── eigenes Schema „wichteln“, komplett getrennt von BiteBudget und ¡Vamos!
```

- **Eigener Bereich in „bitebudget“:** Alle Wichtel-Tabellen liegen im eigenen Schema `wichteln`. Die App meldet sich mit einer eigenen Datenbank-Rolle an, die nur dieses Schema sieht. BiteBudget- und ¡Vamos!-Daten kann sie weder lesen noch ändern. Umgekehrt ist das Wichtel-Schema nicht über die öffentliche Supabase-Schnittstelle erreichbar.
- **Kein Supabase-Login:** Die Benutzerverwaltung von Supabase (`auth.users`) gilt für das ganze Projekt. Wichtel-Konten würden dort mit BiteBudget-Konten vermischt. Deshalb bekommt die Wichtel-App eine eigene schlanke Anmeldung (Link, Passkey, Passwort) im eigenen Schema. Das passt ohnehin zu „ohne E-Mail“.
- **Echtzeit** für Live-Show und Rate-Spiel läuft über Supabase Realtime. Über diesen Kanal laufen nur Show-Effekte, nie die Information, wer wen gezogen hat.
- **Fotos** (Danke-Wand) liegen in Supabase Storage, in einem eigenen privaten Bucket.
- **Datenbank-Änderungen** liegen als versionierte Migrationen im Repo. Zugangsdaten stehen nur als Umgebungsvariablen in Vercel, nie im Code.
- **Adresse:** `https://<name>.vercel.app`, eine eigene Domain lässt sich jederzeit nachrüsten. Die Hauptadresse ist ohne Vercel-Login erreichbar (sonst kommt Oma nicht rein), Vorschau-Versionen bleiben geschützt.
- **Sicherheit:** Die persönlichen Links sind nicht zu erraten und werden nur verschlüsselt (als Hash) gespeichert. Eine Begrenzung von Anfragen schützt gegen Durchprobieren. Gruppen anlegen geht nur mit Einladungscode (Empfehlung). Von Fotos werden Standortdaten entfernt.
- **Kosten:** Die kostenlosen Stufen von Vercel und Supabase reichen. Hinweis: Kostenlose Supabase-Projekte pausieren nach 7 Tagen ohne Aktivität. Das gilt für „bitebudget“ schon heute und betrifft dann auch die Wichtel-App.

### Betrieb (Stand: live auf wichteln-topaz.vercel.app)

- **Von der Supabase-Integration in Vercel** kommen `POSTGRES_URL` (nur der Pooler-Host wird genutzt), `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY` bzw. `…_PUBLISHABLE_KEY` (Realtime).
- **Selbst eingetragen:** `WICHTELN_DB_PASSWORD` (Rolle `wichteln_app`), `AUTH_SECRET`, `CRON_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `APP_ORIGIN`. Lokal reicht `DATABASE_URL` statt Passwort + Integration.
- **Verbindung** läuft über den Transaktions-Pooler (Port 6543) als `wichteln_app.<projekt-ref>`, ohne Prepared Statements und ohne Pipelining (`src/lib/db/index.ts`) – sonst bleiben parallele Abfragen im Pooler hängen.
- **Prüfen:** `/api/health` meldet, ob die Datenbank erreichbar ist. Täglich um 17 Uhr (UTC) laufen die Push-Erinnerungen (`/api/cron/erinnerungen`).

---

## 8. Zeitplan bis Weihnachten

**Grundprinzip:** Was zum Auslosen gebraucht wird, muss zuerst stehen. Alles, was erst danach zum Einsatz kommt, liefere ich nach, ohne dass neu gelost werden muss.

| Welle | Ziel | Inhalt |
|---|---|---|
| **1 · Los geht's** | **Sa./So. 12.–13.12.**, damit ihr am 3. Advent auslosen könnt | Einrichtung von Vercel und Supabase, Konten, Gruppen und Runden, Einladungslink, persönliche Links, WhatsApp-Teilen, Haushalte und Kinderprofile, alle Regeln inkl. Vorjahre nachtragen, Auslosung mit Regel-Check, Enthüllung per Link (Rubbellos und Geschenk), Budget, Datum und Variante, Wunschliste, festliches Design · *Live-Show-Auslosung nur, falls ihr dieses Jahr gemeinsam lost* |
| **2 · Vorfreude** | bis ca. 17.12. | Anonyme Fragen, anonyme Hinweise, Geschenk-Status, Countdown, Push-Erinnerungen, optionale Teilnehmer-Konten |
| **3 · Bescherung** | bis 23.12. | Rate-Spiel und große Auflösung auf dem Fernseher, Danke-Wand mit Fotos |
| **4 · Danach** | zwischen den Jahren / 2027 | Wichtel-Wrapped, KI-Geschenkideen, weitere Enthüllungen (Schneekugel, Glücksrad), weitere Anlässe, mehrere Wichtel pro Person |

Jede Welle ist für sich nutzbar. Wird es eng, wird eher Welle 3 schlanker, als dass Welle 1 wackelt.

---

## 9. Offene Fragen

1. **Auslosung:** Bis wann wollt ihr spätestens losen, und lost ihr dieses Jahr gemeinsam (vor Ort oder im Call)? Dann gehört die Live-Show in Welle 1.
2. **Gruppen anlegen:** Nur mit Einladungscode von dir (Empfehlung) oder offen für alle mit dem Link?
3. **Name der App** (bestimmt auch die Adresse `<name>.vercel.app`): Vorschläge sind *Wichtelwerk*, *Losfee*, *Wichtelzauber* oder *Geheimpost*. Oder hast du eine eigene Idee?
