const DURATA_TENNIS = 3 * 60 * 60;
const DURATA_REDIRECT = 5;
const DURATA_MIN_SPLASH = 1800;
const DURATA_FADE_SPLASH = 600;

const elSplash = document.getElementById("splash");
const elErrore = document.getElementById("errore");
const elErrDettaglio = document.getElementById("errore-dettaglio");
const elGriglia = document.getElementById("griglia");
const elCardATP = document.getElementById("card-atp");
const elCardWTA = document.getElementById("card-wta");

const statoElementi = new WeakMap();
let redirectEffettuato = false;
let modaleRedirectAperto = false;
let eventiMostrati = { atp: null, wta: null };
let splashFinito = false;

function formattaCountdown(tsMs) {
  const diff = tsMs - Date.now();
  if (diff <= 0) return "in corso";
  const g = Math.floor(diff / 86400000);
  const h = Math.floor((diff / 3600000) % 24);
  const m = Math.floor((diff / 60000) % 60);
  const s = Math.floor((diff / 1000) % 60);
  if (g > 0) return `${g}g ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

function formattaDataOra(tsSecondi) {
  const d = new Date(tsSecondi * 1000);
  const dataStr = d.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  const oraStr = d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  return `${dataStr.charAt(0).toUpperCase() + dataStr.slice(1)} ore ${oraStr}`;
}

function nomeEvento(m) {
  return `${m.p1} – ${m.p2}`;
}

function matchInCorso(m, adessoSecondi) {
  if (!m) return false;
  if (m.status === "live") return true;
  if (m.startTimestamp && m.startTimestamp <= adessoSecondi && adessoSecondi < m.startTimestamp + DURATA_TENNIS) return true;
  return false;
}

function attendiImmagini(container) {
  if (!container) return Promise.resolve();
  const imgs = Array.from(container.querySelectorAll("img"));
  return Promise.all(imgs.map((img) => {
    if (img.complete && img.naturalWidth > 0) return Promise.resolve();
    return new Promise((resolve) => {
      img.addEventListener("load", resolve, { once: true });
      img.addEventListener("error", resolve, { once: true });
    });
  }));
}

async function attendiRisorse(container) {
  if (document.fonts && document.fonts.ready) {
    try { await document.fonts.ready; } catch (_) {}
  }
  await attendiImmagini(container);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

function nascondiSplash() {
  if (!elSplash) return Promise.resolve();
  return new Promise((resolve) => {
    elSplash.classList.add("nascosto");
    setTimeout(() => { elSplash.remove(); resolve(); }, DURATA_FADE_SPLASH);
  });
}

function avviaRedirectConCountdown(eventoPrioritario, eventoSecondario) {
  if (!eventoPrioritario || !eventoPrioritario.destinazione) return;
  const dest = eventoPrioritario.destinazione;
  if (dest.tipo !== "sito" || !dest.url) return;
  if (redirectEffettuato || modaleRedirectAperto) return;

  modaleRedirectAperto = true;

  const overlay = document.createElement("div");
  overlay.id = "overlay-redirect";
  overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px;";

  const card = document.createElement("div");
  card.style.cssText = "background:#1a1a2e;color:#fff;border-radius:14px;padding:28px 32px;max-width:460px;width:100%;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,0.5);font-family:inherit;";

  card.innerHTML = `
    <div style="font-size:1.05rem;line-height:1.5;margin-bottom:18px;">
      Tra <strong id="countdown-redirect" style="font-size:1.6rem;color:#f4a261;">${DURATA_REDIRECT}</strong>
      secondi verrai reindirizzato alla diretta di<br>
      <strong style="font-size:1.15rem;">${nomeEvento(eventoPrioritario)}</strong>
    </div>
    <button id="annulla-redirect" style="background:#e63946;color:#fff;border:none;padding:12px 28px;border-radius:8px;cursor:pointer;font-size:1rem;font-weight:600;width:100%;">Annulla</button>
  `;

  overlay.appendChild(card);
  document.body.appendChild(overlay);

  let secondi = DURATA_REDIRECT;
  const countEl = document.getElementById("countdown-redirect");
  const interval = setInterval(() => {
    secondi--;
    if (countEl) countEl.textContent = secondi;
    if (secondi <= 0) {
      clearInterval(interval);
      redirectEffettuato = true;
      modaleRedirectAperto = false;
      window.location.href = dest.url;
    }
  }, 1000);

  document.getElementById("annulla-redirect").addEventListener("click", () => {
    clearInterval(interval);
    redirectEffettuato = true;
    modaleRedirectAperto = false;
    overlay.remove();
    if (eventoSecondario && eventoSecondario.destinazione?.url) {
      mostraPulsanteSecondario(eventoSecondario);
    }
  });
}

function mostraPulsanteSecondario(evento) {
  const box = document.createElement("div");
  box.id = "box-secondario";
  box.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#2d6a4f;color:#fff;padding:14px 20px;border-radius:10px;z-index:9998;display:flex;gap:14px;align-items:center;font-size:0.95rem;box-shadow:0 6px 20px rgba(0,0,0,0.35);max-width:92%;flex-wrap:wrap;justify-content:center;";
  box.innerHTML = `
    <span>C'è anche <strong>${nomeEvento(evento)}</strong> in corso.</span>
    <a href="${evento.destinazione.url}" style="background:#fff;color:#2d6a4f;padding:8px 18px;border-radius:6px;text-decoration:none;font-weight:700;white-space:nowrap;">Guarda ora</a>
  `;
  document.body.appendChild(box);
}

function forseAvviaRedirectAutomatico() {
  if (!splashFinito) return;
  if (redirectEffettuato || modaleRedirectAperto) return;
  const adesso = Date.now() / 1000;
  const eventiInCorso = [];

  if (eventiMostrati.atp && matchInCorso(eventiMostrati.atp, adesso)) {
    eventiInCorso.push({ tipo: "atp", evento: eventiMostrati.atp });
  }
  if (eventiMostrati.wta && matchInCorso(eventiMostrati.wta, adesso)) {
    eventiInCorso.push({ tipo: "wta", evento: eventiMostrati.wta });
  }

  if (eventiInCorso.length === 0) return;
  avviaRedirectConCountdown(eventiInCorso[0].evento, eventiInCorso[1]?.evento || null);
}

function selezionaMatch(lista, adessoSecondi) {
  if (!lista || lista.length === 0) return null;
  let m = lista.find((x) => matchInCorso(x, adessoSecondi));
  if (!m) m = lista.find((x) => x.startTimestamp && x.startTimestamp > adessoSecondi);
  if (!m) m = lista.find((x) => !x.startTimestamp);
  return m || null;
}

async function init() {
  const inizio = Date.now();
  try {
    const data = await fetch("calendar_tennis.json?t=" + Date.now()).then((r) => r.json());
    const adessoSecondi = Date.now() / 1000;

    const daMostrareATP = selezionaMatch(data.atp || [], adessoSecondi);
    const daMostrareWTA = selezionaMatch(data.wta || [], adessoSecondi);

    eventiMostrati.atp = daMostrareATP;
    eventiMostrati.wta = daMostrareWTA;

    elCardATP.innerHTML = daMostrareATP
      ? renderCardTennis(daMostrareATP, "ATP")
      : `<p class="nota info">Nessun match ATP in programma</p>`;

    elCardWTA.innerHTML = daMostrareWTA
      ? renderCardTennis(daMostrareWTA, "WTA")
      : `<p class="nota info">Nessun match WTA in programma</p>`;

    elGriglia.hidden = false;

    avviaTuttiCountdown();

    await attendiRisorse(elGriglia);

    const trascorso = Date.now() - inizio;
    const attesa = Math.max(0, DURATA_MIN_SPLASH - trascorso);
    if (attesa > 0) await new Promise((r) => setTimeout(r, attesa));

    await nascondiSplash();

    splashFinito = true;
    forseAvviaRedirectAutomatico();
  } catch (err) {
    console.error(err);
    await nascondiSplash();
    elErrore.hidden = false;
    elErrDettaglio.textContent = err.message;
  }
}

function renderCardTennis(m, label) {
  const d = m.destinazione || {};
  let notaHtml = "";
  if (d.tipo === "tv") {
    notaHtml = `<div class="nota tv"><span class="nota-icona" aria-hidden="true">📡</span><span>${d.messaggio || "In chiaro in TV"}</span></div>`;
  } else if (d.tipo === "esterno") {
    notaHtml = `<div class="nota esterno"><span class="nota-icona" aria-hidden="true">📺</span><span>${d.messaggio || "Non disponibile sul nostro sito"}</span></div>`;
  } else if (d.tipo === "sconosciuto") {
    notaHtml = `<div class="nota info"><span class="nota-icona" aria-hidden="true">ℹ️</span><span>${d.messaggio || "Non disponibile sul nostro sito"}</span></div>`;
  }

  const url = d.tipo === "sito" ? (d.url || "") : "";
  const liveAttr = m.status === "live" ? "true" : "false";
  const tsAttr = m.startTimestamp
    ? `data-ts="${m.startTimestamp}" data-durata="${DURATA_TENNIS}"`
    : `data-ts=""`;
  const dataHtml = m.startTimestamp ? formattaDataOra(m.startTimestamp) : "Orario da definire";

  return `
    <div class="competizione">${m.tournament} · ${label}</div>
    <div class="squadre">
      <div class="squadra"><span class="nome">${m.p1}</span></div>
      <span class="vs">VS</span>
      <div class="squadra"><span class="nome">${m.p2}</span></div>
    </div>
    <div class="tennis-round">${m.round || ""}</div>
    <div class="data-ora">${dataHtml}</div>
    ${notaHtml}
    <div class="countdown-box">
      <div class="label">Inizio tra:</div>
      <div class="countdown" ${tsAttr} data-url="${url}" data-live="${liveAttr}"></div>
    </div>
  `;
}

function avviaTuttiCountdown() {
  function tick() {
    if (splashFinito) forseAvviaRedirectAutomatico();
    const adesso = Date.now();
    const elementi = Array.from(document.querySelectorAll("[data-ts]"));

    elementi.forEach((el) => {
      const tsRaw = el.dataset.ts;
      const url = el.dataset.url || "";
      const statoPrecedente = statoElementi.get(el) || "";

      if (!tsRaw) {
        if (statoPrecedente !== "senza-orario") {
          el.textContent = "Orario da definire";
          statoElementi.set(el, "senza-orario");
        }
        return;
      }

      const ts = parseInt(tsRaw, 10) * 1000;
      const durata = parseInt(el.dataset.durata, 10) * 1000;
      const diff = ts - adesso;
      const isLive = el.dataset.live === "true";

      if (isLive) {
        if (url) {
          if (statoPrecedente !== "bottone") {
            el.innerHTML = `<button class="btn-guarda">Guarda ora</button>`;
            el.querySelector(".btn-guarda").addEventListener("click", () => {
              window.location.href = url;
            });
            statoElementi.set(el, "bottone");
          }
        } else if (statoPrecedente !== "in-corso") {
          el.textContent = "in corso";
          statoElementi.set(el, "in-corso");
        }
        return;
      }

      if (diff > 0) {
        el.textContent = formattaCountdown(ts);
        statoElementi.set(el, "attesa");
      } else if (adesso < ts + durata) {
        if (url) {
          if (statoPrecedente !== "bottone") {
            el.innerHTML = `<button class="btn-guarda">Guarda ora</button>`;
            el.querySelector(".btn-guarda").addEventListener("click", () => {
              window.location.href = url;
            });
            statoElementi.set(el, "bottone");
          }
        } else if (statoPrecedente !== "in-corso") {
          el.textContent = "in corso";
          statoElementi.set(el, "in-corso");
        }
      } else if (statoPrecedente !== "terminato") {
        el.textContent = "terminato";
        statoElementi.set(el, "terminato");
      }
    });
  }

  tick();
  setInterval(tick, 1000);
}

init();
