"use strict";
const DATA = {generated:0, quotes:0, indices:[]};
const RANGES = [["1M",30],["3M",90],["6M",182],["1J",365],["2J",730],["5J",1826],["10J",3652],["Max",99999]];
const TABS = {
  indizes: {title:"Alle Länderindizes im Vergleich", first:"Index", second:"Währung", alle:"Alle Länder", extra:["Welt & Dividenden","Zukunftstrends","Branchen"], vergleich:true,
    // die wichtigsten Indizes, erste Ansicht des Reiters
    leit:[["Welt als Maßstab",["EUNL.DE","EUNM.DE"]],["USA",["^GSPC","^NDX","^DJI"]],["Europa",["^STOXX50E","^GDAXI","^FTSE","^SSMI"]],["Asien",["^N225","^HSI","000001.SS"]]]},
  rohstoffe: {title:"Alle börsengehandelten Rohstoffe im Vergleich", first:"Rohstoff", second:"Einheit", vergleich:true,
    order:["Edelmetalle","Öl & Energie","Industriemetalle","Seltene Erden & Batteriemetalle","Agrar & Naturstoffe","Material & Verpackung"]},
  lebensmittel: {title:"Alle börsengehandelten Lebensmittel im Vergleich", first:"Lebensmittel", second:"Einheit", vergleich:true,
    order:["Getreide & Mehl","Ölsaaten & Speiseöle","Milch & Butter","Fleisch","Genussmittel","Salz"]},
  waehrungen: {title:"Alle Währungspaare im Vergleich. Grün heißt: Die zuerst genannte Währung ist stärker geworden.", first:"Währungspaar", second:"Einheit", vergleich:true},
  krypto: {title:"Alle Kryptowährungen im Vergleich, in Euro", first:"Kryptowährung", second:"Einheit", vergleich:true},
  indikatoren: {}, wirtschaft: {}, handel: {}, demografie: {}
};
// Adresse: #reiter oder #reiter/unterrubrik
const slug = t => t.toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const tabFromHash = () => { const t = location.hash.slice(1).split("/")[0]; return TABS[t] ? t : "indizes"; };
const subFromHash = () => location.hash.slice(1).split("/")[1] || "";
const S = {r:365, view:"chart", ma:true, dr:730, tab:tabFromHash(), sub:subFromHash()};
const S_HINWEIS = "Für jedes Thema und jeden Weltindex steht stellvertretend ein ETF, der auf Xetra in Euro gehandelt wird. So sind alle vergleichbar. Einige Fonds schütten Dividenden aus, die im Kurs fehlen. Die Auswahl ist keine Kaufempfehlung.";
const L_HINWEIS = "Der MSCI World steht als Maßstab dabei: Er zeigt, wie sich Aktien aus Industrieländern insgesamt entwickelt haben. Weltindizes werden über ETFs in Euro abgebildet, alle anderen Indizes stehen in ihrer Landeswährung.";
const REGELN_T = "Regeln & Handelsbarrieren";
let cards = [], detail = null;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const nf = (v,d=2) => v==null||!isFinite(v) ? "–" :
  (Number(v.toFixed(d)) || 0).toLocaleString("de-DE",{minimumFractionDigits:d,maximumFractionDigits:d});
const nk = v => nf(v, Math.abs(v)<10 ? 2 : Math.abs(v)<1000 ? 1 : 0);   // knappe Schreibweise
const nx = (ix,v) => nf(v, ix.dec == null ? 2 : ix.dec);                 // Kurs mit den Nachkommastellen des Werts
const nkx = (ix,v) => ix.dec > 2 || ix.tab === "waehrungen" ? nx(ix,v) : nk(v);
const kern = ix => ix.info ? ix.name.replace(/ \(.*\)$/, "") : ix.name;             // Name ohne Klammer
const mitInfo = ix => kern(ix) + (ix.info ? ` (${ix.info})` : "");
const mitLand = ix => ix.land && !ix.name.includes("(") ? `${ix.name} (${ix.land})` : ix.name;
const titel = ix => symHtml(symKurs(ix)) + esc(kern(ix)) + (ix.info ? ` <span class="kurz">(${esc(ix.info)})</span>` : "");
const unit = ix => ix.unit || ix.ccy;
const ofTab = t => DATA.indices.filter(i => (i.tab || "indizes") === t);
const extra = t => TABS[t].extra || [];       // Unterrubriken, die nur einzeln erscheinen und nicht unter "Alle"
const ALLE = "alle-laender";
const istLeit = () => !!TABS[S.tab].leit && !S.sub;             // Ansicht "Leitindizes"
const rubrik = () => S.sub === ALLE ? "" : S.sub;               // gewaehlte Unterrubrik, leer bei "Alle"
const inAnsicht = i => rubrik() ? slug(i.section) === S.sub : !extra(S.tab).includes(i.section);
const shown = () => istLeit() ? TABS[S.tab].leit.flatMap(g => g[1]).map(s => DATA.indices.find(i => i.sym === s)).filter(Boolean) : ofTab(S.tab).filter(inAnsicht);
// Schalter eines Reiters: [Name, Adresse]
const schalter = (t, alle) => [...(TABS[t].leit ? [["Leitindizes", ""], [TABS[t].alle, ALLE]] : [[alle, ""]]), ...sections(t).map(s => [s, slug(s)])];
const ansicht = () => (schalter(S.tab, "").find(x => x[1] === S.sub) || [""])[0];
const kopf = t => { const h = document.createElement("h2"); h.className = "grp"; h.innerHTML = symHtml(symRubrik(t)) + esc(t); return h; };
// Unterrubriken eines Reiters, in der Reihenfolge der Seite und nur mit Inhalt
function sections(t){
  if (M_TABS[t]) return M_TABS[t]().filter(([,l]) => l.some(c => c.live || (MAKRO.data && mSeries(c).length))).map(g => g[0]).concat(t === "handel" ? [REGELN_T] : []);
  const all = ofTab(t), mix = MIX[t] || {};
  return (TABS[t].order || [...new Set(all.map(i => i.section))]).filter(s =>
    all.some(i => i.section === s) || (MAKRO.data && (mix[s] || []).some(c => mSeries(c).length)));
}
const esc = t => t.replace(/&/g, "&amp;");
const dstr = e => new Date(e*86400000).toLocaleDateString("de-DE");
const dlong = e => new Date(e*86400000).toLocaleDateString("de-DE",{day:"2-digit",month:"short",year:"numeric"});
const sgn = v => (v>0?"+":"") + nf(v);

// Serien aufbereiten
function prepare(ix){
  const mk = s => s.o.map((o,i) => ({e:s.t0+o, v:s.c[i]}));
  ix.S = {d: mk(ix.d), w: mk(ix.w), m: mk(ix.m)};
  const d = ix.S.d, n = d.length-1;
  ix.cur = d[n].v;
  ix.pct = (d[n].v/d[n-1].v - 1)*100;
  const yr = d.filter(p => p.e >= d[n].e-365).map(p => p.v);
  ix.hi52 = Math.max(...yr); ix.lo52 = Math.min(...yr);
  recalc(ix);
}
// Aktuellen Kurs einarbeiten: letzten Punkt jeder Reihe ersetzen oder anhaengen
function applyQuotes(q){
  DATA.quotes = q.generated; DATA.fehlt = q.fehlt || [];
  DATA.indices.forEach(ix => {
    const x = q.q[ix.sym]; if (!x) return;
    const d = ix.S.d, last = d[d.length-1];
    if (x.day < last.e) return;            // Historie ist neuer
    if (x.day === last.e) last.v = x.cur; else d.push({e:x.day, v:x.cur});
    for (const k of ["w","m"]) ix.S[k][ix.S[k].length-1].v = x.cur;
    ix.cur = x.cur; ix.pct = x.pct;
    ix.hi52 = Math.max(x.hi52 || ix.hi52, x.cur);
    ix.lo52 = Math.min(x.lo52 || ix.lo52, x.cur);
    recalc(ix);
  });
}
function recalc(ix){
  const last = ix.S.d[ix.S.d.length-1];
  const y = new Date(last.e*86400000).getUTCFullYear();
  const first = ix.S.d.filter(p => new Date(p.e*86400000).getUTCFullYear() < y).pop();  // Schlusskurs des Vorjahres
  ix.ytd = first ? (last.v/first.v - 1)*100 : null;
  ix.date = last.e;
  ix.start = ix.S.m[0].e;
  ix.pos = (ix.hi52-ix.lo52) ? (ix.cur-ix.lo52)/(ix.hi52-ix.lo52)*100 : 50;
  // 200-Tage-Linie auf Tagesbasis, für die Kennzahl
  const d = ix.S.d;
  if (d.length >= 200){
    let s = 0; for (let i=d.length-200;i<d.length;i++) s += d[i].v;
    ix.ma200 = s/200;
  }
}

// Serie + Fenster der gleitenden Linie je Zeitraum
function pick(ix, days){
  const key = days<=730 ? "d" : days<=3652 ? "w" : "m";
  // Kryptowaehrungen handeln an 7 Tagen: 200 Tage sind dort 29 Wochen bzw. 7 Monate
  const win = key==="d" ? 200 : key==="w" ? (ix.week7 ? 29 : 40) : (ix.week7 ? 7 : 10);
  const full = ix.S[key];
  const end = full[full.length-1].e;
  let from = 0;
  if (days < 99999){
    from = full.findIndex(p => p.e >= end-days);
    if (from < 0) from = 0;
  }
  if (full.length - from < 3) from = Math.max(0, full.length-3);
  return {full, from, pts: full.slice(from), win, key};
}
function withMA(pts, win){
  const out = new Array(pts.length).fill(null);
  if (pts.length < win) return out;
  let s = 0;
  for (let i=0;i<pts.length;i++){
    s += pts[i].v;
    if (i >= win) s -= pts[i-win].v;
    if (i >= win-1) out[i] = s/win;
  }
  return out;
}

function stamp(){
  const t = isMakro() && MAKRO.generated ? MAKRO.generated : Math.max(DATA.quotes, DATA.generated), min = Math.round((Date.now()/1000 - t)/60);
  const age = min < 2 ? "gerade eben" : min < 90 ? `vor ${min} Minuten`
    : min < 2880 ? `vor ${Math.round(min/60)} Stunden` : `vor ${Math.round(min/1440)} Tagen`;
  document.getElementById("stand").innerHTML = "Abgerufen " +
    new Date(t*1000).toLocaleString("de-DE",{dateStyle:"medium",timeStyle:"short"}) +
    ` Uhr <span class="${min > 5760 ? "stale" : ""}">(${age})</span>`;
}

// Zeitraum-Schalter, die Marktindikatoren haben eigene Zeitraeume
function fillSeg(box, ranges, active, pickRange){
  box.innerHTML = "";
  ranges.forEach(([lbl,d]) => {
    const b = document.createElement("button");
    b.textContent = lbl; b.classList.toggle("on", d === active);
    b.addEventListener("click", () => {
      [...box.children].forEach(x => x.classList.toggle("on", x===b)); pickRange(d);
    });
    box.append(b);
  });
}
function buildSeg(){
  const seg = document.getElementById("seg");
  if (isMakro()) fillSeg(seg, mRanges(), mRange(), d => { MAKRO[mZeit()[0]] = d; render(); });
  else fillSeg(seg, RANGES, S.r, d => { S.r = d; V.r = d; V.von = null; vEl("vvon").value = ""; render(); });
}
// Zeile mit den Unterrubriken unter den Reitern
function buildSub(){
  const box = document.getElementById("sub"), list = sections(S.tab);
  if (S.sub && list.length && !schalter(S.tab, "").some(x => x[1] === S.sub)) S.sub = "";
  box.hidden = list.length < 2;
  box.innerHTML = schalter(S.tab, TABS[S.tab].alle || "Alle").map(([t,s]) =>
    `<button data-sub="${s}" aria-pressed="${s === S.sub}">${symHtml(symRubrik(t))}${esc(t)}</button>`).join("");
  const on = box.querySelector('[aria-pressed="true"]');
  if (on) box.scrollLeft = on.offsetLeft - box.offsetLeft - 40;
}
const openTab = (t, s) => { location.hash = t + (s ? "/" + s : ""); };
document.getElementById("sub").addEventListener("click", e => { const b = e.target.closest("button"); if (b) openTab(S.tab, b.dataset.sub); });
const FOOT = document.getElementById("foot").innerHTML;

function render(){
  cards.splice(0).forEach(c => c.destroy());
  const panel = document.getElementById("panel");
  panel.innerHTML = "";
  buildSub(); hideBack(); vergleich(); karte();
  document.getElementById("overbox").hidden = S.view === "table";
  document.querySelectorAll("nav [data-tab]").forEach(b =>
    b.setAttribute("aria-selected", b.dataset.tab === S.tab));
  const on = document.querySelector('nav [aria-selected="true"]');       // aktiven Reiter auf dem Handy ins Bild holen
  if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 40;
  document.getElementById("foot").innerHTML = isMakro()
    ? "Alle Quellen sind frei zugänglich und stehen in der Detailansicht jedes Diagramms. Viele Werte erscheinen nur monatlich und mit Verzögerung. Pp. = Prozentpunkte. Keine Anlageberatung." : FOOT;
  if (isMakro()){
    document.getElementById("overbox").hidden = true;
    const groups = M_TABS[S.tab]().filter(([t]) => !S.sub || slug(t) === S.sub);
    if (groups.length) renderMakro(panel, groups);
    if (S.tab === "handel" && (!S.sub || S.sub === slug(REGELN_T))) panel.append(regelnBlock());
    return;
  }
  const all = shown();
  const mix = MIX[S.tab] || {};          // amtliche Reihen, die neben den Kursen stehen
  const einzeln = extra(S.tab).find(t => slug(t) === S.sub);
  if (einzeln && all.length){
    const p = document.createElement("p"); p.className = "rnote thema"; p.textContent = S_HINWEIS; panel.append(p);
  }
  if (istLeit() && all.length){
    const p = document.createElement("p"); p.className = "rnote thema"; p.textContent = L_HINWEIS; panel.append(p);
  }
  const groups = istLeit() ? TABS[S.tab].leit.map(([t, l]) => [t, all.filter(i => l.includes(i.sym)), []]) : einzeln ? [...new Set(all.map(i => i.gruppe))].map(g => [g, all.filter(i => i.gruppe === g), []])
    : sections(S.tab).filter(t => rubrik() ? slug(t) === S.sub : !extra(S.tab).includes(t)).map(t =>
    [t, all.filter(i => i.section === t), MAKRO.data ? (mix[t] || []).filter(c => mSeries(c).length) : []]);
  if (!all.length) document.getElementById("overbox").hidden = true;
  if (!all.length && !groups.some(g => g[2].length)){
    panel.innerHTML = '<div class="empty">Diese Kurse werden beim nächsten vollständigen Lauf geholt.</div>';
    return;
  }
  for (const [title, items, extra] of groups){
    if (!items.length && !extra.length) continue;
    panel.append(kopf(title));
    if (S.view === "table"){
      if (items.length) panel.append(tableOf(items));
      if (extra.length) panel.append(mTable(extra));
      continue;
    }
    const g = gridOf(items);
    if (extra.length){ g.classList.add("wide"); extra.forEach(c => g.append(mCard(c, Math.max(S.r, 365)))); }
    panel.append(g);
  }
  if (S.view === "chart" && all.length) overview();
}

function gridOf(items){
  const g = document.createElement("div"); g.className = "grid";
  items.forEach(ix => {
    const cls = ix.pct>0?"up":ix.pct<0?"down":"flat", ar = ix.pct>0?"▲":ix.pct<0?"▼":"→";
    const el = document.createElement("button");
    el.className = "card"; el.type = "button"; el.dataset.sym = ix.sym;
    el.setAttribute("aria-label", ix.name + " vergrößern");
    el.innerHTML = `
      <span class="zoom">⤢</span>
      <h3>${titel(ix)}${ix.note ? ' <span class="tag">Näherung</span>' : ""}</h3>
      <div class="sub">${unit(ix)} · ${dstr(ix.date)}</div>
      <div class="vrow">
        <span class="val">${nx(ix,ix.cur)}</span>
        <span class="d ${cls}">${ar} ${nf(Math.abs(ix.pct))} %</span>
        ${ix.ytd == null ? "" : `<span class="ytd">seit Jahresbeginn ${sgn(ix.ytd)} %</span>`}
      </div>
      <div class="rng">
        <div class="track"><div class="dot" style="left:${ix.pos.toFixed(1)}%"></div></div>
        <div class="lbl"><span>52W-Tief ${nkx(ix,ix.lo52)}</span><span>Hoch ${nkx(ix,ix.hi52)}</span></div>
      </div>
      <div class="ch"><canvas></canvas></div>`;
    el.addEventListener("click", () => openDetail(ix));
    g.append(el);
    const {pts} = pick(ix, S.r);
    requestAnimationFrame(() => { if (el.isConnected) cards.push(line(el.querySelector("canvas"), pts, null, false, ix.dec)); });
  });
  return g;
}

function line(cv, pts, ma, big, dec){
  const ds = [{label:"Kurs", data:pts.map(p=>p.v), borderColor:css("--series"), borderWidth:2,
    pointRadius:0, pointHoverRadius:big?5:4, pointHoverBackgroundColor:css("--series"),
    pointHoverBorderColor:css("--surface"), pointHoverBorderWidth:2, tension:.12, fill:false, order:1}];
  if (ma) ds.push({label:"200-Tage-Linie", data:ma, borderColor:css("--ma"), borderWidth:2,
    borderDash:[5,4], pointRadius:0, pointHoverRadius:0, tension:.12, fill:false, spanGaps:false, order:2});
  return new Chart(cv, {
    type:"line",
    data:{labels:pts.map(p=>p.e), datasets:ds},
    options:{responsive:true, maintainAspectRatio:false, animation:false,
      interaction:{mode:"index", intersect:false},
      plugins:{legend:{display:false}, tooltip:{displayColors:!!ma,
        backgroundColor:css("--ink"), titleColor:css("--surface"), bodyColor:css("--surface"), padding:9,
        callbacks:{title:c=>dlong(+c[0].label),
                   label:c=>(ma? c.dataset.label+": ":"") + nf(c.parsed.y, dec == null ? 2 : dec)}}},
      scales:{
        x:{display:big, grid:{display:false}, border:{color:css("--axis")},
           ticks:{color:css("--muted"), font:{size:11}, maxTicksLimit:8, autoSkip:true,
                  callback(v,i){ const e=this.chart.data.labels[i];
                    return new Date(e*86400000).toLocaleDateString("de-DE",
                      {month:"short", year:"2-digit"}); }}},
        y:{position:"right", border:{display:false}, grid:{color:css("--grid"), drawTicks:false},
           ticks:{color:css("--muted"), font:{size:big?11:10}, maxTicksLimit:big?7:3,
                  callback(v,i,t){
                    if (v === 0) return "0";
                    if (dec == null) return nf(v, Math.abs(v)<10?2:Math.abs(v)<100?1:0);
                    let d = 0; while (d < 6 && t.some(x => Math.abs(x.value*10**d - Math.round(x.value*10**d)) > 1e-6)) d++;
                    return nf(v, d); }}}}}
  });
}

function overview(){
  const s = shown().sort((a,b)=>b.pct-a.pct);
  document.getElementById("oversub").innerHTML = (istLeit() ? "Die wichtigsten Indizes im Vergleich." : rubrik() ? esc(ansicht()) + " im Vergleich." : TABS[S.tab].title.replace(/\.?$/, ".")) +
    ' <span class="tip">Klick auf einen Balken springt zum Diagramm.</span>';
  // eigene Ereignisse, weil Chart.js Klicks auf die Namen links nicht meldet
  // im Vollbild fuellen die Zeilen die Hoehe aus
  const zeile = gross === "overbox" ? Math.max(22, Math.min(46, Math.floor((innerHeight - 170)/s.length))) : 22, fs = zeile > 32 ? 14 : 12;
  const cv = document.getElementById("overview"), row = e => rowAt(Chart.getChart(cv), {y:e.offsetY});
  cv.onmousemove = e => { cv.style.cursor = row(e) == null ? "" : "pointer"; };
  cv.onclick = e => { const n = row(e); if (n == null) return; if (gross) vollbild(null); jump(s[n].sym); };
  document.getElementById("overch").style.height = (s.length*zeile + 58) + "px";
  const symB = Math.max(0, ...s.map(i => symBreite(symKurs(i)))) + 6;      // Spalte mit Flaggen zwischen Name und Balken
  const breit = cv.parentNode.clientWidth >= 820, name = breit ? mitInfo : mitLand;
  // Grenzen dicht an den Werten, Abstand der Marken nach dem verfuegbaren Platz
  const lo = Math.min(0, ...s.map(i => i.pct)), hi = Math.max(0, ...s.map(i => i.pct)), luft = (hi - lo || 1)*.05;
  const marken = a => {
    const px = (a.right - a.left)/(a.max - a.min || 1), step = [.05,.1,.2,.5,1,2,5,10,20,50].find(x => x*px >= (breit ? 64 : 34)) || 100, l = [];
    for (let k = Math.ceil(a.min/step); k*step <= a.max; k++) l.push({value:+(k*step).toFixed(2)});
    return l;
  };
  cards.push(new Chart(document.getElementById("overview"), {
    type:"bar",
    // Skala auch oben und der genaue Wert je Zeile: so muss niemand bis ans Ende scrollen
    plugins:[{id:"obenskala", afterDraw(ch){
      const {ctx:c, chartArea:a, scales:{x}} = ch; c.save(); c.font = "11px " + Chart.defaults.font.family; c.textBaseline = "middle";
      c.fillStyle = css("--muted"); c.textAlign = "center";
      x.ticks.forEach((t,i) => c.fillText(t.label, x.getPixelForTick(i), a.top - 10));
      const l = ch.scales.y.right - symB; ch.getDatasetMeta(0).data.forEach((b,i) => symZeichnen(c, symKurs(s[i]), l + 1, b.y));
      c.textAlign = "right"; c.font = "600 11.5px " + Chart.defaults.font.family;
      ch.getDatasetMeta(0).data.forEach((b,i) => { c.fillStyle = css(s[i].pct > 0 ? "--up" : s[i].pct < 0 ? "--down" : "--ink2"); c.fillText(sgn(s[i].pct) + " %", ch.width - 2, b.y); });
      c.restore();
    }}],
    data:{labels:s.map(name), datasets:[{data:s.map(i=>i.pct),
      backgroundColor:s.map(i=>i.pct>=0?"#0ca30c":"#d03b3b"),
      borderRadius:4, borderSkipped:false, barThickness:Math.round(zeile*.64)}]},
    options:{indexAxis:"y", responsive:true, maintainAspectRatio:false, animation:false,
      layout:{padding:{right:64, top:20}},
      plugins:{legend:{display:false}, tooltip:{displayColors:false, backgroundColor:css("--ink"),
        titleColor:css("--surface"), bodyColor:css("--surface"),
        callbacks:{label:c=>sgn(c.parsed.x)+" %, Stand "+dstr(s[c.dataIndex].date)}}},
      scales:{x:{min:lo - (lo < 0 ? luft : 0), max:hi + (hi > 0 ? luft : 0), grid:{color:css("--grid")}, border:{display:false}, afterBuildTicks(a){ a.ticks = marken({min:a.min, max:a.max, left:0, right:a.chart.width - 64 - (a.chart.scales.y ? a.chart.scales.y.width : 170)}); },
                 ticks:{color:css("--muted"), font:{size:11}, autoSkip:false, maxRotation:0, callback(v,i,t){ return nf(v, t.length > 1 && Math.abs(t[1].value-t[0].value) < .1 ? 2 : 1)+" %"; }}},
              y:{grid:{display:false}, border:{display:false},
                 afterFit(a){                  // schmale Bildschirme schneiden lange Namen sonst ab
                   a.ctx.save(); a.ctx.font = fs + "px " + Chart.defaults.font.family;
                   a.width = Math.max(a.width, Math.max(...s.map(i => a.ctx.measureText(name(i)).width)) + 12 + symB);
                   a.ctx.restore();
                 },
                 ticks:{color:css("--ink2"), font:{size:fs}, autoSkip:false, padding:3 + symB}}}}
  }));
}

// ---- Vollbild: derselbe Kasten mit allen Schaltern, nur gross ----
let gross = null;
const GROSS = {vbox:() => vZeichnen(), kbox:() => karteZeichnen(), overbox:() => {
  const alt = Chart.getChart(document.getElementById("overview")); if (alt){ cards = cards.filter(c => c !== alt); alt.destroy(); }
  if (shown().length) overview();
}};
function vollbild(id){
  const alt = gross; gross = id;
  document.body.style.overflow = id ? "hidden" : "";
  [alt, id].filter(Boolean).forEach(k => {
    const box = document.getElementById(k), an = k === id, b = box.querySelector("[data-gross]");
    box.classList.toggle("gross", an);
    if (an){ box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); } else { box.removeAttribute("role"); box.removeAttribute("aria-modal"); }
    b.innerHTML = an ? "✕ Schließen" : symHtml("i:maximize-2") + "Vergrößern";
    if (!box.hidden) GROSS[k]();
    box.scrollTop = 0; b.focus({preventScroll:true});
  });
}
document.querySelectorAll("[data-gross]").forEach(b => {
  b.innerHTML = symHtml("i:maximize-2") + "Vergrößern";
  b.addEventListener("click", () => vollbild(gross ? null : b.dataset.gross));
});

// ---- Sprung aus der Uebersicht zum Diagramm und zurueck ----
function rowAt(ch, e){                    // Zeile unter dem Zeiger, auch auf dem Namen links
  const a = ch.chartArea; if (e.y < a.top || e.y > a.bottom) return null;
  const n = Math.floor((e.y - a.top) / ((a.bottom - a.top) / ch.data.labels.length));
  return n >= 0 && n < ch.data.labels.length ? n : null;
}
let backTo = null, left = false;
const backBtn = document.getElementById("back");
function hideBack(){ backTo = null; obenKnopf(); }
// Der Knopf erscheint ueberall, sobald die Uebersicht bzw. der Seitenanfang aus dem Bild ist
const kopfHoehe = () => { const h = document.querySelector("header"); return getComputedStyle(h).position === "sticky" ? h.offsetHeight : 0; };
function obenKnopf(){
  const box = document.getElementById("overbox"), sprung = backTo != null;
  const weit = box.hidden ? scrollY > 700 : box.getBoundingClientRect().bottom < kopfHoehe();
  backBtn.textContent = sprung ? "↑ Zurück zur Übersicht" : box.hidden ? "↑ Nach oben" : "↑ Tagesveränderung";
  backBtn.classList.toggle("klein", !sprung); backBtn.hidden = !sprung && !weit;
}
function nachOben(){
  const box = document.getElementById("overbox");
  scrollTo({top: box.hidden ? 0 : Math.max(0, scrollY + box.getBoundingClientRect().top - kopfHoehe() - 14), behavior: calm() ? "auto" : "smooth"});
}
addEventListener("scroll", () => { if (backTo == null) obenKnopf(); }, {passive:true});
function jump(sym){
  const el = document.querySelector(`#panel [data-sym="${CSS.escape(sym)}"]`); if (!el) return;
  if (backTo == null) history.pushState({jump:1}, "");     // so fuehrt auch die Zurueck-Taste zur Uebersicht
  backTo = scrollY; left = false;
  const head = document.querySelector("header"), sticky = getComputedStyle(head).position === "sticky" ? head.offsetHeight : 0;
  const box = el.getBoundingClientRect(), room = Math.max(12, (innerHeight - sticky - box.height) / 3);
  scrollTo({top: scrollY + box.top - sticky - room, behavior: calm() ? "auto" : "smooth"});
  document.querySelectorAll(".card.hit").forEach(c => c.classList.remove("hit"));
  void el.offsetWidth; el.classList.add("hit");
  el.focus({preventScroll:true});
  obenKnopf();
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
backBtn.addEventListener("click", () => backTo != null ? history.back() : nachOben());
addEventListener("popstate", () => {
  if (backTo == null) return;
  const y = backTo; hideBack();
  setTimeout(() => scrollTo({top: y, behavior: calm() ? "auto" : "smooth"}), 0);
});
// Wer selbst nach oben scrollt, braucht den Knopf nicht mehr
new IntersectionObserver(([x]) => {
  if (!x.isIntersecting) left = true; else if (left && backTo != null) hideBack();
}).observe(document.getElementById("overbox"));

function tableOf(items){
  const t = document.createElement("table");
  t.innerHTML = `<thead><tr><th>${TABS[S.tab].first}</th><th>${TABS[S.tab].second}</th><th>Stand</th><th>Kurs</th>`
    + "<th>Tag</th><th>Seit Jahresbeginn</th><th>200-Tage-Linie</th><th>52W-Tief</th><th>52W-Hoch</th></tr></thead>";
  const b = document.createElement("tbody");
  items.forEach(i => {
    const cls = i.pct>0?"up":i.pct<0?"down":"flat";
    const r = document.createElement("tr");
    r.innerHTML = `<td>${titel(i)}</td><td>${unit(i)}</td><td>${dstr(i.date)}</td>
      <td>${nx(i,i.cur)}</td><td class="${cls}">${sgn(i.pct)} %</td>
      <td>${i.ytd == null ? "–" : sgn(i.ytd)+" %"}</td><td>${i.ma200?nkx(i,i.ma200):"–"}</td>
      <td>${nkx(i,i.lo52)}</td><td>${nkx(i,i.hi52)}</td>`;
    b.append(r);
  });
  t.append(b); return t;
}

// ---- Detailansicht ----
const veil = document.getElementById("veil"), modal = document.getElementById("modal");
let current = null, dchart = null;

function openDetail(ix){
  current = ix; S.dr = Math.max(S.r, 365) === 99999 ? 99999 : S.r;
  modal.innerHTML = `
    <div class="mhead">
      <div>
        <h2 id="mtitle">${titel(ix)}</h2>
        <div class="sub">${ix.fonds ? `${esc(ix.fonds)} · ISIN ${ix.isin}<br>` : ""}${unit(ix)} · Daten ab ${dstr(ix.start)}</div>
      </div>
      <button class="close" id="mclose" aria-label="Schließen">✕</button>
    </div>
    <div class="mval">
      <span class="val">${nx(ix,ix.cur)}</span>
      <span class="d ${ix.pct>0?"up":ix.pct<0?"down":"flat"}">
        ${ix.pct>0?"▲":ix.pct<0?"▼":"→"} ${nf(Math.abs(ix.pct))} %</span>
      <span class="ytd">Stand ${dstr(ix.date)}</span>
    </div>
    <div class="mctl">
      <div class="seg" id="dseg" role="group" aria-label="Zeitraum"></div>
      <button class="ghost" id="dma" aria-pressed="${S.ma}">200-Tage-Linie</button>
    </div>
    <div class="mch"><canvas id="dcanvas"></canvas></div>
    <div class="legend" id="dlegend"></div>
    <div class="stats" id="dstats"></div>
    ${ix.note ? `<p class="hint"><b>Näherung:</b> ${ix.note.replace(/^Näherung /, "")}</p>` : ""}
    ${infoBlock(ix.sym, "", ix.quelle || `${ix.ecb ? "Verlauf aus den amtlichen Tageskursen der Europäischen Zentralbank, aktueller Kurs von " : ""}
      <a href="https://finance.yahoo.com/quote/${encodeURIComponent(ix.sym)}" target="_blank" rel="noopener">Yahoo Finance (${ix.sym})</a>`)}
    <p class="hint">Bis 2 Jahre Tageswerte, bis 10 Jahre Wochenwerte, darüber Monatswerte.
      Die 200-Tage-Linie wird auf der jeweils gezeigten Auflösung gerechnet
      (200 Tage, ${ix.week7 ? "29 Wochen bzw. 7 Monate" : "40 Wochen bzw. 10 Monate"}).</p>`;
  const ds = modal.querySelector("#dseg");
  RANGES.forEach(([lbl,d]) => {
    const b = document.createElement("button");
    b.textContent = lbl; b.dataset.d = d;
    if (d === S.dr) b.classList.add("on");
    b.addEventListener("click", () => {
      S.dr = d; [...ds.children].forEach(x => x.classList.toggle("on", x===b)); drawDetail();
    });
    ds.append(b);
  });
  modal.querySelector("#mclose").addEventListener("click", closeDetail);
  const mb = modal.querySelector("#dma");
  mb.addEventListener("click", () => { S.ma = !S.ma; mb.setAttribute("aria-pressed", S.ma); drawDetail(); });
  veil.hidden = false;
  document.body.style.overflow = "hidden";
  drawDetail();
  modal.querySelector("#mclose").focus();
}

function drawDetail(){
  if (dchart) dchart.destroy();
  const ix = current, {full, from, pts, win, key} = pick(ix, S.dr);
  const ma = S.ma ? withMA(full, win).slice(from) : null;
  dchart = line(document.getElementById("dcanvas"), pts, ma, true, ix.dec);
  const lg = document.getElementById("dlegend");
  lg.innerHTML = `<span><i class="swatch" style="background:${css("--series")}"></i>Kurs</span>` +
    (S.ma ? `<span><i class="swatch" style="background:${css("--ma")}"></i>200-Tage-Linie
      (${win} ${key==="d"?"Tage":key==="w"?"Wochen":"Monate"})</span>` : "");
  const vals = pts.map(p=>p.v), hi = Math.max(...vals), lo = Math.min(...vals);
  const chg = (pts[pts.length-1].v/pts[0].v - 1)*100;
  const maNow = ma ? ma[ma.length-1] : ix.ma200;
  const dist = maNow ? (ix.cur/maNow - 1)*100 : null;
  document.getElementById("dstats").innerHTML = [
    ["Veränderung im Zeitraum", `<span class="${chg>0?"up":chg<0?"down":""}">${sgn(chg)} %</span>`],
    ["Höchststand", nkx(ix,hi) + ` <span class="ytd">${dstr(pts[vals.indexOf(hi)].e)}</span>`],
    ["Tiefststand", nkx(ix,lo) + ` <span class="ytd">${dstr(pts[vals.indexOf(lo)].e)}</span>`],
    ["Abstand 200-Tage-Linie", dist==null ? "–" :
      `<span class="${dist>0?"up":"down"}">${sgn(dist)} %</span>`],
    ["52-Wochen-Spanne", nkx(ix,ix.lo52) + " – " + nkx(ix,ix.hi52)]
  ].map(([k,v]) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`).join("");
}

function closeDetail(){
  if (dchart){ dchart.destroy(); dchart = null; }
  veil.hidden = true; document.body.style.overflow = "";
}
veil.addEventListener("click", e => { if (e.target === veil) closeDetail(); });
document.addEventListener("keydown", e => { if (e.key !== "Escape") return; closeMenu(); if (veil.hidden && gross) return vollbild(null); if (!veil.hidden) closeDetail(); });

const tgl = document.getElementById("tgl");
tgl.addEventListener("click", () => {
  S.view = S.view === "chart" ? "table" : "chart";
  tgl.textContent = S.view === "chart" ? "Tabelle" : "Diagramme";
  tgl.setAttribute("aria-pressed", S.view === "table");
  render();
});

document.querySelectorAll("nav [data-tab]").forEach(b =>
  b.addEventListener("click", () => openTab(b.dataset.tab)));
window.addEventListener("hashchange", () => {
  if (!veil.hidden) closeDetail();
  if (gross) vollbild(null);
  closeMenu();
  S.tab = tabFromHash(); S.sub = subFromHash(); buildSeg(); render(); stamp(); scrollTo(0, 0);
});

// ---- Aufklappmenue unter den Reitern, nur mit Maus. Fuer Tastatur und Handy gibt es die Zeile darunter ----
const menu = document.getElementById("menu");
let menuTimer = 0;
function closeMenu(){ clearTimeout(menuTimer); menu.hidden = true; }
function openMenu(b){
  const t = b.dataset.tab, list = sections(t); if (list.length < 2) return closeMenu();
  menu.innerHTML = schalter(t, "Alles anzeigen").map(([n,s]) =>
    `<button data-sub="${s}"${s && t === S.tab && s === S.sub ? ' class="on"' : ""}>${symHtml(symRubrik(n))}${esc(n)}</button>`).join("");
  menu.dataset.tab = t; menu.hidden = false;
  const r = b.getBoundingClientRect();
  menu.style.top = r.bottom + "px";
  menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + "px";
}
if (matchMedia("(hover: hover) and (pointer: fine)").matches){
  document.querySelectorAll("nav [data-tab]").forEach(b => {
    b.addEventListener("mouseenter", () => { clearTimeout(menuTimer); menuTimer = setTimeout(openMenu, menu.hidden ? 160 : 60, b); });
    b.addEventListener("mouseleave", () => { clearTimeout(menuTimer); menuTimer = setTimeout(closeMenu, 220); });
  });
  menu.addEventListener("mouseenter", () => clearTimeout(menuTimer));
  menu.addEventListener("mouseleave", () => { menuTimer = setTimeout(closeMenu, 220); });
}
menu.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const same = menu.dataset.tab === S.tab && b.dataset.sub === S.sub;
  closeMenu(); if (same) scrollTo(0, 0); else openTab(menu.dataset.tab, b.dataset.sub);
});
addEventListener("resize", closeMenu);

// ---- Laden und Aktualisieren ----
let loading = false;
async function load(){
  if (loading) return; loading = true; knopf();
  let ok = false;
  try {
    const h = await getJSON("data/history.json");
    const list = h.indices.filter(i => i.d && i.d.c.length > 1);
    list.forEach(prepare);
    DATA.indices = list; DATA.generated = h.generated;
    try { applyQuotes(await getJSON("data/quotes.json")); } catch (e) { console.warn(e); }
    try { mLoad(await getJSON("data/macro.json")); } catch (e) { console.warn(e); }
    if (veil.hidden) render();
    stamp(); ok = true;
  } catch (e) {
    console.warn(e);
    if (!DATA.indices.length) document.getElementById("panel").innerHTML =
      '<div class="empty">Die Kursdaten konnten nicht geladen werden. Bitte später erneut versuchen.</div>';
  }
  loading = false; knopf();
  if (!ok) melde("Die Daten sind gerade nicht erreichbar. Bitte später erneut versuchen.", "fehler", 8000);
}
document.getElementById("refresh").addEventListener("click", aktualisieren);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && T.offen) load(); });
buildSeg();
tresorStart().then(() => { load(); fortsetzen(); });
