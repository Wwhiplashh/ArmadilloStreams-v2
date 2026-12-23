// =====================================================
// CONFIGURAZIONE
// =====================================================
const MARGINE_MS = 0;
const DURATA_CALCIO = 3 * 60 * 60; // 3 ore (in secondi)
const DURATA_REDIRECT = 5; // secondi di countdown prima del redirect
const TOLLERANZA_F1 = 30 * 60; // secondi di tolleranza post-fine (se risultati assenti)
const DURATA_MIN_SPLASH = 1800; // ms minimi di permanenza dello splash
const DURATA_FADE_SPLASH = 600; // ms del fade-out (allineato alla transizione CSS)

// =====================================================
// ELEMENTI
// =====================================================
const elSplash = document.getElementById("splash");
const elErrore = document.getElementById("errore");
const elErrDettaglio = document.getElementById("errore-dettaglio");
const elGriglia = document.getElementById("griglia");
const elCardInter = document.getElementById("card-inter");
const elCardF1 = document.getElementById("card-f1");

const statoElementi = new WeakMap();

let redirectEffettuato = false;
let modaleRedirectAperto = false;
let eventiMostrati = { inter: null, f1: null };
let splashFinito = false;

// =====================================================
// UTILS
// =====================================================
function formattaCountdown(tsMs) {
  const diff = tsMs - Date.now();
  if (diff <= 0) return "in corso";

  const g = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / (1000 * 60)) % 60);
  const s = Math.floor((diff / 1000) % 60);

  if (g > 0) {
    return `${g}g ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
  }
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

function formattaDataOra(tsSecondi) {
  const data = new Date(tsSecondi * 1000);

  const dataStr = data.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const oraStr = data.toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const dataCap = dataStr.charAt(0).toUpperCase() + dataStr.slice(1);
  return `${dataCap} ore ${oraStr}`;
}

function formattaCompetizione(nome) {
  if (!nome) return "";
  const low = nome.toLowerCase();
  if (low === "super cup" || low === "supercoppa" || low === "supercoppa italiana") {
    return "Supercoppa";
  }
  return nome;
}

function nomeEvento(evento) {
  if (evento.competizione) {
    return `${evento.home_team} – ${evento.away_team}`;
  }
  return `${evento.sessione} · ${evento.gp}`;
}

function sessioneF1InCorso(s, adessoSecondi) {
  const durata = s.durata || 2 * 60 * 60;
  const fine = s.startTimestamp + durata;
  if (s.startTimestamp <= adessoSecondi && adessoSecondi < fine) return true;
  const haRisultati = s.risultatiFerrari && s.risultatiFerrari.length > 0;
  if (fine <= adessoSecondi && adessoSecondi < fine + TOLLERANZA_F1 && !haRisultati) {
    return true;
  }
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
    setTimeout(() => {
      elSplash.remove();
      resolve();
    }, DURATA_FADE_SPLASH);
  });
}

// =====================================================
// REDIRECT CON MODALE CENTRATO
// =====================================================
function avviaRedirectConCountdown(eventoPrioritario, eventoSecondario) {
  if (!eventoPrioritario || !eventoPrioritario.destinazione) return;
  const dest = eventoPrioritario.destinazione;
  if (dest.tipo !== "sito" || !dest.url) return;
  if (redirectEffettuato || modaleRedirectAperto) return;

  modaleRedirectAperto = true;

  const overlay = document.createElement("div");
  overlay.id = "overlay-redirect";
  overlay.style.cssText = `
    position: fixed; inset: 0; background: rgba(0,0,0,0.65);
    display: flex; align-items: center; justify-content: center;
    z-index: 9999; padding: 20px;
  `;

  const card = document.createElement("div");
  card.style.cssText = `
    background: #1a1a2e; color: #fff; border-radius: 14px;
    padding: 28px 32px; max-width: 460px; width: 100%;
    text-align: center; box-shadow: 0 12px 40px rgba(0,0,0,0.5);
    font-family: inherit;
  `;

  const nome = nomeEvento(eventoPrioritario);

  card.innerHTML = `
    <div style="font-size: 1.05rem; line-height: 1.5; margin-bottom: 18px;">
      Tra <strong id="countdown-redirect" style="font-size: 1.6rem; color: #f4a261;">${DURATA_REDIRECT}</strong>
      secondi verrai reindirizzato alla diretta di<br>
      <strong style="font-size: 1.15rem;">${nome}</strong>
    </div>
    <button id="annulla-redirect" style="
      background: #e63946; color: #fff; border: none;
      padding: 12px 28px; border-radius: 8px; cursor: pointer;
      font-size: 1rem; font-weight: 600; width: 100%;
    ">Annulla</button>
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
  const nome = nomeEvento(evento);
  const box = document.createElement("div");
  box.id = "box-secondario";
  box.style.cssText = `
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
    background: #2d6a4f; color: #fff; padding: 14px 20px;
    border-radius: 10px; z-index: 9998; display: flex;
    gap: 14px; align-items: center; font-size: 0.95rem;
    box-shadow: 0 6px 20px rgba(0,0,0,0.35); max-width: 92%;
    flex-wrap: wrap; justify-content: center;
  `;
  box.innerHTML = `
    <span>C'è anche <strong>${nome}</strong> in corso.</span>
    <a href="${evento.destinazione.url}" style="
      background: #fff; color: #2d6a4f; padding: 8px 18px;
      border-radius: 6px; text-decoration: none; font-weight: 700;
      white-space: nowrap;
    ">Guarda ora</a>
  `;
  document.body.appendChild(box);
}

function forseAvviaRedirectAutomatico() {
  if (!splashFinito) return;
  if (redirectEffettuato || modaleRedirectAperto) return;

  const adesso = Date.now() / 1000;
  const eventiInCorso = [];

  if (eventiMostrati.inter) {
    const p = eventiMostrati.inter;
    if (p.startTimestamp <= adesso && adesso < p.startTimestamp + DURATA_CALCIO) {
      eventiInCorso.push({ tipo: "inter", evento: p });
    }
  }

  if (eventiMostrati.f1) {
    const s = eventiMostrati.f1;
    const durata = s.durata || 2 * 60 * 60;
    if (s.startTimestamp <= adesso && adesso < s.startTimestamp + durata) {
      eventiInCorso.push({ tipo: "f1", evento: s });
    }
  }

  if (eventiInCorso.length === 0) return;

  avviaRedirectConCountdown(
    eventiInCorso[0].evento,
    eventiInCorso[1]?.evento || null
  );
}

// =====================================================
// INIT
// =====================================================
async function init() {
  const inizio = Date.now();

  try {
    const [calcio, f1] = await Promise.all([
      fetch("calendar.json?t=" + Date.now()).then(r => r.json()),
      fetch("calendar_f1.json?t=" + Date.now()).then(r => r.json()),
    ]);

    const adessoSecondi = Date.now() / 1000;

    // --- INTER ---
    let daMostrareInter = calcio.find(p => {
      return p.startTimestamp <= adessoSecondi &&
             adessoSecondi < p.startTimestamp + DURATA_CALCIO;
    });
    if (!daMostrareInter) {
      daMostrareInter = calcio.find(p => p.startTimestamp > adessoSecondi);
    }

    // --- F1 (con heuristic di tolleranza) ---
    let daMostrareF1 = f1.find(s => sessioneF1InCorso(s, adessoSecondi));
    if (!daMostrareF1) {
      daMostrareF1 = f1.find(s => s.startTimestamp > adessoSecondi);
    }

    eventiMostrati.inter = daMostrareInter || null;
    eventiMostrati.f1 = daMostrareF1 || null;

    // --- F1: ultima sessione conclusa CON risultati Ferrari ---
    let ultimiRisultatiF1 = null;
    if (daMostrareF1) {
      for (let i = f1.length - 1; i >= 0; i--) {
        const s = f1[i];
        const durata = s.durata || 2 * 60 * 60;
        const conclusa = s.startTimestamp + durata < adessoSecondi;
        const haRisultati = s.risultatiFerrari && s.risultatiFerrari.length > 0;
        const stessoRound = s.round === daMostrareF1.round;

        if (conclusa && haRisultati && stessoRound) {
          ultimiRisultatiF1 = s;
          break;
        }
      }
    }

    // --- Rendering card Inter ---
    if (daMostrareInter) {
      elCardInter.innerHTML = renderCardInter(daMostrareInter);
    } else {
      elCardInter.innerHTML = `<p class="nota info">Nessuna partita in programma</p>`;
    }

    // --- Rendering card F1 ---
    if (daMostrareF1) {
      elCardF1.innerHTML = renderCardF1(daMostrareF1, ultimiRisultatiF1);
    } else {
      const tipoInter = daMostrareInter?.destinazione?.tipo || "";
      const interHaNota = tipoInter === "esterno" || tipoInter === "tv" || tipoInter === "sconosciuto";
      elCardF1.innerHTML = renderCardF1Vuota(interHaNota);
    }

    elGriglia.hidden = false;

    avviaTuttiCountdown();

    await attendiRisorse(elGriglia);

    const trascorso = Date.now() - inizio;
    const attesa = Math.max(0, DURATA_MIN_SPLASH - trascorso);
    if (attesa > 0) {
      await new Promise(r => setTimeout(r, attesa));
    }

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

// =====================================================
// RENDER CARD INTER
// =====================================================
function renderCardInter(p) {
  const d = p.destinazione || {};
  let notaHtml = "";
  if (d.tipo === "esterno") {
    notaHtml = `<div class="nota esterno"><span class="nota-icona" aria-hidden="true">📺</span><span>${d.messaggio || "Non disponibile sul nostro sito"}</span></div>`;
  } else if (d.tipo === "tv") {
    notaHtml = `<div class="nota tv"><span class="nota-icona" aria-hidden="true">📡</span><span>${d.messaggio || "In chiaro in TV"}</span></div>`;
  } else if (d.tipo === "sconosciuto") {
    notaHtml = `<div class="nota info"><span class="nota-icona" aria-hidden="true">ℹ️</span><span>${d.messaggio || "Non disponibile sul nostro sito"}</span></div>`;
  }

  const url = d.tipo === "sito" ? (d.url || "") : "";
  const competizione = formattaCompetizione(p.competizione);

  return `
    <div class="competizione">${competizione}</div>
    <div class="squadre">
      <div class="squadra">
        <img class="logo" src="${p.home_logo}" alt="${p.home_team}">
        <span class="nome">${p.home_team}</span>
      </div>
      <span class="vs">VS</span>
      <div class="squadra">
        <img class="logo" src="${p.away_logo}" alt="${p.away_team}">
        <span class="nome">${p.away_team}</span>
      </div>
    </div>
    <div class="data-ora">${formattaDataOra(p.startTimestamp)}</div>
    ${notaHtml}
    <div class="countdown-box">
      <div class="label">Inizio tra:</div>
      <div class="countdown"
           data-ts="${p.startTimestamp}"
           data-durata="${DURATA_CALCIO}"
           data-url="${url}"></div>
    </div>
  `;
}

// =====================================================
// RENDER CARD F1
// =====================================================
function renderCardF1(s, ultimiRisultati) {
  let risultatiHtml = "";

  if (s.risultatiFerrari && s.risultatiFerrari.length > 0) {
    risultatiHtml = `
      <div class="f1-risultati">
        <div class="f1-risultati-titolo">Risultato ${s.sessione}</div>
        ${s.risultatiFerrari.map(f => `
          <div class="ferrari-row">
            <span>${f.pilota}</span>
            <span class="pos">P${f.posizione}</span>
          </div>
        `).join("")}
      </div>
    `;
  } else if (ultimiRisultati) {
    risultatiHtml = `
      <div class="f1-risultati">
        <div class="f1-risultati-titolo">Ultimi risultati</div>
        <div class="f1-risultati-sessione">
          <span class="f1-risultati-dot"></span>
          ${ultimiRisultati.sessione} · ${ultimiRisultati.gp}
        </div>
        ${ultimiRisultati.risultatiFerrari.map(f => `
          <div class="ferrari-row">
            <span>${f.pilota}</span>
            <span class="pos">P${f.posizione}</span>
          </div>
        `).join("")}
      </div>
    `;
  }

  const d = s.destinazione || {};
  const url = d.url || "";
  const durata = s.durata || 2 * 60 * 60;
  const conclusa = (s.risultatiFerrari && s.risultatiFerrari.length > 0) ? "true" : "false";

  return `
    <div class="f1-sessione">${s.sessione}</div>
    <div class="f1-header">
      <div class="f1-gp">${s.gp}</div>
      <div class="f1-luogo">${s.circuito}${s.localita ? ", " + s.localita : ""}</div>
    </div>
    <div class="data-ora">${formattaDataOra(s.startTimestamp)}</div>
    <div class="countdown-box">
      <div class="label">Inizio ${s.sessione} tra:</div>
      <div class="countdown"
           data-ts="${s.startTimestamp}"
           data-durata="${durata}"
           data-url="${url}"
           data-conclusa="${conclusa}"></div>
    </div>
    ${risultatiHtml}
  `;
}

function renderCardF1Vuota(mostraNotaSegnaposto) {
  const segnaposto = mostraNotaSegnaposto
    ? `<div class="nota" aria-hidden="true" style="visibility:hidden">&nbsp;</div>`
    : "";

  return `
    <div class="f1-sessione">Formula 1</div>
    <div class="f1-header">
      <div class="f1-gp">Stagione conclusa</div>
      <div class="f1-luogo">Nessun evento in programma</div>
    </div>
    <div class="data-ora" aria-hidden="true">&nbsp;</div>
    ${segnaposto}
    <div class="countdown-box">
      <div class="label">Nessuna sessione in programma</div>
      <div class="countdown">—</div>
    </div>
  `;
}

// =====================================================
// COUNTDOWN (solo UI)
// =====================================================
function avviaTuttiCountdown() {
  function tick() {
    if (splashFinito) forseAvviaRedirectAutomatico();

    const adesso = Date.now();
    const elementi = Array.from(document.querySelectorAll("[data-ts]"));

    elementi.forEach(el => {
      const ts = parseInt(el.dataset.ts, 10) * 1000;
      const durata = parseInt(el.dataset.durata, 10) * 1000;
      const url = el.dataset.url || "";
      const diff = ts - adesso;
      const statoPrecedente = statoElementi.get(el) || "";

      const isF1 = el.dataset.conclusa !== undefined;
      const conclusa = el.dataset.conclusa === "true";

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
        } else {
          if (statoPrecedente !== "in-corso") {
            el.textContent = "in corso";
            statoElementi.set(el, "in-corso");
          }
        }
      } else if (isF1 && !conclusa && adesso < ts + durata + TOLLERANZA_F1 * 1000) {
        if (statoPrecedente !== "in-corso") {
          el.textContent = "in corso";
          statoElementi.set(el, "in-corso");
        }
      } else {
        if (statoPrecedente !== "terminato") {
          el.textContent = "terminato";
          statoElementi.set(el, "terminato");
        }
      }
    });
  }

  tick();
  setInterval(tick, 1000);
}

// =====================================================
// VIA!
// =====================================================
init();// =====================================================
// CONFIGURAZIONE
// =====================================================
const MARGINE_MS = 0;
const DURATA_CALCIO = 3 * 60 * 60; // 3 ore (in secondi)
const DURATA_REDIRECT = 5; // secondi di countdown prima del redirect
const TOLLERANZA_F1 = 30 * 60; // secondi di tolleranza post-fine (se risultati assenti)
const DURATA_MIN_SPLASH = 1800; // ms minimi di permanenza dello splash
const DURATA_FADE_SPLASH = 600; // ms del fade-out (allineato alla transizione CSS)

// =====================================================
// ELEMENTI
// =====================================================
const elSplash = document.getElementById("splash");
const elErrore = document.getElementById("errore");
const elErrDettaglio = document.getElementById("errore-dettaglio");
const elGriglia = document.getElementById("griglia");
const elCardInter = document.getElementById("card-inter");
const elCardF1 = document.getElementById("card-f1");

const statoElementi = new WeakMap();

let redirectEffettuato = false;
let modaleRedirectAperto = false;
let eventiMostrati = { inter: null, f1: null };
let splashFinito = false;

// =====================================================
// UTILS
// =====================================================
function formattaCountdown(tsMs) {
  const diff = tsMs - Date.now();
  if (diff <= 0) return "in corso";

  const g = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / (1000 * 60)) % 60);
  const s = Math.floor((diff / 1000) % 60);

  if (g > 0) {
    return `${g}g ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
  }
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

function formattaDataOra(tsSecondi) {
  const data = new Date(tsSecondi * 1000);

  const dataStr = data.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const oraStr = data.toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const dataCap = dataStr.charAt(0).toUpperCase() + dataStr.slice(1);
  return `${dataCap} ore ${oraStr}`;
}

function formattaCompetizione(nome) {
  if (!nome) return "";
  const low = nome.toLowerCase();
  if (low === "super cup" || low === "supercoppa" || low === "supercoppa italiana") {
    return "Supercoppa";
  }
  return nome;
}

function nomeEvento(evento) {
  if (evento.competizione) {
    return `${evento.home_team} – ${evento.away_team}`;
  }
  return `${evento.sessione} · ${evento.gp}`;
}

function sessioneF1InCorso(s, adessoSecondi) {
  const durata = s.durata || 2 * 60 * 60;
  const fine = s.startTimestamp + durata;
  if (s.startTimestamp <= adessoSecondi && adessoSecondi < fine) return true;
  const haRisultati = s.risultatiFerrari && s.risultatiFerrari.length > 0;
  if (fine <= adessoSecondi && adessoSecondi < fine + TOLLERANZA_F1 && !haRisultati) {
    return true;
  }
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
    setTimeout(() => {
      elSplash.remove();
      resolve();
    }, DURATA_FADE_SPLASH);
  });
}

// =====================================================
// REDIRECT CON MODALE CENTRATO
// =====================================================
function avviaRedirectConCountdown(eventoPrioritario, eventoSecondario) {
  if (!eventoPrioritario || !eventoPrioritario.destinazione) return;
  const dest = eventoPrioritario.destinazione;
  if (dest.tipo !== "sito" || !dest.url) return;
  if (redirectEffettuato || modaleRedirectAperto) return;

  modaleRedirectAperto = true;

  const overlay = document.createElement("div");
  overlay.id = "overlay-redirect";
  overlay.style.cssText = `
    position: fixed; inset: 0; background: rgba(0,0,0,0.65);
    display: flex; align-items: center; justify-content: center;
    z-index: 9999; padding: 20px;
  `;

  const card = document.createElement("div");
  card.style.cssText = `
    background: #1a1a2e; color: #fff; border-radius: 14px;
    padding: 28px 32px; max-width: 460px; width: 100%;
    text-align: center; box-shadow: 0 12px 40px rgba(0,0,0,0.5);
    font-family: inherit;
  `;

  const nome = nomeEvento(eventoPrioritario);

  card.innerHTML = `
    <div style="font-size: 1.05rem; line-height: 1.5; margin-bottom: 18px;">
      Tra <strong id="countdown-redirect" style="font-size: 1.6rem; color: #f4a261;">${DURATA_REDIRECT}</strong>
      secondi verrai reindirizzato alla diretta di<br>
      <strong style="font-size: 1.15rem;">${nome}</strong>
    </div>
    <button id="annulla-redirect" style="
      background: #e63946; color: #fff; border: none;
      padding: 12px 28px; border-radius: 8px; cursor: pointer;
      font-size: 1rem; font-weight: 600; width: 100%;
    ">Annulla</button>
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
  const nome = nomeEvento(evento);
  const box = document.createElement("div");
  box.id = "box-secondario";
  box.style.cssText = `
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
    background: #2d6a4f; color: #fff; padding: 14px 20px;
    border-radius: 10px; z-index: 9998; display: flex;
    gap: 14px; align-items: center; font-size: 0.95rem;
    box-shadow: 0 6px 20px rgba(0,0,0,0.35); max-width: 92%;
    flex-wrap: wrap; justify-content: center;
  `;
  box.innerHTML = `
    <span>C'è anche <strong>${nome}</strong> in corso.</span>
    <a href="${evento.destinazione.url}" style="
      background: #fff; color: #2d6a4f; padding: 8px 18px;
      border-radius: 6px; text-decoration: none; font-weight: 700;
      white-space: nowrap;
    ">Guarda ora</a>
  `;
  document.body.appendChild(box);
}

function forseAvviaRedirectAutomatico() {
  if (!splashFinito) return;
  if (redirectEffettuato || modaleRedirectAperto) return;

  const adesso = Date.now() / 1000;
  const eventiInCorso = [];

  if (eventiMostrati.inter) {
    const p = eventiMostrati.inter;
    if (p.startTimestamp <= adesso && adesso < p.startTimestamp + DURATA_CALCIO) {
      eventiInCorso.push({ tipo: "inter", evento: p });
    }
  }

  if (eventiMostrati.f1) {
    const s = eventiMostrati.f1;
    const durata = s.durata || 2 * 60 * 60;
    if (s.startTimestamp <= adesso && adesso < s.startTimestamp + durata) {
      eventiInCorso.push({ tipo: "f1", evento: s });
    }
  }

  if (eventiInCorso.length === 0) return;

  avviaRedirectConCountdown(
    eventiInCorso[0].evento,
    eventiInCorso[1]?.evento || null
  );
}

// =====================================================
// INIT
// =====================================================
async function init() {
  const inizio = Date.now();

  try {
    const [calcio, f1] = await Promise.all([
      fetch("calendar.json?t=" + Date.now()).then(r => r.json()),
      fetch("calendar_f1.json?t=" + Date.now()).then(r => r.json()),
    ]);

    const adessoSecondi = Date.now() / 1000;

    // --- INTER ---
    let daMostrareInter = calcio.find(p => {
      return p.startTimestamp <= adessoSecondi &&
             adessoSecondi < p.startTimestamp + DURATA_CALCIO;
    });
    if (!daMostrareInter) {
      daMostrareInter = calcio.find(p => p.startTimestamp > adessoSecondi);
    }

    // --- F1 (con heuristic di tolleranza) ---
    let daMostrareF1 = f1.find(s => sessioneF1InCorso(s, adessoSecondi));
    if (!daMostrareF1) {
      daMostrareF1 = f1.find(s => s.startTimestamp > adessoSecondi);
    }

    eventiMostrati.inter = daMostrareInter || null;
    eventiMostrati.f1 = daMostrareF1 || null;

    // --- F1: ultima sessione conclusa CON risultati Ferrari ---
    let ultimiRisultatiF1 = null;
    if (daMostrareF1) {
      for (let i = f1.length - 1; i >= 0; i--) {
        const s = f1[i];
        const durata = s.durata || 2 * 60 * 60;
        const conclusa = s.startTimestamp + durata < adessoSecondi;
        const haRisultati = s.risultatiFerrari && s.risultatiFerrari.length > 0;
        const stessoRound = s.round === daMostrareF1.round;

        if (conclusa && haRisultati && stessoRound) {
          ultimiRisultatiF1 = s;
          break;
        }
      }
    }

    // --- Rendering card Inter ---
    if (daMostrareInter) {
      elCardInter.innerHTML = renderCardInter(daMostrareInter);
    } else {
      elCardInter.innerHTML = `<p class="nota info">Nessuna partita in programma</p>`;
    }

    // --- Rendering card F1 ---
    if (daMostrareF1) {
      elCardF1.innerHTML = renderCardF1(daMostrareF1, ultimiRisultatiF1);
    } else {
      const tipoInter = daMostrareInter?.destinazione?.tipo || "";
      const interHaNota = tipoInter === "esterno" || tipoInter === "tv" || tipoInter === "sconosciuto";
      elCardF1.innerHTML = renderCardF1Vuota(interHaNota);
    }

    elGriglia.hidden = false;

    avviaTuttiCountdown();

    await attendiRisorse(elGriglia);

    const trascorso = Date.now() - inizio;
    const attesa = Math.max(0, DURATA_MIN_SPLASH - trascorso);
    if (attesa > 0) {
      await new Promise(r => setTimeout(r, attesa));
    }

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

// =====================================================
// RENDER CARD INTER
// =====================================================
function renderCardInter(p) {
  const d = p.destinazione || {};
  let notaHtml = "";
  if (d.tipo === "esterno") {
    notaHtml = `<div class="nota esterno"><span class="nota-icona" aria-hidden="true">📺</span><span>${d.messaggio || "Non disponibile sul nostro sito"}</span></div>`;
  } else if (d.tipo === "tv") {
    notaHtml = `<div class="nota tv"><span class="nota-icona" aria-hidden="true">📡</span><span>${d.messaggio || "In chiaro in TV"}</span></div>`;
  } else if (d.tipo === "sconosciuto") {
    notaHtml = `<div class="nota info"><span class="nota-icona" aria-hidden="true">ℹ️</span><span>${d.messaggio || "Non disponibile sul nostro sito"}</span></div>`;
  }

  const url = d.tipo === "sito" ? (d.url || "") : "";
  const competizione = formattaCompetizione(p.competizione);

  return `
    <div class="competizione">${competizione}</div>
    <div class="squadre">
      <div class="squadra">
        <img class="logo" src="${p.home_logo}" alt="${p.home_team}">
        <span class="nome">${p.home_team}</span>
      </div>
      <span class="vs">VS</span>
      <div class="squadra">
        <img class="logo" src="${p.away_logo}" alt="${p.away_team}">
        <span class="nome">${p.away_team}</span>
      </div>
    </div>
    <div class="data-ora">${formattaDataOra(p.startTimestamp)}</div>
    ${notaHtml}
    <div class="countdown-box">
      <div class="label">Inizio tra:</div>
      <div class="countdown"
           data-ts="${p.startTimestamp}"
           data-durata="${DURATA_CALCIO}"
           data-url="${url}"></div>
    </div>
  `;
}

// =====================================================
// RENDER CARD F1
// =====================================================
function renderCardF1(s, ultimiRisultati) {
  let risultatiHtml = "";

  if (s.risultatiFerrari && s.risultatiFerrari.length > 0) {
    risultatiHtml = `
      <div class="f1-risultati">
        <div class="f1-risultati-titolo">Risultato ${s.sessione}</div>
        ${s.risultatiFerrari.map(f => `
          <div class="ferrari-row">
            <span>${f.pilota}</span>
            <span class="pos">P${f.posizione}</span>
          </div>
        `).join("")}
      </div>
    `;
  } else if (ultimiRisultati) {
    risultatiHtml = `
      <div class="f1-risultati">
        <div class="f1-risultati-titolo">Ultimi risultati</div>
        <div class="f1-risultati-sessione">
          <span class="f1-risultati-dot"></span>
          ${ultimiRisultati.sessione} · ${ultimiRisultati.gp}
        </div>
        ${ultimiRisultati.risultatiFerrari.map(f => `
          <div class="ferrari-row">
            <span>${f.pilota}</span>
            <span class="pos">P${f.posizione}</span>
          </div>
        `).join("")}
      </div>
    `;
  }

  const d = s.destinazione || {};
  const url = d.url || "";
  const durata = s.durata || 2 * 60 * 60;
  const conclusa = (s.risultatiFerrari && s.risultatiFerrari.length > 0) ? "true" : "false";

  return `
    <div class="f1-sessione">${s.sessione}</div>
    <div class="f1-header">
      <div class="f1-gp">${s.gp}</div>
      <div class="f1-luogo">${s.circuito}${s.localita ? ", " + s.localita : ""}</div>
    </div>
    <div class="data-ora">${formattaDataOra(s.startTimestamp)}</div>
    <div class="countdown-box">
      <div class="label">Inizio ${s.sessione} tra:</div>
      <div class="countdown"
           data-ts="${s.startTimestamp}"
           data-durata="${durata}"
           data-url="${url}"
           data-conclusa="${conclusa}"></div>
    </div>
    ${risultatiHtml}
  `;
}

function renderCardF1Vuota(mostraNotaSegnaposto) {
  const segnaposto = mostraNotaSegnaposto
    ? `<div class="nota" aria-hidden="true" style="visibility:hidden">&nbsp;</div>`
    : "";

  return `
    <div class="f1-sessione">Formula 1</div>
    <div class="f1-header">
      <div class="f1-gp">Stagione conclusa</div>
      <div class="f1-luogo">Nessun evento in programma</div>
    </div>
    <div class="data-ora" aria-hidden="true">&nbsp;</div>
    ${segnaposto}
    <div class="countdown-box">
      <div class="label">Nessuna sessione in programma</div>
      <div class="countdown">—</div>
    </div>
  `;
}

// =====================================================
// COUNTDOWN (solo UI)
// =====================================================
function avviaTuttiCountdown() {
  function tick() {
    if (splashFinito) forseAvviaRedirectAutomatico();

    const adesso = Date.now();
    const elementi = Array.from(document.querySelectorAll("[data-ts]"));

    elementi.forEach(el => {
      const ts = parseInt(el.dataset.ts, 10) * 1000;
      const durata = parseInt(el.dataset.durata, 10) * 1000;
      const url = el.dataset.url || "";
      const diff = ts - adesso;
      const statoPrecedente = statoElementi.get(el) || "";

      const isF1 = el.dataset.conclusa !== undefined;
      const conclusa = el.dataset.conclusa === "true";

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
        } else {
          if (statoPrecedente !== "in-corso") {
            el.textContent = "in corso";
            statoElementi.set(el, "in-corso");
          }
        }
      } else if (isF1 && !conclusa && adesso < ts + durata + TOLLERANZA_F1 * 1000) {
        if (statoPrecedente !== "in-corso") {
          el.textContent = "in corso";
          statoElementi.set(el, "in-corso");
        }
      } else {
        if (statoPrecedente !== "terminato") {
          el.textContent = "terminato";
          statoElementi.set(el, "terminato");
        }
      }
    });
  }

  tick();
  setInterval(tick, 1000);
}

// =====================================================
// VIA!
// =====================================================
init();// =====================================================
// CONFIGURAZIONE
// =====================================================
const MARGINE_MS = 0;
const DURATA_CALCIO = 3 * 60 * 60; // 3 ore (in secondi)
const DURATA_REDIRECT = 5; // secondi di countdown prima del redirect
const TOLLERANZA_F1 = 30 * 60; // secondi di tolleranza post-fine (se risultati assenti)
const DURATA_MIN_SPLASH = 1800; // ms minimi di permanenza dello splash
const DURATA_FADE_SPLASH = 600; // ms del fade-out (allineato alla transizione CSS)

// =====================================================
// ELEMENTI
// =====================================================
const elSplash = document.getElementById("splash");
const elErrore = document.getElementById("errore");
const elErrDettaglio = document.getElementById("errore-dettaglio");
const elGriglia = document.getElementById("griglia");
const elCardInter = document.getElementById("card-inter");
const elCardF1 = document.getElementById("card-f1");

const statoElementi = new WeakMap();

let redirectEffettuato = false;
let modaleRedirectAperto = false;
let eventiMostrati = { inter: null, f1: null };
let splashFinito = false;

// =====================================================
// UTILS
// =====================================================
function formattaCountdown(tsMs) {
  const diff = tsMs - Date.now();
  if (diff <= 0) return "in corso";

  const g = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / (1000 * 60)) % 60);
  const s = Math.floor((diff / 1000) % 60);

  if (g > 0) {
    return `${g}g ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
  }
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

function formattaDataOra(tsSecondi) {
  const data = new Date(tsSecondi * 1000);

  const dataStr = data.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const oraStr = data.toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const dataCap = dataStr.charAt(0).toUpperCase() + dataStr.slice(1);
  return `${dataCap} ore ${oraStr}`;
}

function formattaCompetizione(nome) {
  if (!nome) return "";
  const low = nome.toLowerCase();
  if (low === "super cup" || low === "supercoppa" || low === "supercoppa italiana") {
    return "Supercoppa";
  }
  return nome;
}

function nomeEvento(evento) {
  if (evento.competizione) {
    return `${evento.home_team} – ${evento.away_team}`;
  }
  return `${evento.sessione} · ${evento.gp}`;
}

function sessioneF1InCorso(s, adessoSecondi) {
  const durata = s.durata || 2 * 60 * 60;
  const fine = s.startTimestamp + durata;
  if (s.startTimestamp <= adessoSecondi && adessoSecondi < fine) return true;
  const haRisultati = s.risultatiFerrari && s.risultatiFerrari.length > 0;
  if (fine <= adessoSecondi && adessoSecondi < fine + TOLLERANZA_F1 && !haRisultati) {
    return true;
  }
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
    setTimeout(() => {
      elSplash.remove();
      resolve();
    }, DURATA_FADE_SPLASH);
  });
}

// =====================================================
// REDIRECT CON MODALE CENTRATO
// =====================================================
function avviaRedirectConCountdown(eventoPrioritario, eventoSecondario) {
  if (!eventoPrioritario || !eventoPrioritario.destinazione) return;
  const dest = eventoPrioritario.destinazione;
  if (dest.tipo !== "sito" || !dest.url) return;
  if (redirectEffettuato || modaleRedirectAperto) return;

  modaleRedirectAperto = true;

  const overlay = document.createElement("div");
  overlay.id = "overlay-redirect";
  overlay.style.cssText = `
    position: fixed; inset: 0; background: rgba(0,0,0,0.65);
    display: flex; align-items: center; justify-content: center;
    z-index: 9999; padding: 20px;
  `;

  const card = document.createElement("div");
  card.style.cssText = `
    background: #1a1a2e; color: #fff; border-radius: 14px;
    padding: 28px 32px; max-width: 460px; width: 100%;
    text-align: center; box-shadow: 0 12px 40px rgba(0,0,0,0.5);
    font-family: inherit;
  `;

  const nome = nomeEvento(eventoPrioritario);

  card.innerHTML = `
    <div style="font-size: 1.05rem; line-height: 1.5; margin-bottom: 18px;">
      Tra <strong id="countdown-redirect" style="font-size: 1.6rem; color: #f4a261;">${DURATA_REDIRECT}</strong>
      secondi verrai reindirizzato alla diretta di<br>
      <strong style="font-size: 1.15rem;">${nome}</strong>
    </div>
    <button id="annulla-redirect" style="
      background: #e63946; color: #fff; border: none;
      padding: 12px 28px; border-radius: 8px; cursor: pointer;
      font-size: 1rem; font-weight: 600; width: 100%;
    ">Annulla</button>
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
  const nome = nomeEvento(evento);
  const box = document.createElement("div");
  box.id = "box-secondario";
  box.style.cssText = `
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
    background: #2d6a4f; color: #fff; padding: 14px 20px;
    border-radius: 10px; z-index: 9998; display: flex;
    gap: 14px; align-items: center; font-size: 0.95rem;
    box-shadow: 0 6px 20px rgba(0,0,0,0.35); max-width: 92%;
    flex-wrap: wrap; justify-content: center;
  `;
  box.innerHTML = `
    <span>C'è anche <strong>${nome}</strong> in corso.</span>
    <a href="${evento.destinazione.url}" style="
      background: #fff; color: #2d6a4f; padding: 8px 18px;
      border-radius: 6px; text-decoration: none; font-weight: 700;
      white-space: nowrap;
    ">Guarda ora</a>
  `;
  document.body.appendChild(box);
}

function forseAvviaRedirectAutomatico() {
  if (!splashFinito) return;
  if (redirectEffettuato || modaleRedirectAperto) return;

  const adesso = Date.now() / 1000;
  const eventiInCorso = [];

  if (eventiMostrati.inter) {
    const p = eventiMostrati.inter;
    if (p.startTimestamp <= adesso && adesso < p.startTimestamp + DURATA_CALCIO) {
      eventiInCorso.push({ tipo: "inter", evento: p });
    }
  }

  if (eventiMostrati.f1) {
    const s = eventiMostrati.f1;
    const durata = s.durata || 2 * 60 * 60;
    if (s.startTimestamp <= adesso && adesso < s.startTimestamp + durata) {
      eventiInCorso.push({ tipo: "f1", evento: s });
    }
  }

  if (eventiInCorso.length === 0) return;

  avviaRedirectConCountdown(
    eventiInCorso[0].evento,
    eventiInCorso[1]?.evento || null
  );
}

// =====================================================
// INIT
// =====================================================
async function init() {
  const inizio = Date.now();

  try {
    const [calcio, f1] = await Promise.all([
      fetch("calendar.json?t=" + Date.now()).then(r => r.json()),
      fetch("calendar_f1.json?t=" + Date.now()).then(r => r.json()),
    ]);

    const adessoSecondi = Date.now() / 1000;

    // --- INTER ---
    let daMostrareInter = calcio.find(p => {
      return p.startTimestamp <= adessoSecondi &&
             adessoSecondi < p.startTimestamp + DURATA_CALCIO;
    });
    if (!daMostrareInter) {
      daMostrareInter = calcio.find(p => p.startTimestamp > adessoSecondi);
    }

    // --- F1 (con heuristic di tolleranza) ---
    let daMostrareF1 = f1.find(s => sessioneF1InCorso(s, adessoSecondi));
    if (!daMostrareF1) {
      daMostrareF1 = f1.find(s => s.startTimestamp > adessoSecondi);
    }

    eventiMostrati.inter = daMostrareInter || null;
    eventiMostrati.f1 = daMostrareF1 || null;

    // --- F1: ultima sessione conclusa CON risultati Ferrari ---
    let ultimiRisultatiF1 = null;
    if (daMostrareF1) {
      for (let i = f1.length - 1; i >= 0; i--) {
        const s = f1[i];
        const durata = s.durata || 2 * 60 * 60;
        const conclusa = s.startTimestamp + durata < adessoSecondi;
        const haRisultati = s.risultatiFerrari && s.risultatiFerrari.length > 0;
        const stessoRound = s.round === daMostrareF1.round;

        if (conclusa && haRisultati && stessoRound) {
          ultimiRisultatiF1 = s;
          break;
        }
      }
    }

    // --- Rendering card Inter ---
    if (daMostrareInter) {
      elCardInter.innerHTML = renderCardInter(daMostrareInter);
    } else {
      elCardInter.innerHTML = `<p class="nota info">Nessuna partita in programma</p>`;
    }

    // --- Rendering card F1 ---
    if (daMostrareF1) {
      elCardF1.innerHTML = renderCardF1(daMostrareF1, ultimiRisultatiF1);
    } else {
      elCardF1.innerHTML = renderCardF1Vuota();
    }

    elGriglia.hidden = false;

    avviaTuttiCountdown();

    await attendiRisorse(elGriglia);

    const trascorso = Date.now() - inizio;
    const attesa = Math.max(0, DURATA_MIN_SPLASH - trascorso);
    if (attesa > 0) {
      await new Promise(r => setTimeout(r, attesa));
    }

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

// =====================================================
// RENDER CARD INTER
// =====================================================
function renderCardInter(p) {
  const d = p.destinazione || {};
  let notaHtml = "";
  if (d.tipo === "esterno") {
    notaHtml = `<div class="nota esterno"><span class="nota-icona" aria-hidden="true">📺</span><span>${d.messaggio || "Non disponibile sul nostro sito"}</span></div>`;
  } else if (d.tipo === "tv") {
    notaHtml = `<div class="nota tv"><span class="nota-icona" aria-hidden="true">📡</span><span>${d.messaggio || "In chiaro in TV"}</span></div>`;
  } else if (d.tipo === "sconosciuto") {
    notaHtml = `<div class="nota info"><span class="nota-icona" aria-hidden="true">ℹ️</span><span>${d.messaggio || "Non disponibile sul nostro sito"}</span></div>`;
  }

  const url = d.tipo === "sito" ? (d.url || "") : "";
  const competizione = formattaCompetizione(p.competizione);

  return `
    <div class="competizione">${competizione}</div>
    <div class="squadre">
      <div class="squadra">
        <img class="logo" src="${p.home_logo}" alt="${p.home_team}">
        <span class="nome">${p.home_team}</span>
      </div>
      <span class="vs">VS</span>
      <div class="squadra">
        <img class="logo" src="${p.away_logo}" alt="${p.away_team}">
        <span class="nome">${p.away_team}</span>
      </div>
    </div>
    <div class="data-ora">${formattaDataOra(p.startTimestamp)}</div>
    ${notaHtml}
    <div class="countdown-box">
      <div class="label">Inizio tra:</div>
      <div class="countdown"
           data-ts="${p.startTimestamp}"
           data-durata="${DURATA_CALCIO}"
           data-url="${url}"></div>
    </div>
  `;
}

// =====================================================
// RENDER CARD F1
// =====================================================
function renderCardF1(s, ultimiRisultati) {
  let risultatiHtml = "";

  if (s.risultatiFerrari && s.risultatiFerrari.length > 0) {
    risultatiHtml = `
      <div class="f1-risultati">
        <div class="f1-risultati-titolo">Risultato ${s.sessione}</div>
        ${s.risultatiFerrari.map(f => `
          <div class="ferrari-row">
            <span>${f.pilota}</span>
            <span class="pos">P${f.posizione}</span>
          </div>
        `).join("")}
      </div>
    `;
  } else if (ultimiRisultati) {
    risultatiHtml = `
      <div class="f1-risultati">
        <div class="f1-risultati-titolo">Ultimi risultati</div>
        <div class="f1-risultati-sessione">
          <span class="f1-risultati-dot"></span>
          ${ultimiRisultati.sessione} · ${ultimiRisultati.gp}
        </div>
        ${ultimiRisultati.risultatiFerrari.map(f => `
          <div class="ferrari-row">
            <span>${f.pilota}</span>
            <span class="pos">P${f.posizione}</span>
          </div>
        `).join("")}
      </div>
    `;
  }

  const d = s.destinazione || {};
  const url = d.url || "";
  const durata = s.durata || 2 * 60 * 60;
  const conclusa = (s.risultatiFerrari && s.risultatiFerrari.length > 0) ? "true" : "false";

  return `
    <div class="f1-sessione">${s.sessione}</div>
    <div class="f1-header">
      <div class="f1-gp">${s.gp}</div>
      <div class="f1-luogo">${s.circuito}${s.localita ? ", " + s.localita : ""}</div>
    </div>
    <div class="data-ora">${formattaDataOra(s.startTimestamp)}</div>
    <div class="countdown-box">
      <div class="label">Inizio ${s.sessione} tra:</div>
      <div class="countdown"
           data-ts="${s.startTimestamp}"
           data-durata="${durata}"
           data-url="${url}"
           data-conclusa="${conclusa}"></div>
    </div>
    ${risultatiHtml}
  `;
}

function renderCardF1Vuota() {
  return `
    <div class="f1-sessione">Formula 1</div>
    <div class="f1-header">
      <div class="f1-gp">Stagione conclusa</div>
      <div class="f1-luogo">Nessun evento in programma</div>
    </div>
    <div class="data-ora" aria-hidden="true">&nbsp;</div>
    <div class="countdown-box">
      <div class="label">Nessuna sessione in programma</div>
      <div class="countdown">—</div>
    </div>
  `;
}

// =====================================================
// COUNTDOWN (solo UI)
// =====================================================
function avviaTuttiCountdown() {
  function tick() {
    if (splashFinito) forseAvviaRedirectAutomatico();

    const adesso = Date.now();
    const elementi = Array.from(document.querySelectorAll("[data-ts]"));

    elementi.forEach(el => {
      const ts = parseInt(el.dataset.ts, 10) * 1000;
      const durata = parseInt(el.dataset.durata, 10) * 1000;
      const url = el.dataset.url || "";
      const diff = ts - adesso;
      const statoPrecedente = statoElementi.get(el) || "";

      const isF1 = el.dataset.conclusa !== undefined;
      const conclusa = el.dataset.conclusa === "true";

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
        } else {
          if (statoPrecedente !== "in-corso") {
            el.textContent = "in corso";
            statoElementi.set(el, "in-corso");
          }
        }
      } else if (isF1 && !conclusa && adesso < ts + durata + TOLLERANZA_F1 * 1000) {
        if (statoPrecedente !== "in-corso") {
          el.textContent = "in corso";
          statoElementi.set(el, "in-corso");
        }
      } else {
        if (statoPrecedente !== "terminato") {
          el.textContent = "terminato";
          statoElementi.set(el, "terminato");
        }
      }
    });
  }

  tick();
  setInterval(tick, 1000);
}

// =====================================================
// VIA!
// =====================================================
init();
