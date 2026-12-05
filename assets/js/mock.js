/**
 * Backend simulé (mode démonstration, quand API_URL est vide).
 * Reproduit les règles du vrai backend : jetons, rôles, validation, présences.
 * Données fictives, conservées dans le localStorage de ce navigateur uniquement.
 */
(function () {
  const KEY = 'clublab.demo.v2';
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const nowStr = () => { const d = new Date(); return `${iso(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const uid = p => p + '-' + Math.random().toString(36).slice(2, 12).toUpperCase();

  const ENUMS = {
    role: ['admin', 'bureau', 'lecteur'],
    fonction: ['Président', 'Vice-président', 'Secrétaire général', 'Trésorier', 'Responsable formation', 'Responsable communication', 'Membre'],
    statutMembre: ['actif', 'inactif', 'alumni'],
    ouiNon: ['oui', 'non'],
    type: ['Atelier', 'Formation', 'Compétition', 'Conférence', 'Hackathon', 'Sortie', 'Réunion'],
    statutActivite: ['planifiée', 'en cours', 'terminée', 'annulée'],
    presence: ['inscrit', 'présent', 'absent']
  };

  const DEMO_TOKENS = [
    { id: 'TOK-DEMO-ADM', libelle: 'Administration (démo)', token: 'EPT-DEMO-ADMIN-2026', role: 'admin', clubId: '' },
    { id: 'TOK-DEMO-ROB', libelle: 'Bureau Robo-C\'EPT (démo)', token: 'EPT-DEMO-ROBO-2026', role: 'bureau', clubId: 'CLB-ROBO' },
    { id: 'TOK-DEMO-LEC', libelle: 'Lecture seule (démo)', token: 'EPT-DEMO-LECTURE-2026', role: 'lecteur', clubId: '' }
  ];

  function seed() {
    const clubs = [
      { id: 'CLB-ROBO', nom: 'Club de robotique', sigle: 'Robo-C\'EPT', description: 'Robots mobiles, Arduino, ESP32 et compétitions nationales.', couleur: '#3B3A8F', responsable: 'Yasmine Ben Ali', email: 'robo@exemple.tn', creeLe: addDays(-400) },
      { id: 'CLB-DATA', nom: 'Club data science', sigle: 'Data-C\'EPT', description: 'Data science, apprentissage automatique et datathons.', couleur: '#B5832E', responsable: 'Rania Gharbi', email: 'data@exemple.tn', creeLe: addDays(-380) },
      { id: 'CLB-ACM', nom: 'ACM EPT Student Chapter', sigle: 'ACM EPT', description: 'Programmation compétitive, préparation ICPC et ateliers algorithmiques.', couleur: '#0085CA', responsable: 'Mehdi Jaziri', email: '', creeLe: addDays(-360) },
      { id: 'CLB-IEEE', nom: 'IEEE EPT Student Branch', sigle: 'IEEE EPT', description: 'Électronique, télécoms, conférences techniques et IEEEXtreme.', couleur: '#00629B', responsable: 'Lina Kammoun', email: '', creeLe: addDays(-340) },
      { id: 'CLB-PMI', nom: 'PMI EPT Student Club', sigle: 'PMI EPT', description: 'Gestion de projet, méthodes agiles et certifications.', couleur: '#7A5C9E', responsable: 'Skander Ouni', email: '', creeLe: addDays(-300) },
      { id: 'CLB-DESS', nom: 'Club dessin', sigle: 'Dessin', description: 'Croquis, carnet de voyage, illustration et expositions à l’école.', couleur: '#2F7D73', responsable: 'Salma Ayari', email: '', creeLe: addDays(-250) }
    ];
    const people = [
      ['Yasmine', 'Ben Ali', 'CLB-ROBO', 'Président'], ['Omar', 'Trabelsi', 'CLB-ROBO', 'Trésorier'], ['Aziz', 'Khelifi', 'CLB-ROBO', 'Responsable formation'],
      ['Ines', 'Haddad', 'CLB-ROBO', 'Membre'], ['Firas', 'Mejri', 'CLB-ROBO', 'Membre'], ['Nour', 'Sassi', 'CLB-ROBO', 'Membre'], ['Hamza', 'Bouzid', 'CLB-ROBO', 'Membre'], ['Eya', 'Chaabane', 'CLB-ROBO', 'Membre'],
      ['Rania', 'Gharbi', 'CLB-DATA', 'Président'], ['Karim', 'Mansour', 'CLB-DATA', 'Vice-président'], ['Malek', 'Riahi', 'CLB-DATA', 'Membre'], ['Sarra', 'Hamdi', 'CLB-DATA', 'Membre'], ['Youssef', 'Ferchichi', 'CLB-DATA', 'Membre'], ['Amira', 'Dridi', 'CLB-DATA', 'Responsable communication'],
      ['Mehdi', 'Jaziri', 'CLB-ACM', 'Président'], ['Rim', 'Belhadj', 'CLB-ACM', 'Responsable formation'], ['Ayoub', 'Saidi', 'CLB-ACM', 'Membre'], ['Meriem', 'Lahmar', 'CLB-ACM', 'Membre'],
      ['Lina', 'Kammoun', 'CLB-IEEE', 'Président'], ['Bilel', 'Nasri', 'CLB-IEEE', 'Trésorier'], ['Oumayma', 'Jlassi', 'CLB-IEEE', 'Membre'], ['Seif', 'Hammami', 'CLB-IEEE', 'Membre'],
      ['Skander', 'Ouni', 'CLB-PMI', 'Président'], ['Asma', 'Kefi', 'CLB-PMI', 'Secrétaire général'], ['Moez', 'Gabsi', 'CLB-PMI', 'Membre'],
      ['Salma', 'Ayari', 'CLB-DESS', 'Président'], ['Adam', 'Zouari', 'CLB-DESS', 'Trésorier'], ['Chiraz', 'Mrad', 'CLB-DESS', 'Membre'], ['Wassim', 'Tlili', 'CLB-DESS', 'Membre']
    ];
    const membres = people.map((p, i) => ({
      id: 'MBR-D' + pad(i + 1), prenom: p[0], nom: p[1], email: `${p[0]}.${p[1]}`.toLowerCase().replace(/[^a-z.]/g, '') + '@exemple.tn',
      telephone: '+216 2' + (1000000 + i * 7919).toString().slice(0, 7), promo: ['2027', '2028', '2029'][i % 3], clubId: p[2], fonction: p[3],
      statut: i % 9 === 8 ? 'inactif' : 'actif', cotisation: i % 3 === 2 ? 'non' : 'oui', dateAdhesion: addDays(-300 + i * 9)
    }));
    const acts = [
      ['CLB-ROBO', 'Atelier montage rover 4 roues', 'Atelier', -12, '14:00', '17:00', 'FabLab EPT', 'terminée', 20],
      ['CLB-ROBO', 'Initiation ESP32 et capteurs', 'Formation', 3, '15:00', '18:00', 'Salle TP électronique', 'planifiée', 24],
      ['CLB-ROBO', 'Sélection équipe — compétition nationale', 'Compétition', 18, '09:00', '13:00', 'Amphi B', 'planifiée', 16],
      ['CLB-DATA', 'Datathon de rentrée', 'Hackathon', -20, '09:00', '19:00', 'Bibliothèque', 'terminée', 40],
      ['CLB-DATA', 'Formation pandas & visualisation', 'Formation', 5, '14:00', '16:30', 'Salle info 2', 'planifiée', 30],
      ['CLB-DATA', 'Conférence : IA et industrie', 'Conférence', 26, '10:00', '12:00', 'Amphi A', 'planifiée', 120],
      ['CLB-ACM', 'Contest d’entraînement ICPC', 'Compétition', 2, '09:00', '14:00', 'Salle info 1', 'planifiée', 45],
      ['CLB-ACM', 'Atelier graphes et programmation dynamique', 'Formation', -6, '14:00', '17:00', 'Salle info 2', 'terminée', 30],
      ['CLB-IEEE', 'IEEEXtreme — nuit de programmation', 'Hackathon', 15, '18:00', '23:59', 'Bibliothèque', 'planifiée', 60],
      ['CLB-IEEE', 'Conférence : antennes 5G', 'Conférence', -9, '10:00', '12:00', 'Amphi A', 'terminée', 100],
      ['CLB-PMI', 'Atelier Scrum et Kanban', 'Atelier', 9, '14:00', '17:00', 'Salle des clubs', 'planifiée', 25],
      ['CLB-PMI', 'Réunion de bureau', 'Réunion', -3, '12:30', '13:30', 'Salle des clubs', 'terminée', 8],
      ['CLB-DESS', 'Croquis en plein air au campus', 'Sortie', 1, '15:00', '17:30', 'Jardin de l’école', 'planifiée', 20],
      ['CLB-DESS', 'Exposition des carnets', 'Atelier', 12, '16:00', '18:00', 'Hall principal', 'planifiée', 80]
    ];
    const activites = acts.map((a, i) => ({ id: 'ACT-D' + pad(i + 1), clubId: a[0], titre: a[1], type: a[2], date: addDays(a[3]), heureDebut: a[4], heureFin: a[5], lieu: a[6], description: '', statut: a[7], capacite: String(a[8]) }));
    const participations = [];
    activites.forEach(a => {
      membres.filter(m => m.clubId === a.clubId).forEach((m, j) => {
        if (a.statut === 'terminée') participations.push({ id: uid('PRT'), activiteId: a.id, membreId: m.id, statut: j % 4 === 3 ? 'absent' : 'présent', majLe: a.date + ' 18:00' });
        else if (j % 2 === 0) participations.push({ id: uid('PRT'), activiteId: a.id, membreId: m.id, statut: 'inscrit', majLe: nowStr() });
      });
    });
    const tokens = DEMO_TOKENS.map(t => ({ id: t.id, libelle: t.libelle, role: t.role, clubId: t.clubId, expireLe: '', actif: 'oui', creeLe: addDays(-30) + ' 09:00', dernierUsage: '', secret: t.token }));
    return { clubs, membres, activites, participations, tokens, journal: [], fails: 0 };
  }

  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
  if (!db || !db.clubs) db = seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* mémoire seulement */ } };

  const err = (code, message) => { const e = new Error(message); e.code = code; throw e; };
  const canEdit = (u, clubId) => u.role === 'admin' || (u.role === 'bureau' && u.club === clubId);
  const assertEdit = (u, clubId) => { if (!canEdit(u, clubId)) err('INTERDIT', 'Vous n\'avez pas les droits sur ce club.'); };
  const log = (u, action, cible, details) => { db.journal.push({ horodatage: nowStr(), utilisateur: u.lib, role: u.role, action, cible, details: details || '' }); db.journal = db.journal.slice(-300); };
  const pub = u => ({ libelle: u.lib, role: u.role, clubId: u.club || '', expire: u.exp });
  const strip = t => { const c = Object.assign({}, t); delete c.secret; return c; };

  const REQUIRED = { clubs: ['nom', 'sigle'], membres: ['prenom', 'nom', 'clubId'], activites: ['clubId', 'titre', 'date'] };
  const TABLE = { clubs: 'clubs', membres: 'membres', activites: 'activites' };
  const PREFIX = { clubs: 'CLB', membres: 'MBR', activites: 'ACT' };

  function save_(kind, p, u) {
    const list = db[TABLE[kind]];
    const prev = p.id ? list.find(r => r.id === p.id) : null;
    if (p.id && !prev) err('INTROUVABLE', 'Enregistrement introuvable.');
    if (kind === 'clubs' && !prev && u.role !== 'admin') err('INTERDIT', 'Seul un administrateur crée un club.');
    if (prev) assertEdit(u, kind === 'clubs' ? prev.id : prev.clubId);
    const rec = Object.assign({}, prev || {}, p);
    Object.keys(rec).forEach(k => { rec[k] = rec[k] == null ? '' : String(rec[k]).trim(); });
    REQUIRED[kind].forEach(f => { if (!rec[f]) err('VALIDATION', 'Champ obligatoire : ' + f + '.'); });
    if (rec.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rec.email)) err('VALIDATION', 'Adresse e-mail invalide.');
    if (kind === 'activites' && rec.heureDebut && rec.heureFin && rec.heureFin < rec.heureDebut) err('VALIDATION', 'L\'heure de fin précède l\'heure de début.');
    if (kind !== 'clubs') { if (!db.clubs.some(c => c.id === rec.clubId)) err('VALIDATION', 'Club inconnu.'); assertEdit(u, rec.clubId); }
    if (kind === 'membres') { rec.fonction = rec.fonction || 'Membre'; rec.statut = rec.statut || 'actif'; rec.cotisation = rec.cotisation || 'non'; }
    if (kind === 'activites') { rec.statut = rec.statut || 'planifiée'; rec.type = rec.type || 'Atelier'; }
    if (kind === 'clubs') { rec.couleur = /^#[0-9a-f]{6}$/i.test(rec.couleur) ? rec.couleur : '#3B3A8F'; rec.creeLe = prev ? prev.creeLe : addDays(0); }
    rec.id = prev ? prev.id : uid(PREFIX[kind]);
    if (prev) Object.assign(prev, rec); else list.push(rec);
    log(u, kind + (prev ? '.modification' : '.creation'), rec.id, rec.sigle || rec.titre || (rec.prenom + ' ' + rec.nom));
    return rec;
  }

  const routes = {
    'auth.login'(p, req) {
      if (db.fails >= 5) err('VERROU', 'Trop de tentatives. Réessayez dans 15 minutes (démo : videz le stockage du site).');
      const t = String(p.accessToken || '').trim().toUpperCase();
      const row = db.tokens.find(k => k.secret === t || (k.secret && k.secret === t));
      if (!row || row.actif !== 'oui' || (row.expireLe && row.expireLe < addDays(0))) {
        db.fails++; save();
        err('JETON', 'Jeton d\'accès invalide, expiré ou révoqué.');
      }
      db.fails = 0;
      row.dernierUsage = nowStr();
      const u = { tid: row.id, lib: row.libelle, role: row.role, club: row.clubId, exp: Date.now() + 8 * 3600e3 };
      log(u, 'auth.connexion', row.id, '');
      return { session: 'demo.' + btoa(unescape(encodeURIComponent(JSON.stringify(u)))), user: pub(u) };
    },
    'auth.me': (p, u) => ({ user: pub(u) }),
    'data.bootstrap': (p, u) => ({
      user: pub(u), clubs: db.clubs,
      membres: u.role === 'lecteur' ? db.membres.map(m => Object.assign({}, m, { email: '', telephone: '' })) : db.membres,
      activites: db.activites, participations: db.participations, enums: ENUMS
    }),
    'clubs.save': (p, u) => save_('clubs', p, u),
    'membres.save': (p, u) => save_('membres', p, u),
    'activites.save': (p, u) => save_('activites', p, u),
    'clubs.delete'(p, u) {
      if (u.role !== 'admin') err('INTERDIT', 'Seul un administrateur supprime un club.');
      if (db.membres.some(m => m.clubId === p.id) || db.activites.some(a => a.clubId === p.id)) err('VALIDATION', 'Le club contient encore des membres ou des activités.');
      db.clubs = db.clubs.filter(c => c.id !== p.id); log(u, 'clubs.suppression', p.id); return { id: p.id };
    },
    'membres.delete'(p, u) {
      const m = db.membres.find(r => r.id === p.id); if (!m) err('INTROUVABLE', 'Membre introuvable.');
      assertEdit(u, m.clubId);
      db.participations = db.participations.filter(r => r.membreId !== p.id);
      db.membres = db.membres.filter(r => r.id !== p.id); log(u, 'membres.suppression', p.id, m.prenom + ' ' + m.nom); return { id: p.id };
    },
    'activites.delete'(p, u) {
      const a = db.activites.find(r => r.id === p.id); if (!a) err('INTROUVABLE', 'Activité introuvable.');
      assertEdit(u, a.clubId);
      db.participations = db.participations.filter(r => r.activiteId !== p.id);
      db.activites = db.activites.filter(r => r.id !== p.id); log(u, 'activites.suppression', p.id, a.titre); return { id: p.id };
    },
    'presences.set'(p, u) {
      const a = db.activites.find(r => r.id === p.activiteId), m = db.membres.find(r => r.id === p.membreId);
      if (!a || !m) err('INTROUVABLE', 'Activité ou membre introuvable.');
      assertEdit(u, a.clubId);
      const ex = db.participations.find(r => r.activiteId === a.id && r.membreId === m.id);
      if (!p.statut) { db.participations = db.participations.filter(r => r !== ex); log(u, 'presences.retrait', a.id, m.prenom + ' ' + m.nom); return { removed: true }; }
      if (ENUMS.presence.indexOf(p.statut) < 0) err('VALIDATION', 'Statut de présence invalide.');
      const rec = ex || { id: uid('PRT'), activiteId: a.id, membreId: m.id };
      rec.statut = p.statut; rec.majLe = nowStr();
      if (!ex) db.participations.push(rec);
      log(u, 'presences.' + p.statut, a.id, m.prenom + ' ' + m.nom);
      return rec;
    },
    'journal.list': () => db.journal.slice().reverse(),
    'tokens.list': () => db.tokens.map(strip),
    'tokens.create'(p, u) {
      if (ENUMS.role.indexOf(p.role) < 0) err('VALIDATION', 'Rôle invalide.');
      if (p.role === 'bureau' && !p.clubId) err('VALIDATION', 'Un jeton « bureau » doit viser un club.');
      const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
      const raw = crypto.getRandomValues(new Uint8Array(24));
      const token = 'EPT-' + Array.from(raw, b => A[b % A.length]).join('').match(/.{6}/g).join('-');
      const rec = { id: uid('TOK'), libelle: String(p.libelle || 'Sans nom').slice(0, 60), role: p.role, clubId: p.role === 'admin' ? '' : (p.clubId || ''), expireLe: p.expireLe || '', actif: 'oui', creeLe: nowStr(), dernierUsage: '', secret: token };
      db.tokens.push(rec); log(u, 'tokens.creation', rec.id, rec.libelle + ' (' + rec.role + ')');
      return { token, record: strip(rec) };
    },
    'tokens.revoke'(p, u) {
      if (p.id === u.tid) err('VALIDATION', 'Vous ne pouvez pas révoquer le jeton de votre propre session.');
      const t = db.tokens.find(k => k.id === p.id); if (t) t.actif = 'non';
      log(u, 'tokens.revocation', p.id); return { id: p.id };
    },
    // Assistant simulé : en démo, aucune clé Gemini n'est utilisée.
    'assistant.chat'(p) {
      const msgs = Array.isArray(p.messages) ? p.messages : [];
      const last = msgs[msgs.length - 1] || {};
      const q = String(last.text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const nImg = (last.images || []).length;
      const upcoming = db.activites.filter(a => a.date >= iso(new Date()) && a.statut !== 'annulée').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
      const sig = id => (db.clubs.find(c => c.id === id) || {}).sigle || id;
      let text;
      if (nImg) text = `J'ai bien reçu **${nImg} image${nImg > 1 ? 's' : ''}**. Avec l'API configurée, Gemini la décrirait et proposerait les champs à saisir (titre, type, date, lieu, noms…).`;
      else if (/presen|absent|siege/.test(q)) text = '### Marquer les présences\n- Ouvrez l\'étape **5 · Présences**\n- Choisissez l\'activité dans la liste déroulante\n- Cliquez un siège : non inscrit → inscrit → **présent** → absent\n- Ou cochez la case « présent » dans la liste de droite';
      else if (/cotis|paye/.test(q)) text = 'À l\'étape **3 · Membres**, la case à cocher devant chaque nom indique la **cotisation réglée**. Cochez-la quand le membre a payé.';
      else if (/club/.test(q) && /cre|ajout|nouveau/.test(q)) text = 'Seul un **administrateur** peut créer un club : étape **2 · Clubs** → bouton **Nouveau club**, puis renseignez sigle, nom, responsable et couleur.';
      else if (/activ|semaine|prochain|evenement/.test(q)) text = '### Prochaines activités\n' + (upcoming.map(a => `- **${a.titre}** — ${sig(a.clubId)}, le ${a.date} à ${a.heureDebut}`).join('\n') || '- aucune activité planifiée');
      else if (/jeton|token|acces/.test(q)) text = 'Les jetons se gèrent à l\'étape **6 · Sécurité** (administrateurs) : bouton **Jeton**, choisissez le rôle et le club. Le jeton n\'est affiché **qu\'une seule fois** : transmettez-le par un canal privé.';
      else text = `Je connais ClubLab : ${db.clubs.length} clubs, ${db.membres.length} membres et ${db.activites.length} activités dans cette démo. Demandez-moi par exemple comment marquer les présences, gérer les cotisations ou quelles sont les prochaines activités.`;
      return { text: text + '\n\n*Mode démonstration : réponses simulées. Une fois l\'API configurée, c\'est Gemini qui répond.*', model: 'démo' };
    }
  };
  const ADMIN_ONLY = ['journal.list', 'tokens.list', 'tokens.create', 'tokens.revoke'];

  function verify(session) {
    if (!session || session.indexOf('demo.') !== 0) err('SESSION', 'Session absente.');
    let u; try { u = JSON.parse(decodeURIComponent(escape(atob(session.slice(5))))); } catch (e) { err('SESSION', 'Session invalide.'); }
    if (Date.now() > u.exp) err('SESSION', 'Session expirée, reconnectez-vous.');
    const t = db.tokens.find(k => k.id === u.tid);
    if (!t || t.actif !== 'oui') err('SESSION', 'Accès révoqué.');
    return u;
  }

  window.ClubLabMock = {
    handle(req) {
      try {
        const fn = routes[req.action];
        if (!fn) err('ACTION', 'Action inconnue.');
        let data;
        if (req.action === 'auth.login') data = fn(req.payload || {}, req);
        else {
          const u = verify(req.session);
          if (ADMIN_ONLY.indexOf(req.action) >= 0 && u.role !== 'admin') err('INTERDIT', 'Réservé aux administrateurs.');
          data = fn(req.payload || {}, u);
        }
        save();
        return { ok: true, data: JSON.parse(JSON.stringify(data)) };
      } catch (e) {
        return { ok: false, error: e.code || 'ERREUR', message: e.code ? e.message : 'Erreur interne (démo).' };
      }
    },
    reset() { db = seed(); save(); }
  };
})();
