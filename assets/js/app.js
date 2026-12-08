/**
 * ClubLab EPT — application monopage (aucune dépendance, aucune étape de build).
 * Toute donnée venant de l'API est échappée avant d'entrer dans le HTML.
 */
{
  const API = window.ClubLabAPI;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const parseDate = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const daysFromToday = s => Math.round((parseDate(s) - parseDate(todayIso())) / 864e5);
  const fmtDay = s => s ? parseDate(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
  const fmtLong = s => s ? parseDate(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const initials = m => ((m.prenom || '?')[0] + (m.nom || '')[0]).toUpperCase();
  const icon = (id, size = 18) => `<svg width="${size}" height="${size}"><use href="#${id}"/></svg>`;

  /* -------------------------------------------------------------- État */
  const S = {
    user: null, clubs: [], membres: [], activites: [], participations: [], enums: {},
    club: 'all', step: 0, zoom: 1, tags: true, q: '', presAct: '', tokens: [], journal: [], secTab: 'tokens'
  };
  const ROLE_LABEL = { admin: 'Administrateur', bureau: 'Bureau de club', lecteur: 'Lecture seule' };
  const SHORT_FN = { 'Président': 'PRÉS', 'Vice-président': 'VP', 'Secrétaire général': 'SG', 'Trésorier': 'TRÉS', 'Responsable formation': 'FORM', 'Responsable communication': 'COM', 'Membre': 'MBR' };
  const SHORT_TYPE = { Atelier: 'ATEL', Formation: 'FORM', 'Compétition': 'COMP', 'Conférence': 'CONF', Hackathon: 'HACK', Sortie: 'SORT', 'Réunion': 'RÉUN' };
  const SHORT_PRES = { inscrit: 'INS', 'présent': 'PRÉS', absent: 'ABS' };

  const clubById = id => S.clubs.find(c => c.id === id);
  const clubColor = id => (clubById(id) || {}).couleur || '#e8b54a';
  const clubName = id => (clubById(id) || {}).sigle || '—';
  const canEdit = clubId => S.user && (S.user.role === 'admin' || (S.user.role === 'bureau' && S.user.clubId === clubId));
  const canCreateIn = () => S.user && S.user.role !== 'lecteur';
  const inFilter = clubId => S.club === 'all' || S.club === clubId;
  const match = (txt) => !S.q || txt.toLowerCase().includes(S.q.toLowerCase());
  const partsOf = actId => S.participations.filter(p => p.activiteId === actId);

  /* Logos et photos réels associés aux clubs, reconnus par leur sigle ou leur nom. */
  const IMG = 'assets/img/';
  const VISUALS = [
    [/\bacm\b|icpc/i, { logo: 'logo-acm.png', photo: 'act-acm.jpg' }],
    [/ieee/i, { logo: 'logo-ieee.png', photo: 'act-ieee.jpg' }],
    [/\bpmi\b|gestion de projet/i, { logo: 'logo-pmi.png', photo: 'act-pmi.jpg' }],
    [/robo/i, { photo: 'act-robotique.jpg' }],
    [/data|donn[ée]es/i, { photo: 'act-data.jpg' }],
    [/dessin|\barts?\b|peinture|illustr/i, { photo: 'act-dessin.jpg' }]
  ];
  const DEFAULT_SHOTS = [
    ['act-robotique.jpg', '', 'Robotique'], ['act-acm.jpg', 'logo-acm.png', 'ACM · ICPC'], ['act-data.jpg', '', 'Data · hackathon'],
    ['act-ieee.jpg', 'logo-ieee.png', 'IEEE'], ['act-pmi.jpg', 'logo-pmi.png', 'PMI · projet'], ['act-dessin.jpg', '', 'Dessin']
  ];
  const visualOf = c => { if (!c) return {}; const t = `${c.sigle || ''} ${c.nom || ''}`; const v = VISUALS.find(([re]) => re.test(t)); return v ? v[1] : {}; };

  /* -------------------------------------------------------------- Étapes */
  const STEPS = [
    { key: 'tableau', name: 'Tableau', title: 'Tableau de bord', kicker: 'Vue d\'ensemble',
      desc: 'L\'état de la vie associative en un coup d\'œil : clubs, membres actifs, activités des deux prochaines semaines et assiduité. Survolez une ligne pour la retrouver sur le tapis.' },
    { key: 'clubs', name: 'Clubs', title: 'Les clubs', kicker: 'Organisation',
      desc: 'Chaque club est posé sur le bureau avec sa couleur. Cliquez sur un disque ou une ligne pour ouvrir sa fiche ; seuls les administrateurs créent ou suppriment un club.' },
    { key: 'membres', name: 'Membres', title: 'Les membres', kicker: 'Effectifs',
      desc: 'Les membres sont rangés par club, les membres du bureau en doré. Cochez une ligne quand la cotisation de l\'année est réglée.' },
    { key: 'activites', name: 'Activités', title: 'Les activités', kicker: 'Programme',
      desc: 'Ateliers, formations, compétitions et conférences, mois par mois. Cochez une activité pour la marquer terminée.' },
    { key: 'presences', name: 'Présences', title: 'Feuille de présence', kicker: 'Suivi',
      desc: 'Choisissez une activité : chaque siège est un membre du club. Cliquez un siège pour passer de inscrit à présent puis absent, ou cochez la liste.' },
    { key: 'securite', name: 'Sécurité', title: 'Sécurité & jetons', kicker: 'Accès',
      desc: 'Les jetons d\'accès ouvrent le bureau selon un rôle. Seule leur empreinte est stockée ; un jeton révoqué coupe les sessions en moins d\'une minute.' }
  ];

  const thumb = k => `<img src="assets/img/step-${k}.jpg" alt="" loading="lazy" decoding="async">`;

  /* -------------------------------------------------------------- Utilitaires d'interface */
  function toast(msg, isErr) {
    const t = document.createElement('div');
    t.className = 'toast' + (isErr ? ' err' : '');
    t.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), 3800);
  }

  async function run(action, payload) {
    try { return await API.call(action, payload); }
    catch (e) {
      if (e.code === 'SESSION') { logout(e.message); }
      else toast(e.message || 'Erreur inattendue.', true);
      throw e;
    }
  }

  function upsertLocal(list, rec) {
    const i = S[list].findIndex(r => r.id === rec.id);
    if (i >= 0) S[list][i] = rec; else S[list].push(rec);
  }

  /* -------------------------------------------------------------- Connexion */
  function showLogin(msg) {
    $('#app').hidden = true;
    $('#login').hidden = false;
    $('#demoBox').hidden = !API.isDemo;
    $('#loginErr').textContent = msg || '';
    setTimeout(() => $('#tokenInput').focus(), 50);
  }

  async function doLogin(token) {
    const btn = $('#loginBtn');
    btn.disabled = true;
    $('#loginErr').textContent = '';
    try {
      await API.login(token);
      $('#tokenInput').value = '';
      await boot();
    } catch (e) {
      $('#loginErr').textContent = e.message || 'Connexion impossible.';
    } finally { btn.disabled = false; }
  }

  function logout(msg) {
    if (window.ClubLabAssistant) { ClubLabAssistant.reset(); ClubLabAssistant.close(); }
    API.logout();
    S.user = null;
    $('#menu').hidden = true;
    showLogin(msg);
  }

  async function boot() {
    let data;
    try { data = await API.call('data.bootstrap'); }
    catch (e) { API.logout(); showLogin(e.code === 'SESSION' ? e.message : (e.message || '')); return; }
    Object.assign(S, { user: data.user, clubs: data.clubs, membres: data.membres, activites: data.activites, participations: data.participations, enums: data.enums || {} });
    if (S.user.role === 'bureau' && S.club === 'all') S.club = S.user.clubId;
    if (S.user.role === 'admin') loadAdmin();
    $('#login').hidden = true;
    $('#app').hidden = false;
    paintHeader();
    const fromHash = STEPS.findIndex(s => '#' + s.key === location.hash);
    go(fromHash >= 0 ? fromHash : S.step, true);
  }

  async function loadAdmin() {
    try {
      const [tokens, journal] = await Promise.all([API.call('tokens.list'), API.call('journal.list')]);
      S.tokens = tokens; S.journal = journal;
      if (STEPS[S.step].key === 'securite') render();
    } catch (e) { /* non bloquant */ }
  }

  /* -------------------------------------------------------------- Export Excel */
  // Classeur complet (toutes les données accessibles à l'utilisateur), une feuille par table ;
  // la feuille de l'étape ouverte est sélectionnée à l'ouverture du fichier.
  function exportExcel() {
    if (!window.ClubLabXLSX) { toast('Export indisponible : rechargez la page.', true); return; }
    const u = S.user || {};
    const memberById = id => S.membres.find(m => m.id === id);
    const actById = id => S.activites.find(a => a.id === id);
    const clubFull = id => { const c = clubById(id); return c ? c.sigle : (id || ''); };
    const num = v => (v === '' || v == null || isNaN(+v)) ? (v || '') : +v;
    const now = new Date();
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const filterLabel = S.club === 'all' ? 'Tous les clubs' : clubFull(S.club);

    const clubs = {
      name: 'Clubs',
      columns: [{ header: 'Sigle', width: 14 }, { header: 'Nom', width: 34 }, { header: 'Responsable', width: 22 }, { header: 'E-mail', width: 28 }, { header: 'Membres', width: 10 }, { header: 'Activités', width: 10 }, { header: 'Couleur', width: 10 }, { header: 'Description', width: 60 }, { header: 'Créé le', width: 12 }, { header: 'ID', width: 16 }],
      rows: S.clubs.map(c => [c.sigle, c.nom, c.responsable, c.email, S.membres.filter(m => m.clubId === c.id).length, S.activites.filter(a => a.clubId === c.id).length, c.couleur, c.description, c.creeLe, c.id])
    };
    const membres = {
      name: 'Membres',
      columns: [{ header: 'Prénom', width: 16 }, { header: 'Nom', width: 18 }, { header: 'Club', width: 14 }, { header: 'Fonction', width: 24 }, { header: 'Promo', width: 9 }, { header: 'Statut', width: 10 }, { header: 'Cotisation', width: 11 }, { header: 'E-mail', width: 30 }, { header: 'Téléphone', width: 16 }, { header: 'Adhésion', width: 12 }, { header: 'ID', width: 16 }],
      rows: S.membres.slice().sort((a, b) => clubFull(a.clubId).localeCompare(clubFull(b.clubId)) || (a.nom || '').localeCompare(b.nom || ''))
        .map(m => [m.prenom, m.nom, clubFull(m.clubId), m.fonction, num(m.promo), m.statut, m.cotisation, m.email, m.telephone, m.dateAdhesion, m.id])
    };
    const activites = {
      name: 'Activités',
      columns: [{ header: 'Date', width: 12 }, { header: 'Début', width: 8 }, { header: 'Fin', width: 8 }, { header: 'Titre', width: 36 }, { header: 'Club', width: 14 }, { header: 'Type', width: 13 }, { header: 'Lieu', width: 22 }, { header: 'Statut', width: 12 }, { header: 'Capacité', width: 10 }, { header: 'Inscrits', width: 10 }, { header: 'Présents', width: 10 }, { header: 'Description', width: 60 }, { header: 'ID', width: 16 }],
      rows: S.activites.slice().sort((a, b) => (a.date + a.heureDebut).localeCompare(b.date + b.heureDebut)).map(a => {
        const ps = partsOf(a.id);
        return [a.date, a.heureDebut, a.heureFin, a.titre, clubFull(a.clubId), a.type, a.lieu, a.statut, num(a.capacite), ps.length, ps.filter(p => p.statut === 'présent').length, a.description, a.id];
      })
    };
    const presences = {
      name: 'Présences',
      columns: [{ header: 'Date', width: 12 }, { header: 'Activité', width: 36 }, { header: 'Club', width: 14 }, { header: 'Membre', width: 26 }, { header: 'Statut', width: 11 }, { header: 'Mis à jour le', width: 20 }, { header: 'ID', width: 16 }],
      rows: S.participations.map(p => ({ p, a: actById(p.activiteId) || {}, m: memberById(p.membreId) || {} }))
        .sort((x, y) => (x.a.date || '').localeCompare(y.a.date || '') || (x.m.nom || '').localeCompare(y.m.nom || ''))
        .map(({ p, a, m }) => [a.date || '', a.titre || p.activiteId, clubFull(a.clubId), m.prenom ? `${m.prenom} ${m.nom}` : p.membreId, p.statut, p.majLe, p.id])
    };
    const sheets = [];
    const resume = {
      name: 'Résumé', plain: true,
      columns: [{ width: 30 }, { width: 44 }],
      rows: [['ClubLab EPT — export des données'], [], ['Exporté le', now.toLocaleString('fr-FR')], ['Par', `${u.libelle || ''} (${ROLE_LABEL[u.role] || u.role || ''})`],
        ['Filtre affiché', filterLabel + ' (le fichier contient toutes les données accessibles)'], [],
        ['Clubs', S.clubs.length], ['Membres', S.membres.length], ['Cotisations réglées', S.membres.filter(m => m.cotisation === 'oui').length],
        ['Activités', S.activites.length], ['Inscriptions / présences', S.participations.length], [],
        ['Source', API.isDemo ? 'Mode démonstration (données de ce navigateur)' : 'Google Sheet ClubLab (API Apps Script)']],
      styles: { 0: 2, 2: 3, 3: 3, 4: 3, 12: 3 }
    };
    sheets.push(resume, clubs, membres, activites, presences);
    if (u.role === 'admin') {
      sheets.push({
        name: 'Jetons',
        columns: [{ header: 'Libellé', width: 28 }, { header: 'Rôle', width: 10 }, { header: 'Club', width: 14 }, { header: 'Actif', width: 8 }, { header: 'Expire le', width: 12 }, { header: 'Créé le', width: 20 }, { header: 'Dernier usage', width: 20 }, { header: 'ID', width: 16 }],
        rows: S.tokens.map(t => [t.libelle, t.role, t.clubId ? clubFull(t.clubId) : '', t.actif, t.expireLe, t.creeLe, t.dernierUsage, t.id])
      });
      sheets.push({
        name: 'Journal',
        columns: [{ header: 'Horodatage', width: 22 }, { header: 'Utilisateur', width: 24 }, { header: 'Rôle', width: 10 }, { header: 'Action', width: 22 }, { header: 'Cible', width: 18 }, { header: 'Détails', width: 50 }],
        rows: S.journal.map(j => [j.horodatage, j.utilisateur, j.role, j.action, j.cible, j.details])
      });
    }
    const byStep = { tableau: 'Résumé', clubs: 'Clubs', membres: 'Membres', activites: 'Activités', presences: 'Présences', securite: u.role === 'admin' ? 'Jetons' : 'Résumé' };
    const active = Math.max(0, sheets.findIndex(s => s.name === byStep[STEPS[S.step].key]));
    const file = `ClubLab-EPT_${STEPS[S.step].key}_${stamp}.xlsx`;
    try {
      ClubLabXLSX.download(file, sheets, { active, title: 'ClubLab EPT — export', creator: u.libelle || 'ClubLab' });
      toast(`Fichier Excel téléchargé : ${file}`);
    } catch (e) { toast('Export impossible : ' + (e.message || e), true); }
  }

  /* -------------------------------------------------------------- En-tête */
  function paintHeader() {
    const u = S.user;
    paintAvatar();
    $('#whoName').textContent = u.libelle;
    $('#whoRole').textContent = ROLE_LABEL[u.role] + (u.clubId ? ' · ' + clubName(u.clubId) : '');
    $('#whoRoleIco').setAttribute('href', u.role === 'admin' ? '#i-crown' : u.role === 'bureau' ? '#i-star' : '#i-eye');
    const exp = new Date(u.expire);
    $('#sessionMeta').textContent = `Session valable jusqu'à ${pad(exp.getHours())}:${pad(exp.getMinutes())}` + (API.isDemo ? ' · mode démo' : '');
    const opts = [{ id: 'all', sigle: 'Tous', couleur: '' }].concat(S.clubs);
    $('#clubSeg').innerHTML = opts.map(c => `<button type="button" data-club="${esc(c.id)}" aria-pressed="${S.club === c.id}">${visualOf(c).logo ? `<img class="mini" src="${IMG + visualOf(c).logo}" alt="">` : c.couleur ? `<span class="dot" style="background:${esc(c.couleur)}"></span>` : ''}${esc(c.sigle)}</button>`).join('');
  }

  /* -------------------------------------------------------------- Navigation */
  function go(i, initial) {
    S.step = (i + STEPS.length) % STEPS.length;
    S.q = '';
    const key = STEPS[S.step].key;
    if (location.hash !== '#' + key) history.replaceState(null, '', '#' + key);
    renderSteps();
    render();
    const cur = $(`.step[data-step="${S.step}"]`);
    if (cur && !initial) cur.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }

  function renderSteps() {
    $('#stepsTrack').innerHTML = STEPS.map((s, i) => `
      <button class="step" data-step="${i}" ${i === S.step ? 'aria-current="step"' : ''}>
        <span class="step-thumb">${thumb(s.key)}</span>
        <span><span class="step-num">${pad(i + 1)}</span><span class="step-name">${s.name}</span></span>
      </button>`).join('');
    const s = STEPS[S.step], next = STEPS[(S.step + 1) % STEPS.length];
    $('#pNum').textContent = pad(S.step + 1);
    $('#pKicker').textContent = `${s.kicker} · Étape ${S.step + 1} sur ${STEPS.length}`;
    $('#pTitle').textContent = s.title;
    $('#pDesc').textContent = s.desc;
    $('#benchSub').textContent = `Étape ${S.step + 1} · ${s.title}`;
    $('#backBtn').disabled = S.step === 0;
    $('#nextBtn').textContent = S.step === STEPS.length - 1 ? 'Retour au tableau →' : `Suivant : ${next.name} →`;
  }

  /* -------------------------------------------------------------- Rendu principal */
  function render() {
    const view = VIEWS[STEPS[S.step].key]();
    $('#matInner').innerHTML = view.mat;
    $('#matInner').classList.toggle('enter', false);
    $('#pTools').innerHTML = view.tools || '';
    $('#pTools').hidden = !view.tools;
    $('#pListTitle').textContent = view.listTitle;
    $('#pCount').textContent = view.count;
    $('#pList').innerHTML = view.list || `<div class="list-empty">${view.empty || 'Rien à afficher.'}</div>`;
    const search = $('#pTools input[type="search"]');
    if (search) { search.value = S.q; }
    animateEnter();
    updateNote();
  }

  /* Animations d'entrée : objets du tapis en cascade, lignes de la liste, compteurs. */
  function restartClass(el, cls) { el.classList.toggle(cls, false); void el.offsetWidth; el.classList.toggle(cls, true); }
  function animateEnter() {
    const inner = $('#matInner'), list = $('#pList');
    $$('.obj', inner).forEach((el, i) => el.style.setProperty('--i', Math.min(i, 24)));
    $$('.day', inner).forEach((el, i) => el.style.setProperty('--i', i));
    Array.from(list.children).forEach((el, i) => el.style.setProperty('--i', Math.min(i, 16)));
    restartClass(inner, 'enter');
    restartClass(list, 'enter');
    restartClass($('.panel-head'), 'flip');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    $$('.kpi-block b', inner).forEach(b => {
      const m = b.textContent.match(/^(\d+)(.*)$/);
      if (!m || +m[1] === 0) return;
      const end = +m[1], rest = m[2], t0 = performance.now();
      const tick = now => {
        const p = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - p, 3);
        b.textContent = Math.round(end * e) + rest;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /* Le post-it de la table affiche la prochaine activité. */
  function updateNote() {
    if (!window.ClubLabDesk) return;
    const next = S.activites.filter(a => inFilter(a.clubId) && a.statut !== 'annulée' && a.statut !== 'terminée' && daysFromToday(a.date) >= 0)
      .sort((a, b) => (a.date + a.heureDebut).localeCompare(b.date + b.heureDebut))[0];
    if (next) {
      const d = daysFromToday(next.date);
      ClubLabDesk.setNote(d === 0 ? 'Aujourd\'hui !' : `Dans ${d} jour${d > 1 ? 's' : ''}`, `${next.titre} — ${clubName(next.clubId)}`);
    } else if (!S.clubs.length) {
      ClubLabDesk.setNote('À faire', 'Créer le premier club à l\'étape Clubs.');
    } else {
      ClubLabDesk.setNote('À faire', 'Planifier la prochaine activité.');
    }
  }

  function renderListOnly() {
    const view = VIEWS[STEPS[S.step].key]();
    $('#matInner').classList.toggle('enter', false);
    $('#pList').classList.toggle('enter', false);
    $('#matInner').innerHTML = view.mat;
    $('#pCount').textContent = view.count;
    $('#pList').innerHTML = view.list || `<div class="list-empty">${view.empty || 'Rien à afficher.'}</div>`;
  }

  const searchBox = ph => `<label class="search">${icon('i-search')}<input type="search" placeholder="${ph}" aria-label="${ph}"></label>`;
  const addBtn = (kind, label) => `<button class="btn btn-indigo btn-sm" data-new="${kind}">${icon('i-plus', 16)} ${label}</button>`;
  const emptyMat = (title, sub) => `<div class="mat-empty"><div><b>${title}</b>${sub}</div></div>`;

  const VIEWS = {
    /* ---------- 01 · Tableau de bord ---------- */
    tableau() {
      const clubs = S.clubs.filter(c => inFilter(c.id));
      const membres = S.membres.filter(m => inFilter(m.clubId));
      const actifs = membres.filter(m => m.statut === 'actif');
      const acts = S.activites.filter(a => inFilter(a.clubId));
      const upcoming = acts.filter(a => a.statut !== 'annulée' && a.statut !== 'terminée' && daysFromToday(a.date) >= 0).sort((a, b) => (a.date + a.heureDebut).localeCompare(b.date + b.heureDebut));
      const done = acts.filter(a => a.statut === 'terminée').map(a => a.id);
      const ps = S.participations.filter(p => done.includes(p.activiteId) && p.statut !== 'inscrit');
      const rate = ps.length ? Math.round(100 * ps.filter(p => p.statut === 'présent').length / ps.length) : 0;
      const paid = membres.length ? Math.round(100 * membres.filter(m => m.cotisation === 'oui').length / membres.length) : 0;
      const kpi = (id, n, label, pct, tag) => `<button class="obj" data-id="kpi-${id}" data-goto="${id}"><span class="kpi-block"><small>${label}</small><b>${n}</b><span class="bar"><i style="width:${pct}%"></i></span></span><span class="tag">${tag}</span></button>`;
      const days = Array.from({ length: 14 }, (_, i) => {
        const d = new Date(); d.setDate(d.getDate() + i);
        const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        const pips = upcoming.filter(a => a.date === iso).map(a => `<i class="pip" data-id="${esc(a.id)}" style="background:${esc(clubColor(a.clubId))}" title="${esc(a.titre)}"></i>`).join('');
        return `<div class="day${i === 0 ? ' today' : ''}"><span>${d.toLocaleDateString('fr-FR', { weekday: 'short' }).slice(0, 3)}</span><span class="cell">${pips}</span><span>${d.getDate()}</span></div>`;
      }).join('');
      const tilt = [-2, 1.5, -1, 2, -1.5, 1];
      const shots = clubs.map(c => ({ c, v: visualOf(c) })).filter(x => x.v.photo);
      const card = (photo, logo, label, i) => `<figure class="photo-card" style="--r:${tilt[i % tilt.length]}deg"><img src="${IMG + photo}" alt="Activité — ${esc(label)}" loading="lazy">
              <figcaption>${logo ? `<img src="${IMG + logo}" alt="">` : ''}${esc(label)}</figcaption></figure>`;
      const gallery = `<div class="strip-label"><span class="tag">${shots.length ? 'la vie des clubs' : 'des idées d\'activités pour vos clubs'}</span></div>
        <div class="gallery">${shots.length
          ? shots.map((x, i) => `<button class="obj" data-id="${esc(x.c.id)}" data-open="clubs" data-rid="${esc(x.c.id)}">${card(x.v.photo, x.v.logo, x.c.sigle, i)}</button>`).join('')
          : DEFAULT_SHOTS.map((d, i) => `<div class="obj">${card(d[0], d[1], d[2], i)}</div>`).join('')}</div>`;
      const mat = `
        <div class="kpis">
          ${kpi('clubs', clubs.length, 'Clubs', 100, S.club === 'all' ? `${clubs.length} clubs` : clubName(S.club))}
          ${kpi('membres', actifs.length, 'Membres actifs', membres.length ? Math.round(100 * actifs.length / membres.length) : 0, `${actifs.length} / ${membres.length} membres`)}
          ${kpi('activites', upcoming.length, 'À venir', Math.min(100, upcoming.length * 10), `cotisations à jour : ${paid} %`)}
          ${kpi('presences', rate + ' %', 'Assiduité', rate, 'taux de présence')}
        </div>
        <div class="strip-label"><span class="tag">les 14 prochains jours</span></div>
        <div class="strip">${days}</div>
        ${gallery}`;
      const list = upcoming.slice(0, 30).map(a => {
        const dd = daysFromToday(a.date), n = partsOf(a.id).length;
        return `<div class="row" data-id="${esc(a.id)}"><span class="qty">${dd === 0 ? 'AUJ.' : 'J-' + dd}</span>
          <button class="row-main" data-open="activites" data-rid="${esc(a.id)}"><b>${esc(a.titre)}</b><span>${esc(clubName(a.clubId))} · ${esc(fmtDay(a.date))} ${esc(a.heureDebut)} · ${n} inscrit${n > 1 ? 's' : ''}</span></button></div>`;
      }).join('');
      return { mat, listTitle: 'Prochaines activités', count: `${upcoming.length} à venir`, list, empty: 'Aucune activité planifiée. Ajoutez-en depuis l\'étape Activités.', tools: canCreateIn() ? addBtn('activites', 'Planifier une activité') : '' };
    },

    /* ---------- 02 · Clubs ---------- */
    clubs() {
      const clubs = S.clubs.filter(c => inFilter(c.id) && match(c.sigle + ' ' + c.nom));
      const nb = id => S.membres.filter(m => m.clubId === id && m.statut === 'actif').length;
      const mat = clubs.length ? `<div class="club-grid">${clubs.map(c => { const v = visualOf(c); return `
        <button class="obj" data-id="${esc(c.id)}" data-open="clubs" data-rid="${esc(c.id)}">
          <span class="club-disc${v.photo ? ' has-photo' : ''}" style="--c:${esc(c.couleur)}${v.photo ? `;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,0)),url('${IMG + v.photo}') center / cover` : ''}">${v.logo ? `<img class="disc-logo" src="${IMG + v.logo}" alt="">` : `<span class="disc-txt">${esc(c.sigle.replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 4))}</span>`}<small>${nb(c.id)} MEMBRES</small></span>
          <span class="tag">${esc(c.sigle)}</span></button>`; }).join('')}</div>` : emptyMat('Aucun club', 'Créez le premier club de l\'école.');
      const list = clubs.map(c => {
        const na = S.activites.filter(a => a.clubId === c.id).length;
        const lg = visualOf(c).logo;
        return `<div class="row" data-id="${esc(c.id)}">${lg ? `<img class="row-logo" src="${IMG + lg}" alt="">` : ''}<span class="qty" style="background:${esc(c.couleur)}">${nb(c.id)}×</span>
          <button class="row-main" data-open="clubs" data-rid="${esc(c.id)}"><b>${esc(c.sigle)} — ${esc(c.nom)}</b><span>${esc(c.responsable || 'Responsable non renseigné')} · ${na} activité${na > 1 ? 's' : ''}</span></button></div>`;
      }).join('');
      const tools = searchBox('Rechercher un club') + (S.user.role === 'admin' ? addBtn('clubs', 'Nouveau club') : '');
      return { mat, tools, listTitle: 'Liste des clubs', count: `${clubs.length} club${clubs.length > 1 ? 's' : ''}`, list, empty: 'Aucun club ne correspond.' };
    },

    /* ---------- 03 · Membres ---------- */
    membres() {
      const membres = S.membres.filter(m => inFilter(m.clubId) && match(`${m.prenom} ${m.nom} ${m.promo} ${m.fonction}`))
        .sort((a, b) => (a.fonction === 'Membre') - (b.fonction === 'Membre') || a.nom.localeCompare(b.nom));
      const clubs = S.clubs.filter(c => inFilter(c.id) && membres.some(m => m.clubId === c.id));
      const mat = clubs.length ? `<div class="zones">${clubs.map(c => `
        <div class="zone"><span class="zone-label"><i style="background:${esc(c.couleur)}"></i>${esc(c.sigle)}</span>
          <div class="people">${membres.filter(m => m.clubId === c.id).map(m => `
            <button class="obj" data-id="${esc(m.id)}" data-open="membres" data-rid="${esc(m.id)}" title="${esc(m.prenom + ' ' + m.nom + ' — ' + m.fonction)}">
              <span class="pawn${m.fonction !== 'Membre' ? ' bureau' : ''}${m.statut !== 'actif' ? ' off' : ''}">${esc(initials(m))}${m.cotisation === 'oui' ? `<span class="paid">${icon('i-check', 10)}</span>` : ''}</span>
              <span class="tag">${esc(m.prenom)}</span></button>`).join('')}</div></div>`).join('')}</div>` : emptyMat('Aucun membre', S.q ? 'Aucun résultat pour cette recherche.' : 'Ajoutez les premiers membres du club.');
      const paid = membres.filter(m => m.cotisation === 'oui').length;
      const list = membres.map(m => `
        <div class="row" data-id="${esc(m.id)}">
          <input type="checkbox" class="check" data-cotis="${esc(m.id)}" ${m.cotisation === 'oui' ? 'checked' : ''} ${canEdit(m.clubId) ? '' : 'disabled'} aria-label="Cotisation réglée — ${esc(m.prenom + ' ' + m.nom)}">
          <span class="qty">${SHORT_FN[m.fonction] || 'MBR'}</span>
          <button class="row-main" data-open="membres" data-rid="${esc(m.id)}"><b>${esc(m.prenom)} ${esc(m.nom)}</b><span>${esc(clubName(m.clubId))} · promo ${esc(m.promo || '—')} · ${esc(m.statut)}</span></button>
        </div>`).join('');
      const tools = searchBox('Nom, promo, fonction…') + (canCreateIn() ? addBtn('membres', 'Membre') : '');
      return { mat, tools, listTitle: 'Cotisations', count: `${paid} / ${membres.length}`, list, empty: 'Aucun membre ne correspond.' };
    },

    /* ---------- 04 · Activités ---------- */
    activites() {
      const acts = S.activites.filter(a => inFilter(a.clubId) && match(`${a.titre} ${a.type} ${a.lieu}`)).sort((a, b) => (a.date + a.heureDebut).localeCompare(b.date + b.heureDebut));
      const months = {};
      acts.forEach(a => { (months[a.date.slice(0, 7)] = months[a.date.slice(0, 7)] || []).push(a); });
      const mat = acts.length ? `<div class="timeline">${Object.keys(months).map(k => `
        <div class="month"><div class="month-head">${esc(parseDate(k + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}</div>
          ${months[k].map(a => { const d = parseDate(a.date); return `
            <button class="obj" data-id="${esc(a.id)}" data-open="activites" data-rid="${esc(a.id)}" style="align-items:stretch">
              <span class="ticket${a.statut === 'terminée' ? ' done' : ''}${a.statut === 'annulée' ? ' cancel' : ''}" style="--c:${esc(clubColor(a.clubId))}">
                <span class="ticket-date">${d.getDate()}<small>${esc(d.toLocaleDateString('fr-FR', { month: 'short' }).toUpperCase())}</small></span>
                <span class="ticket-body"><b>${esc(a.titre)}</b><span>${esc(a.heureDebut)}${a.heureFin ? '–' + esc(a.heureFin) : ''} · ${esc(a.lieu || 'Lieu à définir')}</span></span>
              </span><span class="tag" style="align-self:flex-start">${esc(clubName(a.clubId))} · ${esc(a.type)}</span></button>`; }).join('')}
        </div>`).join('')}</div>` : emptyMat('Aucune activité', S.q ? 'Aucun résultat pour cette recherche.' : 'Planifiez le premier atelier du club.');
      const done = acts.filter(a => a.statut === 'terminée').length;
      const list = acts.map(a => `
        <div class="row" data-id="${esc(a.id)}">
          <input type="checkbox" class="check" data-done="${esc(a.id)}" ${a.statut === 'terminée' ? 'checked' : ''} ${canEdit(a.clubId) && a.statut !== 'annulée' ? '' : 'disabled'} aria-label="Terminée — ${esc(a.titre)}">
          <span class="qty" style="background:${esc(clubColor(a.clubId))}">${SHORT_TYPE[a.type] || 'ACT'}</span>
          <button class="row-main" data-open="activites" data-rid="${esc(a.id)}"><b>${esc(a.titre)}</b><span>${esc(fmtDay(a.date))} · ${esc(clubName(a.clubId))} · ${esc(a.statut)}</span></button>
        </div>`).join('');
      const tools = searchBox('Titre, type, lieu…') + (canCreateIn() ? addBtn('activites', 'Activité') : '');
      return { mat, tools, listTitle: 'Programme', count: `${done} / ${acts.length} terminées`, list, empty: 'Aucune activité ne correspond.' };
    },

    /* ---------- 05 · Présences ---------- */
    presences() {
      const acts = S.activites.filter(a => inFilter(a.clubId) && a.statut !== 'annulée').sort((a, b) => b.date.localeCompare(a.date));
      if (!acts.some(a => a.id === S.presAct)) {
        const next = acts.slice().reverse().find(a => daysFromToday(a.date) >= 0);
        S.presAct = (next || acts[0] || {}).id || '';
      }
      const tools = acts.length ? `<select class="panel-select" id="presSelect" aria-label="Activité">${acts.map(a => `<option value="${esc(a.id)}" ${a.id === S.presAct ? 'selected' : ''}>${esc(fmtDay(a.date))} — ${esc(a.titre)} (${esc(clubName(a.clubId))})</option>`).join('')}</select>` : '';
      const a = acts.find(x => x.id === S.presAct);
      if (!a) return { mat: emptyMat('Aucune activité', 'Planifiez une activité pour suivre les présences.'), tools, listTitle: 'Présences', count: '0', list: '' };
      const membres = S.membres.filter(m => m.clubId === a.clubId && (m.statut === 'actif' || partsOf(a.id).some(p => p.membreId === m.id)));
      const st = id => (partsOf(a.id).find(p => p.membreId === id) || {}).statut || '';
      const nPres = membres.filter(m => st(m.id) === 'présent').length;
      const nIns = membres.filter(m => st(m.id)).length;
      const editable = canEdit(a.clubId);
      const mat = `
        <div class="seats-head"><b>${esc(a.titre)}</b><span>${esc(fmtLong(a.date))} · ${esc(a.heureDebut)} · ${esc(a.lieu || '')} · ${nIns}${a.capacite ? ' / ' + esc(a.capacite) : ''} places</span></div>
        <div class="seats">${membres.map(m => `
          <button class="obj" data-id="${esc(m.id)}" data-seat="${esc(m.id)}" ${editable ? '' : 'disabled'} title="${esc(m.prenom + ' ' + m.nom + ' — ' + (st(m.id) || 'non inscrit'))}">
            <span class="seat ${st(m.id) ? 's-' + (st(m.id) === 'présent' ? 'present' : st(m.id)) : ''}">${esc(initials(m))}</span>
            <span class="tag">${esc(m.prenom)}</span></button>`).join('')}</div>
        <div class="legend"><span><i style="background:#e8b54a"></i>présent</span><span><i style="background:#e6e5f6;outline:2px dashed #8483d4"></i>inscrit</span><span><i style="background:#f3d6d3"></i>absent</span><span><i style="background:#ece2cf"></i>non inscrit</span>${editable ? '' : '<span>· lecture seule</span>'}</div>`;
      const list = membres.map(m => `
        <div class="row" data-id="${esc(m.id)}">
          <input type="checkbox" class="check" data-pres="${esc(m.id)}" ${st(m.id) === 'présent' ? 'checked' : ''} ${editable ? '' : 'disabled'} aria-label="Présent — ${esc(m.prenom + ' ' + m.nom)}">
          <span class="qty">${SHORT_PRES[st(m.id)] || '—'}</span>
          <button class="row-main" data-open="membres" data-rid="${esc(m.id)}"><b>${esc(m.prenom)} ${esc(m.nom)}</b><span>${esc(m.fonction)} · promo ${esc(m.promo || '—')}</span></button>
        </div>`).join('');
      return { mat, tools, listTitle: 'Feuille de présence', count: `${nPres} / ${membres.length} présents`, list, empty: 'Aucun membre actif dans ce club.' };
    },

    /* ---------- 06 · Sécurité ---------- */
    securite() {
      const keySvg = (color, revoked) => `<svg viewBox="0 0 120 64" aria-hidden="true"><circle cx="30" cy="32" r="20" fill="none" stroke="${color}" stroke-width="10"/><circle cx="30" cy="32" r="6" fill="${color}" opacity=".5"/><path d="M50 32h58M92 32v14M106 32v10" stroke="${color}" stroke-width="10" stroke-linecap="round"/>${revoked ? '<path d="M8 58 112 6" stroke="#c2413b" stroke-width="5" stroke-linecap="round"/>' : ''}</svg>`;
      const roleColor = { admin: '#e8b54a', bureau: '#fbf0d6', lecteur: '#8483d4' };
      if (S.user.role !== 'admin') {
        const exp = new Date(S.user.expire);
        return {
          mat: `<div class="keys"><div class="obj key">${keySvg(roleColor[S.user.role], false)}<span class="tag">${esc(S.user.libelle)}</span></div></div>`,
          listTitle: 'Votre session', count: ROLE_LABEL[S.user.role],
          list: [
            ['Rôle', ROLE_LABEL[S.user.role]], ['Club', S.user.clubId ? clubName(S.user.clubId) : 'Tous (lecture)'],
            ['Expire', `${exp.toLocaleDateString('fr-FR')} à ${pad(exp.getHours())}:${pad(exp.getMinutes())}`],
            ['Droits', S.user.role === 'bureau' ? 'Modifier les membres, activités et présences de votre club' : 'Consultation, sans coordonnées personnelles']
          ].map(([k, v]) => `<div class="row"><span class="qty">${esc(k.slice(0, 4).toUpperCase())}</span><span class="row-main"><b>${esc(v)}</b><span>${esc(k)}</span></span></div>`).join('')
        };
      }
      const tabs = `<div class="seg" role="tablist" style="flex:1">${[['tokens', 'Jetons'], ['journal', 'Journal']].map(([k, l]) => `<button type="button" data-sectab="${k}" aria-pressed="${S.secTab === k}">${l}</button>`).join('')}</div>`;
      const tools = tabs + addBtn('token', 'Jeton');
      const mat = S.tokens.length ? `<div class="keys">${S.tokens.map(t => `<div class="obj key${t.actif !== 'oui' ? ' revoked' : ''}" data-id="${esc(t.id)}">${keySvg(roleColor[t.role] || '#fff', t.actif !== 'oui')}<span class="tag">${esc(t.libelle)}</span></div>`).join('')}</div>` : emptyMat('Chargement…', 'Lecture des jetons.');
      if (S.secTab === 'journal') {
        const list = S.journal.slice(0, 150).map(j => `<div class="journal-line"><time>${esc(j.horodatage)}</time><b>${esc(j.action)}</b> — ${esc(j.utilisateur)} ${j.details ? '· ' + esc(j.details) : ''}</div>`).join('');
        return { mat, tools, listTitle: 'Journal d\'audit', count: `${S.journal.length} entrées`, list, empty: 'Journal vide.' };
      }
      const active = S.tokens.filter(t => t.actif === 'oui').length;
      const list = S.tokens.map(t => `
        <div class="row" data-id="${esc(t.id)}">
          <span class="qty" style="${t.role === 'admin' ? 'background:#c99a2e' : ''}">${t.role.slice(0, 3).toUpperCase()}</span>
          <span class="row-main"><b>${esc(t.libelle)}</b><span>${t.clubId ? esc(clubName(t.clubId)) + ' · ' : ''}${t.expireLe ? 'expire le ' + esc(fmtDay(t.expireLe)) : 'sans expiration'} · ${t.dernierUsage ? 'vu ' + esc(t.dernierUsage) : 'jamais utilisé'}</span></span>
          ${t.actif === 'oui' ? `<button class="btn btn-sm btn-danger" data-revoke="${esc(t.id)}">Révoquer</button>` : '<span class="status-pill">révoqué</span>'}
        </div>`).join('');
      return { mat, tools, listTitle: 'Jetons d\'accès', count: `${active} actif${active > 1 ? 's' : ''}`, list, empty: 'Aucun jeton.' };
    }
  };

  /* -------------------------------------------------------------- Formulaires */
  const FORMS = {
    clubs: {
      title: 'Club', icon: 'i-wrench',
      fields: () => [
        ['sigle', 'Sigle', 'text', { req: 1, max: 24 }], ['nom', 'Nom complet', 'text', { req: 1, max: 80 }],
        ['responsable', 'Responsable', 'text', { max: 80 }], ['email', 'E-mail du club', 'email'],
        ['couleur', 'Couleur sur le bureau', 'color'], ['description', 'Description', 'textarea', { full: 1, max: 600 }]
      ]
    },
    membres: {
      title: 'Membre', icon: 'i-wrench',
      fields: () => [
        ['prenom', 'Prénom', 'text', { req: 1, max: 60 }], ['nom', 'Nom', 'text', { req: 1, max: 60 }],
        ['email', 'E-mail', 'email'], ['telephone', 'Téléphone', 'tel'],
        ['clubId', 'Club', 'select', { req: 1, options: editableClubs() }], ['promo', 'Promotion', 'text', { max: 20 }],
        ['fonction', 'Fonction', 'select', { options: (S.enums.fonction || []).map(v => [v, v]) }],
        ['statut', 'Statut', 'select', { options: (S.enums.statutMembre || []).map(v => [v, v]) }],
        ['cotisation', 'Cotisation réglée', 'select', { options: [['non', 'non'], ['oui', 'oui']] }],
        ['dateAdhesion', 'Adhésion', 'date']
      ]
    },
    activites: {
      title: 'Activité', icon: 'i-wrench',
      fields: () => [
        ['titre', 'Titre', 'text', { req: 1, full: 1, max: 120 }],
        ['clubId', 'Club', 'select', { req: 1, options: editableClubs() }],
        ['type', 'Type', 'select', { options: (S.enums.type || []).map(v => [v, v]) }],
        ['date', 'Date', 'date', { req: 1 }], ['lieu', 'Lieu', 'text', { max: 80 }],
        ['heureDebut', 'Début', 'time'], ['heureFin', 'Fin', 'time'],
        ['capacite', 'Capacité', 'number'], ['statut', 'Statut', 'select', { options: (S.enums.statutActivite || []).map(v => [v, v]) }],
        ['description', 'Description', 'textarea', { full: 1, max: 1000 }]
      ]
    },
    token: {
      title: 'Nouveau jeton', icon: 'i-lock',
      fields: () => [
        ['libelle', 'Libellé', 'text', { req: 1, full: 1, max: 60 }],
        ['role', 'Rôle', 'select', { options: [['bureau', 'Bureau de club'], ['lecteur', 'Lecture seule'], ['admin', 'Administrateur']] }],
        ['clubId', 'Club (bureau)', 'select', { options: [['', '—']].concat(S.clubs.map(c => [c.id, c.sigle])) }],
        ['expireLe', 'Expire le', 'date']
      ]
    }
  };

  function editableClubs() {
    return S.clubs.filter(c => canEdit(c.id)).map(c => [c.id, c.sigle]);
  }

  function fieldHtml([name, label, type, o = {}], rec, ro) {
    const v = rec[name] != null ? rec[name] : '';
    const common = `id="f-${name}" name="${name}" ${o.req ? 'required' : ''} ${ro ? 'disabled' : ''}`;
    let input;
    if (type === 'select') {
      const opts = (o.options || []).slice();
      if (v && !opts.some(op => op[0] === v)) opts.unshift([v, name === 'clubId' ? clubName(v) : v]);
      input = `<select ${common}>${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    } else if (type === 'textarea') {
      input = `<textarea ${common} maxlength="${o.max || 1000}">${esc(v)}</textarea>`;
    } else {
      input = `<input type="${type}" ${common} value="${esc(type === 'color' && !v ? '#3b3a8f' : v)}" ${o.max ? `maxlength="${o.max}"` : ''} ${type === 'number' ? 'min="0" step="1"' : ''}>`;
    }
    return `<div class="field${o.full ? ' full' : ''}"><label for="f-${name}">${label}${o.req ? ' *' : ''}</label>${input}</div>`;
  }

  function openForm(kind, rec) {
    const F = FORMS[kind];
    const isNew = !rec;
    rec = rec || defaults(kind);
    const club = kind === 'clubs' ? rec.id : rec.clubId;
    const ro = kind !== 'token' && !isNew && !canEdit(club);
    const canDelete = !isNew && !ro && (kind !== 'clubs' || S.user.role === 'admin');
    const form = $('#dlgForm');
    form.innerHTML = `
      <div class="dlg-head"><span class="num" style="width:46px;height:46px;font-size:20px">${icon(F.icon, 20)}</span>
        <div><div class="kicker">${isNew ? 'Création' : ro ? 'Consultation' : 'Modification'}</div><h3 class="title">${isNew ? F.title : esc(rec.sigle || rec.titre || ((rec.prenom || '') + ' ' + (rec.nom || '')))}</h3></div></div>
      <div class="dlg-body">${F.fields().map(f => fieldHtml(f, rec, ro)).join('')}
        ${kind === 'activites' && !isNew ? `<div class="field full"><label>Participation</label><div>${partsOf(rec.id).length} inscription(s) · ${partsOf(rec.id).filter(p => p.statut === 'présent').length} présent(s)</div></div>` : ''}
        ${kind === 'membres' && ro && S.user.role === 'lecteur' ? '<div class="field full demo-note">Coordonnées masquées pour les comptes en lecture seule.</div>' : ''}
      </div>
      <div class="dlg-foot">
        ${canDelete ? '<button type="button" class="btn btn-sm btn-danger" data-del>Supprimer</button>' : ''}
        <span class="grow"></span>
        <button type="button" class="btn btn-ghost btn-sm" data-close>${ro ? 'Fermer' : 'Annuler'}</button>
        ${ro ? '' : `<button type="submit" class="btn btn-sand btn-sm">${kind === 'token' ? 'Générer le jeton' : 'Enregistrer'}</button>`}
      </div>`;
    form.dataset.kind = kind;
    form.dataset.id = isNew ? '' : rec.id;
    $('#dlg').showModal();
    const first = form.querySelector('input:not([disabled]), select:not([disabled])');
    if (first) first.focus();
  }

  function defaults(kind) {
    const club = S.club !== 'all' ? S.club : (S.user.clubId || (S.clubs[0] || {}).id || '');
    if (kind === 'membres') return { clubId: club, fonction: 'Membre', statut: 'actif', cotisation: 'non', dateAdhesion: todayIso(), promo: '' };
    if (kind === 'activites') return { clubId: club, type: 'Atelier', statut: 'planifiée', date: todayIso(), heureDebut: '14:00', heureFin: '16:00' };
    if (kind === 'clubs') return { couleur: '#3b3a8f' };
    if (kind === 'token') return { role: 'bureau', clubId: S.club !== 'all' ? S.club : '' };
    return {};
  }

  async function submitForm(e) {
    e.preventDefault();
    const form = $('#dlgForm'), kind = form.dataset.kind, id = form.dataset.id;
    const payload = {};
    $$('[name]', form).forEach(el => { payload[el.name] = el.value.trim(); });
    if (id) payload.id = id;
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      if (kind === 'token') {
        const r = await run('tokens.create', payload);
        S.tokens.push(r.record);
        showSecret(r.token, r.record);
        loadAdmin();
        render();
        return;
      }
      const rec = await run(kind + '.save', payload);
      upsertLocal(kind, rec);
      $('#dlg').close();
      toast(id ? 'Modifications enregistrées.' : 'Ajouté au bureau.');
      if (kind === 'clubs') paintHeader();
      render();
      if (S.user.role === 'admin') loadAdmin();
    } catch (err) { /* toast déjà affiché */ } finally { btn.disabled = false; }
  }

  function showSecret(token, rec) {
    $('#dlgForm').innerHTML = `
      <div class="dlg-head"><span class="num" style="width:46px;height:46px">${icon('i-lock', 20)}</span><div><div class="kicker">Jeton créé · ${esc(rec.role)}</div><h3 class="title">${esc(rec.libelle)}</h3></div></div>
      <div class="dlg-body"><div class="secret-box">Copiez ce jeton maintenant et transmettez-le par un canal privé. <b>Il ne sera plus jamais affiché</b> : seule son empreinte est conservée.
        <code id="secretCode">${esc(token)}</code><button type="button" class="btn btn-sand btn-sm" data-copy>Copier le jeton</button></div></div>
      <div class="dlg-foot"><span class="grow"></span><button type="button" class="btn btn-sm" data-close>J'ai copié le jeton</button></div>`;
  }

  async function deleteCurrent(btn) {
    if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.textContent = 'Confirmer la suppression'; return; }
    const form = $('#dlgForm'), kind = form.dataset.kind, id = form.dataset.id;
    try {
      await run(kind + '.delete', { id });
      S[kind] = S[kind].filter(r => r.id !== id);
      if (kind === 'membres') S.participations = S.participations.filter(p => p.membreId !== id);
      if (kind === 'activites') S.participations = S.participations.filter(p => p.activiteId !== id);
      $('#dlg').close();
      toast('Supprimé.');
      if (kind === 'clubs') { if (S.club === id) S.club = 'all'; paintHeader(); }
      render();
    } catch (e) { /* toast déjà affiché */ }
  }

  /* -------------------------------------------------------------- Actions rapides */
  async function toggleCotisation(id, checked, el) {
    try { upsertLocal('membres', await run('membres.save', { id, cotisation: checked ? 'oui' : 'non' })); renderListOnly(); }
    catch (e) { el.checked = !checked; }
  }
  async function toggleDone(id, checked, el) {
    try { upsertLocal('activites', await run('activites.save', { id, statut: checked ? 'terminée' : 'planifiée' })); renderListOnly(); }
    catch (e) { el.checked = !checked; }
  }
  async function setPresence(membreId, statut) {
    const r = await run('presences.set', { activiteId: S.presAct, membreId, statut });
    S.participations = S.participations.filter(p => !(p.activiteId === S.presAct && p.membreId === membreId));
    if (!r.removed) S.participations.push(r);
    renderListOnly();
  }
  const CYCLE = { '': 'inscrit', inscrit: 'présent', 'présent': 'absent', absent: '' };

  /* -------------------------------------------------------------- Avatars */
  const AV = window.ClubLabAvatars;
  function paintAvatar() {
    if (!AV || !S.user) return;
    const src = AV.src(AV.getChoice(S.user));
    $('#whoAvImg').src = src;
    $('#avPreview').src = src;
  }
  function openAvatars() {
    if (!AV || !S.user) return;
    const cur = AV.getChoice(S.user);
    $('#avWho').textContent = S.user.libelle;
    $('#avGrid').innerHTML = AV.list.map((a, i) => `<button type="button" class="av-item" role="option" data-av="${a.id}" aria-selected="${a.id === cur}" style="--i:${i}"><span class="av-pic"><img src="${AV.src(a.id)}" alt=""></span>${esc(a.label)}</button>`).join('');
    paintAvatar();
    $('#menu').hidden = true;
    $('#avatarDlg').showModal();
    const sel = $('#avGrid [aria-selected="true"]'); if (sel) sel.focus();
  }
  function chooseAvatar(id) {
    AV.setChoice(S.user, id);
    $$('#avGrid .av-item').forEach(b => b.setAttribute('aria-selected', String(b.dataset.av === id)));
    paintAvatar();
    toast('Avatar mis à jour.');
    setTimeout(() => { if ($('#avatarDlg').open) $('#avatarDlg').close(); }, 450);
  }

  /* -------------------------------------------------------------- Thème clair / sombre */
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('clublab.theme', t); } catch (e) { /* stockage indisponible */ }
    const m = $('meta[name="theme-color"]'); if (m) m.content = t === 'dark' ? '#121027' : '#ecdcba';
  }
  const toggleTheme = () => setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');

  /* -------------------------------------------------------------- Recherche rapide (Ctrl+K) */
  const CK = { items: [], sel: 0 };
  const norm = t => String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function hlText(text, q) {
    const t = String(text == null ? '' : text).normalize('NFC');
    const i = q ? norm(t).indexOf(q) : -1;
    if (i < 0) return esc(t);
    return esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length));
  }

  function cmdkSources() {
    const out = [];
    S.clubs.forEach(c => {
      const v = visualOf(c);
      out.push({ group: 'Clubs', ico: v.logo ? `<img src="${IMG + v.logo}" alt="">` : esc(c.sigle.replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 3)), icoStyle: v.logo ? '' : `background:${esc(c.couleur)};color:#fff`,
        title: c.sigle, sub: `${c.nom}${c.responsable ? ' · ' + c.responsable : ''}`, run: () => { go(1); openForm('clubs', c); } });
    });
    S.membres.forEach(m => out.push({ group: 'Membres', ico: esc(initials(m)), title: `${m.prenom} ${m.nom}`,
      sub: `${clubName(m.clubId)} · ${m.fonction} · promo ${m.promo || '—'}`, run: () => { go(2); openForm('membres', m); } }));
    S.activites.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach(a => out.push({ group: 'Activités', ico: icon('i-cal'), icoStyle: `background:${esc(clubColor(a.clubId))};color:#fff`,
      title: a.titre, sub: `${fmtDay(a.date)} · ${clubName(a.clubId)} · ${a.type}${a.lieu ? ' · ' + a.lieu : ''}`, run: () => { go(3); openForm('activites', a); } }));
    STEPS.forEach((s, i) => out.push({ group: 'Aller à', ico: icon('i-right'), title: s.title, sub: `Étape ${i + 1} · ${s.kicker}`, run: () => go(i) }));
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    out.push({ group: 'Commandes', ico: icon(isDark ? 'i-sun' : 'i-moon'), title: isDark ? 'Passer en mode clair' : 'Passer en mode sombre', sub: 'Thème de l\'interface', keys: 'theme mode sombre clair dark nuit', run: toggleTheme });
    if (canCreateIn() && editableClubs().length) {
      out.push({ group: 'Commandes', ico: icon('i-users'), title: 'Ajouter un membre', sub: 'Nouvelle fiche membre', run: () => { go(2); openForm('membres', null); } });
      out.push({ group: 'Commandes', ico: icon('i-plus'), title: 'Planifier une activité', sub: 'Nouvel atelier, formation, compétition…', run: () => { go(3); openForm('activites', null); } });
    }
    out.push({ group: 'Commandes', ico: `<img src="assets/img/clublab-mark.png" alt="">`, title: 'Assistant ClubLab (IA)', sub: 'Poser une question, analyser une image', keys: 'assistant ia chatbot gemini aide question image', run: () => window.ClubLabAssistant && ClubLabAssistant.open() });
    out.push({ group: 'Commandes', ico: `<img src="${AV ? AV.src(AV.getChoice(S.user)) : ''}" alt="">`, title: 'Changer d\'avatar', sub: 'Choisir une illustration de profil', keys: 'avatar profil photo', run: openAvatars });
    out.push({ group: 'Commandes', ico: icon('i-excel'), title: 'Exporter en Excel', sub: 'Télécharger toutes les données (.xlsx)', keys: 'export excel xlsx telecharger fichier tableur', run: exportExcel });
    out.push({ group: 'Commandes', ico: icon('i-bolt'), title: 'Rafraîchir les données', sub: 'Recharger depuis le serveur', run: async () => { await boot(); toast('Données à jour.'); } });
    out.push({ group: 'Commandes', ico: icon('i-lock'), title: 'Se déconnecter', sub: 'Fermer la session', run: () => logout('Vous êtes déconnecté.') });
    return out;
  }

  function cmdkRender() {
    const raw = $('#cmdkInput').value.trim(), q = norm(raw);
    const all = cmdkSources();
    const items = q ? all.filter(it => norm(`${it.title} ${it.sub} ${it.keys || ''}`).includes(q)) : all.filter(it => it.group !== 'Membres' && it.group !== 'Activités');
    const groups = {};
    items.forEach(it => { (groups[it.group] = groups[it.group] || []).push(it); });
    CK.items = [];
    let html = '';
    Object.keys(groups).forEach(g => {
      const list = groups[g].sort((a, b) => norm(b.title).startsWith(q) - norm(a.title).startsWith(q)).slice(0, q ? 8 : 10);
      html += `<div class="cmdk-group">${esc(g)}</div>` + list.map(it => {
        const i = CK.items.push(it) - 1;
        return `<button type="button" class="cmdk-item" role="option" id="ck-${i}" data-ck="${i}" aria-selected="false"><span class="cmdk-ico"${it.icoStyle ? ` style="${it.icoStyle}"` : ''}>${it.ico}</span><span><b>${hlText(it.title, q)}</b><small>${hlText(it.sub, q)}</small></span></button>`;
      }).join('');
    });
    $('#cmdkList').innerHTML = html || `<div class="cmdk-empty">Aucun résultat pour « ${esc(raw)} ».</div>`;
    cmdkSelect(0);
  }

  function cmdkSelect(i) {
    if (!CK.items.length) { CK.sel = 0; $('#cmdkInput').removeAttribute('aria-activedescendant'); return; }
    CK.sel = (i + CK.items.length) % CK.items.length;
    $$('#cmdkList .cmdk-item').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.ck === CK.sel)));
    const el = $('#ck-' + CK.sel);
    if (el) { el.scrollIntoView({ block: 'nearest' }); $('#cmdkInput').setAttribute('aria-activedescendant', el.id); }
  }

  function cmdkToggle() {
    const d = $('#cmdk');
    if (d.open) { d.close(); return; }
    if (!S.user) return;
    if ($('#dlg').open) $('#dlg').close();
    $('#menu').hidden = true;
    $('#cmdkInput').value = '';
    cmdkRender();
    d.showModal();
    $('#cmdkInput').focus();
  }

  function cmdkRun(i) {
    const it = CK.items[i];
    if (!it) return;
    $('#cmdk').close();
    Promise.resolve(it.run()).catch(() => {});
  }

  /* -------------------------------------------------------------- Événements */
  function highlight(id, on) {
    if (!id) return;
    $$(`[data-id="${CSS.escape(id)}"]`).forEach(el => el.classList.toggle('hl', on));
  }

  function bind() {
    $('#loginForm').addEventListener('submit', e => { e.preventDefault(); doLogin($('#tokenInput').value); });
    $('#togglePw').addEventListener('click', () => { const i = $('#tokenInput'); i.type = i.type === 'password' ? 'text' : 'password'; });
    $('#demoBox').addEventListener('click', e => { const b = e.target.closest('[data-demo]'); if (b) { $('#tokenInput').value = b.dataset.demo; doLogin(b.dataset.demo); } });

    $('#clubSeg').addEventListener('click', e => {
      const b = e.target.closest('[data-club]'); if (!b) return;
      S.club = b.dataset.club;
      $$('#clubSeg button').forEach(x => x.setAttribute('aria-pressed', x === b));
      render();
    });

    $('#menuBtn').addEventListener('click', e => { e.stopPropagation(); const m = $('#menu'); m.hidden = !m.hidden; $('#menuBtn').setAttribute('aria-expanded', !m.hidden); });
    document.addEventListener('click', e => { if (!e.target.closest('.menu-wrap')) $('#menu').hidden = true; });
    $('#menu').addEventListener('click', async e => {
      const a = (e.target.closest('[data-act]') || {}).dataset; if (!a) return;
      $('#menu').hidden = true;
      if (a.act === 'logout') logout('Vous êtes déconnecté.');
      if (a.act === 'refresh') { await boot(); toast('Données à jour.'); }
      if (a.act === 'security') go(STEPS.findIndex(s => s.key === 'securite'));
      if (a.act === 'avatar') openAvatars();
    });

    $('#stepsTrack').addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) go(+b.dataset.step); });
    $('#stepsPrev').addEventListener('click', () => $('#stepsTrack').scrollBy({ left: -240, behavior: 'smooth' }));
    $('#stepsNext').addEventListener('click', () => $('#stepsTrack').scrollBy({ left: 240, behavior: 'smooth' }));
    $('#backBtn').addEventListener('click', () => go(S.step - 1));
    $('#exportBtn').addEventListener('click', exportExcel);
    $('#nextBtn').addEventListener('click', () => go(S.step + 1));
    window.addEventListener('hashchange', () => { const i = STEPS.findIndex(s => '#' + s.key === location.hash); if (i >= 0 && i !== S.step && S.user) go(i); });
    // Thème et recherche rapide
    document.addEventListener('click', e => { if (e.target.closest('[data-theme-toggle]')) toggleTheme(); });
    $('#quickBtn').addEventListener('click', cmdkToggle);
    if (window.ClubLabAssistant) {
      ClubLabAssistant.init({ api: API, toast, getUser: () => S.user });
      $('#aiTrigger').addEventListener('click', () => ClubLabAssistant.toggle());
    }
    $('#whoAv').addEventListener('click', openAvatars);
    $('#avGrid').addEventListener('click', e => { const b = e.target.closest('[data-av]'); if (b) chooseAvatar(b.dataset.av); });
    $('#avatarDlg').addEventListener('click', e => { if (e.target === $('#avatarDlg') || e.target.closest('[data-av-close]')) $('#avatarDlg').close(); });
    $('#cmdkInput').addEventListener('input', cmdkRender);
    $('#cmdkInput').addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); cmdkSelect(CK.sel + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); cmdkSelect(CK.sel - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); cmdkRun(CK.sel); }
    });
    $('#cmdkList').addEventListener('click', e => { const b = e.target.closest('[data-ck]'); if (b) cmdkRun(+b.dataset.ck); });
    $('#cmdkList').addEventListener('mousemove', e => { const b = e.target.closest('[data-ck]'); if (b && +b.dataset.ck !== CK.sel) cmdkSelect(+b.dataset.ck); });
    $('#cmdk').addEventListener('click', e => { if (e.target === $('#cmdk')) $('#cmdk').close(); });
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); cmdkToggle(); return; }
      if (e.key === '/' && S.user && !$('#cmdk').open && !$('#dlg').open && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); cmdkToggle(); }
    });

    document.addEventListener('keydown', e => {
      if (!S.user || $('#dlg').open || $('#cmdk').open || $('#avatarDlg').open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key === 'ArrowRight') go(S.step + 1);
      if (e.key === 'ArrowLeft' && S.step > 0) go(S.step - 1);
    });

    const setZoom = z => { S.zoom = Math.min(1.6, Math.max(0.6, Math.round(z * 10) / 10)); $('#mat').style.setProperty('--z', S.zoom); };
    $('#zoomIn').addEventListener('click', () => setZoom(S.zoom + 0.1));
    $('#zoomOut').addEventListener('click', () => setZoom(S.zoom - 0.1));
    $('#tagsBtn').addEventListener('click', () => { S.tags = !S.tags; $('#mat').classList.toggle('no-tags', !S.tags); $('#tagsBtn').setAttribute('aria-pressed', S.tags); });

    // Clics sur le tapis et la liste (délégation)
    const onOpen = e => {
      const goto = e.target.closest('[data-goto]');
      if (goto) { go(STEPS.findIndex(s => s.key === goto.dataset.goto)); return; }
      const seat = e.target.closest('[data-seat]');
      if (seat) {
        const id = seat.dataset.seat;
        const cur = (partsOf(S.presAct).find(p => p.membreId === id) || {}).statut || '';
        setPresence(id, CYCLE[cur]).catch(() => {});
        return;
      }
      const o = e.target.closest('[data-open]');
      if (o) {
        const kind = o.dataset.open;
        openForm(kind, S[kind].find(r => r.id === o.dataset.rid));
      }
    };
    $('#matInner').addEventListener('click', onOpen);
    $('#pList').addEventListener('click', async e => {
      const rv = e.target.closest('[data-revoke]');
      if (rv) {
        if (!rv.dataset.armed) { rv.dataset.armed = '1'; rv.textContent = 'Confirmer'; return; }
        try { await run('tokens.revoke', { id: rv.dataset.revoke }); toast('Jeton révoqué.'); await loadAdmin(); render(); } catch (err) { /* déjà signalé */ }
        return;
      }
      onOpen(e);
    });
    $('#pList').addEventListener('change', e => {
      const el = e.target;
      if (el.dataset.cotis) toggleCotisation(el.dataset.cotis, el.checked, el);
      if (el.dataset.done) toggleDone(el.dataset.done, el.checked, el);
      if (el.dataset.pres) setPresence(el.dataset.pres, el.checked ? 'présent' : 'absent').catch(() => { el.checked = !el.checked; });
    });
    ['#pList', '#matInner'].forEach(sel => {
      $(sel).addEventListener('mouseover', e => { const r = e.target.closest('[data-id]'); if (r) highlight(r.dataset.id, true); });
      $(sel).addEventListener('mouseout', e => { const r = e.target.closest('[data-id]'); if (r) highlight(r.dataset.id, false); });
    });

    // Outils du panneau
    $('#pTools').addEventListener('input', e => { if (e.target.type === 'search') { S.q = e.target.value; renderListOnly(); } });
    $('#pTools').addEventListener('change', e => { if (e.target.id === 'presSelect') { S.presAct = e.target.value; render(); } });
    $('#pTools').addEventListener('click', e => {
      const n = e.target.closest('[data-new]');
      if (n) {
        if (n.dataset.new !== 'clubs' && n.dataset.new !== 'token' && !editableClubs().length) { toast('Aucun club modifiable avec ce jeton.', true); return; }
        openForm(n.dataset.new, null);
      }
      const t = e.target.closest('[data-sectab]');
      if (t) { S.secTab = t.dataset.sectab; if (S.secTab === 'journal') loadAdmin(); render(); }
    });

    // Dialogue
    $('#dlgForm').addEventListener('submit', submitForm);
    $('#dlgForm').addEventListener('click', e => {
      if (e.target.closest('[data-close]')) $('#dlg').close();
      const d = e.target.closest('[data-del]'); if (d) deleteCurrent(d);
      if (e.target.closest('[data-copy]')) {
        const code = $('#secretCode').textContent;
        navigator.clipboard.writeText(code).then(() => toast('Jeton copié.'), () => {
          const r = document.createRange(); r.selectNodeContents($('#secretCode'));
          const s = getSelection(); s.removeAllRanges(); s.addRange(r);
          toast('Copie bloquée : le jeton est sélectionné, utilisez Ctrl+C.', true);
        });
      }
    });

    $('#ruler').innerHTML = '<i></i>'.repeat(41);
    if (window.ClubLabDesk) ClubLabDesk.mount($('.mat-wrap'));
  }

  bind();
  if (API.hasSession()) boot(); else showLogin();
}
