from datetime import datetime, timezone
import json
import random
import time
import requests

HEADERS = {"User-Agent": "InterNextMatch/1.0"}
BASE_URL = "https://api.jolpi.ca/ergast/f1"

# Jolpica accetta "current" come valore di season (confermato dalla doc).
# Fallback: se in futuro "current" non fosse più supportato, sostituire con
# str(datetime.now(timezone.utc).year).
ANNO = "current"

URL_F1 = "https://tuo-sito.example/f1"  # ⚠️ SOSTITUISCI con l'URL giusto

# Durate sessioni (in secondi)
DURATA_QUALIFICA = 90 * 60
DURATA_SPRINT = 60 * 60
DURATA_GARA = 2 * 60 * 60
DURATA_QUALIFICA_SPRINT = 60 * 60

# Piloti Ferrari (driverId su Jolpica/Ergast)
FERRARI_DRIVER_IDS = {"leclerc", "hamilton"}

# Rate limit Jolpica: ~4 req/s burst, 500 req/h sustained.
# Con la nuova logica facciamo 1 richiesta calendario + 0-3 richieste risultati
# per esecuzione, quindi possiamo permetterci un delay prudente.
DELAY_TRA_RICHIESTE = 0.8
JITTER_MAX = 0.4
MAX_TENTATIVI = 5


def determina_destinazione_f1():
    return {
        "tipo": "sito",
        "servizio": "Sky Sport F1",
        "url": URL_F1,
        "messaggio": "",
    }


def combina_data_ora(date_str, time_str):
    """Combina data ('2026-03-15') e ora ('14:00:00Z') in un datetime UTC."""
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
    """GET con retry su 429, backoff esponenziale con jitter, Retry-After."""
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
    """Scarica e filtra i risultati Ferrari per una sessione."""
    url = f"{BASE_URL}/{ANNO}/{round_number}/{sessione}/"
    print(f"🔍 DEBUG: chiamo {url}")
    data = richiedi_json(url)
    if not data:
        print(f"🔍 DEBUG: nessun dato per round {round_number} {sessione}")
        return []

    races = data.get("MRData", {}).get("RaceTable", {}).get("Races", [])
    if not races:
        print(f"🔍 DEBUG: races vuoto per round {round_number} {sessione}")
        return []

    campo = {
        "qualifying": "QualifyingResults",
        "sprint": "SprintResults",
        "results": "Results",
    }.get(sessione, "Results")

    tutti = races[0].get(campo, [])
    print(f"🔍 DEBUG: round {round_number} {sessione}, {len(tutti)} risultati totali")

    out = []
    for res in tutti:
        driver = res.get("Driver", {})
        driver_id = driver.get("driverId", "").lower()
        if driver_id in FERRARI_DRIVER_IDS:
            out.append({
                "pilota": f"{driver.get('givenName', '')} {driver.get('familyName', '')}".strip(),
                "posizione": res.get("position", ""),
            })
    print(f"🔍 DEBUG: round {round_number} {sessione}, {len(out)} piloti Ferrari trovati")
    return out


def costruisci_sessione(race, circuit, round_number, race_name, nome_sessione,
                        data_str, ora_str, durata, endpoint_risultati):
    """Costruisce una sessione SENZA chiamare l'API dei risultati."""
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


def fetch_f1():
    url = f"{BASE_URL}/{ANNO}/races/"
    data = richiedi_json(url)
    if not data:
        print("❌ Impossibile scaricare il calendario F1.")
        return

    races = data.get("MRData", {}).get("RaceTable", {}).get("Races", [])
    print(f"ℹ️ Round F1 trovati: {len(races)}")

    adesso = datetime.now(timezone.utc)
    adesso_ts = int(adesso.timestamp())
    print(f"🕐 DEBUG: adesso = {adesso.isoformat()} (timestamp {adesso_ts})")

    sessioni = []

    for race in races:
        round_number = race.get("round")
        race_name = race.get("raceName", "GP")
        circuit = race.get("Circuit", {})

        s = costruisci_sessione(
            race, circuit, round_number, race_name,
            "Gara", race.get("date"), race.get("time", "00:00:00Z"),
            DURATA_GARA, "results"
        )
        if s:
            sessioni.append(s)

        qual = race.get("Qualifying", {})
        s = costruisci_sessione(
            race, circuit, round_number, race_name,
            "Qualifica", qual.get("date"), qual.get("time", "00:00:00Z"),
            DURATA_QUALIFICA, "qualifying"
        )
        if s:
            sessioni.append(s)

        sprint = race.get("Sprint", {})
        s = costruisci_sessione(
            race, circuit, round_number, race_name,
            "Sprint", sprint.get("date"), sprint.get("time", "00:00:00Z"),
            DURATA_SPRINT, "sprint"
        )
        if s:
            sessioni.append(s)

        sq = race.get("SprintQualifying") or race.get("SprintShootout")
        if sq:
            s = costruisci_sessione(
                race, circuit, round_number, race_name,
                "Qualifica Sprint", sq.get("date"), sq.get("time", "00:00:00Z"),
                DURATA_QUALIFICA_SPRINT, None
            )
            if s:
                sessioni.append(s)

    sessioni.sort(key=lambda x: x["startTimestamp"])

    # Trova la sessione più vicina: in corso (ts <= adesso < ts+durata) o futura.
    # I risultati Ferrari servono solo per il round di questa sessione, perché
    # script.js mostra "Ultimi risultati" solo se stessoRound === daMostrareF1.round.
    sessione_vicina = None
    for s in sessioni:
        if s["startTimestamp"] + s["durata"] > adesso_ts:
            sessione_vicina = s
            break
    if sessione_vicina is None and sessioni:
        sessione_vicina = sessioni[-1]

    round_target = sessione_vicina["round"] if sessione_vicina else None
    print(f"🎯 Round target per i risultati: {round_target}")

    richieste_risultati = 0
    for s in sessioni:
        if (round_target is not None
                and s["round"] == round_target
                and s["startTimestamp"] <= adesso_ts
                and s["_endpoint"]):
            s["risultatiFerrari"] = fetch_risultati_ferrari(s["round"], s["_endpoint"])
            richieste_risultati += 1
        del s["_endpoint"]

    print(f"ℹ️ Richieste risultati effettuate: {richieste_risultati}")

    with open("calendar_f1.json", "w", encoding="utf-8") as f:
        json.dump(sessioni, f, indent=2, ensure_ascii=False)

    print(f"✅ Generate {len(sessioni)} sessioni F1.")


if __name__ == "__main__":
    fetch_f1()
