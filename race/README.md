# Race — Forest Village Open

Een race door een sprookjesbos, langs wortels en beekjes, tot in een bosdorp waar de finish ligt.
Zes racers, elk met een eigen kracht. Kies per spel met hoeveel mensen je speelt (1–4, op één
scherm); de overige racers rijdt de computer.

## Spelen

Vanuit de hoofdmap van de repository:

```bash
python3 -m http.server 8000
```

en ga dan naar <http://localhost:8000/race/>. Werkt in Chrome, Edge en Safari, ook op een MacBook.

1. Kies het aantal spelers (knoppen, toetsen `1`–`4`, of `LB`/`RB` op een controller).
2. Elke speler kiest om de beurt een racer (klikken, pijltjes + `Enter`, of D-pad + `A`). `Backspace`/`B` zet een keuze terug.
3. Met meer spelers wordt het scherm gesplitst: 2 = boven/onder, 3 = één boven en twee onder, 4 = vier vakken.
   Computerspelers krijgen geen eigen scherm.

**Wie bedient wat?** Met één speler werkt alles (toetsenbord, controller, aanraakknoppen).
Met meer spelers krijgt elke controller een speler, en daarna delen twee spelers het toetsenbord.
Het startscherm toont per speler welk apparaat hij gebruikt.

| Toetsenbord links | Toetsenbord rechts | Controller (Nacon / Xbox-achtig) | Actie |
|---|---|---|---|
| `W` (azerty `Z`) | `↑` | `RT` of `A` | vooruit |
| `S` | `↓` | `LT` of `B` | remmen, achteruit |
| `A D` (azerty `Q D`) | `← →` | linker stick of D-pad | sturen |
| `Spatie` | `Enter` | `X` of `RB` | kracht |
| `Esc` | | `Start` | pauze |
| `R` | | `X` (in de pauze) | opnieuw |
| `M` | | `View` of `Y` | radio open/dicht |

Na de finish: `Enter`/`A` nog eens, `B` opnieuw kiezen. De controller trilt bij de start, een boost, een treffer en de finish.
Op de Mac herkent macOS een Nacon PC-controller meestal niet (geen XInput-driver); een Xbox- of
PlayStation-controller werkt wel. Op een tablet of telefoon (één speler) verschijnen aanraakknoppen.

## Racers en krachten

| Racer | Beweegt | Kracht |
|---|---|---|
| Watermeloen | kruipt, wendbaar | **💦 Spuiten**: spoelt wie voor (of vlak achter) je zit opzij van de weg |
| Boomstronk | huppelt, snel op het rechte stuk | **🌿 Tak gooien**: een tak in een boog; raak = tollen, mis = de tak blijft liggen als obstakel |
| Klokmannetje | dribbelt | **⏱️ Tijd stilzetten**: iedereen binnen 10 m staat 1,4 s stil |
| Bliksemraket | zweeft, razendsnel maar minder grip | **⚡ Bliksem**: slaat in op de dichtste racer vóór je |
| Spookje | zweeft golvend | **🩷 Spookslijm**: een plas achter je; wie erdoor rijdt, glijdt uit |
| Stokmannetje | rent | **🎨 Graffiti**: verf in het gezicht van wie voor je zit: die slingert en ziet (als speler) verf op zijn scherm |

Een kracht laadt daarna op (balk linksboven). De computer gebruikt zijn krachten ook, maar minder vaak.

## Hindernissen

De weg is smal (6,4 m); naast de weg zak je naar een derde van je snelheid.

- **Omgevallen boomstammen** versperren een deel van de weg: stuur door het gat. Erop knallen = bijna stilstaan.
- **Modderpoelen** remmen hard af.
- **Rollende rotsblokken** rollen heen en weer over de weg, en voor de brug **slingert een tak**: getroffen = weggeslingerd.
- **Springpaddenstoelen** (paars) lanceren je met een boost door de lucht, over modder en stammen heen.
- **Gloeiende kristallen** laden je kracht meteen op.
- De **pitstop** onder de holle boom geeft een boost (*Alchemist's Fuel*).

De **radio** rechtsboven speelt een nummer via Spotify (zonder login een fragment van 30 seconden);
ingeklapt speelt hij verder.

Bestanden: `index.html`, `stijl.css`, `race.js` (wereld, racers, hindernissen, spel), `pad.js` (controllers).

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
| `klokmannetje.glb` | teal bol met wekkerogen, gele armen en beentjes | 0,63 MB | 1,35 × 1,30 × 0,71 m |
| `raket.glb` | grijze raket met blauwe cockpit en bliksemkam | 0,85 MB | 1,60 × 1,54 × 0,54 m |
| `spookje.glb` | wit spookje met roze vlekken | 0,60 MB | 1,44 × 1,50 × 0,56 m |
| `stokmannetje.glb` | stokmannetje met een spuitbus | 0,58 MB | 1,07 × 1,80 × 0,14 m |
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
