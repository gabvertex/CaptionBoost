// Content script su YouTube: pulsante nel player, recupero dei sottotitoli e
// visualizzazione della traduzione sincronizzata con il video.

// --- STATO ---

let host = null;               // pulsanti nel player
let translateButton = null;
let injectRun = 0;             // solo l'ultima richiesta di pulsanti va a buon fine
let isInjecting = false;

let subtitlesHost = null;
let subtitlesContainer = null;
let isSubtitlesActive = false;
let startRun = 0;              // cambia a ogni avvio/stop: annulla quelli in corso
let isProcessing = false;
let videoElement = null;
let currentVideoId = "";
let originalCaptions = [];
let originalLang = "";         // lingua di originalCaptions, "" = sconosciuta
let aiEngine = "cloud";        // "device" = traduttore integrato in Chrome
let captionsData = [];         // quelli mostrati ora, ordinati e senza sovrapposizioni
let translations = {};         // lingua -> sottotitoli tradotti
let activeLang = "";           // lingua mostrata, "" = originale
let shownCaption = null;
let cancelTranslation = null;

let preferredLang = "it";      // lingua scelta nel popup
let qaPanelHost = null;
let toastTimeout = null;

const DEFAULT_CAPTION_SETTINGS = {
  fontSize: 22,
  opacity: 100,
  showCaptions: true,
  showOriginalCaptions: true,
  translationNotes: false,
  captionPosition: "bottom",
  captionBackground: "rgba(0,0,0,0.85)",
  captionRadius: "12px",
  captionPadding: "10px 22px",
  captionHorizontalMargin: "10%",
  originalColor: "#ffffff",
  originalSize: "1.0",
  originalWeight: "500",
  translatedColor: "#7dd3fc",
  translatedSize: "1.0",
  translatedWeight: "500",
};
let captionSettings = { ...DEFAULT_CAPTION_SETTINGS };

const LANG_DISPLAY_NAMES = {
  it: "Italiano 🇮🇹", en: "English 🇺🇸", es: "Español 🇪🇸", fr: "Français 🇫🇷",
  de: "Deutsch 🇩🇪", pt: "Português 🇵🇹", ru: "Русский 🇷🇺", ja: "日本語 🇯🇵",
  zh: "中文 🇨🇳", ko: "한국어 🇰🇷", ar: "العربية 🇸🇦", hi: "हिन्दी 🇮🇳",
  nl: "Nederlands 🇳🇱", pl: "Polski 🇵🇱", tr: "Türkçe 🇹🇷", th: "ไทย 🇹🇭",
  vi: "Tiếng Việt 🇻🇳", id: "Bahasa Indonesia 🇮🇩", sv: "Svenska 🇸🇪", da: "Dansk 🇩🇰",
};

// --- ESTENSIONE ---

async function storageGet(area, defaults) {
  try {
    return await chrome.storage[area].get(defaults);
  } catch {
    return defaults; // estensione ricaricata: contesto non più valido
  }
}

function safeSendMessage(msg) {
  return new Promise((resolve) => {
    // Dopo un aggiornamento dell'estensione questo script resta orfano
    const orphan = () => {
      showToast("CaptionBoost è stato aggiornato: ricarica la pagina.");
      resolve(null);
    };
    if (!chrome.runtime?.id) return orphan();
    try {
      chrome.runtime.sendMessage(msg, (resp) => {
        // Canale chiuso (bfcache, service worker sospeso): atteso, il chiamante
        // gestisce null senza che Chrome registri "Unchecked runtime.lastError".
        resolve(chrome.runtime.lastError ? null : resp);
      });
    } catch {
      orphan();
    }
  });
}

// --- PLAYER ---

function isVideoPage() {
  return /^\/(watch|shorts\/)/.test(window.location.pathname);
}

function getPlayer() {
  // Negli Shorts il player della pagina video può restare nascosto nel DOM
  if (window.location.pathname.startsWith("/shorts/")) {
    return document.querySelector("#shorts-player");
  }
  return document.querySelector("#movie_player") ||
         document.querySelector(".html5-video-player");
}

function getVideoId() {
  const fromQuery = new URLSearchParams(window.location.search).get("v");
  if (fromQuery) return fromQuery;

  const shortsMatch = window.location.pathname.match(/^\/shorts\/([\w-]{11})/);
  if (shortsMatch) return shortsMatch[1];

  return "";
}

/** Clic e tasti nei nostri controlli non devono mettere in pausa il video. */
function keepEventsFromPlayer(el) {
  for (const type of ["click", "dblclick", "mousedown", "keydown", "keyup", "keypress"]) {
    el.addEventListener(type, (e) => e.stopPropagation());
  }
}

function getLucideIconSvg(name) {
  const icons = {
    languages:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>',
    login:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>',
    messageCircle:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    x:
      '<svg width="16" height="16" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    send:
      '<svg width="16" height="16" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
  };
  return icons[name] || "";
}

function showToast(message, type = "error") {
  const existing = document.getElementById("cb-toast");
  if (existing) existing.remove();
  if (toastTimeout) clearTimeout(toastTimeout);

  const toast = document.createElement("div");
  toast.id = "cb-toast";
  const isError = type === "error";
  toast.style.cssText =
    "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:2147483647;" +
    `background:${isError ? "rgba(220,38,38,0.95)" : "rgba(22,163,74,0.95)"};` +
    "color:#fff;padding:10px 20px;border-radius:12px;font-size:13px;font-weight:500;" +
    "font-family:\"JetBrains Mono\",ui-monospace,SFMono-Regular,monospace;box-shadow:0 4px 20px rgba(0,0,0,0.5);" +
    "backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.1);" +
    "opacity:0;transition:opacity 0.3s ease;pointer-events:none;max-width:360px;" +
    "text-align:center;line-height:1.4;";

  toast.textContent = message;
  document.body.appendChild(toast);

  requestAnimationFrame(() => { toast.style.opacity = "1"; });

  toastTimeout = setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 300);
    toastTimeout = null;
  }, 3000);
}

// --- PULSANTI NEL PLAYER ---

function createLoginButtonElement() {
  const btn = document.createElement("button");
  btn.className = "cb-login-btn";
  btn.title = "Accedi a CaptionBoost";
  btn.setAttribute("aria-label", btn.title);
  btn.innerHTML = getLucideIconSvg("login");

  btn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Il popup offre l'accesso con Google (sul sito) o con codice email
    safeSendMessage({ action: "openPopupLogin" });
  };

  return btn;
}

function createTranslateButtonElement() {
  const btn = document.createElement("button");
  btn.className = "cb-translate-btn";
  btn.title = "Traduci sottotitoli con AI";
  btn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Apre il popup dell'estensione: lì si sceglie la lingua e si avvia la traduzione.
    safeSendMessage({ action: "openPopupTranslate" });
  };
  translateButton = btn;
  updateTranslateButton();
  return btn;
}

function updateTranslateButton() {
  if (!translateButton) return;
  const loading = isProcessing || Boolean(cancelTranslation);
  const langName = (LANG_DISPLAY_NAMES[preferredLang] || LANG_DISPLAY_NAMES.it).split(" ")[0];
  const label = loading
    ? "Traduzione in corso..."
    : isSubtitlesActive
      ? "Sottotitoli attivi"
      : `Traduci in ${langName}`;
  translateButton.classList.toggle("active", isSubtitlesActive);
  translateButton.innerHTML =
    `<span class="cb-btn-icon">${loading ? '<span class="cb-spinner"></span>' : getLucideIconSvg("languages")}</span>` +
    `<span class="cb-btn-label">${label}</span>`;
}

function createQaButtonElement() {
  const btn = document.createElement("button");
  btn.className = "cb-qa-btn";
  btn.title = "Domande sul video (AI)";
  btn.setAttribute("aria-label", btn.title);
  btn.innerHTML = getLucideIconSvg("messageCircle");

  btn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleQaPanel();
  };

  return btn;
}

function toggleQaPanel() {
  if (!qaPanelHost) {
    createQaPanel();
    return;
  }
  const open = qaPanelHost.style.display === "none";
  qaPanelHost.style.display = open ? "flex" : "none";
  if (open) document.getElementById("qa-input")?.focus();
}

function createQaPanel() {
  if (qaPanelHost) {
    qaPanelHost.style.display = "flex";
    return;
  }

  const player = getPlayer();
  if (!player) return;

  qaPanelHost = document.createElement("div");
  qaPanelHost.id = "captionboost-qa-host";
  qaPanelHost.style.cssText =
    "position:absolute;bottom:80px;right:20px;z-index:2147483647;display:flex;flex-direction:column;" +
    "width:340px;max-height:min(420px,calc(100% - 92px));background:rgba(15,15,15,0.95);backdrop-filter:blur(12px);" +
    "border:1px solid rgba(255,255,255,0.12);border-radius:16px;overflow:hidden;" +
    "box-shadow:0 8px 32px rgba(0,0,0,0.6);font-family:\"JetBrains Mono\",ui-monospace,SFMono-Regular,monospace;";

  qaPanelHost.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);">' +
    '<span style="color:#fff;font-size:14px;font-weight:600;">Domande sul video</span>' +
    '<button id="qa-close-btn" aria-label="Chiudi" style="background:none;border:none;color:#999;cursor:pointer;padding:4px;display:flex;">' +
    getLucideIconSvg("x") +
    '</button></div>' +
    '<div id="qa-messages" style="flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;height:200px;">' +
    '<div style="color:#888;font-size:12px;text-align:center;padding:20px;">Fai una domanda sul contenuto del video</div>' +
    '</div>' +
    '<div style="display:flex;border-top:1px solid rgba(255,255,255,0.08);padding:8px 12px;gap:8px;">' +
    '<input id="qa-input" type="text" placeholder="Chiedi qualcosa sul video..." aria-label="Domanda sul video" ' +
    'style="flex:1;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.12);border-radius:8px;padding:8px 12px;color:#fff;font-size:13px;outline:none;">' +
    '<button id="qa-send-btn" aria-label="Invia" style="background:#4C94FF;border:none;border-radius:8px;color:#fff;cursor:pointer;padding:8px 12px;display:flex;align-items:center;justify-content:center;">' +
    getLucideIconSvg("send") +
    '</button></div>';

  keepEventsFromPlayer(qaPanelHost);
  player.appendChild(qaPanelHost);

  document.getElementById("qa-close-btn").onclick = () => {
    qaPanelHost.style.display = "none";
  };

  const input = document.getElementById("qa-input");
  const sendBtn = document.getElementById("qa-send-btn");

  async function sendQuestion() {
    const question = input.value.trim();
    if (!question) return;

    const messages = document.getElementById("qa-messages");
    const emptyMsg = messages.querySelector("div:only-child");
    if (emptyMsg) emptyMsg.remove();

    const questionDiv = document.createElement("div");
    questionDiv.style.cssText = "align-self:flex-end;background:#4C94FF;color:#fff;border-radius:12px 12px 4px 12px;padding:8px 12px;font-size:13px;max-width:85%;word-wrap:break-word;";
    questionDiv.textContent = question;
    messages.appendChild(questionDiv);

    input.value = "";
    input.disabled = true;
    sendBtn.disabled = true;

    const loadingDiv = document.createElement("div");
    loadingDiv.style.cssText = "align-self:flex-start;color:#aaa;font-size:12px;padding:4px 0;";
    loadingDiv.textContent = "🤔 Analisi in corso...";
    messages.appendChild(loadingDiv);
    messages.scrollTop = messages.scrollHeight;

    try {
      // I sottotitoli potrebbero non essere ancora stati avviati
      const captions = originalCaptions.length
        ? originalCaptions
        : await fetchCaptions(getVideoId());
      if (captions.length === 0) throw new Error("Questo video non ha sottotitoli da analizzare.");
      const resp = await safeSendMessage({
        action: "answerQuestion",
        captions,
        question,
        targetLanguage: activeLang || preferredLang || "it",
      });

      loadingDiv.remove();

      if (resp?.success && resp.answer) {
        const answerDiv = document.createElement("div");
        answerDiv.style.cssText = "align-self:flex-start;background:rgba(255,255,255,0.08);color:#e0e0e0;border-radius:12px 12px 12px 4px;padding:10px 14px;font-size:13px;max-width:85%;word-wrap:break-word;line-height:1.5;";
        answerDiv.textContent = resp.answer.trim();
        messages.appendChild(answerDiv);
      } else {
        const errDiv = document.createElement("div");
        errDiv.style.cssText = "align-self:flex-start;color:#ff6b6b;font-size:13px;padding:4px 0;";
        errDiv.textContent = resp?.error || "Impossibile ottenere una risposta.";
        if (resp?.status === 403) {
          const upgradeBtn = document.createElement("button");
          upgradeBtn.textContent = "→ Passa a Premium";
          upgradeBtn.style.cssText = "display:block;margin-top:6px;background:#4C94FF;border:none;border-radius:8px;color:#fff;cursor:pointer;padding:6px 12px;font-size:12px;font-weight:600;";
          upgradeBtn.onclick = () => { safeSendMessage({ action: "openPricingTab" }); };
          errDiv.appendChild(upgradeBtn);
        }
        messages.appendChild(errDiv);
      }
    } catch (err) {
      loadingDiv.remove();
      const errDiv = document.createElement("div");
      errDiv.style.cssText = "align-self:flex-start;color:#ff6b6b;font-size:13px;padding:4px 0;";
      errDiv.textContent = err.message || "Errore di connessione.";
      messages.appendChild(errDiv);
    }

    input.disabled = false;
    sendBtn.disabled = false;
    input.focus();
    messages.scrollTop = messages.scrollHeight;
  }

  sendBtn.onclick = sendQuestion;
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendQuestion();
  });

  setTimeout(() => input.focus(), 300);
}

function createShadowStyles() {
  const style = document.createElement("style");
  style.textContent = `
    .cb-btn-group {
      display: flex !important;
      flex-direction: column !important;
      gap: 8px !important;
      align-items: flex-end !important;
    }

    .cb-translate-btn {
      background: rgba(0, 0, 0, 0.65) !important;
      backdrop-filter: blur(8px) !important;
      border: 1px solid rgba(255, 255, 255, 0.12) !important;
      padding: 8px 16px 8px 12px !important;
      cursor: pointer !important;
      outline: none !important;
      display: flex !important;
      align-items: center !important;
      gap: 8px !important;
      color: #fff !important;
      border-radius: 24px !important;
      transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4) !important;
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace !important;
      font-size: 13px !important;
      font-weight: 500 !important;
      white-space: nowrap !important;
      line-height: 1 !important;
      position: relative !important;
      overflow: hidden !important;
      letter-spacing: 0.01em !important;
    }

    .cb-translate-btn:hover {
      background: rgba(0, 77, 229, 0.75) !important;
      filter: brightness(1.15) !important;
      border-color: rgba(255, 255, 255, 0.25) !important;
      box-shadow: 0 4px 20px rgba(0, 77, 229, 0.5) !important;
    }

    .cb-translate-btn.active {
      background: #4C94FF !important;
      box-shadow: 0 0 20px rgba(0, 77, 229, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.15) !important;
      border-color: rgba(255, 255, 255, 0.2) !important;
    }

    .cb-translate-btn.loading {
      pointer-events: none !important;
      opacity: 0.85 !important;
    }

    .cb-btn-icon {
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      flex-shrink: 0 !important;
    }

    .cb-btn-icon svg {
      display: block !important;
      width: 20px !important;
      height: 20px !important;
    }

    .cb-btn-label {
      display: inline-block !important;
      vertical-align: middle !important;
    }

    .cb-spinner {
      display: block !important;
      width: 18px !important;
      height: 18px !important;
      border: 2px solid rgba(255, 255, 255, 0.3) !important;
      border-top-color: #fff !important;
      border-radius: 50% !important;
      animation: cb-spin 0.7s linear infinite !important;
    }

    @keyframes cb-spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }

    .cb-qa-btn {
      background: rgba(0, 0, 0, 0.6) !important;
      backdrop-filter: blur(4px) !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      padding: 0 !important;
      width: 42px !important;
      height: 42px !important;
      cursor: pointer !important;
      outline: none !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      color: #fff !important;
      border-radius: 50% !important;
      transition: all 0.2s cubic-bezier(0, 0, 0.2, 1) !important;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.3) !important;
      line-height: 0 !important;
    }

    .cb-qa-btn:hover {
      background: rgba(0, 77, 229, 0.8) !important;
      filter: brightness(1.15) !important;
      border-color: rgba(255, 255, 255, 0.3) !important;
      box-shadow: 0 4px 20px rgba(0, 77, 229, 0.5) !important;
    }

    .cb-qa-btn svg {
      display: block !important;
      width: 22px !important;
      height: 22px !important;
      flex-shrink: 0 !important;
    }

    .cb-login-btn {
      background: #4C94FF !important;
      border: none !important;
      padding: 0 !important;
      width: 42px !important;
      height: 42px !important;
      cursor: pointer !important;
      outline: none !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      color: #fff !important;
      border-radius: 50% !important;
      transition: all 0.2s cubic-bezier(0, 0, 0.2, 1) !important;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.3) !important;
      line-height: 0 !important;
    }

    .cb-login-btn:hover {
      background: #3A7BE0 !important;
      filter: brightness(1.15) !important;
      box-shadow: 0 4px 20px rgba(0, 77, 229, 0.5) !important;
    }

    .cb-login-btn svg {
      display: block !important;
      width: 22px !important;
      height: 22px !important;
      flex-shrink: 0 !important;
    }
  `;
  return style;
}

async function injectSubtitlesButton() {
  if (!isVideoPage() || !getPlayer()) return; // riprova il MutationObserver
  const run = ++injectRun;
  isInjecting = true;
  try {
    const auth = await safeSendMessage({ action: "checkAuth" });
    preferredLang = (await storageGet("sync", { translateTo: "it" })).translateTo;
    const player = getPlayer();
    if (run !== injectRun || !player || !isVideoPage()) return;

    removeButtons();
    host = document.createElement("div");
    host.id = "captionboost-host";
    host.style.cssText = "position:absolute;top:20px;right:20px;z-index:2001;pointer-events:auto";

    const shadow = host.attachShadow({ mode: "open" });
    shadow.appendChild(createShadowStyles());

    if (auth?.authenticated) {
      const group = document.createElement("div");
      group.className = "cb-btn-group";
      group.appendChild(createTranslateButtonElement());
      // Q&A è Premium: la verifica definitiva resta sul server (/api/qa, spec §7).
      const plan = auth.plan;
      if (plan?.subscriptionStatus === "active" && plan.plan && plan.plan !== "free") {
        group.appendChild(createQaButtonElement());
      }
      shadow.appendChild(group);
    } else {
      shadow.appendChild(createLoginButtonElement());
    }
    player.appendChild(host);
  } finally {
    if (run === injectRun) isInjecting = false;
  }
}

function removeButtons() {
  document.getElementById("captionboost-host")?.remove();
  host = null;
  translateButton = null;
}

// --- RECUPERO SOTTOTITOLI ---

function decodeEntities(text) {
  if (!text.includes("&")) return text;
  const el = document.createElement("textarea");
  el.innerHTML = text;
  return el.value;
}

const baseLang = (code) => (code || "").split("-")[0];

/**
 * Sceglie la traccia da tradurre: la lingua indicata dall'utente, altrimenti
 * quella parlata (YouTube la rivela con la traccia automatica "asr"). A parità
 * di lingua preferisce i sottotitoli scritti a mano.
 */
function pickCaptionTrack(tracks, sourceLang) {
  const spoken = tracks.find((t) => t.kind === "asr")?.languageCode;
  for (const lang of [sourceLang, spoken].filter(Boolean)) {
    const matching = tracks.filter((t) => baseLang(t.languageCode) === baseLang(lang));
    if (matching.length) return matching.find((t) => t.kind !== "asr") || matching[0];
  }
  return tracks[0] || null;
}

/**
 * Le tracce del player web rispondono vuoto senza un token generato da YouTube;
 * quelle del client Android no. È lo stesso metodo di youtube-transcript.
 */
async function fetchCaptionsFromYouTube(videoId, sourceLang) {
  const resp = await fetch("/youtubei/v1/player?prettyPrint=false", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      context: { client: { clientName: "ANDROID", clientVersion: "20.10.38" } },
      videoId,
    }),
  });
  const data = await resp.json();
  const tracks = data.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
  const track = pickCaptionTrack(tracks, sourceLang);
  if (!track) return [];
  originalLang = track.languageCode || "";

  const url = track.baseUrl.replace(/&fmt=[^&]*/, "") + "&fmt=srv1";
  const xml = new DOMParser().parseFromString(await (await fetch(url)).text(), "text/xml");
  return [...xml.querySelectorAll("text")].map((el) => {
    const start = parseFloat(el.getAttribute("start"));
    return {
      start,
      end: start + (parseFloat(el.getAttribute("dur")) || 3),
      text: decodeEntities(el.textContent),
    };
  });
}

async function fetchCaptions(videoId, sourceLang = "") {
  let captions = [];
  originalLang = sourceLang;
  try {
    captions = await fetchCaptionsFromYouTube(videoId, sourceLang);
  } catch (e) {
    console.warn("⚠️ Sottotitoli non leggibili da YouTube:", e);
  }
  if (captions.length === 0) {
    // Fallback (spec §3 step 2): prova il server
    const resp = await safeSendMessage({ action: "fetchTranscriptFallback", videoId });
    captions = resp?.captions || [];
  }
  return optimizeSubtitleTiming(captions);
}

/**
 * Ottimizza i sottotitoli grezzi per la leggibilità (spec §3 step 3):
 * - pulisce il testo, scarta i segmenti vuoti e mette in ordine
 * - elimina le sovrapposizioni (frequenti nelle tracce automatiche)
 * - unisce i segmenti troppo corti al successivo
 * - garantisce una permanenza minima, senza sforare nel successivo
 */
function optimizeSubtitleTiming(captions, { minDuration = 1.2, minMerge = 0.7 } = {}) {
  const segments = captions
    .map((c) => ({
      start: Number(c.start) || 0,
      end: Number(c.end) || 0,
      text: (c.text || "").replace(/\s+/g, " ").trim(),
    }))
    .filter((c) => c.text && c.end > c.start)
    .sort((a, b) => a.start - b.start);

  const result = [];
  let pending = null;
  segments.forEach((seg, i) => {
    if (pending) {
      seg.start = pending.start;
      seg.text = `${pending.text} ${seg.text}`;
      pending = null;
    }
    const nextStart = segments[i + 1]?.start ?? Infinity;
    seg.end = Math.min(Math.max(seg.end, seg.start + minDuration), nextStart);
    if (seg.end - seg.start < minMerge) pending = seg;
    else result.push(seg);
  });
  return result;
}

// --- AVVIO E TRADUZIONE ---

/** Si risolve quando i sottotitoli sono a video; la traduzione prosegue da sola. */
async function startSubtitles(lang) {
  stopSubtitles();
  const run = ++startRun;
  isSubtitlesActive = true;
  try {
    currentVideoId = getVideoId();
    if (!currentVideoId) throw new Error("Nessun video trovato in questa pagina.");

    const { language, translateTo } = await storageGet("sync", { language: "", translateTo: "it" });
    captionSettings = await storageGet("sync", DEFAULT_CAPTION_SETTINGS);
    ({ aiEngine } = await storageGet("sync", { aiEngine: "cloud" }));
    if (run !== startRun) throw new Error("Avvio annullato.");

    setupSubtitlesHost();
    showProcessingMessage("Trascrizione in corso");

    const captions = await fetchCaptions(currentVideoId, language);
    if (run !== startRun) throw new Error("Avvio annullato.");
    if (captions.length === 0) throw new Error("Nessun sottotitolo disponibile per questo video.");

    videoElement = getPlayer()?.querySelector("video");
    if (!videoElement) throw new Error("Player video non trovato.");
    originalCaptions = captions;
    isProcessing = false;
    videoElement.addEventListener("timeupdate", renderCaption);
    void selectLanguage(lang ?? translateTo);
  } catch (error) {
    if (run === startRun) stopSubtitles();
    throw error;
  }
}

/** Mostra i sottotitoli in `lang` ("" = originali), traducendoli se serve. */
async function selectLanguage(lang) {
  cancelTranslation?.();
  activeLang = lang;
  updateLangSwitcher();

  if (!lang || translations[lang]) {
    captionsData = lang ? translations[lang] : originalCaptions;
    updateTranslateButton();
    renderCaption();
    return;
  }

  // Parte dagli originali e sostituisce ogni riga appena l'AI la restituisce
  const captions = originalCaptions.map((c) => ({ ...c }));
  captionsData = captions;
  const translate = aiEngine === "device" ? translateOnDevice : translateCaptions;
  const translation = translate(lang, (idx, text) => {
    captions[idx] = { ...captions[idx], text, translated: true };
    renderCaption();
  });
  updateTranslateButton();
  renderCaption();

  const result = await translation;
  if (!result) return; // annullata: altra lingua, altro video o stop
  updateTranslateButton();

  if (captions.some((c) => c.translated)) translations[lang] = captions;
  if (result.error) {
    showToast(result.error);
    if (result.status === 401) safeSendMessage({ action: "openPopupLogin" });
  } else if (!result.complete) {
    showToast("Alcune righe non sono state tradotte e restano in lingua originale.");
  }
}

/** Traduce tramite il background (spec §4). Si risolve con null se annullata. */
function translateCaptions(targetLanguage, onLine) {
  return new Promise((resolve) => {
    let port;
    const finish = (result) => {
      if (cancelTranslation === cancel) cancelTranslation = null;
      try { port?.disconnect(); } catch { /* contesto non più valido */ }
      resolve(result);
    };
    const cancel = () => finish(null);
    cancelTranslation = cancel;

    try {
      port = chrome.runtime.connect({ name: "cb-translate" });
      port.onMessage.addListener((msg) => {
        if (cancelTranslation !== cancel) return;
        if (msg.type === "line") onLine(msg.idx, msg.text);
        else finish(msg);
      });
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError; // pagina in bfcache: atteso
        finish({ error: "Traduzione interrotta. Riprova." });
      });
      port.postMessage({
        captions: originalCaptions,
        targetLanguage,
        videoId: currentVideoId,
        videoTitle: document.title.replace(/^\(\d+\)\s*/, "").replace(/ - YouTube$/, ""),
      });
    } catch {
      finish({ error: "CaptionBoost è stato aggiornato: ricarica la pagina." });
    }
  });
}

/**
 * Traduce con il modello integrato in Chrome: il testo non passa dal server e
 * non viene salvato nell'account. Si risolve con null se annullata.
 */
function translateOnDevice(targetLanguage, onLine) {
  return new Promise((resolve) => {
    const abort = new AbortController();
    const finish = (result) => {
      if (cancelTranslation === cancel) cancelTranslation = null;
      resolve(result);
      abort.abort();
    };
    const cancel = () => finish(null);
    cancelTranslation = cancel;
    runDeviceTranslator(targetLanguage, onLine, abort.signal).then(
      () => finish({ complete: true }),
      (e) => finish({ error: e.message })
    );
  });
}

async function runDeviceTranslator(targetLanguage, onLine, signal) {
  const captions = originalCaptions;
  if (!("Translator" in self)) {
    throw new Error("Per tradurre sul dispositivo serve Chrome 138 o più recente, su computer.");
  }
  if (!originalLang) {
    throw new Error("Lingua del video non riconosciuta: scegli quella originale nel popup.");
  }
  if (baseLang(originalLang) === baseLang(targetLanguage)) {
    captions.forEach((c, idx) => onLine(idx, c.text));
    return;
  }

  const pair = { sourceLanguage: originalLang, targetLanguage };
  const availability = await Translator.availability(pair);
  if (availability === "unavailable") {
    throw new Error("Chrome non traduce questa coppia di lingue sul dispositivo: usa il server CaptionBoost.");
  }
  if (availability !== "available") {
    // Il primo download del modello è permesso solo subito dopo un clic nella pagina
    if (!navigator.userActivation.isActive) {
      showToast("Fai clic sulla pagina per scaricare il modello di questa lingua.", "info");
      await new Promise((resolve) => {
        document.addEventListener("click", resolve, { once: true, capture: true, signal });
        signal.addEventListener("abort", resolve, { once: true });
      });
      signal.throwIfAborted();
    }
    showToast("Chrome sta scaricando il modello della lingua, attendi.", "info");
  }

  const translator = await Translator.create({ ...pair, signal });
  try {
    for (const [idx, caption] of captions.entries()) {
      const text = await translator.translate(caption.text, { signal });
      signal.throwIfAborted();
      onLine(idx, text);
    }
  } finally {
    translator.destroy();
  }
}

function stopSubtitles() {
  startRun++;
  isSubtitlesActive = false;
  isProcessing = false;
  cancelTranslation?.();
  videoElement?.removeEventListener("timeupdate", renderCaption);
  videoElement = null;
  originalCaptions = [];
  captionsData = [];
  translations = {};
  activeLang = "";
  shownCaption = null;
  subtitlesHost?.remove();
  subtitlesHost = null;
  subtitlesContainer = null;
  updateTranslateButton();
}

// --- VISUALIZZAZIONE ---

function captionAt(captions, time) {
  let low = 0;
  let high = captions.length - 1;
  while (low <= high) {
    const mid = (low + high) >>> 1;
    if (time < captions[mid].start) high = mid - 1;
    else if (time >= captions[mid].end) low = mid + 1;
    else return captions[mid];
  }
  return null;
}

/** Allinea il riquadro al momento attuale del video. Si può chiamare sempre. */
function renderCaption() {
  if (!subtitlesContainer || !videoElement || isProcessing) return;
  const s = captionSettings;
  // Durante la pubblicità il tempo del player è quello dello spot
  const inAd = getPlayer()?.classList.contains("ad-showing");
  const caption = inAd ? null : captionAt(captionsData, videoElement.currentTime);
  const visible =
    Boolean(caption) && s.showCaptions && (caption.translated || s.showOriginalCaptions);

  setContainerVisible(visible);
  if (!visible || caption === shownCaption) return;
  shownCaption = caption;

  const kind = caption.translated ? "translated" : "original";
  const style = subtitlesContainer.style;
  style.setProperty("color", s[`${kind}Color`], "important");
  style.setProperty("font-weight", s[`${kind}Weight`], "important");
  style.setProperty("font-size", `${s.fontSize * s[`${kind}Size`]}px`, "important");

  subtitlesContainer.textContent = caption.text;
  if (caption.translated && s.translationNotes) {
    const note = document.createElement("div");
    note.style.cssText = "font-size:10px;opacity:0.6;margin-top:2px;color:#aaa;";
    note.textContent = "🤖 Tradotto con AI";
    subtitlesContainer.appendChild(note);
  }
}

function setContainerVisible(visible) {
  subtitlesContainer.style.setProperty("display", visible ? "inline-flex" : "none", "important");
}

/** Messaggio animato al posto dei sottotitoli, fino a isProcessing = false. */
function showProcessingMessage(text) {
  isProcessing = true;
  shownCaption = null;
  subtitlesContainer.innerHTML =
    '<div class="cb-processing"><span class="cb-processing-spinner"></span>' +
    '<span class="cb-processing-text"></span></div>';
  subtitlesContainer.querySelector(".cb-processing-text").textContent = `${text}...`;
  setContainerVisible(true);
  updateTranslateButton();
}

function ensurePageStyles() {
  if (document.getElementById("captionboost-styles")) return;
  const style = document.createElement("style");
  style.id = "captionboost-styles";
  style.textContent = `
    .cb-processing {
      display: inline-flex !important;
      align-items: center !important;
      gap: 10px !important;
      color: #fff !important;
      font-size: 14px !important;
      font-weight: 500 !important;
    }
    .cb-processing-spinner {
      width: 18px !important;
      height: 18px !important;
      border: 2px solid rgba(255, 255, 255, 0.25) !important;
      border-top-color: #4C94FF !important;
      border-radius: 50% !important;
      flex-shrink: 0 !important;
      animation: cb-processing-spin 0.8s linear infinite !important;
    }
    @keyframes cb-processing-spin { to { transform: rotate(360deg); } }
    #captionboost-lang-switcher { transition: opacity 0.2s ease; }
    /* Il selettore compare e scompare insieme ai controlli di YouTube */
    .ytp-autohide #captionboost-lang-switcher:not(:focus-within) {
      opacity: 0;
      pointer-events: none !important;
    }
  `;
  document.head.appendChild(style);
}

function setupSubtitlesHost() {
  const player = getPlayer();
  if (!player) throw new Error("Player video non trovato.");
  ensurePageStyles();

  subtitlesHost = document.createElement("div");
  subtitlesHost.id = "captionboost-subtitles-host";
  subtitlesContainer = document.createElement("div");
  subtitlesContainer.id = "captionboost-subtitles-container";

  const switcher = document.createElement("div");
  switcher.id = "captionboost-lang-switcher";
  const select = document.createElement("select");
  select.id = "cb-lang-select";
  select.setAttribute("aria-label", "Lingua dei sottotitoli");
  select.style.cssText =
    "background:rgba(0,0,0,0.7);color:#fff;border:1px solid rgba(255,255,255,0.15);" +
    "border-radius:8px;padding:4px 8px;font-size:12px;cursor:pointer;" +
    "font-family:\"JetBrains Mono\",ui-monospace,SFMono-Regular,monospace;";
  select.add(new Option("Lingua originale", ""));
  for (const [code, name] of Object.entries(LANG_DISPLAY_NAMES)) select.add(new Option(name, code));
  select.addEventListener("change", () => selectLanguage(select.value));
  keepEventsFromPlayer(switcher);
  switcher.appendChild(select);

  subtitlesHost.append(switcher, subtitlesContainer);
  player.appendChild(subtitlesHost);
  applyCaptionSettings();
}

function updateLangSwitcher() {
  const switcher = document.getElementById("captionboost-lang-switcher");
  if (!switcher) return;
  switcher.querySelector("select").value = activeLang;
  switcher.style.display = originalCaptions.length ? "block" : "none";
}

function applyCaptionSettings() {
  if (!subtitlesHost) return;
  const s = captionSettings;
  const atTop = s.captionPosition === "top";

  subtitlesHost.setAttribute("style",
    "position: absolute !important;" +
    `${atTop ? "top: 20px" : "bottom: 70px"} !important;` +
    "left: 0 !important; right: 0 !important;" +
    "display: flex !important; justify-content: center !important;" +
    "pointer-events: none !important; z-index: 2000 !important;"
  );

  document.getElementById("captionboost-lang-switcher").setAttribute("style",
    "position:absolute;left:50%;transform:translateX(-50%);z-index:10;pointer-events:auto;" +
    (atTop ? "top:100%;margin-top:6px;" : "bottom:100%;margin-bottom:6px;")
  );

  subtitlesContainer.setAttribute("style",
    "flex-direction: column !important; align-items: center !important;" +
    `opacity: ${s.opacity / 100} !important;` +
    `padding: ${s.captionPadding} !important;` +
    `background: ${s.captionBackground} !important;` +
    `border-radius: ${s.captionRadius} !important;` +
    "font-family: \"JetBrains Mono\", ui-monospace, SFMono-Regular, monospace !important;" +
    "text-align: center !important; line-height: 1.5 !important;" +
    "border: 1px solid rgba(0, 77, 229, 0.35) !important;" +
    "border-left: 3px solid #4C94FF !important;" +
    "box-shadow: 0 2px 12px rgba(0, 0, 0, 0.7), 0 0 12px rgba(0, 77, 229, 0.15) !important;" +
    "text-shadow: 0 1px 3px rgba(0,0,0,0.5) !important;" +
    `max-width: ${100 - (parseFloat(s.captionHorizontalMargin) || 0) * 2}% !important;`
  );
  setContainerVisible(isProcessing);
  shownCaption = null;
  updateLangSwitcher();
  renderCaption();
}

// --- MESSAGGI DAL POPUP ---

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action === "getStatus") {
    sendResponse({ active: isSubtitlesActive });
    return false;
  }
  if (request.action === "disable") {
    stopSubtitles();
    sendResponse({ success: true });
    return false;
  }
  if (request.action === "enable" || request.action === "startTranslateVideo") {
    startSubtitles(request.lang)
      .then(() => sendResponse({ success: true }))
      .catch((error) => sendResponse({ success: false, error: error.message }));
    return true;
  }
  return false;
});

// --- NAVIGAZIONE E AGGIORNAMENTI ---

function resetPage() {
  injectRun++;
  isInjecting = false;
  stopSubtitles();
  removeButtons();
  qaPanelHost?.remove();
  qaPanelHost = null;
}

window.addEventListener("yt-navigate-start", resetPage);
window.addEventListener("yt-navigate-finish", injectSubtitlesButton);
// Una pagina in back/forward cache non può tenere aperto il port della traduzione
window.addEventListener("pagehide", (event) => {
  if (event.persisted) stopSubtitles();
});

// Il player può comparire dopo il caricamento, o YouTube può ricrearlo
const pageObserver = new MutationObserver(() => {
  if (!chrome.runtime?.id) {
    pageObserver.disconnect(); // estensione aggiornata: questo script è orfano
    return;
  }
  if (!isInjecting && !document.getElementById("captionboost-host")) injectSubtitlesButton();
});
pageObserver.observe(document.body, { childList: true, subtree: true });
injectSubtitlesButton();

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local") {
    const token = changes.captionboost_auth_token;
    // Solo login e logout: il rinnovo del token non cambia i pulsanti
    if (token && Boolean(token.oldValue) !== Boolean(token.newValue)) injectSubtitlesButton();
    return;
  }
  if (area !== "sync") return;
  if (changes.aiEngine) aiEngine = changes.aiEngine.newValue || "cloud";
  if (changes.translateTo) {
    preferredLang = changes.translateTo.newValue;
    updateTranslateButton();
  }
  const updated = Object.keys(DEFAULT_CAPTION_SETTINGS).filter((key) => changes[key]);
  for (const key of updated) {
    captionSettings[key] = changes[key].newValue ?? DEFAULT_CAPTION_SETTINGS[key];
  }
  if (updated.length) applyCaptionSettings();
});
