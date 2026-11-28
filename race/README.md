# Race — Forest Village Open

Een race door een sprookjesbos, langs wortels en beekjes, tot in een bosdorp waar de finish ligt.
Jij kiest een racer, de computer bestuurt de andere.

## Spelen

Vanuit de hoofdmap van de repository:

```bash
python3 -m http.server 8000
```

en ga dan naar <http://localhost:8000/race/>. Werkt in Chrome, Edge en Safari, ook op een MacBook.

| Toetsenbord | Controller (Nacon / Xbox-achtig) | Actie |
|---|---|---|
| `W` / `↑` (azerty `Z`) | `RT` of `A` | vooruit |
| `S` / `↓` | `LT` of `B` | remmen, achteruit |
| `A D` / `← →` (azerty `Q D`) | linker stick of D-pad | sturen |
| `Esc` | `Start` | pauze |
| `R` | `X` (in de pauze) | opnieuw |
| `Spatie` | `X` of `RB` | kracht: tak gooien of water spuiten |
| `M` | `View` of `Y` | radio open/dicht |

Met de controller kies je in het startscherm een racer met ◀ ▶ en start je met `A`. Na de finish:
`A` nog eens, `B` andere racer. De controller trilt bij de start, de boost en de finish.
Op de Mac herkent macOS een Nacon PC-controller meestal niet (geen XInput-driver); een Xbox- of
PlayStation-controller werkt wel. Op een tablet of telefoon verschijnen aanraakknoppen.

De weg is smal (6,4 m). Naast de weg zak je naar een derde van je snelheid en rem je extra af.

**Krachten** (daarna moeten ze even opladen; de balk linksboven toont wanneer ze klaar zijn):
- **Boomstronk — tak gooien**: een tak in een boog naar de tegenstander, voor of achter je. Raak:
  de ander tolt en is even traag. Mis: de tak blijft enkele seconden op de weg liggen, en wie
  erover loopt, struikelt.
- **Watermeloen — spuiten**: een waterstraal die de ander opzij van de weg spoelt. Zit de ander
  vlak achter je, dan spat je met je vinnenstaart naar achter.

De computer gebruikt zijn kracht ook, maar minder vaak en minder precies dan jij.

Rij bij de pitstop door de groene gloed onder de holle boom voor een boost (*Alchemist's Fuel*).
De **radio** rechtsboven speelt een nummer via Spotify (zonder login een fragment van 30 seconden);
ingeklapt speelt hij verder.

Bestanden: `index.html`, `stijl.css`, `race.js` (wereld, racers, spel), `pad.js` (controller, uit de rave).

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

Twee wezens uit Tripo AI, Draco-gecomprimeerd: de watermeloen is Tripo's lichtere export (~20k driehoeken),
de boomstronk de geriggede export (~19k driehoeken).

| Bestand | Figuur | Grootte | Afmetingen (b × h × l) |
|---|---|---|---|
| `watermeloen.glb` | watermeloenkrab met ogen op steeltjes, scharen en een vinnenstaart | 0,81 MB | 1,25 × 1,29 × 1,60 m |
| `boomstronk.glb` | boomstronk op vier poten met één geel oog en takjes op het hoofd, **met skelet** | 0,68 MB | 1,32 × 1,50 × 0,99 m |

![Watermeloen](referentie/racer-watermeloen.png)
![Boomstronk](referentie/racer-boomstronk.png)
![Boomstronk met gebogen botten (test van het skelet)](referentie/racer-boomstronk-skelet.png)

- Eén mesh en één PBR-materiaal per figuur (kleur-, normal- en metallic/roughness-textuur, JPG).
- Geen animaties.
- **Watermeloen**: (nog) geen skelet.
- **Boomstronk**: skelet (`SkinnedMesh`) met 34 botten onder de rootnode `boomstronk`: `tripo::Root`,
  `tripo::Spine_0`, een hoofdketting `tripo::Head_0…4` met de takjes, en per poot een ketting
  `tripo::<n>_Left_Limb_0…4` / `tripo::<n>_Right_Limb_0…4` (een paar botten heten enkel `bone_<n>`).
- Voeten op y = 0, gecentreerd rond x = z = 0, het gezicht kijkt naar **+z**.
- **Schaal in meter, al in het bestand**: de watermeloen ×1,6 (1,6 m lang, ingebakken in de mesh), de
  boomstronk ×1,5 (1,5 m hoog, als schaal op de rootnode omdat het een skelet heeft), zodat ze ongeveer even groot zijn als de karts op de sfeerbeelden. In de viewer op schaal 1 laden.
- Laden in three.js vraagt een `DRACOLoader`.

### Beweging

De racers kruipen of huppelen zelf over het parcours. Voorlopig komt alle beweging van het hele
figuur: wiebelen, stuiteren en kantelen. Meer is nu niet nodig. Het skelet van de boomstronk laat later
toe om de poten en takjes mee te laten bewegen.

- **Watermeloen**: kruipt laag over de grond met snel wiebelen van links naar rechts, en kantelt in de bochten.
- **Boomstronk**: huppelt in sprongetjes (stuiteren op en neer), en kantelt licht voorover bij het vertrekken
  en achterover bij het landen.
