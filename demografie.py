"""Bevoelkerung, Alter und Vermoegen fuer den Reiter Demografie. Wird von makro.py eingelesen.

Quellen ohne Konto: Our World in Data (UN, Human Mortality Database, World Inequality Database),
Europaeische Zentralbank, OECD. Die Werte aendern sich hoechstens einige Male im Jahr, deshalb wird nur
einmal pro Woche neu abgerufen. Reihen mit Prognose reichen bis 2100, gerechnet wird ab 1950.
"""
import csv
import io
from datetime import date

import makro as m

VERSION = 1                 # erhoehen, wenn sich eine Berechnung aendert: dann wird sofort neu abgerufen
REFRESH_DAYS = 7
MAX_AGE_DAYS = 45

OWID = "https://ourworldindata.org/grapher/{}.csv"
DWA = ("https://data-api.ecb.europa.eu/service/data/DWA/Q..S14..LE.NWA._Z.EUR_MD+EUR_MN.S.N"
       "?format=csvdata&detail=dataonly")
WEALTH = ("https://sdmx.oecd.org/public/rest/data/OECD.WISE.INE,DSD_WEALTH@DF_WEALTH,1.0/.A.NW.XDC_HH.MEAN.?"
          "format=csvfile&startPeriod=2009")
KURSE = "https://data-api.ecb.europa.eu/service/data/EXR/A.{}.EUR.SP00.A?format=csvdata&detail=dataonly&startPeriod=2009"


def year_end(y):
    return date(int(y), 12, 31).toordinal() - m.EPOCH


def owid(chart, code, scale=1.0, start=1950):
    """Jahreswerte; bei Reihen mit Prognose steht der gemessene Wert vor dem prognostizierten."""
    rows = list(csv.reader(io.StringIO(m.get(OWID.format(chart)).content.decode("utf-8"))))
    return [(year_end(r[2]), float(next(v for v in r[3:] if v)) / scale) for r in rows[1:]
            if r[1] == code and int(r[2]) >= start and any(r[3:])]


def household(area, unit):
    """Nettovermoegen je Haushalt in Euro: EUR_MN = Durchschnitt, EUR_MD = Mitte."""
    return sorted((m.month_end(r["TIME_PERIOD"]), float(r["OBS_VALUE"]))
                  for r in csv.DictReader(io.StringIO(m.get(DWA).text))
                  if r["REF_AREA"] == area and r["UNIT_MEASURE"] == unit and r["OBS_VALUE"] not in ("", "NaN"))


def world(area, cur):
    """Nettovermoegen je Haushalt laut OECD, mit dem Jahreskurs der EZB in Euro umgerechnet."""
    rate = {}
    if cur != "EUR":
        codes = "+".join(sorted({c for c in WORLD.values() if c != "EUR"}))
        rate = {r["TIME_PERIOD"]: float(r["OBS_VALUE"])
                for r in csv.DictReader(io.StringIO(m.get(KURSE.format(codes)).text)) if r["CURRENCY"] == cur and r["OBS_VALUE"]}
    out = []
    for r in csv.DictReader(io.StringIO(m.get(WEALTH).text)):
        y, v = r["TIME_PERIOD"], float(r["OBS_VALUE"] or 0)
        if r["REF_AREA"] == area and r["UNIT_MEASURE"] == "XDC_HH" and r["STATISTICAL_OPERATION"] == "MEAN" and v > 0:
            if cur == "EUR" or y in rate:
                out.append((year_end(y), v * 10 ** int(r["UNIT_MULT"] or 0) / (1 if cur == "EUR" else rate[y])))
    return sorted(out)


CONTINENTS = {"asi": "OWID_ASI", "afr": "OWID_AFR", "eur": "OWID_EUR", "nam": "OWID_NAM", "sam": "OWID_SAM"}
COUNTRIES = "IND CHN USA IDN PAK NGA BRA BGD RUS ETH MEX JPN EGY COD TUR DEU GBR FRA ITA ESP POL".split()
AGE = "JPN CHE KOR ESP ITA FRA DEU GBR CHN USA TUR BRA RUS IDN IND ZAF NGA".split()
EURO = "I10 LU BE IE ES AT DE NL IT FR PT GR".split()
WORLD = {"USA": "USD", "AUS": "AUD", "NOR": "NOK", "CAN": "CAD", "NZL": "NZD", "GBR": "GBP", "DEU": "EUR", "FRA": "EUR",
         "KOR": "KRW", "JPN": "JPY", "DNK": "DKK"}

POP, GROW, MED, LIFE = "population-with-un-projections", "population-growth-rates", "median-age", "life-expectancy"
SERIES = {"welt.OWID_WRL": lambda: owid(POP, "OWID_WRL", 1e9)}
for _k, _c in CONTINENTS.items():
    SERIES["kontinente." + _k] = lambda c=_c: owid(POP, c, 1e9)
for _c in COUNTRIES:
    SERIES["laender." + _c] = lambda c=_c: owid(POP, c, 1e6)
for _c in ("OWID_WRL", "DEU", "IND", "CHN", "NGA"):
    SERIES["wachstum." + _c] = lambda c=_c: owid(GROW, c)
    SERIES["geburten." + _c] = lambda c=_c: owid("children-per-woman-un", c)
for _c in AGE + ["OWID_WRL"]:
    SERIES["leben." + _c] = lambda c=_c: owid(LIFE, c)
    SERIES["mitte." + _c] = lambda c=_c: owid(MED, c)
for _c in ("OWID_WRL", "DEU", "USA", "CHN", "FRA"):
    SERIES["top1." + _c] = lambda c=_c: owid("wealth-share-richest", c, start=1980)
for _c in EURO:
    SERIES["vschnitt." + _c] = lambda c=_c: household(c, "EUR_MN")
    SERIES["vmitte." + _c] = lambda c=_c: household(c, "EUR_MD")
for _c, _w in WORLD.items():
    SERIES["vwelt." + _c] = lambda c=_c, w=_w: world(c, w)
