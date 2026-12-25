# Figurene i `figurer/`

Hoder, kropper, klær, teksturer og ansiktsuttrykk er bearbeidet fra **[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox)** (versjon `0943055`), Copyright (c) 2020 Microsoft, MIT-lisens. Lisensteksten ligger i [`figurer/LICENSE`](../figurer/LICENSE) og skal følge filene.

## Hva som er brukt
Bare vanlige, voksne sivile. Kildene står i `HODER` og `KROPPER` i `tools/figurer/bygg.py`. Hovedpersonene: Jonas er `Male_Adult_06` (skjegg fra `Male_Adult_05`), Lydia er `Female_Adult_08`, Bodil er `Business_Female_02`, Magnus er `Business_Male_03`. Klærne farges i spillet. Genserne har fått norsk mønster, og Jonas og Bodil ny hårfarge. Kapper, stola, forkle, pipekrage, luer, hatter, briller, sølv og sekk er laget av koden i `src/plagg.js`.

## Filene
- `h-*.bin` og `k-*.bin`: nettet til et hode eller en kropp (gzip), med to detaljnivåer og skjelettvekter. Hodene har også tolv ansiktsuttrykk.
- `*.webp`: farge. `-n`: normal (rødt og grønt) og glans (blått). `-h`: hårstrå, lys og gjennomsiktighet. `-m`: maske for hvilket plagg som er hva.

Alle menn har samme skjelett, og alle kvinner, så hoder og kropper kan kombineres fritt.

## Bygge på nytt
Last ned FBX-filene og teksturene fra Rocketbox, gjør FBX om til JSON med `tools/figurer/fbx.mjs` og teksturene til PNG, og kjør `tools/figurer/bygg.py` (bruken står øverst i filen). Det krever Python med NumPy og Pillow, og npm-pakkene `three` og `meshoptimizer`. Spillet selv trenger ingen av dem.
