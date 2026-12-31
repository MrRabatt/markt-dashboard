"use strict";
// Reiter Handel & Loehne sowie die amtlichen Preisreihen in Rohstoffe und Lebensmittel
const L_EU = {EU27_2020:"EU gesamt", DE:"Deutschland", FR:"Frankreich", IT:"Italien", ES:"Spanien", NL:"Niederlande", BE:"Belgien", AT:"Österreich",
  DK:"Dänemark", PT:"Portugal", CZ:"Tschechien", PL:"Polen", HU:"Ungarn", RO:"Rumänien", BG:"Bulgarien"};
const L_WELT = {USA:"USA", CHE:"Schweiz", DEU:"Deutschland", CAN:"Kanada", GBR:"Großbritannien", KOR:"Südkorea", FRA:"Frankreich", TUR:"Türkei",
  ITA:"Italien", JPN:"Japan", POL:"Polen", MEX:"Mexiko"};
const IDX = "2021 = 100", PPI_Q = "Eurostat, amtliche Erzeugerpreise";
const H_CARDS = [
  ["Transport & Fracht", [
    {id:"fracht", sparse:1, t:"Transportpreise Deutschland", u:IDX, n:1, m:1, rel:1, r:["land","see","luft","lager"],
     i:"Preise deutscher Verkehrs- und Lagerfirmen gegenüber Geschäftskunden, vierteljährlich. Landverkehr umfasst Lkw und Bahn, Schifffahrt See- und Binnenschiffe.", q:"Eurostat, Erzeugerpreise für Dienstleistungen"},
    {id:"container", t:"Containerfracht USA–Asien", u:"US-$ je 20-Fuß-Container (1 TEU)", n:0, m:1, rel:1, r:["la","chi"], names:{la:"Los Angeles – Shanghai", chi:"Chicago – Shanghai"}, col:{la:"--series", chi:"--ea"},
     i:"Marktpreis (Spotrate) für den Transport eines Standardcontainers von 20 Fuß aus den USA nach Shanghai, monatlich. Ein solcher Container ist genau 1 TEU, die übliche Zähleinheit der Schifffahrt.", q:"Drewry, veröffentlicht vom US-Landwirtschaftsministerium (AgTransport)"},
    {id:"massengut", t:"Massengutfracht", approx:1, u:"US-$ je Anteil", n:2, rel:1, r:["us"], names:{us:"BDRY-Fonds"},
     i:"Näherung für die Frachtraten von Schiffen, die Erz, Kohle und Getreide fahren. Der Fonds BDRY kauft Terminkontrakte auf diese Raten, denn der Baltic Dry Index selbst ist nicht frei verfügbar.", q:"Yahoo Finance (BDRY)"},
    {id:"lieferkette", t:"Druck auf Lieferketten", u:"0 = langfristiger Schnitt", n:2, m:1, zero:1, r:["us"], names:{us:"Welt"},
     i:"Index der New Yorker Notenbank aus Frachtkosten, Lieferzeiten und Rückständen. Ein Wert von 1 heißt: eine Standardabweichung mehr Druck als üblich.", q:"New York Fed (GSCPI)"}]],
  ["Zölle & Handelspolitik", [
    {id:"zollsatz", t:"Tatsächlicher US-Zollsatz", u:"%", n:1, m:1, r:["us"],
     i:"Zolleinnahmen der USA im Verhältnis zum Wert der eingeführten Waren, Schnitt über drei Monate. So sieht man, was im Durchschnitt wirklich gezahlt wird, statt nur die angekündigten Sätze.", q:"Eigene Berechnung aus US-Finanzministerium und BEA über DBnomics"},
    {id:"tpu", t:"Unsicherheit der Handelspolitik", u:"100 = 1 % der Zeitungsartikel", n:0, m:1, rel:1, r:["us"], names:{us:"US-Zeitungen"},
     i:"Zählt, wie oft große US-Zeitungen über Unsicherheit bei Zöllen und Handel schreiben. Je höher, desto unklarer ist die Lage.", q:"Caldara, Iacoviello u. a. (Trade Policy Uncertainty Index)"}]],
  ["Arbeitskosten", [
    {id:"stdlohn", t:"Arbeitskosten je Stunde, Europa", u:"€ je geleistete Stunde", n:1, bars:1, r:Object.keys(L_EU), names:L_EU,
     i:"Was eine Arbeitsstunde den Betrieb kostet: Bruttolohn plus Sozialbeiträge des Arbeitgebers. Ganze Wirtschaft ohne Landwirtschaft und öffentliche Verwaltung.", q:"Eurostat"},
    {id:"jahrlohn", t:"Jahreslöhne weltweit", u:"US-$ pro Jahr, kaufkraftbereinigt", n:0, bars:1, r:Object.keys(L_WELT), names:L_WELT,
     i:"Durchschnittlicher Bruttolohn einer Vollzeitstelle pro Jahr, ohne Sozialbeiträge des Arbeitgebers. Umgerechnet nach Kaufkraft und in Preisen von 2025.", q:"OECD"}]]
];
// Monatliche und woechentliche Reihen, die neben den Kursen in Rohstoffe und Lebensmittel stehen
const MIX = {
  rohstoffe: {
    "Öl & Energie": [
      {id:"strom", t:"Strombörse", u:"€ je MWh, Schnitt der letzten 30 Tage", n:1, rel:1, r:["de","fr"],
     i:"Großhandelspreis für Strom, der am Vortag für den nächsten Tag gehandelt wird. Gezeigt ist der gleitende Schnitt über 30 Tage, weil einzelne Tage extrem schwanken.", q:"Bundesnetzagentur | SMARD.de, CC BY 4.0"},
      {id:"kohle", t:"Kohle", u:"US-$ je Tonne", n:0, m:1, rel:1, r:["aus","zaf"], names:{aus:"Australien", zaf:"Südafrika"}, col:{aus:"--series", zaf:"--ea"},
     i:"Kesselkohle für Kraftwerke, Preis ab Hafen in den beiden Lieferländern, die als Maßstab dienen. Monatsdurchschnitt.", q:"Weltbank, Pink Sheet"},
      {id:"stromind", t:"Strom ab Versorger", u:IDX, n:1, m:1, rel:1, r:["de"],
     i:"Preise, zu denen Versorger in Deutschland Strom an Kunden und Händler verkaufen, als Index.", q:PPI_Q}],
    "Industriemetalle": [
      {id:"zink", t:"Zink", u:"US-$ je Tonne", n:0, m:1, rel:1, r:["welt"],
     i:"Weltmarktpreis für Zink an der Londoner Metallbörse (LME) als Monatsdurchschnitt.", q:"Weltbank, Pink Sheet"}],
    "Agrar & Naturstoffe": [
      {id:"baumwolle", t:"Baumwolle", u:"US-$ je Kilogramm", n:2, m:1, rel:1, r:["welt"],
     i:"Weltmarktpreis für Baumwolle (Cotlook A Index) als Monatsdurchschnitt.", q:"Weltbank, Pink Sheet"},
      {id:"kautschuk", t:"Naturkautschuk", u:"US-$ je Kilogramm", n:2, m:1, rel:1, r:["welt"],
     i:"Preis für die gängige Sorte TSR20 an der Börse in Singapur als Monatsdurchschnitt.", q:"Weltbank, Pink Sheet"},
      {id:"duenger", t:"Dünger (Harnstoff)", u:"US-$ je Tonne", n:0, m:1, rel:1, r:["welt"],
     i:"Harnstoff ist der wichtigste Stickstoffdünger der Welt. Gezeigt ist der Weltmarktpreis als Monatsdurchschnitt.", q:"Weltbank, Pink Sheet"}],
    "Material & Verpackung": [
      {id:"kunststoff", t:"Kunststoffe (Rohware)", u:IDX, n:1, m:1, rel:1, r:["de","ea"],
     i:"Verkaufspreise der Hersteller von Kunststoffen in Primärform, also Granulat und Harze wie PE, PP, PVC oder PET.", q:PPI_Q},
      {id:"kverpack", t:"Kunststoffverpackungen", u:IDX, n:1, m:1, rel:1, r:["de","ea"],
     i:"Verkaufspreise der Hersteller von Folien, Beuteln, Flaschen, Kisten und anderen Verpackungen aus Kunststoff.", q:PPI_Q},
      {id:"papier", t:"Papier & Pappe", u:IDX, n:1, m:1, rel:1, r:["de","ea"],
     i:"Verkaufspreise der Papierfabriken für Papier, Karton und Pappe als Rohware.", q:PPI_Q},
      {id:"karton", t:"Kartonagen & Wellpappe", u:IDX, n:1, m:1, rel:1, r:["de","ea"],
     i:"Verkaufspreise der Hersteller von Wellpappe, Kartons und Schachteln.", q:PPI_Q}]
  },
  lebensmittel: {
    "Salz": [
      {id:"salz", t:"Salz", u:"€ je Tonne, Einfuhr nach Deutschland", n:0, m:1, rel:1, r:["de"],
     i:"Durchschnittlicher Preis des nach Deutschland eingeführten Salzes, berechnet aus Wert und Menge der Einfuhren, Schnitt über drei Monate. Einen Börsenpreis für Salz gibt es nicht.", q:"Eigene Berechnung aus der Außenhandelsstatistik von Eurostat (Comext)"}],
    "Getreide & Mehl": [
      {id:"mehl", t:"Mehl", u:IDX, n:1, m:1, rel:1, r:["de","ea"],
     i:"Verkaufspreise der Mahl- und Schälmühlen als Index. Neben Mehl zählen auch Grieß, Flocken und Reis aus der Mühle dazu.", q:PPI_Q}],
    "Ölsaaten & Speiseöle": [
      {id:"raps", t:"Raps", u:"€ je Tonne", n:0, rel:1, r:["de"],
     i:"Preis für Rapssaat ab Lager im deutschen Durchschnitt, wöchentlich. Einheitliche Daten gibt es seit April 2022.", q:"EU-Kommission, Agri-Food Data Portal"},
      {id:"oel", t:"Pflanzenöle", u:"US-$ je Tonne", n:0, m:1, rel:1, r:["raps","sonne","palm","soja"],
     i:"Weltmarktpreise für Raps-, Sonnenblumen-, Palm- und Sojaöl als Monatsdurchschnitt.", q:"Weltbank, Pink Sheet"},
      {id:"olive", t:"Olivenöl", u:"€ je 100 kg", n:0, rel:1, r:["es","it"],
     i:"Großhandelspreis für natives Olivenöl extra in den beiden wichtigsten Erzeugerländern der EU, wöchentlich.", q:"EU-Kommission, Agri-Food Data Portal"}],
    "Milch & Butter": [
      {id:"milch", t:"Rohmilch", u:"€ je 100 kg", n:2, m:1, rel:1, r:["de","ea"], names:{ea:"EU"},
     i:"Preis, den Molkereien den Landwirten für Rohmilch zahlen, ohne Mehrwertsteuer. Der jüngste Monat ist oft noch eine Schätzung.", q:"EU-Kommission, Agri-Food Data Portal"},
      {id:"buttereu", t:"Butter (Europa)", u:"€ je 100 kg", n:0, rel:1, r:["de","ea"], names:{ea:"EU"},
     i:"Großhandelspreis ab Molkerei, wöchentlich. Das ist der passende Preis für Deutschland, „Butter (USA)“ ist die amerikanische Notierung.", q:"EU-Kommission, Agri-Food Data Portal"}]
  }
};

const AGRI_Q = ["EU-Kommission: Agri-Food Data Portal", "https://agridata.ec.europa.eu/extensions/DataPortal/prices.html"];
const PPI_L = ["Eurostat: Erzeugerpreise Industrie", ESTAT + "sts_inpp_m/default/table?lang=de"];
Object.assign(INFO, {
  milch: {lesen:"Steigt der Milchpreis, folgen Butter, Käse und Trinkmilch meist einige Wochen bis Monate später. Futter- und Energiekosten wirken in die Gegenrichtung auf die Gewinne der Landwirte.",
    wissen:"Ein Kilogramm Milch ist etwas weniger als ein Liter. 47 € je 100 kg entsprechen rund 48 Cent je Liter.", q:[AGRI_Q]},
  buttereu: {lesen:"Der Großhandelspreis läuft dem Preis im Laden voraus. Für eine 250-Gramm-Packung teilst du den Wert durch 400: 400 € je 100 kg sind 1 € Butterwert je Packung.",
    wissen:"Verarbeitung, Verpackung, Handel und Mehrwertsteuer kommen dazu. Vor Weihnachten und Ostern ist die Nachfrage oft höher.", q:[AGRI_Q]},
  mehl: {lesen:"Der Index folgt dem Weizenpreis mit Verzögerung, schwankt aber schwächer, weil Energie, Löhne und Transport einen Teil der Kosten ausmachen.",
    wissen:"Ein Index zeigt die Entwicklung, keinen Preis in Euro. 130 bedeutet: 30 % teurer als im Schnitt des Jahres 2021.", q:[PPI_L]},
  oel: {lesen:"Die vier Öle lassen sich teilweise gegeneinander austauschen. Wird eines knapp, ziehen die anderen meist nach. Palmöl ist oft das günstigste.",
    wissen:"Auch der Ölpreis spielt mit, weil Pflanzenöl zu Biodiesel verarbeitet wird. Für Sonnenblumenöl sind Ernte und Ausfuhr der Ukraine und Russlands entscheidend.", q:[["Weltbank: Rohstoffmärkte", "https://www.worldbank.org/en/research/commodity-markets"]]},
  olive: {lesen:"Spanien ist der größte Erzeuger der Welt und gibt den Preis vor. Italienisches Öl kostet meist mehr. Dürre in Andalusien führt regelmäßig zu Sprüngen.",
    wissen:"300 € je 100 kg sind rund 2,75 € je Liter ab Erzeuger. Der Ladenpreis reagiert oft erst Monate später.", q:[AGRI_Q]},
  raps: {lesen:"Raps ist der Rohstoff für Rapsöl, Biodiesel und Futterschrot. Der Preis hängt an Ernte, Rohölpreis und den Preisen anderer Ölsaaten.",
    wissen:"Während der Ernte im Juli und August ist das Angebot am größten. Kanada und Australien sind wichtige Ausfuhrländer.", q:[["EU-Kommission: Ölsaaten", "https://agridata.ec.europa.eu/extensions/DataPortal/oilseeds-protein-crops.html"]]},
  kunststoff: {lesen:"Kunststoff wird aus Öl und Gas hergestellt. Der Index folgt daher dem Ölpreis mit einigen Wochen bis Monaten Abstand.",
    wissen:"Preise einzelner Sorten wie PE oder PET erheben Fachdienste und verkaufen sie. Frei verfügbar ist nur dieser amtliche Durchschnitt.", q:[PPI_L]},
  kverpack: {lesen:"Verpackungen folgen den Preisen der Rohware verzögert und gedämpft. Bleibt die Rohware länger teuer, ziehen sie nach.",
    wissen:"Viele Lieferverträge enthalten Gleitklauseln, die an solche Indizes gekoppelt sind.", q:[PPI_L]},
  papier: {lesen:"Zellstoff, Altpapier und Energie bestimmen die Kosten. Papierfabriken brauchen viel Strom und Wärme, deshalb wirken Energiepreise stark.",
    wissen:"Der Index mischt grafische Papiere, Hygienepapier und Karton. Einzelne Sorten können davon abweichen.", q:[PPI_L]},
  karton: {lesen:"Die Nachfrage nach Kartons gilt als Hinweis auf die Konjunktur, weil fast alle Waren darin verschickt werden. Der Preis folgt dem Papierpreis meist mit einigen Monaten Abstand.",
    wissen:"Der Onlinehandel hat die Nachfrage dauerhaft erhöht. Altpapier ist der wichtigste Rohstoff.", q:[PPI_L]},
  baumwolle: {lesen:"Baumwolle konkurriert mit Kunstfasern aus Erdöl. Billiges Öl drückt deshalb oft auch den Baumwollpreis. Kleidung reagiert erst viele Monate später.",
    wissen:"Größte Erzeuger sind China, Indien, Brasilien und die USA. Trockenheit in Texas ist ein häufiger Auslöser für Preissprünge.", q:[["Weltbank: Rohstoffmärkte", "https://www.worldbank.org/en/research/commodity-markets"]]},
  kautschuk: {lesen:"Der größte Teil geht in Reifen. Der Preis hängt deshalb an der Autoindustrie und am Ölpreis, weil synthetischer Kautschuk aus Öl entsteht.",
    wissen:"Thailand und Indonesien liefern mehr als die Hälfte. Neue Bäume brauchen etwa sieben Jahre bis zur Ernte, Knappheit hält daher lange an.", q:[["Weltbank: Rohstoffmärkte", "https://www.worldbank.org/en/research/commodity-markets"]]},
  duenger: {lesen:"Harnstoff wird aus Erdgas hergestellt, der Preis folgt daher dem Gaspreis. Teurer Dünger senkt die Erträge und treibt mit Verzögerung Getreidepreise.",
    wissen:"Russland, China und die Golfstaaten sind große Anbieter. Konflikte und Ausfuhrstopps dort wirken schnell auf den Preis.", q:[["Weltbank: Rohstoffmärkte", "https://www.worldbank.org/en/research/commodity-markets"]]},
  strom: {lesen:"Der Preis hängt an Wind, Sonne und am Gaspreis. Bei viel Wind fällt er stark und wird zeitweise negativ, bei Dunkelflaute springt er nach oben. Frankreich ist durch Kernkraft oft günstiger.",
    wissen:"Haushalte zahlen dazu Netzentgelte, Steuern und Abgaben. Teile €/MWh durch 10, um Cent je Kilowattstunde zu erhalten: 100 € je MWh sind 10 Cent.", q:[["SMARD, Bundesnetzagentur", "https://www.smard.de/home"], ["Energy-Charts, Fraunhofer ISE", "https://www.energy-charts.info/"]]},
  stromind: {lesen:"Der Index reagiert träger als die Börse, weil Versorger Strom lange im Voraus einkaufen.",
    wissen:"Er umfasst alle Kundengruppen und auch den Handel zwischen Versorgern. Den Tarif eines einzelnen Haushalts zeigt er nicht.", q:[PPI_L]},
  fracht: {lesen:"Die Schifffahrt schwankt am stärksten, der Landverkehr folgt eher Löhnen, Diesel und Maut. Steigende Transportpreise verteuern mit Verzögerung fast alle Waren.",
    wissen:"Wöchentliche Containerraten wie der Drewry World Container Index oder der SCFI sind geschützt und dürfen hier nicht als Datenreihe laufen. Drewry zeigt den aktuellen Stand kostenlos auf der eigenen Seite.",
    q:[["Eurostat: Dienstleistungspreise", ESTAT + "sts_sepp_q/default/table?lang=de"], ["Drewry: World Container Index", "https://www.drewry.co.uk/supply-chain-advisors/supply-chain-expertise/world-container-index-assessed-by-drewry"]]},
  container: {lesen:"Gezeigt ist die Rückrichtung von den USA nach Asien. Sie ist viel billiger als der Weg von Asien nach Europa oder Amerika, weil die Schiffe auf dem Rückweg oft halb leer fahren. Für die Richtung des Marktes ist sie trotzdem brauchbar, nicht aber als Preis für deine Einfuhren.",
    wissen:"Raten ab Shanghai nach Rotterdam oder Hamburg (Drewry WCI, SCFI) sind geschützt und dürfen hier nicht als Datenreihe laufen. Den aktuellen Stand zeigt Drewry kostenlos auf der eigenen Seite. Ein 40-Fuß-Container zählt als 2 TEU.",
    q:[["USDA: Container-Frachtraten", "https://agtransport.usda.gov/d/dtp5-fwp8"], ["Drewry: World Container Index", "https://www.drewry.co.uk/supply-chain-advisors/supply-chain-expertise/world-container-index-assessed-by-drewry"]]},
  zink: {lesen:"Rund die Hälfte des Zinks schützt Stahl vor Rost. Der Preis hängt deshalb an Bau und Autoindustrie, vor allem in China.",
    wissen:"Das Verhütten braucht viel Strom. Bei hohen Strompreisen drosseln Hütten in Europa die Produktion, das stützt den Preis.", q:[["Weltbank: Rohstoffmärkte", "https://www.worldbank.org/en/research/commodity-markets"], ["London Metal Exchange: Zink", "https://www.lme.com/en/metals/non-ferrous/lme-zinc"]]},
  kohle: {lesen:"Kohle steht im Wettbewerb mit Gas: Wird Gas teuer, verbrennen Kraftwerke mehr Kohle und der Preis zieht nach. 2022 stieg er nach dem russischen Angriff auf die Ukraine auf ein Rekordhoch.",
    wissen:"Kokskohle für Stahlwerke ist ein eigener Markt und hier nicht enthalten. In Europa kommt zum Kohlepreis der Preis für CO₂-Zertifikate dazu, er macht Kohlestrom zusätzlich teuer.", q:[["Weltbank: Rohstoffmärkte", "https://www.worldbank.org/en/research/commodity-markets"]]},
  salz: {lesen:"In der Statistik steckt alles Salz: Speisesalz, Industriesalz und Streusalz. In Monaten mit viel billigem Streusalz sinkt der Durchschnitt deshalb, auch wenn sich Speisesalz nicht verbilligt hat.",
    wissen:"Gewinnung und Trocknung brauchen viel Energie, daher schlagen Energiepreise durch. Deutschland fördert selbst viel Salz, die Einfuhr zeigt nur einen Teil des Marktes. Speisesalz im Laden kostet ein Vielfaches, weil Verpackung und Handel überwiegen.",
    q:[["Eurostat: Außenhandel mit Waren", "https://ec.europa.eu/eurostat/web/international-trade-in-goods/database"]]},
  massengut: {lesen:"Hohe Raten zeigen starke Nachfrage nach Rohstoffen, vor allem aus China, oder knappen Schiffsraum. Sie gelten als früher Hinweis auf die Weltkonjunktur.",
    wissen:"Der Fonds muss seine Kontrakte laufend erneuern. Das kostet oft Geld, deshalb liegt er auf lange Sicht unter der Entwicklung der echten Raten. Nutze ihn für die Richtung über einige Monate.",
    q:[["Baltic Exchange", "https://www.balticexchange.com/en/index.html"]]},
  lieferkette: {lesen:"Über 0 sind Lieferketten angespannter als üblich, unter 0 entspannter. Ende 2021 erreichte der Wert mit über 4 seinen Höchststand.",
    wissen:"Steigt der Index, ziehen Warenpreise und Inflation oft mit einigen Monaten Abstand an. Ältere Werte werden nachträglich leicht angepasst.", q:[["New York Fed: GSCPI", "https://www.newyorkfed.org/research/policy/gscpi"]]},
  zollsatz: {lesen:"Steigt der Wert, verteuern sich Einfuhren in die USA im Schnitt. Er bleibt unter den angekündigten Sätzen, weil es Ausnahmen gibt und Käufer auf andere Länder ausweichen.",
    wissen:"Gerechnet ist mit den Einnahmen vor Erstattungen. 2026 zahlen die USA nach einem Urteil des Obersten Gerichts viele Zölle zurück, netto wären einzelne Monate deshalb sogar negativ.",
    q:[["US-Finanzministerium: Monthly Treasury Statement", "https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/"], ["BEA: Wareneinfuhr in den BIP-Daten", "https://www.bea.gov/data/gdp"]]},
  tpu: {lesen:"Hohe Werte bremsen erfahrungsgemäß Investitionen und Welthandel, weil Firmen Entscheidungen verschieben. Aktien exportstarker Länder wie Deutschland reagieren empfindlich.",
    wissen:"Der Index misst Berichterstattung in den USA, nicht die Höhe der Zölle.", q:[["Trade Policy Uncertainty Index", "https://www.matteoiacoviello.com/tpu.htm"]]},
  stdlohn: {lesen:"Hohe Arbeitskosten sind kein Nachteil, solange auch die Leistung je Stunde hoch ist. Kritisch wird es, wenn die Kosten schneller steigen als die Produktivität.",
    wissen:"Die Zahlen erscheinen einmal im Jahr im Frühjahr. Fehlt für ein Land das neueste Jahr, steht der letzte verfügbare Wert, das Jahr nennt die Tabelle.", q:[["Eurostat: Arbeitskosten", ESTAT + "lc_lci_lev/default/table?lang=de"]]},
  jahrlohn: {lesen:"Die Umrechnung nach Kaufkraft zeigt, was sich Beschäftigte vom Lohn leisten können. Für Standortkosten eines Unternehmens ist sie nur bedingt geeignet, denn in Ländern mit niedrigen Preisen wirkt der Lohn höher, als er in Euro ist.",
    wissen:"China, Indien und Vietnam fehlen, weil die OECD für sie keine vergleichbaren Zahlen führt.", q:[["OECD: Durchschnittslöhne", "https://www.oecd.org/en/data/indicators/average-annual-wages.html"]]}
});

// Von Hand gepflegte Uebersicht. d = naechster Termin; ist er vorbei, weist die Seite darauf hin.
const REGELN_STAND = "2026-12-30";
const REGELN = [
  {t:"Entwaldungsfreie Lieferketten (EUDR)", d:"2027-06-30", w:"Pflicht auch für viele Kleinst- und Kleinunternehmen",
   s:"Seit 30.12.2026 müssen mittlere und große Unternehmen eine Sorgfaltserklärung abgeben, wenn sie Holz, Kakao, Kaffee, Kautschuk, Palmöl, Soja, Rinder oder Erzeugnisse daraus in der EU verkaufen oder ausführen.",
   q:[["BLE", "https://www.ble.de/SharedDocs/Pressemitteilungen/DE/2026/261204_EUDR_Registrierung.html"]]},
  {t:"Chinas Ausfuhrkontrollen für Seltene Erden", d:"2027-01-10", w:"Aussetzung der erweiterten Kontrollen läuft aus",
   s:"Die im Oktober 2025 angekündigte Verschärfung ist bis dahin ausgesetzt. Unabhängig davon brauchen Ausfuhren von sieben Seltenen Erden und Magneten daraus seit April 2025 eine Genehmigung.",
   q:[["Shanghai Metals Market", "https://news.metal.com/newscontent/CNTOCBN4QTSC2L3BEOVBYILPAZVOOIHVV6INVPY-china-extends-suspension-of-rare-earth-export-controls-until-january-2027"]]},
  {t:"CO₂-Grenzausgleich der EU (CBAM)", d:"2027-02-01", w:"Verkauf der Zertifikate beginnt",
   s:"Seit 2026 kostet der CO₂-Ausstoß bei Einfuhren von Eisen, Stahl, Aluminium, Zement, Düngemitteln, Strom und Wasserstoff Geld. Die Grenze liegt bei 50 Tonnen pro Jahr. Preis im 3. Quartal 2026: 82,32 € je Tonne. Erste Erklärung bis 30.09.2027.",
   q:[["EU-Kommission", "https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism/cbam-definitive-regime_en"], ["DEHSt", "https://www.dehst.de/EN/Topics/CBAM/CBAM-definitive-regime-2026/CBAM-certificates/cbam-certificates_node.html"]]},
  {t:"US-Zölle auf Waren aus der EU", w:"in Kraft seit 24.07.2026",
   s:"Für die meisten EU-Waren gelten in der Regel 10 %, der normale Zoll wird darauf angerechnet. Eigene Sätze gelten für Stahl, Aluminium und Kupfer (je nach Ware bis 50 %) sowie für Autos aus der EU (15 %). Die früheren Zölle nach Notstandsrecht hat das Oberste Gericht im Februar 2026 gekippt.",
   q:[["US-Bundesanzeiger", "https://www.federalregister.gov/documents/2026/07/28/2026-15181/notice-of-actions-in-section-301-investigations-of-acts-policies-and-practices-of-various-economies"], ["IHK Rhein-Neckar", "https://www.ihk.de/rhein-neckar/international/maerkte-international/amerika/usa/usa-strafzoelle-aluminium-stahl-4013178"]]},
  {t:"Stahlkontingente der EU", w:"in Kraft seit 01.07.2026",
   s:"Zollfrei sind noch 18,3 Millionen Tonnen Stahl pro Jahr, rund 47 % weniger als bisher. Auf Mengen darüber fallen 50 % Zoll an. Importeure müssen nachweisen, wo der Stahl geschmolzen wurde.",
   q:[["EU-Kommission", "https://trade.ec.europa.eu/access-to-markets/en/news/new-eu-safeguards-steel-imports-third-countries"]]},
  {t:"Zoll auf kleine Pakete", d:"2028-07-01", w:"Übergangsregel endet",
   s:"Seit 01.07.2026 kostet jede Ware in Sendungen bis 150 € aus Ländern außerhalb der EU pauschal 3 € Zoll. Seit 01.11.2026 kommt eine Bearbeitungsgebühr von 2 € dazu.",
   q:[["EU-Kommission", "https://taxation-customs.ec.europa.eu/customs/eu-customs-reform_en"]]},
  {t:"EU-Verpackungsverordnung (PPWR)", w:"gilt seit 12.08.2026",
   s:"Sie ersetzt zusammen mit einem neuen deutschen Gesetz das bisherige Verpackungsgesetz. Ab 2028 steigen die Recyclingquoten, ab 2030 müssen Hersteller auch Rezyklatanteil und Recyclingfähigkeit nachweisen.",
   q:[["Bundesumweltministerium", "https://www.bundesumweltministerium.de/pressemitteilung/europaeische-verpackungsverordnung-ab-heute-wirksam"]]},
  {t:"CO₂-Preis in Deutschland", d:"2028-01-01", w:"geplanter Wechsel zum EU-Handel (ETS 2)",
   s:"Für Benzin, Diesel, Heizöl und Erdgas bleibt der Preis 2027 wie 2026 zwischen 55 und 65 € je Tonne. Das hat der Bundestag im Oktober 2026 beschlossen.",
   q:[["Deutscher Bundestag", "https://www.bundestag.de/dokumente/textarchiv/2026/kw39-de-brennstoffemissionshandelsgesetz-1211312"]]},
  {t:"Lieferkettengesetz und EU-Richtlinie", d:"2029-07-26", w:"EU-Lieferkettenrichtlinie (CSDDD) wird angewendet",
   s:"Die EU-Regeln treffen nur noch Firmen mit über 5.000 Beschäftigten und 1,5 Mrd. € Umsatz. Das deutsche Gesetz gilt weiter, das BAFA nimmt derzeit aber keine Berichte an. Die geplante Lockerung lag zuletzt noch im Bundestag.",
   q:[["BAFA", "https://www.bafa.de/DE/Lieferketten/Berichtspflicht/berichtspflicht_node.html"], ["Handelskammer Hamburg", "https://www.handelskammer-hamburg.de/international-aussenwirtschaft/csddd-und-lksg-7171002"]]},
  {t:"Handelsabkommen EU–Mercosur", w:"vorläufig in Kraft seit 01.05.2026",
   s:"Zölle im Handel mit Argentinien, Brasilien, Paraguay und Uruguay sinken schrittweise. Die Zustimmung des Europäischen Parlaments steht noch aus.",
   q:[["EU-Kommission", "https://taxation-customs.ec.europa.eu/news/provisional-application-eu-mercosur-interim-trade-agreement-begins-1-may-2026-2026-04-24_en"], ["Rat der EU", "https://www.consilium.europa.eu/en/policies/eu-mercosur-agreements-explained/"]]},
  {t:"Handelsabkommen EU–Indien", w:"unterzeichnet am 16.12.2026, noch nicht in Kraft",
   s:"Vorgesehen ist, dass Indien Zölle auf 93 % des heutigen Handelswerts der EU-Waren ganz abbaut. Zuerst müssen das Europäische Parlament und Indien zustimmen, ein Starttermin steht nicht fest.",
   q:[["Rat der EU", "https://www.consilium.europa.eu/en/press/press-releases/2026/12/09/eu-india-council-greenlights-signature-of-historic-free-trade-agreement/"]]}
];
function regelnBlock(){
  const box = document.createElement("div"), day = Date.now()/86400000, iso = s => Date.parse(s)/86400000, dt = s => new Date(s).toLocaleDateString("de-DE", {timeZone:"UTC"});
  const when = r => {
    if (!r.d) return r.w[0].toUpperCase() + r.w.slice(1);
    const n = Math.ceil(iso(r.d) - day);
    return n < 0 ? `${dt(r.d)}: ${r.w} · <span class="stale">Termin vorbei, bitte Stand prüfen</span>` : `${dt(r.d)}: ${r.w}${n <= 90 ? ` (${n === 0 ? "heute" : n === 1 ? "morgen" : "in " + n + " Tagen"})` : ""}`;
  };
  box.innerHTML = `<h2 class="grp first">${symHtml(symRubrik("Regeln & Handelsbarrieren"))}Regeln &amp; Handelsbarrieren im Blick</h2>
    <p class="rnote">Von Hand zusammengestellt, Stand ${dt(REGELN_STAND)}. Dieser Teil aktualisiert sich nicht von selbst${day - iso(REGELN_STAND) > 60 ? ' und ist <span class="stale">älter als 60 Tage</span>' : ""}. Maßgeblich sind die verlinkten Stellen, keine Rechtsberatung.</p>
    <div class="rules">${REGELN.map(r => `<article class="rule"><h3>${symHtml(symRubrik(r.t))}${r.t}</h3><div class="sub">${when(r)}</div><p>${r.s}</p>
      <p class="sub">${r.q.map(([n,u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(" · ")}</p></article>`).join("")}</div>`;
  return box;
}
