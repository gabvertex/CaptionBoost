// Content script sul sito CaptionBoost: comunica all'estensione login e logout.
//
// Il sito salva la sessione Supabase nei cookie `sb-<ref>-auth-token.N` (chunk
// in base64url, con `tokens-only` contengono solo i token). Il content script
// legge l'access token e lo invia al background, che lo scambia con un JWT
// dell'app (route /api/auth/sync).

let lastSentToken = null;

function base64UrlDecode(value) {
  let b64 = value.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  return new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
}

function getSessionAccessToken() {
  try {
    const byKey = {};
    for (const cookie of document.cookie.split(';').map((c) => c.trim())) {
      const eq = cookie.indexOf('=');
      const match = cookie.slice(0, eq).match(/^(sb-.+-auth-token)(?:\.(\d+))?$/);
      if (!match) continue;
      (byKey[match[1]] ||= [])[parseInt(match[2] || '0', 10)] = cookie.slice(eq + 1);
    }
    for (const parts of Object.values(byKey)) {
      const value = parts.join('');
      if (!value.startsWith('base64-')) continue;
      const session = JSON.parse(base64UrlDecode(value.slice('base64-'.length)));
      if (session?.access_token) return session.access_token;
    }
  } catch {
    // cookie non decodificabile (es. sessione a metà scrittura): ignora
  }
  return null;
}

function pollSiteAuth() {
  // Estensione ricaricata o aggiornata: questo script è orfano, si ferma
  if (!chrome.runtime?.id) {
    clearInterval(timer);
    return;
  }
  // Durante prerender/bfcache non inviare messaggi: il canale è chiuso.
  if (document.prerendering) return;

  const token = getSessionAccessToken();
  if (token === lastSentToken) return;
  lastSentToken = token;
  // Consuma sempre lastError: pagina in bfcache o service worker sospeso.
  chrome.runtime.sendMessage(
    { action: 'siteAuthSync', loggedIn: Boolean(token), accessToken: token },
    () => void chrome.runtime.lastError
  );
}

// Controllo ogni secondo: login e logout sul sito cambiano i cookie e
// l'estensione viene aggiornata quasi in tempo reale.
const timer = setInterval(pollSiteAuth, 1000);
pollSiteAuth();

// La pagina Impostazioni del sito legge e salva l'aspetto dei sottotitoli
window.addEventListener('message', (event) => {
  const { source, action, settings } = event.data || {};
  if (event.source !== window || source !== 'captionboost-webapp') return;
  if (action !== 'getSubtitleSettings' && action !== 'syncSubtitleSettings') return;
  if (!chrome.runtime?.id) return;
  chrome.runtime.sendMessage({ action, settings }, (response) => {
    const result = chrome.runtime.lastError ? { success: false } : response;
    window.postMessage(
      { source: 'captionboost-extension', action: `${action}Result`, ...result },
      window.location.origin
    );
  });
});
