"use strict";
// Reiter Demografie: Bevoelkerung, Alter und Vermoegen. jahr = Jahreswerte, prog = mit Prognose bis 2100
const LAND = {OWID_WRL:"Welt", DEU:"Deutschland", USA:"USA", CHN:"China", IND:"Indien", NGA:"Nigeria", IDN:"Indonesien", PAK:"Pakistan", BRA:"Brasilien",
  BGD:"Bangladesch", RUS:"Russland", ETH:"Äthiopien", MEX:"Mexiko", JPN:"Japan", EGY:"Ägypten", COD:"DR Kongo", TUR:"Türkei", GBR:"Großbritannien",
  FRA:"Frankreich", ITA:"Italien", ESP:"Spanien", POL:"Polen", CHE:"Schweiz", KOR:"Südkorea", ZAF:"Südafrika", AUS:"Australien", NOR:"Norwegen",
  CAN:"Kanada", NZL:"Neuseeland", DNK:"Dänemark"};
const EUROLAND = {I10:"Euro-Raum", LU:"Luxemburg", BE:"Belgien", IE:"Irland", ES:"Spanien", AT:"Österreich", DE:"Deutschland", NL:"Niederlande", IT:"Italien",
  FR:"Frankreich", PT:"Portugal", GR:"Griechenland"};
const FARBEN = ["--series", "--ea", "--de", "--c4", "--c5"];
// Deutschland ist in allen Linien orange, die uebrigen Farben folgen der Reihe nach
const linien = (...r) => { const f = FARBEN.filter(x => x !== "--ea" || !r.includes("DEU")); return {r, names:LAND, col:Object.fromEntries(r.map(k => [k, k === "DEU" ? "--ea" : f.shift()]))}; };
const UN_Q = "Vereinte Nationen (World Population Prospects 2024) über Our World in Data, CC BY 4.0";
const D_CARDS = [
  ["Weltbevölkerung", [
    {id:"welt", t:"Weltbevölkerung", u:"Milliarden Menschen", n:2, jahr:1, prog:1, rel:1, ...linien("OWID_WRL"),
     i:"Zahl der Menschen auf der Erde seit 1950, ab 2024 als Prognose der Vereinten Nationen. Nach der mittleren Annahme wächst die Menschheit bis in die 2080er-Jahre auf gut 10 Milliarden und schrumpft dann leicht.", q:UN_Q},
    {id:"kontinente", t:"Bevölkerung nach Kontinenten", u:"Milliarden Menschen", n:2, jahr:1, prog:1, rel:1, r:["asi","afr","eur","nam","sam"],
     names:{asi:"Asien", afr:"Afrika", eur:"Europa", nam:"Nordamerika", sam:"Südamerika"}, col:{asi:"--series", afr:"--ea", eur:"--de", nam:"--c4", sam:"--c5"},
     i:"Verteilung der Weltbevölkerung auf die Kontinente. Nordamerika enthält Mittelamerika und die Karibik. Fast das gesamte weitere Wachstum entfällt auf Afrika.", q:UN_Q},
    {id:"wachstum", t:"Bevölkerungswachstum", u:"%", n:1, jahr:1, prog:1, zero:1, ...linien("OWID_WRL","DEU","IND","CHN","NGA"),
     i:"Veränderung der Bevölkerung pro Jahr durch Geburten, Todesfälle und Wanderung. Unter null schrumpft ein Land.", q:UN_Q}]],
  ["Bevölkerung nach Ländern", [
    {id:"laender", t:"Einwohner nach Ländern", u:"Millionen Menschen", n:1, jahr:1, prog:1, rel:1, bars:1, r:"IND CHN USA IDN PAK NGA BRA BGD RUS ETH MEX JPN EGY COD TUR DEU GBR FRA ITA ESP POL".split(" "), names:LAND,
     i:"Die bevölkerungsreichsten Länder der Welt und die großen Länder Europas im Vergleich, Deutschland ist hervorgehoben.", q:UN_Q},
    {id:"grosse", base:"laender", t:"Die größten Länder", u:"Millionen Menschen", n:0, jahr:1, prog:1, rel:1, ...linien("IND","CHN","USA","NGA","PAK"),
     i:"Entwicklung der bevölkerungsreichsten Länder seit 1950 mit Prognose bis 2100. Indien hat China Anfang der 2020er-Jahre überholt.", q:UN_Q},
    {id:"europa", base:"laender", t:"Große Länder Europas", u:"Millionen Menschen", n:1, jahr:1, prog:1, rel:1, ...linien("DEU","GBR","FRA","ITA","ESP"),
     i:"Entwicklung der fünf bevölkerungsreichsten Länder in West- und Südeuropa seit 1950 mit Prognose bis 2100.", q:UN_Q}]],
  ["Alter & Geburten", [
    {id:"leben", t:"Lebenserwartung", u:"Jahre bei Geburt", n:1, jahr:1, ...linien("OWID_WRL","DEU","USA","CHN","IND"),
     i:"So alt würde ein Neugeborenes im Schnitt, wenn die Sterblichkeit des jeweiligen Jahres sein Leben lang gleich bliebe.", q:"Human Mortality Database, Vereinte Nationen und weitere über Our World in Data, CC BY 4.0"},
    {id:"lebenland", base:"leben", t:"Lebenserwartung nach Ländern", u:"Jahre bei Geburt", n:1, jahr:1, bars:1, r:"CHE JPN KOR ESP ITA FRA DEU GBR USA CHN TUR BRA RUS IND IDN ZAF NGA OWID_WRL".split(" "), names:LAND,
     i:"Lebenserwartung bei der Geburt im Ländervergleich, Frauen und Männer zusammen.", q:"Human Mortality Database, Vereinte Nationen und weitere über Our World in Data, CC BY 4.0"},
    {id:"mitte", t:"Mittleres Alter", u:"Jahre", n:1, jahr:1, prog:1, ...linien("OWID_WRL","DEU","CHN","IND","NGA"),
     i:"Der Median: Die Hälfte der Menschen ist jünger, die andere Hälfte älter. Er zeigt am einfachsten, wie alt eine Gesellschaft ist.", q:UN_Q},
    {id:"mitteland", base:"mitte", t:"Mittleres Alter nach Ländern", u:"Jahre", n:1, jahr:1, prog:1, bars:1, r:"JPN ITA ESP KOR DEU CHE FRA RUS CHN GBR USA BRA TUR IDN IND ZAF NGA OWID_WRL".split(" "), names:LAND,
     i:"Das mittlere Alter (Median) der Bevölkerung im Ländervergleich.", q:UN_Q},
    {id:"geburten", t:"Kinder je Frau", u:"Durchschnitt", n:2, jahr:1, ...linien("OWID_WRL","DEU","CHN","IND","NGA"),
     i:"So viele Kinder bekäme eine Frau im Laufe ihres Lebens, wenn die Geburtenrate des jeweiligen Jahres gleich bliebe. Bei rund 2,1 bleibt eine Bevölkerung ohne Zuwanderung auf Dauer gleich groß.", q:UN_Q}]],
  ["Vermögen", [
    {id:"vde", t:"Vermögen der Haushalte in Deutschland", u:"€ je Haushalt", n:0, m:1, monat:1, sparse:1, rel:1, r:["schnitt","median"], names:{schnitt:"Durchschnitt", median:"Mitte (Median)"},
     src:{schnitt:"vschnitt.DE", median:"vmitte.DE"}, col:{schnitt:"--series", median:"--ea"},
     i:"Nettovermögen, also Immobilien, Geld, Wertpapiere und Betriebe abzüglich der Schulden. Der Durchschnitt wird von sehr reichen Haushalten nach oben gezogen. In der Mitte liegt die eine Hälfte der Haushalte darunter, die andere darüber.", q:"Europäische Zentralbank, Distributional Wealth Accounts"},
    {id:"vschnitt", t:"Durchschnittsvermögen im Euro-Raum", u:"€ je Haushalt", n:0, m:1, bars:1, r:Object.keys(EUROLAND), names:EUROLAND,
     i:"Durchschnittliches Nettovermögen je Haushalt, vierteljährlich.", q:"Europäische Zentralbank, Distributional Wealth Accounts"},
    {id:"vmitte", t:"Mittleres Vermögen im Euro-Raum", u:"€ je Haushalt, Median", n:0, m:1, bars:1, r:Object.keys(EUROLAND), names:EUROLAND,
     i:"Das Vermögen des Haushalts genau in der Mitte: Die eine Hälfte besitzt weniger, die andere mehr.", q:"Europäische Zentralbank, Distributional Wealth Accounts"},
    {id:"vwelt", t:"Durchschnittsvermögen weltweit", u:"€ je Haushalt", n:0, jahr:1, mitjahr:1, bars:1, r:"USA CAN AUS NZL GBR NOR DEU KOR FRA DNK JPN".split(" "), names:LAND,
     i:"Durchschnittliches Nettovermögen je Haushalt aus Befragungen in Industrieländern, umgerechnet mit dem Eurokurs des jeweiligen Jahres.", q:"OECD Wealth Distribution Database, eigene Umrechnung mit EZB-Kursen"},
    {id:"top1", t:"Anteil des reichsten 1 %", u:"%", n:1, jahr:1, ...linien("OWID_WRL","DEU","USA","CHN","FRA"),
     i:"Dieser Teil des gesamten privaten Vermögens gehört dem reichsten Prozent der Erwachsenen.", q:"World Inequality Database über Our World in Data, CC BY 4.0"}]]
];

const UN_L = ["Vereinte Nationen: World Population Prospects", "https://population.un.org/wpp/"], OWID_L = (n, s) => ["Our World in Data: " + n, "https://ourworldindata.org/grapher/" + s];
const DWA_L = ["Europäische Zentralbank: Vermögensverteilung", "https://data.ecb.europa.eu/data/datasets/DWA/data-information"];
Object.assign(INFO, {
  welt: {lesen:"Die Linie wird flacher: Die Menschheit wächst noch, aber immer langsamer. Für Unternehmen heißt das, dass Absatz auf lange Sicht weniger durch mehr Menschen und mehr durch steigende Einkommen entsteht.",
    wissen:"Die letzte Schätzung auf Basis von Zählungen gilt für 2023, alles danach ist Prognose. Je weiter sie reicht, desto unsicherer ist sie.", q:[UN_L, OWID_L("Bevölkerung", "population-with-un-projections")]},
  kontinente: {lesen:"Asien stellt heute mehr als die Hälfte der Menschheit, erreicht seinen Höchststand aber voraussichtlich um die Mitte des Jahrhunderts. Europa schrumpft bereits.",
    wissen:"Afrika hat die jüngste Bevölkerung. Deshalb wächst sie auch dann noch jahrzehntelang, wenn die Geburtenraten sinken.", q:[UN_L, OWID_L("Bevölkerung", "population-with-un-projections")]},
  wachstum: {lesen:"Als Faustregel gilt: 70 geteilt durch die Wachstumsrate ergibt die Jahre bis zur Verdopplung. Bei 2 % verdoppelt sich eine Bevölkerung also in rund 35 Jahren.",
    wissen:"In Deutschland sterben seit 1972 jedes Jahr mehr Menschen, als geboren werden. Gewachsen ist die Bevölkerung seither nur durch Zuwanderung, die einzelnen Zacken zeigen größere Zuwanderungsjahre.", q:[UN_L, OWID_L("Bevölkerungswachstum", "population-growth-rates")]},
  laender: {lesen:"Die Tabelle nennt zusätzlich die Prognose für 2050 und 2100. So siehst du, welche Länder noch wachsen und welche deutlich kleiner werden.",
    wissen:"Die Rangliste ist nicht vollständig: Zwischen den großen Ländern Asiens und Afrikas und den europäischen fehlen zum Beispiel die Philippinen, Vietnam, der Iran und Thailand.", q:[UN_L, OWID_L("Bevölkerung", "population-with-un-projections")]},
  grosse: {lesen:"In China sinkt die Einwohnerzahl bereits, in Indien steigt sie noch über Jahrzehnte. Nigeria und Pakistan gehören zu den Ländern mit dem stärksten Zuwachs.",
    wissen:"Ein schrumpfendes China bedeutet weniger Arbeitskräfte und auf Dauer weniger Nachfrage nach Wohnungen, Stahl und Zement. Das wirkt bis in die Rohstoffpreise.", q:[UN_L, OWID_L("Bevölkerung", "population-with-un-projections")]},
  europa: {lesen:"Großbritannien und Frankreich halten sich in der Prognose stabil oder wachsen leicht, Italien und Spanien schrumpfen stark. Deutschland liegt dazwischen.",
    wissen:"Entscheidend ist die Zuwanderung. Sie lässt sich kaum vorhersagen, deshalb weichen Prognosen verschiedener Stellen voneinander ab, auch von der des Statistischen Bundesamts.", q:[UN_L, ["Statistisches Bundesamt: Bevölkerung", "https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/_inhalt.html"]]},
  leben: {lesen:"Der Einbruch in China um 1960 zeigt die große Hungersnot, der Knick um 2020 und 2021 die Corona-Pandemie. In den USA fiel er deutlich stärker aus als in Deutschland.",
    wissen:"Wer schon 65 ist, hat im Schnitt mehr Jahre vor sich, als die Zahl vermuten lässt, weil sie auch frühe Todesfälle enthält.", q:[OWID_L("Lebenserwartung", "life-expectancy"), ["Human Mortality Database", "https://www.mortality.org/"]]},
  lebenland: {lesen:"Die drei Länder an der Spitze trennt weniger als ein Jahr. Deutschland liegt trotz hoher Gesundheitsausgaben gut zwei Jahre hinter Spanien, Italien und der Schweiz.",
    wissen:"Frauen leben fast überall länger als Männer. Der Vergleich zeigt den Durchschnitt beider Geschlechter.", q:[OWID_L("Lebenserwartung", "life-expectancy"), ["Human Mortality Database", "https://www.mortality.org/"]]},
  mitte: {lesen:"Steigt der Wert, altert die Gesellschaft. China altert besonders schnell, Nigeria bleibt auf lange Sicht jung.",
    wissen:"Eine ältere Gesellschaft braucht mehr Pflege und Medizin und hat weniger Arbeitskräfte. Das drückt auf das Wachstum und belastet Renten und Staatshaushalte.", q:[UN_L, OWID_L("Mittleres Alter", "median-age")]},
  mitteland: {lesen:"Japan ist das älteste große Land der Welt. In Nigeria ist jeder zweite Mensch jünger als etwa 18 Jahre.",
    wissen:"Die Tabelle nennt die Prognose für 2050 und 2100. Südkorea dürfte Japan danach deutlich überholen.", q:[UN_L, OWID_L("Mittleres Alter", "median-age")]},
  geburten: {lesen:"Liegt der Wert lange unter 2,1, schrumpft eine Bevölkerung ohne Zuwanderung. In Deutschland ist das seit Anfang der 1970er-Jahre so.",
    wissen:"Die Rate sinkt fast überall, sobald Bildung und Einkommen steigen. In Indien liegt sie inzwischen ebenfalls unter 2,1.", q:[UN_L, OWID_L("Kinder je Frau", "children-per-woman-un")]},
  vde: {lesen:"Je weiter die beiden Linien auseinanderliegen, desto ungleicher ist das Vermögen verteilt. Beide steigen vor allem mit Immobilien- und Aktienpreisen.",
    wissen:"Ansprüche aus der gesetzlichen Rente zählen nicht als Vermögen. In Deutschland wohnen außerdem viele Menschen zur Miete, das drückt den Wert in der Mitte. Die Werte sind nicht um die Inflation bereinigt.", q:[DWA_L, ["Deutsche Bundesbank: Private Haushalte und ihre Finanzen (PHF)", "https://www.bundesbank.de/de/bundesbank/forschung/private-haushalte-und-ihre-finanzen-phf--604922"]]},
  vschnitt: {lesen:"Der Durchschnitt zeigt, wie viel Vermögen ein Land insgesamt hat. Über einen typischen Haushalt sagt er wenig, dafür ist der Median besser geeignet.",
    wissen:"Haushalte sind je nach Land verschieden groß. Das verzerrt den Vergleich etwas, in Südeuropa leben im Schnitt mehr Menschen zusammen.", q:[DWA_L]},
  vmitte: {lesen:"Deutschland liegt beim Durchschnitt über dem Euro-Raum, in der Mitte aber darunter. Ein wichtiger Grund ist der niedrige Anteil an Wohneigentum.",
    wissen:"In Spanien, Italien und Belgien besitzen deutlich mehr Haushalte ihre Wohnung selbst. Deshalb ist der typische Haushalt dort vermögender.", q:[DWA_L]},
  vwelt: {lesen:"Der Vergleich ist grob, weil die Erhebungen aus verschiedenen Jahren stammen. Das Jahr steht deshalb hinter jedem Land. Ein starker Dollar oder schwacher Yen verschiebt die Werte zusätzlich.",
    wissen:"Die Zahlen beruhen auf Befragungen und liegen deshalb unter denen der EZB im Diagramm daneben, die sehr reiche Haushalte hinzuschätzt. Vergleiche die beiden Diagramme nicht miteinander. Für China und Indien gibt es hier keine Daten.", q:[["OECD: Vermögensverteilung", "https://www.oecd.org/en/data/datasets/income-and-wealth-distribution-database.html"]]},
  top1: {lesen:"Steigt die Linie, konzentriert sich das Vermögen stärker bei wenigen. In den USA und China hat der Anteil seit 1980 deutlich zugenommen.",
    wissen:"Große Vermögen lassen sich nur schätzen, weil es in vielen Ländern keine Vermögensteuer und damit keine Meldungen gibt. Verlass dich eher auf die Richtung als auf die genaue Zahl.", q:[["World Inequality Database", "https://wid.world/"], OWID_L("Vermögensanteil", "wealth-share-richest")]}
});
