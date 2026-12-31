#!/usr/bin/env python3
"""Holt Kurse von Yahoo Finance (Waehrungen: EZB und Zentralbanken, Shiba Inu: Kraken) und schreibt data/history.json, data/quotes.json
und ueber makro.py die Marktindikatoren in data/macro.json.

  python scripts/fetch_data.py quotes   aktuelle Kurse (klein, haeufig)
  python scripts/fetch_data.py all      zusaetzlich die ganze Historie

Faellt ein Symbol aus, bleibt sein letzter gespeicherter Stand erhalten.
Rueckgabewert 1, wenn Symbole seit Tagen oder viele auf einmal fehlen: der Workflow meldet das per E-Mail.
"""
import csv
import io
import json
import sys
import time
from bisect import bisect_right
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import requests
import yfinance as yf

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
HIST_YEARS = 30
EPOCH = 719163  # date(1970, 1, 1).toordinal()
ECB = ("https://data-api.ecb.europa.eu/service/data/EXR/D.{}.EUR.SP00.A"
       "?format=csvdata&detail=dataonly&startPeriod=1999-01-01")
BCRP = "https://estadisticas.bcrp.gob.pe/estadisticas/series/api/PD04638PD/json/1999-1-1/{}"
BCRA = ("https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Cotizaciones/USD"
        "?fechadesde={}&fechahasta={}&limit=1000")
TRM = ("https://www.datos.gov.co/resource/32sa-8pi3.json?$select=vigenciadesde,vigenciahasta,valor"
       "&$where=vigenciadesde%3E='1998-12-25'&$order=vigenciadesde&$limit=20000")
KRAKEN = "https://api.kraken.com/0/public/OHLC?pair={}&interval={}"
DIRHAM = 3.6725            # fester Kurs zum Dollar seit 1997


def load(name, empty):
    try:
        return json.loads((DATA / name).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return empty


def save(name, payload):
    DATA.mkdir(exist_ok=True)
    (DATA / name).write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def closes(sym, period, interval):
    """[(Epoch-Tag am Boersenplatz, Schlusskurs)] und die Metadaten von Yahoo."""
    last = None
    for wait in (0, 5, 20):
        time.sleep(wait)
        try:
            tk = yf.Ticker(sym)
            df = tk.history(period=period, interval=interval, auto_adjust=False)
            col = df["Close"].dropna()
            if len(col) > 1:
                return ([(i.date().toordinal() - EPOCH, float(v)) for i, v in col.items()],
                        tk.history_metadata or {})
            last = "keine Daten"
        except Exception as exc:  # noqa: BLE001
            last = exc
    raise RuntimeError(f"{interval}: {last}")


def fetch(url):
    """JSON mit zwei Wiederholungen."""
    for wait in (5, 20, None):
        try:
            r = requests.get(url, timeout=(10, 60), headers={"User-Agent": "markt-dashboard/1.0"})
            r.raise_for_status()
            return r.json()
        except (requests.RequestException, ValueError):
            if wait is None:
                raise
            time.sleep(wait)


def epoch(iso):
    return date.fromisoformat(iso[:10]).toordinal() - EPOCH


def digits(v):
    return 2 if v >= 20 else 4 if v >= 0.5 else 6


def pack(rows, coarse):
    t0 = rows[0][0]
    return {"t0": t0, "o": [d - t0 for d, _ in rows],
            "c": [round(v) if coarse and v >= 1000 else round(v, digits(v)) for _, v in rows]}


def monthly(rows):
    """Ein Wert je Monat: Yahoo liefert bei jungen Reihen auch Wochenwerte."""
    last = {}
    for d, v in rows:
        last[date.fromordinal(d + EPOCH).strftime("%Y-%m")] = (d, v)
    return list(last.values())


def clean(d, w, m):
    """ETF-Kurse: einzelne falsche Tageswerte entfernen, juengere Wochen und Monate aus den bereinigten Tagen bilden.

    Yahoo meldete am 24.10.2025 fuer viele Xetra-ETFs einen Kurs, der 17 bis 19 % zu hoch war.
    """
    days = []
    for i, (e, v) in enumerate(d):
        if 0 < i < len(d) - 1:
            before, after = days[-1][1], d[i + 1][1]
            if abs(v / before - 1) > 0.14 and abs(v / after - 1) > 0.11 and abs(after / before - 1) < 0.06:
                continue
        days.append((e, v))
    first, weeks = days[0][0], {}
    for e, v in days:
        weeks[(e + 3) // 7] = (e, v)
    w = [r for r in w if r[0] < first - 7] + list(weeks.values())
    start = date.fromordinal(first + EPOCH).strftime("%Y-%m")
    m = [r for r in m if date.fromordinal(r[0] + EPOCH).strftime("%Y-%m") < start]
    return days, w, m + monthly(days)


def ecb_rates(items):
    """Amtliche Tageskurse der EZB seit 1999: {Waehrung: {Epoch-Tag: Einheiten je Euro}}.

    Yahoos Wochenkurse enthalten bei einigen Waehrungen viele falsche Ausreisser.
    """
    codes = sorted({c for it in items if it.get("ecb") for c in it["ecb"].split("/")}
                   | {"USD" for it in items if it.get("usd")} | {c for it in items for c in it.get("korb", {}).values()})
    if not codes:
        return {}
    for wait in (5, 20, None):
        try:
            r = requests.get(ECB.format("+".join(codes)), timeout=(10, 60),
                             headers={"User-Agent": "markt-dashboard/1.0"})
            r.raise_for_status()
            break
        except requests.RequestException as exc:
            if wait is None:
                print(f"FEHLER  EZB-Kurse: {exc}")
                return {}
            time.sleep(wait)
    out = {}
    for row in csv.DictReader(io.StringIO(r.text)):
        if row["OBS_VALUE"] not in ("", "NaN"):
            day = date.fromisoformat(row["TIME_PERIOD"]).toordinal() - EPOCH
            out.setdefault(row["CURRENCY"], {})[day] = float(row["OBS_VALUE"])
    return out


def ecb_series(pair, rates):
    """'USD' = Dollar je Euro, 'JPY/USD' = Yen je Dollar. Gibt Tage, Wochen und Monate zurueck."""
    a, _, b = pair.partition("/")
    if a not in rates or (b and b not in rates):
        raise RuntimeError("keine EZB-Kurse")
    return split([(d, v / rates[b][d] if b else v) for d, v in sorted(rates[a].items()) if not b or d in rates[b]])


def split(rows):
    """Tageskurse -> zwei Jahre Tage, zehn Jahre Wochen, alles als Monate."""
    if len(rows) < 500:
        raise RuntimeError(f"nur {len(rows)} Tageskurse")
    end, weeks = rows[-1][0], {}
    for d, v in rows:
        weeks[(d + 3) // 7] = (d, v)            # letzter Kurs je Kalenderwoche
    return ([r for r in rows if r[0] >= end - 731],
            [r for r in weeks.values() if r[0] >= end - 3653], monthly(rows))


def peru():
    names = {m: i + 1 for i, m in enumerate("Ene Feb Mar Abr May Jun Jul Ago Set Oct Nov Dic".split())}
    names["Sep"] = 9
    out = {}
    for p in fetch(BCRP.format(date.today()))["periods"]:
        if p["values"][0] not in ("n.d.", ""):
            d, m, y = p["name"].split(".")
            y = int(y) + (1900 if int(y) > 90 else 2000)
            out[date(y, names[m], int(d)).toordinal() - EPOCH] = float(p["values"][0])
    return out


def colombia():
    out = {}
    for r in fetch(TRM):                        # am Wochenende gilt der Kurs vom Freitag
        for d in range(epoch(r["vigenciadesde"]), min(epoch(r["vigenciahasta"]), epoch(r["vigenciadesde"]) + 7) + 1):
            out[d] = float(r["valor"])
    return out


def argentina():
    out, today = {}, date.today()
    for y in range(1999, today.year + 1, 3):
        end = min(date(y + 2, 12, 31), today)
        for r in fetch(BCRA.format(date(y, 1, 1), end)).get("results") or []:
            if r["detalle"] and r["detalle"][-1]["tipoCotizacion"]:
                out[epoch(r["fecha"])] = float(r["detalle"][-1]["tipoCotizacion"])
        time.sleep(1)
    return out


OFFICIAL = {"PEN": peru, "COP": colombia, "ARS": argentina}


def usd_series(code, rates, official=True):
    """Kurs zum Euro ueber den Dollar: Landeswaehrung je Dollar (amtlich) mal Dollar je Euro (EZB)."""
    usd = rates.get("USD")
    if not usd:
        raise RuntimeError("keine EZB-Kurse")
    if code == "AED":
        return split([(d, v * DIRHAM) for d, v in sorted(usd.items())])
    if official and code in OFFICIAL:
        per = OFFICIAL[code]()
        return split([(d, v * per[d]) for d, v in sorted(usd.items()) if d in per])
    # sonst Yahoo: Tage gegen den Dollar, weil die direkten Tageskurse zum Euro springen
    per = dict(closes(f"{code}=X", "2y", "1d")[0])
    w, _ = closes(f"EUR{code}=X", "10y", "1wk")
    m, _ = closes(f"EUR{code}=X", "max", "1mo")
    return [(d, v * per[d]) for d, v in sorted(usd.items()) if d in per], w, monthly(m)


def basket(it, rates):
    """Eigener Aktienkorb in Euro: im Startmonat haben alle Aktien das gleiche Gewicht (= 100 Punkte), danach wird nichts umgeschichtet."""
    today = int(time.time() // 86400)

    def last_of_month(e):
        y, m = divmod(date.fromordinal(e + EPOCH).year * 12 + date.fromordinal(e + EPOCH).month, 12)
        return date(y, m + 1, 1).toordinal() - 1 - EPOCH
    # Yahoo stempelt Wochen und Monate auf ihren ersten Tag, hier gilt der letzte
    ends = (lambda e: e, lambda e: (e + 3) // 7 * 7 + 1, last_of_month)
    start = last_of_month(date.fromisoformat(it["ab"] + "-01").toordinal() - EPOCH)
    parts, base = {}, {}
    for sym, code in it["korb"].items():
        fx = sorted(rates.get(code, {}).items())
        if not fx:
            raise RuntimeError("keine EZB-Kurse")
        days = [d for d, _ in fx]
        parts[sym] = []
        for (period, interval), end in zip((("2y", "1d"), ("10y", "1wk"), ("max", "1mo")), ends):
            rows = {min(end(e), today): v for e, v in closes(sym, period, interval)[0]}
            parts[sym].append({e: v / fx[max(bisect_right(days, e) - 1, 0)][1] for e, v in rows.items()})
        base[sym] = [v for e, v in sorted(parts[sym][2].items()) if e <= start][-1]
    out = []
    for n in range(3):
        value, rows = {}, []
        for e in sorted({e for p in parts.values() for e in p[n]}):
            value.update({s: p[n][e] / base[s] for s, p in parts.items() if e in p[n]})
            if len(value) == len(base) and e >= start:
                rows.append((e, 100 * sum(value.values()) / len(base)))
        out.append(rows)
    return out, base


def basket_quote(it, base, q):
    """Letzter Stand und Tagesveraenderung des Korbs mit den aktuellen Wechselkursen."""
    rows = {s: closes(s, "1mo", "1d")[0] for s in it["korb"]}
    day = max(r[-1][0] for r in rows.values())

    def value(limit, now):
        total = 0
        for s, code in it["korb"].items():
            fx = q[f"EUR{code}=X"]
            rate = fx["cur"] if now else fx["cur"] / (1 + fx["pct"] / 100)
            total += [v for e, v in rows[s] if e <= limit][-1] / rate / base[s]
        return 100 * total / len(base)
    before = value(day - 1, False)
    return [(day - 1, before), (day, value(day, True))]


def kraken(it, minutes):
    """Schlusskurse der Boerse Kraken: hoechstens 720 Tage bzw. Wochen. Yahoo rundet winzige Kurse zu grob."""
    j = fetch(KRAKEN.format(it["kraken"], minutes))
    rows = next((v for k, v in (j.get("result") or {}).items() if k != "last"), None)
    if not rows:
        raise RuntimeError(f"Kraken: {j.get('error')}")
    today = int(time.time() // 86400)
    return [(min(int(r[0]) // 86400 + minutes // 1440 - 1, today), float(r[4]) * it.get("mal", 1)) for r in rows]


def history(items):
    old = {e["sym"]: e for e in load("history.json", {"indices": []})["indices"]}
    today = int(time.time() // 86400)
    cutoff = today - HIST_YEARS * 365
    out, missing, failed, rates = [], [], 0, ecb_rates(items)
    for it in items:
        sym = it["sym"]
        try:
            if it.get("ecb"):
                d, w, m = ecb_series(it["ecb"], rates)
            elif it.get("usd"):
                try:
                    d, w, m = usd_series(it["usd"], rates)
                except Exception as exc:  # noqa: BLE001
                    if sym in old or it["usd"] not in OFFICIAL:
                        raise
                    print(f"ERSATZ  {sym:10} Yahoo statt Zentralbank: {exc}")
                    d, w, m = usd_series(it["usd"], rates, official=False)
                    it = {**it, "quelle": "Yahoo Finance, umgerechnet mit dem EUR/USD-Kurs der Europäischen Zentralbank"}
            elif it.get("korb"):
                (d, w, m), base = basket(it, rates)
                it = {**it, "basis": base}
            elif it.get("kraken"):
                d, w = kraken(it, 1440), kraken(it, 10080)
                m = monthly(w)
            else:
                d, _ = closes(sym, "2y", "1d")
                w, _ = closes(sym, "10y", "1wk")
                m, _ = closes(sym, "max", "1mo")
                m = monthly([r for r in m if r[0] >= cutoff])
                if it.get("fonds"):
                    d, w, m = clean(d, w, m)
            out.append({**it, "f": today, "d": pack(d, False), "w": pack(w, True), "m": pack(m, True)})
            print(f"OK      {sym:10} Tage {len(d)}, Wochen {len(w)}, Monate {len(m)}")
        except Exception as exc:  # noqa: BLE001
            failed += 1
            if sym in old:
                seen = old[sym].get("f", today)
                out.append({**old[sym], **it, "f": seen})
                # einzelne Aussetzer sind normal: erst melden, wenn der alte Stand zu alt wird
                if today - seen > (10 if it.get("usd") else 3):
                    missing.append(sym)
            print(f"FEHLER  {sym:10} {exc}")
        if not it.get("ecb"):
            time.sleep(1)
    if failed < len(items):
        save("history.json", {"generated": int(time.time()), "indices": out})
    return missing + ([f"Historie: {failed} Ausfaelle"] if failed > len(items) // 5 else [])


def live(rows, day, meta_day, price, change):
    """Ist Yahoos Kursangabe brauchbar? Sonst gelten die beiden letzten Schlusskurse.

    Bei Rohstoffen ist sie oft veraltet, gehoert zu einem anderen Liefermonat oder misst
    nur die Bewegung nach der Abrechnung. Am Tag eines Kontraktwechsels ist dagegen nur
    sie richtig, weil sie denselben Kontrakt vergleicht.
    """
    if meta_day < day or not change:
        return False
    if meta_day > day:
        return True
    close = rows[-1][1]
    before = price / (1 + change / 100)
    return abs(price / close - 1) < 0.0005 and abs(before / close - 1) > 0.00005


def quotes(items):
    before = load("quotes.json", {"q": {}, "generated": 0})
    q, now = before["q"], int(time.time())
    missing, failed = [], []
    bases = {e["sym"]: e["basis"] for e in load("history.json", {"indices": []})["indices"] if e.get("basis")}
    for it in items:
        sym = it["sym"]
        if it.get("tag"):           # nur amtlicher Tageskurs, kommt mit der Historie
            continue
        if it.get("korb") and sym not in bases:   # neuer Korb: die Historie desselben Laufs legt ihn an
            continue
        try:
            rows, meta = (basket_quote(it, bases[sym], q), {}) if it.get("korb") else (kraken(it, 1440), {}) if it.get("kraken") else closes(sym, "1mo", "1d")  # "5d" ist bei Terminkontrakten oft leer
            day, cur = rows[-1]
            pct = (cur / rows[-2][1] - 1) * 100
            if meta.get("regularMarketPrice") and meta.get("regularMarketTime"):
                stamp = meta["regularMarketTime"]
                if isinstance(stamp, (int, float)):  # je nach yfinance-Version Zahl oder Zeitstempel
                    tz = ZoneInfo(meta.get("exchangeTimezoneName") or "UTC")
                    stamp = datetime.fromtimestamp(stamp, tz)
                meta_day = stamp.date().toordinal() - EPOCH
                price = float(meta["regularMarketPrice"])
                change = float(meta.get("regularMarketChangePercent") or 0)
                if live(rows, day, meta_day, price, change):
                    day, cur, pct = meta_day, price, change
            q[sym] = {"cur": round(cur, digits(cur)), "pct": round(float(pct), 3), "day": day, "t": now}
            for src, dst in (("fiftyTwoWeekHigh", "hi52"), ("fiftyTwoWeekLow", "lo52")):
                if sym.startswith("^") and meta.get(src):
                    q[sym][dst] = round(float(meta[src]), 2)
            print(f"OK      {sym:10} {cur:12.4f} {q[sym]['pct']:+.2f} %")
        except Exception as exc:  # noqa: BLE001
            failed.append(sym)
            if sym in q:                # einzelne Aussetzer sind normal: erst nach zwei Tagen melden
                q[sym].setdefault("t", before["generated"])
                if now - q[sym]["t"] > 2 * 86400:
                    missing.append(sym)
            print(f"FEHLER  {sym:10} {exc}")
        time.sleep(0.25)
    if len(failed) < len(items):
        save("quotes.json", {"generated": int(time.time()), "fehlt": failed, "q": q})
    return missing + ([f"Kurse: {len(failed)} Ausfaelle"] if len(failed) > len(items) // 5 else [])


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    cfg = json.loads((ROOT / "config" / "instruments.json").read_text(encoding="utf-8"))
    items = [it for group in cfg.values() for it in group]
    missing = set(quotes(items))
    if mode == "all":
        missing |= set(history(items))
        sys.path.insert(0, str(ROOT))
        import makro
        missing |= set(makro.run(DATA / "macro.json"))
    print("Fehlend:", ", ".join(sorted(missing)) or "nichts")
    return 1 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
