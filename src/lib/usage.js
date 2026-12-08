/**
 * Suivi de l'utilisation (page « Utilisation » de l'Administrateur) : pages vues et erreurs du navigateur.
 * Seuls le chemin de la page, le type d'accès et la ville sont notés, jamais le contenu des fiches.
 */
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const API = import.meta.env.VITE_BACKEND_URL || '';

const sessionId = () => {
  try {
    let id = sessionStorage.getItem('suivi_session');
    if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('suivi_session', id); }
    return id;
  } catch { return ''; }
};

const envoyer = (route, corps) => {
  try {
    const token = localStorage.getItem('token');
    fetch(`${API}/api/usage/${route}`, {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ ...corps, session: sessionId() }),
    }).catch(() => {});
  } catch { /* le suivi ne doit jamais gêner l'application */ }
};

/** Note chaque page ouverte (à placer dans le routeur). */
export function SuiviUsage() {
  const { pathname } = useLocation();
  useEffect(() => {
    const t = setTimeout(() => envoyer('visite', { chemin: pathname }), 400);
    return () => clearTimeout(t);
  }, [pathname]);
  return null;
}

/** Remonte les erreurs JavaScript (5 par onglet au plus, sans doublon). */
export function installerSuiviErreurs() {
  const vues = new Set();
  const noter = (message) => {
    const m = String(message || 'Erreur inconnue').slice(0, 300);
    if (vues.has(m) || vues.size >= 5) return;
    vues.add(m);
    envoyer('erreur', { chemin: window.location.pathname, message: m });
  };
  window.addEventListener('error', (e) => noter(e.message || e.error?.message));
  window.addEventListener('unhandledrejection', (e) => noter(e.reason?.message || e.reason));
}
