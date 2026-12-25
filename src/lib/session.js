/**
 * Session d'accès à l'application (porte d'entrée unique, vérifiée par /api/gate).
 * Une fois passée, les modules ordinaires sont ouverts sans autre mot de passe (session commune).
 * Les espaces protégés (tableau de bord, Bergers d'Église, administration) demandent en plus
 * la connexion d'un vrai compte : voir loginAccount / leaveAccount et le composant CompteRequis.
 */
export const GATE_KEY = 'gate_token';
export const SESSION_USER_ID = 'session-globale';

const decode = (token) => {
  try {
    const body = token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    // Décodage UTF-8 (noms de ville accentués : Besançon…)
    const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch { return null; }
};

const readUser = () => { try { return JSON.parse(localStorage.getItem('user') || 'null'); } catch { return null; } };

export const getGateToken = () => { try { return localStorage.getItem(GATE_KEY); } catch { return null; } };

export const isGateOpen = () => {
  const t = getGateToken();
  const p = t && decode(t);
  return !!(p && p.k === 'session' && p.exp > Date.now());
};

export const SESSION_USER = {
  id: SESSION_USER_ID, username: 'Administrateur', role: 'super_admin', city: 'Dijon', is_session_globale: true, acces: 'complet',
};

/**
 * Accès de la session en cours : { acces: 'complet' | 'ville' | 'compte', ville, role }
 * (anciens jetons sans « s » : accès complet ; « compte » : compte personnel créé par le superadmin).
 */
export const gateInfo = () => {
  const t = getGateToken();
  const p = t && decode(t);
  if (!p || p.k !== 'session') return null;
  return { acces: p.s || 'complet', ville: p.v || null, role: p.r || null, hyper: !!p.h, niveau: p.n || null };
};

/** Rôles qui voient toutes les villes. */
export const ROLES_TOUTES_VILLES = ['super_admin', 'pasteur'];

/**
 * Ville imposée à toute l'application : la ville choisie (accès ville) ou la ville du compte
 * (compte personnel rattaché à une ville). null = toutes les villes.
 */
export const villeFixe = () => {
  const g = gateInfo();
  if (!g) return null;
  const u = readUser();
  // Un compte (ouvert depuis la page d'accès ou par-dessus la session) impose sa propre ville
  if (u && !u.is_session_globale && u.id !== SESSION_USER_ID) return ROLES_TOUTES_VILLES.includes(u.role) ? null : (u.city || null);
  if (g.acces === 'ville') return g.ville || null;
  return null;
};

/** Accès ville connecté mais ville pas encore choisie. */
export const needsCityChoice = () => {
  const g = gateInfo();
  return !!(g && g.acces === 'ville' && !g.ville);
};

const sessionUser = (token, compte) => {
  const p = decode(token) || {};
  if (p.s === 'compte' && compte) return { ...compte, acces: 'compte' };
  if (p.s === 'ville') {
    // Même logique que le rôle « Berger d'Église » : l'application n'affiche que la ville choisie
    return { id: `session-ville-${p.v || ''}`, username: `ICC ${p.v || ''}`.trim(), role: 'responsable_eglise', city: p.v || '', is_session_globale: true, acces: 'ville' };
  }
  return SESSION_USER;
};

export const openSession = (token, compte = null) => {
  localStorage.setItem(GATE_KEY, token);
  // Session commune : ouvre les modules ordinaires sans nouvelle connexion
  localStorage.setItem('token', token);
  const p = decode(token) || {};
  const user = sessionUser(token, compte || (p.s === 'compte' ? readUser() : null));
  localStorage.setItem('user', JSON.stringify(user));
  // Filtre de ville des modules : la ville choisie (accès ville) ou toutes les villes
  const fixe = user.acces === 'ville' || (user.acces === 'compte' && !ROLES_TOUTES_VILLES.includes(user.role) && user.city);
  localStorage.setItem('selected_city_filter', fixe ? user.city : 'all');
};

/** Accès ville : enregistre la ville choisie (jeton signé par le serveur). */
export const chooseCity = async (ville) => {
  const r = await fetch('/api/gate/ville', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getGateToken() || ''}` },
    body: JSON.stringify({ ville }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.detail || 'Choix impossible');
  ['original_user', 'selected_department', 'selected_role'].forEach((k) => localStorage.removeItem(k));
  openSession(d.token);
};

/** Accès ville : revenir à l'écran de choix de la ville (jeton de connexion d'origine, sans ville). */
export const changeCity = () => {
  const origine = localStorage.getItem('gate_token_origine');
  if (origine) openSession(origine);
  window.location.href = '/';
};

/** À la connexion : garde le jeton d'origine de l'accès ville pour pouvoir changer de ville plus tard. */
export const openLoginSession = (token, compte = null) => {
  const p = decode(token) || {};
  if (p.s === 'ville') localStorage.setItem('gate_token_origine', token);
  else localStorage.removeItem('gate_token_origine');
  ['original_user', 'selected_department', 'selected_role'].forEach((k) => localStorage.removeItem(k));
  openSession(token, compte);
};

/** Un vrai compte (super admin, pasteur, berger d'église…) est-il connecté par-dessus la session commune ? */
export const currentAccount = () => {
  const u = readUser();
  return u && !u.is_session_globale && u.id !== SESSION_USER_ID ? u : null;
};

export const loginAccount = (token, user) => {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
};

/** Quitte le compte et revient à la session commune (sans refermer l'accès à l'application). */
export const leaveAccount = (redirect = '/') => {
  // Compte ouvert depuis la page d'accès : le quitter, c'est se déconnecter
  if (gateInfo()?.acces === 'compte') { closeSession(); window.location.href = '/'; return; }
  const gate = getGateToken();
  ['original_user', 'selected_department', 'selected_role'].forEach((k) => localStorage.removeItem(k));
  if (gate) openSession(gate); else closeSession();
  if (redirect) window.location.href = redirect;
};

export const closeSession = () => {
  ['token', 'user', GATE_KEY, 'gate_token_origine', 'selected_city_filter', 'original_user', 'selected_department', 'selected_role'].forEach((k) => localStorage.removeItem(k));
};

/** Vérifie la signature du jeton côté serveur (une fois par chargement). */
export const verifySession = async () => {
  const t = getGateToken();
  if (!t) return false;
  try {
    const r = await fetch('/api/gate/verify', { headers: { Authorization: `Bearer ${t}` } });
    if (!r.ok) return false;
    if (needsCityChoice()) return true;
    // Niveau d'accès : compte bloqué, ancien compte, accès commun coupé → retour à la page de connexion
    const rn = await fetch('/api/acces/moi', { headers: { Authorization: `Bearer ${t}` } });
    if (rn.status === 401 || rn.status === 403) {
      const d = await rn.json().catch(() => ({}));
      try { sessionStorage.setItem('gate_message', d.detail || 'Votre accès a changé. Reconnectez-vous.'); } catch { /* */ }
      return false;
    }
    if (rn.ok) {
      // Modules du compte mis à jour (un Key User a pu les changer)
      const d = await rn.json().catch(() => null);
      const u = readUser();
      if (d && u && !u.is_session_globale && (d.niveau === 'stars' || d.niveau === 'key_user')) {
        localStorage.setItem('user', JSON.stringify({ ...u, niveau: d.niveau, modules: d.modules }));
      }
    }
    return true;
  } catch { return true; } // hors ligne : on garde la session locale (expiration vérifiée côté client)
};
