/**
 * Application installable (PWA) : enregistre le service worker et gère les boutons « Installer ».
 * - Chrome, Edge, Android, Samsung Internet : fenêtre d'installation native du navigateur.
 * - iPhone / iPad (Safari) : pas d'API d'installation, on affiche la marche à suivre.
 * Les boutons [data-install] restent cachés quand l'installation n'est pas possible ou déjà faite.
 */
(function () {
  const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isIOSSafari = isIOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  let deferred = null;

  if (standalone()) document.documentElement.classList.add('is-app');

  function show(on) {
    document.querySelectorAll('[data-install]').forEach(b => { b.hidden = !on; });
  }
  function refresh() { show(!standalone() && (!!deferred || isIOSSafari)); }

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null; show(false);
    const t = document.getElementById('toasts');
    if (t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = 'ClubLab est installé : retrouvez-le sur votre écran d\'accueil ou dans vos applications.'; t.appendChild(d); setTimeout(() => d.remove(), 5000); }
  });

  async function install() {
    if (deferred) {
      const e = deferred; deferred = null;
      e.prompt();
      try { await e.userChoice; } catch (err) { /* refus */ }
      refresh();
      return;
    }
    const dlg = document.getElementById('installDlg');
    if (dlg && !dlg.open) dlg.showModal();
  }

  document.addEventListener('click', e => {
    if (e.target.closest('[data-install]')) { e.preventDefault(); const m = document.getElementById('menu'); if (m) m.hidden = true; install(); }
    if (e.target.closest('[data-install-close]')) document.getElementById('installDlg').close();
  });

  // Le service worker n'existe qu'en http(s) (pas en file://).
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  document.addEventListener('DOMContentLoaded', refresh);
  refresh();
  window.ClubLabPWA = { install, canInstall: () => !standalone() && (!!deferred || isIOSSafari) };
})();
