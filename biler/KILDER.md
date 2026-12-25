# Kilder og lisenser for bilene

Bilfilene i denne mappen er laget av `tools/biler.py` og `tools/biler_egne.py`. Modellene er bearbeidet: skalert til spillets mål, forenklet, fått ny lakk, nye skilt og nye hjul. Motorrom og emblemer er fjernet, og flere biler har fått ny front og hekk. Bilene har parodinavn og har ingen forbindelse med ekte bilmerker.

| Bil | Kilde | Laget av | Lisens (alle er endret) |
|---|---|---|---|
| Valfart 240 Stasjonsvogn | ['80s Generic USA Station wagon – Low poly model](https://sketchfab.com/3d-models/aa0becb6e854422596cac6b21bf79787) | Daniel Zhabotinsky | CC BY 4.0 |
| Kirkevergens tjenestebil | [80s Generic midsize sedan – Low poly model](https://sketchfab.com/3d-models/e2678da920cc4be68dbc193727919ffb) | Daniel Zhabotinsky | CC BY 4.0 |
| Noah 4x4, Gullkalven V12 og Apostel GT 12 | [Generic passenger car pack](https://sketchfab.com/3d-models/20f9af9b8a404d5cb022ac6fe87f21f5) (pickup, SUV og coupé) | Comrade1280 | CC BY 4.0 |
| Menighetsbussen | [Generic Town Bus](https://sketchfab.com/3d-models/14fe03d792914d51b6c6250b393c44fd) | own.guest | CC BY 4.0 |
| Lam-borghini Agnus | [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), uten logoer | Khronos Group, etter en modell av Unity Fan | CC BY 4.0 |
| Seraf 777 | [Concept Car 002 – public domain](https://sketchfab.com/3d-models/090898c41395478d9dc4dea261944581) | Unity Fan (unityfan777) | CC BY 4.0 |
| Testament S, Salig Boble og Frelsevogn Type 316 | Laget for spillet i `tools/biler_egne.py` | GTA: Amen | som resten av spillet |

Lisensteksten: <https://creativecommons.org/licenses/by/4.0/legalcode>

## Hva som er kontrollert

- Car Concept: lisensfilen i Khronos sitt repo er lest. Den gir CC BY 4.0 og unntar logoer, og logoene er derfor tatt ut.
- Modellene fra Sketchfab er hentet gjennom datasettet [Objaverse](https://huggingface.co/datasets/allenai/objaverse). Navn, opphavsperson og lisens (CC BY 4.0) kommer fra metadataene der. Selve sidene på Sketchfab er ikke åpnet.

## Bygge filene på nytt

`python3 -I tools/biler.py <mappe med glb-filer> <ut-mappe>` krever numpy, pillow, scipy, scikit-image og meshoptimizer. Glb-filene heter det samme som de seks første tegnene i adressen over (`aa0bec.glb`), og Car Concept heter `cc.glb`.
