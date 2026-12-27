# Figurene i `figurer/`

Hoder, kropper, klær, teksturer og ansiktsuttrykk er bearbeidet fra **[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox)** (versjon `0943055`), Copyright (c) 2020 Microsoft, MIT-lisens. Lisensteksten ligger i [`figurer/LICENSE`](../figurer/LICENSE) og skal følge filene.

## Hva som er brukt
Bare vanlige, voksne sivile. Kildene står i `HODER` og `KROPPER` i `tools/figurer/bygg.py`. Hovedpersonene: Jonas er `Male_Adult_06` (skjegg fra `Male_Adult_05`), Lydia er `Female_Adult_08`, Bodil er `Business_Female_02`, Magnus er `Business_Male_03`. Klærne farges i spillet. Genserne har fått norsk mønster, og Jonas og Bodil ny hårfarge. Kapper, stola, forkle, pipekrage, luer, hatter, briller, sølv og sekk er laget av koden i `src/plagg.js`.

## Filene
Ett hode (`h-*.bin`) eller én kropp (`k-*.bin`) per fil: fire byte med lengden på innholdslista, lista som JSON med `[start, lengde]`, og så delene etter hverandre:
- `geo`: nettet (gzip), med to detaljnivåer og skjelettvekter. Hodene har også tolv ansiktsuttrykk.
- `farge`, `normal` og `ekstra` (WebP): farge, normal (rødt og grønt) med glans (blått), og hårstrå for hoder eller maske for hvilket plagg som er hva for kropper.

Alle menn har samme skjelett, og alle kvinner, så hoder og kropper kan kombineres fritt.

## Bygge på nytt
Last ned FBX-filene og teksturene fra Rocketbox, gjør FBX om til JSON med `tools/figurer/fbx.mjs` og teksturene til PNG, og kjør `tools/figurer/bygg.py` (bruken står øverst i filen). Det krever Python med NumPy og Pillow, og npm-pakkene `three` og `meshoptimizer`. Spillet selv trenger ingen av dem.

## Fotoekte ansikter på Jonas og Lydia

`h-jonas`, `h-lydia`, `k-mgenser` og `k-fgenser` er malt om med skriptene i `tools/figurer/foto/`. Hodene tegnes fra åtte vinkler, en åpen bildemodell gjør dem til portretter, og portrettene legges tilbake på teksturen. Personene er oppdiktede.

- Modell: RealVisXL V5 Lightning (lisens openrail++), kjørt lokalt med `diffusers` 0.35.2. Legges i `xl/`; skriver til `gen/`.
- Hoder: `python kjede.py jonas lydia`, så `python pakk.py jonas <utmappe>`.
- Kropper: `python kroppkjede.py mgenser fgenser`, så `python pakkkropp.py <utmappe> mgenser fgenser`. Klærnes farge og masker røres ikke, så klesbutikkene virker som før. Bare hendene får ny hud, og stoffet får tydeligere relieff.
- Ikke kjør maleren samtidig med spilltester: den bruker rundt 9 GB minne.
- Kjør `node tools/filer.mjs` etterpå.
