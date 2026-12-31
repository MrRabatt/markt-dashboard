"""Wirtschaftsleistung, Aussenhandel, Bauen, Oelfoerderung und Handelsstrassen. Wird von makro.py eingelesen.

Quellen ohne Konto: Weltbank, OECD, Eurostat, US-Energiebehoerde EIA (Short-Term Energy Outlook), IWF PortWatch.
PAUSE nennt die Tage zwischen zwei Abrufen, weil sich viele Reihen nur monatlich oder jaehrlich aendern.
"""
import csv
import io
import json
import os
import time
from datetime import date
from pathlib import Path
from urllib.parse import urlencode

import makro as m

VERSION = 2                 # erhoehen, wenn sich eine Berechnung aendert: dann wird sofort neu abgerufen

LAENDER = ("USA CHN DEU JPN IND GBR FRA ITA RUS CAN BRA ESP KOR MEX AUS TUR IDN NLD SAU CHE POL").split()
HANDEL = ("USA CHN DEU GBR FRA NLD JPN SGP IND KOR ITA CHE ESP CAN MEX POL").split()
REGION = "EAS NAC ECS LCN MEA SAS SSF".split()
WB = ("https://api.worldbank.org/v2/country/{}/indicator/NY.GDP.MKTP.CD;NY.GDP.MKTP.KD.ZG;NY.GDP.PCAP.CD;NY.GNP.MKTP.CD;"
      "NE.EXP.GNFS.CD;NE.IMP.GNFS.CD?source=2&format=json&date=1990:{}&per_page=20000")
QNA = ("https://sdmx.oecd.org/public/rest/data/OECD.SDD.NAD,DSD_NAMAIN1@DF_QNA_EXPENDITURE_GROWTH_OECD,1.1/"
       "Q..USA+CHN.S1..B1GQ......GY.?startPeriod=1997-01&format=csvfile")
COMEXT = ("https://ec.europa.eu/eurostat/api/comext/dissemination/statistics/1.0/data/ds-045409?format=JSON&lang=EN"
          "&freq=M&reporter=DE&product=TOTAL&indicators=VALUE_IN_EUROS&flow=1&flow=2")
PARTNER = "US CN FR NL PL IT AT CH GB BE CZ ES HU TR".split()
STEO = "https://api.eia.gov/v2/steo/data/"      # braucht einen kostenlosen Schluessel (Secret EIA_KEY)
PORT = "https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/Daily_Chokepoints_Data/FeatureServer/0/query?"
STRASSEN = {"suez": 1, "panama": 2, "bosporus": 3, "mandeb": 4, "malakka": 5, "hormus": 6, "kap": 7, "gibraltar": 8,
            "dover": 9, "taiwan": 11}


def year_end(y):
    return date(int(y), 12, 31).toordinal() - m.EPOCH


def worldbank(indicator, area):
    """{Jahr: Wert} aus einer einzigen Abfrage fuer alle Laender und Kennzahlen."""
    if "wb" not in m._cache:
        codes = ";".join(sorted(set(LAENDER + HANDEL + REGION + ["EUU", "WLD", "IRL"])))
        table = {}
        for r in m.get(WB.format(codes, date.today().year)).json()[1]:
            if r["value"] is not None:
                table.setdefault((r["indicator"]["id"], r["countryiso3code"] or WB_ISO.get(r["country"]["id"])), {})[r["date"]] = r["value"]
        m._cache["wb"] = table
    return m._cache["wb"].get((indicator, area), {})


# Die Weltbank liefert bei Regionen kein Laenderkuerzel mit drei Buchstaben
WB_ISO = {"Z4": "EAS", "XU": "NAC", "Z7": "ECS", "ZJ": "LCN", "ZQ": "MEA", "8S": "SAS", "ZG": "SSF", "EU": "EUU", "1W": "WLD"}


def wb(indicator, area, scale=1.0):
    return sorted((year_end(y), v / scale) for y, v in worldbank(indicator, area).items())


def balance(area):
    """Ausfuhr minus Einfuhr von Waren und Dienstleistungen, Mrd. US-Dollar."""
    imp = worldbank("NE.IMP.GNFS.CD", area)
    return sorted((year_end(y), (v - imp[y]) / 1e9) for y, v in worldbank("NE.EXP.GNFS.CD", area).items() if y in imp)


def gni_gap(area):
    """Um wie viel Prozent das Nationaleinkommen ueber oder unter dem BIP liegt."""
    gdp = worldbank("NY.GDP.MKTP.CD", area)
    return sorted((year_end(y), (v / gdp[y] - 1) * 100) for y, v in worldbank("NY.GNP.MKTP.CD", area).items() if y in gdp)


def growth(area):
    return sorted((m.month_end(r["TIME_PERIOD"]), float(r["OBS_VALUE"])) for r in csv.DictReader(io.StringIO(m.get(QNA).text))
                  if r["REF_AREA"] == area and r["TRANSFORMATION"] == "GY" and r["ADJUSTMENT"] == "Y" and r["OBS_VALUE"])


def growth_eu(geo):
    return m.eurostat("namq_10_gdp", "geo=DE&geo=EA21&s_adj=SCA&na_item=B1GQ&unit=CLV_PCH_SM", geo, "1997-Q1")


def trade(flow, partner, since):
    """Warenhandel Deutschlands in Mrd. Euro je Monat; flow 1 = Einfuhr, 2 = Ausfuhr."""
    who = "&partner=WORLD" if partner == "WORLD" else "".join("&partner=" + p for p in PARTNER)
    j = json.loads(m.get(f"{COMEXT}{who}&sinceTimePeriod={since}").text)
    want, pos, step = {"flow": str(flow), "partner": partner}, 0, 1
    for name, size in zip(reversed(j["id"]), reversed(j["size"])):
        if name == "time":
            tstep = step
        elif name in want:
            pos += j["dimension"][name]["category"]["index"][want[name]] * step
        step *= size
    out = []
    for t, i in sorted(j["dimension"]["time"]["category"]["index"].items()):
        v = j["value"].get(str(pos + i * tstep))
        if v:
            out.append((m.month_end(t), float(v) / 1e9))
    return out


def rolling(rows, n, mean=False):
    return [(rows[i][0], sum(v for _, v in rows[i - n + 1:i + 1]) / (n if mean else 1)) for i in range(n - 1, len(rows))]


def surplus():
    imp = dict(trade(1, "WORLD", "2002-01"))
    return rolling([(d, v - imp[d]) for d, v in trade(2, "WORLD", "2002-01") if d in imp], 3, True)


def based(rows):
    """Index auf den Durchschnitt des Jahres 2021 = 100 umrechnen."""
    a, b = date(2021, 1, 1).toordinal() - m.EPOCH, date(2021, 12, 31).toordinal() - m.EPOCH
    year = [v for d, v in rows if a <= d <= b]
    return [(d, v / (sum(year) / len(year)) * 100) for d, v in rows]


def eia_api(key, names):
    """Neue Werte ueber die Schnittstelle der EIA. Fehler ohne Adresse weitergeben, darin steht der Schluessel."""
    ask = [("api_key", key), ("frequency", "monthly"), ("data[0]", "value"), ("start", f"{date.today().year - 2}-01"),
           ("sort[0][column]", "period"), ("sort[0][direction]", "asc"), ("length", "5000")]
    ask += [("facets[seriesId][]", n) for n in names]
    for wait in (5, 20, None):
        status = "keine Antwort"
        try:
            r = m.requests.get(STEO, params=ask, timeout=(10, 40), headers={"User-Agent": "markt-dashboard/1.0"})
            status = f"HTTP {r.status_code}"
            if r.status_code == 200:
                return r.json()["response"]["data"]
        except Exception as exc:  # noqa: BLE001
            status = type(exc).__name__
        if wait is None or status in ("HTTP 401", "HTTP 403"):
            break
        time.sleep(wait)
    raise RuntimeError("EIA-Schnittstelle: " + status)


def steo(sid):
    """Mio. Barrel je Tag. Grundlage ist oel.json (Ausgabe vom Dezember 2026), weil die EIA den Abruf ihrer Datei
    von GitHub ablehnt. Mit dem Secret EIA_KEY kommen neue Werte dazu. Prognosen ab dem laufenden Monat bleiben weg."""
    if "steo" not in m._cache:
        base = json.loads((Path(__file__).resolve().parent / "oel.json").read_text(encoding="utf-8"))
        y0, m0 = int(base["ab"][:4]), int(base["ab"][4:])
        table = {n: {f"{y0 + (m0 - 1 + i) // 12}-{(m0 - 1 + i) % 12 + 1:02d}": v for i, v in enumerate(values)}
                 for n, values in base["reihen"].items()}
        key = os.environ.get("EIA_KEY", "").strip()
        if key:
            now = date.today().strftime("%Y-%m")
            try:
                fresh = eia_api(key, sorted(table))
            except RuntimeError as exc:
                m._cache["steo"] = exc              # nicht fuer jede Reihe erneut versuchen
                raise
            for r in fresh:
                if r["value"] is not None and r["period"] < now:
                    table[r["seriesId"]][r["period"]] = float(r["value"])
        m._cache["steo"] = {n: sorted((m.month_end(p), v) for p, v in t.items()) for n, t in table.items()}
    if isinstance(m._cache["steo"], RuntimeError):
        raise m._cache["steo"]
    return m._cache["steo"][sid.removesuffix(".M")]


def ships(number):
    """Durchschnittliche Zahl der Handelsschiffe pro Tag je Monat, angebrochene Monate ab 20 Tagen."""
    if "port" not in m._cache:
        stat = [{"statisticType": "avg", "onStatisticField": "n_total", "outStatisticFieldName": "schiffe"},
                {"statisticType": "count", "onStatisticField": "n_total", "outStatisticFieldName": "tage"}]
        ids = ",".join(f"'chokepoint{n}'" for n in STRASSEN.values())
        j = m.get(PORT + urlencode({"f": "json", "where": f"portid IN ({ids})", "groupByFieldsForStatistics": "portid,year,month",
                                    "orderByFields": "portid,year,month", "resultRecordCount": 5000,
                                    "outStatistics": json.dumps(stat)})).json()
        if "features" not in j or j.get("exceededTransferLimit"):
            raise RuntimeError("PortWatch: " + str(j.get("error", "Antwort unvollstaendig"))[:120])
        m._cache["port"] = [f["attributes"] for f in j["features"]]
    return sorted((m.month_end(f"{r['year']}-{r['month']:02d}"), float(r["schiffe"])) for r in m._cache["port"]
                  if r["portid"] == f"chokepoint{number}" and r["tage"] >= 20)


# Kennung: Reihe der EIA. COPR = Rohoel, PAPR = Rohoel samt Fluessiggasen, Biokraftstoffen und Raffineriegewinn, PATC = Verbrauch
OIL = {"oelwelt.angebot": "STEO:PAPR_WORLD.M", "oelwelt.verbrauch": "STEO:PATC_WORLD.M",
       "oelland.usa": "STEO:COPRPUS.M", "oelland.sau": "STEO:COPR_SA.M", "oelland.rus": "STEO:COPR_RS.M",
       "oelland.irq": "STEO:COPR_IZ.M", "oelland.irn": "STEO:COPR_IR.M"}
for _a, _b in (("US", "USA"), ("SA", "SAU"), ("RS", "RUS"), ("CA", "CAN"), ("CH", "CHN"), ("BR", "BRA"), ("IZ", "IRQ"), ("TC", "ARE"),
               ("IR", "IRN"), ("KU", "KWT"), ("KZ", "KAZ"), ("NO", "NOR"), ("MX", "MEX"), ("NI", "NGA"), ("QA", "QAT"), ("VE", "VEN")):
    OIL["oelbars." + _b] = f"STEO:PAPR_{_a}.M"

GDP = "NY.GDP.MKTP.CD"
JAHR = {"bip.EUU": lambda: wb(GDP, "EUU", 1e12)}                         # Jahreswerte, ohne Kuerzung vor 1997
for _c in LAENDER:
    JAHR["bip." + _c] = lambda c=_c: wb(GDP, c, 1e12)
    JAHR["bipkopf." + _c] = lambda c=_c: wb("NY.GDP.PCAP.CD", c)
    JAHR["bipplus." + _c] = lambda c=_c: wb("NY.GDP.MKTP.KD.ZG", c)
    JAHR["bne." + _c] = lambda c=_c: wb("NY.GNP.MKTP.CD", c, 1e12)
for _c in REGION:
    JAHR["bipregion." + _c] = lambda c=_c: wb(GDP, c, 1e12)
for _c in "IRL DEU JPN FRA CHE GBR USA NLD CHN IND SAU POL AUS MEX BRA".split():
    JAHR["bneluecke." + _c] = lambda c=_c: gni_gap(c)
for _c in HANDEL:
    JAHR["export." + _c] = lambda c=_c: wb("NE.EXP.GNFS.CD", c, 1e9)
    JAHR["import." + _c] = lambda c=_c: wb("NE.IMP.GNFS.CD", c, 1e9)
    JAHR["saldo." + _c] = lambda c=_c: balance(c)

MONAT = {
    "wachstumq.us": lambda: growth("USA"),
    "wachstumq.chn": lambda: growth("CHN"),
    "wachstumq.ea": lambda: growth_eu("EA21"),
    "wachstumq.de": lambda: growth_eu("DE"),
    "aussenhandel.ex": lambda: rolling(trade(2, "WORLD", "2002-01"), 3, True),
    "aussenhandel.im": lambda: rolling(trade(1, "WORLD", "2002-01"), 3, True),
    "aussenhandel.saldo": surplus,
}
for _g, _h in (("de", "DE"), ("ea", "EA21")):
    MONAT["baupreise." + _g] = lambda g=_h: based(m.eurostat(
        "sts_copi_q", "geo=DE&geo=EA21&unit=I21&s_adj=NSA&indic_bt=PRC_PRR", g, "1997-Q1"))
    MONAT["hauspreise." + _g] = lambda g=_h: based(m.eurostat(
        "prc_hpi_q", "geo=DE&geo=EA21&unit=I15_Q&purchase=TOTAL", g, "1997-Q1"))
    MONAT["mieten." + _g] = lambda g=_h[:2]: based(m.eurostat("prc_hicp_minr", "geo=DE&geo=EA&unit=I25&coicop18=CP041", g))
    MONAT["genehmigung." + _g] = lambda g=_h: rolling(m.eurostat(
        "sts_cobp_m", "geo=DE&geo=EA21&s_adj=SCA&unit=I21&indic_bt=BPRM_DW&cpa2_1=CPA_F41001_X_410014", g), 3, True)
for _p in PARTNER:
    MONAT["partnerex." + _p] = lambda p=_p: rolling(trade(2, p, "2014-01"), 12)
    MONAT["partnerim." + _p] = lambda p=_p: rolling(trade(1, p, "2014-01"), 12)
for _k, _s in OIL.items():
    MONAT[_k] = lambda s=_s: steo(s.split(":")[1])
for _k, _n in STRASSEN.items():
    MONAT["schiffe." + _k] = lambda n=_n: ships(n)

SERIES = {**MONAT, **JAHR}
PAUSE = {**{k: 7 for k in JAHR}, **{k: 3 for k in MONAT if k.split(".")[0] in ("partnerex", "partnerim", "oelwelt", "oelland", "oelbars", "schiffe")}}
