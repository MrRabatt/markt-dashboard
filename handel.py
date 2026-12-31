"""Einkaufspreise, Energie, Fracht, Zoelle und Arbeitskosten. Wird von makro.py eingelesen.

Alle Quellen sind frei und brauchen kein Konto. Faellt eine aus, bleibt ihr alter Stand erhalten.
"""
import csv
import io
import json
import re
import time
from datetime import date, datetime
from zoneinfo import ZoneInfo

import openpyxl

import makro as m

AGRI = "https://api.tech.ec.europa.eu/agrifood/api/"
WB_PAGE = "https://www.worldbank.org/en/research/commodity-markets"
WB_FILE = ("https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/"
           "related/CMO-Historical-Data-Monthly.xlsx")
SMARD = "https://www.smard.de/app/chart_data/{0}/DE/{1}.json"
STROM = "https://api.energy-charts.info/price?bzn={}&start=2018-10-01&end={}"
GSCPI = "https://www.newyorkfed.org/medialibrary/research/interactives/data/gscpi/gscpi_interactive_data.csv"
TPU = "https://www.matteoiacoviello.com/tpu_files/tpu_web_latest.xlsx"
ZOLL = ("https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/mts/mts_table_4"
        "?filter=classification_desc:eq:Customs%20Duties&fields=record_date,current_month_gross_rcpt_amt"
        "&sort=record_date&page[size]=1000")
IMPORT_US = "https://api.db.nomics.world/v22/series/BEA/NIPA-T10105/A255RC-Q?observations=1"
SALZ = ("https://ec.europa.eu/eurostat/api/comext/dissemination/statistics/1.0/data/ds-045409?format=JSON&lang=EN"
        "&freq=M&reporter=DE&partner=WORLD&product=2501&flow=1&indicators=VALUE_IN_EUROS"
        "&indicators=QUANTITY_IN_100KG&sinceTimePeriod=2002-01")
DREWRY = "https://agtransport.usda.gov/resource/dtp5-fwp8.json?$limit=5000&$order=date"
LOHN = "OECD.ELS.SAE,DSD_EARNINGS@AV_AN_WAGE,1.0/.WG.USD_PPP....."

_agri_last = [0.0]


def number(text):
    """'€47.30', '€260,50' und '€1,234.50' -> Zahl."""
    t = re.sub(r"[^0-9.,-]", "", str(text))
    if "," in t:
        t = t.replace(",", "") if "." in t else t.replace(",", ".")
    return float(t)


def agri(path, area, keep=lambda r: True):
    """Preise der EU-Kommission. Der Dienst drosselt, deshalb mit Abstand abfragen."""
    url = AGRI + path
    if url in m._failed:
        raise m._failed[url]
    if url not in m._cache:
        for wait in (20, 45, None):
            time.sleep(max(0.0, 8 - (time.time() - _agri_last[0])))
            try:
                r = m.requests.get(url, timeout=(10, 40), headers={"User-Agent": "markt-dashboard/1.0"})
                _agri_last[0] = time.time()
                r.raise_for_status()
                m._cache[url] = r
                break
            except m.requests.RequestException as exc:
                if wait is None:
                    m._failed[url] = exc
                    raise
                time.sleep(wait)
    out = {}
    for r in json.loads(m._cache[url].text):
        if r["memberStateCode"][:2] == area and r.get("price") and keep(r):
            d, mo, y = r["endDate"].split("/")
            out[min(m.day(f"{y}-{mo}-{d}"), m.TODAY)] = number(r["price"])
    return sorted(out.items())


OLIVE = ("oliveOil/prices?memberStateCodes=ES,IT&products=Extra%20virgin%20olive%20oil%20(up%20to%200.8%25)"
         "&markets=Average%20national%20price")
RAPS = "oilseeds/prices?memberStateCodes=DE&products=Rapeseed&markets=National%20Average"


def worldbank(name):
    """Monatspreise der Weltbank. Die Adresse der Datei wechselt etwa jaehrlich, die Seite nennt die aktuelle."""
    try:
        hit = re.search(r"https?:[^\"'\s]*CMO-Historical-Data-Monthly\.xlsx", m.get(WB_PAGE).text)
        url = hit.group(0) if hit else WB_FILE
    except m.requests.RequestException:
        url = WB_FILE
    if "weltbank" not in m._cache:
        ws = openpyxl.load_workbook(io.BytesIO(m.get(url).content), data_only=True, read_only=True)["Monthly Prices"]
        m._cache["weltbank"] = list(ws.iter_rows(values_only=True))
    rows = m._cache["weltbank"]
    head = next(r for r in rows if r and name in [str(c or "").strip(" *") for c in r])
    col = [str(c or "").strip(" *") for c in head].index(name)
    return [(m.month_end(str(r[0]).replace("M", "-")), float(r[col])) for r in rows
            if re.fullmatch(r"\d{4}M\d\d", str(r[0] or "")) and isinstance(r[col], (int, float))]


def ppi(nace):
    q = ("geo=DE&geo=EA21&s_adj=NSA&unit=I21&indic_bt=PRC_PRR&nace_r2=C1061&nace_r2=C1712&nace_r2=C1721"
         "&nace_r2=C2016&nace_r2=C2222&nace_r2=D351")
    return lambda geo: estat("sts_inpp_m", q, m.START, geo=geo, nace_r2=nace)


def estat(dataset, query, since, **want):
    """Eine Reihe aus einer Eurostat-Antwort mit mehreren Dimensionen."""
    j = json.loads(m.get(m.ESTAT.format(dataset, query, since)).text)
    pos, step = 0, 1
    for name, size in zip(reversed(j["id"]), reversed(j["size"])):
        if name == "time":
            tstep = step
        elif name in want:
            pos += j["dimension"][name]["category"]["index"][want[name]] * step
        step *= size
    out = []
    for t, i in j["dimension"]["time"]["category"]["index"].items():
        v = j["value"].get(str(pos + i * tstep))
        if v is not None:
            out.append((m.month_end(t if "-" in t else t + "-12"), float(v)))
    return sorted(out)


def service(nace):
    return estat("sts_sepp_q", "geo=DE&s_adj=NSA&unit=I21&indic_bt=PRC_PRR&nace_r2=H49&nace_r2=H50"
                 "&nace_r2=H51&nace_r2=H52", "1997-Q1", geo="DE", nace_r2=nace)


def hourly(geo):
    return estat("lc_lci_lev", "unit=EUR&lcstruct=D1_D4_MD5&nace_r2=B-S_X_O", "2004", geo=geo)


def strom(zone, n=30):
    """Boersenstrompreis: Schnitt der letzten 30 Tage, weil einzelne Tage stark schwanken."""
    try:
        mean = smard({"DE-LU": 4169, "FR": 254}[zone])
    except Exception as exc:  # noqa: BLE001
        print(f"ERSATZ  Strom {zone}: Energy-Charts statt SMARD ({type(exc).__name__})")
        mean = energy_charts(zone)
    return [(mean[i][0], sum(v for _, v in mean[i - n + 1:i + 1]) / n) for i in range(n - 1, len(mean))]


def smard(number):
    """Tagesmittel der Bundesnetzagentur, je Jahr eine Datei. Deutschland ist erst seit Oktober 2018 ein eigenes Gebiet."""
    tz, out = ZoneInfo("Europe/Berlin"), {}
    for t in m.get(SMARD.format(number, "index_day")).json()["timestamps"]:
        if datetime.fromtimestamp(t / 1000, tz).year >= 2018:
            for s, p in m.get(SMARD.format(number, f"{number}_DE_day_{t}")).json()["series"]:
                d = datetime.fromtimestamp(s / 1000, tz).date()
                if p is not None and d >= date(2018, 10, 1) and d.toordinal() - m.EPOCH <= m.TODAY:
                    out[d.toordinal() - m.EPOCH] = float(p)
    return sorted(out.items())


def energy_charts(zone):
    url = STROM.format(zone, date.today())
    if url not in m._cache:
        time.sleep(3)
    j = m.get(url).json()
    tz, days = ZoneInfo("Europe/Berlin"), {}
    for s, p in zip(j["unix_seconds"], j["price"]):
        if p is not None:
            days.setdefault(datetime.fromtimestamp(s, tz).date().toordinal() - m.EPOCH, []).append(p)
    return [(d, sum(v) / len(v)) for d, v in sorted(days.items()) if d <= m.TODAY and len(v) >= 20]


def gscpi():
    out = []
    for r in csv.reader(io.StringIO(m.get(GSCPI).text)):
        v = [x for x in r[1:] if x and not x.startswith("#")]
        if r and re.fullmatch(r"\d{1,2}-[A-Za-z]{3}-\d\d", r[0]) and v:
            out.append((datetime.strptime(r[0], "%d-%b-%y").toordinal() - m.EPOCH, float(v[-1])))   # neuester Stand
    return sorted(out)


def tpu():
    ws = openpyxl.load_workbook(io.BytesIO(m.get(TPU).content), data_only=True, read_only=True)["TPU_MONTHLY"]
    rows = list(ws.iter_rows(values_only=True))
    c = rows[0].index("TPU")
    return [(m.month_end(r[0].strftime("%Y-%m")), float(r[c])) for r in rows[1:]
            if isinstance(r[0], datetime) and isinstance(r[c], (int, float))]


def tariff_us():
    """Zolleinnahmen (brutto, vor Erstattungen) in Prozent der Wareneinfuhr, Schnitt ueber drei Monate."""
    doc = m.get(IMPORT_US).json()["series"]["docs"][0]
    imp = [(m.month_end(p), v * 1e6 / 12) for p, v in zip(doc["period"], doc["value"]) if isinstance(v, (int, float))]
    rows = [(m.day(r["record_date"]), float(r["current_month_gross_rcpt_amt"]))
            for r in m.get(ZOLL).json()["data"] if r["current_month_gross_rcpt_amt"] not in (None, "null", "")]
    out = []
    for i in range(2, len(rows)):
        d = rows[i][0]
        base = next((v for e, v in imp if e >= d), imp[-1][1])        # Quartal, in dem der Monat liegt
        out.append((d, sum(v for _, v in rows[i - 2:i + 1]) / 3 / base * 100))
    return out


def salt():
    """Durchschnittlicher Einfuhrpreis: Wert durch Menge, Euro je Tonne, Schnitt ueber drei Monate."""
    j = json.loads(m.get(SALZ).text)
    times = j["dimension"]["time"]["category"]["index"]
    ind = j["dimension"]["indicators"]["category"]["index"]
    n = len(times)
    rows = []
    for t, i in sorted(times.items()):
        v = j["value"].get(str(ind["VALUE_IN_EUROS"] * n + i))
        q = j["value"].get(str(ind["QUANTITY_IN_100KG"] * n + i))
        if v and q:
            rows.append((m.month_end(t), float(v), float(q)))
    return [(rows[i][0], sum(r[1] for r in rows[i - 2:i + 1]) / sum(r[2] for r in rows[i - 2:i + 1]) * 10)
            for i in range(2, len(rows))]


def container(origin):
    """Frachtrate fuer einen 20-Fuss-Container (1 TEU) nach Shanghai, von Drewry ueber das US-Agrarministerium."""
    return sorted((m.month_end(r["date"][:7]), float(r["rate"])) for r in m.get(DREWRY).json()
                  if r["container_size"].startswith("20ft") and origin in r["origin"]
                  and r["destination_country"] == "Shanghai" and r.get("rate"))


def wage(area):
    return sorted((m.month_end(r["TIME_PERIOD"] + "-12"), float(r["OBS_VALUE"])) for r in
                  csv.DictReader(io.StringIO(m.get(m.OECD.format(LOHN)).text)) if r["REF_AREA"] == area and r["OBS_VALUE"])


SERIES = {
    "milch.de": lambda: agri("rawMilk/prices?memberStateCodes=DE,EU&products=Raw%20milk", "DE"),
    "milch.ea": lambda: agri("rawMilk/prices?memberStateCodes=DE,EU&products=Raw%20milk", "EU"),
    "buttereu.de": lambda: agri("dairy/prices?memberStateCodes=DE,EU&products=BUTTER", "DE"),
    "buttereu.ea": lambda: agri("dairy/prices?memberStateCodes=DE,EU&products=BUTTER", "EU"),
    "olive.es": lambda: agri(OLIVE, "ES"),
    "olive.it": lambda: agri(OLIVE, "IT"),
    "raps.de": lambda: agri(RAPS, "DE", lambda r: r["marketStage"] == "DEPSILO" and r["productType"] == "Standard"),
    "oel.palm": lambda: worldbank("Palm oil"),
    "oel.soja": lambda: worldbank("Soybean oil"),
    "oel.raps": lambda: worldbank("Rapeseed oil"),
    "oel.sonne": lambda: worldbank("Sunflower oil"),
    "baumwolle.welt": lambda: worldbank("Cotton, A Index"),
    "kautschuk.welt": lambda: worldbank("Rubber, TSR20"),
    "duenger.welt": lambda: worldbank("Urea"),
    "zink.welt": lambda: worldbank("Zinc"),
    "kohle.aus": lambda: worldbank("Coal, Australian"),
    "kohle.zaf": lambda: worldbank("Coal, South African"),
    "salz.de": salt,
    "container.la": lambda: container("Los Angeles"),
    "container.chi": lambda: container("Chicago"),
    "strom.de": lambda: strom("DE-LU"),
    "strom.fr": lambda: strom("FR"),
    "stromind.de": lambda: ppi("D351")("DE"),
    "fracht.land": lambda: service("H49"),
    "fracht.see": lambda: service("H50"),
    "fracht.luft": lambda: service("H51"),
    "fracht.lager": lambda: service("H52"),
    "massengut.us": lambda: m.yahoo("BDRY"),
    "lieferkette.us": gscpi,
    "zollsatz.us": tariff_us,
    "tpu.us": tpu,
}
for _id, _nace in (("mehl", "C1061"), ("papier", "C1712"), ("karton", "C1721"), ("kunststoff", "C2016"), ("kverpack", "C2222")):
    SERIES[_id + ".de"] = lambda n=_nace: ppi(n)("DE")
    SERIES[_id + ".ea"] = lambda n=_nace: ppi(n)("EA21")
for _c in "EU27_2020 DE FR IT ES NL BE AT DK PT CZ PL HU RO BG".split():
    SERIES["stdlohn." + _c] = lambda c=_c: hourly(c)
for _c in "USA CHE DEU CAN GBR KOR FRA TUR ITA JPN POL MEX".split():
    SERIES["jahrlohn." + _c] = lambda c=_c: wage(c)
