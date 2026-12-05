/**
 * ============================================================================
 *  EPT ClubLab — API Google Apps Script
 *  Gestion des clubs, membres, activités et présences de l'École Polytechnique
 *  de Tunisie. Base de données : le Google Sheet auquel ce script est lié.
 *
 *  Sécurité
 *  --------
 *  1. Jetons d'accès : seuls leurs empreintes SHA-256 (+ "poivre" secret) sont
 *     stockées dans la feuille « Tokens ». Le jeton en clair n'est affiché
 *     qu'une seule fois, à la création.
 *  2. Sessions : après connexion, le serveur délivre une session signée
 *     HMAC-SHA256 (clé secrète dans les Propriétés du script), valable 8 h.
 *  3. Révocation : chaque requête vérifie que le jeton d'origine est toujours
 *     actif (cache de 60 s).
 *  4. Rôles : admin (tout), bureau (son club), lecteur (lecture seule, sans
 *     coordonnées personnelles).
 *  5. Anti-force brute : verrouillage global après trop d'échecs.
 *  6. Écritures sérialisées (LockService) et neutralisation des formules
 *     (injection CSV/Sheets).
 * ============================================================================
 */

const VERSION = '1.0.0';

const CFG = {
  SESSION_TTL_H: 8,          // durée de vie d'une session
  REVOCATION_CACHE_S: 60,    // délai max de prise en compte d'une révocation
  MAX_FAILS_CLIENT: 5,       // échecs tolérés par navigateur…
  MAX_FAILS_GLOBAL: 40,      // …et au total
  LOCK_WINDOW_S: 900,        // fenêtre / durée du verrouillage (15 min)
  JOURNAL_LIMIT: 300
};

const SCHEMA = {
  Clubs:          ['id', 'nom', 'sigle', 'description', 'couleur', 'responsable', 'email', 'creeLe'],
  Membres:        ['id', 'prenom', 'nom', 'email', 'telephone', 'promo', 'clubId', 'fonction', 'statut', 'cotisation', 'dateAdhesion'],
  Activites:      ['id', 'clubId', 'titre', 'type', 'date', 'heureDebut', 'heureFin', 'lieu', 'description', 'statut', 'capacite'],
  Participations: ['id', 'activiteId', 'membreId', 'statut', 'majLe'],
  Tokens:         ['id', 'libelle', 'hash', 'role', 'clubId', 'expireLe', 'actif', 'creeLe', 'dernierUsage'],
  Journal:        ['horodatage', 'utilisateur', 'role', 'action', 'cible', 'details']
};

const ENUMS = {
  role: ['admin', 'bureau', 'lecteur'],
  fonction: ['Président', 'Vice-président', 'Secrétaire général', 'Trésorier', 'Responsable formation', 'Responsable communication', 'Membre'],
  statutMembre: ['actif', 'inactif', 'alumni'],
  ouiNon: ['oui', 'non'],
  type: ['Atelier', 'Formation', 'Compétition', 'Conférence', 'Hackathon', 'Sortie', 'Réunion'],
  statutActivite: ['planifiée', 'en cours', 'terminée', 'annulée'],
  presence: ['inscrit', 'présent', 'absent']
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Règles de validation par table : req, max, enum, re, email, num. */
const RULES = {
  Clubs: {
    nom: { req: 1, max: 80 }, sigle: { req: 1, max: 24 }, description: { max: 600 },
    couleur: { re: /^#[0-9a-fA-F]{6}$/, def: '#3B3A8F' }, responsable: { max: 80 }, email: { email: 1 }
  },
  Membres: {
    prenom: { req: 1, max: 60 }, nom: { req: 1, max: 60 }, email: { email: 1 },
    telephone: { re: /^[+\d][\d\s.-]{5,19}$/ }, promo: { max: 20 }, clubId: { req: 1, max: 40 },
    fonction: { enum: ENUMS.fonction, def: 'Membre' }, statut: { enum: ENUMS.statutMembre, def: 'actif' },
    cotisation: { enum: ENUMS.ouiNon, def: 'non' }, dateAdhesion: { re: DATE_RE }
  },
  Activites: {
    clubId: { req: 1, max: 40 }, titre: { req: 1, max: 120 }, type: { enum: ENUMS.type, def: 'Atelier' },
    date: { req: 1, re: DATE_RE }, heureDebut: { re: TIME_RE }, heureFin: { re: TIME_RE },
    lieu: { max: 80 }, description: { max: 1000 }, statut: { enum: ENUMS.statutActivite, def: 'planifiée' },
    capacite: { num: 1 }
  }
};

/* ============================================================================
 *  Points d'entrée HTTP
 * ========================================================================== */

function doGet() {
  return json_({ ok: true, service: 'EPT ClubLab API', version: VERSION });
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = { ok: true, data: route_(req) };
  } catch (err) {
    out = { ok: false, error: err.code || 'ERREUR', message: err.code ? err.message : 'Erreur interne du serveur.' };
    if (!err.code) console.error(err && err.stack || err);
  }
  return json_(out);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fail_(code, message) {
  const e = new Error(message);
  e.code = code;
  throw e;
}

/* ============================================================================
 *  Routage et contrôle d'accès
 * ========================================================================== */

const ROUTES = {
  'auth.login':       { pub: true, fn: login_ },
  'auth.me':          { fn: (p, u) => ({ user: publicUser_(u) }) },
  'data.bootstrap':   { fn: bootstrap_ },
  'clubs.save':       { fn: (p, u) => saveRecord_('Clubs', p, u) },
  'clubs.delete':     { fn: deleteClub_ },
  'membres.save':     { fn: (p, u) => saveRecord_('Membres', p, u) },
  'membres.delete':   { fn: deleteMembre_ },
  'activites.save':   { fn: (p, u) => saveRecord_('Activites', p, u) },
  'activites.delete': { fn: deleteActivite_ },
  'presences.set':    { fn: setPresence_ },
  'journal.list':     { admin: true, fn: listJournal_ },
  'tokens.list':      { admin: true, fn: listTokens_ },
  'tokens.create':    { admin: true, fn: createTokenApi_ },
  'tokens.revoke':    { admin: true, fn: revokeToken_ }
};

function route_(req) {
  const r = ROUTES[req.action];
  if (!r) fail_('ACTION', 'Action inconnue.');
  const payload = req.payload && typeof req.payload === 'object' ? req.payload : {};
  if (r.pub) return r.fn(payload, req);
  const user = verifySession_(req.session);
  if (r.admin && user.role !== 'admin') fail_('INTERDIT', 'Réservé aux administrateurs.');
  return r.fn(payload, user);
}

function canEditClub_(u, clubId) {
  return u.role === 'admin' || (u.role === 'bureau' && !!clubId && u.club === clubId);
}

function assertEdit_(u, clubId) {
  if (!canEditClub_(u, clubId)) fail_('INTERDIT', 'Vous n\'avez pas les droits sur ce club.');
}

function publicUser_(u) {
  return { libelle: u.lib, role: u.role, clubId: u.club || '', expire: u.exp };
}

/* ============================================================================
 *  Cryptographie : jetons, empreintes, sessions HMAC
 * ========================================================================== */

function props_() { return PropertiesService.getScriptProperties(); }

function secret_(name) {
  const v = props_().getProperty(name);
  if (!v) fail_('CONFIG', 'Secret ' + name + ' absent : exécutez setup().');
  return v;
}

function b64url_(bytesOrString) {
  return Utilities.base64EncodeWebSafe(bytesOrString).replace(/=+$/, '');
}

function b64urlDecode_(s) {
  const pad = s.length % 4 ? '===='.slice(s.length % 4) : '';
  return Utilities.newBlob(Utilities.base64DecodeWebSafe(s + pad)).getDataAsString('UTF-8');
}

function sha256Hex_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}

function hmac_(text) {
  return b64url_(Utilities.computeHmacSha256Signature(text, secret_('HMAC_SECRET'), Utilities.Charset.UTF_8));
}

/** Comparaison en temps constant (évite les attaques temporelles). */
function safeEqual_(a, b) {
  a = String(a); b = String(b);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function normalizeToken_(t) { return String(t || '').trim().toUpperCase().replace(/\s+/g, ''); }

function hashToken_(token) { return sha256Hex_(secret_('TOKEN_PEPPER') + ':' + normalizeToken_(token)); }

/** Jeton de 24 caractères aléatoires (~120 bits) : EPT-XXXXXX-XXXXXX-XXXXXX-XXXXXX. */
function generateToken_() {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans 0/O/1/I/L
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    Utilities.getUuid() + Utilities.getUuid() + Date.now() + Math.random());
  let s = '';
  for (let i = 0; i < 24; i++) s += alphabet[(raw[i] & 0xff) % alphabet.length];
  return 'EPT-' + s.match(/.{6}/g).join('-');
}

function signSession_(payload) {
  const body = b64url_(JSON.stringify(payload));
  return body + '.' + hmac_(body);
}

function verifySession_(session) {
  if (!session || typeof session !== 'string' || session.indexOf('.') < 0) fail_('SESSION', 'Session absente.');
  const parts = session.split('.');
  if (parts.length !== 2 || !safeEqual_(hmac_(parts[0]), parts[1])) fail_('SESSION', 'Session invalide.');
  let p;
  try { p = JSON.parse(b64urlDecode_(parts[0])); } catch (e) { fail_('SESSION', 'Session illisible.'); }
  if (!p.exp || Date.now() > p.exp) fail_('SESSION', 'Session expirée, reconnectez-vous.');
  if (!tokenStillActive_(p.tid)) fail_('SESSION', 'Accès révoqué.');
  return p;
}

function tokenStillActive_(tid) {
  const cache = CacheService.getScriptCache();
  const key = 'tok:' + tid;
  const hit = cache.get(key);
  if (hit) return hit === '1';
  const row = readAll_('Tokens').find(t => t.id === tid);
  const ok = !!row && isTokenUsable_(row);
  cache.put(key, ok ? '1' : '0', CFG.REVOCATION_CACHE_S);
  return ok;
}

function isTokenUsable_(t) {
  if (t.actif !== 'oui') return false;
  if (t.expireLe && t.expireLe < today_()) return false;
  return true;
}

/* ============================================================================
 *  Authentification
 * ========================================================================== */

function login_(p, req) {
  const cache = CacheService.getScriptCache();
  const clientKey = 'fail:c:' + String(req.client || 'anon').slice(0, 64);
  const globalKey = 'fail:g';
  const fc = Number(cache.get(clientKey) || 0), fg = Number(cache.get(globalKey) || 0);
  if (fc >= CFG.MAX_FAILS_CLIENT || fg >= CFG.MAX_FAILS_GLOBAL) {
    fail_('VERROU', 'Trop de tentatives. Réessayez dans 15 minutes.');
  }

  const token = normalizeToken_(p.accessToken);
  const hash = token.length >= 12 ? hashToken_(token) : '';
  const tokens = readAll_('Tokens');
  // On parcourt tout (pas de sortie anticipée) pour un temps de réponse homogène.
  let match = null;
  tokens.forEach(t => { if (hash && safeEqual_(t.hash, hash)) match = t; });

  if (!match || !isTokenUsable_(match)) {
    cache.put(clientKey, String(fc + 1), CFG.LOCK_WINDOW_S);
    cache.put(globalKey, String(fg + 1), CFG.LOCK_WINDOW_S);
    Utilities.sleep(400 + Math.floor(Math.random() * 400));
    log_({ lib: 'anonyme', role: '-' }, 'auth.echec', '', match ? 'jeton inactif ou expiré' : 'jeton inconnu');
    fail_('JETON', 'Jeton d\'accès invalide, expiré ou révoqué.');
  }

  cache.remove(clientKey);
  const exp = Date.now() + CFG.SESSION_TTL_H * 3600 * 1000;
  const u = { tid: match.id, lib: match.libelle, role: match.role, club: match.clubId || '', exp: exp };
  withLock_(() => updateCells_('Tokens', match.id, { dernierUsage: now_() }));
  log_(u, 'auth.connexion', match.id, '');
  return { session: signSession_(u), user: publicUser_(u) };
}

/* ============================================================================
 *  Lecture
 * ========================================================================== */

function bootstrap_(p, u) {
  let membres = readAll_('Membres');
  if (u.role === 'lecteur') {
    membres = membres.map(m => Object.assign({}, m, { email: '', telephone: '' }));
  }
  return {
    user: publicUser_(u),
    clubs: readAll_('Clubs'),
    membres: membres,
    activites: readAll_('Activites'),
    participations: readAll_('Participations'),
    enums: ENUMS
  };
}

function listJournal_() {
  return readAll_('Journal').slice(-CFG.JOURNAL_LIMIT).reverse();
}

function listTokens_() {
  return readAll_('Tokens').map(t => {
    const c = Object.assign({}, t);
    delete c.hash;
    return c;
  });
}

/* ============================================================================
 *  Écriture générique (création / mise à jour partielle)
 * ========================================================================== */

const PREFIX = { Clubs: 'CLB', Membres: 'MBR', Activites: 'ACT' };

function clubOf_(table, rec) { return table === 'Clubs' ? rec.id : rec.clubId; }

function saveRecord_(table, p, u) {
  return withLock_(() => {
    const all = readAll_(table);
    const prev = p.id ? all.find(r => r.id === String(p.id)) : null;
    if (p.id && !prev) fail_('INTROUVABLE', 'Enregistrement introuvable.');

    if (table === 'Clubs' && !prev && u.role !== 'admin') fail_('INTERDIT', 'Seul un administrateur crée un club.');
    if (prev) assertEdit_(u, clubOf_(table, prev));

    const rec = clean_(table, Object.assign({}, prev || {}, p));
    rec.id = prev ? prev.id : newId_(PREFIX[table]);
    if (table === 'Clubs') rec.creeLe = prev ? prev.creeLe : today_();
    if (table !== 'Clubs') {
      if (!readAll_('Clubs').some(c => c.id === rec.clubId)) fail_('VALIDATION', 'Club inconnu.');
      assertEdit_(u, rec.clubId);
    }
    if (table === 'Membres' && rec.email &&
        all.some(m => m.id !== rec.id && m.email.toLowerCase() === rec.email.toLowerCase() && m.clubId === rec.clubId)) {
      fail_('VALIDATION', 'Ce membre (e-mail) est déjà inscrit dans ce club.');
    }
    if (table === 'Activites' && rec.heureDebut && rec.heureFin && rec.heureFin < rec.heureDebut) {
      fail_('VALIDATION', 'L\'heure de fin précède l\'heure de début.');
    }

    upsert_(table, rec);
    log_(u, table.toLowerCase() + (prev ? '.modification' : '.creation'), rec.id, labelOf_(table, rec));
    return rec;
  });
}

function labelOf_(table, r) {
  if (table === 'Clubs') return r.sigle;
  if (table === 'Membres') return r.prenom + ' ' + r.nom;
  if (table === 'Activites') return r.titre;
  return '';
}

function clean_(table, input) {
  const rules = RULES[table];
  const out = {};
  SCHEMA[table].forEach(col => {
    const rule = rules[col];
    let v = input[col];
    if (!rule) { out[col] = v == null ? '' : String(v); return; }
    v = v == null ? '' : String(v).trim();
    if (rule.max) v = v.slice(0, rule.max);
    if (v === '' && rule.def) v = rule.def;
    if (rule.req && v === '') fail_('VALIDATION', 'Champ obligatoire : ' + col + '.');
    if (v !== '') {
      if (rule.enum && rule.enum.indexOf(v) < 0) fail_('VALIDATION', 'Valeur non autorisée pour ' + col + '.');
      if (rule.re && !rule.re.test(v)) fail_('VALIDATION', 'Format invalide pour ' + col + '.');
      if (rule.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) fail_('VALIDATION', 'Adresse e-mail invalide.');
      if (rule.num) {
        const n = Number(v);
        if (!Number.isInteger(n) || n < 0 || n > 100000) fail_('VALIDATION', 'Nombre invalide pour ' + col + '.');
        v = String(n);
      }
    }
    out[col] = v;
  });
  return out;
}

/* ============================================================================
 *  Suppressions et présences
 * ========================================================================== */

function deleteClub_(p, u) {
  if (u.role !== 'admin') fail_('INTERDIT', 'Seul un administrateur supprime un club.');
  return withLock_(() => {
    const id = String(p.id || '');
    if (readAll_('Membres').some(m => m.clubId === id) || readAll_('Activites').some(a => a.clubId === id)) {
      fail_('VALIDATION', 'Le club contient encore des membres ou des activités.');
    }
    removeWhere_('Clubs', r => r.id === id);
    log_(u, 'clubs.suppression', id, '');
    return { id: id };
  });
}

function deleteMembre_(p, u) {
  return withLock_(() => {
    const id = String(p.id || '');
    const m = readAll_('Membres').find(r => r.id === id);
    if (!m) fail_('INTROUVABLE', 'Membre introuvable.');
    assertEdit_(u, m.clubId);
    removeWhere_('Participations', r => r.membreId === id);
    removeWhere_('Membres', r => r.id === id);
    log_(u, 'membres.suppression', id, m.prenom + ' ' + m.nom);
    return { id: id };
  });
}

function deleteActivite_(p, u) {
  return withLock_(() => {
    const id = String(p.id || '');
    const a = readAll_('Activites').find(r => r.id === id);
    if (!a) fail_('INTROUVABLE', 'Activité introuvable.');
    assertEdit_(u, a.clubId);
    removeWhere_('Participations', r => r.activiteId === id);
    removeWhere_('Activites', r => r.id === id);
    log_(u, 'activites.suppression', id, a.titre);
    return { id: id };
  });
}

/** statut : inscrit | présent | absent | '' (désinscrire). */
function setPresence_(p, u) {
  return withLock_(() => {
    const a = readAll_('Activites').find(r => r.id === String(p.activiteId || ''));
    const m = readAll_('Membres').find(r => r.id === String(p.membreId || ''));
    if (!a || !m) fail_('INTROUVABLE', 'Activité ou membre introuvable.');
    assertEdit_(u, a.clubId);
    const statut = String(p.statut || '');
    if (statut && ENUMS.presence.indexOf(statut) < 0) fail_('VALIDATION', 'Statut de présence invalide.');

    const existing = readAll_('Participations').find(r => r.activiteId === a.id && r.membreId === m.id);
    if (!statut) {
      if (existing) removeWhere_('Participations', r => r.id === existing.id);
      log_(u, 'presences.retrait', a.id, m.prenom + ' ' + m.nom);
      return { removed: true, activiteId: a.id, membreId: m.id };
    }
    const rec = { id: existing ? existing.id : newId_('PRT'), activiteId: a.id, membreId: m.id, statut: statut, majLe: now_() };
    upsert_('Participations', rec);
    log_(u, 'presences.' + statut, a.id, m.prenom + ' ' + m.nom);
    return rec;
  });
}

/* ============================================================================
 *  Gestion des jetons (admin)
 * ========================================================================== */

function createToken_(libelle, role, clubId, expireLe) {
  if (ENUMS.role.indexOf(role) < 0) fail_('VALIDATION', 'Rôle invalide.');
  if (role === 'bureau' && !clubId) fail_('VALIDATION', 'Un jeton « bureau » doit viser un club.');
  if (expireLe && !DATE_RE.test(expireLe)) fail_('VALIDATION', 'Date d\'expiration invalide.');
  const token = generateToken_();
  const rec = {
    id: newId_('TOK'), libelle: String(libelle || 'Sans nom').slice(0, 60), hash: hashToken_(token),
    role: role, clubId: role === 'admin' ? '' : String(clubId || ''), expireLe: expireLe || '',
    actif: 'oui', creeLe: now_(), dernierUsage: ''
  };
  withLock_(() => upsert_('Tokens', rec));
  return { token: token, record: rec };
}

function createTokenApi_(p, u) {
  const r = createToken_(p.libelle, p.role, p.clubId, p.expireLe);
  log_(u, 'tokens.creation', r.record.id, r.record.libelle + ' (' + r.record.role + ')');
  const pub = Object.assign({}, r.record);
  delete pub.hash;
  return { token: r.token, record: pub };
}

function revokeToken_(p, u) {
  const id = String(p.id || '');
  if (id === u.tid) fail_('VALIDATION', 'Vous ne pouvez pas révoquer le jeton de votre propre session.');
  withLock_(() => updateCells_('Tokens', id, { actif: 'non' }));
  CacheService.getScriptCache().remove('tok:' + id);
  log_(u, 'tokens.revocation', id, '');
  return { id: id };
}

/* ============================================================================
 *  Accès au Google Sheet
 * ========================================================================== */

function ss_() {
  const id = props_().getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function sheet_(name) {
  const sh = ss_().getSheetByName(name);
  if (!sh) fail_('CONFIG', 'Feuille « ' + name + ' » absente : exécutez setup().');
  return sh;
}

function readAll_(name) {
  const sh = sheet_(name), cols = SCHEMA[name];
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, cols.length).getValues()
    .filter(r => r[0] !== '' && r[0] != null)
    .map(r => {
      const o = {};
      cols.forEach((c, i) => { o[c] = fmtCell_(r[i], c); });
      return o;
    });
}

function fmtCell_(v, col) {
  if (v instanceof Date) {
    const tz = Session.getScriptTimeZone();
    if (/^heure/.test(col)) return Utilities.formatDate(v, tz, 'HH:mm');
    if (/^(horodatage|majLe|creeLe|dernierUsage)$/.test(col)) return Utilities.formatDate(v, tz, 'yyyy-MM-dd HH:mm');
    return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  }
  return v == null ? '' : String(v);
}

/** Neutralise les valeurs qui seraient interprétées comme des formules. */
function safeCell_(v) {
  v = v == null ? '' : String(v);
  return /^[=+\-@\t\r]/.test(v) ? '\'' + v : v;
}

function rowIndex_(sh, id) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return -1;
  const ids = sh.getRange(2, 1, n, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

function upsert_(name, rec) {
  const sh = sheet_(name);
  const row = SCHEMA[name].map(c => safeCell_(rec[c]));
  const idx = rowIndex_(sh, rec.id);
  if (idx > 0) sh.getRange(idx, 1, 1, row.length).setValues([row]);
  else sh.appendRow(row);
}

function updateCells_(name, id, patch) {
  const sh = sheet_(name);
  const idx = rowIndex_(sh, id);
  if (idx < 0) fail_('INTROUVABLE', 'Enregistrement introuvable.');
  Object.keys(patch).forEach(k => {
    const c = SCHEMA[name].indexOf(k);
    if (c >= 0) sh.getRange(idx, c + 1).setValue(safeCell_(patch[k]));
  });
}

function removeWhere_(name, pred) {
  const sh = sheet_(name), cols = SCHEMA[name];
  const n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  const vals = sh.getRange(2, 1, n, cols.length).getValues();
  let removed = 0;
  for (let i = vals.length - 1; i >= 0; i--) {   // de bas en haut
    const o = {};
    cols.forEach((c, j) => { o[c] = fmtCell_(vals[i][j], c); });
    if (pred(o)) { sh.deleteRow(i + 2); removed++; }
  }
  return removed;
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) fail_('OCCUPE', 'Serveur occupé, réessayez.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function log_(u, action, cible, details) {
  try {
    sheet_('Journal').appendRow([now_(), u.lib || '', u.role || '', action, cible || '', safeCell_(String(details || '').slice(0, 300))]);
  } catch (e) { console.warn('Journal indisponible', e); }
}

function newId_(prefix) { return prefix + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase(); }
function today_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function now_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm'); }

/* ============================================================================
 *  Installation et outils (à lancer depuis l'éditeur ou le menu du Sheet)
 * ========================================================================== */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('ClubLab')
    .addItem('1 · Initialiser la base', 'setup')
    .addItem('2 · Créer un jeton administrateur', 'creerJetonAdmin')
    .addItem('Créer un jeton bureau / lecteur…', 'creerJetonInteractif')
    .addSeparator()
    .addItem('Charger des données de démonstration', 'chargerDemo')
    .addItem('Régénérer la clé de session (déconnecte tout le monde)', 'renouvelerCleSession')
    .addToUi();
}

/** Crée les feuilles, les en-têtes et les secrets. Idempotent. */
function setup() {
  const ss = ss_();
  Object.keys(SCHEMA).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const cols = SCHEMA[name];
    sh.getRange(1, 1, 1, cols.length).setValues([cols])
      .setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#2E2A78');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@'); // texte brut : pas de conversion de dates
  });
  const tokens = ss.getSheetByName('Tokens');
  tokens.protect().setDescription('Empreintes des jetons — ne pas modifier à la main').setWarningOnly(true);

  const p = props_();
  if (!p.getProperty('HMAC_SECRET')) p.setProperty('HMAC_SECRET', randomSecret_());
  if (!p.getProperty('TOKEN_PEPPER')) p.setProperty('TOKEN_PEPPER', randomSecret_());
  notify_('Base initialisée. Créez maintenant un jeton administrateur.');
}

function randomSecret_() {
  return b64url_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_512,
    Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Date.now()));
}

function creerJetonAdmin() {
  const r = createToken_('Administrateur principal', 'admin', '', '');
  showToken_(r.token, 'admin');
}

function creerJetonInteractif() {
  const ui = SpreadsheetApp.getUi();
  const lib = ui.prompt('Libellé du jeton (ex. Bureau Robo-C\'EPT 2026)').getResponseText();
  const role = ui.prompt('Rôle : bureau ou lecteur').getResponseText().trim().toLowerCase();
  const clubId = ui.prompt('Identifiant du club (colonne id de la feuille Clubs)').getResponseText().trim();
  const exp = ui.prompt('Expiration AAAA-MM-JJ (vide = jamais)').getResponseText().trim();
  const r = createToken_(lib, role, clubId, exp);
  showToken_(r.token, role);
}

function showToken_(token, role) {
  const msg = 'Jeton ' + role + ' (affiché UNE SEULE FOIS, copiez-le maintenant) :\n\n' + token;
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); }
}

function renouvelerCleSession() {
  props_().setProperty('HMAC_SECRET', randomSecret_());
  notify_('Nouvelle clé de session : toutes les sessions ouvertes sont invalidées.');
}

function notify_(msg) {
  try { SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'ClubLab', 6); } catch (e) { console.log(msg); }
}

/** Jeu de données fictif pour tester l'interface. */
function chargerDemo() {
  const robo = { id: 'CLB-ROBO', nom: 'Club de robotique', sigle: 'Robo-C\'EPT', description: 'Conception de robots, compétitions et ateliers Arduino/ESP32.', couleur: '#3B3A8F', responsable: 'Présidence du club', email: '', creeLe: today_() };
  const data = { id: 'CLB-DATA', nom: 'Club data science', sigle: 'Data-C\'EPT', description: 'Data science, IA et datathons.', couleur: '#B5832E', responsable: 'Présidence du club', email: '', creeLe: today_() };
  withLock_(() => {
    [robo, data].forEach(c => upsert_('Clubs', c));
    [['Yasmine', 'Ben Ali', 'CLB-ROBO', 'Président'], ['Omar', 'Trabelsi', 'CLB-ROBO', 'Trésorier'],
     ['Rania', 'Gharbi', 'CLB-DATA', 'Président'], ['Karim', 'Mansour', 'CLB-DATA', 'Membre']]
      .forEach(m => upsert_('Membres', { id: newId_('MBR'), prenom: m[0], nom: m[1], email: '', telephone: '', promo: '2028', clubId: m[2], fonction: m[3], statut: 'actif', cotisation: 'non', dateAdhesion: today_() }));
    upsert_('Activites', { id: newId_('ACT'), clubId: 'CLB-ROBO', titre: 'Atelier montage rover', type: 'Atelier', date: today_(), heureDebut: '14:00', heureFin: '17:00', lieu: 'FabLab EPT', description: '', statut: 'planifiée', capacite: '20' });
  });
  notify_('Données de démonstration ajoutées.');
}
