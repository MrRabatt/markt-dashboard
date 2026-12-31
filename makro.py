"""Marktindikatoren fuer data/macro.json. Alle Quellen sind ohne Konto und kostenlos.

Wird von scripts/fetch_data.py im vollstaendigen Lauf aufgerufen. Faellt eine Quelle aus,
bleibt ihr letzter Stand erhalten. Gemeldet wird das erst, wenn er zu alt wird.
"""
import calendar
import csv
import io
import json
import math
import time
from datetime import date, datetime

import requests

EPOCH = 719163
START = "1997-01"
MAX_AGE_DAYS = 6
OPTIONAL = {"ifo.de"}     # Ausfall wird notiert, macht den Lauf aber nicht rot
TODAY = date.today().toordinal() - EPOCH

ECB = "https://data-api.ecb.europa.eu/service/data/{}?format=csvdata&detail=dataonly"
BUBA = ("https://api.statistiken.bundesbank.de/rest/data/BBSIS/"
        "D.I.ZST.ZI.EUR.S1311.B.A604.{}.R.A.A._Z._Z.A?format=csv")
ESTAT = ("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{}"
         "?format=JSON&lang=EN&{}&sinceTimePeriod={}")
OECD = "https://sdmx.oecd.org/public/rest/data/{}?startPeriod=" + START + "&format=csvfile"
MONATE = ("januar februar maerz april mai juni juli august september oktober "
          "november dezember").split()

_cache = {}
_failed = {}               # Adresse -> Fehler: je Lauf nicht mehrfach auf dieselbe tote Quelle warten
BUDGET = 14 * 60           # Sekunden, danach werden die uebrigen Reihen aus handel.py, demografie.py und wirtschaft.py ausgelassen


def get(url):
    """Antworttext, je Lauf nur einmal geholt, mit zwei Wiederholungen."""
    if url in _failed:
        raise _failed[url]
    if url not in _cache:
        for wait in (3, 15, None):
            try:
                r = requests.get(url, timeout=(10, 40), headers={"User-Agent": "markt-dashboard/1.0"})
                r.raise_for_status()
                _cache[url] = r
                break
            except requests.RequestException as exc:
                if wait is None:
                    _failed[url] = exc
                    raise
                time.sleep(wait)
    return _cache[url]


def day(iso):
    return date.fromisoformat(iso[:10]).toordinal() - EPOCH


def month_end(period):
    """'2026-11' oder '2026-Q3' -> letzter Tag des Zeitraums, hoechstens heute."""
    y, m = period.split("-")
    y, m = int(y), int(m[1:]) * 3 if m.startswith("Q") else int(m)
    return min(date(y, m, calendar.monthrange(y, m)[1]).toordinal() - EPOCH, TODAY)


# ---------------------------------------------------------------- Quellen

def ecb(key, area, daily=False):
    rows = csv.DictReader(io.StringIO(get(ECB.format(key)).text))
    conv = day if daily else month_end
    return [(conv(r["TIME_PERIOD"]), float(r["OBS_VALUE"])) for r in rows
            if r["REF_AREA"] == area and r["OBS_VALUE"] not in ("", "NaN")]


def bundesbank(term):
    out = []
    for line in get(BUBA.format(term)).text.splitlines():
        p = line.split(";")
        if len(p) > 1 and len(p[0]) == 10 and p[0][4:5] == "-" and p[1] not in (".", ""):
            out.append((day(p[0]), float(p[1].replace(",", "."))))
    return out


def eurostat(dataset, query, geo, since=START):
    j = json.loads(get(ESTAT.format(dataset, query, since)).text)
    geos = j["dimension"]["geo"]["category"]["index"]
    times = j["dimension"]["time"]["category"]["index"]
    base = geos[geo] * len(times)
    return [(month_end(t), float(j["value"][str(base + i)]))
            for t, i in sorted(times.items(), key=lambda x: x[1]) if str(base + i) in j["value"]]


def oecd(key, area, measure=None):
    rows = csv.DictReader(io.StringIO(get(OECD.format(key)).text))
    return [(month_end(r["TIME_PERIOD"]), float(r["OBS_VALUE"])) for r in rows
            if r["REF_AREA"] == area and (measure is None or r["MEASURE"] == measure) and r["OBS_VALUE"]]


def fed():
    url = ("https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json"
           f"?startDate=2000-07-01&endDate={date.today()}")
    out = []
    for r in get(url).json()["refRates"]:
        v = r.get("targetRateTo") or r.get("targetRateFrom")   # vor 2008 gab es nur einen Zielwert
        if v is not None:
            out.append((day(r["effectiveDate"]), float(v)))
    return out


def freddie():
    rows = csv.DictReader(io.StringIO(get("https://www.freddiemac.com/pmms/docs/PMMS_history.csv").text))
    return [(datetime.strptime(r["date"].strip(), "%m/%d/%Y").toordinal() - EPOCH, float(r["pmms30"]))
            for r in rows if (r["pmms30"] or "").strip()]


def ifo():
    """Die Datei heisst jeden Monat anders, deshalb vom aktuellen Monat rueckwaerts suchen."""
    import openpyxl
    y, m, seen = date.today().year, date.today().month, []
    for _ in range(3):
        names = [MONATE[m - 1]] + (["märz"] if m == 3 else [])
        for name in names:
            r = requests.get(f"https://www.ifo.de/download/ifo-geschaeftsklima-{name}-{y}", timeout=(10, 30),
                             headers={"User-Agent": "markt-dashboard/1.0"})
            seen.append(f"{name}: {r.status_code} {r.headers.get('content-type', '')[:40]}")
            if r.ok and r.content[:2] == b"PK":
                ws = openpyxl.load_workbook(io.BytesIO(r.content), data_only=True).worksheets[0]
                out = []
                for a, b in ws.iter_rows(max_col=2, values_only=True):
                    a = str(a or "").strip()
                    if len(a) == 7 and a[2] == "/" and isinstance(b, (int, float)):
                        out.append((month_end(f"{a[3:]}-{a[:2]}"), float(b)))
                return out
        y, m = (y, m - 1) if m > 1 else (y - 1, 12)
    raise RuntimeError("keine ifo-Datei: " + "; ".join(seen))


def shiller():
    text = get("https://raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv").text
    return [(month_end(r["Date"][:7]), float(r["PE10"])) for r in csv.DictReader(io.StringIO(text)) if r["PE10"]]


def bigmac():
    """Ueber- oder Unterbewertung des Euro zum Dollar in Prozent."""
    text = get("https://raw.githubusercontent.com/TheEconomist/big-mac-data/master/"
               "output-data/big-mac-raw-index.csv").text
    return [(day(r["date"]), float(r["USD"]) * 100) for r in csv.DictReader(io.StringIO(text))
            if r["iso_a3"] == "EUZ" and r["USD"]]


def bigmac_price(area):
    """Preis eines Big Mac in Landeswaehrung. Deutschland: bis 1999 in D-Mark (umgerechnet), dann erst wieder ab 2011."""
    old = get("https://raw.githubusercontent.com/TheEconomist/big-mac-data/master/"
              "source-data/big-mac-historical-source-data.csv").text.replace("\r\n", "\n").replace("\r", "\n")
    rows = [(day(r["date"][:10]), float(r["local_price"]) / (1.95583 if r["currency_code"] == "DEM" else 1))
            for r in csv.DictReader(io.StringIO(old)) if r["iso_a3"] == area and r["local_price"]]
    if area == "USA":
        rows.append((day("1967-04-22"), 0.45))      # Einfuehrungspreis in Uniontown, laut history.com
    text = get("https://raw.githubusercontent.com/TheEconomist/big-mac-data/master/"
               "source-data/big-mac-source-data-v2.csv").text
    return rows + [(day(r["date"]), float(r["local_price"])) for r in csv.DictReader(io.StringIO(text))
                   if r["iso_a3"] == area and r["local_price"]]


def yahoo(sym):
    if sym not in _cache:
        import yfinance as yf
        for wait in (5, 20, None):
            try:
                c = yf.Ticker(sym).history(period="max", interval="1d", auto_adjust=False)["Close"].dropna()
                if len(c) < 100:
                    raise RuntimeError(f"nur {len(c)} Werte")
                _cache[sym] = [(i.date().toordinal() - EPOCH, float(v)) for i, v in c.items()]
                break
            except Exception:  # noqa: BLE001
                if wait is None:
                    raise
                time.sleep(wait)
    return _cache[sym]


def spread(a, b):
    b = dict(b)
    return [(d, v - b[d]) for d, v in a if d in b]


def swing(sym, n=30):
    """Tatsaechliche Schwankung der letzten 30 Handelstage, aufs Jahr hochgerechnet."""
    p = yahoo(sym)
    r = [math.log(p[i][1] / p[i - 1][1]) for i in range(1, len(p))]
    out = []
    for i in range(n, len(r) + 1):
        w = r[i - n:i]
        m = sum(w) / n
        out.append((p[i][0], math.sqrt(sum((x - m) ** 2 for x in w) / (n - 1) * 252) * 100))
    return out


def ratio(caps, gdp):
    """Boersenwert in Prozent der Wirtschaftsleistung; gdp: [(Tag, Jahreswert)], aufsteigend."""
    out, k = [], -1
    for d, v in caps:
        while k + 1 < len(gdp) and gdp[k + 1][0] <= d:
            k += 1
        if k >= 0:
            out.append((d, v / gdp[k][1] * 100))
    return out


def buffett_us():
    doc = get("https://api.db.nomics.world/v22/series/BEA/NIPA-T10105/A191RC-Q?observations=1").json()
    doc = doc["series"]["docs"][0]
    gdp = [(month_end(p), v / 1000) for p, v in zip(doc["period"], doc["value"]) if isinstance(v, (int, float))]
    return ratio(yahoo("^W5000"), gdp)      # ein Indexpunkt entspricht rund 1 Mrd. US-$


def buffett_eu(area, geo):
    q = eurostat("namq_10_gdp", "geo=DE&geo=EA21&s_adj=SCA&na_item=B1GQ&unit=CP_MEUR", geo, "1996-Q1")
    gdp = [(q[i][0], sum(v for _, v in q[i - 3:i + 1])) for i in range(3, len(q))]
    return ratio(ecb("CSEC/M.N.DE+U2.W0.S1.S1.N.L.LE.F511._Z._Z.EUR._T.M.V.N._T", area), gdp)


HICP = ("prc_hicp_minr", "geo=DE&geo=EA&unit=RCH_A&coicop18=TOTAL")
UNE = ("une_rt_m", "geo=DE&geo=EA21&s_adj=SA&age=TOTAL&sex=T&unit=PC_ACT")
ESI = ("ei_bssi_m_r2", "geo=DE&geo=EA21&indic=BS-ESI-I&s_adj=SA")
CPI = "OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL,1.0/USA.M.N.CPI.PA._T.N.GY"
LFS = "OECD.SDD.TPS,DSD_LFS@DF_IALFS_UNE_M,1.0/USA..PT_LF_SUB._Z.Y._T.Y_GE15..M"
CLI = "OECD.SDD.STES,DSD_STES@DF_CLI,4.1/USA+DEU+EA20.M.BCICP+CCICP.IX._Z.AA.IX._Z.H"

SERIES = {
    "leitzins.us": fed,
    "leitzins.ea": lambda: ecb("FM/D.U2.EUR.4F.KR.DFR.LEV", "U2", True),
    "bau.us": freddie,
    "bau.ea": lambda: ecb("MIR/M.DE+U2.B.A2C.P.R.A.2250.EUR.N", "U2"),
    "bau.de": lambda: ecb("MIR/M.DE+U2.B.A2C.P.R.A.2250.EUR.N", "DE"),
    "tagesgeld.ea": lambda: ecb("MIR/M.DE+U2.B.L21.A.R.A.2250.EUR.N", "U2"),
    "tagesgeld.de": lambda: ecb("MIR/M.DE+U2.B.L21.A.R.A.2250.EUR.N", "DE"),
    "festgeld.ea": lambda: ecb("MIR/M.DE+U2.B.L22.F.R.A.2250.EUR.N", "U2"),
    "festgeld.de": lambda: ecb("MIR/M.DE+U2.B.L22.F.R.A.2250.EUR.N", "DE"),
    "rendite.us": lambda: yahoo("^TNX"),
    "rendite.de": lambda: bundesbank("R10XX"),
    "kurve.us": lambda: spread(yahoo("^TNX"), yahoo("^IRX")),
    "kurve.de": lambda: spread(bundesbank("R10XX"), bundesbank("R02XX")),
    "inflation.us": lambda: oecd(CPI, "USA"),
    "inflation.ea": lambda: eurostat(*HICP, "EA"),
    "inflation.de": lambda: eurostat(*HICP, "DE"),
    "vix.us": lambda: yahoo("^VIX"),
    "schwankung.us": lambda: swing("^GSPC"),
    "schwankung.ea": lambda: swing("^STOXX50E"),
    "schwankung.de": lambda: swing("^GDAXI"),
    "buffett.us": buffett_us,
    "buffett.ea": lambda: buffett_eu("U2", "EA21"),
    "buffett.de": lambda: buffett_eu("DE", "DE"),
    "shiller.us": shiller,
    "ifo.de": ifo,
    "esi.ea": lambda: eurostat(*ESI, "EA21"),
    "esi.de": lambda: eurostat(*ESI, "DE"),
    "industrie.us": lambda: oecd(CLI, "USA", "BCICP"),
    "industrie.ea": lambda: oecd(CLI, "EA20", "BCICP"),
    "industrie.de": lambda: oecd(CLI, "DEU", "BCICP"),
    "verbraucher.us": lambda: oecd(CLI, "USA", "CCICP"),
    "verbraucher.ea": lambda: oecd(CLI, "EA20", "CCICP"),
    "verbraucher.de": lambda: oecd(CLI, "DEU", "CCICP"),
    "arbeitslos.us": lambda: oecd(LFS, "USA"),
    "arbeitslos.ea": lambda: eurostat(*UNE, "EA21"),
    "arbeitslos.de": lambda: eurostat(*UNE, "DE"),
    "bigmac.fx": bigmac,
    "bigmacpreis.us": lambda: bigmac_price("USA"),
    "bigmacpreis.ea": lambda: bigmac_price("EUZ"),
    "bigmacpreis.de": lambda: bigmac_price("DEU"),
}


# ---------------------------------------------------------------- Ablage

def thin(rows, start=None):
    """Sortieren, Treppen auf ihre Stufen kuerzen, Tageswerte vor zwei Jahren auf Wochenwerte."""
    rows = sorted(dict(rows).items())
    first = day((start or START) + "-01")
    rows = [r for r in rows if r[0] >= first]
    steps = [r for i, r in enumerate(rows)
             if i in (0, len(rows) - 1) or r[1] != rows[i - 1][1] or r[1] != rows[i + 1][1]]
    cut, out = TODAY - 740, []
    for i, r in enumerate(steps):
        if r[0] >= cut or i + 1 == len(steps) or (r[0] + 3) // 7 != (steps[i + 1][0] + 3) // 7:
            out.append(r)
    return out


def run(path):
    """Gibt die Kennungen der Reihen zurueck, die fehlen oder zu alt sind."""
    try:
        old = json.loads(path.read_text(encoding="utf-8"))["series"]
    except (OSError, ValueError, KeyError):
        old = {}
    import demografie as demo
    import handel
    import wirtschaft as wirt
    out, bad, errors = {}, [], {}
    SERIES.update(handel.SERIES)
    SERIES.update(demo.SERIES)
    SERIES.update(wirt.SERIES)
    late = handel.SERIES.keys() | demo.SERIES.keys() | wirt.SERIES.keys()
    # Reihen mit Abrufpause: Tage und Fassung, bei neuer Fassung wird sofort neu abgerufen
    pause = {**{k: (demo.REFRESH_DAYS, demo.VERSION) for k in demo.SERIES}, **{k: (d, wirt.VERSION) for k, d in wirt.PAUSE.items()}}
    yearly_all = demo.SERIES.keys() | wirt.JAHR.keys()
    optional = OPTIONAL | {k for k in late if k not in old}    # neue Quellen: erster Ausfall wird nur notiert
    start = time.time()
    for sid, load in SERIES.items():
        yearly = sid in yearly_all
        if sid in pause and sid in old and old[sid].get("n") == pause[sid][1] and TODAY - old[sid]["f"] < pause[sid][0]:
            out[sid] = old[sid]
            continue
        try:
            if sid in late and time.time() - start > BUDGET:
                raise RuntimeError("ausgelassen, der Lauf dauert schon zu lange")
            rows = sorted(load()) if yearly else thin(load(), "1967-01" if sid.startswith("bigmacpreis.") else None)
            if len(rows) < (1 if sid.startswith("vwelt.") else 5):
                raise RuntimeError(f"nur {len(rows)} Werte")
            t0 = rows[0][0]
            out[sid] = {"f": TODAY, "t0": t0, "o": [d - t0 for d, _ in rows], "c": [round(v, 3) for _, v in rows]}
            if sid in pause:
                out[sid]["n"] = pause[sid][1]
            print(f"OK      {sid:16} {rows[-1][1]:10.2f}  Stand {date.fromordinal(rows[-1][0] + EPOCH)}"
                  f"  {len(rows)} Werte ab {date.fromordinal(t0 + EPOCH)}")
        except Exception as exc:  # noqa: BLE001
            if sid in old:
                out[sid] = old[sid]
            if sid not in optional and (sid not in old or TODAY - old[sid]["f"] > (demo.MAX_AGE_DAYS if yearly else MAX_AGE_DAYS + pause.get(sid, (0,))[0])):
                bad.append(sid)
            errors[sid] = f"{type(exc).__name__}: {str(exc)[:200]}"
            print(f"FEHLER  {sid:16} {errors[sid]}")
    if out:
        path.write_text(json.dumps({"generated": int(time.time()), "errors": errors, "series": out}, separators=(",", ":")),
                        encoding="utf-8")
    return bad
