/* Applique le thème (clair / sombre) avant l'affichage pour éviter un flash. */
(function () {
  var t = null;
  try { t = localStorage.getItem('clublab.theme'); } catch (e) { /* stockage indisponible */ }
  if (t !== 'dark' && t !== 'light') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
  var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === 'dark' ? '#121027' : '#ecdcba';
})();
