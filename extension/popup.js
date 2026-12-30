// Impostazioni salvate appena cambiano: id del campo = chiave in storage.sync.
// Valori predefiniti uguali a DEFAULT_CAPTION_SETTINGS in content-script.js.
const DEFAULTS = {
  language: "",
  translateTo: "it",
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
const PLAN_NAMES = { pro: "Starter", team: "Pro" };

const $ = (id) => document.getElementById(id);

document.addEventListener("DOMContentLoaded", async () => {
  let pendingEmail = "";
  let messageTimer = null;

  // --- Schermate e messaggi ---

  function show(screen) {
    $("loading").style.display = screen === "loading" ? "block" : "none";
    $("auth-screen").style.display = screen === "auth" ? "block" : "none";
    $("content").style.display = screen === "content" ? "block" : "none";
    $("user-profile").style.display = screen === "content" ? "block" : "none";
  }

  function showMessage(text, isError) {
    clearTimeout(messageTimer);
    $("error-message").style.display = isError ? "block" : "none";
    $("success-message").style.display = isError ? "none" : "block";
    $(isError ? "error-message" : "success-message").textContent = text;
    messageTimer = setTimeout(() => {
      $("error-message").style.display = "none";
      $("success-message").style.display = "none";
    }, 4000);
  }
  const showError = (text) => showMessage(text, true);
  const showSuccess = (text) => showMessage(text, false);

  /** Disattiva il pulsante e ne cambia il testo finché l'azione non è finita. */
  async function withBusy(button, label, action) {
    const original = button.textContent;
    button.disabled = true;
    button.textContent = label;
    try {
      await action();
    } catch (error) {
      showError(error.message);
    } finally {
      button.disabled = false;
      button.textContent = original;
    }
  }

  function showStep(step, email) {
    pendingEmail = email;
    $("auth-email").value = email;
    $("auth-code").value = "";
    $("step-email").style.display = step === "email" ? "block" : "none";
    $("step-code").style.display = step === "code" ? "block" : "none";
    if (step === "code") {
      $("code-hint-email").textContent =
        `Se l'indirizzo ${email} è registrato, riceverai un codice via email.`;
      $("auth-code").focus();
    }
  }

  // --- Scheda YouTube ---

  async function getYouTubeTab() {
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (active?.url?.startsWith("https://www.youtube.com/")) return active;
    // Popup aperto in una scheda (Chrome < 127): usa l'ultima scheda YouTube vista
    if (active?.url?.startsWith(chrome.runtime.getURL(""))) {
      const tabs = await chrome.tabs.query({ url: "https://www.youtube.com/*" });
      return tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
    }
    return undefined;
  }

  async function sendToYouTube(message) {
    const tab = await getYouTubeTab();
    if (!tab) throw new Error("Apri un video YouTube per usare CaptionBoost.");
    let response;
    try {
      response = await chrome.tabs.sendMessage(tab.id, message);
    } catch {
      throw new Error("Ricarica la pagina di YouTube e riprova.");
    }
    if (response?.success === false) throw new Error(response.error);
    return response;
  }

  function updateStatus(active) {
    $("status").textContent = active ? "Attivo" : "Inattivo";
    $("status").classList.toggle("active", active);
    $("enable-btn").classList.toggle("active", active);
  }

  // --- Account ---

  /** Marchio dello spazio di lavoro Pro al posto di CaptionBoost. */
  function showBrand(workspace) {
    if (!workspace) return;
    $("brand").textContent = workspace.name;
    if (workspace.brandColor) $("brand").style.borderBottom = `3px solid ${workspace.brandColor}`;
    $("brand").style.color = "#0f172a";
    if (workspace.brandLogo?.startsWith("data:image/")) {
      const logo = document.createElement("img");
      logo.src = workspace.brandLogo;
      logo.alt = "";
      logo.style.cssText = "height:24px;max-width:90px;object-fit:contain;vertical-align:middle;margin-right:8px";
      $("brand").prepend(logo);
    }
  }

  // La quota arriva solo dal server: un contatore locale sarebbe manipolabile (spec §7).
  async function loadQuota() {
    const resp = await chrome.runtime.sendMessage({ action: "getAccountInfo" }).catch(() => null);
    const plan = resp?.plan;
    showBrand(resp?.workspace);
    if (!plan) {
      $("quota-label").textContent = "Dati non disponibili";
      return;
    }
    const isPaid = plan.subscriptionStatus === "active" && plan.plan !== "free";
    const isUnlimited = plan.translationsLimit === "unlimited";
    const used = Number(plan.translationsUsed) || 0;
    const ratio = isUnlimited ? 100 : Math.min((used / plan.translationsLimit) * 100, 100);

    $("quota-plan").textContent = `Piano ${isPaid ? PLAN_NAMES[plan.plan] || plan.plan : "Free"}`;
    $("quota-plan").style.color = isPaid ? "#16a34a" : "#334155";
    $("quota-label").textContent = isUnlimited
      ? "Traduzioni illimitate"
      : `${used} / ${plan.translationsLimit} traduzioni`;
    $("quota-fill").style.width = `${ratio}%`;
    $("quota-fill").style.background = !isUnlimited && ratio >= 100 ? "#ef4444" : "#4C94FF";
  }

  async function checkAuthentication() {
    show("loading");
    const auth = await chrome.runtime.sendMessage({ action: "checkAuth" }).catch(() => null);
    if (!auth?.authenticated) {
      show("auth");
      showStep("email", $("auth-email").value.trim());
      return;
    }
    const { captionboost_user: user } = await chrome.storage.local.get(["captionboost_user"]);
    $("user-email").textContent = user?.email || "";
    show("content");
    loadQuota();
    sendToYouTube({ action: "getStatus" })
      .then((resp) => updateStatus(Boolean(resp?.active)))
      .catch(() => updateStatus(false));

    // Aperto dal pulsante "Traduci" del player: porta in evidenza la lingua
    const { cb_popup_intent: intent } = await chrome.storage.local.get(["cb_popup_intent"]);
    await chrome.storage.local.remove(["cb_popup_intent"]);
    if (intent === "translate") {
      $("translateTo").scrollIntoView({ block: "center" });
      $("translateTo").focus();
      $("traduci-video-btn").classList.add("btn-highlight");
    }
  }

  async function sendCode(email) {
    const result = await authManager.requestLoginCode(email);
    if (!result.success) throw new Error(result.error);
  }

  // L'accesso con Google avviene sul sito: bridge.js lo comunica poi all'estensione
  $("google-login-btn").addEventListener("click", (e) =>
    withBusy(e.target, "Apertura...", async () => {
      const resp = await chrome.runtime.sendMessage({ action: "loginOnSite" });
      if (!resp?.success) throw new Error(resp?.error || "Accesso non riuscito. Riprova.");
      if (resp.authenticated) await checkAuthentication();
      else window.close();
    })
  );

  $("send-code-btn").addEventListener("click", (e) =>
    withBusy(e.target, "Invio...", async () => {
      const email = $("auth-email").value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("Inserisci un indirizzo email valido.");
      }
      await sendCode(email);
      showStep("code", email);
    })
  );

  $("resend-code-btn").addEventListener("click", (e) =>
    withBusy(e.target, "Invio...", async () => {
      await sendCode(pendingEmail);
      showSuccess("Richiesta inviata. Il codice precedente vale ancora per il primo minuto.");
    })
  );

  $("verify-code-btn").addEventListener("click", (e) =>
    withBusy(e.target, "Verifica...", async () => {
      const code = $("auth-code").value.trim();
      if (!/^\d{6}$/.test(code)) throw new Error("Inserisci il codice di 6 cifre.");
      const result = await authManager.loginWithEmailCode(pendingEmail, code);
      if (!result.success) throw new Error(result.error);
      await checkAuthentication();
      showSuccess("Accesso effettuato.");
    })
  );

  $("back-to-email-btn").addEventListener("click", () => showStep("email", pendingEmail));
  $("auth-email").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("send-code-btn").click();
  });
  $("auth-code").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("verify-code-btn").click();
  });

  $("logout-btn").addEventListener("click", (e) =>
    withBusy(e.target, "Uscita...", async () => {
      await authManager.logout();
      await checkAuthentication();
      showSuccess("Sei uscito dall'account.");
    })
  );

  // --- Sottotitoli ---

  $("traduci-video-btn").addEventListener("click", (e) =>
    withBusy(e.target, "Avvio traduzione...", async () => {
      await sendToYouTube({ action: "startTranslateVideo", lang: $("translateTo").value || "it" });
      window.close();
    })
  );

  $("enable-btn").addEventListener("click", (e) =>
    withBusy(e.target, "Attivazione...", async () => {
      await sendToYouTube({ action: "enable" });
      updateStatus(true);
      showSuccess("Sottotitoli attivati.");
    })
  );

  $("disable-btn").addEventListener("click", (e) =>
    withBusy(e.target, "Disattivazione...", async () => {
      await sendToYouTube({ action: "disable" });
      updateStatus(false);
      showSuccess("Sottotitoli disattivati.");
    })
  );

  $("open-settings-btn").addEventListener("click", () => chrome.runtime.openOptionsPage());

  // --- Impostazioni ---

  function updateSliderLabels() {
    $("fontSizeValue").textContent = `${$("fontSize").value}px`;
    $("opacityValue").textContent = `${$("opacity").value}%`;
  }

  const settings = await chrome.storage.sync.get(DEFAULTS);
  for (const id of Object.keys(DEFAULTS)) {
    const field = $(id);
    const prop = field.type === "checkbox" ? "checked" : "value";
    field[prop] = settings[id];
    // "change" e non "input": trascinando un cursore Chrome supererebbe il
    // limite di scritture al minuto di storage.sync
    field.addEventListener("change", () => {
      chrome.storage.sync
        .set({ [id]: field[prop] })
        .catch(() => showError("Impostazione non salvata. Riprova."));
    });
  }
  $("fontSize").addEventListener("input", updateSliderLabels);
  $("opacity").addEventListener("input", updateSliderLabels);
  updateSliderLabels();

  checkAuthentication();
});
