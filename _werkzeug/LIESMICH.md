# Zustand-Modul

`zustand.js` wird (verkleinert) in jedes Tool eingebaut, zwischen `<!-- zustand -->` und `<!-- /zustand -->`.

Es sorgt dafür, dass

- nach dem Neuladen alles so ist wie vorher (Seite, Schritt, Eingaben, Fortschritt, Scrollposition), solange der Tab offen ist;
- man auf Handy und Tablet zum Aktualisieren nach unten ziehen kann;
- Hinweise als schöne Pop-ups erscheinen (`hinweis(text, {titel, ok, abbrechen})`) statt als Browserfenster.

Nach einer Änderung an `zustand.js` alle Tools neu bestücken:

    python3 _werkzeug/zustand-einbauen.py

Einstellungen pro Tool im Script `zustand-einbauen.py` (`LEICHT` = nur Scrollposition, Ziehen und Pop-ups).
In einem Tool: `data-pull="ja"` / `data-pull="nein"` erlaubt bzw. verhindert das Herunterziehen auf einem Bereich,
`data-zst-ignore` nimmt einen Bereich von der Aufzeichnung aus.
