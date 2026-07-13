# Eigene Asset-Bibliothek (Kartenfotos)

Lege hier eigene Fotos ab (`.jpg`, `.png`, `.webp`), idealerweise Hochformat.

**Dateinamen sind Tags:** Der Bild-Matcher (`IMAGE_PROVIDER=library`) vergleicht die
Szenen-Tags des Skripts mit den Dateinamen. Benenne Dateien deshalb sprechend, z. B.:

```
charizard-base-set-psa10.jpg
umbreon-ex-prismatic.jpg
one-piece-luffy-op01.jpg
sportscard-jordan-rookie.jpg
booster-box-opening.jpg
```

Findet der Matcher keinen Tag-Treffer, rotiert er deterministisch durch alle Bilder.
Ist der Ordner leer, fällt die Pipeline auf generierte Platzhalter-Bilder zurück.
