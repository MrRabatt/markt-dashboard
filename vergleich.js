"use strict";
// Wertentwicklung im Vergleich: bis zu acht Kurse oder alle zugleich, alle starten bei 100 (Reiter mit vergleich:true in TABS)
const V_MAX = 8, V_SPEICHER = "md-vergleich";
const V_START = {             // Vorauswahl je Unterrubrik, sonst die ersten vier
  leit: ["EUNL.DE","^GSPC","^STOXX50E","^GDAXI","^N225"],
  "alle-laender": ["^GDAXI","^GSPC","^STOXX50E","^N225"],
  "welt-dividenden": ["EUNL.DE","EUNM.DE","VGWE.DE","IUSN.DE"],
  zukunftstrends: ["XAIX.DE","DFEN.DE","IQQH.DE","2B70.DE"],
  branchen: ["EXV1.DE","EXV4.DE","EXH1.DE","EXV3.DE"],
  "rohstoffe/": ["GC=F","BZ=F","HG=F","TTF=F"],
  "lebensmittel/": ["ZW=F","CJ=F","KC=F","LE=F"],
  "waehrungen/": ["EURUSD=X","EURCHF=X","EURGBP=X","EURJPY=X"],
  "krypto/": ["BTC-EUR","ETH-EUR","BNB-EUR","XRP-EUR"]
};
const V_NAMEN = {indizes:"Aktienindizes", rohstoffe:"Rohstoffe", lebensmittel:"Lebensmittel", waehrungen:"Währungen", krypto:"Krypto"};
const V_DIVIDENDE = ["^GDAXI","^MDAXI","^SDAXI","^TECDAX","^BVSP","OBX.OL","^NZ50"];     // Indizes, die Dividenden einrechnen
const V = {r:365, von:null, euro:false, wahl:{}, offen:false, nur:null, chart:null, alle:false, umfang:"", ganz:false, gross:false};
try { const x = JSON.parse(localStorage.getItem(V_SPEICHER)) || {}; V.wahl = x.wahl || {}; if (V.wahl[""]){ V.wahl["alle-laender"] = V.wahl[""]; delete V.wahl[""]; } V.euro = !!x.euro; V.alle = !!x.alle; V.umfang = x.umfang || ""; } catch (e) { /* ohne Speicher gilt die Vorauswahl */ }
const vMerken = () => { try { localStorage.setItem(V_SPEICHER, JSON.stringify({wahl:V.wahl, euro:V.euro, alle:V.alle, umfang:V.umfang})); } catch (e) { /* egal */ } };
const vEl = id => document.getElementById(id);
const vKurs = s => DATA.indices.find(i => i.sym === s);
const vTab = ix => ix.tab || "indizes";
const vPlatz = () => S.tab === "indizes" ? S.sub || "leit" : S.tab + "/" + S.sub;         // Schluessel der offenen Ansicht
const vOrt = ix => (vTab(ix) === "indizes" ? "" : V_NAMEN[vTab(ix)] + ": ") + ix.section + (ix.gruppe ? ": " + ix.gruppe : "");
// Waehrung eines Kurses, null bei Waehrungspaaren
const vGeld = ix => vTab(ix) === "waehrungen" ? null : ix.ccy ? ix.ccy.slice(0, 3) : /^US-/.test(unit(ix)) ? "USD" : "EUR";
const vPz = v => nf(v, Math.abs(v) >= 1000 ? 0 : 1);
const vSgn = v => (v > 0 ? "+" : "") + vPz(v) + " %";

// Auswahl der offenen Unterrubrik: [{s:Symbol, c:Farbplatz}]. Die Farbe bleibt am Kurs, auch wenn andere wegfallen
function vWahl(){
  const p = vPlatz(), hier = shown();
  if (!Array.isArray(V.wahl[p])) V.wahl[p] = (V_START[p] || (hier.length < 2 && V_START[S.tab + "/"]) || hier.slice(0, 4).map(i => i.sym)).map((s, c) => ({s, c}));
  return V.wahl[p].filter(x => vKurs(x.s));
}
function vSchalten(sym){
  const l = vWahl(), da = l.some(x => x.s === sym);
  if (!da && l.length >= V_MAX) return;
  if (!da){ let c = 0; while (l.some(x => x.c === c)) c++; l.push({s:sym, c}); }
  V.wahl[vPlatz()] = da ? l.filter(x => x.s !== sym) : l;
  V.nur = null; vMerken(); vZeichnen();
}

// ---- Rechnung ----
// Yahoo stempelt Wochen und Monate auf ihren ersten Tag, andere Quellen auf den letzten. Hier gilt fuer alle das Ende
const vWoche = e => Math.floor((e + 3)/7)*7 + 1;           // Freitag der Woche
const vMonat = e => { const d = new Date(e*86400000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)/86400000; };
function vReihe(ix, k){
  const ende = k === "w" ? (ix.week7 ? e => vWoche(e) + 2 : vWoche) : k === "m" ? vMonat : e => e, m = new Map();
  ix.S[k].forEach(p => m.set(Math.min(ende(p.e), ix.date), p.v));
  return [...m].map(([e, v]) => ({e, v})).sort((a, b) => a.e - b.e);
}
// letzter Wert bis zum Tag e, davor der erste
function vLeser(r){ let i = 0; return e => { while (i + 1 < r.length && r[i+1].e <= e) i++; return r[i].v; }; }
function vRechnen(liste, tage, von, euro, alle){
  let q = liste.map(ix => {
    const w = vGeld(ix), fx = euro && w && w !== "EUR" ? DATA.indices.find(i => i.sym === "EUR" + w + "=X") : null;
    const teile = fx ? [ix, fx] : [ix], r = {};
    for (const k of ["d","w","m"]) r[k] = teile.map(t => vReihe(t, k));
    return {ix, r, ab: Math.max(...teile.map((t, n) => Math.min(...["d","w","m"].map(k => r[k][n][0].e))))};
  });
  const ende = Math.max(...liste.map(i => i.date));
  const wunsch = von != null ? von : tage === "ytd" ? Date.UTC(new Date(ende*86400000).getUTCFullYear() - 1, 11, 31)/86400000 : tage >= 99999 ? -1e9 : ende - tage;
  // bei "Alle Kurse" bestimmt nicht der juengste Kurs den Start, zu junge fallen heraus
  const jung = alle ? q.filter(x => x.ab > wunsch + 7) : [];
  if (alle){ q = q.filter(x => x.ab <= wunsch + 7); if (!q.length) return {jung}; q.forEach(x => { x.ab = Math.min(x.ab, wunsch); }); }
  const spaet = q.reduce((a, b) => b.ab > a.ab ? b : a);
  const start = Math.min(Math.max(wunsch, spaet.ab), ende - 1);
  // feinste Aufloesung, die fuer alle bis zum Start zurueckreicht
  const reicht = (x, k) => x.r[k].every(r => r[0].e <= start + (k === "d" ? 4 : 7));
  const k = ["d","w"].find(k => q.every(x => reicht(x, k))) || "m";
  q.forEach(x => { x.k = alle ? ["d","w"].find(k => reicht(x, k)) || "m" : k; });
  let xs = [...new Set(q.flatMap(x => x.r[x.k][0].map(p => p.e)))].filter(e => e > start).sort((a, b) => a - b);
  // Krypto handelt auch am Wochenende: bei Wochenwerten genuegt der Freitag, sonst entstehen Stufen
  if (q.every(x => x.k === "w") && q.some(x => !x.ix.week7)){ const fr = vWoche(ende) - 7; xs = xs.filter(e => e % 7 === 1 || e > fr); }
  xs.unshift(start);
  const reihen = q.map(x => {
    const l = x.r[x.k].map(vLeser), roh = xs.map(e => l[0](e) / (l[1] ? l[1](e) : 1));
    const v = roh.map(y => y/roh[0]*100), jahre = (ende - start)/365.25;
    let hoch = 0, tief = 0; v.forEach(y => { hoch = Math.max(hoch, y); tief = Math.min(tief, (y/hoch - 1)*100); });
    const end = v[v.length-1];
    return {ix:x.ix, v, pct:end - 100, jahr: ende - start >= 400 ? (Math.pow(end/100, 1/jahre) - 1)*100 : null, tief};
  });
  return {xs, reihen, start, ende, k, jung, kurz: spaet.ab > wunsch && (von != null || tage !== 99999 || new Set(q.map(x => x.ab)).size > 1) ? spaet.ix : null};
}

// ---- Bedienung ----
function vZeitraum(){
  const box = vEl("vseg"), l = [...RANGES]; l.splice(3, 0, ["YTD", "ytd"]);
  if (V.alle) l.pop();                       // seit 1997 gibt es nur wenige Kurse, deshalb hier hoechstens 10 Jahre
  fillSeg(box, l, V.von == null ? vTage() : null, d => { V.r = d; V.von = null; V.ganz = false; vEl("vvon").value = ""; vZeichnen(); });
  box.children[3].title = "Seit Jahresbeginn"; box.children[3].setAttribute("aria-label", "Seit Jahresbeginn");
}
const vTage = () => V.alle && V.r === 99999 ? 3652 : V.r;
function vArt(){
  vEl("vart").querySelectorAll("button").forEach(b => { const an = !!b.dataset.alle === V.alle; b.classList.toggle("on", an); b.setAttribute("aria-pressed", an); });
  const l = S.tab === "waehrungen" ? [] : [["Alle Rubriken", ""]];
  if (S.sub || extra(S.tab).length) l.push(["Nur " + V_NAMEN[S.tab], "tab"]);
  l.push([S.sub || istLeit() ? ansicht() || "Diese Ansicht" : (S.tab === "waehrungen" ? "Alle Währungspaare" : "Nur " + V_NAMEN[S.tab]), "hier"]);
  const an = l.some(x => x[1] === V.umfang) ? V.umfang : l[0][1], box = vEl("vumfang");
  box.hidden = !V.alle || l.length < 2;
  fillSeg(box, l, an, u => { V.umfang = u; V.ganz = false; vMerken(); vZeichnen(); });
  return an;
}
// Kurse fuer "Alle Kurse". Waehrungspaare zaehlen nur im eigenen Reiter: ein Anstieg heisst dort, dass die zweite Waehrung faellt
const vAlleKurse = u => u === "hier" ? shown() : u === "tab" ? ofTab(S.tab) : DATA.indices.filter(i => vTab(i) !== "waehrungen");
function vergleich(){
  const box = vEl("vbox"), da = !!TABS[S.tab].vergleich && ofTab(S.tab).length > 0;
  box.hidden = !da;
  if (V.chart){ V.chart.destroy(); V.chart = null; }
  if (!da) return;
  V.nur = null; V.ganz = false;
  vZeichnen();
}
function vZeichnen(){
  if (V.chart){ V.chart.destroy(); V.chart = null; }
  vEl("vbox").classList.toggle("liste", V.alle);
  const umfang = vArt(); vZeitraum();
  vEl("veuro").setAttribute("aria-pressed", V.euro); vEl("veuro").hidden = S.tab === "waehrungen"; vEl("vplus").hidden = V.alle; vEl("vchips").hidden = V.alle;
  vEl("vrang").hidden = true; vEl("vfehlt").hidden = true;
  if (V.alle) return vAlleZeichnen(vAlleKurse(umfang));
  const wahl = vWahl(), leer = !wahl.length;
  vEl("vplatz").hidden = leer || S.view === "table"; vEl("vtab").hidden = leer || S.view !== "table";
  vEl("vleer").hidden = leer;
  vAuswahl();
  if (leer){
    vEl("vchips").textContent = ""; vEl("vnotiz").textContent = "";
    vEl("vsub").textContent = "Noch kein Kurs gewählt. Tippe auf „Kurse auswählen“."; return;
  }
  const e = vRechnen(wahl.map(x => vKurs(x.s)), V.r, V.von, V.euro);
  e.reihen.forEach((r, n) => { r.c = wahl[n].c; });
  vEl("vsub").textContent = `Alle Kurse starten am ${dstr(e.start)} bei 100. Ein Wert von 120 bedeutet 20 % Gewinn seit dem Start.`;
  const w = e.reihen.map(r => r.ix.sym), fremd = e.reihen.some(r => !["EUR", null].includes(vGeld(r.ix)));
  const aus = e.reihen.filter(r => r.ix.aus).map(r => r.ix.name);
  vEl("vnotiz").textContent = [
    e.kurz ? `Der Vergleich beginnt erst am ${dstr(e.start)}, weil es für ${e.kurz.name} vorher keine ${V.euro && !["EUR", null].includes(vGeld(e.kurz)) ? "Kurse in Euro" : "Kurse"} gibt.` : "",
    V.euro ? (fremd ? "Alle Kurse sind in Euro umgerechnet, Wechselkursgewinne und -verluste sind also enthalten." : "") : fremd ? "Jeder Kurs steht in seiner eigenen Währung, Wechselkurse bleiben außen vor." : "",
    w.some(s => vGeld(vKurs(s)) === null) ? "Bei Währungspaaren bedeutet ein Anstieg, dass die zuerst genannte Währung stärker geworden ist." : "",
    w.some(s => V_DIVIDENDE.includes(s)) && w.some(s => !V_DIVIDENDE.includes(s)) ? (l => `${vListe(l)} ${l.length > 1 ? "rechnen" : "rechnet"} Dividenden ein, die meisten anderen Länderindizes nicht. Über lange Zeiträume ist das ein Vorsprung.`)(e.reihen.filter(r => V_DIVIDENDE.includes(r.ix.sym)).map(r => r.ix.name)) : "",
    aus.length ? `${vListe(aus)} ${aus.length > 1 ? "zahlen" : "zahlt"} Dividenden aus, sie fehlen im Kurs.` : "",
    w.some(s => s.endsWith("=F")) ? V_KONTRAKT : "",
    vLog(e) ? V_LOGTEXT : "",
    e.k === "d" ? "" : e.k === "w" ? "Gezeigt werden Wochenwerte." : "Gezeigt werden Monatswerte."
  ].filter(Boolean).join(" ");
  const chips = vEl("vchips"); chips.textContent = "";
  e.reihen.forEach(r => {
    const c = document.createElement("span"); c.className = "vchip"; c.style.setProperty("--c", `var(--v${r.c + 1})`);
    const n = document.createElement("button"), x = document.createElement("button");
    n.type = x.type = "button"; n.className = "vname"; x.className = "vweg"; x.textContent = "✕"; x.setAttribute("aria-label", r.ix.name + " entfernen");
    n.innerHTML = `<i></i>${symHtml(symKurs(r.ix))}<span></span><b class="${r.pct > 0 ? "up" : r.pct < 0 ? "down" : "flat"}">${vSgn(r.pct)}</b>`;
    n.querySelector("i ~ span:not(.syms)").textContent = r.ix.name; n.title = "Linie hervorheben"; n.setAttribute("aria-pressed", "false");
    n.onclick = () => { V.nur = V.nur === r.ix.sym ? null : r.ix.sym; vBetonen(V.nur); };
    c.onmouseenter = () => vBetonen(r.ix.sym); c.onmouseleave = () => vBetonen(V.nur);
    x.onclick = () => vSchalten(r.ix.sym);
    c.dataset.sym = r.ix.sym; c.append(n, x); chips.append(c);
  });
  if (S.view === "table") vTabelle(e); else V.chart = vDiagramm(vEl("vcanvas"), e);
}
const vListe = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " und " + l[l.length-1];
const V_KONTRAKT = "Rohstoffe sind überwiegend Terminkontrakte, beim Wechsel des Liefermonats kann der Kurs springen.";
const V_LOGTEXT = "Die Skala links ist gestaucht (logarithmisch): Gleiche Abstände stehen für gleiche prozentuale Veränderungen.";
// Weit auseinanderliegende Kurse, etwa mit Bitcoin, sind nur auf einer logarithmischen Skala lesbar
function vSpanne(e){ if (!e.spanne){ let a = 100, b = 100; e.reihen.forEach(r => r.v.forEach(y => { if (y < a) a = y; if (y > b) b = y; })); e.spanne = [a, b]; } return e.spanne; }
const vLog = e => vSpanne(e)[1] > 1000;

// ---- Alle Kurse zugleich: graue Linien, die fuenf besten farbig, darunter die Rangliste ----
function vAlleZeichnen(liste){
  vEl("vwahl").hidden = true; vEl("vchips").textContent = "";
  const e = vRechnen(liste, vTage(), V.von, V.euro, true), tabelle = S.view === "table", da = !!e.reihen;
  vEl("vplatz").hidden = tabelle || !da; vEl("vtab").hidden = !tabelle || !da;
  const fehlt = vEl("vfehlt"); fehlt.hidden = !e.jung.length;
  fehlt.firstElementChild.textContent = e.jung.length === 1 ? "1 Kurs fehlt, weil er erst später beginnt" : `${e.jung.length} Kurse fehlen, weil sie erst später beginnen`;
  fehlt.lastElementChild.textContent = e.jung.sort((a, b) => a.ab - b.ab).map(x => `${x.ix.name} (ab ${dstr(x.ab)})`).join(", ");
  if (!da){ vEl("vsub").textContent = "Für diesen Zeitraum gibt es keine Kurse."; vEl("vnotiz").textContent = ""; return; }
  e.reihen.sort((a, b) => b.pct - a.pct).forEach((r, n) => { r.c = n < 5 ? n : null; });
  vEl("vsub").textContent = `${e.reihen.length} ${e.reihen.length > 1 ? "Kurse" : "Kurs"} seit dem ${dstr(e.start)}, alle starten bei 100.${e.reihen.length > 6 ? " Farbig sind die 5 besten." : ""}`
    + (tabelle ? "" : " Tippe in der Rangliste auf einen Namen, um seine Linie zu sehen.");
  const fremd = e.reihen.some(r => !["EUR", null].includes(vGeld(r.ix)));
  vEl("vnotiz").textContent = [
    fremd ? V.euro ? "Alle Kurse sind in Euro umgerechnet." : "Jeder Kurs steht in seiner eigenen Währung. Für einen fairen Vergleich aus Sicht eines Euro-Anlegers schalte „In Euro“ ein." : "",
    S.tab === "waehrungen" ? "Ein Anstieg bedeutet, dass die zuerst genannte Währung stärker geworden ist." : liste.length > 100 ? "Währungspaare zählen hier nicht mit, weil sie nur das Verhältnis zweier Währungen zeigen." : "",
    e.reihen.some(r => r.ix.aus || V_DIVIDENDE.includes(r.ix.sym)) ? "Ob Dividenden enthalten sind, unterscheidet sich je nach Index und ETF." : "",
    e.reihen.some(r => r.ix.sym.endsWith("=F")) ? V_KONTRAKT : "", !tabelle && vLog(e) ? V_LOGTEXT : "",
    "Vergangene Gewinne sagen nichts über künftige aus."].filter(Boolean).join(" ");
  if (tabelle) return vTabelle(e);
  V.chart = vDiagramm(vEl("vcanvas"), e, true); vRangliste(e);
}
function vRangliste(e){
  const box = vEl("vrang"), n = e.reihen.length, kurz = n > 24 && !V.ganz, max = Math.max(...e.reihen.map(r => Math.abs(r.pct))) || 1;
  box.hidden = false; box.textContent = "";
  const spalte = (titel, l) => {
    const d = document.createElement("div"), h = document.createElement("h3"), o = document.createElement("ol"); h.textContent = titel;
    l.forEach(([r, i]) => {
      const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.className = "vzeile"; b.dataset.sym = r.ix.sym;
      b.innerHTML = `<span class="vnr">${i + 1}</span><span class="vtext"><span></span><small></small></span><span class="vbalken"><i></i></span><b class="${r.pct > 0 ? "up" : r.pct < 0 ? "down" : "flat"}">${vSgn(r.pct)}</b>`;
      b.querySelector(".vtext span").innerHTML = symHtml(symKurs(r.ix)) + esc(r.ix.name); b.querySelector("small").textContent = vOrt(r.ix) + (r.ix.info && !r.ix.gruppe ? ": " + r.ix.info : "");
      const s = b.querySelector("i"); s.style.width = Math.max(1, Math.abs(r.pct)/max*100) + "%"; s.style.background = r.c != null ? `var(--v${r.c + 1})` : "var(--bar)";
      b.setAttribute("aria-pressed", String(V.nur === r.ix.sym));
      b.onclick = () => { V.nur = V.nur === r.ix.sym ? null : r.ix.sym; vBetonen(V.nur); };
      b.onmouseenter = () => vBetonen(r.ix.sym); b.onmouseleave = () => vBetonen(V.nur);
      li.append(b); o.append(li);
    });
    d.append(h, o); box.append(d);
  };
  const alle = e.reihen.map((r, i) => [r, i]), h = Math.ceil(n/2);
  if (kurz){ spalte("Die 10 besten", alle.slice(0, 10)); spalte("Die 10 schwächsten", alle.slice(-10)); }
  else { spalte(`Rang 1 bis ${h}`, alle.slice(0, h)); if (n > h) spalte(`Rang ${h + 1} bis ${n}`, alle.slice(h)); }
  if (n > 24){
    const b = document.createElement("button"); b.type = "button"; b.className = "ghost vganz"; b.textContent = kurz ? `Alle ${n} Plätze zeigen` : "Rangliste kürzen";
    b.onclick = () => { V.ganz = !V.ganz; vRangliste(e); }; box.append(b);
  }
}
function vBetonen(sym){
  vEl("vchips").querySelectorAll(".vchip").forEach(c => {
    c.classList.toggle("blass", !!sym && c.dataset.sym !== sym);
    c.firstChild.setAttribute("aria-pressed", String(V.nur === c.dataset.sym));
  });
  vEl("vrang").querySelectorAll(".vzeile").forEach(b => { b.classList.toggle("an", b.dataset.sym === sym); b.setAttribute("aria-pressed", String(V.nur === b.dataset.sym)); });
  if (!V.chart) return;
  if (V.alle) return vHell(sym);
  V.chart.data.datasets.forEach(d => {
    const an = !sym || d.sym === sym;
    d.borderColor = an ? d.farbe : d.farbe + "38"; d.borderWidth = sym && an ? 3 : 2; d.order = sym && an ? 0 : 1;
  });
  V.chart.update("none");
}
// "Alle Kurse": nur die betonte Linie nach vorn holen, die anderen bleiben, wie sie sind
function vHell(sym){
  V.chart.betont = sym;
  V.chart.data.datasets.forEach(d => { const an = d.sym === sym;
    d.borderColor = an && d.grau ? css("--ink") : d.farbe + (sym && !an && !d.grau ? "55" : ""); d.borderWidth = an ? 3 : d.grau ? 1 : 2; d.order = an ? 0 : d.grau ? 2 : 1; });
  V.chart.update("none");
}
function vTabelle(e){
  const t = document.createElement("table");
  t.innerHTML = "<thead><tr><th>Kurs</th><th>Indexstand</th><th>Veränderung</th><th>Pro Jahr</th><th>Größter Rückgang</th></tr></thead>";
  const b = document.createElement("tbody");
  [...e.reihen].sort((x, y) => y.pct - x.pct).forEach(r => {
    const z = document.createElement("tr"), n = document.createElement("td"); n.innerHTML = symHtml(symKurs(r.ix)) + esc(r.ix.name); z.append(n);
    [[nf(100 + r.pct, 1)], [vSgn(r.pct), r.pct > 0 ? "up" : r.pct < 0 ? "down" : "flat"], [r.jahr == null ? "–" : vSgn(r.jahr)], [vSgn(r.tief)]].forEach(([x, k]) => {
      const c = document.createElement("td"); c.textContent = x; if (k) c.className = k; z.append(c);
    });
    b.append(z);
  });
  t.append(b); vEl("vtab").replaceChildren(t);
}

// ---- Auswahlliste ----
function vAuswahl(){
  const box = vEl("vliste"), l = vWahl(), voll = l.length >= V_MAX;
  vEl("vplus").setAttribute("aria-expanded", V.offen); vEl("vplus").textContent = V.offen ? "Auswahl schließen" : "Kurse auswählen";
  vEl("vwahl").hidden = !V.offen;
  if (!V.offen) return;
  vEl("vvoll").textContent = voll ? `Mehr als ${V_MAX} Kurse passen nicht ins Diagramm. Entferne zuerst einen.` : `${l.length} von ${V_MAX} gewählt`;
  const such = vEl("vsuche").value.trim().toLowerCase(), oben = box.scrollTop, gruppen = new Map();
  DATA.indices.forEach(i => {
    if (!V_NAMEN[vTab(i)]) return;
    const g = vOrt(i);
    if (such && !(i.name + " " + g + " " + (i.fonds || "") + " " + (i.info || "") + " " + (i.land || "")).toLowerCase().includes(such)) return;
    if (!gruppen.has(g)) gruppen.set(g, []); gruppen.get(g).push(i);
  });
  // die gerade offene Unterrubrik steht zuerst
  const leit = istLeit() ? shown() : [], hier = i => vTab(i) !== S.tab ? 0 : (istLeit() ? leit.includes(i) : inAnsicht(i)) ? 2 : 1;
  box.textContent = "";
  [...gruppen].sort((a, b) => hier(b[1][0]) - hier(a[1][0])).forEach(([g, items]) => {
    const h = document.createElement("h4"), z = document.createElement("div"); h.textContent = g; z.className = "vopt";
    items.forEach(i => {
      const b = document.createElement("button"), x = l.find(w => w.s === i.sym); b.type = "button"; b.innerHTML = symHtml(symKurs(i)) + esc(mitLand(i)); b.title = i.info || "";
      b.dataset.sym = i.sym; b.setAttribute("aria-pressed", String(!!x)); b.disabled = voll && !x;
      if (x) b.style.setProperty("--c", `var(--v${x.c + 1})`);
      b.onclick = () => { vSchalten(i.sym); const n = box.querySelector(`[data-sym="${CSS.escape(i.sym)}"]`); if (n) n.focus({preventScroll:true}); };
      z.append(b);
    });
    box.append(h, z);
  });
  if (!gruppen.size) box.textContent = "Kein Treffer.";
  box.scrollTop = oben;
}

// ---- Diagramm ----
function vMarken(min, max, platz){          // Beschriftung der Zeitachse auf runden Tagen, Monaten oder Jahren
  const n = Math.max(3, Math.floor(platz/64)), tage = max - min, aus = [], d0 = new Date(min*86400000);
  if (tage < 75){ const s = Math.ceil(tage/n/7)*7 || 7; for (let e = Math.ceil((min + 3)/7)*7 - 3; e <= max; e += s) aus.push(e); return aus; }
  const s = [1,2,3,4,6,12,24,36,60,120].find(x => tage/30.44/x <= n) || 120;
  for (let j = d0.getUTCFullYear(), m = 0; ; m += s){
    const d = Date.UTC(s >= 12 ? Math.floor(j/(s/12))*(s/12) : j, m, 1)/86400000;
    if (d > max) return aus; if (d >= min) aus.push(d);
  }
}
function vStufen(a, b){                     // runde Werte fuer die logarithmische Skala
  const l = []; for (let z = Math.pow(10, Math.floor(Math.log10(a))); z <= b; z *= 10) for (const f of [1,2,5]) if (z*f >= a && z*f <= b) l.push(z*f);
  return l.length > 9 ? l.filter(x => /^10*$/.test(String(Math.round(x)))) : l;
}
function vDiagramm(cv, e, alle){
  const breit = cv.parentNode.clientWidth >= 720, tage = e.ende - e.start, tinte = css("--ink2");
  const schrift = "12px " + Chart.defaults.font.family, ctx = cv.getContext("2d"); ctx.font = schrift;
  const log = vLog(e), [unten, oben] = vSpanne(e), schritt = alle ? Math.ceil(e.xs.length/200) : 1;     // bei vielen Linien reichen weniger Punkte
  const punkte = e.xs.map((x, i) => i).filter(i => i % schritt === 0 || i === e.xs.length - 1);
  const rand = breit ? Math.ceil(Math.max(...e.reihen.filter(r => r.c != null).map(r => ctx.measureText(r.ix.name).width + symBreite(symKurs(r.ix))))) + 32 : 6;
  cv.setAttribute("role", "img");
  cv.setAttribute("aria-label", `Wertentwicklung seit ${dstr(e.start)}: ` + (alle ? e.reihen.slice(0, 5) : e.reihen).map(r => `${r.ix.name} ${vSgn(r.pct)}`).join(", "));
  const zusatz = {id:"vzusatz",
    beforeDatasetsDraw(ch){                  // Startlinie bei 100 und senkrechte Linie unter dem Zeiger
      const {ctx:c, chartArea:a, scales:{x, y}} = ch; c.save(); c.lineWidth = 1; c.strokeStyle = css("--muted");
      const y0 = Math.round(y.getPixelForValue(100)) + .5; c.beginPath(); c.moveTo(a.left, y0); c.lineTo(a.right, y0); c.stroke();
      const t = ch.tooltip && ch.tooltip.getActiveElements()[0];
      if (t){ const px = Math.round(x.getPixelForValue(e.xs[punkte[t.index]])) + .5; c.strokeStyle = css("--axis"); c.beginPath(); c.moveTo(px, a.top); c.lineTo(px, a.bottom); c.stroke(); }
      c.restore();
    },
    afterDatasetsDraw(ch){                   // Namen am rechten Ende der Linien, ohne Ueberlappung
      if (!breit) return;
      const {ctx:c, chartArea:a, scales:{y}} = ch, l = ch.data.datasets.filter(d => !d.grau).map(d => ({d, y:y.getPixelForValue(d.data[d.data.length-1].y)})).sort((p, q) => p.y - q.y);
      for (let i = 0; i < l.length; i++) l[i].z = i ? Math.max(l[i].y, l[i-1].z + 15) : l[i].y;
      for (let i = l.length - 1, u = a.bottom - 2; i >= 0; i--, u -= 15) l[i].z = Math.min(l[i].z, u);
      c.save(); c.font = schrift; c.textBaseline = "middle"; c.textAlign = "left"; c.fillStyle = tinte; const kraeftig = c.fillStyle;
      l.forEach(({d, y:yy, z}) => {
        c.strokeStyle = d.borderColor; c.lineWidth = 2; c.beginPath(); c.moveTo(a.right + 2, yy); c.lineTo(a.right + 9, z); c.lineTo(a.right + 17, z); c.stroke();
        c.fillStyle = (alle ? !ch.betont || ch.betont === d.sym : d.borderColor === d.farbe) ? tinte : css("--muted"); c.fillText(d.label, a.right + 22 + symBreite(d.bild), z);
        symZeichnen(c, d.bild, a.right + 21, z, c.fillStyle !== kraeftig);
      });
      c.restore();
    }};
  return new Chart(cv, {type:"line", plugins:[zusatz],
    data:{datasets:e.reihen.map(r => { const grau = r.c == null, f = grau ? css("--axis") : css("--v" + (r.c + 1));
      return {label:r.ix.name, bild:symKurs(r.ix), sym:r.ix.sym, farbe:f, grau, borderColor:f, borderWidth:grau ? 1 : 2, order:grau ? 2 : 1, pointRadius:0, pointHoverRadius:4, pointHoverBackgroundColor:f,
        pointHoverBorderColor:css("--surface"), pointHoverBorderWidth:2, tension:0, data:punkte.map(i => ({x:e.xs[i], y:r.v[i]}))}; })},
    options:{responsive:true, maintainAspectRatio:false, animation:false, parsing:false, normalized:true, layout:{padding:{right:rand, top:6}},
      interaction:{mode:alle ? "nearest" : "index", intersect:false},
      plugins:{legend:{display:false}, tooltip:{filter:(t, n) => !alle || n === 0, backgroundColor:css("--ink"), titleColor:css("--surface"), bodyColor:css("--surface"), padding:10,
        usePointStyle:true, boxWidth:14, itemSort:(p, q) => q.parsed.y - p.parsed.y,
        callbacks:{title:c => dlong(c[0].parsed.x), label:c => ` ${vSgn(c.parsed.y - 100)}  ${c.dataset.label}`,
          labelPointStyle:() => ({pointStyle:"line", rotation:0}), labelColor:c => ({borderColor:c.dataset.farbe, backgroundColor:c.dataset.farbe, borderWidth:3})}}},
      scales:{
        x:{type:"linear", min:e.start, max:e.ende, grid:{display:false}, border:{color:css("--axis")},
           afterBuildTicks(a){ a.ticks = vMarken(e.start, e.ende, a.chart.width - rand - 50).map(value => ({value})); },
           ticks:{color:css("--muted"), font:{size:11}, autoSkip:false, maxRotation:0,
             callback:v => new Date(v*86400000).toLocaleDateString("de-DE", tage < 75 ? {day:"2-digit", month:"2-digit", timeZone:"UTC"} : tage < 2200 ? {month:"short", year:"2-digit", timeZone:"UTC"} : {year:"numeric", timeZone:"UTC"})}},
        y:{type:log ? "logarithmic" : "linear", ...(log ? {min:unten*.9, max:oben*1.1, afterBuildTicks(a){ a.ticks = vStufen(unten*.9, oben*1.1).map(value => ({value})); }} : {}), position:"left", border:{display:false}, grid:{color:css("--grid"), drawTicks:false},
           ticks:{color:css("--muted"), font:{size:11}, autoSkip:!log, maxTicksLimit:log ? 12 : 7, padding:6, callback:v => nf(v, v % 1 ? 1 : 0)}}}}
  });
}

// Vollbild: derselbe Kasten mit allen Schaltern, nur gross
function vGross(an){
  const box = vEl("vbox"), b = vEl("vgross"); V.gross = an;
  box.classList.toggle("gross", an); document.body.style.overflow = an ? "hidden" : "";
  if (an){ box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); } else { box.removeAttribute("role"); box.removeAttribute("aria-modal"); }
  b.innerHTML = an ? "✕ Schließen" : symHtml("i:maximize-2") + "Vergrößern";
  if (!box.hidden) vZeichnen();
  box.scrollTop = 0; b.focus({preventScroll:true});
}
vEl("vgross").innerHTML = symHtml("i:maximize-2") + "Vergrößern";
vEl("vgross").addEventListener("click", () => vGross(!V.gross));
vEl("vplus").addEventListener("click", () => { V.offen = !V.offen; vAuswahl(); });
vEl("vsuche").addEventListener("input", () => { vEl("vliste").scrollTop = 0; vAuswahl(); });
vEl("vleer").addEventListener("click", () => { V.wahl[vPlatz()] = []; V.offen = true; vMerken(); vZeichnen(); });
vEl("vart").addEventListener("click", ev => {
  const b = ev.target.closest("button"); if (!b || !!b.dataset.alle === V.alle) return;
  V.alle = !!b.dataset.alle; V.nur = null; V.ganz = false; vMerken(); vZeichnen();
});
vEl("veuro").addEventListener("click", () => { V.euro = !V.euro; vMerken(); vZeichnen(); });
vEl("vvon").addEventListener("change", ev => {
  const e = Date.parse(ev.target.value + "T00:00:00Z")/86400000;
  V.von = Number.isFinite(e) ? e : null; vZeichnen();
});
let vBreite = innerWidth, vTimer = 0;       // Namen am Rand gibt es nur bei genug Platz
addEventListener("resize", () => { if (innerWidth === vBreite) return; vBreite = innerWidth; clearTimeout(vTimer); vTimer = setTimeout(() => { if (!vEl("vbox").hidden) vZeichnen(); }, 150); });
