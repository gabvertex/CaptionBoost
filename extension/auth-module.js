/**
 * Login del popup con codice email. Verifica e rinnovo del token sono nel
 * background (checkAuth), che è condiviso con le schede YouTube.
 */
const authManager = {
  async _post(path, body) {
    const { apiUrl } = await chrome.storage.local.get(['apiUrl']);
    const base = (apiUrl || 'https://captionboost.vercel.app').replace(/\/+$/, '');
    let response;
    try {
      response = await fetch(`${base}/api/auth/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      return { success: false, error: 'Impossibile contattare il server. Riprova.' };
    }
    const data = await response.json().catch(() => ({}));
    return response.ok
      ? { success: true, data }
      : { success: false, error: data.error || `Errore del server (${response.status})` };
  },

  requestLoginCode(email) {
    return this._post('login-code/request', { email });
  },

  async loginWithEmailCode(email, code) {
    const result = await this._post('login-code/verify', { email, code });
    if (result.success) {
      await chrome.storage.local.set({
        captionboost_auth_token: result.data.token,
        captionboost_user: result.data.user,
      });
      await chrome.storage.local.remove(['cb_signed_out']);
    }
    return result;
  },

  /** cb_signed_out evita che la sessione aperta sul sito rifaccia subito l'accesso. */
  async logout() {
    await chrome.storage.local.set({ cb_signed_out: true });
    await chrome.storage.local.remove(['captionboost_auth_token', 'captionboost_user']);
  },
};
