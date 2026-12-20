from datetime import datetime, timezone
import json
import os
import time
import requests

API_URL = "https://api.livetennisapi.com/api/public/v1/matches"
API_KEY = os.getenv("LIVETENNISAPI_KEY")

URL_SKY = os.getenv("URL_SKY_TENNIS", "")
URL_EUROSPORT = os.getenv("URL_EUROSPORT_TENNIS", "")
URL_TENNIS = os.getenv("URL_TENNIS", "")

# Cognomi dei principali tennisti italiani (match case-insensitive)
TOP_ITALIANI = {
    "sinner", "cobolli", "darderi", "musetti", "arnaldi", "berrettini", "bellucci",
    "paolini", "cocciaretto", "bronzetti", "brancaccio", "errani",
}

MAX_RETRIES = 4


def richiedi(params):
    headers = {"X-API-Key": API_KEY, "Accept": "application/json"}
    for tentativo in range(1, MAX_RETRIES + 1):
        time.sleep(0.5)
        try:
            r = requests.get(API_URL, headers=headers, params=params, timeout=20)
            if r.status_code == 429:
                attesa = int(r.headers.get("Retry-After", 5 * tentativo))
                print(f"⚠️ 429, attendo {attesa}s...")
                time.sleep(attesa)
                continue
            r.raise_for_status()
            return r.json().get("data", [])
        except requests.RequestException as e:
            print(f"⚠️ Tentativo {tentativo}/{MAX_RETRIES} fallito: {e}")
            time.sleep(2)
    return []


def è_top(match):
    for chiave in ("p1", "p2"):
        p = match.get(chiave) or {}
        nome = (p.get("name") or "").lower()
        for cognome in TOP_ITALIANI:
            if cognome in nome:
                return True
    return False


def parse_start(match):
    raw = match.get("start_time") or match.get("startTime") or match.get("date")
    if not raw:
        return None, None
    try:
        dt = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return int(dt.timestamp()), dt.isoformat()
    except ValueError:
        return None, None


def destinazione(tour, tournament):
    t = (tournament or "").lower()

    if "atp finals" in t or "nitto" in t:
        return {
            "tipo": "tv", "servizio": "Mediaset", "url": "",
            "messaggio": "In chiaro su Mediaset: potrai guardarla in TV",
        }

    if "davis" in t or "billie jean" in t or "bjk" in t:
        return {
            "tipo": "tv", "servizio": "SuperTennis", "url": "",
            "messaggio": "In chiaro su SuperTennis: potrai guardarla in TV",
        }

    if "australian open" in t or "roland garros" in t or "french open" in t:
        return {
            "tipo": "sito", "servizio": "Eurosport",
            "url": URL_EUROSPORT or URL_TENNIS, "messaggio": "",
        }

    if "wimbledon" in t or "us open" in t:
        return {
            "tipo": "sito", "servizio": "Sky",
            "url": URL_SKY or URL_TENNIS, "messaggio": "",
        }

    if tour == "atp":
        return {
            "tipo": "sito", "servizio": "Sky",
            "url": URL_SKY or URL_TENNIS, "messaggio": "",
        }

    if tour == "wta":
        return {
            "tipo": "sito", "servizio": "Sky",
            "url": URL_SKY or URL_TENNIS, "messaggio": "",
        }

    return {
        "tipo": "sconosciuto", "servizio": "", "url": "",
        "messaggio": "Questa partita non è disponibile sul nostro sito",
    }


def normalizza(match):
    p1 = match.get("p1") or match.get("player1") or {}
    p2 = match.get("p2") or match.get("player2") or {}
    tour = match.get("tour") or ("atp" if match.get("gender") == "men" else "wta")
    ts, iso = parse_start(match)
    tournament = match.get("tournament") or "Torneo"

    return {
        "id": match.get("id"),
        "tour": tour,
        "tournament": tournament,
        "round": match.get("round") or "",
        "p1": p1.get("name") or "",
        "p2": p2.get("name") or "",
        "startTimestamp": ts,
        "startIso": iso,
        "status": match.get("status") or "upcoming",
        "destinazione": destinazione(tour, tournament),
    }


def fetch_tennis():
    if not API_KEY:
        print("❌ LIVETENNISAPI_KEY mancante")
        return

    tutti = []

    for tour in ("atp", "wta"):
        dati = richiedi({
            "status": "upcoming",
            "country": "ita",
            "draw": "singles",
            "tour": tour,
            "limit": 100,
        })
        print(f"ℹ️ upcoming {tour}: {len(dati)} match")
        tutti.extend(dati)

    live = richiedi({
        "status": "live",
        "country": "ita",
        "draw": "singles",
        "limit": 100,
    })
    print(f"ℹ️ live: {len(live)} match")
    tutti.extend(live)

    visti = set()
    normalizzati = []
    for m in tutti:
        if not è_top(m):
            continue
        n = normalizza(m)
        if not n["id"] or n["id"] in visti:
            continue
        visti.add(n["id"])
        normalizzati.append(n)

    atp = sorted(
        [m for m in normalizzati if m["tour"] == "atp"],
        key=lambda x: (x["startTimestamp"] is None, x["startTimestamp"] or 0),
    )
    wta = sorted(
        [m for m in normalizzati if m["tour"] == "wta"],
        key=lambda x: (x["startTimestamp"] is None, x["startTimestamp"] or 0),
    )

    payload = {
        "aggiornato": datetime.now(timezone.utc).isoformat(),
        "atp": atp,
        "wta": wta,
    }

    with open("calendar_tennis.json", "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    print(f"✅ ATP: {len(atp)} match, WTA: {len(wta)} match")


if __name__ == "__main__":
    fetch_tennis()
