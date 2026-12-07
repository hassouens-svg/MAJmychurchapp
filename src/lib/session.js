/**
 * Session d'accès à l'application (porte d'entrée unique, vérifiée par /api/gate).
 * Pour l'instant, une fois passée, tous les modules sont ouverts sans autre mot de passe :
 * la session agit comme un compte « super admin » commun. Les accès par rôle viendront ensuite.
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

export const openSession = (token) => {
  localStorage.setItem(GATE_KEY, token);
  // Compte commun : ouvre tous les modules sans nouvelle connexion
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify({
    id: SESSION_USER_ID, username: 'ICC BFC-Italie', role: 'super_admin', city: 'Dijon', is_session_globale: true,
  }));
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
