/**
 * Église servie (plateforme multi-églises). L'église d'origine (ICC BFC-Italie) n'a pas de code ;
 * une autre église est reconnue par sa session (champ « t » du jeton), ou, sur les pages publiques
 * (formulaires partagés par lien), par « ?eglise=code » dans l'adresse.
 */
import { useEffect, useState } from 'react';
import { getGateToken } from './session';

const API = import.meta.env.VITE_BACKEND_URL || '';
export const NOM_ORIGINE = 'ICC BFC-Italie';
const CLE = 'eglise_publique';

const decode = (token) => {
  try {
    const body = token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0))));
  } catch { return null; }
};

/** Code d'église donné par l'adresse d'une page publique (retenu pour la durée de l'onglet). */
export function codePublic() {
  try {
    const p = new URLSearchParams(window.location.search).get('eglise');
    if (p && /^[a-z0-9]{2,12}$/.test(p)) sessionStorage.setItem(CLE, p);
    return sessionStorage.getItem(CLE) || null;
  } catch { return null; }
}

/** Code de l'église de la session ouverte (null : église d'origine). */
export const codeSession = () => { const t = getGateToken(); const p = t && decode(t); return p?.t || null; };

/** Lien public (formulaire, Matrice…) qui ouvre la bonne église. */
export const lienPublic = (chemin) => {
  const code = codeSession() || (getGateToken() ? null : codePublic());
  return `${window.location.origin}${chemin}${code ? `${chemin.includes('?') ? '&' : '?'}eglise=${code}` : ''}`;
};

/** En-tête à joindre aux appels de l'API : sans effet quand une session est ouverte (le serveur suit la session). */
export const enteteEglise = () => { const c = codePublic(); return c ? { 'X-Eglise': c } : {}; };

let cache = { cle: null, promesse: null };
const charger = () => {
  const cle = `${getGateToken() || ''}|${codePublic() || ''}`;
  if (cache.cle !== cle) {
    const token = localStorage.getItem('token');
    cache = {
      cle,
      promesse: fetch(`${API}/api/eglise`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
        .then((r) => (r.ok ? r.json() : null)).catch(() => null),
    };
  }
  return cache.promesse;
};

/** Nom et modules désactivés de l'église courante. */
export function useEglise() {
  const [info, setInfo] = useState({ nom: NOM_ORIGINE, modules_off: [], principale: true, charge: false });
  useEffect(() => {
    let vivant = true;
    charger().then((d) => { if (vivant && d) { setInfo({ ...d, charge: true }); if (!d.principale) document.title = `${d.nom} · MyChurchApp`; } });
    return () => { vivant = false; };
  }, []);
  return info;
}

/** Module actif pour l'église courante ? */
export const moduleActif = (info, id) => !(info?.modules_off || []).includes(id);

/** Module d'une page de l'application (pour masquer les menus des modules désactivés). */
const PAGES_MODULES = [
  ['accueil', /^\/(visitors|visitor\/|culte-stats|marquer-presences|stopped-visitors|register)/],
  ['promotions', /^\/(promotions|bergeries|bergerie|discipolat)/],
  ['familles-impact', /^\/(familles-impact|fi\/|trouver-ma-fi|attribution-pilotes|affectation-responsables-secteur)/],
  ['mpi', /^\/mpi/],
  ['evangelisation', /^\/(evangelisation|dynamique-evangelisation)/],
  ['ministere-stars', /^\/(ministere-stars|select-ville-stars|recensement-stars)/],
  ['matrice', /^\/matrice-competences/],
  ['fideles', /^\/fideles/],
  ['emails', /^\/emails/],
  ['evenements', /^\/evenements/],
];
export const moduleDeLaPage = (chemin) => (PAGES_MODULES.find(([, re]) => re.test(chemin || '')) || [null])[0];
