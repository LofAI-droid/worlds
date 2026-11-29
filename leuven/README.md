# Leuven — 3D-maquette van het stadscentrum

Een maquette van ca. 500 × 500 m rond de Grote Markt en de Oude Markt, in three.js,
om in de browser rond te vliegen. Fase 1: alles uit OpenStreetMap.

## Bekijken

Vanuit de hoofdmap van de repository:

```bash
python3 -m http.server 8000
```

en ga naar <http://localhost:8000/leuven/>.

| Draaien (standaard) | Vliegen (`F` of de knop) |
| --- | --- |
| linkermuis slepen: draaien | `W A S D` (azerty `Z Q S D`) of pijltjes |
| rechtermuis slepen: schuiven | `Spatie`/`E` omhoog, `C` omlaag, `Shift` sneller |
| scrollen: zoomen | muis slepen: rondkijken, scrollen: vooruit/achteruit |
| telefoon: 1 vinger draaien, 2 vingers zoomen/schuiven | |

`1 2 3` springen naar vogelvlucht, Grote Markt en Oude Markt. `H` toont de bediening.

Parameters: `?kijk=vogel|grotemarkt|oudemarkt`, `?modus=vliegen`, `?schaduw=uit`, `?randen=uit`.
In de console: `window.maquette`.

## Data opnieuw ophalen

```bash
cd leuven/gereedschap
npm install
NODE_USE_ENV_PROXY=1 node haal-osm.mjs   # NODE_USE_ENV_PROXY alleen achter een proxy
```

Het script vraagt via de Overpass API (`out geom`) gebouwen en gebouwdelen (ways en relations),
straten, waterlopen, water en parken op, zet ze om naar GeoJSON (`osmtogeojson`), houdt alleen
de nodige tags over en schrijft `data/osm.geojson`. De site leest enkel dat bestand.

## Hoe het werkt

- **Gebied en coördinaten** (`gebied.js`): middelpunt 50.87825 N, 4.70050 O. Coördinaten gaan
  met proj4 naar Belgische Lambert 72 (EPSG:31370), min dat middelpunt: x = oost, z = −noord,
  y = omhoog, in meter. Het gebied is een vierkant van 500 m in Lambert 72; straten, parken en water
  worden erop geknipt, gebouwen tellen mee als hun zwaartepunt erin ligt.
- **Gebouwen**: extrusie van de contour (binnenplaatsen worden gaten). Hoogte = `height`, anders
  (`building:levels` + `roof:levels`) × 3 m, anders 9 m; onderkant = `min_height` of
  `building:min_level` × 3 m. Heeft een gebouw `building:part`s, dan worden de delen getekend
  in plaats van de buitencontour. Alles wordt één BufferGeometry, met vertexkleuren voor dak en muur.
- **Straten** zijn vlakke linten met een breedte per type (of de tag `width`), voetgangerszones
  met `area=yes` zijn vlakken. **Water en parken** zijn vlakken; overwelfde waterlopen vallen weg.
  Alle vlakke lagen, de grond en de sokkel samen zijn ook één BufferGeometry.
- Resultaat: een handvol tekenopdrachten (gebouwen, randen, vlakken, plus de schaduwpas).

Kaartgegevens © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
