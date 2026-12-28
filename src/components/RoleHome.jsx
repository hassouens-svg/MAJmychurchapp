import React from 'react';
import { Navigate } from 'react-router-dom';
import { getUser } from '../utils/api';

/** Page d'arrivée selon le rôle (remplace l'ancien « Dashboard Bergerie »). */
export const homePathFor = (user) => {
  if (!user) return '/login';
  if (user.niveau) return '/'; // Key User et STARS : l'accueil liste leurs modules
  const city = user.city ? `/${encodeURIComponent(user.city)}` : '';
  switch (user.role) {
    case 'super_admin': case 'pasteur': case 'responsable_eglise': return '/tableau-de-bord';
    case 'accueil': return '/visitors';
    case 'superviseur_promos': case 'referent': case 'berger': case 'promotions': case 'responsable_promo': return `/promotions${city}`;
    case 'superviseur_fi': return `/familles-impact/dashboard${city}`;
    case 'responsable_secteur': return '/familles-impact/dashboard-responsable-secteur';
    case 'pilote_fi': return user.assigned_fi_id && user.city ? `/familles-impact/${encodeURIComponent(user.city)}/${user.assigned_fi_id}` : `/familles-impact${city}`;
    case 'responsable_evangelisation': return '/dynamique-evangelisation';
    case 'star': case 'respo_departement': return '/ministere-stars/tableau-de-bord';
    default: return '/';
  }
};

export default function RoleHome() {
  return <Navigate to={homePathFor(getUser())} replace />;
}
