from datetime import datetime, timezone
import argparse
import json
import os
import random
import time
import requests

HEADERS = {"User-Agent": "InterNextMatch/1.0"}
BASE_URL = "https://api.jolpi.ca/ergast/f1"

ANNO = "current"

URL_F1 = "https://tuo-sito.example/f1"  # ⚠️ SOSTITUISCI con l'URL giusto

# Durate stimate (secondi) con margine sulla durata nominale:
# qualifica 60', sprint ~30', SQ ~44', gara 120'.
DURATA_QUALIFICA = 75 * 60
DURATA_SPRINT = 45 * 60
DURATA_GARA = 150 * 60
DURATA_QUALIFICA_SPRINT = 55 * 60
DURATA_DEFAULT = 120 * 60

# Se la fine stimata è passata ma i risultati non sono ancora pubblicati,
# trattiamo la sessione come ancora "in corso" per questa tolleranza.
TOLLERANZA = 30 * 60

FERRARI_DRIVER_IDS = {"leclerc", "hamilton"}

DELAY_TRA_RICHIESTE = 0.8
JITTER_MAX = 0.4
MAX_TENTATIVI = 5

CALENDAR_PATH = "calendar_f1.json"

ENDPOINT_PER_SESSIONE = {
    "Gara": "results",
    "Qualifica": "qualifying",
    "Sprint": "sprint",
    "Qualifica Sprint": None,
}


def determina_destinazione_f1():
    return {
        "tipo": "sito",
        "servizio": "Sky Sport F1",
        "url": URL_F1,
        "messaggio": "",
    }


def combina_data_ora(date_str, time_str):
    if not date_str or not time_str:
        return None
    time_clean = time_str.replace("Z", "+00:00")
    iso = f"{date_str}T{time_clean}"
    try:
        return datetime.fromisoformat(iso)
    except ValueError as e:
        print(f"⚠️ Data non valida: {iso} ({e})")
        return None


def richiedi_json(url, max_tentativi=MAX_TENTATIVI):
    for tentativo in range(1, max_tentativi + 1):
        time.sleep(DELAY_TRA_RICHIESTE + random.uniform(0, JITTER_MAX))
        try:
            r = requests.get(url, headers=HEADERS, timeout=15)
            if r.status_code == 429:
                retry_after = r.headers.get("Retry-After")
                if retry_after:
                    try:
                        attesa = float(retry_after)
                    except ValueError:
                        attesa = 2 ** tentativo
                else:
                    attesa = 2 ** tentativo
                attesa += random.uniform(0, 1)
                print(f"⚠️ 429 (tentativo {tentativo}/{max_tentativi}), attendo {attesa:.1f}s...")
                time.sleep(attesa)
                continue
            if r.status_code != 200:
                print(f"⚠️ HTTP {r.status_code}: {url}")
                return None
            return r.json()
        except requests.RequestException as e:
            print(f"⚠️ Tentativo {tentativo}/{max_tentativi} fallito: {e}")
            time.sleep(2)
    print(f"❌ Tutti i tentativi falliti: {url}")
    return None


def fetch_risultati_ferrari(round_number, sessione):
    url = f"{BASE_URL}/{ANNO}/{round_number}/{sessione}/"
    print(f"🔍 DEBUG: chiamo {url}")
    data = richiedi_json(url)
    if not data:
        return []

    races = data.get("MRData", {}).get("RaceTable", {}).get("Races", [])
    if not races:
        return []

    campo = {
        "qualifying": "QualifyingResults",
        "sprint": "SprintResults",
        "results": "Results",
    }.get(sessione, "Results")

    tutti = races[0].get(campo, [])
    out = []
    for res in tutti:
        driver = res.get("Driver", {})
        driver_id = driver.get("driverId", "").lower()
        if driver_id in FERRARI_DRIVER_IDS:
            out.append({
                "pilota": f"{driver.get('givenName', '')} {driver.get('familyName', '')}".strip(),
                "posizione": res.get("position", ""),
            })
    return out


def costruisci_sessione(circuit, round_number, race_name, nome_sessione,
                        data_str, ora_str, durata, endpoint_risultati):
    dt = combina_data_ora(data_str, ora_str)
    if not dt:
        return None
    ts = int(dt.timestamp())
    return {
        "tipo": "f1",
        "sessione": nome_sessione,
        "codiceSessione": nome_sessione.upper().replace(" ", "_"),
        "round": int(round_number) if round_number else 0,
        "gp": race_name,
        "circuito": circuit.get("circuitName", ""),
        "localita": circuit.get("Location", {}).get("locality", ""),
        "paese": circuit.get("Location", {}).get("country", ""),
        "startTimestamp": ts,
        "startIso": dt.isoformat(),
        "durata": durata,
        "risultatiFerrari": [],
        "destinazione": determina_destinazione_f1(),
        "_endpoint": endpoint_risultati,
    }


def _sessione_in_corso(s, adesso_ts):
    """True se la sessione è in corso (tempo reale o tolleranza post-fine
    quando i risultati non sono ancora pubblicati)."""
    durata = s.get("durata", DURATA_DEFAULT)
    fine = s["startTimestamp"] + durata
    if s["startTimestamp"] <= adesso_ts < fine:
        return True
    if (fine <= adesso_ts < fine + TOLLERANZA
            and not s.get("risultatiFerrari")):
        return True
    return False


def _sessione_vicina(sessioni, adesso_ts):
    """Prima sessione in corso (con tolleranza), altrimenti prima futura,
    altrimenti ultima della lista."""
    for s in sessioni:
        if _sessione_in_corso(s, adesso_ts):
            return s
    for s in sessioni:
        if s["startTimestamp"] > adesso_ts:
            return s
    return sessioni[-1] if sessioni else None


def fetch_full():
    url = f"{BASE_URL}/{ANNO}/races/"
    data = richiedi_json(url)
    if not data:
        print("❌ Impossibile scaricare il calendario F1.")
        return

    races = data.get("MRData", {}).get("RaceTable", {}).get("Races", [])
    print(f"ℹ️ Round F1 trovati: {len(races)}")

    adesso_ts = int(datetime.now(timezone.utc).timestamp())
    sessioni = []

    for race in races:
        round_number = race.get("round")
        race_name = race.get("raceName", "GP")
        circuit = race.get("Circuit", {})

        s = costruisci_sessione(
            circuit, round_number, race_name,
            "Gara", race.get("date"), race.get("time", "00:00:00Z"),
            DURATA_GARA, "results"
        )
        if s:
            sessioni.append(s)

        qual = race.get("Qualifying", {})
        s = costruisci_sessione(
            circuit, round_number, race_name,
            "Qualifica", qual.get("date"), qual.get("time", "00:00:00Z"),
            DURATA_QUALIFICA, "qualifying"
        )
        if s:
            sessioni.append(s)

        sprint = race.get("Sprint", {})
        s = costruisci_sessione(
            circuit, round_number, race_name,
            "Sprint", sprint.get("date"), sprint.get("time", "00:00:00Z"),
            DURATA_SPRINT, "sprint"
        )
        if s:
            sessioni.append(s)

        sq = race.get("SprintQualifying") or race.get("SprintShootout")
        if sq:
            s = costruisci_sessione(
                circuit, round_number, race_name,
                "Qualifica Sprint", sq.get("date"), sq.get("time", "00:00:00Z"),
                DURATA_QUALIFICA_SPRINT, None
            )
            if s:
                sessioni.append(s)

    sessioni.sort(key=lambda x: x["startTimestamp"])

    vicina = _sessione_vicina(sessioni, adesso_ts)
    round_target = vicina["round"] if vicina else None
    print(f"🎯 Round target per i risultati: {round_target}")

    # I risultati si scaricano appena la sessione è davvero conclusa
    # (tempo reale), non aspettando la tolleranza.
    for s in sessioni:
        durata = s.get("durata", DURATA_DEFAULT)
        if (round_target is not None
                and s["round"] == round_target
                and s["startTimestamp"] + durata <= adesso_ts
                and s["_endpoint"]):
            s["risultatiFerrari"] = fetch_risultati_ferrari(s["round"], s["_endpoint"])
        del s["_endpoint"]

    with open(CALENDAR_PATH, "w", encoding="utf-8") as f:
        json.dump(sessioni, f, indent=2, ensure_ascii=False)

    print(f"✅ Generate {len(sessioni)} sessioni F1.")


def fetch_results_only():
    if not os.path.exists(CALENDAR_PATH):
        print("⚠️ calendar_f1.json mancante → eseguo fetch completo")
        return fetch_full()

    try:
        with open(CALENDAR_PATH, encoding="utf-8") as f:
            sessioni = json.load(f)
    except (json.JSONDecodeError, OSError) as e:
        print(f"⚠️ calendar_f1.json non leggibile ({e}) → eseguo fetch completo")
        return fetch_full()

    adesso_ts = int(datetime.now(timezone.utc).timestamp())
    vicina = _sessione_vicina(sessioni, adesso_ts)
    round_target = vicina["round"] if vicina else None
    print(f"🎯 Round target: {round_target}")

    modificato = False
    for s in sessioni:
        durata = s.get("durata", DURATA_DEFAULT)
        if (round_target is not None
                and s["round"] == round_target
                and s["startTimestamp"] + durata <= adesso_ts
                and not s.get("risultatiFerrari")):
            endpoint = ENDPOINT_PER_SESSIONE.get(s["sessione"])
            if endpoint:
                print(f"🔍 {s['sessione']} round {s['round']} conclusa → scarico risultati")
                res = fetch_risultati_ferrari(s["round"], endpoint)
                if res:
                    s["risultatiFerrari"] = res
                    modificato = True
                else:
                    print(f"ℹ️ Nessun risultato disponibile per {s['sessione']} (riproverò)")

    if modificato:
        with open(CALENDAR_PATH, "w", encoding="utf-8") as f:
            json.dump(sessioni, f, indent=2, ensure_ascii=False)
        print(f"✅ Aggiornati risultati in {CALENDAR_PATH}")
    else:
        print("ℹ️ Nessun aggiornamento necessario")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--results-only", action="store_true",
        help="Aggiorna solo i risultati mancanti usando calendar_f1.json esistente"
    )
    args = parser.parse_args()
    if args.results_only:
        fetch_results_only()
    else:
        fetch_full()
