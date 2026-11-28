# Race — Forest Village Open

Een race door een sprookjesbos, langs wortels en beekjes, tot in een bosdorp waar de finish ligt.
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
- **Racers**: twee wezens die zelf over het parcours kruipen en huppelen, zonder karts (zie hieronder).
  De karts op de sfeerbeelden laten we voorlopig weg.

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
| `watermeloen.glb` | watermeloenkrab met ogen op steeltjes, scharen en een vinnenstaart | 0,55 MB | 1,25 × 1,28 × 1,60 m |
| `boomstronk.glb` | boomstronk op vier poten met één geel oog en takjes op het hoofd | 0,43 MB | 1,32 × 1,50 × 0,99 m |

![Watermeloen](referentie/racer-watermeloen.png)
![Boomstronk](referentie/racer-boomstronk.png)

- Eén mesh en één PBR-materiaal per figuur (kleur-, normal- en metallic/roughness-textuur, JPG).
- Geen skelet en geen animaties.
- Voeten op y = 0, gecentreerd rond x = z = 0, het gezicht kijkt naar **+z**.
- **Schaal in meter, al in de mesh ingebakken**: de watermeloen ×1,6 (1,6 m lang), de boomstronk ×1,5
  (1,5 m hoog), zodat ze ongeveer even groot zijn als de karts op de sfeerbeelden. In de viewer op schaal 1 laden.
- Laden in three.js vraagt een `DRACOLoader`.

### Beweging

De racers kruipen of huppelen zelf over het parcours. Omdat er geen skelet is, komt alle beweging
van het hele figuur. Meer is voorlopig niet nodig.

- **Watermeloen**: kruipt laag over de grond met snel wiebelen van links naar rechts, en kantelt in de bochten.
- **Boomstronk**: huppelt in sprongetjes (stuiteren op en neer), en kantelt licht voorover bij het vertrekken
  en achterover bij het landen.
