# Leuven binnen de ring — 3D-stad in de browser

Het centrum van Leuven binnen de ring (R23), in three.js, om rond te vliegen in de browser.

- **Gebouwen:** LOD1-blokken met de echte nokhoogte uit het Digitaal Hoogtemodel Vlaanderen II,
  op dezelfde manier berekend als het product *3D GRB – Gebouw LOD1 DHMV II*.
- **Terrein:** het echte reliëf uit het DTM van DHMV II.
- **Wegen, water en spoor:** de GRB-lagen wegbaan (WBN), watervlak (WTZ) en spoorbaan (SBN),
  getekend als textuur op het terrein.
- **Tegels:** 95 tegels van 250 × 250 m die laden naargelang de afstand tot de camera.
  Samen ongeveer 9 MB, ongeveer 70 KB per tegel.

Fase 1 (de OSM-maquette van 500 × 500 m) staat nog in [`fase1/`](fase1/).

## Bekijken

Vanuit de hoofdmap van de repository:

```bash
python3 -m http.server 8000
```

en ga naar <http://localhost:8000/leuven/> (fase 1: `/leuven/fase1/`).

| Draaien (standaard) | Vliegen (`F` of de knop) |
| --- | --- |
| linkermuis slepen: draaien | `W A S D` (azerty `Z Q S D`) of pijltjes |
| rechtermuis slepen: schuiven | `Spatie`/`E` omhoog, `C` omlaag, `Shift` sneller |
| scrollen: zoomen | muis slepen: rondkijken, scrollen: vooruit/achteruit |
| telefoon: 1 vinger draaien, 2 vingers zoomen/schuiven | |

`1`–`5`: vogelvlucht, Grote Markt, Oude Markt, Ladeuzeplein, Martelarenplein. `H`: bediening.

Parameters: `?kijk=grotemarkt` (of `x,y,z,tx,ty,tz`), `?modus=vliegen`, `?schaduw=uit`,
`?randen=uit`, `?textuur=512`. In de console: `window.stad`.

## Bronnen

| Wat | Bron | Hoe |
| --- | --- | --- |
| Gebouwcontouren | GRB: `GBG`, `GBA` (type 1, 2, 7), `KNW` (type 7, 8, 9, 11) | WFS `geo.api.vlaanderen.be/GRB/wfs` |
| Hoogtes, terrein | DHMV II: `DHMVII_DSM_1m`, `DHMVII_DTM_1m` | WCS `geo.api.vlaanderen.be/DHMV/wcs` |
| Wegen, water, spoor | GRB: `WBN`, `WTZ`, `SBN` | WFS |
| Ring | GRB: `Wegsegment` met de straatnamen van de vesten | WFS |

Bron: Grootschalig Referentie Bestand Vlaanderen en Digitaal Hoogtemodel Vlaanderen II,
Digitaal Vlaanderen.

**Waarom niet het 3D GRB-bestand zelf?** 3D GRB bestaat alleen als WMS (beelden, geen geometrie)
en als bestelling op download.vlaanderen.be (product 1210, shapefile; vraagt een aanmelding).
De gebouwen van 3D GRB zijn de GRB-contouren met hoogtes uit DHMV II. Dat doet `bouw-tegels.mjs`
zelf: maaiveld = gemiddelde DTM binnen de contour (`H_DTM_GEM`), nok = 99e percentiel van de DSM
binnen de contour (`H_DSM_P99`). De onderkant zakt tot de laagste DTM-waarde (`H_DTM_MIN`).
Zoals in 3D GRB krijgt een heel gebouw de nokhoogte; een kerk wordt dus één blok op torenhoogte.

**Waarom geen OSM?** De Overpass API was vanuit de bouwomgeving niet bereikbaar. Staat
`data/osm-centrum.geojson` er wel (via `haal-osm-centrum.mjs`), dan gebruikt `bouw-tegels.mjs`
OSM voor straten, water en groen in plaats van de GRB-lagen (`GROND=grb` dwingt GRB af).

## Opnieuw bouwen

```bash
cd leuven/gereedschap
npm install
node haal-grb.mjs      # GRB en DHMV per tegel naar ../bronnen/ (niet in git, ± 170 MB)
node bepaal-ring.mjs   # ../data/ring.json uit de wegassen van de vesten
node haal-grb.mjs      # nog eens: haalt nu alleen de tegels binnen de ring (al aanwezig)
node bouw-tegels.mjs   # ../tegels/*.glb, *.json en index.json
node verpak-tegels.mjs <map>   # optioneel: één .json per tegel (glb in base64) voor hosts zonder .glb
```

Achter een proxy: zet `NODE_USE_ENV_PROXY=1` voor de `node`-commando's die iets ophalen.

## Hoe het werkt

- **Coördinaten** (`gebied.js`): Lambert 72 (EPSG:31370) min een vast middelpunt tussen de
  Grote Markt en de Oude Markt; x = oost, z = −noord, y = hoogte in m TAW. GRB en DHMV zijn al
  in Lambert 72; OSM (fase 1) gaat er met proj4 naartoe.
- **Tegels** (`gereedschap/tegels.mjs`): vierkanten van 250 m, genummerd vanaf de oorsprong van
  Lambert 72 (`i_j` = oost/250, noord/250), zodat de namen vast blijven als het gebied groeit.
- **Per tegel** een `.glb` met drie meshes (terrein op een raster van 5 m, sokkelrand,
  gebouwen), gecomprimeerd met meshopt en gekwantiseerd, en een `.json` met de grondlagen.
  Een gebouw hoort bij de tegel waarin zijn zwaartepunt ligt.
- **Viewer** (`stad.js`): laadt de tegels binnen een straal die meegroeit met de camerahoogte
  en ruimt verre tegels op. De grondlagen worden per tegel op een canvas getekend
  (1024 px, 0,24 m per pixel) en als textuur op het terrein gelegd, zodat ze het reliëf volgen.
  De schaduw van de zon volgt het punt waar je naar kijkt.
