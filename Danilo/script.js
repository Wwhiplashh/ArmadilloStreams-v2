/* =====================================================
   RESET E VARIABILI
   ===================================================== */
* { box-sizing: border-box; margin: 0; padding: 0; }

:root {
  --oro: #D4A017;
  --oro-scuro: #A67C00;
  --oro-chiaro: #F5E6C8;
  --rosso: #C8392B;
  --rosso-chiaro: #FAE0DC;

  --sfondo: #FBF6EC;
  --card-bg: #FFFFFF;
  --card-border: #EDE3D0;

  --testo: #2C1E0F;
  --testo-tenue: #7A6854;

  --ombra-card: 0 10px 30px rgba(180, 140, 60, 0.12);
}

body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  background: var(--sfondo);
  color: var(--testo);
  min-height: 100vh;
  padding: 32px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

#app {
  width: 100%;
  max-width: 900px;
}

/* =====================================================
   SPLASH SCREEN
   ===================================================== */
.splash {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: radial-gradient(circle at 50% 35%, #FFF9EC 0%, var(--sfondo) 55%, #F3E7CE 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 28px;
  padding: 24px;
  transition: opacity 0.5s ease, visibility 0.5s ease;
}

.splash.nascosto {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}

.splash-logo {
  width: auto;
  height: auto;
  max-width: min(560px, 82vw);
  max-height: 54vh;
  border-radius: 22px;
  box-shadow: 0 20px 55px rgba(140, 100, 20, 0.28);
  animation: splashFloat 2.4s ease-in-out infinite;
}

.splash-bar {
  width: min(320px, 64vw);
  height: 7px;
  border-radius: 999px;
  background: #EAD9B4;
  overflow: hidden;
}

.splash-bar-fill {
  height: 100%;
  width: 42%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--oro) 0%, var(--oro-scuro) 50%, var(--oro) 100%);
  animation: splashBar 1.3s ease-in-out infinite;
}

.splash-testo {
  font-size: 1rem;
  font-weight: 600;
  color: var(--testo-tenue);
  letter-spacing: 0.03em;
}

@keyframes splashFloat {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-6px) scale(1.015); }
}

@keyframes splashBar {
  0% { transform: translateX(-120%); }
  100% { transform: translateX(320%); }
}

@media (prefers-reduced-motion: reduce) {
  .splash-logo,
  .splash-bar-fill {
    animation: none;
  }
  .splash-bar-fill {
    width: 100%;
  }
}

/* =====================================================
   GRIGLIA EVENTI
   ===================================================== */
.griglia-eventi {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: stretch;   /* card della stessa altezza */
}

.sezione {
  min-width: 0;
  display: flex;
}

/* =====================================================
   CARD
   ===================================================== */
.card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: 18px;
  padding: 24px 20px;
  text-align: center;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: var(--ombra-card);
  transition: box-shadow 0.2s ease;
  position: relative;
  overflow: hidden;
}

.card::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 5px;
  background: var(--oro);
  z-index: 1;
}

#sezione-f1 .card::before {
  background: var(--rosso);
}

/* --- Fascia badge (testata) --- */
.card .competizione,
.card .f1-sessione {
  display: block;
  width: calc(100% + 40px);
  margin: -24px -20px 20px;
  padding: 16px 20px 14px;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-align: center;
}

.card .competizione {
  background: var(--oro-chiaro);
  color: var(--oro-scuro);
}

.card .f1-sessione {
  background: var(--rosso-chiaro);
  color: var(--rosso);
}

/* --- Riga 2: contenuto centrale --- */
.card .squadre,
.card .f1-header {
  min-height: 130px;
  margin-bottom: 18px;
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}

.card .squadre {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;
}

.card .squadra {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.card .logo {
  width: 56px;
  height: 56px;
  object-fit: contain;
}

.card .nome {
  font-size: 0.9rem;
  font-weight: 700;
  line-height: 1.2;
  min-height: 2.4em;
  display: flex;
  align-items: center;
  justify-content: center;
}

.card .vs {
  font-size: 0.75rem;
  color: var(--testo-tenue);
  letter-spacing: 0.15em;
}

.card .f1-gp {
  font-size: 1.2rem;
  font-weight: 700;
  margin-bottom: 6px;
}

.card .f1-luogo {
  font-size: 0.85rem;
  color: var(--testo-tenue);
}

/* --- Riga 3: data --- */
.card .data-ora {
  font-size: 0.9rem;
  font-weight: 700;
  color: inherit;
  margin-bottom: 16px;
}

/* =====================================================
   COUNTDOWN BOX
   ===================================================== */
.countdown-box {
  background: #FDF8ED;
  border: 1px solid #E8D5A8;
  border-radius: 14px;
  padding: 18px;
  margin-bottom: 18px;
  text-align: center;
  width: 100%;
}

.countdown-box .label {
  font-size: 0.8rem;
  letter-spacing: 0.05em;
  color: var(--testo-tenue);
  margin-bottom: 8px;
}

.countdown-box .countdown {
  font-size: 1.6rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--oro-scuro);
}

#sezione-f1 .countdown-box .countdown {
  color: var(--rosso);
}

.countdown-box.avviso {
  background: #FFF4D6;
  border-color: #E8B84B;
}

/* =====================================================
   NOTE (Mediaset, Prime Video, sconosciuto)
   Banner ben visibile, sopra il countdown
   ===================================================== */
.card .nota {
  margin: 0 0 16px;
  padding: 14px 16px;
  border-radius: 12px;
  font-size: 0.95rem;
  font-weight: 700;
  line-height: 1.35;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  text-align: center;
  background: #FFF4D6;
  border: 2px solid #E8B84B;
  color: #7A5600;
  box-shadow: 0 4px 14px rgba(232, 184, 75, 0.28);
}

.card .nota .nota-icona {
  font-size: 1.5rem;
  line-height: 1;
  flex-shrink: 0;
  animation: notaPulse 1.8s ease-in-out infinite;
}

.card .nota.tv {
  background: #E6F6EC;
  border-color: #2E9E5B;
  color: #145C32;
  box-shadow: 0 4px 14px rgba(46, 158, 91, 0.25);
}

.card .nota.esterno {
  background: #FDE8E8;
  border-color: #C8392B;
  color: #8B1E14;
  box-shadow: 0 4px 14px rgba(200, 57, 43, 0.25);
}

.card .nota.info {
  background: #E8EFFA;
  border-color: #4A7BC8;
  color: #1E407E;
  box-shadow: 0 4px 14px rgba(74, 123, 200, 0.25);
}

@keyframes notaPulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.2); }
}

@media (prefers-reduced-motion: reduce) {
  .card .nota .nota-icona { animation: none; }
}

/* Se la card contiene solo la nota (es. nessuna sessione), centrala */
.card > .nota.info:only-child {
  margin: auto 0;
}

/* =====================================================
   RISULTATI F1 (sub-card compatta)
   ===================================================== */
.card .f1-risultati {
  margin-top: 16px;
  padding: 14px 16px;
  background: #FDF8ED;
  border: 1px solid #E8D5A8;
  border-radius: 12px;
  width: 100%;
  text-align: left;
}

.card .f1-risultati-titolo {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--testo-tenue);
  text-align: center;
  margin-bottom: 10px;
}

.card .f1-risultati-sessione {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--rosso);
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid #EFE0C0;
}

.card .f1-risultati-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--rosso);
  flex-shrink: 0;
}

.card .ferrari-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.9rem;
  padding: 5px 0;
}

.card .ferrari-row .pos {
  font-weight: 700;
  color: var(--rosso);
}

/* =====================================================
   STATI
   ===================================================== */
.stato, .errore {
  text-align: center;
  padding: 40px 20px;
  color: var(--testo-tenue);
}

.errore p:first-child {
  font-size: 1.1rem;
  margin-bottom: 8px;
  color: var(--testo);
}

.spinner {
  width: 36px;
  height: 36px;
  border: 3px solid #EDE3D0;
  border-top-color: var(--oro);
  border-radius: 50%;
  margin: 0 auto 16px;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* =====================================================
   BOTTONE "GUARDA ORA"
   ===================================================== */
.btn-guarda {
  display: inline-block;
  padding: 10px 20px;
  font-size: 0.9rem;
  font-weight: 700;
  color: #FFFFFF;
  background: linear-gradient(135deg, var(--oro) 0%, var(--oro-scuro) 100%);
  border: none;
  border-radius: 10px;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  font-family: inherit;
}

.btn-guarda:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(212, 160, 23, 0.4);
}

.btn-guarda.f1 {
  background: linear-gradient(135deg, #D94032 0%, var(--rosso) 100%);
}

.btn-guarda.f1:hover {
  box-shadow: 0 6px 20px rgba(200, 57, 43, 0.4);
}

/* =====================================================
   RESPONSIVE — TABLET
   ===================================================== */
@media (min-width: 720px) {
  .splash-logo {
    max-width: min(680px, 72vw);
    max-height: 58vh;
    border-radius: 24px;
  }
  .splash-bar {
    width: min(360px, 48vw);
    height: 8px;
  }
  .splash-testo {
    font-size: 1.05rem;
  }

  .card {
    padding: 32px 26px;
  }

  .card .competizione,
  .card .f1-sessione {
    width: calc(100% + 52px);
    margin: -32px -26px 24px;
    padding: 20px 26px 16px;
    font-size: 0.9rem;
  }

  .card .logo { width: 68px; height: 68px; }
  .card .nome { font-size: 1.1rem; }
  .card .vs { font-size: 0.85rem; }
  .card .f1-gp { font-size: 1.6rem; }
  .card .f1-luogo { font-size: 1rem; }
  .card .data-ora { font-size: 1.15rem; }
  .countdown-box .countdown { font-size: 2rem; }
  .countdown-box .label { font-size: 0.95rem; }
  .card .squadre,
  .card .f1-header { min-height: 165px; }
  .griglia-eventi { gap: 28px; }
}

/* =====================================================
   RESPONSIVE — DESKTOP
   ===================================================== */
@media (min-width: 1100px) {
  .splash-logo {
    max-width: min(820px, 56vw);
    max-height: 62vh;
    border-radius: 26px;
  }
  .splash-bar {
    width: min(420px, 36vw);
    height: 8px;
  }
  .splash-testo {
    font-size: 1.15rem;
  }

  #app { max-width: 1200px; }

  .card {
    padding: 40px 36px;
    border-radius: 24px;
  }

  .card .competizione,
  .card .f1-sessione {
    width: calc(100% + 72px);
    margin: -40px -36px 28px;
    padding: 24px 36px 20px;
    font-size: 1rem;
  }

  .card .logo { width: 88px; height: 88px; }
  .card .nome { font-size: 1.3rem; }
  .card .vs { font-size: 1rem; }
  .card .f1-gp { font-size: 2rem; }
  .card .f1-luogo { font-size: 1.1rem; }
  .card .data-ora { font-size: 1.3rem; }
  .countdown-box .countdown { font-size: 2.5rem; }
  .countdown-box .label { font-size: 1rem; }
  .card .squadre,
  .card .f1-header { min-height: 200px; }
  .griglia-eventi { gap: 36px; }
}

/* =====================================================
   RESPONSIVE — SCHERMI MOLTO LARGHI
   ===================================================== */
@media (min-width: 1600px) {
  .splash-logo {
    max-width: min(960px, 54vw);
    max-height: 64vh;
  }
}

/* =====================================================
   RESPONSIVE — MOBILE STRETTO
   ===================================================== */
@media (max-width: 380px) {
  .card .logo { width: 48px; height: 48px; }
  .countdown-box .countdown { font-size: 1.35rem; }
}
