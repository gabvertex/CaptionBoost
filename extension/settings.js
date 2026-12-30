// Pagina delle opzioni: id del campo = chiave in storage.sync.
// Valori predefiniti uguali a DEFAULT_CAPTION_SETTINGS in content-script.js.
const DEFAULT_SETTINGS = {
  aiEngine: "cloud",
  aiProvider: "gemini",
  apiKey: "",
  model: "",
  translateTo: "it",
  showCaptions: true,
  showOriginalCaptions: true,
  translationNotes: false,
  originalSize: "1.0",
  originalWeight: "500",
  originalColor: "#ffffff",
  translatedSize: "1.0",
  translatedWeight: "500",
  translatedColor: "#7dd3fc",
  captionPosition: "bottom",
  captionBackground: "rgba(0,0,0,0.85)",
  captionRadius: "12px",
  captionPadding: "10px 22px",
  captionHorizontalMargin: "10%",
};

const $ = (id) => document.getElementById(id);
const valueProp = (field) => (field.type === "checkbox" ? "checked" : "value");

/** Provider, chiave e modello servono solo con la propria API key. */
function updateAiRows() {
  $("customAiRows").hidden = $("aiEngine").value !== "custom_key";
  $("deviceNote").hidden = $("aiEngine").value !== "device";
}

async function saveSettings() {
  const message = $("savedMessage");
  const values = Object.fromEntries(
    Object.keys(DEFAULT_SETTINGS).map((id) => {
      const value = $(id)[valueProp($(id))];
      return [id, typeof value === "string" ? value.trim() : value];
    })
  );
  try {
    if (values.aiEngine === "custom_key" && !values.apiKey) {
      throw new Error("Inserisci la tua API key oppure scegli il server CaptionBoost.");
    }
    await chrome.storage.sync.set(values);
    message.textContent = "Impostazioni salvate";
    message.style.color = "";
  } catch (error) {
    message.textContent = error.message;
    message.style.color = "#dc2626";
  }
  message.style.display = "inline";
  setTimeout(() => { message.style.display = "none"; }, 4000);
}

document.addEventListener("DOMContentLoaded", async () => {
  const stored = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  for (const id of Object.keys(DEFAULT_SETTINGS)) $(id)[valueProp($(id))] = stored[id];
  updateAiRows();

  $("aiEngine").addEventListener("change", updateAiRows);
  $("toggleApiKeyVisibility").addEventListener("click", (e) => {
    const hidden = $("apiKey").type === "password";
    $("apiKey").type = hidden ? "text" : "password";
    e.target.textContent = hidden ? "Nascondi" : "Mostra";
  });
  $("saveSettingsBtn").addEventListener("click", saveSettings);
});
