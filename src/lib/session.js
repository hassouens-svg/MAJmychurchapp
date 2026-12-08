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
    return JSON.parse(atob(body));
  } catch { return null; }
};

export const getGateToken = () => { try { return localStorage.getItem(GATE_KEY); } catch { return null; } };

export const isGateOpen = () => {
  const t = getGateToken();
  const p = t && decode(t);
  return !!(p && p.k === 'session' && p.exp > Date.now());
};

export const SESSION_USER = {
  id: SESSION_USER_ID, username: 'ICC BFC-Italie', role: 'super_admin', city: 'Dijon', is_session_globale: true,
};

export const openSession = (token) => {
  localStorage.setItem(GATE_KEY, token);
  // Session commune : ouvre les modules ordinaires sans nouvelle connexion
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(SESSION_USER));
};

const readUser = () => { try { return JSON.parse(localStorage.getItem('user') || 'null'); } catch { return null; } };

/** Un vrai compte (super admin, pasteur, berger d'église…) est-il connecté par-dessus la session commune ? */
export const currentAccount = () => {
  const u = readUser();
  return u && u.id !== SESSION_USER_ID ? u : null;
};

export const loginAccount = (token, user) => {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
};

/** Quitte le compte et revient à la session commune (sans refermer l'accès à l'application). */
export const leaveAccount = (redirect = '/') => {
  const gate = getGateToken();
  ['original_user', 'selected_department', 'selected_role'].forEach((k) => localStorage.removeItem(k));
  if (gate) openSession(gate); else closeSession();
  if (redirect) window.location.href = redirect;
};

export const closeSession = () => {
  ['token', 'user', GATE_KEY, 'original_user', 'selected_department', 'selected_role'].forEach((k) => localStorage.removeItem(k));
};

/** Vérifie la signature du jeton côté serveur (une fois par chargement). */
export const verifySession = async () => {
  const t = getGateToken();
  if (!t) return false;
  try {
    const r = await fetch('/api/gate/verify', { headers: { Authorization: `Bearer ${t}` } });
    return r.ok;
  } catch { return true; } // hors ligne : on garde la session locale (expiration vérifiée côté client)
};
