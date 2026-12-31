"use strict";
// Knopf "Aktualisieren": laedt fuer alle den veroeffentlichten Stand. Wer einen GitHub-Schluessel hinterlegt hat,
// startet damit zusaetzlich einen Lauf auf GitHub. Der Schluessel liegt nur im Speicher dieses Browsers.
const GH = "https://api.github.com/repos/MrRabatt/markt-dashboard/actions/";
const GH_NEU = "https://github.com/settings/personal-access-tokens/new?name=Markt-Dashboard&description=" +
  encodeURIComponent("Startet nur den Kursabruf im Repository markt-dashboard") + "&expires_in=365&actions=write";
const lager = {
  get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k,v){ try { localStorage.setItem(k,v); return localStorage.getItem(k) === v; } catch (e) { return false; } },
  del(k){ try { localStorage.removeItem(k); } catch (e) { /* kein Speicher */ } }
};
const SCHLUESSEL = "md-schluessel", LAUF = "md-lauf";
const LAUF_MAX = 25*60000;
let laufAktiv = false, meldungWeg = 0;
const warte = ms => new Promise(r => setTimeout(r, ms));

function melde(text, art, weg){
  const el = document.getElementById("lauf"); clearTimeout(meldungWeg);
  el.textContent = text; el.className = "lauf" + (art ? " " + art : ""); el.hidden = !text;
  if (weg) meldungWeg = setTimeout(() => { el.hidden = true; }, weg);
}
function knopf(){                          // Beschriftung passend zum Zustand
  const b = document.getElementById("refresh");
  b.disabled = laufAktiv || loading;
  b.textContent = laufAktiv ? "Läuft …" : loading ? "Lädt …" : "Aktualisieren";
}
class GhFehler extends Error { constructor(status, text){ super(text); this.status = status; } }
async function gh(pfad, body){
  let r;
  try {
    r = await fetch(GH + pfad, {method: body ? "POST" : "GET", cache:"no-store", body: body ? JSON.stringify(body) : undefined,
      headers:{Accept:"application/vnd.github+json", "X-GitHub-Api-Version":"2022-11-28", Authorization:"Bearer " + lager.get(SCHLUESSEL)}});
  } catch (e) { throw new GhFehler(0, "GitHub ist gerade nicht erreichbar."); }
  if (r.ok) return r.status === 204 ? {} : r.json();
  const m = await r.json().then(j => j.message || "", () => "");
  if (r.status === 401) throw new GhFehler(401, "Der Schlüssel ist ungültig oder abgelaufen. Bitte unten auf der Seite neu einrichten.");
  if (/rate limit/i.test(m) || r.status === 429) throw new GhFehler(429, "GitHub nimmt gerade keine weiteren Anfragen an. Bitte in einigen Minuten erneut versuchen.");
  if (r.status === 403 || r.status === 404) throw new GhFehler(r.status, "Der Schlüssel darf keine Läufe starten. Nötig sind das Repository markt-dashboard und das Recht „Actions: Read and write“.");
  throw new GhFehler(r.status, "GitHub meldet einen Fehler (" + r.status + ").");
}

// Neuen Lauf starten. Kennt der Workflow die Auswahl noch nicht, laeuft der volle Abruf
async function anstossen(){
  const voll = Date.now()/1000 - DATA.generated > 26*3600, seit = Date.now();
  let j, umfang = voll ? "all" : "quotes";
  const ziel = "workflows/update.yml/dispatches";
  try { j = await gh(ziel, {ref:"main", inputs:{umfang}, return_run_details:true}); }
  catch (e) {
    if (e.status !== 422) throw e;
    umfang = "all";
    try { j = await gh(ziel, {ref:"main", return_run_details:true}); }
    catch (f) { if (f.status !== 422) throw f; j = await gh(ziel, {ref:"main"}); }
  }
  let id = j.workflow_run_id;
  for (let i = 0; !id && i < 12; i++){
    await warte(3000);
    const l = await gh("runs?event=workflow_dispatch&per_page=5");
    const x = l.workflow_runs.find(r => Date.parse(r.created_at) > seit - 60000);
    if (x) id = x.id;
  }
  if (!id) throw new GhFehler(-1, "GitHub hat den Lauf angenommen, aber noch nicht gestartet. Bitte in einigen Minuten erneut laden.");
  return {id, t:seit, umfang};
}
async function starten(){
  if (laufAktiv) return;
  laufAktiv = true; knopf(); melde("Verbindung zu GitHub …");
  try {
    const l = await gh("runs?per_page=10");
    const offen = l.workflow_runs.find(r => r.status !== "completed" && /update\.yml/.test(r.path || "update.yml"));
    const lauf = offen ? {id:offen.id, t:Date.parse(offen.run_started_at || offen.created_at), umfang:""} : await anstossen();
    lager.set(LAUF, JSON.stringify(lauf));
    await verfolgen(lauf);
  } catch (e) { abbruch(e); }
}
function abbruch(e){
  console.warn(e); laufAktiv = false; lager.del(LAUF); knopf();
  melde(e instanceof GhFehler ? e.message : "Der Abruf ist fehlgeschlagen. Bitte später erneut versuchen.", "fehler");
  load();                                 // wenigstens den veroeffentlichten Stand zeigen
}
async function verfolgen(lauf){
  laufAktiv = true; knopf();
  const dauer = lauf.umfang === "quotes" ? ", dauert meist rund 3 Minuten" : lauf.umfang === "all" ? ", dauert meist 5 bis 10 Minuten" : "";
  let r = null, aussetzer = 0;
  while (Date.now() - lauf.t < LAUF_MAX){
    try { r = await gh("runs/" + lauf.id); aussetzer = 0; }
    catch (e) { if ((e.status && e.status < 500) || ++aussetzer > 10) throw e; }        // kurze Funkloecher ueberstehen
    if (r && r.status === "completed") break;
    const s = Math.max(0, Math.round((Date.now() - lauf.t)/1000)), uhr = Math.floor(s/60) + ":" + String(s%60).padStart(2,"0");
    melde((r && r.status === "in_progress" ? "GitHub holt frische Kurse" : "Wartet auf einen freien Platz bei GitHub") + " (" + uhr + dauer + ")");
    await warte(5000);
  }
  if (!r || r.status !== "completed") throw new GhFehler(-1, "Der Lauf dauert ungewöhnlich lange. Er läuft bei GitHub weiter, bitte später erneut laden.");
  melde("Fertig, neue Kurse werden geladen …");
  let neu = false;                          // die Veroeffentlichung braucht manchmal einige Sekunden
  for (let i = 0; i < 12 && !neu; i++){
    try { neu = (await getJSON("data/quotes.json")).generated*1000 >= lauf.t - 60000; } catch (e) { /* noch einmal */ }
    if (!neu && r.conclusion !== "success" && i > 2) break;
    if (!neu) await warte(5000);
  }
  laufAktiv = false; lager.del(LAUF);
  while (loading) await warte(200);
  await load();
  const ohne = (DATA.fehlt || []).map(s => { const x = DATA.indices.find(i => i.sym === s); return x ? x.name : s; });
  if (neu && r.conclusion === "success" && !ohne.length) melde("Frische Kurse sind da.", "gut", 20000);
  else if (neu && ohne.length) melde("Frische Kurse sind da. Keine Antwort gab es bei: " + (ohne.length > 8 ? ohne.slice(0,8).join(", ") + " und " + (ohne.length-8) + " weiteren" : ohne.join(", ")) + ". Dort gilt der letzte Stand.", "", 60000);
  else if (neu) melde("Neue Kurse sind da, einzelne Quellen haben nicht geantwortet. Dort gilt der letzte Stand.", "", 60000);
  else melde(r.conclusion === "success" ? "Der Lauf ist fertig, die Seite zeigt die neuen Kurse in wenigen Minuten." : "Der Lauf bei GitHub ist fehlgeschlagen. Es gilt der letzte Stand.", r.conclusion === "success" ? "" : "fehler");
}
function aktualisieren(){ return lager.get(SCHLUESSEL) ? starten() : load(); }
// Nach dem Sperren des Handys oder einem Neuladen den laufenden Abruf weiter verfolgen
function fortsetzen(){
  let l = null; try { l = JSON.parse(lager.get(LAUF)); } catch (e) { /* kaputt */ }
  if (!l || !l.id || !lager.get(SCHLUESSEL) || Date.now() - l.t > LAUF_MAX) return lager.del(LAUF);
  verfolgen(l).catch(abbruch);
}

// ---- Einrichtung ----
function einrichten(){
  const da = !!lager.get(SCHLUESSEL), a = (u,t) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`;
  modal.innerHTML = `<div class="mhead"><div><h2 id="mtitle">Frische Kurse per Knopf</h2>
      <div class="sub">${da ? "Auf diesem Gerät eingerichtet" : "Nur für den Besitzer der Seite"}</div></div>
      <button class="close" id="mclose" aria-label="Schließen">✕</button></div>
    <div class="info setup"><p>Mit einem eigenen GitHub-Schlüssel startet „Aktualisieren“ den Kursabruf sofort. Ohne Schlüssel lädt der Knopf den zuletzt veröffentlichten Stand.</p>
    ${da ? `<p><button class="ghost" id="kweg">Schlüssel von diesem Gerät löschen</button></p>
      <p>Verlierst du das Gerät, lösche den Schlüssel zusätzlich ${a("https://github.com/settings/personal-access-tokens", "bei GitHub")}.</p>` : `
    <ol>
      <li>${a(GH_NEU, "Schlüssel bei GitHub anlegen")}. Name, Laufzeit und Recht sind schon ausgefüllt.</li>
      <li>Bei „Repository access“ <b>Only select repositories</b> wählen und dort <b>markt-dashboard</b> auswählen.</li>
      <li>Unter „Permissions“ prüfen, dass nur <b>Actions: Read and write</b> eingetragen ist. „Metadata“ kommt automatisch dazu.</li>
      <li>Unten auf <b>Generate token</b> klicken und den Schlüssel kopieren. GitHub zeigt ihn nur einmal.</li>
      <li>Hier einfügen:</li>
    </ol>
    <form id="kform" autocomplete="off"><input id="kfeld" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…" aria-label="GitHub-Schlüssel">
      <button class="ghost" type="submit">Speichern und testen</button></form>
    <p class="lauf fehler" id="kfehler" role="alert" hidden></p>`}
    <p class="src">Der Schlüssel bleibt im Speicher dieses Browsers und geht nur an GitHub. Er kann Läufe starten und abbrechen, aber keine Dateien ändern. Gib ihn niemandem und richte ihn nicht auf fremden Geräten ein.</p></div>`;
  modal.querySelector("#mclose").addEventListener("click", closeDetail);
  veil.hidden = false; document.body.style.overflow = "hidden";
  if (da){
    modal.querySelector("#kweg").addEventListener("click", () => { lager.del(SCHLUESSEL); lager.del(LAUF); einrichten(); });
    modal.querySelector("#mclose").focus(); return;
  }
  const feld = modal.querySelector("#kfeld"), f = modal.querySelector("#kfehler"), nein = t => { f.textContent = t; f.hidden = false; };
  modal.querySelector("#kform").addEventListener("submit", async e => {
    e.preventDefault(); f.hidden = true;
    const k = feld.value.trim();
    if (/^(ghp_|gho_|[0-9a-f]{40}$)/.test(k)) return nein("Das ist ein klassischer Schlüssel mit zu vielen Rechten. Bitte einen „Fine-grained token“ anlegen.");
    if (!/^github_pat_[A-Za-z0-9_]{20,}$/.test(k)) return nein("Das sieht nicht nach einem vollständigen Schlüssel aus. Er beginnt mit github_pat_.");
    if (!lager.set(SCHLUESSEL, k)) return nein("Dieser Browser erlaubt kein Speichern, zum Beispiel im privaten Modus.");
    feld.value = "";
    try { await gh("workflows/update.yml"); }
    catch (x) { if (x.status === 401) x.message = "GitHub kennt diesen Schlüssel nicht. Bitte noch einmal vollständig kopieren."; lager.del(SCHLUESSEL); return nein(x.message); }
    closeDetail(); scrollTo(0, 0); starten();
  });
  feld.focus();
}
document.addEventListener("click", e => { if (e.target.closest("#einrichten")) einrichten(); });
