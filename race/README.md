# Race — Forest Village Open

Een kartrace door een sprookjesbos, langs wortels en beekjes, tot in een bosdorp waar de finish ligt.
Nog in opbouw: hier staan voorlopig de sfeerbeelden en de afspraken over de setting.

## Sfeerbeelden

![Drie trajectdelen](referentie/trajectdelen.jpg)
![Finish met de winnaar](referentie/finish-winnaar.jpg)
![Racers in het dorp](referentie/finish-race.jpg)

## Setting

- **Stijl**: getekend, warm en gedetailleerd, sprookjesachtig. Mos, knoestige bomen,
  hangende lantaarns, gloeiende kristallen en drankjes, kasseien en vakwerkhuisjes.
- **Licht**: zacht zonlicht dat van achteren door het bladerdak valt, warme lantaarns en
  groen/turquoise gloed van kristallen en toverdrankjes.
- **Racers**: twee 3D-figuren, zie hieronder.

## Trajectdelen

1. **The Chicanes of Gnarled Root** — kronkelend kasseipad tussen dikke wortels en bomen,
   bordjes "Gnarled Pass — Slow Down".
2. **The Log Bridge Crossing** — smalle brug van boomstammen over een beek,
   spandoek "Stream Crossing — No Overtaking".
3. **The Potion Pit Stop** — pitstop in een holle boom, "Alchemist's Fuel": een goblin tankt
   groene toverdrank.
4. **Finish in het bosdorp** — bocht over kasseien tussen vakwerkhuisjes, spandoek
   "Forest Village Open — Finish Line — Winners' Circle", kraampjes "Elven Glory" en
   "Ironbeard Cup", juichend publiek van gnomen, goblins en dwergen. De winnaar krijgt een beker.

## Racers

Twee wezens uit Tripo AI, teruggebracht van ~300k naar ~42k driehoeken en Draco-gecomprimeerd
(met `gltf-transform weld`, `simplify --ratio 0.14` en `draco`).

| Bestand | Figuur | Grootte | Afmetingen (b × h × l) |
|---|---|---|---|
| `watermeloen.glb` | watermeloenkrab met ogen op steeltjes, scharen en een vinnenstaart | 0,6 MB | 0,78 × 0,80 × 1,00 m |
| `boomstronk.glb` | boomstronk op vier poten met één geel oog en takjes op het hoofd | 0,5 MB | 0,88 × 1,00 × 0,66 m |

![Watermeloen](referentie/racer-watermeloen.png)
![Boomstronk](referentie/racer-boomstronk.png)

- Eén mesh en één PBR-materiaal per figuur (kleur-, normal- en metallic/roughness-textuur, JPG).
- Geen skelet en geen animaties.
- Voeten op y = 0, gecentreerd rond x = z = 0, het gezicht kijkt naar **+z**.
- De schaal komt van Tripo (genormaliseerd tot ~1 m) en moet in de viewer nog op maat gezet worden.
- Laden in three.js vraagt een `DRACOLoader`.
