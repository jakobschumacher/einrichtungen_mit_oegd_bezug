# Einrichtungen mit Bezug zum öffentlichen Gesundheitsdienst

Eine interaktive Web-Anwendung zur Klassifizierung deutscher Gesundheitseinrichtungstypen nach dem Infektionsschutzgesetz (IfSG).

## Überblick

Diese Anwendung bietet eine hierarchische Übersicht über alle relevanten Einrichtungstypen mit Bezug zum öffentlichen Gesundheitsdienst, einschließlich deren rechtlicher Klassifizierung nach verschiedenen Paragraphen des IfSG (§23, §33, §35, §36, §42, §44).

## Funktionen

- **Hierarchische Darstellung**: 163 Einrichtungstypen in 8 Hauptkategorien
- **Interaktive Navigation**: Expand/Collapse-Funktionalität für alle Hierarchieebenen
- **Detailansicht**: Vollständige Beschreibungen und rechtliche Klassifizierungen
- **Suchfunktion**: Schnelles Auffinden spezifischer Einrichtungstypen

## Verwendung

1. Öffnen Sie `index.html` in einem Webbrowser
2. Wählen Sie "Einrichtungsklassifikation" aus dem Dropdown-Menü
3. Navigieren Sie durch die Hierarchie oder verwenden Sie die Suchfunktion
4. Klicken Sie auf Einrichtungstypen für detaillierte Informationen

## Datenaktualisierung

Um die Daten zu aktualisieren, bearbeiten Sie `einrichtungen.csv` und führen Sie aus:

```bash
python3 hierarchical_converter.py einrichtungen.csv institutions_data.js "Einrichtungsklassifikation" "Deutsche Gesundheitseinrichtungstypen mit IfSG-Klassifizierungen"
```

## Technische Details

- Vanilla JavaScript (keine externen Abhängigkeiten)
- GitHub Pages kompatibel
- Responsive Design
- CORS-freies Client-seitiges Laden