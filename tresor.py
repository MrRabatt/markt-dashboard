#!/usr/bin/env python3
"""Verschluesselt die Daten der Seite mit dem Passwort aus dem GitHub-Secret SEITEN_PASSWORT.

  python tresor.py auf    data/*.enc -> data/*.json, vor dem Abruf (nur auf dem Rechner von GitHub)
  python tresor.py zu     data/*.json -> data/*.enc, danach werden die lesbaren Dateien geloescht

Verfahren: PBKDF2-SHA256, danach AES-256-GCM. Ohne Secret bleibt alles unverschluesselt wie bisher.
data/status.json bleibt lesbar und enthaelt nur Anzahl, Zeitpunkt und Ausfaelle, keine Kurse.
"""
import base64
import gzip
import hashlib
import json
import os
import sys
import unicodedata
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data"
NAMES = ("history", "quotes", "macro")
LOCK = DATA / "schluessel.json"
ROUNDS = 1_000_000
CHECK = b"markt-dashboard"
b64 = lambda b: base64.b64encode(b).decode()


def stop(text):
    print(f"::error::{text}")
    sys.exit(1)


def password():
    pw = unicodedata.normalize("NFC", os.environ.get("SEITEN_PASSWORT", "")).strip()
    if pw and len(pw) < 12:
        stop("Das Secret SEITEN_PASSWORT ist zu kurz. Noetig sind mindestens 12 Zeichen, besser fuenf zufaellige Woerter.")
    return pw


def cipher(pw, info):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    return AESGCM(hashlib.pbkdf2_hmac("sha256", pw.encode(), base64.b64decode(info["salz"]), info["runden"], 32))


def seal(box, name, raw):
    iv = os.urandom(12)
    return iv + box.encrypt(iv, raw, name.encode())       # der Name ist mitgesichert: Dateien lassen sich nicht vertauschen


def unseal(box, name, blob):
    return box.decrypt(blob[:12], blob[12:], name.encode())


def matches(box, info):
    from cryptography.exceptions import InvalidTag
    try:
        return unseal(box, "probe", base64.b64decode(info["probe"])) == CHECK
    except InvalidTag:
        return False


def open_all(pw):
    if not LOCK.exists():
        print("Noch nicht verschluesselt." if pw else "Kein Passwort hinterlegt, die Daten bleiben offen.")
        return
    if not pw:
        stop("Die Daten sind verschluesselt, aber das Secret SEITEN_PASSWORT fehlt. Bitte unter Settings, Secrets and variables, Actions anlegen.")
    info = json.loads(LOCK.read_text(encoding="utf-8"))
    box = cipher(pw, info)
    if not matches(box, info):
        print("::warning::Neues Passwort erkannt. Alle Daten werden neu geholt.")
        for p in (*DATA.glob("*.enc"), LOCK):
            p.unlink()
        return
    for name in NAMES:
        p = DATA / f"{name}.enc"
        if p.exists():
            (DATA / f"{name}.json").write_bytes(gzip.decompress(unseal(box, name, p.read_bytes())))
    print("Daten geoeffnet.")


def status():
    def read(name):
        try:
            return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return {}
    h, q, m = (read(n) for n in NAMES)
    if h or q or m:
        (DATA / "status.json").write_text(json.dumps({
            "kurse": {"stand": q.get("generated"), "anzahl": len(q.get("q", {})), "fehlt": q.get("fehlt", [])},
            "historie": {"stand": h.get("generated"), "anzahl": len(h.get("indices", []))},
            "statistik": {"stand": m.get("generated"), "anzahl": len(m.get("series", {})), "fehler": m.get("errors", {})},
        }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def close_all(pw):
    status()
    if not pw:
        if LOCK.exists():
            stop("Passwort fehlt, es wird nichts veroeffentlicht.")
        return
    if LOCK.exists():
        info = json.loads(LOCK.read_text(encoding="utf-8"))
        box = cipher(pw, info)
        if not matches(box, info):
            stop("Das Passwort passt nicht zu den vorhandenen Daten.")
    else:
        info = {"v": 1, "runden": ROUNDS, "salz": b64(os.urandom(16))}
        box = cipher(pw, info)
        info["probe"] = b64(seal(box, "probe", CHECK))
        LOCK.write_text(json.dumps(info) + "\n", encoding="utf-8")
    for name in NAMES:
        plain, enc = DATA / f"{name}.json", DATA / f"{name}.enc"
        if not plain.exists():
            continue
        raw = plain.read_bytes()
        # Unveraendertes nicht neu verschluesseln, sonst waechst das Repository unnoetig
        if not enc.exists() or gzip.decompress(unseal(box, name, enc.read_bytes())) != raw:
            enc.write_bytes(seal(box, name, gzip.compress(raw, 9, mtime=0)))
        plain.unlink()
    left = [p.name for p in DATA.iterdir() if p.suffix != ".enc" and p.name not in ("schluessel.json", "status.json")]
    if left:
        stop("Unverschluesselte Dateien im Ordner data: " + ", ".join(sorted(left)))
    print("Daten verschluesselt.")


if __name__ == "__main__":
    {"auf": open_all, "zu": close_all}[sys.argv[1]](password())
