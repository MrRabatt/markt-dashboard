# Markt-Dashboard

Private Übersicht zu Aktienindizes, Rohstoffen, Lebensmitteln, Währungen, Kryptowährungen,
Marktindikatoren, Wirtschaft, Handel, Löhnen und Demografie. Ein GitHub-Workflow holt die Daten und veröffentlicht die Seite.

- `config/instruments.json`: welche Kurse gezeigt werden und in welcher Rubrik
- `scripts/fetch_data.py`: Kurse (Yahoo Finance) und Währungen (EZB, Zentralbanken), Shiba Inu (Kraken)
- `makro.py`, `handel.py`, `demografie.py`, `wirtschaft.py`: amtliche Statistiken und Indikatoren
- `makro.js`, `handel.js`, `demografie.js`, `wirtschaft.js`, `symbole.js`, `erklaerung.js`, `themen.js`, `laender.js`, `vergleich.js`, `karte.js`, `assets/app.js`: Darstellung und Erläuterungen
- `aktualisieren.js`: Knopf „Aktualisieren“, startet auf Wunsch den Workflow (Schlüssel nur im eigenen Browser)
- `tresor.py`, `tresor.js`: Passwortschutz. Ist das Secret `SEITEN_PASSWORT` hinterlegt, liegen alle Daten nur verschlüsselt vor (AES-256-GCM)
- `data/`: gespeicherte Daten, vom Workflow aktualisiert. `status.json` nennt Stand und Ausfälle, keine Kurse

Fällt eine Quelle aus, bleibt ihr alter Stand erhalten.

## Rechte an den Daten

Nur für den privaten, nicht kommerziellen Gebrauch. Die Rechte an den Daten liegen bei den jeweiligen
Anbietern, die auf der Seite in jeder Detailansicht genannt sind. Keine Anlageberatung.
Diagramme: Chart.js (MIT-Lizenz). Flaggen: country-flag-icons (MIT-Lizenz). Symbole: Lucide (ISC-Lizenz). Weltkarte: Natural Earth über world-atlas (ISC-Lizenz).
