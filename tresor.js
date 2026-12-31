"use strict";
// Passwortschutz: Die Daten liegen verschluesselt auf dem Server (siehe tresor.py) und werden erst hier im Browser geoeffnet.
// Gemerkt wird auf Wunsch nicht das Passwort, sondern der daraus berechnete Schluessel, nur in diesem Browser
const ZUGANG = "md-zugang";
const T = {info:null, key:null, offen:false};
const tB = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const tS = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const tEl = id => document.getElementById(id);
const tImport = roh => crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["decrypt"]);
const tAuf = (key, name, b) => crypto.subtle.decrypt({name:"AES-GCM", iv:b.slice(0, 12), additionalData:new TextEncoder().encode(name)}, key, b.slice(12));

async function tInfo(){                      // null: Seite ohne Passwort
  const r = await fetch("data/schluessel.json?t=" + Date.now(), {cache:"no-store"});
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("schluessel.json " + r.status);
  return r.json();
}
async function tPasst(key){
  try { return new TextDecoder().decode(await tAuf(key, "probe", tB(T.info.probe))) === "markt-dashboard"; } catch (e) { return false; }
}
async function tAusPasswort(pw){
  const m = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw.normalize("NFC").trim()), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({name:"PBKDF2", hash:"SHA-256", salt:tB(T.info.salz), iterations:T.info.runden}, m, 256);
}
// Datei holen und bei Bedarf entschluesseln
async function getJSON(p){
  const pfad = T.info ? p.replace(/\.json$/, ".enc") : p;
  const r = await fetch(pfad + "?t=" + Date.now(), {cache:"no-store"});
  if (!r.ok){
    if (r.status === 404) await tNeu();
    throw new Error(pfad + " " + r.status);
  }
  if (!T.info) return r.json();
  const b = new Uint8Array(await r.arrayBuffer());
  let klar;
  try { klar = await tAuf(T.key, p.replace(/^data\/|\.json$/g, ""), b); }
  catch (e) { await tNeu(); throw new Error(pfad + " laesst sich nicht oeffnen"); }
  return new Response(new Blob([klar]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
}
// Hat sich waehrend der Sitzung das Passwort geaendert oder wurde der Schutz erst eingeschaltet?
async function tNeu(){
  const neu = await tInfo().catch(() => undefined);
  if (neu === undefined || (neu && neu.salz) === (T.info && T.info.salz)) return;
  location.reload();                        // der Neustart erkennt den veralteten Zugang und fragt neu
}

function tZeigen(offen){
  T.offen = offen; document.body.classList.toggle("zu", !offen);
  tEl("sperre").hidden = offen; tEl("abmeldezeile").hidden = !offen || !T.info;
}
function tMelden(text, laeuft){ const f = tEl("tfehler"); f.textContent = text; f.classList.toggle("fehler", !laeuft); f.hidden = !text; }
// Oeffnet die Seite. Das Versprechen erfuellt sich erst nach der Anmeldung
async function tresorStart(){
  for (;;){
    try { T.info = await tInfo(); break; }
    catch (e) {
      console.warn(e); tEl("sperre").hidden = false; tEl("tform").hidden = true; tMelden("Die Seite ist gerade nicht erreichbar. Neuer Versuch läuft …");
      await new Promise(r => setTimeout(r, 5000));
    }
  }
  if (!T.info) return tZeigen(true);
  tEl("tform").hidden = false; tMelden("");
  if (!window.DecompressionStream || !crypto.subtle){ tEl("sperre").hidden = false; tEl("tform").hidden = true; return new Promise(() => tMelden("Dieser Browser ist zu alt für die verschlüsselte Seite. Bitte aktualisiere ihn.")); }
  try {
    const z = JSON.parse(lager.get(ZUGANG));
    if (z && z.s === T.info.salz){ const k = await tImport(tB(z.k)); if (await tPasst(k)){ T.key = k; return tZeigen(true); } }
  } catch (e) { /* kein gemerkter Zugang */ }
  const alt = !!lager.get(ZUGANG); lager.del(ZUGANG);
  tEl("sperre").hidden = false; if (alt) tMelden("Das Passwort wurde geändert. Bitte gib das neue ein.");
  tEl("tpw").focus();
  return new Promise(fertig => {
    tEl("tform").addEventListener("submit", async e => {
      e.preventDefault();
      const feld = tEl("tpw"), knopf = tEl("tknopf"); if (knopf.disabled) return;
      if (!feld.value.trim()) return tMelden("Bitte gib das Passwort ein.");
      knopf.disabled = true; tMelden("Wird geprüft …", true);
      try {
        const roh = await tAusPasswort(feld.value), k = await tImport(roh);
        if (!await tPasst(k)){ tMelden("Das Passwort stimmt nicht."); feld.select(); return; }
        T.key = k; if (tEl("tmerken").checked) lager.set(ZUGANG, JSON.stringify({s:T.info.salz, k:tS(roh)}));
        feld.value = ""; tMelden(""); tZeigen(true); fertig();
      } catch (x) { console.warn(x); tMelden("Die Prüfung ist fehlgeschlagen. Bitte lade die Seite neu."); }
      finally { knopf.disabled = false; }
    });
  });
}
tEl("abmelden").addEventListener("click", () => { lager.del(ZUGANG); location.reload(); });
