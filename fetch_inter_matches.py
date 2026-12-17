from datetime import datetime, timezone
import json
import os
import requests

RAPIDAPI_KEY = os.getenv("RAPIDAPI_KEY")
RAPIDAPI_HOST = "sportapi7.p.rapidapi.com"
INTER_TEAM_ID = 2697

# --- CRAWLORA (proxy per i canali TV di Sofascore) ---
CRAWLORA_API_KEY = os.getenv("CRAWLORA_API_KEY")
CRAWLORA_URL = "https://api.crawlora.net/api/v1/sofascore/event-tv-channels"

# --- CONFIGURAZIONE: URL DEL TUO SITO PER COMPETIZIONE ---
URL_COMPETIZIONI = {
    "serie a": "https://dlhd.pk/stream/stream-877.php",
    "champions league": "https://www.google.com/search?client=firefox-b-d&q=inter",  # fallback
    "europa league": "https://www.google.com/search?client=firefox-b-d&q=inter",  # fallback
    "conference league": "https://www.google.com/search?client=firefox-b-d&q=inter",  # fallback
}

# Mappa canale Sky → URL specifico sul tuo sito.
# ⚠️ SOSTITUISCI i segnaposto con gli URL reali delle pagine per canale.
MAPPA_CANALI_SKY = {
    "Sky Sport Uno": "https://dlhd.pk/stream/stream-461.php",
    "Sky Sport Calcio": "https://dlhd.pk/stream/stream-870.php",
    "Sky Sport Arena": "https://dlhd.pk/stream/stream-462.php",
    "Sky Sport 252": "https://dlhd.pk/stream/stream-872.php",
    "Sky Sport 253": "https://dlhd.pk/stream/stream-873.php",
    "Sky Sport 254": "https://dlhd.pk/stream/stream-874.php",
}

URL_FALLBACK = "https://www.google.com/search?client=firefox-b-d&q=inter"
MAX_PAGES = 1

LOGOS_DIR = "logos"
os.makedirs(LOGOS_DIR, exist_ok=True)


def canali_tv_crawlora(event_id):
    """Restituisce la lista dei nomi dei canali TV italiani per l'evento."""
    if not CRAWLORA_API_KEY or not event_id:
        return []
    try:
        r = requests.get(
            CRAWLORA_URL,
            params={"id": event_id, "country": "IT"},
            headers={"x-api-key": CRAWLORA_API_KEY},
            timeout=15,
        )
        if r.status_code != 200:
            print(f"⚠️ Crawlora HTTP {r.status_code} per event_id {event_id}")
            return []
        data = r.json()
        channels = data.get("data", {}).get("channels", [])
        return [c.get("name") for c in channels if c.get("name")]
    except Exception as e:
        print(f"⚠️ Errore Crawlora per event_id {event_id}: {e}")
        return []


def url_per_competizione(competizione):
    comp = competizione.lower()
    for chiave, url in URL_COMPETIZIONI.items():
        if chiave in comp:
            return url
    return URL_FALLBACK


def url_sky_per_evento(event_id, competizione):
    """Risolve il canale Sky specifico per l'evento via Crawlora.
    Se fallisce o il canale non è in mappa, usa l'URL generico della competizione.
    """
    canali = canali_tv_crawlora(event_id)
    for nome in canali:
        if nome in MAPPA_CANALI_SKY:
            return MAPPA_CANALI_SKY[nome]
    return url_per_competizione(competizione)


def determina_destinazione(competizione, data_dt, event_id=None):
    comp = competizione.lower()

    if "serie a" in comp:
        return {
            "tipo": "sito",
            "servizio": "DAZN",
            "url": url_per_competizione(competizione),
            "messaggio": "",
        }

    if "champions league" in comp:
        if data_dt.weekday() == 2:  # mercoledì
            return {
                "tipo": "esterno",
                "servizio": "Amazon Prime Video",
                "url": "",
                "messaggio": "Esclusiva Prime Video: non sarà trasmessa sul nostro sito",
            }
        return {
            "tipo": "sito",
            "servizio": "Sky",
            "url": url_sky_per_evento(event_id, competizione),
            "messaggio": "",
        }

    if "coppa italia" in comp or "supercoppa" in comp or "super cup" in comp:
        return {
            "tipo": "tv",
            "servizio": "Mediaset",
            "url": "",
            "messaggio": "In chiaro su Mediaset: potrai guardarla in TV",
        }

    if "europa league" in comp or "conference league" in comp:
        # Stessa volatilità di canali Sky della Champions (Uno/Calcio/Arena/252-255).
        return {
            "tipo": "sito",
            "servizio": "Sky",
            "url": url_sky_per_evento(event_id, competizione),
            "messaggio": "",
        }

    return {
        "tipo": "sconosciuto",
        "servizio": "",
        "url": "",
        "messaggio": "Questa partita non è disponibile sul nostro sito",
    }


def scarica_logo(team_id, team_name):
    if not team_id:
        return ""
    filename = f"team_{team_id}.png"
    local_path = os.path.join(LOGOS_DIR, filename)
    if os.path.exists(local_path):
        return local_path
    url = f"https://img.sofascore.com/api/v1/team/{team_id}/image"
    try:
        resp = requests.get(url, timeout=10)
        if resp.status_code == 200:
            with open(local_path, "wb") as f:
                f.write(resp.content)
            print(f"✅ Scaricato logo: {team_name} ({filename})")
            return local_path
        else:
            print(f"⚠️ Impossibile scaricare logo per {team_name}: HTTP {resp.status_code}")
    except Exception as e:
        print(f"❌ Errore scaricando logo per {team_name}: {e}")
    return ""


def fetch_inter_matches():
    if not RAPIDAPI_KEY:
        print("❌ Errore: RAPIDAPI_KEY non impostata!")
        return

    headers = {
        "X-RapidAPI-Key": RAPIDAPI_KEY,
        "X-RapidAPI-Host": RAPIDAPI_HOST,
    }

    tutti_events = []

    for page in range(MAX_PAGES):
        url = f"https://sportapi7.p.rapidapi.com/api/v1/team/{INTER_TEAM_ID}/events/next/{page}"
        try:
            response = requests.get(url, headers=headers, timeout=10)
        except requests.RequestException as e:
            print(f"❌ Errore di connessione (pagina {page}): {e}")
            break

        if response.status_code != 200:
            print(f"❌ Errore HTTP {response.status_code} (pagina {page}): {response.text}")
            break

        data = response.json()
        events = data.get("events", [])
        print(f"ℹ️ Pagina {page}: {len(events)} eventi")
        if not events:
            break
        tutti_events.extend(events)
        if not data.get("hasNextPage", False):
            break

    print(f"ℹ️ Partite trovate in totale: {len(tutti_events)}")

    partite = []
    for event in tutti_events:
        tournament = event.get("tournament", {})
        home = event.get("homeTeam", {})
        away = event.get("awayTeam", {})
        timestamp = event.get("startTimestamp")
        if not timestamp:
            continue

        data_dt_utc = datetime.fromtimestamp(timestamp, tz=timezone.utc)
        data_dt_locale = datetime.fromtimestamp(timestamp)

        competition = tournament.get("name", "Competizione sconosciuta")
        event_id = event.get("id")
        destinazione = determina_destinazione(competition, data_dt_locale, event_id)

        home_id = home.get("id")
        away_id = away.get("id")
        home_logo = scarica_logo(home_id, home.get("name", "Sconosciuta"))
        away_logo = scarica_logo(away_id, away.get("name", "Sconosciuta"))

        partite.append({
            "event_id": event_id,
            "startTimestamp": timestamp,
            "startIso": data_dt_utc.isoformat(),
            "home_team": home.get("name", ""),
            "away_team": away.get("name", ""),
            "home_logo": home_logo,
            "away_logo": away_logo,
            "competizione": competition,
            "destinazione": destinazione,
        })

    viste = set()
    partite_univoche = []
    for p in partite:
        chiave = (p["startTimestamp"], p["home_team"], p["away_team"])
        if chiave not in viste:
            viste.add(chiave)
            partite_univoche.append(p)

    partite_univoche.sort(key=lambda x: x["startTimestamp"])

    with open("calendar.json", "w", encoding="utf-8") as f:
        json.dump(partite_univoche, f, indent=2, ensure_ascii=False)

    print(f"✅ Generate {len(partite_univoche)} partite.")


if __name__ == "__main__":
    fetch_inter_matches()
