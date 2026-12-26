# Kilder for dyrene

Alle dyrene er laget for spillet i `tools/dyr.py`, `tools/dyr_arter.py` og `tools/dyr_nett.py`. Ingen ferdige modeller, bilder eller skanninger er brukt. Kroppene er bygd opp av formler, og farger, ull, pels og rynker regnes ut av de samme programmene. Lisensen er den samme som for resten av spillet.

Pakkene er `gard.bin` (sau, gris, esel, katt og måke) og `vill.bin` (løve, sjiraff, elefant, elg og pingvin). De bygges på nytt med `python3 tools/dyr.py bygg <arter> pakk`. Programmene trenger numpy, scipy, numba, scikit-image, meshoptimizer, xatlas og Pillow.
