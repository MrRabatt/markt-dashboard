"use strict";
// Reiter Marktindikatoren: ein Diagramm je Thema, die Maerkte als Linien im Vergleich
const MAKRO = {data:null, generated:0, range:3652, jrange:99999, wrange:99999};
const M_RANGES = [["1J",365],["2J",730],["5J",1826],["10J",3652],["20J",7305],["Max",99999]];
const J_RANGES = [["10J",3652],["30J",10957],["50J",18262],["Max",99999]];     // Demografie: Jahreswerte
const W_RANGES = [["5J",1826],["10J",3652],["20J",7305],["Max",99999]];
const M_ZEIT = {demografie:["jrange", J_RANGES], wirtschaft:["wrange", W_RANGES]};
const mZeit = () => M_ZEIT[S.tab] || ["range", M_RANGES];
const mRanges = () => mZeit()[1];
const mRange = () => MAKRO[mZeit()[0]];
const REGION = {
  us:{name:"USA", color:"--series"}, ea:{name:"Euro-Raum", color:"--ea"},
  de:{name:"Deutschland", color:"--de"}, fx:{name:"Euro", color:"--series"},
  fi:{name:"Frühindikator", color:"--de", dash:1},
  fr:{name:"Frankreich", color:"--c4"}, es:{name:"Spanien", color:"--c4"}, it:{name:"Italien", color:"--c5"},
  welt:{name:"Weltmarkt", color:"--series"},
  palm:{name:"Palmöl", color:"--ea"}, soja:{name:"Sojaöl", color:"--c4"}, raps:{name:"Rapsöl", color:"--series"}, sonne:{name:"Sonnenblumenöl", color:"--de"},
  land:{name:"Landverkehr", color:"--series"}, see:{name:"Schifffahrt", color:"--ea"}, luft:{name:"Luftfahrt", color:"--c4"}, lager:{name:"Lagerei", color:"--de"}
};
// id, Titel, Einheit, Nachkommastellen, Takt (d = taeglich, m = monatlich), Maerkte, Lesehilfe, Quelle
const M_CARDS = [
  ["Zinsen", [
    {id:"leitzins", t:"Leitzinsen", u:"%", n:2, step:1, r:["us","ea"],
     i:"Zu diesen Sätzen steuern die Notenbanken das Zinsniveau. USA: obere Grenze der Fed-Zielspanne. Euro-Raum: Einlagesatz der EZB, er gilt auch für Deutschland. Sinkende Leitzinsen stützen Aktien meist, steigende belasten sie.",
     q:"New York Fed, EZB"},
    {id:"rendite", t:"Staatsanleihen, 10 Jahre", u:"%", n:2, r:["us","de"],
     i:"Rendite zehnjähriger Staatsanleihen. Sie ist der Maßstab für Bauzinsen und die sichere Alternative zu Aktien: Je höher sie steht, desto mehr müssen Aktien bieten.",
     q:"Yahoo Finance, Deutsche Bundesbank"},
    {id:"kurve", t:"Zinskurve", u:"Pp.", n:2, zero:1, r:["us","de"], names:{us:"USA (10 J. minus 3 M.)", de:"Deutschland (10 J. minus 2 J.)"},
     i:"Abstand zwischen langen und kurzen Zinsen in Prozentpunkten. Liegt er unter null, ist die Zinskurve invers. In den USA ging das vielen Rezessionen voraus, der zeitliche Abstand schwankte aber stark. USA und Deutschland nutzen verschiedene kurze Laufzeiten und sind deshalb nur in der Richtung vergleichbar.",
     q:"Yahoo Finance, Deutsche Bundesbank"},
    {id:"bau", t:"Bauzinsen", u:"%", n:2, m:1, r:["us","ea","de","fi"], src:{fi:"rendite.de"}, names:{fi:"Frühindikator"},
     i:"Durchschnitt der neu abgeschlossenen Wohnungsbaukredite. Deutschland und Euro-Raum: über 10 Jahre Zinsbindung, erscheint etwa zwei Monate später. USA: 30 Jahre fest, wöchentlich. Gestrichelt: Rendite der zehnjährigen Bundesanleihe als Frühindikator für Deutschland.",
     q:"EZB, Freddie Mac, Deutsche Bundesbank"},
    {id:"tagesgeld", t:"Tagesgeld", u:"%", n:2, m:1, r:["ea","de"],
     i:"Durchschnittszins auf täglich verfügbare Guthaben von Privatkunden. Auch Girokonten zählen mit, deshalb liegen die Werte deutlich unter guten Tagesgeldangeboten.",
     q:"EZB"},
    {id:"festgeld", t:"Festgeld bis 1 Jahr", u:"%", n:2, m:1, r:["ea","de"],
     i:"Durchschnittszins auf neues Festgeld von Privatkunden mit bis zu einem Jahr Laufzeit.",
     q:"EZB"}]],
  ["Inflation & Konjunktur", [
    {id:"inflation", t:"Inflation", u:"%", n:1, m:1, zero:1, r:["us","ea","de"],
     i:"Verbraucherpreise gegenüber dem Vorjahresmonat. Fed und EZB streben 2 % an. Deutschland und Euro-Raum nach europäischer Methode (HVPI), die Zahl des Statistischen Bundesamts kann leicht abweichen.",
     q:"OECD, Eurostat"},
    {id:"ifo", t:"ifo-Geschäftsklima", u:"2015 = 100", n:1, m:1, r:["de"],
     i:"Monatliche Umfrage unter rund 9.000 deutschen Unternehmen. Drei Veränderungen in dieselbe Richtung gelten als Zeichen für eine Wende der Konjunktur.",
     q:"ifo Institut"},
    {id:"esi", t:"Wirtschaftsklima", u:"100 = langfristiger Schnitt", n:1, m:1, r:["ea","de"],
     i:"Monatliche Umfrage der EU-Kommission bei Industrie, Dienstleistern, Handel, Bau und Verbrauchern. Über 100 ist die Stimmung besser als im langfristigen Schnitt.",
     q:"EU-Kommission über Eurostat"},
    {id:"industrie", t:"Geschäftsklima Industrie", u:"100 = langfristiger Schnitt", n:1, m:1, r:["us","ea","de"],
     i:"Stimmung der Industrie, von der OECD für alle Länder gleich berechnet. Das ist der Ersatz für den Einkaufsmanagerindex (PMI), dessen Zahlenreihen kostenpflichtig sind. Über 100 ist die Stimmung besser als im langfristigen Schnitt.",
     q:"OECD"},
    {id:"verbraucher", t:"Verbrauchervertrauen", u:"100 = langfristiger Schnitt", n:1, m:1, r:["us","ea","de"],
     i:"Stimmung der Verbraucher, von der OECD für alle Länder gleich berechnet. Das ist der Ersatz für das GfK-Konsumklima.",
     q:"OECD"},
    {id:"arbeitslos", t:"Arbeitslosenquote", u:"%", n:1, m:1, r:["us","ea","de"],
     i:"International vergleichbare Quote. Für Deutschland liegt sie deutlich unter der Zahl der Bundesagentur für Arbeit, weil anders gezählt wird. Ein schneller Anstieg ist ein Warnzeichen.",
     q:"OECD, Eurostat"}]],
  ["Stimmung & Schwankung", [
    {id:"feargreed", live:"https://edition.cnn.com/markets/fear-and-greed", t:"Fear & Greed", u:"0 bis 100", n:0, r:["us"], bands:[[25,"Extreme Angst"],[45,"Angst"],[55,"Neutral"],[75,"Gier"],[101,"Extreme Gier"]],
     i:"Stimmungsindex von CNN für den US-Aktienmarkt aus sieben Teilwerten. Extreme Angst sehen manche Anleger als Kaufgelegenheit, extreme Gier als Warnung.",
     q:"CNN, wird beim Öffnen direkt von dort geladen"},
    {id:"vix", t:"VIX", u:"Punkte", n:1, r:["us"],
     i:"Erwartete Schwankung des S&P 500 in den nächsten 30 Tagen, abgeleitet aus Optionspreisen. Werte unter 15 gelten als ruhig, über 30 als angespannt.",
     q:"Cboe über Yahoo Finance"},
    {id:"schwankung", t:"Schwankung der Aktienmärkte", u:"% pro Jahr", n:1, r:["us","ea","de"], names:{us:"S&P 500", ea:"EuroStoxx 50", de:"DAX"},
     i:"Tatsächliche Schwankung der letzten 30 Handelstage, aufs Jahr hochgerechnet. Sie blickt zurück, der VIX nach vorn. VDAX und VSTOXX sind nicht frei verfügbar, deshalb ist dieser Wert selbst berechnet.",
     q:"Eigene Berechnung aus Kursen von Yahoo Finance"}]],
  ["Bewertung & Preise", [
    {id:"buffett", t:"Buffett-Indikator", u:"% des BIP", n:0, r:["us","ea","de"],
     i:"Börsenwert aller Aktien im Verhältnis zur Wirtschaftsleistung. Vergleiche jeden Markt nur mit seiner eigenen Vergangenheit: In Deutschland sind weniger Firmen an der Börse, und große Konzerne verdienen viel im Ausland. USA: Näherung über den Wilshire 5000.",
     q:"EZB, Eurostat, BEA über DBnomics, Yahoo Finance"},
    {id:"shiller", t:"Shiller-KGV (S&P 500)", u:"", n:1, m:1, r:["us"],
     i:"Kurs im Verhältnis zum durchschnittlichen inflationsbereinigten Gewinn der letzten zehn Jahre. Hohe Werte gingen oft mit schwächeren Erträgen in den folgenden zehn Jahren einher, für den richtigen Zeitpunkt taugt der Wert nicht. Die letzten Monate sind Schätzungen.",
     q:"Robert Shiller über DataHub"},
    {id:"bigmac", t:"Big-Mac-Index", u:"%", n:1, zero:1, r:["fx"], names:{fx:"Euro gegenüber Dollar"},
     i:"Vergleicht den Preis eines Big Mac im Euro-Raum und in den USA. Über null ist der Euro nach diesem Maß zu teuer, darunter zu billig. Erscheint ein- bis zweimal im Jahr.",
     q:"The Economist"},
    {id:"bigmacpreis", max:1, luecke:1100, t:"Big-Mac-Preis", u:"Landeswährung", n:2, rel:1, r:["us","ea","de"], cur:{us:"$", ea:"€", de:"€"},
     i:"So viel kostet ein Big Mac im Laden, in den USA in Dollar, im Euro-Raum und in Deutschland in Euro. Gestrichelt: dazwischen gibt es keine Werte. Erscheint ein- bis zweimal im Jahr.",
     q:"The Economist"}]]
];

const mName = (c,r) => (c.names && c.names[r]) || REGION[r].name;
const mUnit = c => c.u === "%" ? "\u00a0%" : c.u === "Pp." ? "\u00a0Pp." : "";
const mFmt = (c,v,r) => nf(v, c.n) + (c.cur ? "\u00a0" + c.cur[r] : mUnit(c));
const mCol = (c,r) => c.col ? c.col[r] : REGION[r].color;
const mDate = (c,e,r) => (c.bars && !c.m) || c.jahr ? String(new Date(e*86400000).getUTCFullYear()) : c.m && (c.monat || !(c.src && c.src[r])) ? new Date(e*86400000).toLocaleDateString("de-DE",{month:"short",year:"numeric"}) : dstr(e);
const mBand = (c,v) => c.bands ? c.bands.find(b => v < b[0])[1] : "";

// CNN lehnt Abrufe von GitHub ab, erlaubt sie aber im Browser: deshalb laedt die Seite selbst
let mFear = null, mFearAt = 0;
async function mLoadFear(){
  if (Date.now() - mFearAt < 15*60000) return;
  mFearAt = Date.now();
  try {
    const r = await fetch("https://production.dataviz.cnn.io/index/fearandgreed/graphdata/2021-01-01");
    if (!r.ok) throw new Error("CNN " + r.status);
    const days = new Map((await r.json()).fear_and_greed_historical.data.map(p => [Math.floor(p.x/86400000), p.y]));
    mFear = [...days].sort((a,b) => a[0]-b[0]).map(([e,v]) => ({e,v}));
    if (MAKRO.data) MAKRO.data["feargreed.us"] = mFear;
    if (S.tab === "indikatoren" && veil.hidden) render();
  } catch (e) { console.warn(e); mFearAt = Date.now() - 13*60000; }
}
function mLoad(j){
  MAKRO.generated = j.generated; MAKRO.data = mFear ? {"feargreed.us": mFear} : {};
  for (const [id,s] of Object.entries(j.series)) MAKRO.data[id] = s.o.map((o,i) => ({e:s.t0+o, v:s.c[i]}));
}
// Jahresreihen mit Prognose: p endet mit dem laufenden Jahr, all reicht bis 2100
const J_HEUTE = Date.UTC(new Date().getFullYear(), 11, 31)/86400000;
const J_GEZAEHLT = Date.UTC(2023, 11, 31)/86400000;      // letzte UN-Schaetzung, danach Prognose
const mSeries = c => c.r.map(r => {
  const all = MAKRO.data[c.src && c.src[r] || (c.base || c.id)+"."+r];
  return {r, name:mName(c,r), all, p: all && c.prog ? all.filter(x => x.e <= J_HEUTE) : all};
}).filter(s => s.p && s.p.length);
function mAt(p, e){                      // letzter bekannter Wert zum Tag e
  let a = 0, b = p.length-1;
  if (e < p[0].e) return null;
  while (a < b){ const m = (a+b+1) >> 1; if (p[m].e <= e) a = m; else b = m-1; }
  return p[a].v;
}
// Gemeinsames Zeitraster, damit Reihen mit verschiedenem Takt in ein Diagramm passen
function mGrid(c, list, days){
  if (c.jahr){                           // ein Punkt je Jahr, mit Prognose ebenso weit nach vorn wie zurueck
    const last = c.prog ? J_HEUTE : Math.max(...list.map(s => s.p[s.p.length-1].e)), g = new Set();
    list.forEach(s => (c.prog ? s.all : s.p).forEach(q => { if (q.e >= last-days-1 && q.e <= last+days+1) g.add(q.e); }));
    return [...g].sort((a,b) => a-b);
  }
  const end = Math.max(...list.map(s => s.p[s.p.length-1].e));
  const from = Math.max(end-days, Math.min(...list.map(s => s.p[0].e))), g = [];
  if (!c.m && days <= 1826) for (let e = end; e >= from; e -= days <= 730 ? 1 : 7) g.unshift(e);
  else {
    const d = new Date(end*86400000); let y = d.getUTCFullYear(), m = d.getUTCMonth();
    g.push(end);
    for (;;){ const e = Date.UTC(y,m,1)/86400000 - 1; if (e < from) break; if (e !== g[0]) g.unshift(e); if (--m < 0){ m = 11; y--; } }
  }
  return g;
}
function mChart(cv, c, days, big){
  const list = mSeries(c), g = mGrid(c, list, days);
  const ein = s => { const v = new Map(s.all.map(q => [q.e, q.v])); return g.map(e => v.has(e) ? v.get(e) : null); };
  const heute = g.findIndex(e => e >= J_GEZAEHLT);
  // zwischen weit entfernten Werten steht nichts, die Linie ist dort gestrichelt
  const leer = (s,e) => { if (!c.luecke) return false; const n = s.p.findIndex(q => q.e > e); return n > 0 && s.p[n].e - s.p[n-1].e > c.luecke && e > s.p[n-1].e + 31; };
  const pts = s => { if (c.jahr) return ein(s); const last = s.p[s.p.length-1].e; return g.map((e,i) => c.sparse && i && i < g.length-1 && mAt(s.p,e) === mAt(s.p,g[i-1]) && !s.p.some(q => q.e > g[i-1] && q.e <= e) ? null : leer(s,e) || e > last+31 || (e > last && !c.step) ? null : mAt(s.p,e)); };
  const ds = list.map(s => ({label:s.name, r:s.r, data:pts(s), borderColor:css(mCol(c,s.r)), borderWidth:2, borderDash:!c.col && REGION[s.r].dash ? [5,4] : [],
    segment:c.prog ? {borderDash:x => heute >= 0 && x.p0DataIndex >= heute ? [4,4] : undefined} : c.luecke ? {borderDash:x => x.p0.skip || x.p1.skip ? [2,5] : undefined} : undefined,
    stepped:c.step ? "before" : false, pointRadius:0, pointHoverRadius:4, pointHoverBackgroundColor:css(mCol(c,s.r)),
    pointHoverBorderColor:css("--surface"), pointHoverBorderWidth:2, tension:0, spanGaps:true}));
  return new Chart(cv, {type:"line", data:{labels:g, datasets:ds},
    options:{responsive:true, maintainAspectRatio:false, animation:false, interaction:{mode:"index", intersect:false},
      plugins:{legend:{display:false}, tooltip:{backgroundColor:css("--ink"), titleColor:css("--surface"),
        bodyColor:css("--surface"), padding:9, boxWidth:8, boxHeight:8,
        callbacks:{title:t => mDate(c,+t[0].label) + (c.prog && +t[0].label > J_GEZAEHLT ? " (Prognose)" : ""), label:t => t.dataset.label + ": " + mFmt(c,t.parsed.y,t.dataset.r)}}},
      scales:{
        x:{display:true, grid:{display:false}, border:{color:css("--axis")},
           ticks:{color:css("--muted"), font:{size:big?11:10}, maxTicksLimit:c.jahr?200:big?8:4, maxRotation:0, autoSkip:!c.jahr,
             callback(v,i){ if (c.jahr){ const y = mDate(c, g[i]), n = g.length, s = n > 100 ? 25 : n > 40 ? 10 : n > 22 ? 5 : 2; return y % (big ? s : s === 2 ? 5 : s*2) ? null : y; } const d = new Date(this.chart.data.labels[i]*86400000);
               return days <= 730 ? d.toLocaleDateString("de-DE",{month:"short",year:"2-digit"}) : d.getUTCFullYear(); }}},
        y:{position:"right", border:{display:false},
           grid:{color:x => c.zero && x.tick.value === 0 ? css("--muted") : css("--grid"), drawTicks:false},
           ticks:{color:css("--muted"), font:{size:big?11:10}, maxTicksLimit:big?8:6,
             callback:v => v.toLocaleString("de-DE",{maximumFractionDigits:2})}}}}});
}
// Laendervergleich als Balken, Deutschland hervorgehoben
const mVerschieden = c => c.mitjahr && new Set(mSeries(c).map(s => s.p[s.p.length-1].e)).size > 1;       // Laender mit verschiedenen Jahren
function mBars(cv, c, big){
  const l = mRows(c).sort((a,b) => b.last.v - a.last.v), own = x => /^DE/.test(x.r);
  const sy = l.map(x => symLand(c, x.r)), symB = sy.every(Boolean) ? Math.max(...sy.map(symBreite)) + 5 : 0;      // Flaggen nur, wenn jede Zeile eine hat
  const jahr = x => mVerschieden(c) ? ` (${mDate(c,x.last.e)})` : "";
  return new Chart(cv, {type:"bar", data:{labels:l.map(x => x.name + jahr(x)), datasets:[{data:l.map(x => x.last.v),
      backgroundColor:l.map(x => css(own(x) ? "--series" : "--bar")), borderRadius:4, borderSkipped:false, barThickness:big ? 16 : 11}]},
    plugins:[{id:"werte", afterDatasetsDraw(ch){
      const g = ch.ctx; g.save(); g.font = (big ? 12 : 10.5) + "px system-ui,sans-serif"; g.fillStyle = css("--ink2"); g.textBaseline = "middle";
      ch.getDatasetMeta(0).data.forEach((b,i) => g.fillText(nf(l[i].last.v, c.n), Math.max(b.x, b.base) + 5, b.y));
      if (symB) ch.getDatasetMeta(0).data.forEach((b,i) => symZeichnen(g, sy[i], ch.scales.y.right - symB + 1, b.y)); g.restore(); }}],
    options:{indexAxis:"y", responsive:true, maintainAspectRatio:false, animation:false, layout:{padding:{right:46}},
      plugins:{legend:{display:false}, tooltip:{displayColors:false, backgroundColor:css("--ink"), titleColor:css("--surface"), bodyColor:css("--surface"),
        callbacks:{label:t => mFmt(c,t.parsed.x) + " " + c.u + ", " + mDate(c,l[t.dataIndex].last.e)}}},
      scales:{x:{display:false, beginAtZero:true}, y:{grid:{display:false}, border:{display:false},
        ticks:{autoSkip:false, color:css("--ink2"), font:{size:big ? 12 : 11}, padding:3 + symB}}}}});
}
function mRows(c){
  return mSeries(c).map(s => {
    const l = s.p[s.p.length-1], y = mAt(s.p, l.e-365);
    return {...s, last:l, prev:y, d: y == null ? null : c.rel ? (l.v/y-1)*100 : l.v-y};
  });
}
const mTitel = c => symHtml(symKarte(c)) + c.t;
const mLand = (c,r) => symHtml(symLand(c,r));
const mSwatch = (c,r) => `<i class="swatch${!c.col && REGION[r].dash ? " dash" : ""}" style="--c:var(${mCol(c,r)})"></i>`;
const mSign = (v,n) => { const w = Number(v.toFixed(n)); return (w > 0 ? "+" : "") + nf(w || 0, n); };       // kein "-0,0"
const mDelta = (c,x) => x.d == null ? "" : mSign(x.d, c.rel ? 1 : c.n) + (c.rel ? "\u00a0%" : "") + (c.u === "%" || c.u === "Pp." ? "\u00a0Pp." : "");

const M_TABS = {indikatoren:() => M_CARDS, handel:() => H_CARDS, demografie:() => D_CARDS, wirtschaft:() => W_CARDS};
const isMakro = () => S.tab in M_TABS;
function mCard(c, days){
  if (c.max) days = 99999;               // lange Reihen mit wenigen Werten immer ganz zeigen
  if (!mSeries(c).length){
    const el = document.createElement("div"); el.className = "card off";
    el.innerHTML = `<h3>${mTitel(c)}</h3><div class="sub">Wird geladen. Falls nichts erscheint: <a href="${c.live}" target="_blank" rel="noopener">bei CNN ansehen</a></div>`;
    return el;
  }
  const el = document.createElement("button"); el.className = "card"; el.type = "button";
  el.setAttribute("aria-label", c.t + " vergrößern");
  el.addEventListener("click", () => mDetail(c, days));
  const alt = c.frisch && Date.now()/86400000 - Math.max(...mSeries(c).map(s => s.p[s.p.length-1].e)) > c.frisch;      // Quelle liefert nichts Neues
  const tag = (c.approx ? ' <span class="tag">Näherung</span>' : "") + (alt ? ' <span class="tag stale">veralteter Stand</span>' : "");
  if (c.bars){
    const n = mSeries(c).length;
    el.innerHTML = `<span class="zoom">⤢</span><h3>${mTitel(c)}${tag}</h3><div class="sub">${c.u} · ${mVerschieden(c) ? "neuester verfügbarer Stand" : mDate(c, Math.max(...mSeries(c).map(s => s.p[s.p.length-1].e)))}</div>
      <div class="ch" style="height:${n*19+14}px"><canvas></canvas></div>`;
    requestAnimationFrame(() => { if (el.isConnected) cards.push(mBars(el.querySelector("canvas"), c, false)); });
    return el;
  }
  el.innerHTML = `<span class="zoom">⤢</span><h3>${mTitel(c)}${tag}</h3><div class="sub">${c.u ? c.u + " · " : ""}Veränderung zum Vorjahr</div>
    <div class="mrows">${mRows(c).map(x => `<div class="mrow">${mSwatch(c,x.r)}
      <span class="mn">${mLand(c,x.r)}${x.name}${mBand(c,x.last.v) ? " · " + mBand(c,x.last.v) : ""}</span><b>${mFmt(c,x.last.v,x.r)}</b>
      <span class="md">${mDelta(c,x)}</span><span class="mt">${mDate(c,x.last.e,x.r)}</span></div>`).join("")}</div>
    <div class="ch tall"><canvas></canvas></div>`;
  requestAnimationFrame(() => { if (el.isConnected) cards.push(mChart(el.querySelector("canvas"), c, days, false)); });
  return el;
}
function renderMakro(panel, groups){
  if (!MAKRO.data){
    panel.innerHTML = '<div class="empty">Diese Daten werden beim nächsten vollständigen Lauf geholt.</div>'; return;
  }
  if (S.tab === "indikatoren") mLoadFear();
  for (const [title, list] of groups){
    const have = list.filter(c => mSeries(c).length || (c.live && S.view !== "table"));
    if (!have.length) continue;
    panel.append(kopf(title));
    if (S.view === "table"){ panel.append(mTable(have)); continue; }
    const g = document.createElement("div"); g.className = "grid wide";
    have.forEach(c => g.append(mCard(c, mRange())));
    panel.append(g);
  }
}
function mTable(list){
  const t = document.createElement("table");
  t.innerHTML = "<thead><tr><th>Indikator</th><th>Markt</th><th>Wert</th><th>Stand</th><th>Vor einem Jahr</th><th>Veränderung</th></tr></thead><tbody>" +
    list.map(c => mRows(c).map((x,i) => `<tr><td>${i ? "" : mTitel(c)}</td><td>${mLand(c,x.r)}${x.name}</td><td>${mFmt(c,x.last.v,x.r)}</td>
      <td>${mDate(c,x.last.e,x.r)}</td><td>${x.prev == null ? "–" : mFmt(c,x.prev,x.r)}</td><td>${mDelta(c,x) || "–"}</td></tr>`).join("")).join("") + "</tbody>";
  return t;
}
// Anteil der Zeit im Zeitraum, in der der Wert niedriger war als heute
function mRank(s, days){
  const end = s.p[s.p.length-1].e, from = Math.max(s.p[0].e, end-days), now = s.p[s.p.length-1].v;
  let lower = 0, n = 0;
  for (let e = from; e <= end; e += 7){ n++; if (mAt(s.p,e) < now) lower++; }
  return n < 100 ? null : Math.round(lower/n*100);
}
const P_KOPF = "<th>Prognose 2050</th><th>Prognose 2100</th>";
const mProg = (c,x) => [2050,2100].map(y => { const q = x.all.find(p => p.e === Date.UTC(y,11,31)/86400000); return `<td>${q ? mFmt(c,q.v,x.r) : "–"}</td>`; }).join("");
function mBarDetail(c){
  const l = mRows(c).sort((a,b) => b.last.v - a.last.v), de = l.find(x => /^DE/.test(x.r));
  modal.innerHTML = `<div class="mhead"><div><h2 id="mtitle">${mTitel(c)}</h2><div class="sub">${c.u}</div></div>
      <button class="close" id="mclose" aria-label="Schließen">✕</button></div>
    <div class="mch" style="height:${l.length*26+20}px"><canvas id="dcanvas"></canvas></div>
    <div class="scroll"><table><thead><tr><th>Land</th><th>Aktuell</th><th>Jahr</th><th>${de ? "Gegenüber Deutschland" : "Vor einem Jahr"}</th><th>Erster Wert</th>${c.dif ? "" : "<th>Anstieg pro Jahr</th>"}${c.prog ? P_KOPF : ""}</tr></thead><tbody>${l.map(x => {
      const a = x.p[0], y = (x.last.e - a.e)/365.25;
      return `<tr><td>${mLand(c,x.r)}${x.name}</td><td><b>${mFmt(c,x.last.v)}</b></td><td>${mDate(c,x.last.e)}</td><td>${!de ? (x.prev == null ? "–" : mFmt(c,x.prev)) : x === de ? "–" : c.dif ? mSign(x.last.v-de.last.v, c.n) + (c.u === "%" ? " Pp." : "") : mSign((x.last.v/de.last.v-1)*100, 0) + " %"}</td>
        <td>${mFmt(c,a.v)} (${mDate(c,a.e)})</td>${c.dif ? "" : `<td>${sgn((Math.pow(x.last.v/a.v, 1/y)-1)*100)} %</td>`}${c.prog ? mProg(c,x) : ""}</tr>`; }).join("")}</tbody></table></div>
    ${infoBlock(c.id, c.i, c.q)}`;
  modal.querySelector("#mclose").addEventListener("click", closeDetail);
  veil.hidden = false; document.body.style.overflow = "hidden";
  if (dchart) dchart.destroy(); dchart = mBars(document.getElementById("dcanvas"), c, true); modal.querySelector("#mclose").focus();
}
function mDetail(c, range){
  if (c.bars) return mBarDetail(c);
  let days = range || mRange();
  modal.innerHTML = `<div class="mhead"><div><h2 id="mtitle">${mTitel(c)}</h2><div class="sub">${c.u === "%" ? "Angaben in Prozent" : c.u === "Pp." ? "Angaben in Prozentpunkten" : c.u}</div></div>
      <button class="close" id="mclose" aria-label="Schließen">✕</button></div>
    <div class="mctl"><div class="seg" id="dseg" role="group" aria-label="Zeitraum"></div></div>
    <div class="mch"><canvas id="dcanvas"></canvas></div>
    <div class="legend">${mSeries(c).map(s => `<span>${mSwatch(c,s.r)}${mLand(c,s.r)}${s.name}</span>`).join("")}${c.prog ? "<span>gestrichelt: Prognose der Vereinten Nationen</span>" : ""}</div>
    <div class="scroll" id="mstats"></div>${infoBlock(c.id, c.i, c.q)}`;
  const draw = () => {
    if (dchart) dchart.destroy();
    dchart = mChart(document.getElementById("dcanvas"), c, days, true);
    document.getElementById("mstats").innerHTML = "<table><thead><tr><th>Markt</th><th>Aktuell</th><th>Vor einem Jahr</th><th>Tief</th><th>Hoch</th><th>Einordnung</th>" + (c.prog ? P_KOPF : "") + "</tr></thead><tbody>" +
      mRows(c).map(x => {
        const from = x.last.e-days, v = x.p.filter(p => p.e >= from).map(p => p.v), a = mAt(x.p,from); if (a != null) v.push(a);
        const k = mRank(x,days);
        return `<tr><td>${mLand(c,x.r)}${x.name}</td><td><b>${mFmt(c,x.last.v,x.r)}</b><div class="mt">${mDate(c,x.last.e,x.r)}</div></td><td>${x.prev == null ? "–" : mFmt(c,x.prev,x.r)}</td>
          <td>${mFmt(c,Math.min(...v),x.r)}</td><td>${mFmt(c,Math.max(...v),x.r)}</td><td>${k == null ? "–" : `höher als in ${k} % der Zeit`}</td>${c.prog ? mProg(c,x) : ""}</tr>`;
      }).join("") + "</tbody></table>";
  };
  fillSeg(modal.querySelector("#dseg"), mRanges(), days, d => { days = d; draw(); });
  modal.querySelector("#mclose").addEventListener("click", closeDetail);
  veil.hidden = false; document.body.style.overflow = "hidden"; draw(); modal.querySelector("#mclose").focus();
}
