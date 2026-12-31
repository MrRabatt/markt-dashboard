"use strict";
// Reiter Wirtschaft sowie Bauen & Immobilien (Marktindikatoren), Handelsstrassen (Handel) und Oelfoerderung (Rohstoffe)
const WLAND = {...LAND, SAU:"Saudi-Arabien", NLD:"Niederlande", SGP:"Singapur", IRL:"Irland", EUU:"EU", IRQ:"Irak", ARE:"VAE", IRN:"Iran", KWT:"Kuwait", KAZ:"Kasachstan", QAT:"Katar", VEN:"Venezuela"};
const PARTNER = {US:"USA", CN:"China", FR:"Frankreich", NL:"Niederlande", PL:"Polen", IT:"Italien", AT:"Österreich", CH:"Schweiz", GB:"Großbritannien", BE:"Belgien",
  CZ:"Tschechien", ES:"Spanien", HU:"Ungarn", TR:"Türkei"};
const LISTE = s => ({r:s.split(" "), names:WLAND});
const W_BIP = LISTE("USA CHN DEU JPN IND GBR FRA ITA RUS CAN BRA ESP KOR MEX AUS TUR IDN NLD SAU CHE POL"), W_HANDEL = LISTE("USA CHN DEU GBR FRA NLD JPN SGP IND KOR ITA CHE ESP CAN MEX POL");
const WB_Q = "Weltbank (World Development Indicators), CC BY 4.0", EIA_Q = "US-Energiebehörde EIA, Short-Term Energy Outlook", COMEXT_Q = "Eigene Berechnung aus der Außenhandelsstatistik von Eurostat (Comext)";
const W_CARDS = [
  ["Bruttoinlandsprodukt", [
    {id:"wachstumq", t:"Wirtschaftswachstum aktuell", u:"%", n:1, m:1, zero:1, sparse:1, r:["us","ea","de","chn"], names:{chn:"China"}, col:{us:"--series", ea:"--ea", de:"--de", chn:"--c4"},
     i:"Veränderung des Bruttoinlandsprodukts gegenüber dem Vorjahresquartal, ohne Preisanstieg und um Saisoneffekte bereinigt. Das ist die gängigste Zahl für die Lage der Konjunktur.", q:"OECD (USA, China), Eurostat (Euro-Raum, Deutschland)"},
    {id:"bipgross", base:"bip", t:"Die größten Wirtschaftsräume", u:"Billionen US-$", n:1, jahr:1, rel:1, r:["USA","EUU","CHN","JPN","IND"], names:WLAND, col:{USA:"--series", EUU:"--ea", CHN:"--c4", JPN:"--de", IND:"--c5"},
     i:"Bruttoinlandsprodukt in jeweiligen Preisen: der Wert aller Waren und Dienstleistungen, die in einem Jahr im Land hergestellt werden.", q:WB_Q},
    {id:"bip", t:"Bruttoinlandsprodukt nach Ländern", u:"Billionen US-$", n:2, jahr:1, rel:1, mitjahr:1, bars:1, ...W_BIP,
     i:"Wirtschaftsleistung der größten Volkswirtschaften und weiterer wichtiger Länder in jeweiligen Preisen.", q:WB_Q},
    {id:"bipregion", t:"Bruttoinlandsprodukt nach Regionen", u:"Billionen US-$", n:1, jahr:1, rel:1, bars:1, r:"EAS NAC ECS LCN MEA SAS SSF".split(" "),
     names:{EAS:"Ostasien & Pazifik", NAC:"Nordamerika", ECS:"Europa & Zentralasien", LCN:"Lateinamerika", MEA:"Nahost & Nordafrika", SAS:"Südasien", SSF:"Afrika südl. der Sahara"},
     i:"Wirtschaftsleistung der sieben Weltregionen, wie die Weltbank sie einteilt. Zusammen ergeben sie die ganze Welt.", q:WB_Q},
    {id:"bipkopf", t:"Bruttoinlandsprodukt je Einwohner", u:"US-$", n:0, jahr:1, rel:1, mitjahr:1, bars:1, ...W_BIP,
     i:"Wirtschaftsleistung geteilt durch die Zahl der Einwohner. Das ist ein einfaches Maß für den Wohlstand.", q:WB_Q},
    {id:"bipplus", t:"Wachstum im letzten Jahr", u:"%", n:1, jahr:1, dif:1, mitjahr:1, bars:1, ...W_BIP,
     i:"Veränderung des Bruttoinlandsprodukts gegenüber dem Vorjahr ohne Preisanstieg.", q:WB_Q}]],
  ["Bruttonationaleinkommen", [
    {id:"bne", t:"Bruttonationaleinkommen nach Ländern", u:"Billionen US-$", n:2, jahr:1, rel:1, mitjahr:1, bars:1, ...W_BIP,
     i:"Das frühere Bruttosozialprodukt, seit 1999 heißt es Bruttonationaleinkommen. Es zählt das Einkommen aller Einwohner eines Landes, auch wenn es im Ausland verdient wird.", q:WB_Q},
    {id:"bneluecke", t:"Nationaleinkommen im Vergleich zum BIP", u:"%", n:1, jahr:1, dif:1, mitjahr:1, bars:1, ...LISTE("IRL DEU JPN FRA CHE GBR USA NLD CHN IND SAU POL AUS MEX BRA"),
     i:"So viel Prozent liegt das Nationaleinkommen über oder unter dem Bruttoinlandsprodukt.", q:"Eigene Berechnung aus Daten der Weltbank, CC BY 4.0"}]],
  ["Außenhandel Deutschland", [
    {id:"aussenhandel", t:"Ausfuhr und Einfuhr", u:"Mrd. € pro Monat", n:1, m:1, rel:1, zero:1, r:["ex","im","saldo"], names:{ex:"Ausfuhr", im:"Einfuhr", saldo:"Überschuss"}, col:{ex:"--series", im:"--ea", saldo:"--de"},
     i:"Wert der Waren, die Deutschland verkauft und einkauft, als Schnitt über drei Monate. Der Überschuss ist der Unterschied zwischen beiden.", q:COMEXT_Q},
    {id:"partnerex", t:"Ausfuhr nach Zielländern", u:"Mrd. €, letzte 12 Monate", n:0, m:1, rel:1, bars:1, r:Object.keys(PARTNER), names:PARTNER,
     i:"Wert der deutschen Warenausfuhren in die wichtigsten Partnerländer, zusammengezählt über die letzten zwölf verfügbaren Monate.", q:COMEXT_Q},
    {id:"partnerim", t:"Einfuhr nach Herkunftsländern", u:"Mrd. €, letzte 12 Monate", n:0, m:1, rel:1, bars:1, r:Object.keys(PARTNER), names:PARTNER,
     i:"Wert der deutschen Wareneinfuhren aus den wichtigsten Partnerländern, zusammengezählt über die letzten zwölf verfügbaren Monate.", q:COMEXT_Q}]],
  ["Außenhandel weltweit", [
    {id:"export", t:"Ausfuhr nach Ländern", u:"Mrd. US-$ pro Jahr", n:0, jahr:1, rel:1, mitjahr:1, bars:1, ...W_HANDEL,
     i:"Wert aller Waren und Dienstleistungen, die ein Land ans Ausland verkauft.", q:WB_Q},
    {id:"import", t:"Einfuhr nach Ländern", u:"Mrd. US-$ pro Jahr", n:0, jahr:1, rel:1, mitjahr:1, bars:1, ...W_HANDEL,
     i:"Wert aller Waren und Dienstleistungen, die ein Land im Ausland einkauft.", q:WB_Q},
    {id:"saldo", t:"Handelsbilanz nach Ländern", u:"Mrd. US-$ pro Jahr", n:0, jahr:1, dif:1, mitjahr:1, bars:1, ...W_HANDEL,
     i:"Ausfuhr minus Einfuhr von Waren und Dienstleistungen. Über null verkauft ein Land mehr, als es einkauft.", q:"Eigene Berechnung aus Daten der Weltbank, CC BY 4.0"}]]
];
const IDX21 = "2021 = 100";
M_CARDS.splice(1, 0, ["Bauen & Immobilien", [
  {id:"baupreise", t:"Baupreise", u:IDX21, n:1, m:1, sparse:1, rel:1, r:["de","ea"],
   i:"Preise, die Baufirmen für den Neubau von Wohngebäuden verlangen, ohne Grundstück. Erscheint vierteljährlich.", q:"Statistisches Bundesamt (Baupreisindex) über Eurostat"},
  {id:"hauspreise", t:"Preise für Häuser und Wohnungen", u:IDX21, n:1, m:1, sparse:1, rel:1, r:["de","ea"],
   i:"Kaufpreise von Wohnungen und Häusern, neu und gebraucht, einschließlich Grundstück. Erscheint vierteljährlich.", q:"Statistisches Bundesamt (Häuserpreisindex) über Eurostat"},
  {id:"mieten", t:"Mieten", u:IDX21, n:1, m:1, rel:1, r:["de","ea"],
   i:"Nettokaltmieten aller Haushalte, also bestehende und neue Verträge zusammen.", q:"Eurostat, Teil des Verbraucherpreisindex (HVPI)"},
  {id:"genehmigung", t:"Baugenehmigungen", u:IDX21, n:1, m:1, rel:1, r:["de","ea"],
   i:"Zahl der genehmigten neuen Wohnungen als Index, um Saisoneffekte bereinigt, Schnitt über drei Monate.", q:"Eurostat"}]]);
H_CARDS.splice(1, 0, ["Handelsstraßen", [
  {id:"schiffe", t:"Schiffe auf wichtigen Handelsstraßen", u:"Handelsschiffe pro Tag", n:0, m:1, rel:1, r:["suez","hormus","kap","panama","mandeb"], names:{suez:"Suezkanal", hormus:"Straße von Hormus", kap:"Kap der Guten Hoffnung", panama:"Panamakanal", mandeb:"Bab al-Mandab"},
   col:{suez:"--series", hormus:"--c5", kap:"--de", panama:"--c4", mandeb:"--ea"},
   i:"Zahl der Fracht- und Tankschiffe, die eine Engstelle im Monatsschnitt pro Tag durchfahren. Gezählt wird über die Funksignale der Schiffe (AIS) per Satellit.", q:"Internationaler Währungsfonds, PortWatch (Daily Chokepoint Transit Calls), zu Monatswerten zusammengefasst"},
  {id:"schiffealle", base:"schiffe", t:"Engstellen im Vergleich", u:"Handelsschiffe pro Tag", n:0, m:1, rel:1, bars:1, r:"taiwan malakka dover gibraltar bosporus kap suez panama mandeb hormus".split(" "),
   names:{taiwan:"Taiwanstraße", malakka:"Straße von Malakka", dover:"Straße von Dover", gibraltar:"Straße von Gibraltar", bosporus:"Bosporus", kap:"Kap der Guten Hoffnung", suez:"Suezkanal", panama:"Panamakanal", mandeb:"Bab al-Mandab", hormus:"Straße von Hormus"},
   i:"Durchschnittliche Zahl der Schiffe pro Tag im jüngsten Monat an zehn wichtigen Engstellen der Schifffahrt.", q:"Internationaler Währungsfonds, PortWatch (Daily Chokepoint Transit Calls), zu Monatswerten zusammengefasst"}]]);
MIX.rohstoffe["Öl & Energie"].unshift(
  {id:"oelwelt", frisch:110, t:"Öl: Angebot und Verbrauch weltweit", u:"Mio. Barrel pro Tag", n:1, m:1, rel:1, r:["angebot","verbrauch"], names:{angebot:"Angebot", verbrauch:"Verbrauch"}, col:{angebot:"--series", verbrauch:"--ea"},
   i:"So viel Öl wird weltweit pro Tag gefördert und verbraucht. Enthalten sind auch Flüssiggase, Biokraftstoffe und Raffineriegewinne.", q:EIA_Q},
  {id:"oelland", frisch:110, t:"Ölfördermenge großer Förderländer", u:"Mio. Barrel Rohöl pro Tag", n:1, m:1, rel:1, r:["usa","sau","rus","irq","irn"], names:{usa:"USA", sau:"Saudi-Arabien", rus:"Russland", irq:"Irak", irn:"Iran"}, col:{usa:"--series", sau:"--de", rus:"--c4", irq:"--ea", irn:"--c5"},
   i:"Tägliche Förderung von Rohöl in fünf wichtigen Förderländern, monatlich.", q:EIA_Q},
  {id:"oelbars", frisch:110, t:"Ölfördermenge nach Ländern", u:"Mio. Barrel pro Tag, mit Flüssiggasen", n:1, m:1, rel:1, bars:1, ...LISTE("USA SAU RUS CAN CHN BRA IRQ ARE IRN KWT KAZ NOR MEX NGA QAT VEN"),
   i:"Tägliche Förderung von Rohöl und anderen flüssigen Brennstoffen im jüngsten Monat.", q:EIA_Q});

const WB_L = (n, c) => ["Weltbank: " + n, "https://data.worldbank.org/indicator/" + c], DEST = (n, p) => ["Statistisches Bundesamt: " + n, "https://www.destatis.de/DE/Themen/" + p + "/_inhalt.html"];
const EIA_L = ["EIA: Short-Term Energy Outlook", "https://www.eia.gov/outlooks/steo/"], PORT_L = ["IWF PortWatch", "https://portwatch.imf.org/"], BAU_L = DEST("Bau- und Immobilienpreise", "Wirtschaft/Preise/Baupreise-Immobilienpreisindex");
Object.assign(INFO, {
  wachstumq: {lesen:"Unter null schrumpft die Wirtschaft gegenüber dem Vorjahr. Zwei Quartale in Folge mit einem Minus gegenüber dem Vorquartal gelten als Faustregel für eine Rezession.",
    wissen:"Die erste Schätzung erscheint rund einen Monat nach Quartalsende und wird später oft geändert. Die Medien nennen häufig die Veränderung zum Vorquartal, sie fällt kleiner aus.", q:[["Eurostat: BIP-Quartalszahlen", ESTAT + "namq_10_gdp/default/table?lang=de"], ["OECD: Data Explorer", "https://data-explorer.oecd.org/"], DEST("Bruttoinlandsprodukt", "Wirtschaft/Volkswirtschaftliche-Gesamtrechnungen-Inlandsprodukt")]},
  bipgross: {lesen:"Steile Linien zeigen, wohin sich das Gewicht der Weltwirtschaft verschiebt. China hat Japan 2010 überholt und liegt heute knapp hinter der EU.",
    wissen:"Umgerechnet wird mit dem Wechselkurs. Ein starker Dollar lässt andere Länder kleiner aussehen, ohne dass sie weniger herstellen. Deshalb schwanken EU und Japan so stark.", q:[WB_L("Bruttoinlandsprodukt", "NY.GDP.MKTP.CD")]},
  bip: {lesen:"Die Tabelle zeigt auch den ersten Wert von 1990 und den durchschnittlichen Anstieg pro Jahr. Darin steckt neben echtem Wachstum auch die Inflation.",
    wissen:"In Kaufkraft gerechnet liegt China vor den USA, weil Waren und Dienstleistungen dort billiger sind. Für Handel und Finanzmärkte zählt aber der Wert in Dollar.", q:[WB_L("Bruttoinlandsprodukt", "NY.GDP.MKTP.CD"), DEST("Bruttoinlandsprodukt", "Wirtschaft/Volkswirtschaftliche-Gesamtrechnungen-Inlandsprodukt")]},
  bipregion: {lesen:"Ostasien, Nordamerika und Europa erwirtschaften zusammen den weitaus größten Teil der Weltleistung.",
    wissen:"Die Weltbank zählt die Türkei, Russland und Zentralasien zu Europa, Mexiko zu Lateinamerika sowie Afghanistan und Pakistan zur Region Nahost und Nordafrika.", q:[WB_L("Bruttoinlandsprodukt", "NY.GDP.MKTP.CD")]},
  bipkopf: {lesen:"Der Wert zeigt, wie leistungsfähig eine Wirtschaft im Verhältnis zu ihrer Größe ist. Über die Verteilung im Land sagt er nichts.",
    wissen:"Kleine Länder mit vielen Konzernzentralen wie die Schweiz liegen besonders weit vorn. Preise unterscheiden sich stark, deshalb ist der Abstand beim Lebensstandard kleiner als hier.", q:[WB_L("BIP je Einwohner", "NY.GDP.PCAP.CD")]},
  bipplus: {lesen:"Schwellenländer wachsen meist schneller, weil sie aufholen. In reichen Ländern gelten 1 bis 2 % als normal.",
    wissen:"Hohes Wachstum bedeutet nicht automatisch hohe Aktiengewinne. Entscheidend ist, was die Börse schon erwartet hat.", q:[WB_L("BIP-Wachstum", "NY.GDP.MKTP.KD.ZG")]},
  bne: {lesen:"Für die meisten großen Länder ist der Wert fast so hoch wie das Bruttoinlandsprodukt. Interessant sind die Abweichungen, sie stehen im Diagramm daneben.",
    wissen:"Beispiel: Wohnt jemand in Deutschland und arbeitet in der Schweiz, zählt sein Lohn zum deutschen Nationaleinkommen, aber zum Schweizer Bruttoinlandsprodukt.", q:[WB_L("Bruttonationaleinkommen", "NY.GNP.MKTP.CD"), DEST("Volkswirtschaftliche Gesamtrechnungen", "Wirtschaft/Volkswirtschaftliche-Gesamtrechnungen-Inlandsprodukt")]},
  bneluecke: {lesen:"Über null: Das Land verdient mehr im Ausland, als Ausländer im Inland verdienen. Japan und Deutschland profitieren von großem Auslandsvermögen.",
    wissen:"Irland liegt weit unter null, weil dort viele US-Konzerne ihre Gewinne ausweisen, die am Ende nicht den Iren gehören. Das irische Bruttoinlandsprodukt überzeichnet den Wohlstand deshalb stark.", q:[WB_L("Bruttonationaleinkommen", "NY.GNP.MKTP.CD")]},
  aussenhandel: {lesen:"Fällt die Ausfuhr, trifft das die deutsche Industrie direkt. Eine fallende Einfuhr kann ein Zeichen für schwache Nachfrage im Inland sein oder einfach an billigerer Energie liegen.",
    wissen:"Die Werte sind nicht um Preise bereinigt. Eurostat grenzt den Handel etwas anders ab als das Statistische Bundesamt, deshalb weichen die Zahlen leicht von den deutschen Pressemeldungen ab.", q:[DEST("Außenhandel", "Wirtschaft/Aussenhandel"), ["Eurostat: Außenhandel mit Waren", "https://ec.europa.eu/eurostat/web/international-trade-in-goods/database"]]},
  partnerex: {lesen:"Die Tabelle zeigt, wie stark der Handel mit jedem Land seit 2014 gewachsen ist. So siehst du, wie abhängig Deutschland von einzelnen Märkten wie den USA ist.",
    wissen:"Mehr als die Hälfte der deutschen Ausfuhren geht in andere EU-Länder. Für EU-Länder liegen die Zahlen oft einen Monat später vor als für andere.", q:[DEST("Außenhandel", "Wirtschaft/Aussenhandel")]},
  partnerim: {lesen:"Hohe Werte zeigen, von wem Deutschland beim Einkauf abhängt. Bei China sind das vor allem Elektronik, Maschinen und Vorprodukte.",
    wissen:"Die Niederlande stehen so weit oben, weil viele Waren über den Hafen Rotterdam kommen. Eurostat zählt bei EU-Ländern das Versandland, nicht das Ursprungsland.", q:[DEST("Außenhandel", "Wirtschaft/Aussenhandel")]},
  export: {lesen:"China, die USA und Deutschland sind die größten Verkäufer der Welt. Bei Deutschland ist der Anteil an der eigenen Wirtschaftsleistung mit rund 40 % besonders hoch.",
    wissen:"Singapur und die Niederlande wirken größer, als sie sind, weil sie viele Waren nur weiterleiten.", q:[WB_L("Ausfuhr", "NE.EXP.GNFS.CD")]},
  import: {lesen:"Die USA sind mit Abstand der größte Käufer. Deshalb wirken US-Zölle auf die ganze Welt.",
    wissen:"Steht hinter einem Land ein früheres Jahr, liegen neuere Zahlen noch nicht vor.", q:[WB_L("Einfuhr", "NE.IMP.GNFS.CD")]},
  saldo: {lesen:"Große Überschüsse wie in China sorgen für politischen Druck und sind ein häufiger Anlass für Zölle. Ein Defizit ist nicht automatisch schlecht, es kann auch starke Nachfrage zeigen.",
    wissen:"Enthalten sind auch Dienstleistungen wie Reisen, Software und Lizenzen. Dort haben die USA einen Überschuss, bei Waren ist ihr Defizit noch größer.", q:[WB_L("Handelsbilanz", "NE.RSB.GNFS.CD")]},
  baupreise: {lesen:"Steigen die Baupreise schneller als die Hauspreise, lohnt sich Neubau immer weniger. Dann wird weniger gebaut und der Bestand knapper. Vergleiche deshalb mit dem Diagramm daneben.",
    wissen:"In den Preisen stecken Material, Löhne und der Gewinn der Baufirmen. Der Index zeigt die Entwicklung, keinen Preis je Quadratmeter. Das Statistische Bundesamt meldet dieselbe Reihe viermal im Jahr.", q:[BAU_L, ["Eurostat: Baupreise", ESTAT + "sts_copi_q/default/table?lang=de"]]},
  hauspreise: {lesen:"Hauspreise reagieren mit etwa einem halben bis ganzen Jahr Abstand auf die Bauzinsen. In Deutschland fielen sie nach dem Zinsanstieg 2022 deutlich.",
    wissen:"Der Durchschnitt verdeckt große Unterschiede zwischen Stadt und Land. Das Statistische Bundesamt veröffentlicht neue Quartale einige Tage bis Wochen früher als Eurostat, hier erscheinen sie entsprechend später.", q:[BAU_L, ["Eurostat: Häuserpreisindex", ESTAT + "prc_hpi_q/default/table?lang=de"]]},
  mieten: {lesen:"Der Index steigt gleichmäßig, weil bestehende Verträge überwiegen. Neue Mieten in Großstädten steigen meist deutlich schneller.",
    wissen:"Steigen Mieten langsamer als Kaufpreise, sinkt die Mietrendite für Vermieter. Das Verhältnis von Kaufpreis zu Jahresmiete ist eine gängige Prüfgröße vor einem Kauf.", q:[["Eurostat: Verbraucherpreise", ESTAT + "prc_hicp_minr/default/table?lang=de"]]},
  genehmigung: {lesen:"Genehmigungen laufen dem Bau um ein bis zwei Jahre voraus. Fallen sie stark, fehlen später Wohnungen. Hohe Zinsen und hohe Baupreise drücken die Zahl.",
    wissen:"Nicht jede genehmigte Wohnung wird auch gebaut. Zwischen Genehmigung und Fertigstellung liegen im Schnitt rund zwei Jahre.", q:[DEST("Baugenehmigungen", "Branchen-Unternehmen/Bauen"), ["Eurostat: Baugenehmigungen", ESTAT + "sts_cobp_m/default/table?lang=de"]]},
  schiffe: {lesen:"Seit Ende 2023 meiden viele Reedereien wegen der Angriffe im Roten Meer den Suezkanal und fahren um Afrika herum. Seit Beginn des Krieges am Persischen Golf Ende Februar 2026 ist die Straße von Hormus weitgehend gesperrt. Umwege verteuern Fracht und Öl. Bab al-Mandab ist die südliche Einfahrt ins Rote Meer.",
    wissen:"In Krisengebieten schalten Schiffe ihre Sender ab, außerdem wird GPS gestört. In der Straße von Hormus fahren deshalb mehr Schiffe durch, als hier gezählt werden. Verlässlich ist dort nur die Richtung.", q:[PORT_L, ["Internationale Energieagentur: Engstellen im Nahen Osten", "https://www.iea.org/data-and-statistics/data-tools/middle-east-maritime-chokepoints-shipping-monitor"]]},
  schiffealle: {lesen:"Die Tabelle zeigt den ersten Wert von 2019 und die durchschnittliche Veränderung pro Jahr. Die Taiwanstraße und die Straße von Malakka sind die Lebensadern des Handels mit Asien.",
    wissen:"Gezählt werden Containerschiffe, Tanker, Massengutfrachter, Stückgut- und Autofrachter. Fähren und kleine Schiffe fehlen. Der laufende Monat erscheint ab 20 Tagen und kann sich noch ändern.", q:[PORT_L]},
  oelwelt: {lesen:"Liegt das Angebot über dem Verbrauch, füllen sich die Lager und der Ölpreis gerät unter Druck. Liegt es darunter, werden Lager geleert und der Preis steigt meist.",
    wissen:"2026 brach das Angebot ein, weil wegen des Krieges am Persischen Golf große Mengen nicht verschifft werden konnten. Die letzten drei bis vier Monate sind Schätzungen der EIA. Ein Barrel sind rund 159 Liter.", q:[EIA_L]},
  oelland: {lesen:"Die USA fördern heute mehr Rohöl als jedes andere Land. Saudi-Arabien steuert seine Menge bewusst, um den Preis zu beeinflussen. Plötzliche Einbrüche deuten auf Krieg, Sanktionen oder Ausfälle hin.",
    wissen:"Vor allem für Iran und Russland sind die Zahlen Schätzungen, weil diese Länder kaum noch amtliche Daten liefern. Die letzten drei bis vier Monate sind für alle Länder vorläufig.", q:[EIA_L]},
  oelbars: {lesen:"Die Tabelle nennt auch den ersten Wert von 1997. So siehst du, wer an Gewicht gewonnen hat, etwa die USA und Brasilien, und wer verloren hat, etwa Norwegen, Mexiko und Venezuela.",
    wissen:"Gezählt sind neben Rohöl auch Flüssiggase, Biokraftstoffe und Raffineriegewinne. Deshalb liegen die Werte höher als bei der reinen Rohölförderung im Diagramm daneben.", q:[EIA_L]}
});
