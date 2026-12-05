/**
 * Assistant ClubLab : panneau de discussion ouvert en cliquant sur le logo.
 * Les messages (et images réduites côté navigateur) partent vers l'API Apps Script,
 * qui interroge Gemini avec la clé stockée côté serveur. Aucune clé ici.
 */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MAX_PENDING = 3, MAX_SIDE = 1280;
  const SUGGESTIONS = [
    'Comment marquer les présences ?',
    'Quelles sont les prochaines activités ?',
    'Qui n\'a pas réglé sa cotisation ?',
    'Comment créer un jeton pour un bureau ?'
  ];

  let api, toast, getUser;
  const st = { msgs: [], pending: [], busy: false };

  /* ---------- Markdown minimal et sûr (on échappe d'abord) ---------- */
  function inline(t) {
    return t.replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  }
  function md(src) {
    let html = '', list = false;
    esc(src).split('\n').forEach(l => {
      const li = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
      if (li) { if (!list) { html += '<ul>'; list = true; } html += '<li>' + inline(li[1]) + '</li>'; return; }
      if (list) { html += '</ul>'; list = false; }
      const h = l.match(/^#{1,4}\s+(.*)$/);
      if (h) html += '<h4>' + inline(h[1]) + '</h4>';
      else if (l.trim()) html += '<p>' + inline(l) + '</p>';
    });
    return html + (list ? '</ul>' : '');
  }

  /* ---------- Images : réduites et converties en JPEG dans le navigateur ---------- */
  function prepareImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('Seules les images sont acceptées.'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Lecture de l\'image impossible.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Format d\'image non pris en charge par le navigateur.'));
        img.onload = () => {
          const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
          const g = c.getContext('2d');
          g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
          g.drawImage(img, 0, 0, c.width, c.height);
          const url = c.toDataURL('image/jpeg', 0.85);
          resolve({ mime: 'image/jpeg', data: url.split(',')[1], url, name: file.name || 'image' });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function addFiles(files) {
    for (const f of Array.from(files || [])) {
      if (st.pending.length >= MAX_PENDING) { toast(`${MAX_PENDING} images maximum par message.`, true); break; }
      try { st.pending.push(await prepareImage(f)); } catch (e) { toast(e.message, true); }
    }
    paintPending();
  }

  function paintPending() {
    const box = $('#aiPending');
    box.hidden = !st.pending.length;
    box.innerHTML = st.pending.map((p, i) => `<span class="ai-thumb"><img src="${p.url}" alt="${esc(p.name)}"><button type="button" data-unpend="${i}" aria-label="Retirer l'image">×</button></span>`).join('');
    syncSend();
  }

  /* ---------- Rendu ---------- */
  const mark = '<span class="ai-av"><img src="assets/img/clublab-mark.png" alt=""></span>';
  function msgHtml(m, i) {
    if (m.role === 'user') {
      const imgs = (m.images || []).map(p => `<img src="${p.url}" alt="Image envoyée">`).join('');
      return `<div class="ai-msg me">${imgs ? `<div class="ai-imgs">${imgs}</div>` : ''}${m.text ? `<div class="ai-bubble">${esc(m.text).replace(/\n/g, '<br>')}</div>` : ''}</div>`;
    }
    if (m.role === 'error') {
      return `<div class="ai-msg bot err">${mark}<div class="ai-bubble"><p>${esc(m.text)}</p><button type="button" class="ai-retry" data-retry="${i}">Réessayer</button></div></div>`;
    }
    return `<div class="ai-msg bot">${mark}<div class="ai-bubble">${md(m.text)}</div></div>`;
  }

  function paint() {
    const log = $('#aiLog');
    const u = getUser() || {};
    if (!st.msgs.length) {
      log.innerHTML = `<div class="ai-welcome">
        <span class="ai-hero"><img src="assets/img/clublab-mark.png" alt=""></span>
        <h3 class="title">Bonjour${u.libelle ? ' ' + esc(u.libelle.split(' ')[0]) : ''} !</h3>
        <p>Je connais le fonctionnement de ClubLab et les données de vos clubs. Posez une question ou envoyez une image : affiche, feuille de présence, photo d'atelier…</p>
        <div class="ai-sugg">${SUGGESTIONS.map(s => `<button type="button" data-sugg="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      </div>`;
    } else {
      log.innerHTML = st.msgs.map(msgHtml).join('') + (st.busy ? `<div class="ai-msg bot typing">${mark}<div class="ai-bubble"><i></i><i></i><i></i></div></div>` : '');
    }
    log.scrollTop = log.scrollHeight;
    $('#assistant').classList.toggle('busy', st.busy);
    syncSend();
  }

  function syncSend() {
    const has = $('#aiInput').value.trim() || st.pending.length;
    $('#aiSend').disabled = st.busy || !has;
  }

  /* ---------- Envoi ---------- */
  function payload() {
    // Seules les images des 2 derniers messages qui en contiennent sont renvoyées (requêtes légères).
    let keep = 2;
    const out = [];
    for (let i = st.msgs.length - 1; i >= 0; i--) {
      const m = st.msgs[i];
      if (m.role === 'error') continue;
      const item = { role: m.role, text: m.text || '' };
      if (m.images && m.images.length) {
        if (keep > 0) { item.images = m.images.map(p => ({ mime: p.mime, data: p.data })); keep--; }
        else item.text = (item.text ? item.text + '\n' : '') + `[${m.images.length} image(s) envoyée(s) plus tôt]`;
      }
      out.unshift(item);
    }
    return out.slice(-14);
  }

  async function ask() {
    if (st.busy) return;
    st.busy = true; paint();
    try {
      const r = await api.call('assistant.chat', { messages: payload() }, { timeout: 90000 });
      st.msgs.push({ role: 'model', text: r.text || '…' });
    } catch (e) {
      if (e.code === 'SESSION') { st.busy = false; close(); toast(e.message, true); return; }
      const text = e.code === 'ACTION'
        ? 'Le serveur Apps Script n\'a pas encore la version avec l\'assistant (1.1.0). Un administrateur doit mettre à jour Code.gs et appsscript.json, enregistrer la clé Gemini puis publier une nouvelle version du déploiement (voir le README, section « Assistant IA »).'
        : (e.message || 'L\'assistant ne répond pas.');
      st.msgs.push({ role: 'error', text });
    } finally {
      st.busy = false; paint();
    }
  }

  function send(textOverride) {
    const input = $('#aiInput');
    const text = (textOverride != null ? textOverride : input.value).trim();
    if (st.busy || (!text && !st.pending.length)) return;
    st.msgs.push({ role: 'user', text, images: st.pending.splice(0) });
    input.value = ''; autosize();
    paintPending();
    ask();
  }

  function autosize() {
    const t = $('#aiInput');
    t.style.height = 'auto';
    t.style.height = Math.min(140, t.scrollHeight) + 'px';
  }

  /* ---------- Ouverture / fermeture ---------- */
  function open() {
    const el = $('#assistant');
    if (!el.hidden) { $('#aiInput').focus(); return; }
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('open'));
    const t = $('#aiTrigger'); if (t) { t.classList.add('on'); t.setAttribute('aria-expanded', 'true'); }
    paint();
    setTimeout(() => $('#aiInput').focus(), 60);
  }
  function close() {
    const el = $('#assistant');
    el.classList.remove('open');
    const t = $('#aiTrigger'); if (t) { t.classList.remove('on'); t.setAttribute('aria-expanded', 'false'); }
    setTimeout(() => { if (!el.classList.contains('open')) el.hidden = true; }, 260);
  }
  const toggle = () => ($('#assistant').hidden ? open() : close());
  function reset() { st.msgs = []; st.pending = []; st.busy = false; paintPending(); if (!$('#assistant').hidden) paint(); }

  function init(opts) {
    api = opts.api; toast = opts.toast; getUser = opts.getUser;
    const panel = $('#assistant');
    $('#aiClose').addEventListener('click', close);
    $('#aiClear').addEventListener('click', () => { st.msgs = []; paint(); });
    $('#aiAttach').addEventListener('click', () => $('#aiFile').click());
    $('#aiFile').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
    $('#aiForm').addEventListener('submit', e => { e.preventDefault(); send(); });
    const input = $('#aiInput');
    input.addEventListener('input', () => { autosize(); syncSend(); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    input.addEventListener('paste', e => {
      const files = Array.from(e.clipboardData ? e.clipboardData.items : []).filter(it => it.kind === 'file').map(it => it.getAsFile()).filter(Boolean);
      if (files.length) { e.preventDefault(); addFiles(files); }
    });
    panel.addEventListener('dragover', e => { if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) { e.preventDefault(); panel.classList.add('drop'); } });
    panel.addEventListener('dragleave', e => { if (!panel.contains(e.relatedTarget)) panel.classList.remove('drop'); });
    panel.addEventListener('drop', e => { e.preventDefault(); panel.classList.remove('drop'); addFiles(e.dataTransfer.files); });
    panel.addEventListener('click', e => {
      const s = e.target.closest('[data-sugg]'); if (s) { send(s.dataset.sugg); return; }
      const u = e.target.closest('[data-unpend]'); if (u) { st.pending.splice(+u.dataset.unpend, 1); paintPending(); return; }
      const r = e.target.closest('[data-retry]');
      if (r) { st.msgs.splice(+r.dataset.retry, 1); ask(); }
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || panel.hidden || document.querySelector('dialog[open]')) return;
      close();
      const t = $('#aiTrigger'); if (t && panel.contains(document.activeElement)) t.focus();
    });
  }

  window.ClubLabAssistant = { init, open, close, toggle, reset };
})();
