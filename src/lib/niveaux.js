/**
 * Niveaux d'accès (même règle que le serveur, backend/utils/niveaux.py).
 *   1 · Hyper Admin : Espace Technique (/hyper-admin) ou Espace Gestion (toutes les villes).
 *   2 · Key User    : tout, pour sa ville ; crée des Key Users et des STARS de sa ville.
 *   3 · STARS       : seulement les modules attribués (« Événements » est ouvert à tous).
 */
import { currentAccount, gateInfo } from './session';

export const MODULES_STARS = [
  { id: 'accueil', nom: 'Accueil et Intégration' },
  { id: 'promotions', nom: 'Promotions & Discipolat' },
  { id: 'familles-impact', nom: "Familles d'Impact" },
  { id: 'mpi', nom: 'MPI · Ministère de la prière' },
  { id: 'evangelisation', nom: "Dynamique d'Évangélisation" },
  { id: 'ministere-stars', nom: 'Ministère des STARS' },
];
export const TOUT = 'tout';

export const LIBELLES_NIVEAUX = {
  hyper: 'Hyper Admin · Espace Gestion',
  admin: 'Administrateur',
  admin_commun: 'Administrateur (accès commun)',
  ville_commun: 'Accès ville (commun)',
  key_user: 'Key User',
  stars: 'STARS',
};

/** Niveau de la session ouverte : hyper | admin | admin_commun | ville_commun | key_user | stars | null */
export function niveauCourant() {
  const g = gateInfo();
  if (!g) return null;
  const compte = currentAccount();
  if (g.acces === 'compte' || compte) return compte?.niveau || 'admin';
  if (g.acces === 'ville') return 'ville_commun';
  return g.hyper ? 'hyper' : 'admin_commun';
}

/** Modules ouverts à cette session (null = tous). */
export function modulesOuverts() {
  if (niveauCourant() !== 'stars') return null;
  const m = currentAccount()?.modules || [];
  return m.includes(TOUT) ? null : m;
}

export const moduleOuvert = (id) => {
  if (id === 'evenements') return true;
  const m = modulesOuverts();
  return !m || !id || m.includes(id);
};

export const peutGererAcces = () => ['hyper', 'admin', 'admin_commun', 'key_user'].includes(niveauCourant());

/** Ce que chaque module permet de faire (liste affichée à la connexion et dans le guide). */
export const ACTIONS_MODULES = {
  accueil: ['Enregistrer et suivre les nouveaux arrivants', 'Saisir les chiffres des cultes', 'Marquer les présences'],
  promotions: ['Suivre les promotions et les bergeries', 'Répartir les nouveaux entre les bergers', 'Suivre le discipolat'],
  'familles-impact': ["Gérer les Familles d'Impact et leurs membres", 'Saisir les présences du jeudi', 'Orienter les nouveaux vers une FI'],
  mpi: ['Organiser les programmes de prière', 'Tenir le planning de prière'],
  evangelisation: ["Enregistrer les sorties d'évangélisation", 'Suivre les personnes évangélisées'],
  'ministere-stars': ['Suivre les STARS et leurs départements', 'Tenir le planning de service', "Consulter l'agenda annuel"],
  evenements: ["Voir les événements de l'église et le planning"],
};

export const ACTIONS_PILOTAGE = [
  'Voir le tableau de bord de la ville',
  'Consulter la base des fidèles',
  'Créer des accès Key User et STARS pour la ville',
];
