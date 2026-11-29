// Gedeeld door het ophaalscript (Node) en de viewer (browser).

// Middelpunt tussen de Grote Markt en de Oude Markt; het gebied is een vierkant van
// 2 × half meter in Lambert 72 rond dat punt.
export const GEBIED = { lat: 50.87825, lon: 4.70050, half: 250 };

// Belgische Lambert 72 (EPSG:31370), met de 7-parametertransformatie naar WGS84.
export const LAMBERT72 = '+proj=lcc +lat_0=90 +lon_0=4.36748666666667 +lat_1=51.1666672333333 '
  + '+lat_2=49.8333339 +x_0=150000.013 +y_0=5400088.438 +ellps=intl '
  + '+towgs84=-106.8686,52.2978,-103.7239,0.3366,-0.457,1.8422,-1.2747 +units=m +no_defs';
