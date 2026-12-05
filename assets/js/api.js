/**
 * Client de l'API Apps Script.
 * Les requêtes partent en POST « text/plain » : c'est une requête CORS simple,
 * sans pré-vol OPTIONS (qu'Apps Script ne sait pas traiter).
 * La session signée est rangée dans sessionStorage : elle disparaît à la fermeture de l'onglet.
 */
(function () {
  const CFG = window.CLUBLAB_CONFIG || {};
  const KEY = 'clublab.session';
  const store = {
    get(k, s = sessionStorage) { try { return s.getItem(k); } catch (e) { return null; } },
    set(k, v, s = sessionStorage) { try { s.setItem(k, v); } catch (e) { /* stockage indisponible */ } },
    del(k, s = sessionStorage) { try { s.removeItem(k); } catch (e) { /* idem */ } }
  };
  let session = store.get(KEY);

  // Identifiant aléatoire du navigateur : sert seulement à compter les échecs de connexion.
  let client = store.get('clublab.client', localStorageSafe());
  if (!client) {
    client = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
    store.set('clublab.client', client, localStorageSafe());
  }
  function localStorageSafe() { try { return window.localStorage; } catch (e) { return sessionStorage; } }

  class ApiError extends Error { constructor(code, message) { super(message); this.code = code; } }

  async function call(action, payload = {}, opts = {}) {
    if (!CFG.API_URL) {
      const res = window.ClubLabMock.handle({ action, payload, session, client });
      await new Promise(r => setTimeout(r, action === 'assistant.chat' ? 700 : 120));
      if (!res.ok) throw new ApiError(res.error, res.message);
      return res.data;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeout || CFG.REQUEST_TIMEOUT_MS || 20000);
    let json;
    try {
      const resp = await fetch(CFG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, payload, session, client }),
        redirect: 'follow',
        credentials: 'omit',
        signal: ctrl.signal
      });
      json = await resp.json();
    } catch (e) {
      throw new ApiError('RESEAU', e.name === 'AbortError' ? 'Le serveur met trop de temps à répondre.' : 'Impossible de joindre l\'API. Vérifiez la connexion et l\'URL configurée.');
    } finally { clearTimeout(timer); }
    if (!json.ok) throw new ApiError(json.error, json.message);
    return json.data;
  }

  window.ClubLabAPI = {
    isDemo: !CFG.API_URL,
    hasSession: () => !!session,
    async login(accessToken) {
      const data = await call('auth.login', { accessToken });
      session = data.session;
      store.set(KEY, session);
      return data.user;
    },
    logout() { session = null; store.del(KEY); },
    call
  };
})();
